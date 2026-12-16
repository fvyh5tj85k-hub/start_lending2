(() => {
  const mobile = window.matchMedia(mobileExperienceQuery);
  const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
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

  function animateArchive(gsap, ScrollTrigger) {
    const stage = document.querySelector('.benefits .tabs');
    const tabs = [...stage.querySelectorAll('.tab')].reverse();
    let animationContext;
    let pinned;
    let disposed = false;
    stage.classList.add('archive-motion');

    function measure() {
      if (disposed) return;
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

      const fits = stage.offsetHeight <= window.innerHeight;
      if (pinned !== fits) {
        animationContext?.revert();
        pinned = fits;
        animationContext = gsap.context(() => {
          function playFolder(timeline, tab, start) {
            timeline.to(tab, { '--mobile-open': 1, duration: .20, ease: 'power2.inOut' }, start);
            timeline.to(tab, { '--mobile-open': 0, duration: .20, ease: 'power2.inOut' }, start + .75);
          }

          if (pinned) {
            const timeline = gsap.timeline({
              scrollTrigger: {
                id: 'mobile-archive',
                trigger: stage,
                pin: true,
                start: 'top top',
                end: () => `+=${Math.max(1500, window.innerHeight * 2.2)}`,
                scrub: .14,
              },
            });
            tabs.forEach((tab, index) => playFolder(timeline, tab, index));
          } else {
            // A short viewport reads each row in the document flow.
            tabs.forEach((tab, index) => playFolder(gsap.timeline({
              scrollTrigger: {
                id: `mobile-archive-${index + 1}`,
                trigger: tab,
                start: 'top 46%',
                end: 'bottom 46%',
                scrub: true,
              },
            }), tab, 0));
          }
        }, stage);
      }
      ScrollTrigger.refresh();
    }

    measure();
    window.addEventListener('resize', measure);
    document.fonts.ready.then(measure);
    return () => {
      disposed = true;
      window.removeEventListener('resize', measure);
      animationContext?.revert();
      stage.classList.remove('archive-motion');
      for (const tab of tabs) {
        tab.style.removeProperty('--mobile-lane-height');
        tab.style.removeProperty('--mobile-open-top');
      }
    };
  }

  function enableScrollEffects() {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    const animatedMobile = mobileExperienceQuery.split(',').map(query =>
      `${query.trim()} and (prefers-reduced-motion: no-preference)`).join(', ');

    media.add(animatedMobile, () => {
      const disposeArchive = animateArchive(gsap, ScrollTrigger);

      for (const answer of document.querySelectorAll('.promise-answer')) {
        gsap.fromTo(answer, { rotateX: -14, transformOrigin: 'top center' }, {
          rotateX: 0,
          ease: 'none',
          scrollTrigger: { trigger: answer, start: 'top bottom', end: 'top 80%', scrub: .16 },
        });
      }

      return disposeArchive;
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
