import * as THREE from 'three';
import { ChapterId, InspectDocument, InventoryItem } from '../types';

export interface AABB {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
  tag?: string;
}

export interface DoorConfig {
  id: string;
  label: string;
  hingePos: [number, number, number];
  width: number;
  height: number;
  axis: 'x' | 'z'; // closed door runs along x or z
  openAngle: number; // radians
  requiredKeyId?: string;
  lockedMessage?: string;
  isSteel?: boolean;
  initiallyLocked?: boolean;
}

export interface HidingSpotConfig {
  id: string;
  label: string;
  type: 'locker' | 'stall' | 'cabinet';
  insidePos: [number, number, number];
  exitPos: [number, number, number];
  lookYaw: number;
  meshPos: [number, number, number];
  meshRotY: number;
}

export interface PickupConfig {
  id: string;
  item: InventoryItem;
  pos: [number, number, number];
  minChapter?: ChapterId;
  requiredFlag?: string;
}

export interface NoteConfig {
  id: string;
  pos: [number, number, number];
  rotY: number;
  doc: InspectDocument;
  setsFlag?: string;
}

export interface NpcConfig {
  id: string;
  name: string;
  role: string;
  pos: [number, number, number];
  rotY: number;
  shirtColor: number;
  hairColor: number;
  visibleFromChapter: ChapterId;
  visibleUntilChapter: ChapterId;
  dialogueId: string;
}

export interface WaypointNode {
  id: string;
  pos: [number, number, number];
  neighbors: string[];
  zone: string;
}

