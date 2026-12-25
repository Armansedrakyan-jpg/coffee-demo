/**
 * Профиль качества. Слабые устройства (телефоны, мало ядер/памяти, экономия
 * трафика) получают упрощённый режим: ниже разрешение, без bloom и MSAA,
 * меньше частиц. Принудительно: ?quality=low | ?quality=high.
 * main.js дополнительно понижает качество на лету, если FPS просел.
 */
export function detectQuality() {
  const q = new URLSearchParams(location.search).get('quality');
  if (q === 'low' || q === 'high') return q;

  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(innerWidth, innerHeight) < 700;
  const weak =
    (navigator.deviceMemory && navigator.deviceMemory <= 4) ||
    (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) ||
    navigator.connection?.saveData === true;

  return coarse || small || weak ? 'low' : 'high';
}
