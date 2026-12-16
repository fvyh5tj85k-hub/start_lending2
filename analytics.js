const counterId = 115143198;
const preferenceKey = 'start-analytics-consent';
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

  const source = `https://mc.yandex.ru/metrika/tag.js?id=${counterId}`;
  if ([...document.scripts].some(script => script.src === source)) return;
  const tag = document.createElement('script');
  tag.async = true;
  tag.src = source;
  document.head.append(tag);
}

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
  if (event.storageArea !== localStorage || (event.key !== preferenceKey && event.key !== null)) return;
  if (event.newValue !== 'accepted') stopCounter();
});

settings.hidden = false;
notice.hidden = Boolean(preference);
if (preference === 'accepted') startCounter();
else stopCounter();
