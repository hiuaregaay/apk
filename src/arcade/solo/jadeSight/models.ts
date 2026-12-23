import * as THREE from 'three';
import { JadeSightTextures } from './textures';

export interface ObstacleCollider {
  x: number;
  z: number;
  r: number;
}

export interface LanternRig {
  pivot: THREE.Object3D;
  phase: number;
}

export interface BrazierFlameRig {
  group: THREE.Group;
  light: THREE.PointLight | null;
  phase: number;
  baseIntensity: number;
}

export interface TempleArenaHandle {
  obstacles: ObstacleCollider[];
  lanterns: LanternRig[];
  flames: BrazierFlameRig[];
  embers: THREE.Points;
  emberBaseX: Float32Array;
  emberBaseZ: Float32Array;
  emberPhases: Float32Array;
  arenaRadius: number;
  dispose: () => void;
}

export function buildTempleArena(
  scene: THREE.Scene,
  tex: JadeSightTextures,
  isSoftwareGl: boolean,
): TempleArenaHandle {
  const arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  const obstacles: ObstacleCollider[] = [];
  const lanterns: LanternRig[] = [];
  const flames: BrazierFlameRig[] = [];
  const arenaRadius = 21.5;

  // Shared PBR materials with clear roughness contrast
  const stoneMat = new THREE.MeshStandardMaterial({
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.08,
    roughness: 0.86,
    metalness: 0.04,
  });
  const darkStoneMat = new THREE.MeshStandardMaterial({
    map: tex.stoneColor,
    bumpMap: tex.stoneBump,
    bumpScale: 0.1,
    color: new THREE.Color('#7f7a6d'),
    roughness: 0.9,
    metalness: 0.04,
  });
  const flagstoneMat = new THREE.MeshStandardMaterial({
    map: tex.flagstoneColor,
    bumpMap: tex.flagstoneBump,
    bumpScale: 0.07,
    roughnessMap: tex.flagstoneRough,
    roughness: 0.88,
    metalness: 0.05,
  });
  const bronzeMat = new THREE.MeshStandardMaterial({
    map: tex.bronzeColor,
    roughnessMap: tex.bronzeRough,
    roughness: 0.36,
    metalness: 0.82,
  });
  const goldTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#c89c42'),
    roughness: 0.28,
    metalness: 0.88,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: tex.roofTileColor,
    bumpMap: tex.roofTileBump,
    bumpScale: 0.08,
    roughness: 0.42,
    metalness: 0.22,
  });
  const darkTimberMat = new THREE.MeshStandardMaterial({
    map: tex.woodColor,
    bumpMap: tex.woodBump,
    bumpScale: 0.04,
    color: new THREE.Color('#6b442a'),
    roughness: 0.72,
    metalness: 0.04,
  });
  const lanternShadeMat = new THREE.MeshStandardMaterial({
    map: tex.lanternColor,
    emissive: new THREE.Color('#ff8a24'),
    emissiveMap: tex.lanternColor,
    emissiveIntensity: 1.55,
    roughness: 0.68,
    metalness: 0.0,
  });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff7b1c,
    transparent: true,
    opacity: 0.88,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0xffe48c,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const mountainMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#473b2e'),
    roughness: 0.95,
    metalness: 0.0,
  });

  // 1. Sky Dome
  const skyGeo = new THREE.SphereGeometry(180, 24, 16);
  const skyMat = new THREE.MeshBasicMaterial({
    map: tex.skyDome,
    side: THREE.BackSide,
    fog: false,
  });
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  arenaGroup.add(skyMesh);

  // 2. Continuous Outer Terrain Ground (extends into mist so no floating box edge)
  const outerGroundGeo = new THREE.CircleGeometry(145, 48);
  outerGroundGeo.rotateX(-Math.PI / 2);
  const outerGroundMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3a3529'),
    roughness: 0.96,
    metalness: 0.0,
  });
  const outerGround = new THREE.Mesh(outerGroundGeo, outerGroundMat);
  outerGround.position.y = -0.14;
  outerGround.receiveShadow = !isSoftwareGl;
  arenaGroup.add(outerGround);

  // Inner Cracked Flagstone Courtyard
  const courtyardGeo = new THREE.CylinderGeometry(23.5, 25.0, 0.24, 16);
  const courtyard = new THREE.Mesh(courtyardGeo, flagstoneMat);
  courtyard.position.y = -0.12;
  courtyard.receiveShadow = !isSoftwareGl;
  arenaGroup.add(courtyard);

  // Central decorative bronze-trimmed mandala inlay disc flush with floor
  const inlayRing = new THREE.Mesh(new THREE.RingGeometry(4.4, 4.95, 32), bronzeMat);
  inlayRing.rotation.x = -Math.PI / 2;
  inlayRing.position.y = 0.015;
  arenaGroup.add(inlayRing);

  const inlayOuter = new THREE.Mesh(new THREE.RingGeometry(9.6, 10.0, 32), darkStoneMat);
  inlayOuter.rotation.x = -Math.PI / 2;
  inlayOuter.position.y = 0.012;
  arenaGroup.add(inlayOuter);

  // Processional stone runner strip from South gate to North Paifang
  const runnerGeo = new THREE.BoxGeometry(5.2, 0.04, 38);
  const runner = new THREE.Mesh(runnerGeo, stoneMat);
  runner.position.set(0, -0.005, 0);
  runner.receiveShadow = !isSoftwareGl;
  arenaGroup.add(runner);

  // Helper: Swaying Hanging Paper Lantern
  const addLantern = (x: number, y: number, z: number, scale = 1, withLight = false, phase = 0) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, z);

    // Cord
    const cord = new THREE.Mesh(
      new THREE.CylinderGeometry(0.025, 0.025, 0.75 * scale, 6),
      bronzeMat,
    );
    cord.position.y = -0.375 * scale;
    pivot.add(cord);

    // Top bronze cap
    const topCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * scale, 0.34 * scale, 0.14 * scale, 8),
      bronzeMat,
    );
    topCap.position.y = -0.78 * scale;
    pivot.add(topCap);

    // Glowing paper body
    const shade = new THREE.Mesh(
      new THREE.SphereGeometry(0.42 * scale, 12, 10),
      lanternShadeMat,
    );
    shade.scale.set(1, 1.32, 1);
    shade.position.y = -1.32 * scale;
    pivot.add(shade);

    // Bottom bronze cap
    const botCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28 * scale, 0.2 * scale, 0.14 * scale, 8),
      bronzeMat,
    );
    botCap.position.y = -1.86 * scale;
    pivot.add(botCap);

    // Gold tassel
    const tassel = new THREE.Mesh(
      new THREE.ConeGeometry(0.075 * scale, 0.52 * scale, 6),
      goldTrimMat,
    );
    tassel.rotation.x = Math.PI;
    tassel.position.y = -2.18 * scale;
    pivot.add(tassel);

    if (withLight) {
      const lgt = new THREE.PointLight(0xff922b, 14, 16, 1.8);
      lgt.position.set(0, -1.32 * scale, 0);
      pivot.add(lgt);
    }

    arenaGroup.add(pivot);
    lanterns.push({ pivot, phase });
  };

  // Helper: Carved Courtyard Pillar (bottom-center pivot)
  const addPillar = (x: number, z: number, height = 7.4, radius = 0.72, addCollider = true) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    const plinthBase = new THREE.Mesh(new THREE.BoxGeometry(radius * 2.9, 0.5, radius * 2.9), darkStoneMat);
    plinthBase.position.y = 0.25;
    plinthBase.castShadow = !isSoftwareGl;
    plinthBase.receiveShadow = !isSoftwareGl;
    g.add(plinthBase);

    const drum = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.18, radius * 1.32, 0.65, 10),
      stoneMat,
    );
    drum.position.y = 0.825;
    g.add(drum);

    const shaft = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.9, radius * 1.0, height - 1.9, 12),
      stoneMat,
    );
    shaft.position.y = 1.15 + (height - 1.9) * 0.5;
    shaft.castShadow = !isSoftwareGl;
    shaft.receiveShadow = !isSoftwareGl;
    g.add(shaft);

    // Bronze dragon collar bands
    for (const bandY of [height * 0.34, height * 0.64]) {
      const band = new THREE.Mesh(
        new THREE.TorusGeometry(radius * 0.99, 0.085, 8, 16),
        bronzeMat,
      );
      band.rotation.x = Math.PI / 2;
      band.position.y = bandY;
      g.add(band);
    }

    const cap = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 1.48, radius * 0.95, 0.58, 8),
      darkStoneMat,
    );
    cap.position.y = height - 0.52;
    cap.castShadow = !isSoftwareGl;
    g.add(cap);

    const capPlate = new THREE.Mesh(
      new THREE.BoxGeometry(radius * 2.8, 0.28, radius * 2.8),
      bronzeMat,
    );
    capPlate.position.y = height - 0.14;
    g.add(capPlate);

    arenaGroup.add(g);
    if (addCollider) {
      obstacles.push({ x, z, r: radius * 1.38 });
    }
    return g;
  };

  // Helper: Bronze Tripod Brazier with animated flames
  const addBrazier = (x: number, z: number, withLight: boolean, phase: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    // Low stone pedestal
    const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.32, 0.36, 8), darkStoneMat);
    ped.position.y = 0.18;
    ped.receiveShadow = !isSoftwareGl;
    g.add(ped);

    // 3 tripod legs
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + 0.3;
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.15, 1.12, 6), bronzeMat);
      leg.position.set(Math.cos(a) * 0.62, 0.88, Math.sin(a) * 0.62);
      leg.rotation.z = -Math.cos(a) * 0.18;
      leg.rotation.x = Math.sin(a) * 0.18;
      g.add(leg);
    }

    // Main bronze cauldron bowl
    const bowl = new THREE.Mesh(
      new THREE.CylinderGeometry(1.06, 0.62, 0.82, 12),
      bronzeMat,
    );
    bowl.position.y = 1.48;
    bowl.castShadow = !isSoftwareGl;
    g.add(bowl);

    // Gold ornate rim
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.04, 0.095, 8, 18), goldTrimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 1.88;
    g.add(rim);

    // Glowing coal mound
    const coals = new THREE.Mesh(
      new THREE.SphereGeometry(0.84, 10, 8),
      new THREE.MeshStandardMaterial({
        color: '#2b1208',
        emissive: '#ff5210',
        emissiveIntensity: 1.5,
        roughness: 0.9,
      }),
    );
    coals.scale.set(1, 0.36, 1);
    coals.position.y = 1.82;
    g.add(coals);

    // Layered animated flame cones
    const flameGroup = new THREE.Group();
    flameGroup.position.y = 1.9;
    const f1 = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.55, 7), flameOuterMat);
    f1.position.y = 0.72;
    flameGroup.add(f1);
    const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.36, 1.15, 6), flameInnerMat);
    f2.position.y = 0.56;
    flameGroup.add(f2);
    const f3 = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.95, 6), flameOuterMat);
    f3.position.set(0.24, 0.48, 0.14);
    f3.rotation.z = -0.22;
    flameGroup.add(f3);
    g.add(flameGroup);

    let light: THREE.PointLight | null = null;
    if (withLight) {
      light = new THREE.PointLight(0xff8e2b, 22, 18, 1.7);
      light.position.set(0, 3.05, 0);
      g.add(light);
    }

    arenaGroup.add(g);
    obstacles.push({ x, z, r: 1.35 });
    flames.push({ group: flameGroup, light, phase, baseIntensity: 22 });
  };

  // 3. Monumental Northern Paifang Temple Gate Arch (z = -17.5)
  const paifang = new THREE.Group();
  paifang.position.set(0, 0, -17.5);
  arenaGroup.add(paifang);

  const pXs = [-8.4, -4.1, 4.1, 8.4];
  for (let i = 0; i < pXs.length; i++) {
    const px = pXs[i];
    const h = i === 1 || i === 2 ? 10.6 : 8.2;
    const r = i === 1 || i === 2 ? 0.76 : 0.6;
    addPillar(px, -17.5, h, r, true);
  }

  // Stepped Stone Dais beneath the Paifang
  const step1 = new THREE.Mesh(new THREE.BoxGeometry(20, 0.35, 5.2), darkStoneMat);
  step1.position.set(0, 0.17, 0);
  paifang.add(step1);
  const step2 = new THREE.Mesh(new THREE.BoxGeometry(11, 0.3, 4.2), stoneMat);
  step2.position.set(0, 0.48, -1.8);
  paifang.add(step2);

  // Main upper lintel beams
  const mainBeam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 1.25, 1.65), stoneMat);
  mainBeam.position.set(0, 9.5, 0);
  mainBeam.castShadow = !isSoftwareGl;
  paifang.add(mainBeam);

  // Inscribed golden plaque framed in bronze
  const plaqueFrame = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.5, 1.85), bronzeMat);
  plaqueFrame.position.set(0, 9.8, 0);
  paifang.add(plaqueFrame);
  const plaqueCenter = new THREE.Mesh(
    new THREE.BoxGeometry(3.8, 1.0, 1.92),
    new THREE.MeshStandardMaterial({
      color: '#1b1a16',
      emissive: '#8f6b24',
      emissiveIntensity: 0.28,
      roughness: 0.4,
      metalness: 0.5,
    }),
  );
  plaqueCenter.position.set(0, 9.8, 0);
  paifang.add(plaqueCenter);

  // Tiered upturned main roof canopy
  const roofMain = new THREE.Mesh(new THREE.BoxGeometry(13.2, 0.72, 3.8), roofMat);
  roofMain.position.set(0, 11.15, 0);
  roofMain.castShadow = !isSoftwareGl;
  paifang.add(roofMain);

  const roofRidge = new THREE.Mesh(new THREE.BoxGeometry(14.2, 0.44, 0.75), bronzeMat);
  roofRidge.position.set(0, 11.68, 0);
  paifang.add(roofRidge);

  // Swept upturned dragon-horn eaves
  for (const s of [-1, 1]) {
    const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 6), goldTrimMat);
    horn.position.set(s * 7.1, 12.15, 0);
    horn.rotation.z = -s * 1.15;
    paifang.add(horn);

    // Side beams + secondary eave roofs
    const sideBeam = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.9, 1.25), stoneMat);
    sideBeam.position.set(s * 6.25, 7.6, 0);
    paifang.add(sideBeam);

    const sideRoof = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.58, 3.0), roofMat);
    sideRoof.position.set(s * 6.35, 8.65, 0);
    sideRoof.rotation.z = -s * 0.08;
    paifang.add(sideRoof);

    const sideHorn = new THREE.Mesh(new THREE.ConeGeometry(0.3, 1.5, 6), goldTrimMat);
    sideHorn.position.set(s * 9.25, 9.1, 0);
    sideHorn.rotation.z = -s * 1.1;
    paifang.add(sideHorn);
  }

  // Hanging lanterns under the Paifang arch
  addLantern(-2.65, 8.85, -16.9, 1.05, true, 0.2);
  addLantern(2.65, 8.85, -16.9, 1.05, true, 1.9);
  addLantern(-6.2, 7.1, -16.9, 0.85, false, 3.4);
  addLantern(6.2, 7.1, -16.9, 0.85, false, 5.1);

  // 4. Flanking East & West Temple Pavilion Colonnades (wide open courtyard sightlines)
  for (const s of [-1, 1]) {
    const px = s * 18.8;
    const wing = new THREE.Group();
    wing.position.set(px, 0, 0);

    // Raised stone terrace
    const deck = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.8, 28), darkStoneMat);
    deck.position.set(s * 1.6, 0.4, 0);
    deck.receiveShadow = !isSoftwareGl;
    wing.add(deck);

    // Timber back screen wall with vertical slat rhythm
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 6.2, 26), darkTimberMat);
    wall.position.set(s * 3.1, 3.5, 0);
    wing.add(wall);

    // Sloped slate-jade overhanging eaves roof
    const wRoof = new THREE.Mesh(new THREE.BoxGeometry(7.6, 0.55, 29.6), roofMat);
    wRoof.position.set(s * 0.4, 7.1, 0);
    wRoof.rotation.z = s * 0.28;
    wRoof.castShadow = !isSoftwareGl;
    wing.add(wRoof);

    const wTrim = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 29.8), bronzeMat);
    wTrim.position.set(s * -3.15, 6.08, 0);
    wing.add(wTrim);

    arenaGroup.add(wing);

    // Front colonnade pillars & hanging lanterns
    for (const pz of [-9, -3, 3, 9]) {
      addPillar(s * 16.5, pz, 6.2, 0.48, true);
    }
    for (const lz of [-6, 0, 6]) {
      addLantern(s * 15.65, 5.95, lz, 0.78, false, lz * 0.4 + s);
    }
  }

  // 5. Four Tactical Courtyard Pillars (cover & sightline framing)
  addPillar(-7.8, -5.8, 6.8, 0.62, true);
  addPillar(7.8, -5.8, 6.8, 0.62, true);
  addPillar(-7.8, 6.2, 6.8, 0.62, true);
  addPillar(7.8, 6.2, 6.8, 0.62, true);

  // 6. Four Crackling Bronze Braziers framing the central arena
  addBrazier(-5.6, -12.6, true, 0.0);
  addBrazier(5.6, -12.6, true, 2.2);
  addBrazier(-11.2, 1.8, false, 4.1);
  addBrazier(11.2, 1.8, false, 5.4);

  // 7. Distant Misty Mountain Peak Silhouette Ring (blended into golden FogExp2)
  const peakCount = 18;
  for (let i = 0; i < peakCount; i++) {
    const a = (i / peakCount) * Math.PI * 2;
    const dist = 62 + ((i * 17) % 28);
    const height = 28 + ((i * 19) % 34);
    const radius = 14 + ((i * 11) % 14);
    const peakGeo = new THREE.ConeGeometry(radius, height, 6);
    const peak = new THREE.Mesh(peakGeo, mountainMat);
    peak.position.set(Math.cos(a) * dist, height * 0.36 - 4, Math.sin(a) * dist);
    peak.rotation.y = i * 0.73;
    peak.scale.set(1.25, 1, 0.85);
    arenaGroup.add(peak);
  }

  // 8. Instanced Perimeter Cliff Boulders (no floating walls!)
  const rockGeo = new THREE.DodecahedronGeometry(2.2, 0);
  const rockMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#4a463d'),
    roughness: 0.94,
    metalness: 0.03,
  });
  const rockCount = 28;
  const rockInst = new THREE.InstancedMesh(rockGeo, rockMat, rockCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < rockCount; i++) {
    const a = (i / rockCount) * Math.PI * 2 + 0.14;
    const dist = 24.5 + (i % 3) * 2.2;
    const s = 0.85 + (i % 5) * 0.32;
    dummy.position.set(Math.cos(a) * dist, s * 0.65 - 0.5, Math.sin(a) * dist);
    dummy.rotation.set(i * 0.4, i * 1.1, i * 0.25);
    dummy.scale.set(s * 1.3, s * 0.85, s * 1.15);
    dummy.updateMatrix();
    rockInst.setMatrixAt(i, dummy.matrix);
  }
  rockInst.instanceMatrix.needsUpdate = true;
  rockInst.computeBoundingSphere();
  arenaGroup.add(rockInst);

  // 9. Instanced Bamboo Groves framing outer temple courtyard flanks
  const bambooGeo = new THREE.CylinderGeometry(0.085, 0.125, 11.5, 6);
  const bambooMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#3f5a36'),
    roughness: 0.65,
    metalness: 0.02,
  });
  const bambooCount = 46;
  const bambooInst = new THREE.InstancedMesh(bambooGeo, bambooMat, bambooCount);
  for (let i = 0; i < bambooCount; i++) {
    const side = i < 23 ? -1 : 1;
    const localIdx = i % 23;
    const angle = (side > 0 ? 0 : Math.PI) + (localIdx - 11) * 0.11;
    const dist = 26 + (localIdx % 4) * 3.1;
    const hScale = 0.8 + (localIdx % 5) * 0.16;
    dummy.position.set(
      Math.cos(angle) * dist + (localIdx % 3 - 1) * 1.2,
      5.5 * hScale,
      Math.sin(angle) * dist - 6.0,
    );
    dummy.rotation.set((localIdx % 3 - 1) * 0.04, localIdx * 0.7, side * -0.04);
    dummy.scale.set(1, hScale, 1);
    dummy.updateMatrix();
    bambooInst.setMatrixAt(i, dummy.matrix);
  }
  bambooInst.instanceMatrix.needsUpdate = true;
  bambooInst.computeBoundingSphere();
  arenaGroup.add(bambooInst);

  // 10. Low Stone Balustrade Ring along the outer south/north-east/west edge
  const railCount = 12;
  for (let i = 0; i < railCount; i++) {
    const a = (i / railCount) * Math.PI * 2;
    const rx = Math.cos(a) * 21.8;
    const rz = Math.sin(a) * 21.8;
    // Leave wide arch gap directly behind Paifang
    if (rz < -15 && Math.abs(rx) < 9.5) continue;
    // Leave gap where east/west pavilions sit
    if (Math.abs(rx) > 15 && Math.abs(rz) < 13) continue;

    const post = new THREE.Mesh(new THREE.BoxGeometry(0.65, 1.35, 0.65), darkStoneMat);
    post.position.set(rx, 0.675, rz);
    post.rotation.y = -a;
    arenaGroup.add(post);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.28, 7, 6), stoneMat);
    finial.position.set(rx, 1.52, rz);
    arenaGroup.add(finial);
  }

  // 11. Drifting Amber Temple Embers (Points)
  const emberCount = isSoftwareGl ? 60 : 140;
  const emberPositions = new Float32Array(emberCount * 3);
  const emberBaseX = new Float32Array(emberCount);
  const emberBaseZ = new Float32Array(emberCount);
  const emberPhases = new Float32Array(emberCount);

  for (let i = 0; i < emberCount; i++) {
    const ex = (Math.random() - 0.5) * 40;
    const ez = (Math.random() - 0.5) * 40;
    const ey = 0.5 + Math.random() * 11;
    emberBaseX[i] = ex;
    emberBaseZ[i] = ez;
    emberPhases[i] = Math.random() * Math.PI * 2;
    emberPositions[i * 3] = ex;
    emberPositions[i * 3 + 1] = ey;
    emberPositions[i * 3 + 2] = ez;
  }
  const emberGeo = new THREE.BufferGeometry();
  emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
  const emberMat = new THREE.PointsMaterial({
    map: tex.emberSprite,
    size: 0.48,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: true,
  });
  const embers = new THREE.Points(emberGeo, emberMat);
  arenaGroup.add(embers);

  const dispose = () => {
    arenaGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Points).isPoints) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const m = mesh.material;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else m?.dispose();
      }
    });
    scene.remove(arenaGroup);
  };

  return {
    obstacles,
    lanterns,
    flames,
    embers,
    emberBaseX,
    emberBaseZ,
    emberPhases,
    arenaRadius,
    dispose,
  };
}

