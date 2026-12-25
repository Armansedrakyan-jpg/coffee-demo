import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

/** Палитра сцены — тёплый уголь + янтарь. */
export const PALETTE = {
  ink: 0x0a0705,
  inkUp: 0x18100a,
  cream: 0xefe5d8,
  amber: 0xd98f4f,
  amberDeep: 0xa95f22,
};

/**
 * Рендерер: ACES-тонмаппинг делает блики на стекле «фотографическими».
 */
export function createRenderer(canvas, quality = 'high') {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: quality !== 'low',
    alpha: false,
    powerPreference: 'high-performance',
    stencil: false,
  });

  renderer.setPixelRatio(Math.min(devicePixelRatio, quality === 'low' ? 1.25 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Преломление считаем в половинном разрешении: визуально неотличимо,
  // а кадровое время экономит заметно.
  renderer.transmissionResolutionScale = quality === 'low' ? 0.35 : 0.6;

  return renderer;
}

/**
 * Сцена + процедурная среда. RoomEnvironment даёт мягкие источники,
 * которые стекло превращает в реальные блики — без HDRI-файлов.
 */
export function createScene(renderer) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(PALETTE.ink, 0.055);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = envRT.texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  scene.background = createGradientBackground();

  return scene;
}

/** Вертикальный градиент как фон: дёшево и не спорит с контентом. */
function createGradientBackground() {
  const size = 256;
  const data = new Uint8Array(size * size * 4);
  const bottom = new THREE.Color(PALETTE.ink);
  const top = new THREE.Color(PALETTE.inkUp);
  const tmp = new THREE.Color();

  for (let y = 0; y < size; y++) {
    const t = y / (size - 1);
    tmp.copy(bottom).lerp(top, t);
    for (let x = 0; x < size; x++) {
      const i = (y * size + x) * 4;
      // Мягкое центральное пятно, смещённое вправо — под композицию hero.
      const dx = (x / size - 0.62) * 1.6;
      const dy = (y / size - 0.62) * 1.6;
      const glow = Math.exp(-(dx * dx + dy * dy) * 3.4) * 0.1;
      data[i] = Math.min(255, (tmp.r + glow) * 255);
      data[i + 1] = Math.min(255, (tmp.g + glow * 0.62) * 255);
      data[i + 2] = Math.min(255, (tmp.b + glow * 0.32) * 255);
      data[i + 3] = 255;
    }
  }

  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Свет: один ключевой, один контровой, один холодный для стекла. */
export function addLights(scene) {
  const key = new THREE.DirectionalLight(0xffd9a8, 2.4);
  key.position.set(3.2, 4.6, 2.4);
  scene.add(key);

  const rim = new THREE.SpotLight(0xff9a48, 42, 22, 0.62, 0.85, 1.6);
  rim.position.set(-4.6, 3.4, -3.8);
  rim.target.position.set(0, 0.9, 0);
  scene.add(rim, rim.target);

  const cool = new THREE.PointLight(0x8fb6b0, 6, 14, 2);
  cool.position.set(-2.2, 1.4, 3.4);
  scene.add(cool);

  scene.add(new THREE.AmbientLight(0x2a1d12, 1.2));

  return { key, rim, cool };
}

/** Камера с перспективой «длинного объектива»: меньше искажений, дороже вид. */
export function createCamera() {
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 60);
  camera.position.set(0, 1.7, 7.4);
  return camera;
}

export function resize(renderer, camera, width, height) {
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  // На узких экранах отъезжаем, чтобы чашка не упиралась в край.
  camera.fov = width / height < 0.85 ? 44 : 34;
  camera.updateProjectionMatrix();
}
