const hero = document.querySelector('.hero');
const ring = hero.querySelector('.hero-ring');
const pixelLayer = hero.querySelector('.hero-pixels');
const compactHero = window.matchMedia('(max-width: 600px) and (orientation: portrait), (max-width: 900px) and (pointer: coarse), (max-width: 1024px) and (max-height: 550px) and (orientation: landscape) and (pointer: coarse)');
const heroPixels = createPixelField(pixelLayer, 'hero-pixel',
  hero.querySelectorAll('.hero-logo, .hero-tagline, .hero-cta'), {
    seed: () => compactHero.matches ? 4 : 6,
    limit: () => compactHero.matches ? 7 : Infinity,
  });
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let visibilityEntry;

function buildRing() {
  const radius = 250;
  const repeats = 7;
  const columns = compactHero.matches ? 9 : 15;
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
  const inView = Boolean(visibilityEntry?.isIntersecting) &&
    (!compactHero.matches || visibilityEntry.intersectionRatio >= .5);
  const shouldRun = enabled && inView && !document.hidden;
  hero.classList.toggle('has-motion', enabled);
  hero.classList.toggle('is-animating', shouldRun);
  heroPixels.setRunning(shouldRun);
}

buildRing();

const visibility = new IntersectionObserver(([entry]) => {
  visibilityEntry = entry;
  updateMotion();
}, { threshold: [0, .5] });
visibility.observe(hero);

compactHero.addEventListener('change', () => {
  buildRing();
  updateMotion();
});
reducedMotion.addEventListener('change', updateMotion);
document.addEventListener('visibilitychange', updateMotion);
