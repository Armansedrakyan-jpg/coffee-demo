import './style.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createWorld } from './gl/scene.js';
import { detectQuality } from './gl/quality.js';
import { ROASTS, PRICE_NOTES, validateBooking } from './content.js';

gsap.registerPlugin(ScrollTrigger);
document.documentElement.classList.remove('is-loading');
document.documentElement.classList.add('js');

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
/* Weak device: drop heavy CSS effects (blend-mode grain, blur over canvas), smooth scroll, cursor. */
const lowFx = detectQuality() === 'low';
if (lowFx) document.documentElement.classList.add('lowfx');
const canvas = $('#gl');

/* ── Loader ─────────────────────────────────────────────────── */
const loader = $('#loader');
const loaderBar = $('[data-loader-bar]');
const loaderPct = $('[data-loader-pct]');

function runLoader(onDone) {
  const state = { p: 0 };
  gsap.to(state, {
    p: 1,
    duration: reduced ? 0.1 : 1.4,
    ease: 'power2.inOut',
    onUpdate() {
      const pct = Math.round(state.p * 100);
      loaderBar.style.width = `${pct}%`;
      loaderPct.textContent = String(pct).padStart(3, '0');
    },
    onComplete() {
      loaderBar.style.width = '100%';
      loaderPct.textContent = '100';
      onDone();
    },
  });
}

/* ── Lenis ──────────────────────────────────────────────────── */
let lenis = null;
if (!reduced && !lowFx) {
  lenis = new Lenis({ lerp: 0.09, wheelMultiplier: 0.95, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
document.documentElement.style.setProperty('--lenis', lenis ? '1' : '0');

/* ── WebGL ──────────────────────────────────────────────────── */
const world = createWorld(canvas);

/* ── Размер и кадровый цикл ─────────────────────────────────── */
let vw = innerWidth;
let vh = innerHeight;

function onResize() {
  vw = innerWidth;
  vh = innerHeight;
  world.setSize(vw, vh);
  ScrollTrigger.refresh();
}

onResize();
addEventListener('resize', () => {
  clearTimeout(onResize._t);
  onResize._t = setTimeout(onResize, 120);
});

let introStart = 0;
const clock = { last: performance.now(), t: 0 };

/* Адаптивное качество: если средний кадр долго тяжёлый, упрощаем сцену. */
const perf = { frames: 0, sum: 0, bad: 0, done: false };

function watchPerf(rawMs) {
  if (perf.done || rawMs > 250) return; // пропускаем вкладку в фоне и старт
  perf.frames++;
  perf.sum += rawMs;
  if (perf.frames < 60) return;
  const avg = perf.sum / perf.frames;
  perf.frames = 0;
  perf.sum = 0;
  if (avg > 30) perf.bad++;
  else perf.bad = 0;
  if (perf.bad >= 2) {
    world.downgrade();
    document.documentElement.classList.add('lowfx');
    perf.done = true;
  }
}

const MIN_FRAME_MS = 1000 / 30;
function frame(now) {
  // Weak device: render at most 30 fps.
  if (world.quality === 'low' && now - clock.last < MIN_FRAME_MS - 2) {
    requestAnimationFrame(frame);
    return;
  }
  watchPerf(now - clock.last);
  const dt = Math.min((now - clock.last) / 1000, 1 / 20);
  clock.last = now;
  clock.t += dt;

  if (introStart === 0) introStart = now;
  const intro = Math.min((now - introStart) / 1400, 1);
  // easeOutExpo: резкий старт и плавное торможение.
  world.setIntro(1 - Math.pow(2, -10 * intro));

  updatePointerMotion();
  world.update(dt, clock.t);
  requestAnimationFrame(frame);
}

/* ── Указатель: параллакс, кастомный курсор, «возбуждение» ──── */
const cursor = $('.cursor');
const pointer = { x: 0, y: 0, px: 0, py: 0 };
let velocity = 0;

addEventListener(
  'pointermove',
  (e) => {
    pointer.px = e.clientX;
    pointer.py = e.clientY;
    pointer.x = (e.clientX / vw) * 2 - 1;
    pointer.y = (e.clientY / vh) * 2 - 1;
    document.body.classList.add('has-cursor');
  },
  { passive: true }
);

function updatePointerMotion() {
  // Разгон мыши → рябь на кофе и свет в сцене. Скорость меркнет сама.
  velocity *= 0.92;
  world.setPointer(pointer.x, pointer.y);
  world.setAgitate(Math.min(velocity, 1));

  if (cursor) {
    cursor.style.transform = `translate3d(${pointer.px}px, ${pointer.py}px, 0)`;
  }
}

addEventListener(
  'pointermove',
  (e) => {
    if (e.movementX === undefined) return;
    velocity = Math.min(velocity + Math.hypot(e.movementX, e.movementY) * 0.012, 1);
  },
  { passive: true }
);

/* ── Скролл → камера + прогресс-бар ─────────────────────────── */
const progressBar = $('[data-progress]');

ScrollTrigger.create({
  start: 0,
  end: 'max',
  onUpdate(self) {
    world.setScroll(self.progress);
    if (progressBar) progressBar.style.transform = `scaleX(${self.progress})`;
  },
});

/* ── Reveal: элементы поднимаются на входе в вьюпорт ─────────── */
function setupReveals() {
  if (reduced) {
    gsap.set('[data-reveal]', { opacity: 1, y: 0 });
    gsap.set('.hero__title .line', { opacity: 1 });
    return;
  }

  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 1,
      ease: 'power3.out',
      scrollTrigger: { trigger: el, start: 'top 88%', once: true },
    });
  });

  // Заголовок hero: строки выезжают из-под маски.
  gsap.utils.toArray('.hero__title .line').forEach((line, i) => {
    gsap.set(line, { yPercent: 110, opacity: 1 });
    gsap.to(line, {
      yPercent: 0,
      duration: 1.5,
      delay: 0.25 + i * 0.12,
      ease: 'expo.out',
      scrollTrigger: { trigger: '.hero__title', start: 'top 95%', once: true },
    });
  });
}

