import * as THREE from 'three';

/**
 * Зерно: сферу деформируем в эллипсоид и продавливаем бороздку
 * по «плоской» стороне. Нормали пересчитываем после деформации,
 * иначе блики лягут неправильно.
 */
function beanGeometry() {
  const geo = new THREE.SphereGeometry(1, 40, 28);
  const pos = geo.attributes.position;

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    // Плоское зерно: длинное по X, узкое по Z.
    let px = x * 0.52;
    let py = y * 0.36;
    let pz = z * 0.3;

    // Бороздка идёт вдоль X по стороне +Z.
    const groove = Math.exp(-(py * py) / 0.006) * Math.max(0, pz);
    pz -= groove * 0.19;

    // Лёгкая асимметрия: одно зерно из ста не бывает идеальным.
    px += Math.sin(py * 9.0) * 0.006;

    pos.setXYZ(i, px, py, pz);
  }

  pos.needsUpdate = true;
  geo.computeVertexNormals();
  geo.computeBoundingSphere();

  return geo;
}

/**
 * Россыпь зёрен вокруг стакана. Позиции считаются на CPU —
 * 84 инстанса это меньше, чем стоимость одного лишнего прохода по сцене.
 */
export function createBeans(count = 84) {
  const geometry = beanGeometry();

  const material = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0,
    envMapIntensity: 0.85,
  });

  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;

  const beans = [];
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  for (let i = 0; i < count; i++) {
    beans.push({
      radius: 0.95 + Math.random() * 1.45,
      angle: Math.random() * Math.PI * 2,
      speed: (0.05 + Math.random() * 0.13) * (Math.random() < 0.5 ? -1 : 1),
      y: -1.15 + Math.random() * 2.3,
      bob: 0.12 + Math.random() * 0.3,
      bobSpeed: 0.5 + Math.random(),
      phase: Math.random() * Math.PI * 2,
      tilt: Math.random() * 0.9,
      spin: 0.2 + Math.random() * 0.7,
      // Тень-подцвет: у одних зёрен он холоднее, у других теплее.
      tint: 0.86 + Math.random() * 0.22,
    });
    mesh.setColorAt(i, color.setRGB(1, 1, 1));
  }

  const roastStops = [
    new THREE.Color(0xc49455), // светлая — сухое зерно
    new THREE.Color(0x8a5527), // средняя
    new THREE.Color(0x35211a), // тёмная
  ];

  function update(time, roast) {
    const t = Math.round(roast);
    const c = roastStops[Math.max(0, Math.min(2, t))];
    // Финальный аккорд: притушить, если объект не в фокусе.
    material.roughness = t === 0 ? 0.78 : t === 1 ? 0.6 : 0.38;

    for (let i = 0; i < count; i++) {
      const b = beans[i];
      const a = b.angle + time * b.speed;

      dummy.position.set(
        Math.cos(a) * b.radius,
        b.y + Math.sin(time * b.bobSpeed + b.phase) * b.bob,
        Math.sin(a) * b.radius - 0.4
      );

      // Медленное кувыркание вокруг собственной оси.
      dummy.rotation.set(
        b.tilt + time * b.spin * 0.6,
        a * 1.4,
        Math.sin(time * 0.4 + b.phase) * 0.6
      );

      const s = 0.145 + b.tint * 0.045;
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);

      color.copy(c).multiplyScalar(b.tint);
      mesh.setColorAt(i, color);
    }

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  return { mesh, update };
}
