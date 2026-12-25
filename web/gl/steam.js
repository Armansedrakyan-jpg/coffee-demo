import * as THREE from 'three';
import { NOISE3D } from './glsl.js';

/**
 * Пар: instanced-квады, которые тащит по полю curl-noise.
 * Всё считает вершинный шейдер — CPU не тратит на это кадр.
 */
export function createSteam() {
  const count = 220;

  const base = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = base.index;
  geometry.setAttribute('position', base.attributes.position);
  geometry.setAttribute('uv', base.attributes.uv);
  geometry.instanceCount = count;

  const seed = new Float32Array(count * 3);
  const speed = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    seed[i * 3] = Math.random();
    seed[i * 3 + 1] = Math.random();
    seed[i * 3 + 2] = Math.random();
    speed[i] = 0.55 + Math.random() * 0.75;
  }

  geometry.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 3));
  geometry.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speed, 1));

  const uniforms = {
    uTime: { value: 0 },
    uDensity: { value: 1 },
    uTint: { value: new THREE.Color(0xffd7ae) },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: vertexShader(),
    fragmentShader: fragmentShader(),
  });

  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.position.y = -1.1;

  return { mesh, uniform: uniforms };
}

function vertexShader() {
  return /* glsl */ `
    uniform float uTime;
    uniform float uDensity;

    attribute vec3 aSeed;
    attribute float aSpeed;

    varying vec2 vUv;
    varying float vLife;
    varying float vSeed;

    ${NOISE3D}

    void main() {
      vUv = uv;
      vSeed = aSeed.z;

      // Жизнь частицы: рождается у поверхности кофе, умирает вверху.
      float life = fract(uTime * 0.085 * aSpeed + aSeed.x);
      vLife = life;

      vec3 origin = vec3(
        (aSeed.y - 0.5) * 0.9,
        0.56,
        (aSeed.z - 0.5) * 0.7
      );

      vec3 p = origin;
      p.y += life * 2.6 * aSpeed;
      p.x += (aSeed.y - 0.5) * life * 1.4;

      vec3 flow = curlNoise(p * 0.85 + vec3(0.0, -uTime * 0.18, aSeed.z * 3.0), 0.22);
      p += flow * life * (0.85 + aSeed.x * 0.7);

      float size = mix(0.15, 0.62, life) * (0.5 + aSeed.x * 0.7);
      float fade = sin(life * 3.14159);

      // Поворот квада, чтобы пар не читался как сетка.
      float a = aSeed.x * 6.2831 + uTime * 0.35 * (aSeed.y - 0.5);
      mat2 rot = mat2(cos(a), -sin(a), sin(a), cos(a));

      // Чуть вытянуто вверх: течение читается, но не превращается в «иглы».
      vec2 quad = vec2(size * 0.85, size * 1.35);

      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      mv.xy += rot * (position.xy * quad * fade + 1e-6);
      gl_Position = projectionMatrix * mv;
    }
  `;
}

function fragmentShader() {
  return /* glsl */ `
    uniform float uDensity;
    uniform vec3 uTint;

    varying vec2 vUv;
    varying float vLife;
    varying float vSeed;

    void main() {
      vec2 c = vUv - 0.5;
      float r = length(c);

      // Мягкое облако: без резкой кромки, растворяется к краям.
      float body = smoothstep(0.5, 0.02, r);
      body *= body;

      float life = sin(vLife * 3.14159);
      float alpha = body * life * life * 0.095 * uDensity;
      if (alpha < 0.0015) discard;

      vec3 col = mix(uTint, vec3(1.0, 0.88, 0.74), vSeed * 0.6);
      gl_FragColor = vec4(col, alpha);

      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }
  `;
}
