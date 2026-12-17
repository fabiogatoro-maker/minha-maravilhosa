/* Formulários de entrada e cadastro */
import { api, q, param, toast } from './api.js';

const form = q('[data-auth-form]');
if (form) {
  const mode = form.dataset.authForm;
  const errorBox = q('.form-error', form);
  const submit = q('button[type="submit"]', form);
  const next = param('next') || '/painel';

  const showError = (message) => {
    if (!errorBox) return;
    errorBox.textContent = message;
    errorBox.classList.add('is-visible');
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (errorBox) errorBox.classList.remove('is-visible');
    const data = Object.fromEntries(new FormData(form).entries());
    if (mode === 'register' && data.password !== data.confirm) {
      showError('As senhas não coincidem.');
      return;
    }
    submit.disabled = true;
    submit.dataset.label = submit.textContent;
    submit.textContent = mode === 'login' ? 'Entrando...' : 'Criando sua conta...';
    try {
      const payload = mode === 'login'
        ? { email: data.email, password: data.password }
        : {
            name: data.name,
            email: data.email,
            password: data.password,
            acceptTerms: Boolean(data.acceptTerms),
            marketing: Boolean(data.marketing),
          };
      await api(`/api/auth/${mode === 'login' ? 'login' : 'register'}`, { method: 'POST', body: payload });
      toast(mode === 'login' ? 'Bem-vindo de volta!' : 'Conta criada com carinho.');
      location.href = next.startsWith('/') ? next : '/painel';
    } catch (err) {
      showError(err.message);
      submit.disabled = false;
      submit.textContent = submit.dataset.label;
    }
  });

  document.querySelectorAll('.toggle-password').forEach((button) => {
    button.addEventListener('click', () => {
      const input = document.getElementById(button.dataset.target);
      if (!input) return;
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      button.textContent = show ? 'Ocultar' : 'Mostrar';
      button.setAttribute('aria-label', show ? 'Ocultar senha' : 'Mostrar senha');
    });
  });
}
