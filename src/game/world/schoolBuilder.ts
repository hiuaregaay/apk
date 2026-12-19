import * as THREE from 'three';
import { ChapterId, TimePhase } from '../types';
import {
  AABB,
  DOORS,
  DoorConfig,
  HIDING_SPOTS,
  HidingSpotConfig,
  NOTES,
  NPCS,
  PICKUPS,
} from './schoolMap';
import { MaterialLibrary } from './textures';

export interface DoorRuntime {
  config: DoorConfig;
  pivot: THREE.Group;
  mesh: THREE.Mesh;
  isOpen: boolean;
  isLocked: boolean;
  currentAngle: number;
  targetAngle: number;
  collider: AABB;
}

export interface HidingRuntime {
  config: HidingSpotConfig;
  doorPivot: THREE.Group;
  mesh: THREE.Group;
}

export interface PickupRuntime {
  id: string;
  mesh: THREE.Group;
  collected: boolean;
  config: (typeof PICKUPS)[number];
}

export interface NpcRuntime {
  config: (typeof NPCS)[number];
  group: THREE.Group;
  head: THREE.Mesh;
  baseY: number;
}

export interface CeilingLightFixture {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  pointLight?: THREE.PointLight;
  basePos: THREE.Vector3;
  flickerSeed: number;
  zone: string;
}

export interface InteractableTarget {
  id: string;
  kind: 'door' | 'hide' | 'pickup' | 'note' | 'npc' | 'terminal_override' | 'terminal_containment' | 'evac_gate';
  pos: THREE.Vector3;
  radius: number;
  ref?: unknown;
}

export interface SchoolWorld {
  root: THREE.Group;
  colliders: AABB[];
  doors: DoorRuntime[];
  hidingSpots: HidingRuntime[];
  pickups: PickupRuntime[];
  notes: { id: string; group: THREE.Group; config: (typeof NOTES)[number] }[];
  npcs: NpcRuntime[];
  interactables: InteractableTarget[];
  fixtures: CeilingLightFixture[];
  shutterMeshes: THREE.Mesh[];
  mirrorBloodDecal: THREE.Mesh;
  particles: THREE.Points;
  skyAmbient: {
    hemi: THREE.HemisphereLight;
    sun: THREE.DirectionalLight;
    emergencyLights: THREE.PointLight[];
  };
  updateAtmosphere: (phase: TimePhase, chapter: ChapterId, time: number, dt: number, distortion: number) => void;
  updateDoors: (dt: number) => void;
  updateNpcs: (chapter: ChapterId, time: number) => void;
  dispose: () => void;
}

