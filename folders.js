const mobileExperienceQuery = '(max-width: 600px) and (orientation: portrait), (max-width: 900px) and (pointer: coarse), (max-width: 1024px) and (max-height: 550px) and (orientation: landscape) and (pointer: coarse)';
const portraitLayout = window.matchMedia(mobileExperienceQuery);

function bindScrollPanels(section, stage, panels, motionClass, onProgress) {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  // Each folder gets a separate opening and closing phase before the next one starts.
  const intervals = [
    [.025, .145, .19, .31],
    [.355, .48, .525, .645],
    [.69, .815, .86, .98],
  ];
  let frame = 0;
  let lastTime = 0;
  let currentProgress;
  let targetProgress;
  let needsMeasurement = true;

  function easeBetween(progress, start, end) {
    const fraction = Math.max(0, Math.min(1, (progress - start) / (end - start)));
    return fraction * fraction * (3 - 2 * fraction);
  }

  function readProgress() {
    const sectionTopPadding = parseFloat(getComputedStyle(section).paddingTop);
    const sectionBounds = section.getBoundingClientRect();
    const travel = sectionBounds.height - stage.getBoundingClientRect().height - sectionTopPadding;
    const stickyTop = parseFloat(getComputedStyle(stage).top);
    if (!travel || !Number.isFinite(stickyTop)) return 0;

    const start = sectionBounds.top + sectionTopPadding - stickyTop;
    return Math.max(0, Math.min(1, -start / travel));
  }

  function render(progress) {
    let total = 0;
    panels.forEach((panel, index) => {
      const [opening, opened, closing, closed] = intervals[index];
      const amount = easeBetween(progress, opening, opened) - easeBetween(progress, closing, closed);
      panel.style.setProperty('--open', amount);
      total += amount;
    });
    onProgress(progress, total);
  }

  function update(time) {
    frame = 0;
    if (reducedMotion.matches || portraitLayout.matches) return;
    if (needsMeasurement) {
      targetProgress = readProgress();
      needsMeasurement = false;
    }

    const previous = currentProgress;
    const elapsed = lastTime ? Math.min(time - lastTime, 50) : 16;
    currentProgress ??= targetProgress;
    currentProgress += (targetProgress - currentProgress) * (1 - Math.exp(-elapsed / 105));

    if (Math.abs(targetProgress - currentProgress) < .001) {
      currentProgress = targetProgress;
      lastTime = 0;
    } else {
      lastTime = time;
      frame = requestAnimationFrame(update);
    }
    if (previous !== currentProgress) render(currentProgress);
  }

  function requestUpdate() {
    if (reducedMotion.matches || portraitLayout.matches) return;
    needsMeasurement = true;
    if (!frame) frame = requestAnimationFrame(update);
  }

  function syncMotion() {
    const animated = !reducedMotion.matches && !portraitLayout.matches;
    section.classList.toggle(motionClass, animated);
    currentProgress = undefined;
    lastTime = 0;
    if (animated) {
      requestUpdate();
    } else {
      panels.forEach(panel => panel.style.removeProperty('--open'));
      onProgress(0, 0);
    }
  }

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', requestUpdate);
  reducedMotion.addEventListener('change', syncMotion);
  portraitLayout.addEventListener('change', syncMotion);
  syncMotion();
}

const benefitsSection = document.querySelector('.benefits');
const benefitsStage = benefitsSection.querySelector('.tabs');
bindScrollPanels(benefitsSection, benefitsStage, [...benefitsStage.querySelectorAll('.tab')],
  'has-scroll-folders', (_, total) => benefitsStage.style.setProperty('--folder-total', total));

const footerSequence = document.querySelector('.footer-sequence');
const footerStage = footerSequence.querySelector('.footer-stage');
const footerCards = [...footerStage.querySelectorAll('.promise')];
bindScrollPanels(footerSequence, footerStage, footerCards, 'has-scroll-cards', progress => {
  const active = Math.min(footerCards.length - 1, Math.floor(progress * footerCards.length));
  footerCards.forEach((card, index) => {
    card.toggleAttribute('data-current', index === active);
  });
});
