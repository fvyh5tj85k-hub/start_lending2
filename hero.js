const hero = document.querySelector('.hero');
const about = document.querySelector('.about');
const ring = hero.querySelector('.hero-ring');
const pixelLayer = hero.querySelector('.hero-pixels');
const heroPixels = createPixelField(pixelLayer, 'hero-pixel',
  hero.querySelectorAll('.hero-logo, .hero-tagline, .hero-cta'));
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let heroVisible = false;
let covered = false;

function buildRing() {
  const radius = 250;
  const repeats = 7;
  const columns = compactPixelLayout.matches ? 9 : 15;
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
  ring.replaceChildren(slices);
}

function updateMotion() {
  const enabled = !reducedMotion.matches;
  const shouldRun = enabled && heroVisible && !document.hidden &&
    (!compactPixelLayout.matches || !covered);
  hero.classList.toggle('has-motion', enabled);
  hero.classList.toggle('is-animating', shouldRun);
  heroPixels.setRunning(shouldRun);
}

buildRing();

const visibility = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.target === hero) heroVisible = entry.isIntersecting;
    else covered = entry.intersectionRatio >= .5;
  }
  updateMotion();
}, { threshold: [0, .5] });
visibility.observe(hero);
visibility.observe(about);

compactPixelLayout.addEventListener('change', () => {
  buildRing();
  updateMotion();
});
reducedMotion.addEventListener('change', updateMotion);
document.addEventListener('visibilitychange', updateMotion);
