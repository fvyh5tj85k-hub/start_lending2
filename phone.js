(() => {
  const section = document.querySelector('.about');
  const phone = section.querySelector('.about-phone');
  const canvas = phone.querySelector('canvas');
  const screenImage = phone.querySelector('.phone-poster img');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const primaryTouch = window.matchMedia('(pointer: coarse)');
  const screen = { width: .958, height: 1.948, radius: .137, z: .043 };
  const radians = Math.PI / 180;
  const restRoll = -14.5 * radians;
  const maxPitch = 30 * radians;
  const maxYaw = 65 * radians;
  const entryDuration = 1100;
  const entryThreshold = .15;
  const touchRenderThreshold = .6;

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
      [-1, .55, .077],
      [-1, .36, .144],
      [-1, .16, .144],
      [1, .28, .213],
    ].flatMap(([side, y, height]) => {
      // Build the rounded button face in the plane of the side rail.
      const base = { y, height, width: .027, radius: .012, z: .519, slope: 0 };
      const bevel = { ...base, width: .026, height: height - .001, z: .5235, slope: 28 * radians };
      const face = {
        ...base, width: .021, height: height - .006, radius: .010, z: .527, slope: 88 * radians,
      };
      const local = [...joinRims(base, bevel), ...joinRims(bevel, face), ...lid(face)];
      const vertices = [];
      for (let index = 0; index < local.length; index += 6) {
        const [depth, vertical, outward, normalDepth, normalY, normalOutward] = local.slice(index, index + 6);
        vertices.push(side * outward, vertical, depth, side * normalOutward, normalY, normalDepth);
      }
      return vertices;
    });

    return [
      { vertices: lid(back, -1), color: [.030, .028, .035], reflectivity: .028 },
      { vertices: rail, color: [.080, .072, .087], reflectivity: .55 },
      { vertices: lid({ ...glass, z: .042 }), color: [.011, .010, .013], reflectivity: .022 },
      { vertices: buttons, color: [.071, .064, .078], reflectivity: .48 },
      { vertices: lid(screen), display: true },
    ];
  }

  function makeDisplay(compact) {
    // Power-of-two dimensions enable mipmaps in WebGL 1.
    const image = document.createElement('canvas');
    image.width = compact ? 512 : 1024;
    image.height = image.width * 2;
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

    // Replace the source artwork's edge-to-edge notch with an inset camera island.
    context.fillStyle = '#fdec00';
    context.fillRect(54, 0, 103, 23);
    const cameraGlass = context.createLinearGradient(0, 7, 0, 22);
    cameraGlass.addColorStop(0, '#222123');
    cameraGlass.addColorStop(.32, '#121214');
    cameraGlass.addColorStop(1, '#0b0b0d');
    context.beginPath();
    context.roundRect(80, 7, 51, 15, 7.5);
    context.fillStyle = cameraGlass;
    context.fill();
    context.strokeStyle = '#252428';
    context.lineWidth = .55;
    context.stroke();

    context.fillStyle = '#212633';
    context.beginPath();
    context.arc(122.5, 14.5, 2.85, 0, 2 * Math.PI);
    context.fill();
    const lens = context.createRadialGradient(121.85, 13.95, .18, 122.5, 14.5, 2.25);
    lens.addColorStop(0, '#637e9a');
    lens.addColorStop(.32, '#273c55');
    lens.addColorStop(.68, '#121d2e');
    lens.addColorStop(1, '#080b12');
    context.fillStyle = lens;
    context.beginPath();
    context.arc(122.5, 14.5, 2.25, 0, 2 * Math.PI);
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
          vec3 n = normalize(surfaceNormal);
          if (display) {
            vec3 pixels = texture2D(screenTexture, uv).rgb;
            // A soft studio-light reflection sweeps across the glass as the normal tilts.
            float tilt = smoothstep(0.10, 0.62, length(n.xy));
            float sweep = uv.x + 0.36 * (uv.y - 0.5) - 0.5 - 0.48 * n.x + 0.18 * n.y;
            float band = 1.0 - smoothstep(0.03, 0.24, abs(sweep));
            float reflection = 0.065 * tilt * band;
            gl_FragColor = vec4(mix(pixels, vec3(0.91, 0.94, 1.0), reflection), 1.0);
          } else {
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

    return (pitch, yaw, roll = restRoll) => {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform3f(uniforms.angle, pitch, yaw, roll);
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
  let visible = false;
  let entryVisible = false;
  let entryElapsed = null;
  let touchUsed = false;
  let gesture;
  let phase = 0;
  let touchYaw = 0;
  let momentum = 0;
  let scrollPitch = 0;
  let scrollRoll = 0;
  let scrollPosition = window.scrollY;
  let scrollTime = performance.now();
  let tapAge = Infinity;

  const touchMode = () => primaryTouch.matches || touchUsed;
  const canRender = () => draw && visible && !document.hidden;
  const clamp = (value, limit = 1) => Math.max(-limit, Math.min(limit, value));

  function resize() {
    if (!draw || !phone.clientWidth || !phone.clientHeight) return;
    const density = Math.min(window.devicePixelRatio || 1, touchMode() ? 1.25 : 2);
    const width = Math.round(phone.clientWidth * density);
    const height = Math.round(phone.clientHeight * density);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    if (canRender()) draw(pitch, yaw);
  }

  function tick(time) {
    frame = 0;
    if (!canRender()) return;
    const dt = lastTime ? Math.min(time - lastTime, 50) : 16;
    lastTime = time;
    const smoothing = 1 - Math.exp(-dt / 135);

    if (touchMode() && !reducedMotion.matches) {
      phase += dt / 2400;
      if (!gesture?.horizontal) {
        touchYaw = clamp((touchYaw + momentum * dt) * Math.exp(-dt / 1300), maxYaw);
        momentum *= Math.exp(-dt / 260);
      }
      scrollPitch *= Math.exp(-dt / 200);
      scrollRoll *= Math.exp(-dt / 260);
      tapAge += dt;
      const rock = tapAge < 1800 ? Math.sin(tapAge / 105) * Math.exp(-tapAge / 440) : 0;
      pitch += (Math.sin(phase * .82) * .095 + scrollPitch + rock * .09 - pitch) * smoothing;
      yaw += (clamp(Math.sin(phase) * .22 + touchYaw + rock * .18, maxYaw) - yaw) * smoothing;
      draw(pitch, yaw, restRoll + Math.cos(phase * .65) * .045 + scrollRoll + rock * .04);
      frame = requestAnimationFrame(tick);
      return;
    }

    const entering = entryElapsed !== null && entryElapsed < entryDuration;
    let turn = 0;
    if (entering) {
      entryElapsed = Math.min(entryElapsed + dt, entryDuration);
      turn = Math.sin(Math.PI * entryElapsed / entryDuration) ** 2;
    }
    pitch += (targetPitch - turn * 6 * radians - pitch) * smoothing;
    yaw += (targetYaw + turn * 16 * radians - yaw) * smoothing;

    if (!entering && Math.abs(targetPitch - pitch) + Math.abs(targetYaw - yaw) < .001) {
      pitch = targetPitch;
      yaw = targetYaw;
      lastTime = 0;
    } else {
      frame = requestAnimationFrame(tick);
    }
    draw(pitch, yaw);
  }

  function wake() {
    if (canRender() && !frame) frame = requestAnimationFrame(tick);
  }

  function startEntryTurn() {
    if (!draw || !entryVisible || entryElapsed !== null || touchMode() || reducedMotion.matches) return;
    entryElapsed = 0;
    wake();
  }

  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
    lastTime = 0;
  }

  function reset() {
    targetPitch = 0;
    targetYaw = 0;
    if (reducedMotion.matches) {
      entryElapsed = Infinity;
      stop();
      pitch = 0;
      yaw = 0;
      if (canRender()) draw(0, 0);
    } else {
      wake();
    }
  }

  section.addEventListener('pointermove', event => {
    if (!draw || reducedMotion.matches || event.pointerType === 'touch' || touchMode()) return;
    if (visible) entryElapsed = Infinity;
    const phoneRect = phone.getBoundingClientRect();

    targetPitch = clamp(2 * (event.clientY - phoneRect.top) / phoneRect.height - 1) * maxPitch;
    targetYaw = clamp(2 * (event.clientX - phoneRect.left) / phoneRect.width - 1) * maxYaw;
    wake();
  });

  phone.addEventListener('pointerdown', event => {
    if (!canRender() || event.pointerType !== 'touch' || !event.isPrimary || reducedMotion.matches) return;
    touchUsed = true;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, time: event.timeStamp };
    momentum = 0;
    wake();
  });

  phone.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.horizontal) {
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
        gesture = undefined;
        return;
      }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.25) return;
      gesture.horizontal = true;
      phone.setPointerCapture(event.pointerId);
    }
    const angleDelta = dx / phone.clientWidth * 2;
    touchYaw = clamp(touchYaw + angleDelta, maxYaw);
    momentum = clamp(angleDelta / Math.max(12, event.timeStamp - gesture.time), .005);
    gesture.x = event.clientX;
    gesture.time = event.timeStamp;
  });

  function finishGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    if (event.type === 'pointerup' && !gesture.horizontal &&
        event.timeStamp - gesture.time < 330 &&
        Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 9) {
      tapAge = 0;
    }
    if (event.type === 'pointercancel' || event.timeStamp - gesture.time > 90) momentum = 0;
    gesture = undefined;
  }

  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    phone.addEventListener(type, finishGesture);
  }

  window.addEventListener('scroll', () => {
    const now = performance.now();
    const position = window.scrollY;
    if (touchMode() && canRender() && !reducedMotion.matches) {
      const speed = clamp((position - scrollPosition) / Math.max(16, now - scrollTime), 2);
      scrollPitch = clamp(scrollPitch + speed * .085, .29);
      scrollRoll = clamp(scrollRoll + speed * .034, .13);
    }
    scrollPosition = position;
    scrollTime = now;
  }, { passive: true });

  section.addEventListener('pointerleave', reset);
  window.addEventListener('blur', reset);
  reducedMotion.addEventListener('change', reset);
  new ResizeObserver(resize).observe(phone);

  let textureImage;
  let requested = false;

  async function loadModel() {
    try {
      if (!textureImage) {
        await screenImage.decode();
        textureImage = makeDisplay(touchMode());
        screenImage.src = textureImage.toDataURL();
      }
      const gl = canvas.getContext('webgl', { alpha: true, antialias: true });
      if (!gl || gl.isContextLost()) return;
      draw = buildRenderer(gl, textureImage);
      resize();
      phone.classList.add('is-rendered');
      if (touchMode() && !reducedMotion.matches) wake();
      startEntryTurn();
    } catch (error) {
      console.warn('Не удалось отрисовать 3D-телефон.', error);
    }
  }

  function initialize() {
    if (requested) return;
    requested = true;
    nearby.disconnect();
    loadModel();
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    draw = undefined;
    stop();
    phone.classList.remove('is-rendered');
  });

  canvas.addEventListener('webglcontextrestored', loadModel);

  const nearby = new IntersectionObserver(([entry]) => {
    if (touchMode()) return;
    if (entry.isIntersecting) initialize();
  }, { rootMargin: '200px' });
  nearby.observe(phone);

  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && (!touchMode() || entry.intersectionRatio >= touchRenderThreshold);
    entryVisible = visible && entry.intersectionRatio >= entryThreshold;
    if (!visible) {
      stop();
      entryElapsed = null;
      gesture = undefined;
      momentum = 0;
      tapAge = Infinity;
      if (!touchMode()) {
        pitch = yaw = 0;
        targetPitch = targetYaw = 0;
      }
      return;
    }
    if (touchMode() && !draw) {
      initialize();
    } else if (draw && (reducedMotion.matches || !touchMode())) {
      draw(pitch, yaw);
    } else {
      wake();
    }
    startEntryTurn();
  }, { threshold: [0, entryThreshold, touchRenderThreshold] });
  visibility.observe(phone);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else if (!reducedMotion.matches) wake();
  });
})();