export interface ZoneBounds {
  name: string;
  indoors: boolean;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export const ZONES: ZoneBounds[] = [
  { name: 'Classroom 104 (Homeroom)', indoors: true, minX: -14, maxX: -2, minY: -0.5, maxY: 4, minZ: 6, maxZ: 16 },
  { name: 'Science Lab 106', indoors: true, minX: -14, maxX: -2, minY: -0.5, maxY: 4, minZ: -6, maxZ: 6 },
  { name: 'West Restrooms', indoors: true, minX: -14, maxX: -2, minY: -0.5, maxY: 4, minZ: -16, maxZ: -6 },
  { name: 'South Exit Vestibule', indoors: true, minX: -14, maxX: 2, minY: -0.5, maxY: 4, minZ: 16, maxZ: 24 },
  { name: 'Cafeteria', indoors: true, minX: 2, maxX: 18, minY: -0.5, maxY: 4, minZ: 4, maxZ: 20 },
  { name: "Principal's Office", indoors: true, minX: 9, maxX: 16, minY: -0.5, maxY: 4, minZ: -10, maxZ: 4 },
  { name: 'Front Reception Office', indoors: true, minX: 2, maxX: 9, minY: -0.5, maxY: 4, minZ: -10, maxZ: 4 },
  { name: 'Storage & Boiler Room', indoors: true, minX: 2, maxX: 16, minY: -0.5, maxY: 4, minZ: -22, maxZ: -10 },
  { name: 'Main Corridor', indoors: true, minX: -2, maxX: 2, minY: -0.5, maxY: 4, minZ: -24, maxZ: 24 },
  { name: 'North Stairwell', indoors: true, minX: -2.2, maxX: 2.2, minY: -0.5, maxY: 8, minZ: -32.5, maxZ: -24 },
  { name: '2nd Floor Archive Mezzanine', indoors: true, minX: -10, maxX: 10, minY: 3.5, maxY: 8, minZ: -40, maxZ: -32 },
  { name: 'Outdoor School Grounds', indoors: false, minX: -40, maxX: -14, minY: -0.5, maxY: 10, minZ: -26, maxZ: 28 },
];

export function getZoneAt(pos: THREE.Vector3): ZoneBounds {
  for (const z of ZONES) {
    if (
      pos.x >= z.minX &&
      pos.x <= z.maxX &&
      pos.y >= z.minY &&
      pos.y <= z.maxY &&
      pos.z >= z.minZ &&
      pos.z <= z.maxZ
    ) {
      return z;
    }
  }
  return {
    name: pos.x < -14 ? 'Outdoor School Grounds' : 'Main Corridor',
    indoors: pos.x >= -14,
    minX: -50,
    maxX: 50,
    minY: -1,
    maxY: 10,
    minZ: -50,
    maxZ: 50,
  };
}

export const DOORS: DoorConfig[] = [
  {
    id: 'door_class104',
    label: 'Classroom 104 Door',
    hingePos: [-2, 0, 10.1],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: -Math.PI * 0.52,
  },
  {
    id: 'door_lab106',
    label: 'Science Lab 106 Door',
    hingePos: [-2, 0, -0.9],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: -Math.PI * 0.52,
    requiredKeyId: 'key_lab',
    lockedMessage: 'Locked — Requires Science Lab Key',
    initiallyLocked: true,
  },
  {
    id: 'door_bathroom',
    label: 'Restroom Door',
    hingePos: [-2, 0, -11.9],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: -Math.PI * 0.52,
  },
  {
    id: 'door_cafeteria',
    label: 'Cafeteria Doors',
    hingePos: [2, 0, 11.1],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: Math.PI * 0.52,
  },
  {
    id: 'door_office_main',
    label: 'School Office Door',
    hingePos: [2, 0, -3.9],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: Math.PI * 0.52,
  },
  {
    id: 'door_principal',
    label: "Principal's Office Door",
    hingePos: [9, 0, -3.9],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: Math.PI * 0.52,
    requiredKeyId: 'keycard_principal',
    lockedMessage: "Locked — Requires Principal's Keycard",
    initiallyLocked: true,
  },
  {
    id: 'door_storage',
    label: 'Storage & Boiler Door',
    hingePos: [2, 0, -16.9],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: Math.PI * 0.52,
    isSteel: true,
    requiredKeyId: 'key_storage',
    lockedMessage: 'Locked — Requires Boiler Storage Key',
    initiallyLocked: true,
  },
  {
    id: 'door_courtyard',
    label: 'Courtyard Exit Doors',
    hingePos: [-14, 0, 19.1],
    width: 1.8,
    height: 2.6,
    axis: 'z',
    openAngle: -Math.PI * 0.52,
    isSteel: true,
  },
  {
    id: 'door_stairwell',
    label: 'Stairwell Security Gate',
    hingePos: [-0.9, 0, -24],
    width: 1.8,
    height: 2.6,
    axis: 'x',
    openAngle: Math.PI * 0.52,
    isSteel: true,
    requiredKeyId: 'key_stairwell',
    lockedMessage: 'Locked — Requires Stairwell Gate Key',
    initiallyLocked: true,
  },
];

export const HIDING_SPOTS: HidingSpotConfig[] = [
  {
    id: 'hide_locker_14',
    label: 'Locker 14 (South Hall)',
    type: 'locker',
    insidePos: [-1.52, 0, 14.5],
    exitPos: [-0.4, 0, 14.5],
    lookYaw: -Math.PI / 2,
    meshPos: [-1.62, 0, 14.5],
    meshRotY: Math.PI / 2,
  },
  {
    id: 'hide_locker_22',
    label: 'Locker 22 (North Hall)',
    type: 'locker',
    insidePos: [1.52, 0, -7.5],
    exitPos: [0.4, 0, -7.5],
    lookYaw: Math.PI / 2,
    meshPos: [1.62, 0, -7.5],
    meshRotY: -Math.PI / 2,
  },
  {
    id: 'hide_locker_lab',
    label: 'Lab Supply Closet',
    type: 'cabinet',
    insidePos: [-13.2, 0, 3.8],
    exitPos: [-11.8, 0, 3.8],
    lookYaw: -Math.PI / 2,
    meshPos: [-13.35, 0, 3.8],
    meshRotY: Math.PI / 2,
  },
  {
    id: 'hide_bathroom_stall',
    label: 'Bathroom Stall #2',
    type: 'stall',
    insidePos: [-12.8, 0, -11.0],
    exitPos: [-11.2, 0, -11.0],
    lookYaw: -Math.PI / 2,
    meshPos: [-12.9, 0, -11.0],
    meshRotY: Math.PI / 2,
  },
  {
    id: 'hide_storage_cabinet',
    label: 'Boiler Tool Cabinet',
    type: 'cabinet',
    insidePos: [14.8, 0, -19.5],
    exitPos: [13.2, 0, -19.5],
    lookYaw: Math.PI / 2,
    meshPos: [15.0, 0, -19.5],
    meshRotY: -Math.PI / 2,
  },
];

export const PICKUPS: PickupConfig[] = [
  {
    id: 'pickup_flashlight',
    item: {
      id: 'tool_flashlight',
      name: 'Security Flashlight',
      description: 'Heavy-duty LED beam. Press [F] to toggle. Watch battery levels.',
      category: 'tool',
      quantity: 1,
      icon: 'flashlight',
    },
    pos: [-4.5, 0.85, 19.8], // On security desk in South Exit Vestibule
  },
  {
    id: 'pickup_battery_1',
    item: {
      id: 'battery_pack',
      name: 'Alkaline Battery',
      description: 'Restores +45% flashlight battery charge.',
      category: 'consumable',
      quantity: 1,
      icon: 'battery',
    },
    pos: [-8.5, 0.82, 11.2], // Classroom 104 desk
  },
  {
    id: 'pickup_battery_2',
    item: {
      id: 'battery_pack',
      name: 'Alkaline Battery',
      description: 'Restores +45% flashlight battery charge.',
      category: 'consumable',
      quantity: 1,
      icon: 'battery',
    },
    pos: [12.5, 0.85, 13.5], // Cafeteria table
  },
  {
    id: 'pickup_battery_3',
    item: {
      id: 'battery_pack',
      name: 'Alkaline Battery',
      description: 'Restores +45% flashlight battery charge.',
      category: 'consumable',
      quantity: 1,
      icon: 'battery',
    },
    pos: [5.5, 0.85, -18.5], // Storage shelf
  },
  {
    id: 'pickup_medkit_1',
    item: {
      id: 'medkit',
      name: 'First Aid Kit',
      description: 'Restores +55 Health when injured.',
      category: 'consumable',
      quantity: 1,
      icon: 'medkit',
    },
    pos: [-5.5, 0.92, -7.6], // Bathroom sink counter
  },
  {
    id: 'pickup_medkit_2',
    item: {
      id: 'medkit',
      name: 'First Aid Kit',
      description: 'Restores +55 Health when injured.',
      category: 'consumable',
      quantity: 1,
      icon: 'medkit',
    },
    pos: [14.0, 0.85, 7.5], // Cafeteria kitchen counter
  },
  {
    id: 'pickup_key_lab',
    item: {
      id: 'key_lab',
      name: 'Science Lab Key',
      description: 'Brass key labeled "Room 106 — Chemistry & Bio".',
      category: 'key',
      quantity: 1,
      icon: 'key',
    },
    pos: [15.2, 0.85, 16.5], // Behind cafeteria counter
  },
  {
    id: 'pickup_key_stairwell',
    item: {
      id: 'key_stairwell',
      name: 'Stairwell Gate Key',
      description: 'Heavy iron key opening the North Stairwell security gate.',
      category: 'key',
      quantity: 1,
      icon: 'key',
    },
    pos: [-11.5, 0.85, -2.5], // Inside Science Lab 106
  },
  {
    id: 'pickup_keycard_principal',
    item: {
      id: 'keycard_principal',
      name: "Principal's Keycard",
      description: 'Magnetic clearance card for the Principal Office & Override.',
      category: 'key',
      quantity: 1,
      icon: 'keycard',
    },
    pos: [0.0, 4.85, -37.5], // 2nd Floor Archive Mezzanine desk
  },
  {
    id: 'pickup_key_storage',
    item: {
      id: 'key_storage',
      name: 'Boiler Storage Key',
      description: 'Tag reads "Basement Valve & Generator Access".',
      category: 'key',
      quantity: 1,
      icon: 'key',
    },
    pos: [13.8, 0.85, -6.5], // Inside Principal's Office desk
  },
  {
    id: 'pickup_tape_1',
    item: {
      id: 'tape_evidence',
      name: 'Incident Tape #1',
      description: 'Recorded 1998: Dr. K. Vance reports acoustic anomalies beneath the gym.',
      category: 'evidence',
      quantity: 1,
      icon: 'tape',
    },
    pos: [-11.0, 0.92, -14.2], // West Restrooms corner shelf
  },
  {
    id: 'pickup_tape_2',
    item: {
      id: 'tape_evidence',
      name: 'Incident Tape #2',
      description: 'Recorded 1998: "Subject-09 reacts to footsteps and bright beams."',
      category: 'evidence',
      quantity: 1,
      icon: 'tape',
    },
    pos: [16.5, 0.85, 5.2], // Cafeteria Kitchen Corner
  },
  {
    id: 'pickup_tape_3',
    item: {
      id: 'tape_evidence',
      name: 'Incident Tape #3',
      description: 'Recorded 2004: "Emergency Lockdown seals every exit automatically."',
      category: 'evidence',
      quantity: 1,
      icon: 'tape',
    },
    pos: [-6.5, 4.85, -36.5], // 2nd Floor Mezzanine Shelf
  },
  {
    id: 'pickup_tape_4',
    item: {
      id: 'tape_evidence',
      name: 'Incident Tape #4',
      description: 'Recorded Yesterday: "The Boiler Thermal Core can trap it permanently."',
      category: 'evidence',
      quantity: 1,
      icon: 'tape',
    },
    pos: [13.5, 0.85, -13.0], // Storage & Boiler shelf
  },
];

export const NOTES: NoteConfig[] = [
  {
    id: 'note_detention',
    pos: [-8.0, 0.82, 8.2],
    rotY: 0.2,
    doc: {
      title: 'Detention & Cleanup Notice',
      subtitle: 'Room 104 · 2:45 PM',
      body: [
        'Alex — please finish organizing the Senior Yearbook folders and check in with Maya before leaving.',
        'Also, Mr. Vance asked if you could drop by the Front Reception Office once the bell clears.',
        'Remember: Maintenance is testing the automatic lockdown shutters tonight.',
      ],
    },
  },
  {
    id: 'note_maya_camera',
    pos: [-1.4, 1.35, 14.5],
    rotY: Math.PI / 2,
    setsFlag: 'inspected_locker_14',
    doc: {
      title: 'Scratched Post-It inside Locker 14',
      subtitle: 'Main Hallway',
      body: [
        "Alex — don't go near the Boiler Room. Something's scraping behind the vents.",
        'I dropped my spare flashlight by the Courtyard Vestibule desk. Grab it if the lights go out.',
      ],
    },
  },
  {
    id: 'note_lab_report',
    pos: [-7.5, 0.88, 1.5],
    rotY: -0.3,
    doc: {
      title: 'Oakridge Basement Acoustic Log',
      subtitle: 'Science Lab 106',
      body: [
        'Seismic sensors picked up rhythmic breathing beneath the North Stairwell at 5:12 PM.',
        'Whatever lives in the old Wing-B crawlspace hates high-frequency static and hunts by sound.',
        'Stay crouched. Turn off your flashlight if it gets too close.',
      ],
    },
  },
  {
    id: 'note_archive_truth',
    pos: [4.5, 4.84, -36.5],
    rotY: 0.15,
    setsFlag: 'read_archive_truth',
    doc: {
      title: 'CLASSIFIED: Ward-7 Sub-School Incident (1998)',
      subtitle: '2nd Floor Archive Mezzanine',
      body: [
        'Oakridge High was built atop the decommissioned Ward-7 containment shaft.',
        'When emergency power drops below 20%, Protocol Red triggers an automated steel LOCKDOWN.',
        'Two protocols exist: Override the Courtyard Gate from the Principal Office to flee, OR collect all 4 Incident Tapes and purge the Thermal Core in Storage.',
      ],
    },
  },
];

export const NPCS: NpcConfig[] = [
  {
    id: 'npc_maya',
    name: 'Maya Lin',
    role: 'Yearbook Editor · Senior',
    pos: [-5.0, 0, 12.8],
    rotY: -2.2,
    shirtColor: 0x8b3a4a,
    hairColor: 0x1a181c,
    visibleFromChapter: 1,
    visibleUntilChapter: 2,
    dialogueId: 'maya_intro',
  },
  {
    id: 'npc_vance',
    name: 'Mr. Vance',
    role: 'History Teacher',
    pos: [5.5, 0, -2.5],
    rotY: -1.4,
    shirtColor: 0x3f4f5f,
    hairColor: 0x4b4642,
    visibleFromChapter: 1,
    visibleUntilChapter: 2,
    dialogueId: 'vance_office',
  },
  {
    id: 'npc_coach',
    name: 'Coach Miller',
    role: 'Campus Security',
    pos: [-11.0, 0, 19.8],
    rotY: 1.5,
    shirtColor: 0x2c4237,
    hairColor: 0x2b241d,
    visibleFromChapter: 1,
    visibleUntilChapter: 2,
    dialogueId: 'coach_courtyard',
  },
  {
    id: 'npc_maya_cafeteria',
    name: 'Maya Lin',
    role: 'Yearbook Editor · Senior',
    pos: [7.5, 0, 11.5],
    rotY: -1.6,
    shirtColor: 0x8b3a4a,
    hairColor: 0x1a181c,
    visibleFromChapter: 3,
    visibleUntilChapter: 3,
    dialogueId: 'maya_night',
  },
];

export const MONSTER_WAYPOINTS: WaypointNode[] = [
  { id: 'wp_hall_south', pos: [0, 0, 18], neighbors: ['wp_hall_mid_s', 'wp_vestibule', 'wp_cafeteria_door'], zone: 'Main Corridor' },
  { id: 'wp_hall_mid_s', pos: [0, 0, 11], neighbors: ['wp_hall_south', 'wp_hall_center', 'wp_class104', 'wp_cafeteria_door'], zone: 'Main Corridor' },
  { id: 'wp_hall_center', pos: [0, 0, 0], neighbors: ['wp_hall_mid_s', 'wp_hall_north', 'wp_lab106', 'wp_office'], zone: 'Main Corridor' },
  { id: 'wp_hall_north', pos: [0, 0, -12], neighbors: ['wp_hall_center', 'wp_hall_far_n', 'wp_bathroom', 'wp_storage_door'], zone: 'Main Corridor' },
  { id: 'wp_hall_far_n', pos: [0, 0, -21], neighbors: ['wp_hall_north', 'wp_storage_door'], zone: 'Main Corridor' },

  { id: 'wp_class104', pos: [-7, 0, 11], neighbors: ['wp_hall_mid_s'], zone: 'Classroom 104' },
  { id: 'wp_lab106', pos: [-7, 0, 0], neighbors: ['wp_hall_center'], zone: 'Science Lab 106' },
  { id: 'wp_bathroom', pos: [-7, 0, -12], neighbors: ['wp_hall_north'], zone: 'West Restrooms' },

  { id: 'wp_vestibule', pos: [-8, 0, 19.5], neighbors: ['wp_hall_south', 'wp_courtyard_e'], zone: 'South Exit Vestibule' },
  { id: 'wp_courtyard_e', pos: [-19, 0, 16], neighbors: ['wp_vestibule', 'wp_courtyard_mid'], zone: 'Outdoor School Grounds' },
  { id: 'wp_courtyard_mid', pos: [-23, 0, 0], neighbors: ['wp_courtyard_e', 'wp_courtyard_n'], zone: 'Outdoor School Grounds' },
  { id: 'wp_courtyard_n', pos: [-20, 0, -12], neighbors: ['wp_courtyard_mid'], zone: 'Outdoor School Grounds' },

  { id: 'wp_cafeteria_door', pos: [5, 0, 12], neighbors: ['wp_hall_mid_s', 'wp_hall_south', 'wp_cafeteria_deep'], zone: 'Cafeteria' },
  { id: 'wp_cafeteria_deep', pos: [13, 0, 12], neighbors: ['wp_cafeteria_door'], zone: 'Cafeteria' },

  { id: 'wp_office', pos: [5.5, 0, -3], neighbors: ['wp_hall_center', 'wp_principal'], zone: 'Front Reception Office' },
  { id: 'wp_principal', pos: [12.5, 0, -4], neighbors: ['wp_office'], zone: "Principal's Office" },

  { id: 'wp_storage_door', pos: [5, 0, -16], neighbors: ['wp_hall_north', 'wp_hall_far_n', 'wp_storage_deep'], zone: 'Storage & Boiler Room' },
  { id: 'wp_storage_deep', pos: [12, 0, -16], neighbors: ['wp_storage_door'], zone: 'Storage & Boiler Room' },
];
