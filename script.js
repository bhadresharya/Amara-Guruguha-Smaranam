const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.site-nav');
menuButton.addEventListener('click', () => {
  const open = menuButton.getAttribute('aria-expanded') === 'true';
  menuButton.setAttribute('aria-expanded', String(!open));
  menuButton.setAttribute('aria-label', open ? 'Open menu' : 'Close menu');
  nav.classList.toggle('open', !open);
});
nav.querySelectorAll('a').forEach(link => link.addEventListener('click', () => {
  menuButton.setAttribute('aria-expanded', 'false');
  menuButton.setAttribute('aria-label', 'Open menu');
  nav.classList.remove('open');
}));

const registrationDialog = document.querySelector('#registration-dialog');
const registrationForm = document.querySelector('#registration-form');
const registrationContent = document.querySelector('#registration-content');
const confirmation = document.querySelector('#registration-confirmation');
const registrationReference = document.querySelector('#registration-reference');
const registrationError = document.querySelector('#registration-error');
const submitRegistration = registrationForm.querySelector('button[type="submit"]');
const registrationFields = registrationForm.elements;
let registrationTrigger;
let registrationAttempt;
let submittingRegistration = false;

document.querySelectorAll('[data-open-registration]').forEach(trigger => {
  trigger.addEventListener('click', event => {
    event.preventDefault();
    registrationTrigger = trigger;
    registrationDialog.showModal();
    registrationDialog.querySelector('.registration-close').focus();
  });
});
registrationDialog.querySelector('.registration-close').addEventListener('click', () => registrationDialog.close());
registrationDialog.addEventListener('close', () => {
  const focusTarget = registrationTrigger?.getClientRects().length ? registrationTrigger : menuButton;
  focusTarget.focus();
});

const otherCode = document.querySelector('#registration-other-code');
registrationFields.dialCode.addEventListener('change', () => {
  const isOther = registrationFields.dialCode.value === 'other';
  otherCode.hidden = !isOther;
  registrationFields.customCode.disabled = !isOther;
  registrationFields.customCode.required = isOther;
  registrationFields.phone.setCustomValidity('');
});
registrationForm.addEventListener('input', event => {
  event.target.setCustomValidity('');
  registrationFields.phone.setCustomValidity('');
});

registrationForm.addEventListener('submit', async event => {
  event.preventDefault();
  if (submittingRegistration) return;

  const countryCode = (registrationFields.dialCode.value === 'other'
    ? registrationFields.customCode.value : registrationFields.dialCode.value).trim();
  const payload = Object.fromEntries(['name', 'email', 'phone', 'origin', 'affiliation']
    .map(field => [field, registrationFields[field].value.trim()]));
  payload.countryCode = countryCode;
  for (const field of ['name', 'origin']) {
    if (!payload[field]) {
      registrationFields[field].setCustomValidity('Please complete this field.');
      registrationFields[field].reportValidity();
      return;
    }
  }
  const phoneDigits = payload.phone.replace(/[ ()-]/g, '');
  const fixedLength = ['+91', '+1'].includes(countryCode);
  if (!/^[0-9]{6,14}$/.test(phoneDigits) || phoneDigits.length + countryCode.length - 1 > 15
      || (fixedLength && phoneDigits.length !== 10)) {
    registrationFields.phone.setCustomValidity('Enter a valid contact number for the selected country code.');
    registrationFields.phone.reportValidity();
    return;
  }

  const serialized = JSON.stringify(payload);
  if (registrationAttempt?.serialized !== serialized) {
    registrationAttempt = { serialized, id: crypto.randomUUID() };
  }

  submittingRegistration = true;
  submitRegistration.disabled = true;
  submitRegistration.textContent = 'Submitting…';
  registrationError.hidden = true;
  try {
    const response = await fetch('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, requestId: registrationAttempt.id }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || result?.received !== true) {
      throw new Error(result?.error || 'Registration is temporarily unavailable. Please try again.');
    }
    registrationReference.querySelector('strong').textContent = result.registrationId ?? '';
    registrationReference.hidden = !result.registrationId;
    registrationForm.reset();
    registrationFields.dialCode.dispatchEvent(new Event('change'));
    registrationAttempt = undefined;
    registrationContent.hidden = true;
    confirmation.hidden = false;
    if (registrationDialog.open) confirmation.focus();
  } catch (error) {
    registrationError.textContent = error instanceof TypeError
      ? 'Could not reach the registration server. Check your connection and try again.'
      : error.message;
    registrationError.hidden = false;
  } finally {
    submittingRegistration = false;
    submitRegistration.disabled = false;
    submitRegistration.textContent = 'Submit registration';
  }
});
