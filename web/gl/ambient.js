import * as THREE from 'three';

/**
 * Живой фон вместо 3D-стакана для слабых устройств: один полноэкранный
 * шейдер (тёплые разводы кофе + дрейфующие огоньки). Без геометрии,
 * без преломления, без постобработки.
 */
export function createAmbient() {
  const uniforms = {
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uScroll: { value: 0 },
    uAgitate: { value: 0 },
    uRoast: { value: 1 },
    uPointer: { value: new THREE.Vector2() },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      precision mediump float;
      uniform float uTime, uAspect, uScroll, uAgitate, uRoast;
      uniform vec2 uPointer;
      varying vec2 vUv;

      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      float fbm(vec2 p) {
        float v = 0.0, a = 0.5;
        for (int i = 0; i < 3; i++) { v += a * noise(p); p *= 2.02; a *= 0.5; }
        return v;
      }

      void main() {
        vec2 uv = vUv;
        vec2 p = (uv - 0.5) * vec2(uAspect, 1.0);
        float t = uTime * 0.06;
        p += vec2(0.0, uScroll * 0.8) + uPointer * 0.05;

        vec2 q = vec2(fbm(p * 1.6 + t), fbm(p * 1.6 - t + 4.0));
        float f = fbm(p * 1.4 + q * 1.8 + vec2(t * 1.5, -t));

        vec3 ink = vec3(0.039, 0.027, 0.020);
        vec3 brown = vec3(0.23, 0.12, 0.05);
        vec3 amber = vec3(0.85, 0.50, 0.22);
        vec3 col = mix(ink, brown, smoothstep(0.25, 0.75, f));
        col = mix(col, amber, smoothstep(0.62, 0.95, f) * (0.35 + 0.1 * uRoast + uAgitate * 0.2));

        vec2 g = uv - vec2(0.7, 0.6);
        col += vec3(0.30, 0.15, 0.05) * exp(-dot(g, g) * 4.0) * (0.55 + 0.1 * sin(uTime * 0.5));

        for (int i = 0; i < 12; i++) {
          float fi = float(i);
          float sx = hash(vec2(fi, 1.0));
          float sp = 0.03 + hash(vec2(fi, 2.0)) * 0.05;
          float ph = hash(vec2(fi, 3.0));
          float y = fract(ph + uTime * sp);
          float x = sx + sin(uTime * 0.25 + fi * 2.0) * 0.04;
          vec2 d = (uv - vec2(x, y)) * vec2(uAspect, 1.0);
          float r = 0.025 + hash(vec2(fi, 4.0)) * 0.05;
          float a = smoothstep(r, 0.0, length(d)) * sin(y * 3.14159);
          col += vec3(1.0, 0.62, 0.30) * a * 0.22;
        }

        col *= 1.0 - dot(uv - 0.5, uv - 0.5) * 0.9;
        // Цвета заданы на глаз, переводим в линейное пространство: фон остаётся тёмным.
        col = pow(col, vec3(2.2));
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  return { scene, camera, uniforms, material };
}
