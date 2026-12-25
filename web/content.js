/**
 * ЕДИНЫЙ ФАЙЛ ДАННЫХ КОФЕЙНИ.
 * Перед показом клиенту поменяйте CONTACTS, MENU, ROASTS и тексты формы ниже.
 * Заголовки секций, бренд и описания шагов заварки лежат в web/index.html.
 */

/** Контакты и режим работы (блок «Визит»). */
export const CONTACTS = {
  address: 'Цветной бульвар, 21',
  hours: '08:00 — 22:00',
  phone: '+7 999 123-45-67',
};

/** Позиции меню: name, price, desc (строка-описание), note (подпись снизу). */
export const MENU = [
  { name: 'Espresso', price: '190 ₽', desc: 'Ethiopia Guji · 18 г → 36 г за 28 секунд', note: 'Цитрус · чёрный чай' },
  { name: 'Filter V60', price: '320 ₽', desc: 'Кения Kirinyaga · 15 г → 250 мл', note: 'Смородина · тростниковый сахар' },
  { name: 'Flat White', price: '280 ₽', desc: 'Brazil Cerrado · 18 г → 42 г, молоко 4%', note: 'Карамель · какао' },
  { name: 'Cold Brew', price: '300 ₽', desc: '18 часов при 4°C, без нагрева', note: 'Слива · миндаль' },
  { name: 'Сигнатурный «Ла-Си»', price: '420 ₽', desc: 'Фильтр, мандарин, тимьян, содовая', note: 'Дерзко · сухо · длинно' },
  { name: 'Cupping-сет', price: '690 ₽', desc: 'Три лота, три ступени обжарки, вслепую', note: 'Для тех, кто хочет выбирать сам' },
];

/** Данные для ползунка обжарки. Точки — «слепые» дегустационные оценки. */
export const ROASTS = [
  {
    label: 'Светлая',
    acidity: '●●●●●',
    body: '●●○○○',
    notes: 'цитрус, белый чай, жасмин',
    accent: 0xc49455,
  },
  {
    label: 'Средняя',
    acidity: '●●●●○',
    body: '●●●○○',
    notes: 'карамель, орех, какао',
    accent: 0x8a5527,
  },
  {
    label: 'Тёмная',
    acidity: '●○○○○',
    body: '●●●●●',
    notes: 'горький шоколад, дым, специи',
    accent: 0x35211a,
  },
];

/** Подписи в форме брони — демо, без реальной отправки. */
export const PRICE_NOTES = {
  empty: 'Заполните имя и телефон — мы подтвердим стол в течение 15 минут.',
  ok: 'Стол закреплён. Это демо: заявка осталась на странице.',
  badName: 'Укажите имя — так хостес поймёт, кого ждать.',
  badPhone: 'Телефон должен содержать не меньше 10 цифр.',
};

/** Минимальная валидация формы: без библиотек, с понятными сообщениями. */
export function validateBooking({ name, phone }) {
  const cleanPhone = phone.replace(/\D/g, '');
  if (!name.trim()) return { ok: false, message: PRICE_NOTES.badName };
  if (cleanPhone.length < 10) return { ok: false, message: PRICE_NOTES.badPhone };
  return { ok: true, message: PRICE_NOTES.ok };
}
