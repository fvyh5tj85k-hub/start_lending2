const compactPixelLayout = window.matchMedia('(max-width: 600px) and (orientation: portrait), (max-width: 900px) and (pointer: coarse), (max-width: 1024px) and (max-height: 550px) and (orientation: landscape) and (pointer: coarse)');

function createPixelField(layer, pixelClass, protectedElements) {
  const active = new Map();
  let running = false;
  let nextPixel;

  function addPixel() {
    if (compactPixelLayout.matches && active.size >= 7) return;
    const bounds = layer.getBoundingClientRect();
    const blocked = [...protectedElements, ...active.keys()]
      .map(element => element.getBoundingClientRect())
      .filter(rect => rect.width && rect.height);
    const pixel = document.createElement('span');
    pixel.className = pixelClass;
    layer.append(pixel);

    const size = pixel.getBoundingClientRect().width;
    const gap = Math.max(8, size * .4);
    const availableWidth = bounds.width - size - 2 * gap;
    const availableHeight = bounds.height - size - 2 * gap;
    if (availableWidth > 0 && availableHeight > 0) {
      for (let attempt = 0; attempt < 20; attempt++) {
        const x = gap + Math.random() * availableWidth;
        const y = gap + Math.random() * availableHeight;
        const left = bounds.left + x;
        const top = bounds.top + y;
        const overlaps = blocked.some(rect =>
          left + size + gap > rect.left && left - gap < rect.right &&
          top + size + gap > rect.top && top - gap < rect.bottom
        );
        if (overlaps) continue;

        pixel.style.setProperty('--x', `${x / bounds.width * 100}%`);
        pixel.style.setProperty('--y', `${y / bounds.height * 100}%`);
        const expiry = setTimeout(() => {
          active.delete(pixel);
          pixel.remove();
        }, 1000 + Math.random() * 2550);
        active.set(pixel, expiry);
        return;
      }
    }
    pixel.remove();
  }

  function clearPixels() {
    for (const [pixel, expiry] of active) {
      clearTimeout(expiry);
      pixel.remove();
    }
    active.clear();
  }

  function seedPixels() {
    const count = compactPixelLayout.matches ? 4 : 6;
    for (let index = 0; index < count; index++) addPixel();
  }

  function schedulePixel() {
    nextPixel = setTimeout(() => {
      addPixel();
      schedulePixel();
    }, 260 + Math.random() * 340);
  }

  // Recheck the exclusion areas when the viewport or form wraps.
  const layout = new ResizeObserver(() => {
    if (!running) return;
    clearPixels();
    seedPixels();
  });
  layout.observe(layer);
  for (const element of protectedElements) layout.observe(element);

  return {
    setRunning(enabled) {
      if (running === enabled) return;
      running = enabled;
      if (running) {
        seedPixels();
        schedulePixel();
      } else {
        clearTimeout(nextPixel);
        clearPixels();
      }
    },
  };
}

(() => {
  const join = document.querySelector('.join');
  const field = createPixelField(join.querySelector('.join-live-pixels'), 'join-pixel',
    join.querySelectorAll('.join h2, .join-form'));
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  let inView = false;

  function update() {
    const enabled = !preference.matches;
    join.classList.toggle('has-pixel-motion', enabled);
    field.setRunning(enabled && inView && !document.hidden);
  }

  const visibility = new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    update();
  });
  visibility.observe(join);
  preference.addEventListener('change', update);
  document.addEventListener('visibilitychange', update);
})();