/* ── Ползунок обжарки ───────────────────────────────────────── */
function setupRoast() {
  const input = $('[data-roast-input]');
  if (!input) return;

  const labels = $$('[data-roast-label]');
  const stats = {
    acidity: $('[data-roast-stat="acidity"]'),
    body: $('[data-roast-stat="body"]'),
    notes: $('[data-roast-stat="notes"]'),
  };

  const apply = (index) => {
    const r = ROASTS[index] ?? ROASTS[1];
    labels.forEach((el, i) => el.classList.toggle('is-on', i === index));

    if (stats.acidity) stats.acidity.textContent = r.acidity;
    if (stats.body) stats.body.textContent = r.body;
    if (stats.notes) stats.notes.textContent = r.notes;

    // Плавно уводим сцену в новое состояние, а не прыгаем за один кадр.
    gsap.to(world.state, {
      roast: index,
      duration: 0.9,
      ease: 'power2.out',
      overwrite: true,
      onUpdate() {
        world.setRoast(world.state.roast);
      },
    });

    world.setAgitate(1);
  };

  input.addEventListener('input', () => apply(Number(input.value)));
  apply(Number(input.value));
}

/* ── Магнитные кнопки + курсор-хавер ────────────────────────── */
function setupPointerFX() {
  if (reduced) return;

  $$('[data-magnetic]').forEach((el) => {
    el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      gsap.to(el, {
        x: dx * 0.22,
        y: dy * 0.3,
        duration: 0.6,
        ease: 'power3.out',
        overwrite: true,
      });
    });

    el.addEventListener('pointerleave', () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.5)' });
    });
  });

  $$('[data-cursor="hover"]').forEach((el) => {
    el.addEventListener('pointerenter', () => cursor?.classList.add('is-hover'));
    el.addEventListener('pointerleave', () => cursor?.classList.remove('is-hover'));
  });
}

/* ── Форма брони ────────────────────────────────────────────── */
function setupBooking() {
  const form = $('form.book');
  if (!form) return;

  const note = $('[data-book-note]');
  const submit = form.querySelector('button[type="submit"]');

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const result = validateBooking({
      name: form.elements.name.value,
      phone: form.elements.phone.value,
    });

    if (note) {
      note.textContent = result.message;
      note.classList.toggle('is-error', !result.ok);
    }

    if (result.ok && submit) {
      gsap.fromTo(
        submit,
        { scale: 1 },
        { scale: 1.06, duration: 0.2, yoyo: true, repeat: 1, ease: 'power2.inOut' }
      );
      form.reset();
    }
  });
}

/* ── Навигация по якорям через Lenis ────────────────────────── */
function setupAnchors() {
  $$('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const id = a.getAttribute('href');
      const target = id && id.length > 1 ? $(id) : null;
      if (!target) return;

      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { offset: -60, duration: 1.4 });
      else target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' });
    });
  });
}

/* ── Старт ──────────────────────────────────────────────────── */
function boot() {
  setupReveals();
  setupRoast();
  setupPointerFX();
  setupBooking();
  setupAnchors();

  ScrollTrigger.refresh();
  requestAnimationFrame(frame);

  runLoader(() => {
    loader.classList.add('is-done');
    document.body.classList.remove('is-locked');
    introStart = performance.now() - 200;
    setTimeout(() => loader.remove(), 1200);
  });
}

document.body.classList.add('is-locked');
document.documentElement.classList.add('js');
if (document.fonts?.ready) document.fonts.ready.then(boot);
else boot();
