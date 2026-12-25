import * as THREE from 'three';

/**
 * Стакан — замкнутая оболочка стекла (внешняя стенка → борт → внутренняя),
 * поэтому transmission считает реальную толщину и даёт правдоподобную
 * дисперсию на кромках, а не плоскую «стеклянность».
 */
function glassProfile() {
  const pts = [];
  const push = (x, y) => pts.push(new THREE.Vector2(x, y));

  push(0.0, 0.17);   // центр внутреннего дна
  push(0.06, 0.17);
  push(0.6, 0.13);
  push(0.79, 1.9);   // внутренняя стенка
  push(0.9, 2.06);
  push(0.93, 2.12);  // борт
  push(0.92, 2.2);
  push(0.885, 2.2);
  push(0.86, 2.1);
  push(0.735, 0.16); // внешняя стенка
  push(0.7, 0.0);    // дно снаружи
  push(0.0, 0.0);

  return pts;
}

/** Cheap glass without transmission: no extra scene render pass. */
export function createLiteGlassMaterial() {
  return new THREE.MeshStandardMaterial({
    color: 0xffe9d2,
    roughness: 0.12,
    metalness: 0.0,
    transparent: true,
    opacity: 0.2,
    envMapIntensity: 1.6,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
}

export function createCup(quality = 'high') {
  const group = new THREE.Group();

  const glass = new THREE.Mesh(
    new THREE.LatheGeometry(glassProfile(), 128),
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0,
      roughness: 0.045,
      transmission: 1,
      thickness: 0.42,
      ior: 1.5,
      dispersion: 2.6,
      specularIntensity: 1,
      specularColor: 0xfff2e2,
      clearcoat: 1,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.15,
      attenuationColor: new THREE.Color(0xffe2c0),
      attenuationDistance: 2.4,
      side: THREE.DoubleSide,
      transparent: false,
      depthWrite: true,
    })
  );
  glass.position.y = -1.1;
  if (quality === 'low') {
    glass.material.dispose();
    glass.material = createLiteGlassMaterial();
    glass.geometry.dispose();
    glass.geometry = new THREE.LatheGeometry(glassProfile(), 48);
  }
  group.add(glass);

  // Кофе внутри: почти чёрная жидкость с маслянистым бликом.
  const liquid = new THREE.Mesh(
    new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.0, 0.3),
        new THREE.Vector2(0.66, 0.32),
        new THREE.Vector2(0.76, 1.62),
        new THREE.Vector2(0.755, 1.66),
        new THREE.Vector2(0.0, 1.66),
      ],
      96
    ),
    new THREE.MeshPhysicalMaterial({
      color: 0x2a1408,
      roughness: 0.08,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0.05,
      emissive: new THREE.Color(0x231005),
      emissiveIntensity: 0.55,
      envMapIntensity: 0.8,
    })
  );
  liquid.position.y = -1.1;
  group.add(liquid);

  // Кремá (crema) — поверхность с рябью, чтобы жидкость «жила».
  const surface = new THREE.Mesh(
    new THREE.CircleGeometry(0.752, 96),
    createSurfaceMaterial()
  );
  surface.rotation.x = -Math.PI / 2;
  surface.position.y = -1.1 + 1.66;
  group.add(surface);

  // Светящееся кольцо у дна — подсветка стойки, читается сквозь стекло.
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.72, 0.86, 96),
    new THREE.MeshBasicMaterial({
      color: 0xd98f4f,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = -1.09;
  group.add(ring);

  return {
    group,
    glass,
    liquid,
    surface,
    ring,
    uniform: surface.material.userData.uniform,
  };
}

/** Рябь на поверхности: две встречные синусоиды + всплеск от движения. */
function createSurfaceMaterial() {
  const uniforms = {
    uTime: { value: 0 },
    uAgitate: { value: 0 },
  };

  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uAgitate;
      varying vec2 vUv;
      varying float vWave;

      void main() {
        vUv = uv;
        vec3 p = position;
        float d = length(p.xy);
        float w =
          sin(d * 11.0 - uTime * 1.6) * 0.004 +
          sin(p.x * 7.0 + uTime * 0.9) * cos(p.y * 6.0 - uTime * 1.1) * 0.005;
        w *= 0.6 + uAgitate * 2.2;
        p.z += w;
        // Край чуть приподнят — мениск у стенки.
        p.z += smoothstep(0.55, 0.78, d) * 0.02;
        vWave = w;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vWave;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }

      void main() {
        vec2 c = vUv - 0.5;
        float r = length(c);
        // Кремá: тёплый венок по краю, темнее к центру.
        vec3 crema = mix(vec3(0.36, 0.2, 0.09), vec3(0.72, 0.44, 0.22), smoothstep(0.12, 0.44, r));
        // Микро-пятна пены.
        float speck = hash(floor(vUv * 90.0));
        crema += (speck - 0.5) * 0.05;
        // Блик от ключевого света.
        float spec = pow(max(0.0, dot(normalize(vec3(c.x, c.y, 0.5)), normalize(vec3(0.4, 0.7, 0.6)))), 12.0);
        crema += spec * 0.5;
        crema += vWave * 14.0;
        float alpha = 1.0 - smoothstep(0.46, 0.5, r);
        gl_FragColor = vec4(crema, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  mat.userData.uniform = uniforms;
  return mat;
}
