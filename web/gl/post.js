import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';

/** Финальный пас: дисперсия по краям кадра, виньетка, зерно. */
const FinishShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uAberration: { value: 1.0 },
    uGrain: { value: 0.05 },
    uVignette: { value: 1.0 },
    uFocus: { value: 0.5 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uAberration;
    uniform float uGrain;
    uniform float uVignette;
    uniform float uFocus;

    varying vec2 vUv;

    float hash(vec2 p) {
      return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
    }

    void main() {
      vec2 c = vUv - uFocus;
      float dist = length(c);

      // Хроматическая дисперсия растёт к краю кадра: центр остаётся резким,
      // а периферия «дышит» объективом. Так делает хорошая оптика, не фильтр.
      vec2 dir = normalize(c + 1e-5);
      float amount = dist * dist * 0.0075 * uAberration;

      vec3 col;
      col.r = texture2D(tDiffuse, vUv + dir * amount).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - dir * amount).b;

      // Виньетка: мягкое затемнение, не спор с текстом поверх.
      float vig = smoothstep(1.15, 0.28, dist * 1.45);
      col *= mix(1.0, vig, 0.55 * uVignette);

      // Зерно — аналоговая шероховатость, снимает «стерильность» CG.
      float n = hash(vUv * 900.0 + fract(uTime) * 120.0) - 0.5;
      col += n * uGrain;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export function createPost(renderer, scene, camera, { width, height, pixelRatio, quality = 'high' }) {
  // Мультисэмпл-таргет: композитор рендерит в FBO, поэтому обычный
  // antialias рендерера здесь не работает.
  const target = new THREE.WebGLRenderTarget(width * pixelRatio, height * pixelRatio, {
    type: THREE.HalfFloatType,
    samples: quality === 'low' ? 0 : 4,
  });

  const composer = new EffectComposer(renderer, target);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloom = new UnrealBloomPass(
    new THREE.Vector2(width, height),
    0.42, // strength: подсветка борта и пара, не «неон»
    0.85, // radius
    0.72  // threshold: в bloom попадает только реально яркое
  );
  bloom.enabled = quality !== 'low';
  composer.addPass(bloom);

  // OutputPass переводит в sRGB и применяет ACES. Всё, что после него,
  // работает уже в экранном пространстве.
  composer.addPass(new OutputPass());

  const finish = new ShaderPass(FinishShader);
  composer.addPass(finish);

  return {
    composer,
    bloom,
    finish,
    setQuality(pr, w, h) {
      bloom.enabled = false;
      composer.setPixelRatio(pr);
      composer.setSize(w, h);
    },
    setSize(w, h) {
      composer.setSize(w, h);
      bloom.resolution.set(w, h);
    },
    render(dt, t) {
      finish.uniforms.uTime.value = t;
      composer.render(dt);
    },
  };
}
