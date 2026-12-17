/* Controlador do arquivo único: galeria + abertura das experiências */
(function () {
  'use strict';

  var TEMPLATES = {
    'nossa-historia': { module: TemplateNossaHistoria },
    retrospectiva: { module: TemplateRetrospectiva },
    carta: { module: TemplateCarta },
    'nosso-tempo': { module: TemplateNossoTempo },
    caixa: { module: TemplateCaixa },
    pedido: { module: TemplatePedido },
  };

  var gallery = document.querySelector('[data-gallery]');
  var root = document.querySelector('[data-gift-root]');
  var cover = document.querySelector('[data-cover]');
  var stage = document.querySelector('[data-stage]');
  var controls = document.querySelector('[data-controls]');
  var particles = document.querySelector('[data-particles]');
  var musicButton = document.querySelector('[data-music]');

  var current = null;
  var active = null;
  var coverFx = null;

  function qs(selector) {
    return document.querySelector(selector);
  }

  function applyTheme(theme) {
    root.classList.remove('theme-rosa', 'theme-vinho', 'theme-noite', 'theme-jardim');
    root.classList.add('theme-' + (theme || 'rosa'));
  }

  function openDemo(id, updateHash) {
    var info = TEMPLATES[id];
    if (!info) return;
    var gift = Demo.demoGift(id);
    current = { id: id, info: info, gift: gift };
    applyTheme(gift.theme);
    root.setAttribute('data-template', id);

    gallery.hidden = true;
    root.hidden = false;
    cover.hidden = false;
    stage.hidden = true;
    stage.innerHTML = '';
    controls.hidden = false;

    qs('[data-cover-sender]').textContent = gift.senderName || '';
    qs('[data-cover-recipient]').textContent = gift.recipientName || '';
    qs('[data-cover-message]').textContent = gift.openingMessage || '';
    qs('[data-cover-title]').textContent = gift.title || '';

    var image = (gift.media || []).filter(function (m) {
      return m.kind === 'image';
    })[0];
    qs('[data-cover-bg]').style.backgroundImage = image ? "url('" + image.url + "')" : '';

    if (coverFx) coverFx.destroy();
    coverFx = petals(particles, { count: 16 });

    if (updateHash !== false) {
      try {
        history.replaceState(null, '', '#demo/' + id);
      } catch (e) {
        /* file:// em alguns navegadores antigos */
      }
    }
    window.scrollTo(0, 0);
  }

  function startMusic() {
    if (!current) return;
    playMelody(current.gift.melody === 'upload' ? 'serenata' : current.gift.melody || 'serenata');
  }

  function openGift() {
    if (!current) return;
    cover.hidden = true;
    stage.hidden = false;
    if (coverFx) {
      coverFx.destroy();
      coverFx = null;
    }
    if (active) {
      active.destroy();
      active = null;
    }
    active = current.info.module.render(current.gift);
    stage.appendChild(active.el);
    startMusic();
    window.scrollTo(0, 0);
  }

  function backToGallery() {
    if (active) {
      active.destroy();
      active = null;
    }
    if (coverFx) {
      coverFx.destroy();
      coverFx = null;
    }
    stopMusic();
    stage.innerHTML = '';
    stage.hidden = true;
    cover.hidden = true;
    controls.hidden = true;
    root.hidden = true;
    gallery.hidden = false;
    current = null;
    document.body.classList.remove('modal-open');
    try {
      history.replaceState(null, '', location.pathname);
    } catch (e) {
      /* ignora */
    }
    window.scrollTo(0, 0);
  }

  document.querySelectorAll('[data-demo]').forEach(function (button) {
    button.addEventListener('click', function () {
      openDemo(button.getAttribute('data-demo'));
    });
  });
  qs('[data-open]').addEventListener('click', openGift);
  qs('[data-back]').addEventListener('click', backToGallery);

  musicButton.addEventListener('click', function () {
    if (getCurrent()) stopMusic();
    else startMusic();
  });

  onChange(function (music) {
    musicButton.classList.toggle('is-playing', Boolean(music));
    musicButton.setAttribute('aria-label', music ? 'Pausar música' : 'Tocar música');
  });

  document.querySelectorAll('[data-year]').forEach(function (el) {
    el.textContent = String(new Date().getFullYear());
  });

  var hash = /^#demo\/([a-z-]+)$/.exec(location.hash || '');
  if (hash) openDemo(hash[1], false);
})();
