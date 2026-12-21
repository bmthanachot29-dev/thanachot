import * as THREE from 'three';
import { PlantKind, ZoneId } from '../types/farm';

const matCache = {
  stemGreen: new THREE.MeshStandardMaterial({ color: 0x3b7a38, roughness: 0.78, metalness: 0 }),
  darkTrunk: new THREE.MeshStandardMaterial({ color: 0x6b472b, roughness: 0.9, metalness: 0 }),
  leafLush: new THREE.MeshStandardMaterial({ color: 0x2f8545, roughness: 0.68, metalness: 0 }),
  leafBright: new THREE.MeshStandardMaterial({ color: 0x4ca64e, roughness: 0.62, metalness: 0 }),
  leafDeep: new THREE.MeshStandardMaterial({ color: 0x1f6338, roughness: 0.72, metalness: 0 }),
  steel: new THREE.MeshStandardMaterial({ color: 0x5c6d76, roughness: 0.34, metalness: 0.85 }),
  darkSteel: new THREE.MeshStandardMaterial({ color: 0x2c3e45, roughness: 0.4, metalness: 0.8 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xc29b46, roughness: 0.32, metalness: 0.82 }),
  pvc: new THREE.MeshStandardMaterial({ color: 0xe6eff5, roughness: 0.36, metalness: 0.05 }),
  pvcJoint: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.42, metalness: 0.15 }),
  pumpBlue: new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.38, metalness: 0.45 }),
  solarDark: new THREE.MeshStandardMaterial({ color: 0x0f2744, roughness: 0.22, metalness: 0.65 }),
};

