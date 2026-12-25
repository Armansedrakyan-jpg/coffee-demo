import { MENU, CONTACTS } from './content.js';

/* Runs before main.js (module scripts execute in order), so reveals see the final DOM. */

function el(tag, text, parent) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

const grid = document.querySelector('[data-menu-grid]');
if (grid) {
  grid.textContent = '';
  for (const item of MENU) {
    const card = document.createElement('article');
    card.className = 'card';
    card.dataset.cursor = 'hover';
    const head = document.createElement('header');
    el('h3', item.name, head);
    el('span', item.price, head);
    card.appendChild(head);
    el('p', item.desc, card);
    el('footer', item.note, card);
    grid.appendChild(card);
  }
}

for (const node of document.querySelectorAll('[data-contact]')) {
  const value = CONTACTS[node.dataset.contact];
  if (value) node.textContent = value;
}
