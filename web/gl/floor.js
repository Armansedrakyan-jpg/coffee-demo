import * as THREE from 'three';

/**
 * Стойка: круг из света под стаканом. Не настоящая плоскость с отражением
 * (оно дорого и здесь не нужно) — а шейдер, который рисует световое пятно,
 * мягкую тень от стакана и расходящиеся круги от «возбуждения».
 * Так дешевле и, главное, контрастнее: объект получает опору.
 */
export function createFloor() {
  const uniforms = {
    uTime: { value: 0 },
    uAgitate: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAgitate;
      varying vec2 vUv;

      void main() {
        vec2 c = (vUv - 0.5) * 2.0;
        float r = length(c);
        float a = atan(c.y, c.x);

        // Основное пятно под стаканом.
        float pool = exp(-r * r * 4.2) * 0.5;

        // Тень от стакана: плотнее там, где дно ближе к камере.
        float shadow = smoothstep(0.42, 0.0, r) * 0.34;
        pool -= shadow * 0.55;

        // Круги возбуждения: бегут наружу, когда пользователь двигает ползунок.
        float rings = sin(r * 14.0 - uTime * 3.0) * 0.5 + 0.5;
        rings *= smoothstep(0.15, 0.9, r) * smoothstep(1.35, 0.7, r);
        rings *= 0.12 * uAgitate;

        // Радиальный градиент к краю, чтобы не было видно границы плоскости.
        float edge = smoothstep(1.5, 0.35, r);

        vec3 warm = vec3(0.85, 0.56, 0.31);
        vec3 col = warm * (max(0.0, pool) + rings);

        float alpha = max(0.0, pool + rings * 0.8) * edge;
        if (alpha < 0.002) discard;

        gl_FragColor = vec4(col, alpha);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.y = -1.14;

  return {
    mesh,
    update(time, agitate) {
      uniforms.uTime.value = time;
      uniforms.uAgitate.value = agitate;
    },
  };
}