function makeLeafBlade(colorMat: THREE.Material, length = 0.52, width = 0.22): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(width * 0.7, length * 0.45, 0, length);
  shape.quadraticCurveTo(-width * 0.7, length * 0.45, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 1 });
  const mesh = new THREE.Mesh(geo, colorMat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Multi-part procedural plant models grounded at y = 0 (bottom-center pivot).
 */
export function createPlantModel(kind: PlantKind): THREE.Group {
  const group = new THREE.Group();

  // Small terracotta soil collar / mulch mound at base
  const mulch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.34, 0.07, 12),
    new THREE.MeshStandardMaterial({ color: 0x5c402c, roughness: 0.95 })
  );
  mulch.position.y = 0.035;
  mulch.receiveShadow = true;
  group.add(mulch);

  // Zone A: Flowering Plants
  if (kind === 'rose' || kind === 'marigold' || kind === 'lavender' || kind === 'hibiscus') {
    const petalColor =
      kind === 'rose'
        ? 0xe11d48
        : kind === 'marigold'
          ? 0xf59e0b
          : kind === 'lavender'
            ? 0x8b5cf6
            : 0xdc2626;
    const petalMat = new THREE.MeshStandardMaterial({ color: petalColor, roughness: 0.52, metalness: 0 });
    const centerMat = new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55 });

    // Foliage base leaves
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const leaf = makeLeafBlade(i % 2 === 0 ? matCache.leafLush : matCache.leafBright, 0.38, 0.22);
      leaf.position.set(0, 0.08, 0);
      leaf.rotation.set(-0.95, ang, 0);
      group.add(leaf);
    }

    const stemCount = kind === 'lavender' ? 7 : 5;
    for (let i = 0; i < stemCount; i++) {
      const angle = (i / stemCount) * Math.PI * 2 + 0.2;
      const r = 0.09 + (i % 2) * 0.1;
      const h = (kind === 'hibiscus' ? 0.95 : 0.72) + (i % 3) * 0.12;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.028, h, 6), matCache.stemGreen);
      stem.position.set(Math.cos(angle) * r, h / 2 + 0.04, Math.sin(angle) * r);
      stem.rotation.z = -Math.cos(angle) * 0.14;
      stem.rotation.x = Math.sin(angle) * 0.14;
      stem.castShadow = true;
      group.add(stem);

      const topX = Math.cos(angle) * (r + Math.sin(0.14) * h * 0.5);
      const topZ = Math.sin(angle) * (r + Math.sin(0.14) * h * 0.5);
      const topY = h + 0.04;

      if (kind === 'lavender') {
        for (let j = 0; j < 4; j++) {
          const bud = new THREE.Mesh(new THREE.OctahedronGeometry(0.065 - j * 0.008, 1), petalMat);
          bud.position.set(topX, topY - 0.12 + j * 0.075, topZ);
          bud.castShadow = true;
          group.add(bud);
        }
      } else {
        // Multi-petal blossom
        const flower = new THREE.Group();
        flower.position.set(topX, topY, topZ);
        const petals = kind === 'marigold' ? 8 : 6;
        for (let p = 0; p < petals; p++) {
          const pa = (p / petals) * Math.PI * 2;
          const petal = new THREE.Mesh(new THREE.SphereGeometry(kind === 'hibiscus' ? 0.095 : 0.075, 8, 6), petalMat);
          petal.scale.set(1.2, 0.45, 0.9);
          petal.position.set(Math.cos(pa) * 0.08, 0, Math.sin(pa) * 0.08);
          petal.rotation.y = -pa;
          petal.castShadow = true;
          flower.add(petal);
        }
        const core = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), centerMat);
        core.position.y = 0.02;
        flower.add(core);
        group.add(flower);
      }
    }
    return group;
  }

  // Zone B: Ornamental Foliage
  if (kind === 'monstera' || kind === 'fern' || kind === 'snake' || kind === 'aglaonema') {
    if (kind === 'snake') {
      const bladeMat = new THREE.MeshStandardMaterial({ color: 0x2a7a42, roughness: 0.55 });
      const edgeMat = new THREE.MeshStandardMaterial({ color: 0xb4ca45, roughness: 0.58 });
      for (let i = 0; i < 8; i++) {
        const ang = (i / 8) * Math.PI * 2;
        const h = 0.68 + (i % 3) * 0.22;
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.14, h, 0.025), i % 2 === 0 ? bladeMat : edgeMat);
        blade.position.set(Math.cos(ang) * 0.11, h / 2 + 0.04, Math.sin(ang) * 0.11);
        blade.rotation.y = -ang + Math.PI / 2;
        blade.rotation.x = 0.12 + (i % 2) * 0.08;
        blade.castShadow = true;
        group.add(blade);
      }
      return group;
    }

    const leafMat =
      kind === 'aglaonema'
        ? new THREE.MeshStandardMaterial({ color: 0xc2415c, roughness: 0.55 })
        : kind === 'fern'
          ? matCache.leafBright
          : matCache.leafDeep;
    const count = kind === 'fern' ? 12 : 7;
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2;
      const len = kind === 'monstera' ? 0.62 : kind === 'fern' ? 0.72 : 0.48;
      const width = kind === 'monstera' ? 0.42 : kind === 'fern' ? 0.18 : 0.28;
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, 0.35 + (i % 2) * 0.18, 6), matCache.stemGreen);
      stem.position.set(Math.cos(ang) * 0.08, 0.24, Math.sin(ang) * 0.08);
      stem.rotation.z = -Math.cos(ang) * 0.35;
      stem.rotation.x = Math.sin(ang) * 0.35;
      group.add(stem);

      const blade = makeLeafBlade(i % 3 === 0 ? matCache.leafLush : leafMat, len, width);
      blade.position.set(Math.cos(ang) * 0.18, 0.42 + (i % 2) * 0.12, Math.sin(ang) * 0.18);
      blade.rotation.order = 'YXZ';
      blade.rotation.y = -ang + Math.PI / 2;
      blade.rotation.x = -0.82 - (i % 3) * 0.15;
      group.add(blade);
    }
    return group;
  }

  // Zone C: Kitchen Vegetables
  if (kind === 'tomato' || kind === 'lettuce' || kind === 'basil' || kind === 'chili') {
    if (kind === 'lettuce') {
      const lettuceMat = new THREE.MeshStandardMaterial({ color: 0x65c44c, roughness: 0.65 });
      const innerMat = new THREE.MeshStandardMaterial({ color: 0x9ce26f, roughness: 0.6 });
      for (let ring = 0; ring < 3; ring++) {
        const num = ring === 0 ? 5 : ring === 1 ? 7 : 9;
        for (let i = 0; i < num; i++) {
          const ang = (i / num) * Math.PI * 2 + ring * 0.3;
          const petal = new THREE.Mesh(
            new THREE.SphereGeometry(0.14 + ring * 0.035, 8, 6),
            ring === 0 ? innerMat : lettuceMat
          );
          petal.scale.set(1.1, 0.5, 0.85);
          const dist = 0.08 + ring * 0.11;
          petal.position.set(Math.cos(ang) * dist, 0.18 - ring * 0.025, Math.sin(ang) * dist);
          petal.rotation.y = -ang;
          petal.rotation.z = -0.45 - ring * 0.18;
          petal.castShadow = true;
          group.add(petal);
        }
      }
      return group;
    }

    if (kind === 'basil') {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        const h = 0.42 + (i % 2) * 0.15;
        const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.025, h, 6), matCache.stemGreen);
        stalk.position.set(Math.cos(ang) * 0.1, h / 2 + 0.04, Math.sin(ang) * 0.1);
        stalk.castShadow = true;
        group.add(stalk);

        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16, 1), i % 2 === 0 ? matCache.leafLush : matCache.leafBright);
        crown.scale.set(1.05, 0.78, 1.05);
        crown.position.set(Math.cos(ang) * 0.12, h + 0.05, Math.sin(ang) * 0.12);
        crown.castShadow = true;
        group.add(crown);
      }
      return group;
    }

    // Tomato or Chili with wooden stake & fruits
    const stake = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.028, 1.25, 6),
      new THREE.MeshStandardMaterial({ color: 0xa17a50, roughness: 0.9 })
    );
    stake.position.set(0.06, 0.62, -0.05);
    stake.castShadow = true;
    group.add(stake);

    const vine = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.036, 0.95, 7), matCache.stemGreen);
    vine.position.y = 0.5;
    vine.castShadow = true;
    group.add(vine);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const y = 0.34 + i * 0.12;
      const bush = new THREE.Mesh(new THREE.DodecahedronGeometry(0.19 - i * 0.01, 1), i % 2 === 0 ? matCache.leafLush : matCache.leafDeep);
      bush.position.set(Math.cos(ang) * 0.14, y, Math.sin(ang) * 0.14);
      bush.castShadow = true;
      group.add(bush);
    }

    const fruitMat = new THREE.MeshStandardMaterial({
      color: kind === 'tomato' ? 0xef4444 : 0xdc2626,
      roughness: 0.28,
      metalness: 0.05,
    });
    for (let f = 0; f < 6; f++) {
      const ang = (f / 6) * Math.PI * 2 + 0.4;
      const fruit =
        kind === 'tomato'
          ? new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 8), fruitMat)
          : new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.16, 7), fruitMat);
      fruit.position.set(Math.cos(ang) * 0.24, 0.38 + (f % 3) * 0.18, Math.sin(ang) * 0.24);
      if (kind === 'chili') fruit.rotation.z = Math.PI;
      fruit.castShadow = true;
      group.add(fruit);
    }
    return group;
  }

  // Zone D: Fruit Trees (lime, orange, mango, lemon)
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.115, 0.95, 8), matCache.darkTrunk);
  trunk.position.y = 0.48;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  // Two angled primary branches
  for (let b = 0; b < 3; b++) {
    const ba = (b / 3) * Math.PI * 2 + 0.3;
    const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.055, 0.48, 6), matCache.darkTrunk);
    branch.position.set(Math.cos(ba) * 0.12, 0.95, Math.sin(ba) * 0.12);
    branch.rotation.z = -Math.cos(ba) * 0.55;
    branch.rotation.x = Math.sin(ba) * 0.55;
    branch.castShadow = true;
    group.add(branch);
  }

  // Layered canopy clusters
  const canopyPositions = [
    { x: 0, y: 1.38, z: 0, r: 0.48 },
    { x: 0.32, y: 1.18, z: 0.14, r: 0.36 },
    { x: -0.28, y: 1.2, z: -0.18, r: 0.38 },
    { x: 0.08, y: 1.22, z: -0.32, r: 0.34 },
    { x: -0.12, y: 1.15, z: 0.3, r: 0.34 },
  ];
  canopyPositions.forEach((cp, idx) => {
    const cluster = new THREE.Mesh(
      new THREE.DodecahedronGeometry(cp.r, 1),
      idx % 2 === 0 ? matCache.leafLush : matCache.leafDeep
    );
    cluster.position.set(cp.x, cp.y, cp.z);
    cluster.scale.set(1.05, 0.88, 1.05);
    cluster.castShadow = true;
    cluster.receiveShadow = true;
    group.add(cluster);
  });

  // Fruits hanging on canopy
  const fruitColor =
    kind === 'lime' ? 0x65a30d : kind === 'orange' ? 0xf97316 : kind === 'mango' ? 0xfacc15 : 0xeab308;
  const fMat = new THREE.MeshStandardMaterial({ color: fruitColor, roughness: 0.32 });
  for (let i = 0; i < 6; i++) {
    const fa = (i / 6) * Math.PI * 2;
    const fruit = new THREE.Mesh(
      kind === 'mango' ? new THREE.SphereGeometry(0.085, 10, 8) : new THREE.SphereGeometry(0.072, 10, 8),
      fMat
    );
    if (kind === 'mango') fruit.scale.set(0.82, 1.22, 0.82);
    fruit.position.set(Math.cos(fa) * 0.44, 1.05 + (i % 2) * 0.22, Math.sin(fa) * 0.44);
    fruit.castShadow = true;
    group.add(fruit);
  }
  return group;
}

