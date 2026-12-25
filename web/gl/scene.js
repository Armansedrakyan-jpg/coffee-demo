import * as THREE from 'three';
import { createRenderer, createScene, createCamera, addLights, resize, PALETTE } from './env.js';
import { createCup, createLiteGlassMaterial } from './cup.js';
import { createSteam } from './steam.js';
import { createBeans } from './beans.js';
import { createPost } from './post.js';
import { createFloor } from './floor.js';
import { createBackdrop } from './backdrop.js';
import { createAmbient } from './ambient.js';
import { detectQuality } from './quality.js';

/**
 * Мир сцены. Держит всё состояние анимации и не знает про DOM —
 * получает уже посчитанные значения (прогресс скролла, обжарку, курсор).
 */
export function createWorld(canvas) {
  let quality = detectQuality();
  const renderer = createRenderer(canvas, quality);
  // Слабые устройства: вместо 3D-сцены один шейдерный фон (ambient.js).
  const ambient = createAmbient();
  const camera = createCamera();
  let lite = quality === 'low';

  let scene = null;
  let lights = null;
  let cup = null;
  let steam = null;
  let beans = null;
  let floor = null;
  let backdrop = null;
  if (!lite) {
    scene = createScene(renderer);
    lights = addLights(scene);
    cup = createCup(quality);
    scene.add(cup.group);
    steam = createSteam(220);
    cup.group.add(steam.mesh);
    beans = createBeans(46);
    scene.add(beans.mesh);
    floor = createFloor();
    scene.add(floor.mesh);
    backdrop = createBackdrop();
    scene.add(backdrop.mesh);
  }

  // Плоскость «стойки» с отражением — даёт контакт объекта с миром.
  let post = null;

  const state = {
    roast: 1,
    scroll: 0,
    pointer: new THREE.Vector2(), // -1..1, сглаженный
    pointerRaw: new THREE.Vector2(),
    agitate: 0,
    intro: 0,
    time: 0,
  };

  const camTarget = new THREE.Vector3(0, 1.7, 7.4);
  const lookTarget = new THREE.Vector3(0, 0.55, 0);
  const lookNow = new THREE.Vector3(0, 0.55, 0);

  let width = 1;
  let height = 1;
  let pixelRatio = 1;

  function initPost() {
    if (lite) { post = { setSize() {}, setQuality() {}, render() {} }; return; }
    post = createPost(renderer, scene, camera, { width, height, pixelRatio, quality });
  }

  function setSize(w, h) {
    width = w;
    height = h;
    pixelRatio = quality === 'low' ? Math.min(devicePixelRatio, 0.75) : Math.min(devicePixelRatio, 2);
    renderer.setPixelRatio(pixelRatio);
    resize(renderer, camera, w, h);
    ambient.uniforms.uAspect.value = w / h;
    if (lite) { renderer.setSize(w, h, false); return; }
    if (post) post.setSize(w, h);
    else initPost();
    if (lite) renderer.setSize(w, h, false);
  }

  /**
   * Положение камеры по скроллу. Ключевые точки — по секциям:
   * hero смотрит на стакан, origin подходит ближе и уходит вниз,
   * craft облетает сбоку, меню поднимается, visit отъезжает.
   */
  const camKeys = [
    { at: 0.0, pos: [0.0, 1.9, 7.8], look: [-2.0, 0.82, 0.0] },
    { at: 0.26, pos: [1.1, 1.25, 5.9], look: [-0.7, 0.5, 0.0] },
    { at: 0.5, pos: [-2.3, 2.0, 5.2], look: [0.1, 0.75, 0.0] },
    { at: 0.74, pos: [0.5, 2.6, 6.4], look: [-0.9, 0.5, 0.0] },
    { at: 1.0, pos: [0.0, 1.4, 8.4], look: [-1.2, 0.6, 0.0] },
  ];

  const tmpPos = new THREE.Vector3();
  const tmpLook = new THREE.Vector3();

  function sampleCamera(t) {
    let a = camKeys[0];
    let b = camKeys[camKeys.length - 1];

    for (let i = 0; i < camKeys.length - 1; i++) {
      if (t >= camKeys[i].at && t <= camKeys[i + 1].at) {
        a = camKeys[i];
        b = camKeys[i + 1];
        break;
      }
    }

    const span = b.at - a.at || 1;
    let k = (t - a.at) / span;
    // Сглаживание на стыках сегментов: движение без «полок» на границах.
    k = k * k * (3 - 2 * k);

    tmpPos.set(
      THREE.MathUtils.lerp(a.pos[0], b.pos[0], k),
      THREE.MathUtils.lerp(a.pos[1], b.pos[1], k),
      THREE.MathUtils.lerp(a.pos[2], b.pos[2], k)
    );
    tmpLook.set(
      THREE.MathUtils.lerp(a.look[0], b.look[0], k),
      THREE.MathUtils.lerp(a.look[1], b.look[1], k),
      THREE.MathUtils.lerp(a.look[2], b.look[2], k)
    );
  }

  function updateLite(dt, time) {
    const k = 1 - Math.exp(-dt * 4.5);
    state.pointer.x += (state.pointerRaw.x - state.pointer.x) * k;
    state.pointer.y += (state.pointerRaw.y - state.pointer.y) * k;
    const u = ambient.uniforms;
    u.uTime.value = time;
    u.uScroll.value = state.scroll;
    u.uAgitate.value = state.agitate;
    u.uRoast.value = state.roast;
    u.uPointer.value.set(state.pointer.x, -state.pointer.y);
    renderer.render(ambient.scene, ambient.camera);
  }

  function update(dt, time) {
    state.time = time;
    if (lite) { updateLite(dt, time); return; }

    // Курсор сглаживаем по времени, а не по кадру: на 144 Гц не будет
    // «дрожи», на 30 — рывков.
    const k = 1 - Math.exp(-dt * 4.5);
    state.pointer.x += (state.pointerRaw.x - state.pointer.x) * k;
    state.pointer.y += (state.pointerRaw.y - state.pointer.y) * k;

    sampleCamera(state.scroll);

    // Параллакс: камера чуть следует за курсором — эффект глубины без мыши.
    tmpPos.x += state.pointer.x * 0.42;
    tmpPos.y += state.pointer.y * -0.26;

    // Вступительный разлёт: камера приезжает из глубины.
    const intro = 1 - state.intro;
    tmpPos.z += intro * 5.2;
    tmpPos.y += intro * -0.5;

    camTarget.lerp(tmpPos, 1 - Math.exp(-dt * 6));
    camera.position.copy(camTarget);

    lookNow.lerp(tmpLook, 1 - Math.exp(-dt * 5));
    camera.lookAt(lookNow);

    // Стакан: лёгкое покачивание и наклон к курсору.
    cup.group.rotation.y = time * 0.16 + state.pointer.x * 0.22;
    cup.group.rotation.z = Math.sin(time * 0.5) * 0.022 - state.pointer.x * 0.05;
    cup.group.rotation.x = state.pointer.y * 0.045;
    cup.group.position.y = Math.sin(time * 0.7) * 0.035 + state.roast * 0.02;

    // Рябь на кофе реагирует на «возбуждение» (скролл, движение мыши).
    cup.uniform.uTime.value = time;
    cup.uniform.uAgitate.value = state.agitate;

    cup.ring.material.opacity = 0.14 + Math.sin(time * 1.3) * 0.03 + state.agitate * 0.05;

    steam.uniform.uTime.value = time;
    steam.uniform.uDensity.value = 0.85 + state.roast * 0.12;

    beans.update(time, state.roast);
    beans.mesh.rotation.y = time * 0.02;

    floor.update(time, state.agitate);
    backdrop.uniform.uTime.value = time;
    backdrop.uniform.uAgitate.value = state.agitate;
    backdrop.uniform.uAspect.value = width / height;

    // Свет «дышит» вместе с обжаркой: тёмная — теплее и жёстче.
    lights.rim.intensity = 34 + state.roast * 8 + state.agitate * 10;
    lights.key.intensity = 2.2 + state.roast * 0.25;

    post.render(dt, time);
  }

  /** Понижение качества на лету, когда FPS просел. */
  function downgrade() {
    if (lite) return false;
    quality = 'low';
    lite = true;
    pixelRatio = Math.min(devicePixelRatio, 0.75);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    return true;
  }

  return {
    state,
    downgrade,
    get quality() {
      return quality;
    },
    setSize,
    update,
    setRoast(v) {
      state.roast = v;
    },
    setScroll(v) {
      state.scroll = THREE.MathUtils.clamp(v, 0, 1);
    },
    setPointer(x, y) {
      state.pointerRaw.set(x, y);
    },
    setAgitate(v) {
      state.agitate = THREE.MathUtils.clamp(v, 0, 1);
    },
    setIntro(v) {
      state.intro = THREE.MathUtils.clamp(v, 0, 1);
    },
    dispose() {
      renderer.dispose();
    },
  };
}