/* ========================================================================= */
/* FIRST-PERSON WEAPON: JADE DRAGON REPEATER                                 */
/* ========================================================================= */

export interface JadeRepeaterHandle {
  root: THREE.Group;
  muzzlePoint: THREE.Object3D;
  coreMat: THREE.MeshStandardMaterial;
  coreLight: THREE.PointLight;
  flashGroup: THREE.Group;
  flashLight: THREE.PointLight;
  leverPivot: THREE.Group;
  dispose: () => void;
}

export function buildJadeRepeater(tex: JadeSightTextures): JadeRepeaterHandle {
  const root = new THREE.Group();

  const obsidianBronzeMat = new THREE.MeshStandardMaterial({
    map: tex.bronzeColor,
    roughnessMap: tex.bronzeRough,
    color: new THREE.Color('#3b3228'),
    roughness: 0.32,
    metalness: 0.86,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#d8aa48'),
    roughness: 0.24,
    metalness: 0.92,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: tex.woodColor,
    bumpMap: tex.woodBump,
    bumpScale: 0.03,
    roughness: 0.62,
    metalness: 0.05,
  });
  const coreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#18b86a'),
    emissive: new THREE.Color('#22ff88'),
    emissiveIntensity: 2.0,
    roughness: 0.18,
    metalness: 0.1,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#22201d'),
    roughness: 0.88,
    metalness: 0.08,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color('#9c7456'),
    roughness: 0.72,
    metalness: 0.0,
  });

  // Main gun body assembly pointing along -Z
  const gun = new THREE.Group();
  root.add(gun);

  // Carved wood buttstock extending back toward shoulder
  const stock = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.125, 0.34), woodMat);
  stock.position.set(0, -0.055, 0.22);
  stock.rotation.x = 0.16;
  gun.add(stock);

  // Ornate receiver frame
  const receiver = new THREE.Mesh(new THREE.BoxGeometry(0.084, 0.105, 0.26), obsidianBronzeMat);
  receiver.position.set(0, 0.005, 0.02);
  gun.add(receiver);

  // Gold side inlay plates on receiver
  for (const s of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.055, 0.18), goldMat);
    plate.position.set(s * 0.044, 0.008, 0.02);
    gun.add(plate);
  }

  // Glowing Jade Spirit-Core Chamber inside brass filigree rings
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.16, 12), coreMat);
  core.rotation.x = Math.PI / 2;
  core.position.set(0, 0.012, -0.17);
  gun.add(core);

  const coreLight = new THREE.PointLight(0x22e87e, 0.85, 1.4, 2);
  coreLight.position.set(0, 0.04, -0.17);
  gun.add(coreLight);

  // Filigree gold retaining collars around the jade chamber
  for (const rz of [-0.09, -0.17, -0.25]) {
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.009, 8, 16), goldMat);
    collar.position.set(0, 0.012, rz);
    gun.add(collar);
  }
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const rib = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.18, 6), goldMat);
    rib.rotation.x = Math.PI / 2;
    rib.position.set(Math.cos(a) * 0.044, 0.012 + Math.sin(a) * 0.044, -0.17);
    gun.add(rib);
  }

  // Heavy octagonal upper barrel + lower magazine tube
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.029, 0.44, 8), obsidianBronzeMat);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0, 0.03, -0.46);
  gun.add(barrel);

  const underTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 0.36, 8), goldMat);
  underTube.rotation.x = Math.PI / 2;
  underTube.position.set(0, -0.012, -0.42);
  gun.add(underTube);

  // Wood forend grip beneath barrel
  const forend = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.052, 0.24), woodMat);
  forend.position.set(0, -0.024, -0.34);
  gun.add(forend);

  // Muzzle brake collar ring
  const muzzleCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.028, 0.06, 8), goldMat);
  muzzleCollar.rotation.x = Math.PI / 2;
  muzzleCollar.position.set(0, 0.03, -0.66);
  gun.add(muzzleCollar);

  // Glowing emerald front iron sight + bronze rear sight ears
  const frontPost = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.024, 0.009), coreMat);
  frontPost.position.set(0, 0.062, -0.65);
  gun.add(frontPost);

  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.022, 0.018), goldMat);
    ear.position.set(s * 0.02, 0.066, 0.05);
    gun.add(ear);
  }

  // Animated lever-action brass loop underneath receiver
  const leverPivot = new THREE.Group();
  leverPivot.position.set(0, -0.042, 0.05);
  const leverLoop = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.007, 6, 12), goldMat);
  leverLoop.rotation.y = Math.PI / 2;
  leverLoop.position.set(0, -0.035, 0.03);
  leverPivot.add(leverLoop);
  gun.add(leverPivot);

  // First-person armored forearm & hand supporting the forend
  const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.048, 0.34, 8), sleeveMat);
  leftArm.position.set(-0.12, -0.14, -0.2);
  leftArm.rotation.set(1.12, 0.35, -0.45);
  gun.add(leftArm);

  const leftHand = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.044, 0.08), skinMat);
  leftHand.position.set(-0.02, -0.046, -0.32);
  gun.add(leftHand);

  const rightHand = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.056, 0.075), skinMat);
  rightHand.position.set(0.02, -0.078, 0.11);
  gun.add(rightHand);

  // Muzzle point & multi-plane additive muzzle flash star
  const muzzlePoint = new THREE.Object3D();
  muzzlePoint.position.set(0, 0.032, -0.71);
  gun.add(muzzlePoint);

  const flashGroup = new THREE.Group();
  flashGroup.position.copy(muzzlePoint.position);
  flashGroup.visible = false;
  const flashMat = new THREE.MeshBasicMaterial({
    color: 0x7effb0,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const flashCoreMat = new THREE.MeshBasicMaterial({
    color: 0xfff3b5,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const fp1 = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), flashMat);
  const fp2 = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.22), flashMat);
  fp2.rotation.z = Math.PI / 4;
  const fp3 = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 6), flashCoreMat);
  fp3.rotation.x = -Math.PI / 2;
  fp3.position.z = -0.1;
  flashGroup.add(fp1, fp2, fp3);
  gun.add(flashGroup);

  const flashLight = new THREE.PointLight(0x66ffaa, 0, 8, 2);
  flashLight.position.set(0, 0.05, -0.82);
  gun.add(flashLight);

  const dispose = () => {
    root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const m = mesh.material;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else m?.dispose();
      }
    });
  };

  return {
    root,
    muzzlePoint,
    coreMat,
    coreLight,
    flashGroup,
    flashLight,
    leverPivot,
    dispose,
  };
}