/**
 * Elevated Water Storage Tank with visible dynamic water volume cylinder.
 */
export function createWaterTankModel(gaugeTex: THREE.CanvasTexture): {
  group: THREE.Group;
  waterMesh: THREE.Mesh;
} {
  const group = new THREE.Group();

  // Concrete pad
  const pad = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 0.16, 2.7),
    new THREE.MeshStandardMaterial({ color: 0xbec7c2, roughness: 0.85 })
  );
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  group.add(pad);

  // Steel stand legs + cross bracing
  const legOffsets = [
    [-0.85, -0.85],
    [0.85, -0.85],
    [-0.85, 0.85],
    [0.85, 0.85],
  ];
  legOffsets.forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.05, 0.14), matCache.darkSteel);
    leg.position.set(lx, 0.68, lz);
    leg.castShadow = true;
    group.add(leg);
  });

  // Top steel platform
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.38, 0.14, 24), matCache.steel);
  platform.position.y = 1.22;
  platform.castShadow = true;
  platform.receiveShadow = true;
  group.add(platform);

  // Translucent fiberglass outer tank shell
  const tankShell = new THREE.Mesh(
    new THREE.CylinderGeometry(1.16, 1.16, 2.45, 28),
    new THREE.MeshPhysicalMaterial({
      color: 0xdbeafe,
      transparent: true,
      opacity: 0.34,
      roughness: 0.14,
      metalness: 0.05,
      depthWrite: false,
    })
  );
  tankShell.position.y = 2.52;
  tankShell.renderOrder = 3;
  group.add(tankShell);

  // Inner animated water volume
  const waterGeo = new THREE.CylinderGeometry(1.09, 1.09, 1, 24);
  // Shift pivot to bottom of cylinder so scaling Y rises upward cleanly
  waterGeo.translate(0, 0.5, 0);
  const waterMesh = new THREE.Mesh(
    waterGeo,
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0369a1,
      emissiveIntensity: 0.18,
      roughness: 0.15,
      metalness: 0.1,
      transparent: true,
      opacity: 0.88,
    })
  );
  waterMesh.position.y = 1.32;
  waterMesh.scale.y = 1.8;
  waterMesh.renderOrder = 2;
  group.add(waterMesh);

  // Tank bottom & top structural rims
  const bottomRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.06, 10, 28), matCache.darkSteel);
  bottomRim.rotation.x = Math.PI / 2;
  bottomRim.position.y = 1.34;
  group.add(bottomRim);

  const midRim = new THREE.Mesh(new THREE.TorusGeometry(1.17, 0.04, 10, 28), matCache.steel);
  midRim.rotation.x = Math.PI / 2;
  midRim.position.y = 2.52;
  group.add(midRim);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.95, 1.22, 0.32, 28),
    new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.35, metalness: 0.25 })
  );
  cap.position.y = 3.88;
  cap.castShadow = true;
  group.add(cap);

  const hatch = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.34, 0.14, 16),
    matCache.darkSteel
  );
  hatch.position.y = 4.08;
  group.add(hatch);

  // Gauge decal strip facing front
  const gaugePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 2.2),
    new THREE.MeshBasicMaterial({ map: gaugeTex, transparent: true, depthWrite: false })
  );
  gaugePlane.position.set(0, 2.52, 1.19);
  gaugePlane.renderOrder = 4;
  group.add(gaugePlane);

  // Outlet flange towards pump
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.26, 12), matCache.brass);
  flange.rotation.z = Math.PI / 2;
  flange.position.set(1.22, 1.56, 0);
  group.add(flange);

  return { group, waterMesh };
}

