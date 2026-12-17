/* Catálogo de modelos com filtro por intenção */
import { q, qa } from './api.js';

const chips = qa('[data-filter]');
const cards = qa('[data-catalog] .template-card');
const empty = q('[data-catalog-empty]');

function applyFilter(filter) {
  let visible = 0;
  cards.forEach((card) => {
    const tags = (card.dataset.tags || '').split(/\s+/);
    const show = filter === 'todos' || tags.includes(filter);
    card.classList.toggle('is-hidden', !show);
    if (show) visible += 1;
  });
  if (empty) empty.hidden = visible > 0;
}

chips.forEach((chip) => {
  chip.addEventListener('click', () => {
    chips.forEach((c) => c.classList.toggle('is-active', c === chip));
    applyFilter(chip.dataset.filter);
  });
});
