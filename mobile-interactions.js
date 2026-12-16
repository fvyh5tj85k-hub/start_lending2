(() => {
  const mobile = window.matchMedia(mobileExperienceQuery);
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
  const hero = document.querySelector('.hero');
  const banner = document.querySelector('.footer-banner-motion');
  let bannerVisible = false;
  let libraries;

  function updateBanner() {
    if (!mobile.matches || (bannerVisible && !document.hidden && !preference.matches)) {
      banner.unpauseAnimations?.();
    } else {
      banner.pauseAnimations?.();
    }
  }

  new IntersectionObserver(([entry]) => {
    bannerVisible = entry.isIntersecting;
    updateBanner();
  }).observe(banner);
  mobile.addEventListener('change', updateBanner);
  preference.addEventListener('change', updateBanner);
  document.addEventListener('visibilitychange', updateBanner);
  updateBanner();

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = reject;
      document.head.append(script);
    });
  }

  function animateSequence(gsap, ScrollTrigger, { stage, panels, id, progressProperty, prepare, refreshPriority = 0 }) {
    let animationContext;
    let pinned;
    let disposed = false;
    let viewportWidth;
    let viewportHeight;

    function measure() {
      if (disposed) return;
      if (pinned === false) {
        animationContext.revert();
        stage.classList.remove('mobile-sequence-rows');
        pinned = undefined;
      }
      prepare?.();

      const fits = stage.offsetHeight <= viewportHeight;
      if (pinned !== fits) {
        animationContext?.revert();
        pinned = fits;
        animationContext = gsap.context(() => {
          function playPanel(timeline, panel, start) {
            timeline.to(panel, { [progressProperty]: 1, duration: .20, ease: 'power2.inOut' }, start);
            timeline.to(panel, { [progressProperty]: 0, duration: .20, ease: 'power2.inOut' }, start + .75);
          }

          if (pinned) {
            const timeline = gsap.timeline({
              scrollTrigger: {
                id,
                trigger: stage,
                refreshPriority,
                pin: true,
                start: 'top top',
                end: () => `+=${Math.max(1500, viewportHeight * 2.2)}`,
                scrub: .14,
              },
            });
            panels.forEach((panel, index) => playPanel(timeline, panel, index));
          } else {
            const lastPanelTop = panels.at(-1).getBoundingClientRect().top;
            const tail = stage.getBoundingClientRect().bottom - lastPanelTop;
            stage.style.setProperty('--mobile-tail-height', `${tail}px`);
            stage.classList.add('mobile-sequence-rows');
            panels.forEach((panel, index) => {
              const rowFits = panel.offsetHeight < viewportHeight;
              playPanel(gsap.timeline({
                scrollTrigger: {
                  id: `${id}-${index + 1}`,
                  trigger: panel,
                  refreshPriority: refreshPriority - index / 10,
                  start: 'top top',
                  end: rowFits ? () => `+=${Math.max(360, viewportHeight * .65)}` : 'bottom bottom',
                  pin: rowFits,
                  pinSpacing: rowFits,
                  scrub: true,
                },
              }), panel, 0);
            });
          }
        }, stage);
      }
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    }

    function onResize() {
      const width = document.documentElement.clientWidth;
      const height = hero.offsetHeight;
      if (width === viewportWidth && height === viewportHeight) return;
      viewportWidth = width;
      viewportHeight = height;
      measure();
    }

    onResize();
    window.addEventListener('resize', onResize);
    if (document.fonts.status === 'loading') document.fonts.ready.then(measure);
    return () => {
      disposed = true;
      window.removeEventListener('resize', onResize);
      animationContext?.revert();
      stage.classList.remove('mobile-sequence-rows');
      stage.style.removeProperty('--mobile-tail-height');
    };
  }

  function animateArchive(gsap, ScrollTrigger) {
    const stage = document.querySelector('.benefits .tabs');
    const tabs = [...stage.querySelectorAll('.tab')].reverse();
    stage.classList.add('archive-motion');

    function sizeRows() {
      for (const tab of tabs) {
        const style = getComputedStyle(tab);
        const unit = tab.clientWidth / 400;
        const baseHeight = Number(style.getPropertyValue('--panel-height')) * unit;
        const contentHeight = tab.querySelector('.tab-copy').offsetHeight;
        const railHeight = tab.querySelector('.mobile-tab-preview').offsetHeight;
        const laneHeight = Math.ceil(Math.max(baseHeight, contentHeight + railHeight + 12));
        const openTop = Math.min(Number(style.getPropertyValue('--open-top')) * unit,
          laneHeight - contentHeight - railHeight);
        tab.style.setProperty('--mobile-lane-height', `${laneHeight}px`);
        tab.style.setProperty('--mobile-open-top', `${openTop}px`);
      }
    }

    const dispose = animateSequence(gsap, ScrollTrigger, {
      stage, panels: tabs, id: 'mobile-archive', progressProperty: '--mobile-open',
      prepare: sizeRows, refreshPriority: 1,
    });
    return () => {
      dispose();
      stage.classList.remove('archive-motion');
      for (const tab of tabs) {
        tab.style.removeProperty('--mobile-lane-height');
        tab.style.removeProperty('--mobile-open-top');
      }
    };
  }

  function animateCards(gsap, ScrollTrigger) {
    const stage = document.querySelector('.footer-cards');
    const cards = [...stage.querySelectorAll('.promise')];
    stage.classList.add('mobile-card-motion');
    const dispose = animateSequence(gsap, ScrollTrigger, {
      stage, panels: cards, id: 'mobile-cards', progressProperty: '--open',
    });
    return () => {
      dispose();
      stage.classList.remove('mobile-card-motion');
    };
  }

  function enableScrollEffects() {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    ScrollTrigger.config({ ignoreMobileResize: true });
    const media = gsap.matchMedia();
    const animatedMobile = mobileExperienceQuery.split(',').map(query =>
      `${query.trim()} and (prefers-reduced-motion: no-preference)`).join(', ');

    media.add(animatedMobile, () => {
      const disposeArchive = animateArchive(gsap, ScrollTrigger);
      const disposeCards = animateCards(gsap, ScrollTrigger);
      return () => {
        disposeCards();
        disposeArchive();
      };
    });
  }

  function loadMobileMotion() {
    if (!mobile.matches || preference.matches || libraries) return;
    libraries = loadScript('assets/vendor/gsap-3.13.0.min.js')
      .then(() => loadScript('assets/vendor/ScrollTrigger-3.13.0.min.js'))
      .then(enableScrollEffects)
      .catch(() => { libraries = undefined; });
  }

  mobile.addEventListener('change', loadMobileMotion);
  preference.addEventListener('change', loadMobileMotion);
  loadMobileMotion();
})();
