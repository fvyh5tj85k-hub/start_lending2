const form = document.querySelector('.join-form');
const submit = form.querySelector('button[type="submit"]');
const status = form.querySelector('.form-status');
const nameInput = form.elements.namedItem('name');
const emailInput = form.elements.namedItem('email');
const endpoint = new URL(form.action);
endpoint.pathname = '/ajax' + endpoint.pathname;

form.addEventListener('submit', async event => {
  event.preventDefault();
  if (submit.disabled) return;

  const name = nameInput.value.trim();
  const email = emailInput.value.trim();

  if (!name) {
    nameInput.setCustomValidity('Введите ваше имя.');
    nameInput.reportValidity();
    return;
  }

  if (location.protocol === 'file:') {
    status.textContent = 'Для отправки откройте сайт через веб-сервер.';
    return;
  }

  const data = Object.fromEntries(new FormData(form));
  data.name = name;
  data.email = email;

  submit.disabled = true;
  status.textContent = 'Отправляем заявку…';

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(20000),
    });
    const result = await response.json();

    if (response.ok && String(result.success) === 'true') {
      if (nameInput.value.trim() === name && emailInput.value.trim() === email) form.reset();
      status.textContent = 'Заявка отправлена.';
    } else if (response.ok && typeof result.message === 'string' && /needs activation|activate form/i.test(result.message)) {
      status.textContent = 'Для доставки заявки получателю нужно подтвердить почту.';
    } else {
      status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз.';
    }
  } catch {
    status.textContent = 'Не удалось отправить заявку. Попробуйте ещё раз.';
  } finally {
    submit.disabled = false;
  }
});

form.addEventListener('input', () => {
  nameInput.setCustomValidity('');
  if (!submit.disabled) status.textContent = '';
});
