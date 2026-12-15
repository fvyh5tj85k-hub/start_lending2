const hero = document.querySelector('.hero');
const ring = hero.querySelector('.hero-ring');
const pixelLayer = hero.querySelector('.hero-pixels');
const portrait = hero.querySelector('.hero-portrait');
const protectedElements = [...hero.querySelectorAll('.hero-logo, .hero-tagline, .hero-cta')];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

const activePixels = new Map();

let inView = false;
let running = false;
let nextPixel;

function buildRing() {
  const radius = 250;
  const repeats = 7;
  const columns = 15;
  const totalColumns = repeats * columns;
  const columnWidth = 2 * Math.PI * radius / totalColumns;
  const slices = document.createDocumentFragment();

  // The repeated SVGs tile the entire circumference, including the last-to-first join.
  for (let index = 0; index < totalColumns; index++) {
    const strip = document.createElement('span');
    const angle = -44 + (index + 0.5) * 360 / totalColumns;
    const column = index % columns;

    strip.className = 'hero-ring-slice';
    strip.style.setProperty('--angle', `${angle}deg`);
    strip.style.setProperty('--slice-offset', 0.4 - column * columnWidth);
    slices.append(strip);
  }

  ring.style.setProperty('--ring-radius', radius);
  ring.style.setProperty('--word-width', columnWidth * columns);
  ring.style.setProperty('--word-height', columnWidth * columns * 109 / 230);
  ring.style.setProperty('--slice-width', columnWidth + 0.8);
  ring.append(slices);
}

function showPixel() {
  const bounds = hero.getBoundingClientRect();
  const pixelEdge = Number(getComputedStyle(hero).getPropertyValue('--pixel-edge'));
  const size = portrait.getBoundingClientRect().width * pixelEdge / Number(portrait.getAttribute('width'));
  const gap = size * 0.4;
  const blocked = [...protectedElements, ...activePixels.keys()]
    .map(element => element.getBoundingClientRect());

  for (let attempt = 0; attempt < 20; attempt++) {
    const x = gap + Math.random() * (bounds.width - size - 2 * gap);
    const y = gap + Math.random() * (bounds.height - size - 2 * gap);
    const left = bounds.left + x;
    const top = bounds.top + y;
    const overlaps = blocked.some(rect =>
      left + size + gap > rect.left && left - gap < rect.right &&
      top + size + gap > rect.top && top - gap < rect.bottom
    );

    if (overlaps) continue;

    const pixel = document.createElement('span');
    pixel.className = 'hero-pixel';
    pixel.style.setProperty('--x', `${x / bounds.width * 100}%`);
    pixel.style.setProperty('--y', `${y / bounds.height * 100}%`);
    pixelLayer.append(pixel);

    const expiry = window.setTimeout(() => {
      activePixels.delete(pixel);
      pixel.remove();
    }, 1000 + Math.random() * 2550);
    activePixels.set(pixel, expiry);
    return;
  }
}

function schedulePixel() {
  nextPixel = window.setTimeout(() => {
    showPixel();
    schedulePixel();
  }, 260 + Math.random() * 340);
}

function updateMotion() {
  const enabled = !reducedMotion.matches;
  const shouldRun = enabled && inView && !document.hidden;
  hero.classList.toggle('has-motion', enabled);
  if (running === shouldRun) return;

  running = shouldRun;
  hero.classList.toggle('is-animating', running);

  if (running) {
    for (let index = 0; index < 6; index++) showPixel();
    schedulePixel();
    return;
  }

  window.clearTimeout(nextPixel);
  for (const [pixel, expiry] of activePixels) {
    window.clearTimeout(expiry);
    pixel.remove();
  }
  activePixels.clear();
}

buildRing();

const visibility = new IntersectionObserver(([entry]) => {
  inView = entry.isIntersecting;
  updateMotion();
});
visibility.observe(hero);

reducedMotion.addEventListener('change', updateMotion);
document.addEventListener('visibilitychange', updateMotion);
