/* Comportamentos globais: header, menu, reveal, configurações do site */
import { api, q, qa } from './api.js';

const header = q('.site-header');
if (header) {
  const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  const toggle = q('.nav-toggle');
  const nav = q('.main-nav');
  if (toggle && nav) {
    const close = () => {
      document.body.classList.remove('nav-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Abrir menu');
    };
    toggle.addEventListener('click', () => {
      const open = !document.body.classList.contains('nav-open');
      document.body.classList.toggle('nav-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Fechar menu' : 'Abrir menu');
    });
    qa('a', nav).forEach((link) => link.addEventListener('click', close));
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') close();
    });
    window.addEventListener('resize', () => {
      if (window.innerWidth > 900) close();
    });
  }

  // Marca o link da página atual
  const path = location.pathname;
  qa('.main-nav a').forEach((link) => {
    const href = link.getAttribute('href') || '';
    if (href === path || (path !== '/' && href.startsWith(path))) link.setAttribute('aria-current', 'page');
  });

  // Atualiza "Entrar" para "Meu painel" quando há sessão
  const authLink = q('[data-auth-link]');
  if (authLink) {
    api('/api/auth/me')
      .then(({ user }) => {
        if (user) {
          authLink.textContent = 'Meu painel';
          authLink.href = '/painel';
        }
      })
      .catch(() => {});
  }
}

// Anima elementos ao aparecerem na tela
const revealItems = qa('.reveal');
if (revealItems.length) {
  if (!('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    revealItems.forEach((el) => el.classList.add('is-visible'));
  } else {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px' }
    );
    revealItems.forEach((el) => observer.observe(el));
  }
}

qa('[data-year]').forEach((el) => {
  el.textContent = String(new Date().getFullYear());
});

// Configurações públicas (redes sociais preenchidas via .env)
api('/api/site')
  .then((site) => {
    const container = q('[data-socials]');
    if (!container) return;
    const icons = {
      instagram:
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" stroke-width="1.6"/><circle cx="12" cy="12" r="4" stroke="currentColor" stroke-width="1.6"/><circle cx="17.2" cy="6.8" r="1.1" fill="currentColor"/></svg>',
      tiktok:
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M14 4v9.5a3.5 3.5 0 1 1-3-3.46" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/><path d="M14 5.5c.8 1.9 2.3 3 4.5 3.2" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
      pinterest:
        '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="12" cy="12" r="9" stroke="currentColor" stroke-width="1.6"/><path d="M10.5 8.5c1.5-1.6 4.6-1 4.9 1.4.3 2.3-2.2 4.3-4.2 3.1M11 11l-2 8" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',
    };
    const social = site.social || {};
    for (const [key, url] of Object.entries(social)) {
      if (!url || !icons[key] || !/^https?:\/\//i.test(url)) continue;
      const a = document.createElement('a');
      a.href = url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.setAttribute('aria-label', key[0].toUpperCase() + key.slice(1));
      a.innerHTML = icons[key];
      container.append(a);
    }
    if (!container.children.length) container.remove();
  })
  .catch(() => {});
