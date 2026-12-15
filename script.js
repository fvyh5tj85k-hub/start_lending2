const form = document.querySelector('.join-form');
const submit = form.querySelector('button[type="submit"]');
const status = form.querySelector('.form-status');
const nameInput = form.elements.namedItem('name');
const emailInput = form.elements.namedItem('email');
const submitLabel = submit.textContent;
const errorMessage = 'Не удалось отправить заявку. Попробуйте ещё раз';
let labelTimer;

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
  submit.textContent = submitLabel;
  submit.disabled = true;
  status.textContent = '';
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
    const result = await response.json();
    // Formspree's AJAX API signals acceptance with a next URL. Keep the user here.
    const accepted = result?.ok === true || (typeof result?.next === 'string' && result.next.length > 0);
    if (!response.ok || !accepted || result.ok === false || result.error || result.errors?.length) {
      status.textContent = errorMessage;
      return;
    }

    if (nameInput.value.trim() === name && emailInput.value.trim() === email) form.reset();
    submit.textContent = 'Заявка отправлена!';
    labelTimer = setTimeout(() => { submit.textContent = submitLabel; }, 3000);
  } catch {
    status.textContent = errorMessage;
  } finally {
    clearTimeout(requestTimer);
    submit.disabled = false;
  }
});

form.addEventListener('input', () => {
  nameInput.setCustomValidity('');
  if (!submit.disabled) status.textContent = '';
});
