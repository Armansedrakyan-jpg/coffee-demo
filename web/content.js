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
