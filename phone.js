(() => {
  const section = document.querySelector('.about');
  const phone = section.querySelector('.about-phone');
  const canvas = phone.querySelector('canvas');
  const screenImage = phone.querySelector('.phone-poster img');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const screen = { width: .958, height: 1.948, radius: .137, z: .043 };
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
    const vertex = ({ position, normal: [nx, ny] }, profile) => {
      if (profile.slope === undefined) return [...position, nx * depth, ny * depth, inset];
      return [...position, nx * Math.cos(profile.slope), ny * Math.cos(profile.slope), Math.sin(profile.slope)];
    };

    return bottom.flatMap((point, index) => {
      const next = (index + 1) % bottom.length;
      return [
        ...vertex(point, lower), ...vertex(bottom[next], lower), ...vertex(top[index], upper),
        ...vertex(top[index], upper), ...vertex(bottom[next], lower), ...vertex(top[next], upper),
      ];
    });
  }

  function chassis() {
    // Each profile supplies the surface normal's bevel angle for reflections.
    const rimProfiles = [
      [.990, -.045, -90],
      [1.015, -.042, -60],
      [1.037, -.033, -26],
      [1.043, -.022, 0],
      [1.043, .020, 0],
      [1.037, .031, 26],
      [1.016, .040, 60],
      [.994, .043, 88],
    ].map(([width, z, degrees]) => ({
      width, height: width + .990, radius: .155 - (1.043 - width) / 2,
      z, slope: degrees * radians,
    }));
    const back = rimProfiles[0];
    const glass = rimProfiles.at(-1);
    const rail = rimProfiles.slice(1).flatMap((profile, index) => joinRims(rimProfiles[index], profile));
    const buttons = [
      { x: -.520, y: .55, height: .082 },
      { x: -.520, y: .36, height: .148 },
      { x: -.520, y: .16, height: .148 },
      { x: .520, y: .28, height: .215 },
    ].flatMap(position => {
      const base = { ...position, width: .022, radius: .009 };
      const lower = { ...base, z: -.026 };
      const side = { ...base, width: .031, radius: .012, z: -.018 };
      const shoulder = { ...side, z: .013 };
      const upper = { ...base, z: .021 };
      return [...lid(lower, -1), ...joinRims(lower, side), ...joinRims(side, shoulder),
        ...joinRims(shoulder, upper), ...lid(upper)];
    });

    return [
      { vertices: lid(back, -1), color: [.030, .028, .035], reflectivity: .028 },
      { vertices: rail, color: [.080, .072, .087], reflectivity: .55 },
      { vertices: lid({ ...glass, z: .042 }), color: [.011, .010, .013], reflectivity: .022 },
      { vertices: buttons, color: [.074, .068, .081], reflectivity: .24 },
      { vertices: lid(screen), display: true },
    ];
  }

  function makeDisplay() {
    // Power-of-two dimensions enable mipmaps in WebGL 1.
    const image = document.createElement('canvas');
    image.width = 1024;
    image.height = 2048;
    const context = image.getContext('2d');
    context.imageSmoothingQuality = 'high';
    context.drawImage(screenImage, 0, 0, image.width, image.height);
    context.fillStyle = '#000';
    context.fillRect(0, .95 * image.height, image.width, .05 * image.height);

    // Coordinates follow the original artwork, scaled to the display texture.
    context.scale(image.width / 211, image.height / 425);
    const icons = [
      'M6 8H23V17Q23 22 17 22H12Q6 22 6 16ZM23 10H27Q31 10 29 15Q28 19 23 19V16Q27 16 27 13H23ZM4 24H26V26H4Z',
      'M4 10H10L12 6H21L23 10H29V25H4ZM16.5 12A5.5 5.5 0 1 0 16.5 23A5.5 5.5 0 1 0 16.5 12Z',
      'M15 5Q17 2 19 5V13L28 19V22L19 19V25L23 27V29L17 27L11 29V27L15 25V19L6 22V19L15 13Z',
      'M2 16Q16 0 30 16Q16 32 2 16ZM16 9A7 7 0 1 0 16 23A7 7 0 1 0 16 9ZM16 12A4 4 0 1 0 16 20A4 4 0 1 0 16 12Z',
      'M9 24C1 24 1 13 9 13C10 6 21 5 23 13C31 13 32 24 24 24Z',
    ];
    icons.forEach((path, index) => {
      context.save();
      context.translate(18 + index * 38.35, 147);
      context.scale(.68, .68);
      context.fill(new Path2D(path), 'evenodd');
      context.restore();
    });

    const lens = context.createRadialGradient(138.8, 8.6, .3, 140, 10, 4.3);
    lens.addColorStop(0, '#4b6884');
    lens.addColorStop(.4, '#24374f');
    lens.addColorStop(.7, '#11171f');
    lens.addColorStop(1, '#08090b');
    context.fillStyle = lens;
    context.beginPath();
    context.arc(140, 10, 4.3, 0, 2 * Math.PI);
    context.fill();
    return image;
  }

  function buildRenderer(gl, textureImage) {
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
        uniform float reflectivity;
        uniform bool display;
        uniform sampler2D screenTexture;
        varying vec3 surfaceNormal;
        varying vec2 uv;

        void main() {
          if (display) {
            gl_FragColor = vec4(texture2D(screenTexture, uv).rgb, 1.0);
          } else {
            vec3 n = normalize(surfaceNormal);
            vec3 reflected = reflect(vec3(0.0, 0.0, -1.0), n);
            float key = pow(max(dot(reflected, normalize(vec3(-0.65, 0.40, 0.68))), 0.0), 7.0);
            float fill = pow(max(dot(reflected, normalize(vec3(0.48, -0.65, 0.53))), 0.0), 12.0);
            float strip = pow(max(dot(reflected, normalize(vec3(0.1, 0.96, -0.24))), 0.0), 24.0);
            vec3 reflections = key * vec3(1.0, 0.96, 0.99)
              + fill * vec3(0.53, 0.49, 0.63) + strip * vec3(0.50, 0.52, 0.58);
            float diffuse = 0.72 + 0.28 * max(n.z, 0.0);
            gl_FragColor = vec4(clamp(metal * diffuse + reflectivity * reflections, 0.0, 1.0), 1.0);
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
    const uniforms = Object.fromEntries(['angle', 'scale', 'screenSize', 'metal', 'reflectivity', 'display', 'screenTexture']
      .map(name => [name, gl.getUniformLocation(program, name)]));
    const parts = chassis().map(({ vertices, ...material }) => {
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
      return { buffer, count: vertices.length / 6, ...material };
    });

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
        if (part.color) {
          gl.uniform3fv(uniforms.metal, part.color);
          gl.uniform1f(uniforms.reflectivity, part.reflectivity);
        }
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

  let textureImage;

  async function loadModel() {
    try {
      if (!textureImage) {
        await screenImage.decode();
        textureImage = makeDisplay();
        screenImage.src = textureImage.toDataURL();
      }
      const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
      if (!gl || gl.isContextLost()) return;
      draw = buildRenderer(gl, textureImage);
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
