/* Formulário de contato */
import { api, q } from './api.js';

const form = q('[data-contact-form]');
const success = q('[data-contact-success]');
const errorBox = q('.form-error', form || document);

if (form) {
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    errorBox?.classList.remove('is-visible');
    const button = q('button[type="submit"]', form);
    const data = Object.fromEntries(new FormData(form).entries());
    button.disabled = true;
    const label = button.textContent;
    button.textContent = 'Enviando...';
    try {
      await api('/api/contact', { method: 'POST', body: data });
      form.hidden = true;
      success?.classList.add('is-visible');
      success?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      if (errorBox) {
        errorBox.textContent = err.message;
        errorBox.classList.add('is-visible');
        errorBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      button.disabled = false;
      button.textContent = label;
    }
  });
}

api('/api/site')
  .then((site) => {
    const email = q('[data-contact-email]');
    const item = q('[data-contact-email-item]');
    if (email && site.contactEmail) {
      email.textContent = site.contactEmail;
      email.href = `mailto:${site.contactEmail}`;
    } else if (item) {
      item.hidden = true;
    }
  })
  .catch(() => {});
