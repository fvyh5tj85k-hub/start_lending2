(() => {
  const section = document.querySelector('.about');
  const phone = section.querySelector('.about-phone');
  const canvas = phone.querySelector('canvas');
  const screenImage = phone.querySelector('.phone-poster img');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const screen = { width: .989, height: 1.979, radius: .137, z: .036 };
  const radians = Math.PI / 180;
  const restRoll = -14.5 * radians;
  const maxPitch = 30 * radians;
  const maxYaw = 65 * radians;

  screenImage.src = startPhoneScreen;

  function rim({ width, height, radius, z, x = 0, y = 0 }) {
    const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
    return corners.flatMap(([signX, signY], corner) =>
      Array.from({ length: 11 }, (_, segment) => {
        const angle = (corner + segment / 10) * Math.PI / 2;
        const nx = Math.cos(angle);
        const ny = Math.sin(angle);
        return {
          position: [x + signX * (width / 2 - radius) + radius * nx,
            y + signY * (height / 2 - radius) + radius * ny, z],
          normal: [nx, ny],
        };
      })
    );
  }

  function lid(profile, facing = 1) {
    const edge = rim(profile);
    const center = [profile.x ?? 0, profile.y ?? 0, profile.z];
    const normal = [0, 0, facing];
    return edge.flatMap(({ position }, index) => [
      ...center, ...normal,
      ...position, ...normal,
      ...edge[(index + 1) % edge.length].position, ...normal,
    ]);
  }

  function joinRims(lower, upper) {
    const bottom = rim(lower);
    const top = rim(upper);
    const depth = upper.z - lower.z;
    const inset = (lower.width - upper.width) / 2;
    const vertex = ({ position, normal: [nx, ny] }) =>
      [...position, nx * depth, ny * depth, inset];

    return bottom.flatMap((point, index) => {
      const next = (index + 1) % bottom.length;
      return [
        ...vertex(point), ...vertex(bottom[next]), ...vertex(top[index]),
        ...vertex(top[index]), ...vertex(bottom[next]), ...vertex(top[next]),
      ];
    });
  }

  function chassis() {
    // Successive cross-sections form the back bevel, side wall and front bevel.
    const back = { width: 1.012, height: 2.002, radius: .142, z: -.036 };
    const backEdge = { width: 1.04, height: 2.03, radius: .156, z: -.023 };
    const frontEdge = { ...backEdge, z: .021 };
    const front = { ...back, z: .034 };
    const buttons = [
      { x: -.521, y: .52, height: .076 },
      { x: -.521, y: .32, height: .14 },
      { x: -.521, y: .13, height: .14 },
      { x: .521, y: .28, height: .19 },
    ].flatMap(position => {
      const low = { ...position, width: .026, radius: .012, z: -.008 };
      const high = { ...low, width: .023, radius: .011, z: .015 };
      return [...joinRims(low, high), ...lid(high)];
    });

    return [
      { vertices: lid(back, -1), color: [.033, .033, .039] },
      { vertices: joinRims(back, backEdge), color: [.075, .075, .086] },
      { vertices: joinRims(backEdge, frontEdge), color: [.048, .048, .057] },
      { vertices: joinRims(frontEdge, front), color: [.064, .064, .075] },
      { vertices: lid(front), color: [.024, .024, .028] },
      { vertices: buttons, color: [.095, .095, .106] },
      { vertices: lid(screen), display: true },
    ];
  }

  function buildRenderer(gl) {
    const program = gl.createProgram();
    const sources = [
      [gl.VERTEX_SHADER, `
        attribute vec3 position;
        attribute vec3 normal;
        uniform vec3 angle;
        uniform vec2 scale;
        uniform vec2 screenSize;
        varying vec3 surfaceNormal;
        varying vec2 uv;

        vec3 orient(vec3 p) {
          vec3 c = cos(angle);
          vec3 s = sin(angle);
          p.yz = mat2(c.x, s.x, -s.x, c.x) * p.yz;
          p.xz = mat2(c.y, -s.y, s.y, c.y) * p.xz;
          p.xy = mat2(c.z, s.z, -s.z, c.z) * p.xy;
          return p;
        }

        void main() {
          vec3 p = orient(position);
          gl_Position = vec4(p.xy * scale, -p.z * 0.25, 1.0 - p.z * 0.14);
          surfaceNormal = orient(normal);
          uv = position.xy / screenSize + 0.5;
        }
      `],
      [gl.FRAGMENT_SHADER, `
        precision mediump float;
        uniform vec3 metal;
        uniform bool display;
        uniform sampler2D screenTexture;
        varying vec3 surfaceNormal;
        varying vec2 uv;

        void main() {
          if (display) {
            gl_FragColor = vec4(texture2D(screenTexture, uv).rgb, 1.0);
          } else {
            vec3 n = normalize(surfaceNormal);
            vec3 light = normalize(vec3(-0.45, 0.65, 0.8));
            float diffuse = max(dot(n, light), 0.0);
            float highlight = pow(max(dot(n, normalize(vec3(-0.32, 0.2, 1.0))), 0.0), 12.0);
            gl_FragColor = vec4(clamp(metal * (0.67 + 0.58 * diffuse) + 0.12 * highlight, 0.0, 1.0), 1.0);
          }
        }
      `],
    ];

    for (const [type, source] of sources) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        gl.deleteProgram(program);
        throw new Error(message);
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }

    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const message = gl.getProgramInfoLog(program);
      gl.deleteProgram(program);
      throw new Error(message);
    }

    gl.useProgram(program);
    const attributes = ['position', 'normal'].map(name => gl.getAttribLocation(program, name));
    const uniforms = Object.fromEntries(['angle', 'scale', 'screenSize', 'metal', 'display', 'screenTexture']
      .map(name => [name, gl.getUniformLocation(program, name)]));
    const parts = chassis().map(({ vertices, ...material }) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
      return { buffer, count: vertices.length / 6, ...material };
    });

    // Power-of-two dimensions make mipmaps available in WebGL 1 for small screens.
    const textureImage = document.createElement('canvas');
    textureImage.width = 1024;
    textureImage.height = 2048;
    const textureContext = textureImage.getContext('2d');
    textureContext.imageSmoothingQuality = 'high';
    textureContext.drawImage(screenImage, 0, 0, textureImage.width, textureImage.height);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, textureImage);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.uniform1i(uniforms.screenTexture, 0);
    gl.uniform2f(uniforms.screenSize, screen.width, screen.height);

    for (const attribute of attributes) gl.enableVertexAttribArray(attribute);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);

    return (pitch, yaw) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(uniforms.angle, pitch, yaw, restRoll);
      gl.uniform2f(uniforms.scale, 610 / 505, 610 / 505 * canvas.width / canvas.height);

      for (const part of parts) {
        gl.bindBuffer(gl.ARRAY_BUFFER, part.buffer);
        gl.vertexAttribPointer(attributes[0], 3, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(attributes[1], 3, gl.FLOAT, false, 24, 12);
        gl.uniform1i(uniforms.display, Boolean(part.display));
        if (part.color) gl.uniform3fv(uniforms.metal, part.color);
        gl.drawArrays(gl.TRIANGLES, 0, part.count);
      }
    };
  }

  let draw;
  let frame = 0;
  let lastTime = 0;
  let pitch = 0;
  let yaw = 0;
  let targetPitch = 0;
  let targetYaw = 0;

  function resize() {
    if (!draw || !phone.clientWidth || !phone.clientHeight) return;
    const density = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(phone.clientWidth * density);
    canvas.height = Math.round(phone.clientHeight * density);
    draw(pitch, yaw);
  }

  function tick(time) {
    frame = 0;
    if (!draw) return;
    const dt = lastTime ? Math.min(time - lastTime, 50) : 16;
    lastTime = time;
    const smoothing = 1 - Math.exp(-dt / 135);
    pitch += (targetPitch - pitch) * smoothing;
    yaw += (targetYaw - yaw) * smoothing;

    if (Math.abs(targetPitch - pitch) + Math.abs(targetYaw - yaw) < .001) {
      pitch = targetPitch;
      yaw = targetYaw;
      lastTime = 0;
    } else {
      frame = requestAnimationFrame(tick);
    }
    draw(pitch, yaw);
  }

  function wake() {
    if (draw && !frame) frame = requestAnimationFrame(tick);
  }

  function reset() {
    targetPitch = 0;
    targetYaw = 0;
    if (reducedMotion.matches) {
      pitch = 0;
      yaw = 0;
      if (draw) draw(0, 0);
    } else {
      wake();
    }
  }

  section.addEventListener('pointermove', event => {
    if (!draw || reducedMotion.matches || event.pointerType === 'touch') return;
    const phoneRect = phone.getBoundingClientRect();
    const clamp = value => Math.max(-1, Math.min(1, value));

    targetPitch = clamp(2 * (event.clientY - phoneRect.top) / phoneRect.height - 1) * maxPitch;
    targetYaw = clamp(2 * (event.clientX - phoneRect.left) / phoneRect.width - 1) * maxYaw;
    wake();
  });

  section.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  reducedMotion.addEventListener('change', reset);
  new ResizeObserver(resize).observe(phone);

  async function loadModel() {
    try {
      await screenImage.decode();
      const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
      if (!gl || gl.isContextLost()) return;
      draw = buildRenderer(gl);
      resize();
      phone.classList.add('is-rendered');
    } catch (error) {
      console.warn('Не удалось отрисовать 3D-телефон.', error);
    }
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = undefined;
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
    phone.classList.remove('is-rendered');
  });

  canvas.addEventListener('webglcontextrestored', loadModel);

  const nearby = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    nearby.disconnect();
    loadModel();
  }, { rootMargin: '200px' });
  nearby.observe(phone);
})();
