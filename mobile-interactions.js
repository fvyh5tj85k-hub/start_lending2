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

  function enableScrollEffects() {
    const { gsap, ScrollTrigger } = window;
    gsap.registerPlugin(ScrollTrigger);
    const media = gsap.matchMedia();
    const animatedMobile = mobileExperienceQuery.split(',').map(query =>
      `${query.trim()} and (prefers-reduced-motion: no-preference)`).join(', ');

    media.add(animatedMobile, () => {
      const copies = [...document.querySelectorAll('.benefits .tab-copy')];
      copies.forEach(copy => {
        const position = { value: 0 };
        let trigger;
        // The text reserves its natural height throughout the reveal.
        function reveal() {
          if (!trigger) return;
          const range = Math.max(1, trigger.end - trigger.start);
          const entering = Math.min(1, position.value * range / 110);
          const leaving = Math.min(1, (1 - position.value) * range / 68);
          copy.style.clipPath = `inset(${(1 - leaving) * 100}% 0 ${(1 - entering) * 100}% 0)`;
        }
        const animation = gsap.to(position, {
          value: 1,
          ease: 'none',
          onUpdate: reveal,
          scrollTrigger: { trigger: copy, start: 'top bottom', end: 'bottom top', scrub: .14 },
        });
        trigger = animation.scrollTrigger;
        reveal();
      });

      for (const answer of document.querySelectorAll('.promise-answer')) {
        gsap.fromTo(answer, { rotateX: -14, transformOrigin: 'top center' }, {
          rotateX: 0,
          ease: 'none',
          scrollTrigger: { trigger: answer, start: 'top bottom', end: 'top 80%', scrub: .16 },
        });
      }

      return () => copies.forEach(copy => copy.style.removeProperty('clip-path'));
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