export function buildSchoolWorld(
  scene: THREE.Scene,
  mats: MaterialLibrary,
  isSoftwareGl: boolean,
  quality: 'low' | 'medium' | 'high',
): SchoolWorld {
  const root = new THREE.Group();
  scene.add(root);

  const colliders: AABB[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const extraMaterials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    extraMaterials.push(m);
    return m;
  };

  function addBox(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    solid = true,
    castShadow = false,
    receiveShadow = true,
    tag?: string,
  ): THREE.Mesh {
    const geo = trackGeo(new THREE.BoxGeometry(w, h, d));
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = !isSoftwareGl && castShadow;
    mesh.receiveShadow = !isSoftwareGl && receiveShadow;
    root.add(mesh);
    if (solid) {
      colliders.push({
        minX: x - w / 2,
        maxX: x + w / 2,
        minY: y - h / 2,
        maxY: y + h / 2,
        minZ: z - d / 2,
        maxZ: z + d / 2,
        tag,
      });
    }
    return mesh;
  }

  // Helper to build a wall segment along Z (fixed X) with an optional doorway gap
  function addWallZ(
    x: number,
    zStart: number,
    zEnd: number,
    mat: THREE.Material,
    doorGap?: { centerZ: number; width: number },
    height = 4.0,
    thickness = 0.28,
    windowGap?: { minZ: number; maxZ: number },
  ): void {
    const segments: [number, number][] = [];
    if (doorGap) {
      const gMin = doorGap.centerZ - doorGap.width / 2;
      const gMax = doorGap.centerZ + doorGap.width / 2;
      if (gMin > zStart) segments.push([zStart, gMin]);
      if (gMax < zEnd) segments.push([gMax, zEnd]);
      // Header above door
      addBox(x, 2.6 + (height - 2.6) / 2, doorGap.centerZ, thickness, height - 2.6, doorGap.width, mat, true);
    } else {
      segments.push([zStart, zEnd]);
    }

    for (const [s, e] of segments) {
      if (windowGap && windowGap.minZ >= s && windowGap.maxZ <= e) {
        if (windowGap.minZ > s) {
          const len = windowGap.minZ - s;
          addBox(x, height / 2, s + len / 2, thickness, height, len, mat, true);
        }
        const winLen = windowGap.maxZ - windowGap.minZ;
        const winCenter = (windowGap.minZ + windowGap.maxZ) / 2;
        // Sill & header
        addBox(x, 0.55, winCenter, thickness, 1.1, winLen, mat, true);
        addBox(x, 3.4, winCenter, thickness, 1.2, winLen, mat, true);
        // Glass pane
        addBox(x, 1.95, winCenter, 0.05, 1.7, winLen, mats.glassWindow, false);
        if (e > windowGap.maxZ) {
          const len = e - windowGap.maxZ;
          addBox(x, height / 2, windowGap.maxZ + len / 2, thickness, height, len, mat, true);
        }
      } else {
        const len = e - s;
        addBox(x, height / 2, s + len / 2, thickness, height, len, mat, true);
      }
    }
  }

  function addWallX(
    z: number,
    xStart: number,
    xEnd: number,
    mat: THREE.Material,
    doorGap?: { centerX: number; width: number },
    height = 4.0,
    thickness = 0.28,
    baseY = 0,
  ): void {
    if (doorGap) {
      const gMin = doorGap.centerX - doorGap.width / 2;
      const gMax = doorGap.centerX + doorGap.width / 2;
      if (gMin > xStart) {
        addBox(xStart + (gMin - xStart) / 2, baseY + height / 2, z, gMin - xStart, height, thickness, mat, true);
      }
      if (gMax < xEnd) {
        addBox(gMax + (xEnd - gMax) / 2, baseY + height / 2, z, xEnd - gMax, height, thickness, mat, true);
      }
      addBox(doorGap.centerX, baseY + 2.6 + (height - 2.6) / 2, z, doorGap.width, height - 2.6, thickness, mat, true);
    } else {
      addBox((xStart + xEnd) / 2, baseY + height / 2, z, xEnd - xStart, height, thickness, mat, true);
    }
  }

  // ==================== 1. FLOORS & CEILINGS ====================
  // Interior Main Building Floor (x: -14 to 18, z: -24 to 24)
  addBox(2, -0.05, 0, 32, 0.1, 48, mats.floorTile, false, false, true);
  // Bathroom tiled floor override (offset +0.01 to avoid z-fighting)
  addBox(-8, 0.01, -11, 12, 0.02, 10, mats.wallBathroomTile, false, false, true);
  // Storage concrete floor
  addBox(9, 0.01, -16, 14, 0.02, 12, mats.floorConcrete, false, false, true);
  // Interior Ceiling (y = 4.0)
  addBox(2, 4.05, 0, 32, 0.1, 48, mats.ceilingAcoustic, false, false, false);

  // Outdoor Extended Grounds (no floating void!)
  addBox(-52, -0.08, 0, 80, 0.12, 140, mats.floorGrass, false, false, true);
  // Paved Courtyard Walkway
  addBox(-24, 0.01, 4, 18, 0.03, 42, mats.floorConcrete, false, false, true);

  // North Staircase (x: -2 to 2, z: -24 to -32) rising y: 0 -> 4.0
  const stairSteps = 16;
  for (let i = 0; i < stairSteps; i++) {
    const sy = (i + 0.5) * (4.0 / stairSteps);
    const sz = -24.25 - i * 0.5;
    addBox(0, sy - 0.12, sz, 4.0, 0.25, 0.55, mats.floorConcrete, false, false, true);
  }
  // Stairwell side walls (y: 0..8)
  addWallZ(-2.1, -32, -24, mats.wallPlaster, undefined, 8.0);
  addWallZ(2.1, -32, -24, mats.wallPlaster, undefined, 8.0);
  addBox(0, 8.05, -28, 4.4, 0.1, 8.4, mats.ceilingAcoustic, false);

  // 2nd Floor Archive Mezzanine (x: -10 to 10, z: -40 to -32, y = 4.0)
  addBox(0, 3.95, -36, 20, 0.1, 8, mats.floorWood, false, false, true);
  addBox(0, 8.05, -36, 20, 0.1, 8, mats.ceilingAcoustic, false);
  addWallX(-40, -10, 10, mats.wallPlaster, undefined, 4.0, 0.28, 4.0);
  addWallZ(-10, -40, -32, mats.wallPlaster, undefined, 4.0, 0.28, undefined);
  // Fix 2nd floor side walls height at y=4..8
  addBox(-10, 6.0, -36, 0.28, 4.0, 8.0, mats.wallPlaster, true);
  addBox(10, 6.0, -36, 0.28, 4.0, 8.0, mats.wallPlaster, true);
  addWallX(-32, -10, -2.1, mats.wallPlaster, undefined, 4.0, 0.28, 4.0);
  addWallX(-32, 2.1, 10, mats.wallPlaster, undefined, 4.0, 0.28, 4.0);

  // ==================== 2. WALLS & ROOM PARTITIONS ====================
  // Corridor West Wall (x = -2, z: -24 to 24) with doors at 11 (Class 104), 0 (Lab 106), -11 (Bathroom), plus open archway at South Atrium (z=18..22)
  addWallZ(-2, -24, -13, mats.wallPlaster);
  addWallZ(-2, -13, -10, mats.wallPlaster, { centerZ: -11, width: 1.8 });
  addWallZ(-2, -10, -2, mats.wallPlaster);
  addWallZ(-2, -2, 2, mats.wallPlaster, { centerZ: 0, width: 1.8 });
  addWallZ(-2, 2, 9, mats.wallPlaster);
  addWallZ(-2, 9, 13, mats.wallPlaster, { centerZ: 11, width: 1.8 });
  addWallZ(-2, 13, 17, mats.wallPlaster);
  // Open archway to South Vestibule z: 17..23
  addBox(-2, 3.3, 20, 0.28, 1.4, 6, mats.wallPlaster, true);
  addWallZ(-2, 23, 24, mats.wallPlaster);

  // Corridor East Wall (x = 2, z: -24 to 24) with doors at -16 (Storage), -3 (Office), 12 (Cafeteria)
  addWallZ(2, -24, -18, mats.wallPlaster);
  addWallZ(2, -18, -14, mats.wallPlaster, { centerZ: -16, width: 1.8 });
  addWallZ(2, -14, -5, mats.wallPlaster);
  addWallZ(2, -5, -1, mats.wallPlaster, { centerZ: -3, width: 1.8 });
  addWallZ(2, -1, 10, mats.wallPlaster);
  addWallZ(2, 10, 14, mats.wallPlaster, { centerZ: 12, width: 1.8 });
  addWallZ(2, 14, 24, mats.wallPlaster);

  // West Exterior Brick Wall (x = -14, z: -16 to 24) with courtyard windows & Courtyard Exit Door at z=20
  addWallZ(-14, -16, 6, mats.wallBrick, undefined, 4.0, 0.34, { minZ: -3, maxZ: 3 });
  addWallZ(-14, 6, 17, mats.wallBrick, undefined, 4.0, 0.34, { minZ: 8, maxZ: 14 });
  addWallZ(-14, 17, 24, mats.wallBrick, { centerZ: 20, width: 1.8 }, 4.0, 0.34);

  // West Wing Room Dividers
  addWallX(-16, -14, -2, mats.wallBathroomTile);
  addWallX(-6, -14, -2, mats.wallPlaster);
  addWallX(6, -14, -2, mats.wallPlaster);
  addWallX(16, -14, -2, mats.wallPlaster);
  addWallX(24, -14, 2, mats.wallBrick);

  // North Corridor Wall (z = -24) with Stairwell Door at x=0
  addWallX(-24, -2, 2, mats.wallPlaster, { centerX: 0, width: 1.8 });

  // East Wing Exterior & Room Dividers
  addWallZ(18, 4, 20, mats.wallBrick);
  addWallZ(16, -22, 4, mats.wallBrick);
  addWallX(20, 2, 18, mats.wallBrick);
  addWallX(4, 2, 18, mats.wallPlaster);
  addWallX(-10, 2, 16, mats.wallPlaster);
  addWallX(-22, 2, 16, mats.wallBrick);
  // Reception <-> Principal's Office Divider (x = 9, z: -10 to 4)
  addWallZ(9, -10, 4, mats.wallPlaster, { centerZ: -3, width: 1.8 });

  // ==================== 3. LOCKDOWN STEEL SHUTTERS ====================
  const shutterMeshes: THREE.Mesh[] = [];
  const shutterPositions: [number, number, number, number, number][] = [
    [-14.22, 1.9, 11, 0.12, 6.2], // Class 104 window shutter
    [-14.22, 1.9, 0, 0.12, 6.2], // Lab 106 window shutter
    [-33.5, 1.6, 0, 0.18, 4.4], // North Evacuation Gate Lockdown Barrier
  ];
  shutterPositions.forEach(([sx, sy, sz, sw, sd]) => {
    const m = addBox(sx, sy + 3.8, sz, sw, 3.6, sd, mats.doorSteel, false, false, true);
    m.visible = false;
    shutterMeshes.push(m);
  });

  // ==================== 4. DETAILED ROOM PROPS ====================
  const interactables: InteractableTarget[] = [];

  // Helper: Student Desk + Chair composite (6 parts)
  function addStudentDesk(x: number, z: number, rotY = 0): void {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const legGeo = trackGeo(new THREE.CylinderGeometry(0.025, 0.025, 0.72, 6));
    [
      [-0.36, -0.22],
      [0.36, -0.22],
      [-0.36, 0.22],
      [0.36, 0.22],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(legGeo, mats.metalChrome);
      leg.position.set(lx, 0.36, lz);
      g.add(leg);
    });
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 0.05, 0.54)), mats.woodDesk);
    top.position.set(0, 0.74, 0);
    top.castShadow = !isSoftwareGl;
    g.add(top);
    // Chair behind desk
    const seat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.05, 0.42)), mats.fabricSeat);
    seat.position.set(0, 0.44, 0.48);
    g.add(seat);
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.38, 0.05)), mats.fabricSeat);
    back.position.set(0, 0.66, 0.68);
    g.add(back);
    root.add(g);
    colliders.push({
      minX: x - 0.48,
      maxX: x + 0.48,
      minY: 0,
      maxY: 1.0,
      minZ: z - 0.35,
      maxZ: z + 0.7,
    });
  }

  // Classroom 104 Desks & Chalkboard
  for (let row = 0; row < 2; row++) {
    for (let col = 0; col < 3; col++) {
      addStudentDesk(-11 + col * 2.5, 8.2 + row * 3.0);
    }
  }
  // Chalkboard on Class 104 North wall (z = 6.18)
  addBox(-8, 1.9, 6.18, 4.2, 1.6, 0.06, mats.chalkboard, false);
  // Teacher desk
  addBox(-8, 0.4, 7.2, 1.6, 0.78, 0.8, mats.woodDark, true, true);

  // Science Lab 106 Tables & Glassware
  [-10.5, -6.0].forEach((lx) => {
    [-2.5, 1.8].forEach((lz) => {
      addBox(lx, 0.42, lz, 2.4, 0.84, 0.9, mats.woodDark, true, true);
      const beaker = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 10)), mats.glassWindow);
      beaker.position.set(lx + 0.4, 0.96, lz);
      root.add(beaker);
    });
  });

  // Bathrooms: Sinks, Mirrors, Stalls, & Night Blood Message
  for (let i = 0; i < 3; i++) {
    const sx = -10.5 + i * 2.4;
    addBox(sx, 0.44, -6.55, 1.2, 0.88, 0.65, mats.wallBathroomTile, true);
    const basin = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.55, 0.12, 0.42)), mats.metalChrome);
    basin.position.set(sx, 0.9, -6.55);
    root.add(basin);
    const mirror = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 1.0, 0.04)), mats.mirror);
    mirror.position.set(sx, 1.65, -6.18);
    root.add(mirror);
  }
  // Bathroom Stall Partitions along West wall (x = -13.8 to -11.5)
  [-14.5, -12.2, -9.8, -7.5].forEach((sz) => {
    addBox(-12.6, 1.1, sz, 2.4, 2.2, 0.08, mats.doorSteel, true);
  });
  const mirrorBloodDecal = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.6, 1.2)), mats.bloodDecal);
  mirrorBloodDecal.position.set(-8.1, 1.65, -6.14);
  mirrorBloodDecal.visible = false;
  root.add(mirrorBloodDecal);

  // Cafeteria Tables & Glowing Vending Machines
  [7.0, 12.5].forEach((cx) => {
    [7.5, 14.5].forEach((cz) => {
      addBox(cx, 0.38, cz, 3.2, 0.76, 1.1, mats.woodDesk, true, true);
      addBox(cx, 0.22, cz - 0.85, 2.8, 0.44, 0.35, mats.metalLocker, true);
      addBox(cx, 0.22, cz + 0.85, 2.8, 0.44, 0.35, mats.metalLocker, true);
    });
  });
  // Serving counter
  addBox(15.2, 0.45, 12, 1.2, 0.9, 10, mats.metalChrome, true);
  // Vending machine
  addBox(4.0, 1.05, 18.8, 1.3, 2.1, 0.85, mats.doorSteel, true);
  const vendScreenMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 1.4 }),
  );
  addBox(4.0, 1.2, 18.35, 0.9, 1.1, 0.05, vendScreenMat, false);

  // Reception & Principal's Office
  addBox(5.5, 0.45, -1.0, 2.8, 0.9, 0.8, mats.woodDark, true); // Reception desk
  addBox(13.8, 0.42, -6.5, 1.6, 0.84, 2.4, mats.woodDark, true, true); // Principal desk
  // Lockdown Override Console (Ending A)
  const overrideMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x16a34a, emissiveIntensity: 1.2 }),
  );
  addBox(15.3, 0.9, -2.5, 0.7, 1.8, 1.1, mats.doorSteel, true);
  addBox(14.93, 1.25, -2.5, 0.04, 0.55, 0.7, overrideMat, false);
  interactables.push({
    id: 'terminal_override',
    kind: 'terminal_override',
    pos: new THREE.Vector3(14.9, 1.2, -2.5),
    radius: 2.3,
  });

  // Storage & Boiler Room Shelves + Containment Core (Ending B)
  addBox(6.0, 1.0, -18.5, 3.5, 2.0, 0.9, mats.metalRust, true);
  addBox(12.5, 1.0, -13.0, 3.2, 2.0, 0.9, mats.metalRust, true);
  // Thermal Containment Core Console
  const coreMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 1.3 }),
  );
  addBox(11.0, 1.2, -20.8, 1.6, 2.4, 1.0, mats.metalRust, true);
  const coreOrb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.28, 0.9, 12)), coreMat);
  coreOrb.position.set(11.0, 1.3, -20.2);
  root.add(coreOrb);
  interactables.push({
    id: 'terminal_containment',
    kind: 'terminal_containment',
    pos: new THREE.Vector3(11.0, 1.2, -20.2),
    radius: 2.5,
  });

  // South Exit Vestibule Security Desk
  addBox(-4.5, 0.42, 19.8, 1.8, 0.84, 0.9, mats.woodDark, true);

  // 2nd Floor Mezzanine Railing & Archive Desk
  addBox(-6.0, 4.5, -32.2, 7.6, 1.0, 0.12, mats.metalChrome, true);
  addBox(6.0, 4.5, -32.2, 7.6, 1.0, 0.12, mats.metalChrome, true);
  addBox(0, 4.42, -37.5, 2.4, 0.84, 1.0, mats.woodDark, true);
  addBox(-6.5, 5.0, -36.5, 2.2, 2.0, 0.8, mats.woodDark, true);

  // ==================== 5. OUTDOOR COURTYARD & FOREST PERIMETER ====================
  // Perimeter fence along x = -34 and z = ±26
  addBox(-34, 1.4, -14, 0.2, 2.8, 24, mats.metalRust, true);
  addBox(-34, 1.4, 14, 0.2, 2.8, 24, mats.metalRust, true);
  addBox(-24, 1.4, -26, 20, 2.8, 0.2, mats.metalRust, true);
  addBox(-24, 1.4, 26, 20, 2.8, 0.2, mats.metalRust, true);

  // North Evacuation Gate (x = -34, z = 0)
  addBox(-34, 1.4, 0, 0.25, 2.8, 4.0, mats.doorSteel, true);
  interactables.push({
    id: 'evac_gate',
    kind: 'evac_gate',
    pos: new THREE.Vector3(-33.5, 1.3, 0),
    radius: 2.8,
  });

  // Courtyard Benches & Flagpole
  [
    [-21, -8],
    [-21, 8],
  ].forEach(([bx, bz]) => {
    addBox(bx, 0.25, bz, 0.6, 0.5, 2.2, mats.woodDark, true);
  });
  const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.08, 0.1, 7.5, 10)), mats.metalChrome);
  pole.position.set(-25, 3.75, 0);
  root.add(pole);

  // Instanced Composite Pine Trees around outdoor perimeter (keeps draw calls low!)
  const treeCoords: [number, number][] = [
    [-38, -22], [-42, -10], [-40, 6], [-39, 18], [-48, -16], [-46, 0], [-49, 14],
    [-30, -31], [-20, -32], [-30, 31], [-20, 32], [-56, -24], [-56, 8], [-55, 22],
  ];
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b2a1e, roughness: 0.9 }));
  const leafMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e3322, roughness: 0.85 }));
  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.22, 0.35, 3.0, 7));
  const cone1Geo = trackGeo(new THREE.ConeGeometry(1.7, 3.6, 8));
  const cone2Geo = trackGeo(new THREE.ConeGeometry(1.25, 2.8, 8));
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const cones1 = new THREE.InstancedMesh(cone1Geo, leafMat, treeCoords.length);
  const cones2 = new THREE.InstancedMesh(cone2Geo, leafMat, treeCoords.length);
  const dummy = new THREE.Object3D();
  treeCoords.forEach(([tx, tz], i) => {
    const s = 0.88 + (i % 4) * 0.12;
    dummy.position.set(tx, 1.5 * s, tz);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 3.6 * s, tz);
    dummy.updateMatrix();
    cones1.setMatrixAt(i, dummy.matrix);

    dummy.position.set(tx, 5.2 * s, tz);
    dummy.updateMatrix();
    cones2.setMatrixAt(i, dummy.matrix);
  });
  trunks.computeBoundingSphere();
  cones1.computeBoundingSphere();
  cones2.computeBoundingSphere();
  root.add(trunks, cones1, cones2);

  // ==================== 6. INTERACTIVE DOORS ====================
  const doors: DoorRuntime[] = DOORS.map((cfg) => {
    const pivot = new THREE.Group();
    pivot.position.set(...cfg.hingePos);
    const doorMat = cfg.isSteel ? mats.doorSteel : mats.doorWood;
    const w = cfg.axis === 'x' ? cfg.width : 0.12;
    const d = cfg.axis === 'z' ? cfg.width : 0.12;
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(w, cfg.height, d)), doorMat);
    mesh.position.set(cfg.axis === 'x' ? cfg.width / 2 : 0, cfg.height / 2, cfg.axis === 'z' ? cfg.width / 2 : 0);
    mesh.castShadow = !isSoftwareGl;
    mesh.receiveShadow = !isSoftwareGl;
    pivot.add(mesh);

    // Brass / Chrome Handle
    const handle = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 0.06, 0.16)), mats.metalChrome);
    handle.position.set(
      cfg.axis === 'x' ? cfg.width * 0.85 : 0,
      1.05,
      cfg.axis === 'z' ? cfg.width * 0.85 : 0,
    );
    pivot.add(handle);
    root.add(pivot);

    const cx = cfg.hingePos[0] + (cfg.axis === 'x' ? cfg.width / 2 : 0);
    const cz = cfg.hingePos[2] + (cfg.axis === 'z' ? cfg.width / 2 : 0);
    const collider: AABB = {
      minX: cx - w / 2 - 0.06,
      maxX: cx + w / 2 + 0.06,
      minY: 0,
      maxY: cfg.height,
      minZ: cz - d / 2 - 0.06,
      maxZ: cz + d / 2 + 0.06,
      tag: `door:${cfg.id}`,
    };
    colliders.push(collider);

    const runtime: DoorRuntime = {
      config: cfg,
      pivot,
      mesh,
      isOpen: false,
      isLocked: Boolean(cfg.initiallyLocked),
      currentAngle: 0,
      targetAngle: 0,
      collider,
    };

    interactables.push({
      id: cfg.id,
      kind: 'door',
      pos: new THREE.Vector3(cx, 1.2, cz),
      radius: 2.3,
      ref: runtime,
    });
    return runtime;
  });

  // ==================== 7. HIDING LOCKERS & STALLS ====================
  // Decorative hallway locker rows
  for (let z = 12; z <= 17; z += 1.0) {
    if (Math.abs(z - 14.5) > 0.6) {
      addBox(-1.62, 1.05, z, 0.55, 2.1, 0.9, mats.metalLocker, true);
    }
  }
  for (let z = -10; z <= -5; z += 1.0) {
    if (Math.abs(z - -7.5) > 0.6) {
      addBox(1.62, 1.05, z, 0.55, 2.1, 0.9, mats.metalLocker, true);
    }
  }

  const hidingSpots: HidingRuntime[] = HIDING_SPOTS.map((cfg) => {
    const g = new THREE.Group();
    g.position.set(...cfg.meshPos);
    g.rotation.y = cfg.meshRotY;

    const mat = cfg.type === 'locker' ? mats.metalLocker : cfg.type === 'stall' ? mats.doorSteel : mats.metalRust;
    const back = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 2.1, 0.08)), mat);
    back.position.set(0, 1.05, -0.28);
    const left = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.1, 0.6)), mat);
    left.position.set(-0.44, 1.05, 0);
    const right = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 2.1, 0.6)), mat);
    right.position.set(0.44, 1.05, 0);
    const top = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.95, 0.08, 0.6)), mat);
    top.position.set(0, 2.08, 0);
    g.add(back, left, right, top);

    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.42, 0, 0.28);
    const doorMesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.84, 2.0, 0.05)), mat);
    doorMesh.position.set(0.42, 1.02, 0);
    doorPivot.add(doorMesh);
    g.add(doorPivot);
    root.add(g);

    const runtime: HidingRuntime = { config: cfg, doorPivot, mesh: g };
    interactables.push({
      id: cfg.id,
      kind: 'hide',
      pos: new THREE.Vector3(cfg.meshPos[0], 1.1, cfg.meshPos[2]),
      radius: 2.2,
      ref: runtime,
    });
    return runtime;
  });

  // ==================== 8. COLLECTIBLE PICKUPS & NOTES ====================
  const itemGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.7, roughness: 0.3 }),
  );
  const itemCyanMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, roughness: 0.3 }),
  );
  const itemRedMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf87171, emissive: 0xdc2626, emissiveIntensity: 0.7, roughness: 0.35 }),
  );

  const pickups: PickupRuntime[] = PICKUPS.map((cfg) => {
    const g = new THREE.Group();
    g.position.set(...cfg.pos);
    const mat =
      cfg.item.category === 'key'
        ? itemGoldMat
        : cfg.item.category === 'evidence'
          ? itemCyanMat
          : cfg.item.id === 'medkit'
            ? itemRedMat
            : mats.metalChrome;

    const body = new THREE.Mesh(
      trackGeo(
        cfg.item.category === 'evidence'
          ? new THREE.BoxGeometry(0.24, 0.06, 0.16)
          : cfg.item.id === 'medkit'
            ? new THREE.BoxGeometry(0.32, 0.14, 0.24)
            : new THREE.BoxGeometry(0.22, 0.1, 0.14),
      ),
      mat,
    );
    g.add(body);
    root.add(g);

    const runtime: PickupRuntime = { id: cfg.id, mesh: g, collected: false, config: cfg };
    interactables.push({
      id: cfg.id,
      kind: 'pickup',
      pos: new THREE.Vector3(...cfg.pos),
      radius: 2.1,
      ref: runtime,
    });
    return runtime;
  });

  const paperMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf4f1ea, emissive: 0x403d35, emissiveIntensity: 0.35, roughness: 0.9 }),
  );
  const notes = NOTES.map((cfg) => {
    const g = new THREE.Group();
    g.position.set(...cfg.pos);
    g.rotation.y = cfg.rotY;
    const sheet = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.26, 0.015, 0.34)), paperMat);
    g.add(sheet);
    root.add(g);

    interactables.push({
      id: cfg.id,
      kind: 'note',
      pos: new THREE.Vector3(...cfg.pos),
      radius: 2.0,
      ref: cfg,
    });
    return { id: cfg.id, group: g, config: cfg };
  });

  // ==================== 9. COMPOSITE ARTICULATED NPCs ====================
  const skinMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xd9b398, roughness: 0.72 }));
  const pantsMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));

  const npcs: NpcRuntime[] = NPCS.map((cfg) => {
    const g = new THREE.Group();
    g.position.set(...cfg.pos);
    g.rotation.y = cfg.rotY;

    const shirtMat = trackMat(new THREE.MeshStandardMaterial({ color: cfg.shirtColor, roughness: 0.8 }));
    const hairMat = trackMat(new THREE.MeshStandardMaterial({ color: cfg.hairColor, roughness: 0.85 }));

    const legGeo = trackGeo(new THREE.CylinderGeometry(0.08, 0.07, 0.82, 8));
    const lLeg = new THREE.Mesh(legGeo, pantsMat);
    lLeg.position.set(-0.1, 0.41, 0);
    const rLeg = new THREE.Mesh(legGeo, pantsMat);
    rLeg.position.set(0.1, 0.41, 0);

    const torso = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.42, 0.56, 0.22)), shirtMat);
    torso.position.set(0, 1.1, 0);

    const armGeo = trackGeo(new THREE.CylinderGeometry(0.055, 0.05, 0.52, 8));
    const lArm = new THREE.Mesh(armGeo, shirtMat);
    lArm.position.set(-0.27, 1.08, 0);
    const rArm = new THREE.Mesh(armGeo, shirtMat);
    rArm.position.set(0.27, 1.08, 0);

    const head = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.135, 12, 12)), skinMat);
    head.position.set(0, 1.54, 0);
    const hair = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.145, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.6)), hairMat);
    hair.position.set(0, 0.03, -0.01);
    head.add(hair);

    g.add(lLeg, rLeg, torso, lArm, rArm, head);
    root.add(g);

    interactables.push({
      id: cfg.id,
      kind: 'npc',
      pos: new THREE.Vector3(cfg.pos[0], 1.2, cfg.pos[2]),
      radius: 2.5,
      ref: cfg,
    });

    return { config: cfg, group: g, head, baseY: cfg.pos[1] };
  });

  // ==================== 10. LIGHTING RIG & CEILING FIXTURES ====================
  const hemi = new THREE.HemisphereLight(0xcbd5e1, 0x3f3f46, 0.9);
  root.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 1.45);
  sun.position.set(-30, 22, 12);
  sun.castShadow = !isSoftwareGl && quality !== 'low';
  if (sun.castShadow) {
    sun.shadow.mapSize.set(quality === 'high' ? 2048 : 1024, quality === 'high' ? 2048 : 1024);
    sun.shadow.camera.left = -28;
    sun.shadow.camera.right = 28;
    sun.shadow.camera.top = 28;
    sun.shadow.camera.bottom = -28;
    sun.shadow.camera.near = 1;
    sun.shadow.camera.far = 75;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.02;
  }
  root.add(sun);

  const fixturePositions: [number, number, number, string, boolean][] = [
    [-8, 3.92, 11, 'class104', true],
    [-8, 3.92, 0, 'lab106', false],
    [-8, 3.92, -11, 'bathroom', true],
    [0, 3.92, 16, 'hall', true],
    [0, 3.92, 4, 'hall', false],
    [0, 3.92, -8, 'hall', true],
    [0, 3.92, -20, 'hall', false],
    [10, 3.92, 12, 'cafeteria', true],
    [5.5, 3.92, -3, 'office', true],
    [12.5, 3.92, -4, 'principal', false],
    [9, 3.92, -16, 'storage', true],
    [0, 7.92, -35, 'mezzanine', true],
  ];

  const fixtures: CeilingLightFixture[] = fixturePositions.map(([fx, fy, fz, zone, addLight], idx) => {
    const mat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xf8fafc,
        emissive: 0xeef2ff,
        emissiveIntensity: 1.3,
        roughness: 0.2,
      }),
    );
    const mesh = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.4, 0.08, 0.35)), mat);
    mesh.position.set(fx, fy, fz);
    root.add(mesh);

    let pointLight: THREE.PointLight | undefined;
    if (addLight && (quality !== 'low' || idx % 2 === 0)) {
      pointLight = new THREE.PointLight(0xf1f5f9, 1.3, 18, 1.5);
      pointLight.position.set(fx, fy - 0.35, fz);
      root.add(pointLight);
    }

    return {
      mesh,
      mat,
      pointLight,
      basePos: new THREE.Vector3(fx, fy, fz),
      flickerSeed: idx * 17.3 + 3.1,
      zone,
    };
  });

  // Emergency red strobe lights (active in Lockdown)
  const emergencyLights: THREE.PointLight[] = [
    [0, 3.4, 12],
    [0, 3.4, -8],
    [9, 3.4, 12],
    [-8, 3.4, 19],
  ].map(([ex, ey, ez]) => {
    const pl = new THREE.PointLight(0xff1e1e, 0, 20, 1.6);
    pl.position.set(ex, ey, ez);
    root.add(pl);
    return pl;
  });

  // ==================== 11. ENVIRONMENTAL PARTICLES ====================
  const particleCount = quality === 'high' ? 420 : quality === 'medium' ? 240 : 100;
  const pPos = new Float32Array(particleCount * 3);
  for (let i = 0; i < particleCount; i++) {
    pPos[i * 3] = (Math.random() - 0.5) * 60;
    pPos[i * 3 + 1] = 0.3 + Math.random() * 4.5;
    pPos[i * 3 + 2] = (Math.random() - 0.5) * 65;
  }
  const pGeo = trackGeo(new THREE.BufferGeometry());
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  const pMat = trackMat(
    new THREE.PointsMaterial({
      color: 0xd4d4d8,
      size: 0.045,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
    }),
  );
  const particles = new THREE.Points(pGeo, pMat);
  root.add(particles);

  // ==================== 12. UPDATE METHODS ====================
  const skyColorTarget = new THREE.Color();
  const fogColorTarget = new THREE.Color();

  function updateAtmosphere(
    phase: TimePhase,
    chapter: ChapterId,
    time: number,
    dt: number,
    distortion: number,
  ): void {
    // 1. Sky, Fog & Sun transition across Day -> Evening -> Night -> Lockdown
    if (phase === 'day') {
      skyColorTarget.setHex(0x8bb8d8);
      fogColorTarget.setHex(0x9fc2db);
      hemi.color.setHex(0xdbeafe);
      hemi.groundColor.setHex(0x57534e);
      hemi.intensity = 1.05;
      sun.color.setHex(0xfff3d1);
      sun.intensity = 1.6;
      sun.position.set(-28, 26, 14);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = 0.011;
      }
    } else if (phase === 'evening') {
      skyColorTarget.setHex(0x3a2638);
      fogColorTarget.setHex(0x2d1f2d);
      hemi.color.setHex(0xfda4af);
      hemi.groundColor.setHex(0x27272a);
      hemi.intensity = 0.55;
      sun.color.setHex(0xf97316);
      sun.intensity = 0.75;
      sun.position.set(-36, 9, 18);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = 0.024;
      }
    } else if (phase === 'night') {
      skyColorTarget.setHex(0x090b14);
      fogColorTarget.setHex(0x080a11);
      hemi.color.setHex(0x334155);
      hemi.groundColor.setHex(0x09090b);
      hemi.intensity = 0.24;
      sun.color.setHex(0x64748b);
      sun.intensity = 0.25;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = 0.042;
      }
    } else {
      // Lockdown
      skyColorTarget.setHex(0x0c0406);
      fogColorTarget.setHex(0x0a0305);
      hemi.color.setHex(0x450a0a);
      hemi.groundColor.setHex(0x09090b);
      hemi.intensity = 0.18;
      sun.color.setHex(0x475569);
      sun.intensity = 0.12;
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = 0.052 + distortion * 0.018;
      }
    }

    if (scene.background instanceof THREE.Color) {
      scene.background.lerp(skyColorTarget, Math.min(1, dt * 1.5));
    }
    if (scene.fog) {
      scene.fog.color.lerp(fogColorTarget, Math.min(1, dt * 1.5));
    }

    // 2. Ceiling Fixtures & Flickering
    fixtures.forEach((f) => {
      let power = 1.0;
      if (phase === 'day') {
        power = 1.0;
      } else if (phase === 'evening') {
        const n = Math.sin(time * 13 + f.flickerSeed) * Math.sin(time * 29 + f.flickerSeed);
        power = f.zone === 'hall' || f.zone === 'bathroom' ? (n > 0.65 ? 0.15 : 0.72) : 0.78;
      } else if (phase === 'night') {
        const n = Math.sin(time * 17 + f.flickerSeed) * Math.cos(time * 37 + f.flickerSeed);
        power = n > 0.78 ? 0.45 : 0.06;
      } else {
        // Lockdown: main lights dead, occasional spark flicker when monster near
        const spark = distortion > 0.4 && Math.sin(time * 43 + f.flickerSeed) > 0.85 ? 0.45 : 0.02;
        power = spark;
      }

      f.mat.emissiveIntensity = power * 1.3;
      if (f.pointLight) {
        f.pointLight.intensity = power * (phase === 'day' ? 1.45 : 1.05);
      }
    });

    // 3. Emergency Lockdown Red Strobes & Shutters
    const isLockdown = phase === 'lockdown' || chapter >= 4;
    const strobe = isLockdown ? Math.max(0, Math.sin(time * 4.2)) * 2.2 : 0;
    emergencyLights.forEach((pl, i) => {
      pl.intensity = isLockdown ? strobe * (i % 2 === 0 ? 1 : 0.7) : 0;
    });

    shutterMeshes.forEach((sm, idx) => {
      sm.visible = isLockdown;
      const targetY = isLockdown ? (idx === 2 ? 1.4 : 1.9) : 5.7;
      sm.position.y = THREE.MathUtils.damp(sm.position.y, targetY, 6, dt);
    });

    // 4. Mirror Blood Reveal in Night / Lockdown
    mirrorBloodDecal.visible = chapter >= 3;

    // 5. Drift dust particles gently
    const posAttr = particles.geometry.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < particleCount; i++) {
      let py = posAttr.getY(i) + Math.sin(time * 0.5 + i) * 0.002;
      if (py > 4.5) py = 0.3;
      posAttr.setY(i, py);
    }
    posAttr.needsUpdate = true;
  }

  function updateDoors(dt: number): void {
    doors.forEach((d) => {
      d.targetAngle = d.isOpen ? d.config.openAngle : 0;
      d.currentAngle = THREE.MathUtils.damp(d.currentAngle, d.targetAngle, 8, dt);
      d.pivot.rotation.y = d.currentAngle;

      // Disable door collision box when open past 40%
      const openRatio = Math.abs(d.currentAngle) / Math.abs(d.config.openAngle || 1);
      if (openRatio > 0.4) {
        d.collider.maxY = -10; // non-blocking
      } else {
        d.collider.maxY = d.config.height;
      }
    });
  }

  function updateNpcs(chapter: ChapterId, time: number): void {
    npcs.forEach((n, idx) => {
      const visible = chapter >= n.config.visibleFromChapter && chapter <= n.config.visibleUntilChapter;
      n.group.visible = visible;
      if (visible) {
        n.group.position.y = n.baseY + Math.sin(time * 2.1 + idx) * 0.012;
        n.head.rotation.y = Math.sin(time * 0.9 + idx * 2) * 0.16;
      }
    });
  }

  function dispose(): void {
    scene.remove(root);
    geometries.forEach((g) => g.dispose());
    extraMaterials.forEach((m) => m.dispose());
  }

  return {
    root,
    colliders,
    doors,
    hidingSpots,
    pickups,
    notes,
    npcs,
    interactables,
    fixtures,
    shutterMeshes,
    mirrorBloodDecal,
    particles,
    skyAmbient: { hemi, sun, emergencyLights },
    updateAtmosphere,
    updateDoors,
    updateNpcs,
    dispose,
  };
}
