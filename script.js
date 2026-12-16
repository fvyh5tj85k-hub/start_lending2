const form = document.querySelector('.join-form');
const submit = form.querySelector('button[type="submit"]');
const nameInput = form.elements.namedItem('name');
const emailInput = form.elements.namedItem('email');
const desktopSubmitLabel = submit.textContent;
const mobileFormLayout = window.matchMedia('(max-width: 600px) and (orientation: portrait), (max-width: 900px) and (pointer: coarse)');
let labelTimer;

function resetSubmitLabel() {
  submit.textContent = mobileFormLayout.matches ? 'Отправить заявку' : desktopSubmitLabel;
}

resetSubmitLabel();
mobileFormLayout.addEventListener('change', () => {
  if (!labelTimer) resetSubmitLabel();
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();
  nameInput.setCustomValidity(name ? '' : 'Введите ваше имя.');
  if (!form.reportValidity()) return;

  const data = new FormData(form);
  data.set('name', name);
  data.set('email', email);

  clearTimeout(labelTimer);
  labelTimer = undefined;
  resetSubmitLabel();
  submit.disabled = true;
  const controller = new AbortController();
  const requestTimer = setTimeout(() => controller.abort(), 20000);

  try {
    const response = await fetch(form.action, {
      method: 'POST',
      headers: { Accept: 'application/json' },
      body: data,
      redirect: 'error',
      signal: controller.signal,
    });
    if (!response.ok) return;
    const result = await response.json();
    // Formspree's AJAX API signals acceptance with a next URL. Keep the user here.
    const accepted = result?.ok === true || (typeof result?.next === 'string' && result.next.length > 0);
    if (!accepted || result.ok === false || result.error || result.errors?.length) return;

    if (nameInput.value.trim() === name && emailInput.value.trim() === email) form.reset();
    submit.textContent = 'Заявка отправлена';
    labelTimer = setTimeout(() => {
      labelTimer = undefined;
      resetSubmitLabel();
    }, 3000);
  } catch {
    // Keep the entered values so the user can retry.
  } finally {
    clearTimeout(requestTimer);
    submit.disabled = false;
  }
});

form.addEventListener('input', () => {
  nameInput.setCustomValidity('');
});

const dataNotice = document.querySelector('.data-notice');
const noticeToggle = dataNotice.querySelector('.data-notice-toggle');
const noticeDetails = document.getElementById('data-notice-details');

function dismissDataNotice() {
  dataNotice.hidden = true;
  clearTimeout(dataNoticeTimer);
}

noticeToggle.addEventListener('click', () => {
  const expanded = noticeDetails.hidden;
  noticeDetails.hidden = !expanded;
  noticeToggle.setAttribute('aria-expanded', String(expanded));
});

dataNotice.querySelector('.data-notice-close').addEventListener('click', dismissDataNotice);
dataNotice.hidden = false;
const dataNoticeTimer = setTimeout(dismissDataNotice, 10000);
