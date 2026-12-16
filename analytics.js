const counterId = 115143198;
const preferenceKey = 'start-analytics-consent';
const visitKey = 'start-analytics-visit';
const visitTimeout = 30 * 60 * 1000;
const disabledFlag = `disableYaCounter${counterId}`;
const pageUrl = new URL(location.href);
pageUrl.hash = '';
const referrer = document.referrer;

const notice = document.querySelector('.data-notice');
const close = notice.querySelector('.data-notice-close');
const toggle = notice.querySelector('.data-notice-toggle');
const details = document.getElementById('data-notice-details');
const settings = document.querySelector('.cookie-settings');
let initialized = false;
let returnFocus = false;
let preference;
let visit = { lastActivity: 0, goals: [] };
let scrollFrame = 0;

try {
  const saved = localStorage.getItem(preferenceKey);
  if (saved === 'accepted' || saved === 'rejected') preference = saved;
} catch {
  // The visitor can still choose for this page when browser storage is unavailable.
}

function startCounter() {
  if (preference !== 'accepted' || initialized) return;
  initialized = true;
  window[disabledFlag] = false;

  window.ym ||= function () {
    (window.ym.a ||= []).push(arguments);
  };
  window.ym.l ||= Date.now();
  window.ym(counterId, 'init', {
    ssr: true,
    webvisor: false,
    clickmap: true,
    ecommerce: false,
    disableYtm: true,
    referrer,
    url: pageUrl.href,
    accurateTrackBounce: true,
    trackLinks: true,
  });
  try {
    const saved = JSON.parse(localStorage.getItem(visitKey));
    if (Number.isFinite(saved?.lastActivity) && Array.isArray(saved.goals)) visit = saved;
  } catch {
    // Keep deduplication in memory when browser storage is unavailable.
  }
  recordActivity();

  const source = `https://mc.yandex.ru/metrika/tag.js?id=${counterId}`;
  if ([...document.scripts].some(script => script.src === source)) return;
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = source;
  document.head.append(tag);
}

function recordActivity(goal) {
  const now = Date.now();
  if (now - visit.lastActivity >= visitTimeout) visit.goals = [];
  visit.lastActivity = now;
  if (goal) visit.goals.push(goal);
  try {
    localStorage.setItem(visitKey, JSON.stringify(visit));
  } catch {
    // The in-memory visit remains valid on this page.
  }
}

function analyticsAllowed() {
  return preference === 'accepted' && initialized && !window[disabledFlag];
}

function reachedThisVisit(goal) {
  return Date.now() - visit.lastActivity < visitTimeout && visit.goals.includes(goal);
}

function trackGoal(goal, once = false) {
  if (!analyticsAllowed() || (once && reachedThisVisit(goal))) return;
  window.ym(counterId, 'reachGoal', goal);
  recordActivity(once ? goal : undefined);
}

const form = document.querySelector('.join-form');
form.addEventListener('input', event => {
  if (event.target.matches('input[name="name"], input[name="email"]')) trackGoal('form_start', true);
});
form.addEventListener('start:form-submitted', () => trackGoal('form_submit'));

for (const link of document.querySelectorAll('[data-metrika-goal]')) {
  const goal = link.dataset.metrikaGoal;
  const trackLink = event => {
    if (!event.defaultPrevented && (event.type === 'click' || event.button === 1)) trackGoal(goal);
  };
  link.addEventListener('click', trackLink);
  link.addEventListener('auxclick', trackLink);
}

window.addEventListener('scroll', () => {
  if (!analyticsAllowed() || scrollFrame || (reachedThisVisit('scroll_75') && reachedThisVisit('scroll_100'))) return;
  scrollFrame = requestAnimationFrame(() => {
    scrollFrame = 0;
    if (window.scrollY <= 0) return;
    const { clientHeight, scrollHeight } = document.documentElement;
    const bottom = window.scrollY + clientHeight;
    if (bottom >= scrollHeight * .75) trackGoal('scroll_75', true);
    if (bottom >= scrollHeight - 1) trackGoal('scroll_100', true);
  });
}, { passive: true });

function stopCounter() {
  window[disabledFlag] = true;
  if (initialized) {
    window.ym(counterId, 'destruct');
    // Drop the already-loaded tracker. The saved choice prevents it loading again.
    location.reload();
  }
}

function hideNotice() {
  notice.hidden = true;
  if (returnFocus) settings.focus();
  returnFocus = false;
}

function choose(value) {
  preference = value;
  try {
    localStorage.setItem(preferenceKey, preference);
  } catch {
    // The current page still applies the choice.
  }
  hideNotice();
  if (preference === 'accepted') startCounter();
  else stopCounter();
}

toggle.addEventListener('click', () => {
  const expanded = details.hidden;
  details.hidden = !expanded;
  toggle.setAttribute('aria-expanded', String(expanded));
});

for (const button of notice.querySelectorAll('[data-analytics-consent]')) {
  button.addEventListener('click', () => choose(button.dataset.analyticsConsent));
}

close.addEventListener('click', () => {
  if (preference) hideNotice();
  else choose('rejected');
});

settings.addEventListener('click', () => {
  returnFocus = true;
  notice.hidden = false;
  close.focus({ preventScroll: true });
});

window.addEventListener('storage', event => {
  if (event.storageArea !== localStorage) return;
  if (event.key === visitKey && event.newValue && analyticsAllowed()) {
    try {
      const saved = JSON.parse(event.newValue);
      if (Number.isFinite(saved?.lastActivity) && Array.isArray(saved.goals)) visit = saved;
    } catch {
      // Ignore a malformed value set by a different page.
    }
  }
  if ((event.key === preferenceKey || event.key === null) && event.newValue !== 'accepted') stopCounter();
});

settings.hidden = false;
notice.hidden = Boolean(preference);
if (preference === 'accepted') startCounter();
else stopCounter();