/* ========================================================================= */
/* MYTHIC ENEMY ARCHETYPES (Composite 6–12 part articulated models)          */
/* ========================================================================= */

export type EnemyType = 'ash_stalker' | 'bronze_sentinel' | 'ember_acolyte' | 'boss_warden';

export interface EnemyMeshHandle {
  group: THREE.Group;
  bodyParts: THREE.Mesh[];
  weakSpotMeshes: THREE.Mesh[];
  originalEmissive: Map<THREE.MeshStandardMaterial, { color: number; intensity: number }>;
  leftArm?: THREE.Object3D;
  rightArm?: THREE.Object3D;
  leftLeg?: THREE.Object3D;
  rightLeg?: THREE.Object3D;
  haloRing?: THREE.Object3D;
  weaponPivot?: THREE.Object3D;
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

export function buildEnemyMesh(
  type: EnemyType,
  tex: JadeSightTextures,
  waveScale: number,
  isSoftwareGl: boolean,
): EnemyMeshHandle {
  const group = new THREE.Group();
  const bodyParts: THREE.Mesh[] = [];
  const weakSpotMeshes: THREE.Mesh[] = [];
  const originalEmissive = new Map<
    THREE.MeshStandardMaterial,
    { color: number; intensity: number }
  >();

  const trackBody = (m: THREE.Mesh) => {
    m.castShadow = !isSoftwareGl;
    bodyParts.push(m);
    const mat = m.material as THREE.MeshStandardMaterial;
    if (mat && mat.emissive && !originalEmissive.has(mat)) {
      originalEmissive.set(mat, {
        color: mat.emissive.getHex(),
        intensity: mat.emissiveIntensity,
      });
    }
    return m;
  };
  const trackWeak = (m: THREE.Mesh) => {
    weakSpotMeshes.push(m);
    return m;
  };

  // Contact shadow disc grounded just above floor
  const shadowGeo = new THREE.PlaneGeometry(type === 'boss_warden' ? 4.8 : 2.1, type === 'boss_warden' ? 4.8 : 2.1);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadow = new THREE.Mesh(
    shadowGeo,
    new THREE.MeshBasicMaterial({
      map: tex.contactShadow,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  );
  shadow.position.y = 0.03;
  group.add(shadow);

  let leftArm: THREE.Object3D | undefined;
  let rightArm: THREE.Object3D | undefined;
  let leftLeg: THREE.Object3D | undefined;
  let rightLeg: THREE.Object3D | undefined;
  let haloRing: THREE.Object3D | undefined;
  let weaponPivot: THREE.Object3D | undefined;

  let hitRadius = 0.9;
  let weakSpotRadius = 0.42;
  let weakSpotOffsetY = 1.6;
  let height = 2.1;
  let baseSpeed = 4.5;
  let maxHp = 60;
  let damage = 12;
  let attackRange = 2.5;
  let scoreValue = 120;
  let label = 'Ash Stalker';

  if (type === 'ash_stalker') {
    label = 'Ash Stalker';
    hitRadius = 0.85;
    weakSpotRadius = 0.42;
    weakSpotOffsetY = 1.82;
    height = 2.15;
    baseSpeed = 5.4 + waveScale * 0.25;
    maxHp = Math.round(52 + waveScale * 14);
    damage = 11;
    attackRange = 2.3;
    scoreValue = 120;

    const cloakMat = new THREE.MeshStandardMaterial({
      color: '#25211e',
      roughness: 0.92,
      metalness: 0.05,
    });
    const armorMat = new THREE.MeshStandardMaterial({
      map: tex.bronzeColor,
      color: '#5a4c3b',
      roughness: 0.42,
      metalness: 0.78,
    });
    const bladeMat = new THREE.MeshStandardMaterial({
      color: '#8f969a',
      roughness: 0.24,
      metalness: 0.92,
    });
    const weakMat = new THREE.MeshStandardMaterial({
      color: '#ff9e24',
      emissive: '#ff6a00',
      emissiveIntensity: 2.2,
      roughness: 0.2,
    });

    // Articulated legs
    leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), cloakMat);
    leftLeg.position.set(-0.22, 0.41, 0);
    rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.82, 0.24), cloakMat);
    rightLeg.position.set(0.22, 0.41, 0);
    group.add(trackBody(leftLeg as THREE.Mesh), trackBody(rightLeg as THREE.Mesh));