/**
 * Multi-part Electric Water Pump with spinning impeller blade & LED status indicator.
 */
export function createWaterPumpModel(): {
  group: THREE.Group;
  impeller: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  // Base concrete block
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(1.45, 0.22, 1.05),
    new THREE.MeshStandardMaterial({ color: 0x9aa59f, roughness: 0.88 })
  );
  base.position.y = 0.11;
  base.castShadow = true;
  base.receiveShadow = true;
  group.add(base);

  // Motor body
  const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.72, 18), matCache.pumpBlue);
  motor.rotation.z = Math.PI / 2;
  motor.position.set(-0.2, 0.56, 0);
  motor.castShadow = true;
  group.add(motor);

  // Cooling fins
  for (let i = 0; i < 6; i++) {
    const fin = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.035, 18), matCache.darkSteel);
    fin.rotation.z = Math.PI / 2;
    fin.position.set(-0.46 + i * 0.1, 0.56, 0);
    group.add(fin);
  }

  // Pump volute housing
  const volute = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.28, 20), matCache.steel);
  volute.rotation.z = Math.PI / 2;
  volute.position.set(0.32, 0.56, 0);
  volute.castShadow = true;
  group.add(volute);

  // Discharge vertical collar
  const discharge = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.34, 12), matCache.brass);
  discharge.position.set(0.32, 0.96, 0);
  group.add(discharge);

  // Spinning impeller indicator on front end of pump
  const impeller = new THREE.Group();
  impeller.position.set(0.47, 0.56, 0);
  for (let b = 0; b < 4; b++) {
    const blade = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.38, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.28, metalness: 0.5 })
    );
    blade.rotation.x = (b / 4) * Math.PI * 2;
    impeller.add(blade);
  }
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), matCache.brass);
  impeller.add(hub);
  group.add(impeller);

  // Junction box + status LED on top of motor
  const jbox = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.28), matCache.darkSteel);
  jbox.position.set(-0.22, 0.94, 0);
  group.add(jbox);

  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    emissive: 0x000000,
    emissiveIntensity: 0,
    roughness: 0.2,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), ledMat);
  led.position.set(-0.22, 1.04, 0);
  group.add(led);

  return { group, impeller, ledMat };
}

