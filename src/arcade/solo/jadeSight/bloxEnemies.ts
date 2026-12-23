import * as THREE from 'three';

export type EnemyType = 'ash_stalker' | 'bronze_sentinel' | 'ember_acolyte' | 'boss_warden';

export interface FastEnemyHandle {
  group: THREE.Group;
  hitMats: THREE.MeshLambertMaterial[];
  origColors: number[];
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  weaponPivot?: THREE.Object3D;
  haloRing?: THREE.Object3D;
  hitRadius: number;
  weakSpotRadius: number;
  weakSpotOffsetY: number;
  height: number;
  baseSpeed: number;
  maxHp: number;
  damage: number;
  attackRange: number;
  scoreValue: number;
  label: string;
  dispose: () => void;
}

/**
 * Lightweight Blox Fruits-style blocky enemies using fast MeshLambertMaterial (zero bump maps).
 * Crisp silhouettes, bright readable weak-spots, and near-zero GPU cost on tablets/phones.
 */
export function buildFastEnemy(type: EnemyType, waveScale: number): FastEnemyHandle {
  const group = new THREE.Group();
  const hitMats: THREE.MeshLambertMaterial[] = [];
  const origColors: number[] = [];

  const mkMat = (hex: number) => {
    const m = new THREE.MeshLambertMaterial({ color: hex });
    hitMats.push(m);
    origColors.push(hex);
    return m;
  };

  // Flat contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(type === 'boss_warden' ? 2.1 : 0.95, 12),
    new THREE.MeshBasicMaterial({ color: 0x0b1f0c, transparent: true, opacity: 0.48 }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  group.add(shadow);

  let leftLeg: THREE.Object3D | undefined;
  let rightLeg: THREE.Object3D | undefined;
  let weaponPivot: THREE.Object3D | undefined;
  let haloRing: THREE.Object3D | undefined;

  let hitRadius = 0.95;
  let weakSpotRadius = 0.5;
  let weakSpotOffsetY = 1.6;
  let height = 2.25;
  let baseSpeed = 4.6 + waveScale * 0.2;
  let maxHp = 60;
  let damage = 11;
  let attackRange = 2.5;
  let scoreValue = 120;
  let label = 'Bandit';

  if (type === 'ash_stalker') {
    label = 'Island Bandit';
    hitRadius = 0.95;
    weakSpotRadius = 0.5;
    weakSpotOffsetY = 2.0;
    height = 2.35;
    baseSpeed = 5.1 + waveScale * 0.22;
    maxHp = Math.round(52 + waveScale * 14);
    damage = 10;
    attackRange = 2.5;
    scoreValue = 120;

    const legMat = mkMat(0x222633);
    const vestMat = mkMat(0x2f2523);
    const skinMat = mkMat(0xdcb18b);
    const bandMat = mkMat(0xdc2626);
    const bladeMat = mkMat(0x94a3b8);

    leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.4), legMat);
    leftLeg.position.set(-0.22, 0.45, 0);
    rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.9, 0.4), legMat);
    rightLeg.position.set(0.22, 0.45, 0);
    group.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.95, 0.5), vestMat);
    torso.position.y = 1.38;
    group.add(torso);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.62, 0.62), skinMat);
    head.position.y = 2.12;
    group.add(head);

    const bandana = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.18, 0.66), bandMat);
    bandana.position.y = 2.26;
    group.add(bandana);

    // Weak spot glowing diamond on chest
    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.32, 0.14),
      new THREE.MeshBasicMaterial({ color: 0xffb324 }),
    );
    core.position.set(0, 1.48, 0.28);
    group.add(core);

    weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.64, 1.62, 0);
    const sword = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.14, 1.25), bladeMat);
    sword.position.set(0, -0.2, 0.58);
    weaponPivot.add(sword);
    group.add(weaponPivot);
  } else if (type === 'bronze_sentinel') {
    label = 'Iron Brute';
    hitRadius = 1.15;
    weakSpotRadius = 0.55;
    weakSpotOffsetY = 1.65;
    height = 2.85;
    baseSpeed = 3.2 + waveScale * 0.16;
    maxHp = Math.round(130 + waveScale * 26);
    damage = 18;
    attackRange = 3.2;
    scoreValue = 260;

    const armorMat = mkMat(0x7c5d36);
    const darkMat = mkMat(0x28231d);
    const goldMat = mkMat(0xe5b83b);

    leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.05, 0.48), armorMat);
    leftLeg.position.set(-0.3, 0.52, 0);
    rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.48, 1.05, 0.48), armorMat);
    rightLeg.position.set(0.3, 0.52, 0);
    group.add(leftLeg, rightLeg);

    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.1, 0.72), armorMat);
    chest.position.y = 1.6;
    group.add(chest);

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.46, 0.18),
      new THREE.MeshBasicMaterial({ color: 0x22ff88 }),
    );
    core.position.set(0, 1.64, 0.4);
    group.add(core);

    const helm = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.65, 0.7), darkMat);
    helm.position.y = 2.45;
    group.add(helm);

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.48, 0.18), goldMat);
      horn.position.set(s * 0.44, 2.75, 0);
      horn.rotation.z = -s * 0.5;
      group.add(horn);
    }

    weaponPivot = new THREE.Group();
    weaponPivot.position.set(0.88, 1.78, 0);
    const mace = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 1.75), goldMat);
    mace.position.set(0, -0.25, 0.8);
    weaponPivot.add(mace);
    group.add(weaponPivot);
  } else if (type === 'ember_acolyte') {
    label = 'Flame User';
    hitRadius = 1.0;
    weakSpotRadius = 0.52;
    weakSpotOffsetY = 2.05;
    height = 2.6;
    baseSpeed = 3.0 + waveScale * 0.14;
    maxHp = Math.round(75 + waveScale * 18);
    damage = 14;
    attackRange = 18.0;
    scoreValue = 200;

    const robeMat = mkMat(0x8c1d18);
    const goldMat = mkMat(0xf59e0b);

    const robe = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 1.85, 8), robeMat);
    robe.position.y = 1.1;
    group.add(robe);

    const head = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.6, 0.6), goldMat);
    head.position.y = 2.25;
    group.add(head);

    const core = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.36, 0.18),
      new THREE.MeshBasicMaterial({ color: 0xffe066 }),
    );
    core.position.set(0, 2.15, 0.34);
    group.add(core);

    haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.88, 0.08, 6, 16),
      new THREE.MeshBasicMaterial({ color: 0xffb324 }),
    );
    haloRing.position.set(0, 2.0, -0.42);
    group.add(haloRing);
  } else {
    // BOSS: Golden Island Guardian (classic Blox Fruits raid boss scale!)
    label = 'Island Boss';
    hitRadius = 2.0;
    weakSpotRadius = 0.9;
    weakSpotOffsetY = 3.1;
    height = 5.4;
    baseSpeed = 2.9 + waveScale * 0.14;
    maxHp = Math.round(520 + waveScale * 140);
    damage = 24;
    attackRange = 5.4;
    scoreValue = 1200;

    const plateMat = mkMat(0x52483b);
    const goldMat = mkMat(0xf5c542);
    const darkMat = mkMat(0x231e19);

    leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.95), plateMat);
    leftLeg.position.set(-0.75, 0.95, 0);
    rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.9, 0.95), plateMat);
    rightLeg.position.set(0.75, 0.95, 0);
    group.add(leftLeg, rightLeg);

    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.5, 2.15, 1.4), plateMat);
    torso.position.y = 2.95;
    group.add(torso);

    const chestCore = new THREE.Mesh(
      new THREE.SphereGeometry(0.58, 10, 8),
      new THREE.MeshBasicMaterial({ color: 0x22ff88 }),
    );
    chestCore.position.set(0, 3.05, 0.72);
    group.add(chestCore);

    const head = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 1.0), goldMat);
    head.position.y = 4.55;
    group.add(head);

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.BoxGeometry(0.28, 1.25, 0.28), goldMat);
      horn.position.set(s * 0.85, 5.2, 0);
      horn.rotation.z = -s * 0.65;
      group.add(horn);
    }

    weaponPivot = new THREE.Group();
    weaponPivot.position.set(1.78, 3.35, 0);
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 4.6), darkMat);
    shaft.position.set(0, -0.4, 1.7);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 1.55), goldMat);
    blade.position.set(0, -0.2, 3.65);
    weaponPivot.add(shaft, blade);
    group.add(weaponPivot);

    haloRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.1, 0.14, 6, 20),
      new THREE.MeshBasicMaterial({ color: 0xffe63b }),
    );
    haloRing.position.set(0, 3.25, -1.05);
    group.add(haloRing);
  }

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        const mat = m.material;
        if (Array.isArray(mat)) mat.forEach((mm) => mm.dispose());
        else mat?.dispose();
      }
    });
  };

  return {
    group,
    hitMats,
    origColors,
    leftLeg,
    rightLeg,
    weaponPivot,
    haloRing,
    hitRadius,
    weakSpotRadius,
    weakSpotOffsetY,
    height,
    baseSpeed,
    maxHp,
    damage,
    attackRange,
    scoreValue,
    label,
    dispose,
  };
}