    // Tattered lower cloak skirt
    const skirt = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.85, 7), cloakMat);
    skirt.position.y = 0.78;
    group.add(trackBody(skirt));

    // Hunched torso
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.78, 0.46), cloakMat);
    torso.position.y = 1.28;
    group.add(trackBody(torso));

    // Bronze chest strap & shoulders
    const pauldrons = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.22, 0.52), armorMat);
    pauldrons.position.y = 1.56;
    group.add(trackBody(pauldrons));

    // Horned mask head + glowing amber weak-spot
    const head = new THREE.Mesh(new THREE.DodecahedronGeometry(0.29, 0), armorMat);
    head.position.set(0, 1.86, 0.08);
    group.add(trackBody(head));

    const eyeCore = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), weakMat);
    eyeCore.position.set(0, 1.84, 0.25);
    group.add(trackWeak(eyeCore));

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.36, 5), armorMat);
      horn.position.set(s * 0.22, 2.08, 0.04);
      horn.rotation.z = -s * 0.45;
      group.add(trackBody(horn));
    }

    // Dual curved blades
    leftArm = new THREE.Group();
    leftArm.position.set(-0.5, 1.48, 0);
    const lBlade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.95), bladeMat);
    lBlade.position.set(0, -0.18, 0.45);
    leftArm.add(trackBody(lBlade));
    group.add(leftArm);

    rightArm = new THREE.Group();
    rightArm.position.set(0.5, 1.48, 0);
    const rBlade = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.95), bladeMat);
    rBlade.position.set(0, -0.18, 0.45);
    rightArm.add(trackBody(rBlade));
    group.add(rightArm);
    weaponPivot = rightArm;
  } else if (type === 'bronze_sentinel') {
    label = 'Bronze Sentinel';
    hitRadius = 1.05;
    weakSpotRadius = 0.46;
    weakSpotOffsetY = 1.56;
    height = 2.65;
    baseSpeed = 3.1 + waveScale * 0.18;
    maxHp = Math.round(135 + waveScale * 28);
    damage = 20;
    attackRange = 3.2;
    scoreValue = 260;

    const plateMat = new THREE.MeshStandardMaterial({
      map: tex.bronzeColor,
      roughnessMap: tex.bronzeRough,
      color: '#735a38',
      roughness: 0.34,
      metalness: 0.85,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: '#2b241d',
      roughness: 0.85,
      metalness: 0.15,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#d4a644',
      roughness: 0.25,
      metalness: 0.9,
    });
    const weakMat = new THREE.MeshStandardMaterial({
      color: '#22ff8a',
      emissive: '#14e070',
      emissiveIntensity: 2.3,
      roughness: 0.18,
    });

    leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.96, 7), plateMat);
    leftLeg.position.set(-0.34, 0.48, 0);
    rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.96, 7), plateMat);
    rightLeg.position.set(0.34, 0.48, 0);
    group.add(trackBody(leftLeg as THREE.Mesh), trackBody(rightLeg as THREE.Mesh));

    const waist = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.42, 0.6), darkMat);
    waist.position.y = 1.05;
    group.add(trackBody(waist));

    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.72), plateMat);
    chest.position.y = 1.62;
    group.add(trackBody(chest));

    // Glowing jade chest core weak-spot!
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 1), weakMat);
    core.position.set(0, 1.58, 0.38);
    group.add(trackWeak(core));
    const coreRim = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.055, 8, 14), goldMat);
    coreRim.position.set(0, 1.58, 0.38);
    group.add(trackBody(coreRim));

    // Broad pauldrons
    for (const s of [-1, 1]) {
      const sh = new THREE.Mesh(new THREE.SphereGeometry(0.38, 9, 8), plateMat);
      sh.scale.set(1.25, 0.85, 1.0);
      sh.position.set(s * 0.76, 1.92, 0);
      group.add(trackBody(sh));
    }

    // Bull-horned war helm
    const helm = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.48, 8), plateMat);
    helm.position.y = 2.3;
    group.add(trackBody(helm));
    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.62, 6), goldMat);
      horn.position.set(s * 0.36, 2.52, 0.06);
      horn.rotation.z = -s * 0.85;
      group.add(trackBody(horn));
    }

    // Heavy shield left arm
    leftArm = new THREE.Group();
    leftArm.position.set(-0.84, 1.6, 0.15);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.25, 0.82), plateMat);
    shield.position.set(-0.1, -0.1, 0.25);
    leftArm.add(trackBody(shield));
    group.add(leftArm);

    // Halberd polearm right arm
    rightArm = new THREE.Group();
    rightArm.position.set(0.84, 1.65, 0.1);
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.75, 6), darkMat);
    shaft.rotation.x = Math.PI / 2 - 0.35;
    shaft.position.set(0, 0.2, 0.72);
    rightArm.add(trackBody(shaft));
    const headBlade = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.56, 0.82), goldMat);
    headBlade.position.set(0, 0.65, 1.78);
    rightArm.add(trackBody(headBlade));
    group.add(rightArm);
    weaponPivot = rightArm;
  } else if (type === 'ember_acolyte') {
    label = 'Ember Acolyte';
    hitRadius = 0.92;
    weakSpotRadius = 0.44;
    weakSpotOffsetY = 2.02;
    height = 2.5;
    baseSpeed = 2.8 + waveScale * 0.12;
    maxHp = Math.round(74 + waveScale * 18);
    damage = 16;
    attackRange = 17.5;
    scoreValue = 200;

    const robeMat = new THREE.MeshStandardMaterial({
      color: '#5c1f1a',
      roughness: 0.88,
      metalness: 0.06,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#e0b044',
      roughness: 0.26,
      metalness: 0.9,
    });
    const weakMat = new THREE.MeshStandardMaterial({
      color: '#ffce44',
      emissive: '#ff7a00',
      emissiveIntensity: 2.4,
      roughness: 0.15,
    });

    // Floating pleated robe cone
    const robe = new THREE.Mesh(new THREE.ConeGeometry(0.72, 1.9, 8), robeMat);
    robe.position.y = 1.15;
    group.add(trackBody(robe));

    // Gold sash stole
    const stole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.25, 0.78), goldMat);
    stole.position.y = 1.38;
    group.add(trackBody(stole));

    // Gilded crown head + glowing face core
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.44, 8), goldMat);
    head.position.y = 2.08;
    group.add(trackBody(head));

    const maskCore = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), weakMat);
    maskCore.position.set(0, 2.02, 0.22);
    group.add(trackWeak(maskCore));

    // Rotating sacred talisman halo ring behind shoulders
    haloRing = new THREE.Group();
    haloRing.position.set(0, 1.95, -0.32);
    const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.055, 8, 24), goldMat);
    haloRing.add(trackBody(ringMesh));
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI * 2) / 6;
      const bead = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), weakMat);
      bead.position.set(Math.cos(a) * 0.86, Math.sin(a) * 0.86, 0);
      haloRing.add(bead);
    }
    group.add(haloRing);

    // Levitating ember orb right arm
    rightArm = new THREE.Group();
    rightArm.position.set(0.68, 1.52, 0.35);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), weakMat);
    rightArm.add(orb);
    group.add(rightArm);
    weaponPivot = rightArm;
  } else {
    // BOSS: IRON MOUNTAIN WARDEN
    label = 'Iron Mountain Warden';
    hitRadius = 1.95;
    weakSpotRadius = 0.78;
    weakSpotOffsetY = 2.9;
    height = 5.2;
    baseSpeed = 2.7 + waveScale * 0.12;
    maxHp = Math.round(520 + waveScale * 140);
    damage = 28;
    attackRange = 5.2;
    scoreValue = 1200;

    const stoneArmorMat = new THREE.MeshStandardMaterial({
      map: tex.stoneColor,
      bumpMap: tex.stoneBump,
      bumpScale: 0.1,
      color: '#5a5244',
      roughness: 0.74,
      metalness: 0.25,
    });
    const bronzeBossMat = new THREE.MeshStandardMaterial({
      map: tex.bronzeColor,
      roughnessMap: tex.bronzeRough,
      color: '#7a5d34',
      roughness: 0.3,
      metalness: 0.88,
    });
    const goldBossMat = new THREE.MeshStandardMaterial({
      color: '#e5b84b',
      roughness: 0.22,
      metalness: 0.94,
    });
    const jadeCoreMat = new THREE.MeshStandardMaterial({
      color: '#22ff88',
      emissive: '#14ff72',
      emissiveIntensity: 2.6,
      roughness: 0.12,
      metalness: 0.1,
    });

    // Massive stone pillar legs
    leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.85, 8), stoneArmorMat);
    leftLeg.position.set(-0.78, 0.92, 0);
    rightLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 1.85, 8), stoneArmorMat);
    rightLeg.position.set(0.78, 0.92, 0);
    group.add(trackBody(leftLeg as THREE.Mesh), trackBody(rightLeg as THREE.Mesh));

    // Armored skirt plates
    const tassets = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.48, 1.1, 8), bronzeBossMat);
    tassets.position.y = 1.72;
    group.add(trackBody(tassets));

    // Colossal chest carapace
    const torso = new THREE.Mesh(new THREE.BoxGeometry(2.38, 1.85, 1.45), stoneArmorMat);
    torso.position.y = 2.95;
    group.add(trackBody(torso));

    // Glowing jade furnace chest weak-spot!
    const chestCore = new THREE.Mesh(new THREE.SphereGeometry(0.54, 14, 12), jadeCoreMat);
    chestCore.position.set(0, 2.9, 0.72);
    group.add(trackWeak(chestCore));
    const coreHalo = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.11, 8, 20), goldBossMat);
    coreHalo.position.set(0, 2.9, 0.72);
    group.add(trackBody(coreHalo));

    // Spiked bronze shoulder pauldrons
    for (const s of [-1, 1]) {
      const pld = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 0), bronzeBossMat);
      pld.position.set(s * 1.56, 3.65, 0);
      group.add(trackBody(pld));
      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.85, 5), goldBossMat);
      spike.position.set(s * 1.92, 4.35, 0);
      spike.rotation.z = -s * 0.55;
      group.add(trackBody(spike));
    }

    // Horned demon-guardian head
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.92, 0.88), bronzeBossMat);
    head.position.set(0, 4.35, 0.12);
    group.add(trackBody(head));

    for (const s of [-1, 1]) {
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.35, 6), goldBossMat);
      horn.position.set(s * 0.72, 4.92, 0.12);
      horn.rotation.z = -s * 0.68;
      group.add(trackBody(horn));
      // Glowing eyes
      const eye = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.08), jadeCoreMat);
      eye.position.set(s * 0.22, 4.38, 0.56);
      group.add(eye);
    }

    // Left arm fist
    leftArm = new THREE.Group();
    leftArm.position.set(-1.72, 3.25, 0);
    const lArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.75, 0.64), stoneArmorMat);
    lArmMesh.position.y = -0.68;
    leftArm.add(trackBody(lArmMesh));
    group.add(leftArm);

    // Right arm wielding colossal polearm with hanging jade lantern
    rightArm = new THREE.Group();
    rightArm.position.set(1.75, 3.35, 0.12);
    const rArmMesh = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.65, 0.64), stoneArmorMat);
    rArmMesh.position.y = -0.62;
    rightArm.add(trackBody(rArmMesh));

    const poleShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 5.4, 8), bronzeBossMat);
    poleShaft.rotation.x = Math.PI / 2 - 0.28;
    poleShaft.position.set(0, 0.15, 1.45);
    rightArm.add(trackBody(poleShaft));

    const guandaoBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.92, 1.65), goldBossMat);
    guandaoBlade.position.set(0, 0.95, 3.65);
    rightArm.add(trackBody(guandaoBlade));

    const pommelJade = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), jadeCoreMat);
    pommelJade.position.set(0, 0.58, 3.85);
    rightArm.add(pommelJade);

    group.add(rightArm);
    weaponPivot = rightArm;

    // Sacred ring hovering behind the boss
    haloRing = new THREE.Group();
    haloRing.position.set(0, 3.4, -0.95);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.09, 8, 28), goldBossMat);
    haloRing.add(trackBody(ring));
    group.add(haloRing);
  }

  const dispose = () => {
    group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const m = mesh.material;
        if (Array.isArray(m)) m.forEach((mm) => mm.dispose());
        else m?.dispose();
      }
    });
  };

  return {
    group,
    bodyParts,
    weakSpotMeshes,
    originalEmissive,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    haloRing,
    weaponPivot,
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