/**
 * Solenoid Valve housing along PVC branch line.
 */
export function createSolenoidValve(colorHex: number): {
  group: THREE.Group;
  capMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.32), matCache.brass);
  body.castShadow = true;
  group.add(body);

  const capMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.26, 12), capMat);
  coil.position.y = 0.24;
  coil.castShadow = true;
  group.add(coil);

  return { group, capMat };
}

/**
 * Rotating sprinkler head mounted on PVC riser pipe.
 */
export function createSprinklerModel(): {
  group: THREE.Group;
  head: THREE.Group;
} {
  const group = new THREE.Group();

  const riser = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.56, 10), matCache.pvc);
  riser.position.y = 0.28;
  riser.castShadow = true;
  group.add(riser);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.08, 12), matCache.darkSteel);
  collar.position.y = 0.56;
  group.add(collar);

  const head = new THREE.Group();
  head.position.y = 0.64;

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.075, 0.12, 12), matCache.brass);
  head.add(cap);

  // Dual angled nozzle arms
  for (let i = 0; i < 2; i++) {
    const dir = i === 0 ? 1 : -1;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.26, 8), matCache.brass);
    arm.rotation.z = dir * 1.15;
    arm.position.set(dir * 0.12, 0.04, 0);
    head.add(arm);

    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 6), matCache.pumpBlue);
    tip.position.set(dir * 0.24, 0.09, 0);
    head.add(tip);
  }
  group.add(head);

  return { group, head };
}

