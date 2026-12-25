import * as THREE from 'three';

/**
 * Световая панель за стаканом. Стекло ничего не показывает, если за ним
 * пустота: transmission преломляет то, что реально есть в сцене. Панель
 * из вертикальных полос делает преломление и дисперсию читаемыми —
 * это главный «вау»-момент сцены, а не декорация.
 */
export function createBackdrop() {
  const uniforms = {
    uTime: { value: 0 },
    uAspect: { value: 1 },
    uAgitate: { value: 0 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uAspect;
      uniform float uAgitate;
      varying vec2 vUv;

      void main() {
        vec2 uv = vUv;
        // Мягкое окно в центре: полосы живут только там, где есть стакан.
        vec2 c = uv - vec2(0.5, 0.58);
        float mask = smoothstep(0.52, 0.1, length(c * vec2(1.0, 1.35)));

        // Широкие полосы: медленно дышат, чтобы преломление не было статичным.
        float bars = sin(uv.x * 15.0 + sin(uv.y * 2.2 + uTime * 0.3) * 1.1);
        bars = smoothstep(-0.25, 1.0, bars);
        bars = pow(bars, 0.8);

        // Тёплый градиент снизу — как свет из-под стойки.
        vec3 warm = vec3(1.0, 0.62, 0.3);
        vec3 cool = vec3(0.55, 0.74, 0.78);
        vec3 col = mix(cool, warm, smoothstep(0.15, 0.9, uv.y));

        float alpha = mask * (0.1 + bars * 0.36) * (1.0 + uAgitate * 0.3);
        gl_FragColor = vec4(col * (0.45 + bars * 0.72), alpha);

        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 5.2), material);
  mesh.position.set(0, 0.35, -2.6);

  return {
    mesh,
    uniform: uniforms,
  };
}