/**
 * Soil moisture sensor stake with dual prongs & status LED.
 */
export function createMoistureSensorModel(): {
  group: THREE.Group;
  ledMat: THREE.MeshStandardMaterial;
} {
  const group = new THREE.Group();

  // Dual metal prongs inserted into soil
  for (const dx of [-0.045, 0.045]) {
    const prong = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.28, 0.014), matCache.steel);
    prong.position.set(dx, 0.14, 0);
    group.add(prong);
  }

  // Stem post
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), matCache.darkSteel);
  post.position.y = 0.36;
  group.add(post);

  // Weatherproof PCB housing
  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.3, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 })
  );
  box.position.y = 0.58;
  box.castShadow = true;
  group.add(box);

  // Small blue solar cap on sensor
  const cap = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.16), matCache.solarDark);
  cap.position.y = 0.74;
  group.add(cap);

  // Moisture indicator LED
  const ledMat = new THREE.MeshStandardMaterial({
    color: 0x16a34a,
    emissive: 0x16a34a,
    emissiveIntensity: 0.75,
    roughness: 0.2,
  });
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), ledMat);
  led.position.set(0, 0.61, 0.075);
  group.add(led);

  return { group, ledMat };
}

/**
 * Weather station mast with DHT22 louvered radiation shield & solar panel.
 */
export function createWeatherStationModel(): THREE.Group {
  const group = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.14, 14), matCache.steel);
  base.position.y = 0.07;
  group.add(base);

  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 2.7, 10), matCache.pvc);
  mast.position.y = 1.42;
  mast.castShadow = true;
  group.add(mast);

  // Louvered white DHT22 radiation shield
  for (let i = 0; i < 4; i++) {
    const disc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.22, 0.055, 16),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45 })
    );
    disc.position.y = 1.95 + i * 0.085;
    disc.castShadow = true;
    group.add(disc);
  }

  // Tilted solar panel
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.06), matCache.steel);
  arm.position.set(0.24, 2.48, 0);
  group.add(arm);

  const panelFrame = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.05, 0.56), matCache.steel);
  panelFrame.position.set(0.55, 2.58, 0);
  panelFrame.rotation.z = -0.32;
  panelFrame.castShadow = true;
  group.add(panelFrame);

  const panel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.02, 0.48), matCache.solarDark);
  panel.position.set(0.55, 2.61, 0);
  panel.rotation.z = -0.32;
  group.add(panel);

  // Mini anemometer top cups
  const spindle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.28, 6), matCache.darkSteel);
  spindle.position.y = 2.86;
  group.add(spindle);
  for (let c = 0; c < 3; c++) {
    const ca = (c / 3) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6), matCache.steel);
    rod.rotation.z = Math.PI / 2;
    rod.rotation.y = ca;
    rod.position.set(Math.cos(ca) * 0.12, 2.98, Math.sin(ca) * 0.12);
    group.add(rod);

    const cup = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), matCache.pumpBlue);
    cup.position.set(Math.cos(ca) * 0.24, 2.98, Math.sin(ca) * 0.24);
    group.add(cup);
  }

  return group;
}

/**
 * ESP32 IoT Controller Box mounted on steel post.
 */
export function createControlBoxModel(): {
  group: THREE.Group;
  screenMat: THREE.MeshBasicMaterial;
} {
  const group = new THREE.Group();

  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 1.35, 10), matCache.darkSteel);
  post.position.y = 0.675;
  post.castShadow = true;
  group.add(post);

  const box = new THREE.Mesh(
    new THREE.BoxGeometry(0.86, 0.96, 0.42),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.35 })
  );
  box.position.y = 1.55;
  box.castShadow = true;
  group.add(box);

  // White inner door trim
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.86, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.42 })
  );
  door.position.set(0, 1.55, 0.21);
  group.add(door);

  // Simulated OLED status screen on door
  const screenMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.28), screenMat);
  screen.position.set(0, 1.72, 0.236);
  group.add(screen);

  // Relay indicator dots
  for (let i = 0; i < 4; i++) {
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.032, 10),
      new THREE.MeshBasicMaterial({ color: [0xec4899, 0x10b981, 0xf59e0b, 0x0ea5e9][i] })
    );
    dot.position.set(-0.18 + i * 0.12, 1.44, 0.236);
    group.add(dot);
  }

  // WiFi/MQTT antenna
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.024, 0.46, 8), matCache.darkSteel);
  antenna.position.set(0.32, 2.24, 0);
  group.add(antenna);

  return { group, screenMat };
}

/**
 * Simple wooden perimeter fence along garden edges (keeps outdoor horizon open).
 */
export function createPerimeterFence(woodTex: THREE.CanvasTexture): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 });

  const addRailSegment = (x1: number, z1: number, x2: number, z2: number) => {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const len = Math.hypot(dx, dz);
    const angle = Math.atan2(dx, dz);

    const seg = new THREE.Group();
    seg.position.set((x1 + x2) / 2, 0, (z1 + z2) / 2);
    seg.rotation.y = angle;

    const r1 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, len), mat);
    r1.position.y = 0.42;
    r1.castShadow = true;
    seg.add(r1);

    const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.09, len), mat);
    r2.position.y = 0.78;
    r2.castShadow = true;
    seg.add(r2);

    const posts = Math.max(2, Math.round(len / 2.6) + 1);
    for (let i = 0; i < posts; i++) {
      const z = -len / 2 + (i / (posts - 1)) * len;
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.96, 0.14), mat);
      post.position.set(0, 0.48, z);
      post.castShadow = true;
      seg.add(post);
    }
    group.add(seg);
  };

  // Back fence, left fence, right fence (front left open for inviting camera view)
  addRailSegment(-10.8, -8.5, 10.8, -8.5);
  addRailSegment(-10.8, -8.5, -10.8, 7.6);
  addRailSegment(10.8, -8.5, 10.8, 7.6);

  return group;
}

/**
 * Background trees to frame the outdoor farm horizon naturally.
 */
export function createBackdropTree(seed: number): THREE.Group {
  const group = new THREE.Group();
  const h = 2.6 + (seed % 3) * 0.55;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, h, 7), matCache.darkTrunk);
  trunk.position.y = h / 2;
  trunk.castShadow = true;
  group.add(trunk);

  const foliageColor = seed % 2 === 0 ? 0x3b7d41 : 0x2f6b3a;
  const folMat = new THREE.MeshStandardMaterial({ color: foliageColor, roughness: 0.78 });
  const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15, 1), folMat);
  c1.position.set(0, h + 0.4, 0);
  c1.castShadow = true;
  group.add(c1);

  const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 1), matCache.leafLush);
  c2.position.set(0.6, h + 0.1, 0.2);
  c2.castShadow = true;
  group.add(c2);

  return group;
}

export function getZoneColorHex(zoneId: ZoneId): number {
  switch (zoneId) {
    case 'A':
      return 0xec4899;
    case 'B':
      return 0x10b981;
    case 'C':
      return 0xf59e0b;
    case 'D':
      return 0x0ea5e9;
  }
}
