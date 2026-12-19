import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MonsterAI } from './ai/MonsterAI';
import { createMonsterRig, MonsterRig } from './ai/MonsterModel';
import { AudioEngine } from './audio/AudioEngine';
import { CHAPTER_TIMES, DIALOGUES, OBJECTIVES } from './story/storyData';
import {
  ChapterId,
  DialogueNode,
  EndingType,
  GameSettings,
  HudSnapshot,
  InspectDocument,
  InventoryItem,
  SaveGameData,
  TimePhase,
} from './types';
import { buildSchoolWorld, DoorRuntime, HidingRuntime, PickupRuntime, SchoolWorld } from './world/schoolBuilder';
import { AABB, getZoneAt, NoteConfig, NpcConfig } from './world/schoolMap';
import { createMaterialLibrary, MaterialLibrary } from './world/textures';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onDialogue: (node: DialogueNode | null) => void;
  onInspectDoc: (doc: InspectDocument | null) => void;
  onInventoryUpdate: (items: InventoryItem[]) => void;
  onGameOver: (reason: string) => void;
  onEnding: (ending: EndingType, tapes: number, playTime: number) => void;
  onPauseRequest: () => void;
}

export class GameEngine {
  private container: HTMLElement;
  private settings: GameSettings;
  private audio: AudioEngine;
  private callbacks: EngineCallbacks;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private mats!: MaterialLibrary;
  private world!: SchoolWorld;
  private monsterRig!: MonsterRig;
  private monsterAI!: MonsterAI;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;

  private isSoftwareGl = false;
  private frameId = 0;
  private lastTick = performance.now();
  private elapsed = 0;
  private running = false;
  private paused = false;
  private disposed = false;

  // Player kinematics
  private playerPos = new THREE.Vector3(-8.5, 0, 12.5);
  private playerYaw = Math.PI;
  private playerPitch = 0;
  private velocityY = 0;
  private isGrounded = true;
  private eyeHeight = 1.62;
  private isCrouching = false;
  private isSprinting = false;
  private headBobPhase = 0;
  private footstepAccum = 0;

  // Survival & Game State
  private health = 100;
  private stamina = 100;
  private battery = 100;
  private flashlightUnlocked = false;
  private flashlightOn = false;
  private chapter: ChapterId = 1;
  private timePhase: TimePhase = 'day';
  private inventory: InventoryItem[] = [];
  private flags: Record<string, boolean> = {};
  private currentObjectiveId = 'obj_talk_maya';
  private collectedTapes = 0;
  private playTimeSeconds = 0;
  private monsterAggression = 1;

  // Hiding state
  private hidingSpot: HidingRuntime | null = null;
  private breathHold = 1.0;

  // Scare & Ambient horror timers
  private scareTimer = 14;
  private heartbeatTimer = 0;
  private damageCooldown = 0;
  private cameraShake = 0;
  private notificationText: string | null = null;
  private notificationTimer = 0;
  private hudThrottle = 0;

  // Input state
  private keys = new Set<string>();
  private pointerLocked = false;
  private draggingLook = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private isTouchDevice = false;
  private touchMoveVec = { x: 0, y: 0 };
  private touchSprint = false;
  private activeInteractTarget: SchoolWorld['interactables'][number] | null = null;
  private activeDialogue: DialogueNode | null = null;
  private activeInspectDoc: InspectDocument | null = null;
  private uiModalOpen = false;

  private tmpForward = new THREE.Vector3();
  private tmpRight = new THREE.Vector3();

  constructor(
    container: HTMLElement,
    settings: GameSettings,
    audio: AudioEngine,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.settings = settings;
    this.audio = audio;
    this.callbacks = callbacks;
    this.isTouchDevice =
      'ontouchstart' in window || navigator.maxTouchPoints > 0;

    this.initThree();
    this.bindEvents();
  }

  private detectSoftwareGl(): boolean {
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private initThree(): void {
    this.isSoftwareGl = this.detectSoftwareGl();
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && this.settings.graphicsQuality !== 'low',
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(w, h);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = this.settings.brightness;
    const maxDpr = this.settings.graphicsQuality === 'high' ? 2 : 1.35;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, maxDpr));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && this.settings.graphicsQuality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x8bb8d8);
    this.scene.fog = new THREE.FogExp2(0x9fc2db, 0.011);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(this.settings.fov, w / h, 0.1, 130);
    this.camera.rotation.order = 'YXZ';

    // Player Flashlight attached to camera
    this.flashlight = new THREE.SpotLight(0xfff7e6, 0, 26, Math.PI / 5.2, 0.48, 1.4);
    this.flashlightTarget = new THREE.Object3D();
    this.flashlightTarget.position.set(0, 0, -5);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.scene.add(this.camera);

    this.mats = createMaterialLibrary(this.renderer, this.isSoftwareGl);
    this.world = buildSchoolWorld(this.scene, this.mats, this.isSoftwareGl, this.settings.graphicsQuality);
    this.monsterRig = createMonsterRig(this.scene, this.isSoftwareGl);
    this.monsterAI = new MonsterAI(this.monsterRig, this.world, this.audio);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.renderer.domElement.addEventListener('webglcontextlost', this.onContextLost);
  }

  private onContextLost = (e: Event): void => {
    e.preventDefault();
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.onResize);
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
    document.addEventListener('mousemove', this.onMouseMove);
    this.renderer.domElement.addEventListener('mousedown', this.onCanvasMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
  }

  private onResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHud();
  };

  private onCanvasMouseDown = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.uiModalOpen || this.activeDialogue || this.activeInspectDoc) return;
    this.audio.unlock();
    if (!this.isTouchDevice && !this.pointerLocked) {
      try {
        this.renderer.domElement.requestPointerLock();
      } catch {
        // fallback drag
      }
    }
    this.draggingLook = true;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
  };

  private onMouseUp = (): void => {
    this.draggingLook = false;
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.running || this.paused || this.uiModalOpen || this.activeDialogue || this.activeInspectDoc) return;
    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.draggingLook) {
      dx = e.clientX - this.lastDragX;
      dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    } else {
      return;
    }
    this.applyLookDelta(dx, dy);
  };

  public applyLookDelta(dx: number, dy: number): void {
    const sens = 0.0022 * this.settings.sensitivity;
    const ySign = this.settings.invertY ? -1 : 1;
    this.playerYaw -= dx * sens;
    this.playerPitch = THREE.MathUtils.clamp(
      this.playerPitch - dy * sens * ySign,
      -Math.PI * 0.44,
      Math.PI * 0.44,
    );
    if (this.hidingSpot) {
      // Constrain head turn inside locker
      const base = this.hidingSpot.config.lookYaw;
      let diff = this.playerYaw - base;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerYaw = base + THREE.MathUtils.clamp(diff, -0.45, 0.45);
    }
  }

  public setTouchMove(x: number, y: number): void {
    this.touchMoveVec.x = x;
    this.touchMoveVec.y = y;
  }

  public setTouchSprint(active: boolean): void {
    this.touchSprint = active;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (!this.running) return;
    const kb = this.settings.keyBindings;

    if (e.code === 'Escape') {
      if (this.activeInspectDoc) {
        this.closeInspectDoc();
        return;
      }
      if (this.activeDialogue) {
        this.closeDialogue();
        return;
      }
      if (!this.paused) {
        this.callbacks.onPauseRequest();
      }
      return;
    }

    if (this.paused || this.uiModalOpen) return;

    if (e.code === kb.inventory) {
      e.preventDefault();
      // Inventory toggle handled by React via custom event or callback; trigger via window event
      window.dispatchEvent(new CustomEvent('lockdown-toggle-inventory'));
      return;
    }

    if (e.code === kb.music) {
      e.preventDefault();
      window.dispatchEvent(new CustomEvent('lockdown-toggle-music'));
      return;
    }

    if (this.activeDialogue || this.activeInspectDoc) {
      if (e.code === kb.interact || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        if (this.activeInspectDoc) this.closeInspectDoc();
        else if (this.activeDialogue && !this.activeDialogue.choices) this.closeDialogue();
      }
      return;
    }

    this.keys.add(e.code);

    if (e.code === kb.crouch || e.code === 'ControlLeft') {
      this.toggleCrouch();
    } else if (e.code === kb.flashlight) {
      this.toggleFlashlight();
    } else if (e.code === kb.interact) {
      this.triggerInteract();
    } else if (e.code === kb.jump && this.isGrounded && !this.hidingSpot) {
      this.velocityY = 4.6;
      this.isGrounded = false;
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  // ==================== PUBLIC CONTROLS ====================
  public stop(): void {
    this.stopLoop();
    this.paused = true;
    this.audio.updateProximity(99, false, 1);
  }

  public startNewGame(): void {
    this.stopLoop();
    this.playerPos.set(-8.5, 0, 12.5);
    this.playerYaw = Math.PI * 0.75;
    this.playerPitch = 0;
    this.velocityY = 0;
    this.isGrounded = true;
    this.isCrouching = false;
    this.hidingSpot = null;
    this.breathHold = 1;

    this.health = 100;
    this.stamina = 100;
    this.battery = 100;
    this.flashlightUnlocked = false;
    this.flashlightOn = false;
    this.chapter = 1;
    this.timePhase = 'day';
    this.inventory = [];
    this.flags = {};
    this.currentObjectiveId = 'obj_talk_maya';
    this.collectedTapes = 0;
    this.playTimeSeconds = 0;
    this.monsterAggression = 1;

    this.world.pickups.forEach((p) => {
      p.collected = false;
      p.mesh.visible = true;
    });
    this.world.doors.forEach((d) => {
      d.isOpen = false;
      d.isLocked = Boolean(d.config.initiallyLocked);
      d.currentAngle = 0;
      d.targetAngle = 0;
    });
    this.monsterAI.reset([12, 0, -16], false);

    this.callbacks.onInventoryUpdate([]);
    this.showNotification('Chapter 1: Oakridge High · 2:45 PM — Talk to Maya Lin');
    this.startLoop();
  }

  public loadFromSave(save: SaveGameData): void {
    this.stopLoop();
    this.playerPos.set(...save.playerPos);
    this.playerYaw = save.playerYaw;
    this.playerPitch = save.playerPitch;
    this.health = save.health;
    this.stamina = save.stamina;
    this.battery = save.battery;
    this.flashlightUnlocked = save.flashlightUnlocked;
    this.flashlightOn = save.flashlightOn;
    this.chapter = save.chapter;
    this.timePhase = save.timePhase;
    this.inventory = save.inventory.map((i) => ({ ...i }));
    this.flags = { ...save.flags };
    this.currentObjectiveId = save.currentObjectiveId;
    this.collectedTapes = save.collectedTapes;
    this.playTimeSeconds = save.playTimeSeconds;
    this.monsterAggression = save.monsterAggression;
    this.hidingSpot = null;

    // Sync world pickups & doors with saved inventory/flags
    this.world.pickups.forEach((p) => {
      const taken = Boolean(this.flags[`picked_${p.id}`]);
      p.collected = taken;
      p.mesh.visible = !taken;
    });
    this.world.doors.forEach((d) => {
      const unlockedFlag = Boolean(this.flags[`unlocked_${d.config.id}`]);
      d.isLocked = Boolean(d.config.initiallyLocked) && !unlockedFlag;
      d.isOpen = false;
    });

    const monsterActive = this.chapter >= 3 && Boolean(this.flags['monster_active']);
    this.monsterAI.reset([12, 0, -16], monsterActive);
    this.callbacks.onInventoryUpdate([...this.inventory]);
    this.showNotification(`Loaded Chapter ${this.chapter} save.`);
    this.startLoop();
  }

  public exportSaveData(): SaveGameData {
    const pos: [number, number, number] = this.hidingSpot
      ? this.hidingSpot.config.exitPos
      : [this.playerPos.x, this.playerPos.y, this.playerPos.z];
    return {
      version: 1,
      timestamp: Date.now(),
      chapter: this.chapter,
      timePhase: this.timePhase,
      playerPos: pos,
      playerYaw: this.playerYaw,
      playerPitch: this.playerPitch,
      health: this.health,
      stamina: this.stamina,
      battery: this.battery,
      flashlightUnlocked: this.flashlightUnlocked,
      flashlightOn: this.flashlightOn,
      inventory: this.inventory.map((i) => ({ ...i })),
      flags: { ...this.flags },
      currentObjectiveId: this.currentObjectiveId,
      collectedTapes: this.collectedTapes,
      playTimeSeconds: this.playTimeSeconds,
      monsterAggression: this.monsterAggression,
    };
  }

  public updateSettings(next: GameSettings): void {
    this.settings = next;
    this.renderer.toneMappingExposure = next.brightness;
    this.camera.fov = next.fov;
    this.camera.updateProjectionMatrix();
    this.audio.setVolumes(next.masterVolume, next.musicVolume, next.sfxVolume);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused && document.pointerLockElement) {
      document.exitPointerLock();
    }
    if (!paused) {
      this.lastTick = performance.now();
    }
  }

  public setUiModalOpen(open: boolean): void {
    this.uiModalOpen = open;
    if (open && document.pointerLockElement) {
      document.exitPointerLock();
    }
  }

  public toggleCrouch(): void {
    if (this.hidingSpot) return;
    this.isCrouching = !this.isCrouching;
    this.emitHud();
  }

  public toggleFlashlight(): void {
    if (!this.flashlightUnlocked) {
      this.showNotification('Find the Security Flashlight in the South Vestibule first.');
      return;
    }
    if (!this.flashlightOn && this.battery <= 0.5) {
      this.showNotification('Flashlight battery depleted! Find batteries or use a pack.');
      return;
    }
    this.flashlightOn = !this.flashlightOn;
    this.audio.playFlashlightClick();
    this.emitHud();
  }

  public useInventoryItem(itemId: string): boolean {
    const idx = this.inventory.findIndex((i) => i.id === itemId && i.quantity > 0);
    if (idx === -1) return false;
    const item = this.inventory[idx];

    if (item.id === 'battery_pack') {
      this.battery = Math.min(100, this.battery + 45);
      item.quantity -= 1;
      if (item.quantity <= 0) this.inventory.splice(idx, 1);
      this.audio.playPickup();
      this.showNotification('Replaced Flashlight Battery (+45%).');
      this.callbacks.onInventoryUpdate([...this.inventory]);
      this.emitHud();
      return true;
    }

    if (item.id === 'medkit') {
      if (this.health >= 99) {
        this.showNotification('Health is already full.');
        return false;
      }
      this.health = Math.min(100, this.health + 55);
      item.quantity -= 1;
      if (item.quantity <= 0) this.inventory.splice(idx, 1);
      this.audio.playPickup();
      this.showNotification('Applied First Aid Kit (+55 Health).');
      this.callbacks.onInventoryUpdate([...this.inventory]);
      this.emitHud();
      return true;
    }
    return false;
  }

  public chooseDialogueOption(nextNodeId?: string): void {
    if (!nextNodeId || !DIALOGUES[nextNodeId]) {
      this.closeDialogue();
      return;
    }
    this.activeDialogue = DIALOGUES[nextNodeId];
    this.callbacks.onDialogue(this.activeDialogue);
  }

  public closeDialogue(): void {
    const prevId = this.activeDialogue?.id;
    this.activeDialogue = null;
    this.callbacks.onDialogue(null);

    // Story progression hooks after conversations
    if (prevId === 'maya_intro' || prevId === 'maya_intro_2') {
      this.flags['talked_maya_1'] = true;
      if (this.currentObjectiveId === 'obj_talk_maya') {
        this.currentObjectiveId = 'obj_visit_vance';
        this.showNotification('Objective Updated: Visit Mr. Vance & Grab Flashlight');
      }
    }
    if (prevId === 'vance_office' || prevId === 'vance_office_2') {
      this.flags['talked_vance'] = true;
      this.checkChapter2Advance();
    }
    if (prevId === 'coach_courtyard') {
      this.flags['talked_coach'] = true;
      this.checkChapter2Advance();
    }
    if (prevId === 'maya_night') {
      this.flags['talked_maya_night'] = true;
      if (!this.flags['monster_active']) {
        this.flags['monster_active'] = true;
        this.monsterAI.forceSpawnNear(new THREE.Vector3(0, 0, -18), 'patrol');
        this.showNotification('WARNING: Something is prowling the hallways. Stay crouched & use lockers!');
      }
    }
    this.emitHud();
  }

  public closeInspectDoc(): void {
    this.activeInspectDoc = null;
    this.callbacks.onInspectDoc(null);
  }

  private checkChapter2Advance(): void {
    if (this.chapter === 1 && this.flashlightUnlocked && this.flags['talked_vance']) {
      this.chapter = 2;
      this.timePhase = 'evening';
      this.currentObjectiveId = 'obj_cafeteria_key';
      this.audio.playDistantBang(-0.5);
      this.showNotification('Chapter 2: Evening Dusk (5:35 PM) — Check the Cafeteria for the Lab Key.');
    }
  }

  public triggerInteract(): void {
    if (this.hidingSpot) {
      // Exit hiding spot
      this.playerPos.set(...this.hidingSpot.config.exitPos);
      this.hidingSpot.doorPivot.rotation.y = 0;
      this.hidingSpot = null;
      this.audio.playDoorCreak(true);
      this.emitHud();
      return;
    }

    const target = this.activeInteractTarget;
    if (!target) return;

    if (target.kind === 'door') {
      const door = target.ref as DoorRuntime;
      this.handleDoorInteract(door);
    } else if (target.kind === 'hide') {
      const spot = target.ref as HidingRuntime;
      this.hidingSpot = spot;
      this.isCrouching = false;
      this.playerPos.set(...spot.config.insidePos);
      this.playerYaw = spot.config.lookYaw;
      this.playerPitch = 0;
      this.breathHold = 1.0;
      spot.doorPivot.rotation.y = -0.15;
      this.audio.playDoorCreak(false);
      this.showNotification(`Hiding in ${spot.config.label}. Turn off Flashlight [F] to stay unseen.`);
      this.emitHud();
    } else if (target.kind === 'pickup') {
      const pickup = target.ref as PickupRuntime;
      this.handlePickup(pickup);
    } else if (target.kind === 'note') {
      const note = target.ref as NoteConfig;
      if (note.setsFlag) this.flags[note.setsFlag] = true;
      this.activeInspectDoc = note.doc;
      if (document.pointerLockElement) document.exitPointerLock();
      this.callbacks.onInspectDoc(note.doc);
      this.audio.playPickup();
    } else if (target.kind === 'npc') {
      const npc = target.ref as NpcConfig;
      this.activeDialogue = DIALOGUES[npc.dialogueId];
      if (document.pointerLockElement) document.exitPointerLock();
      this.callbacks.onDialogue(this.activeDialogue);
    } else if (target.kind === 'terminal_override') {
      if (this.chapter < 4) {
        this.showNotification('Lockdown Override is inactive during normal school hours.');
        return;
      }
      if (!this.flags['override_activated']) {
        this.flags['override_activated'] = true;
        this.chapter = 5;
        this.monsterAggression = 4;
        this.currentObjectiveId = 'obj_escape_courtyard';
        this.audio.playLockdownAlarm();
        this.monsterAI.notifyNoise(this.playerPos, 35);
        this.showNotification('OVERRIDE ENGAGED! Sprint to the Outdoor Courtyard Evacuation Gate!');
      } else {
        this.showNotification('Override already active — escape via the Courtyard Gate!');
      }
    } else if (target.kind === 'evac_gate') {
      if (this.chapter < 4) {
        this.showNotification('Courtyard Gate is locked for after-hours security.');
      } else if (!this.flags['override_activated']) {
        this.showNotification("Sealed by Lockdown! Activate the Override Console in the Principal's Office.");
      } else {
        this.stopLoop();
        this.callbacks.onEnding('escape', this.collectedTapes, this.playTimeSeconds);
      }
    } else if (target.kind === 'terminal_containment') {
      if (this.chapter < 4) {
        this.showNotification('Thermal Containment Core is on standby.');
        return;
      }
      if (this.collectedTapes < 4) {
        this.showNotification(`Requires all 4 Incident Tapes to authorize Thermal Purge (${this.collectedTapes}/4 found).`);
      } else {
        this.stopLoop();
        this.callbacks.onEnding('containment', this.collectedTapes, this.playTimeSeconds);
      }
    }
  }

  private handleDoorInteract(door: DoorRuntime): void {
    if (door.isLocked) {
      const req = door.config.requiredKeyId;
      if (req && this.inventory.some((i) => i.id === req)) {
        door.isLocked = false;
        this.flags[`unlocked_${door.config.id}`] = true;
        door.isOpen = true;
        this.audio.playDoorCreak(true);
        this.showNotification(`Unlocked ${door.config.label}.`);

        // Chapter 3 transition when unlocking Science Lab 106
        if (door.config.id === 'door_lab106' && this.chapter < 3) {
          this.chapter = 3;
          this.timePhase = 'night';
          this.currentObjectiveId = 'obj_stairwell_archive';
          this.monsterAggression = 2;
          this.audio.playDistantScream(0.6);
          this.showNotification('Chapter 3: Nightfall (7:20 PM) — Power is failing! Search Lab 106.');
        }
      } else {
        this.audio.playDoorSlam(2, 0);
        this.showNotification(door.config.lockedMessage ?? 'Door is locked.');
        return;
      }
    } else {
      door.isOpen = !door.isOpen;
      this.audio.playDoorCreak(door.isOpen);
    }
    this.monsterAI.notifyNoise(this.playerPos, 13);
  }

  private handlePickup(pickup: PickupRuntime): void {
    if (pickup.collected) return;
    pickup.collected = true;
    pickup.mesh.visible = false;
    this.flags[`picked_${pickup.id}`] = true;
    this.audio.playPickup();

    const item = pickup.config.item;
    if (item.id === 'tool_flashlight') {
      this.flashlightUnlocked = true;
      this.flashlightOn = true;
      this.showNotification('Picked up Security Flashlight! Press [F] to toggle.');
      this.checkChapter2Advance();
    } else if (item.id === 'tape_evidence') {
      this.collectedTapes += 1;
      this.inventory.push({ ...item, name: `${item.name}` });
      this.showNotification(`Collected ${item.name} (${this.collectedTapes}/4 Tapes).`);
    } else {
      const existing = this.inventory.find((i) => i.id === item.id);
      if (existing) {
        existing.quantity += item.quantity;
      } else {
        this.inventory.push({ ...item });
      }
      this.showNotification(`Picked up ${item.name}.`);
    }

    // Story milestones on key pickups
    if (item.id === 'key_lab' && this.chapter === 2) {
      this.currentObjectiveId = 'obj_unlock_lab';
      this.showNotification('Got Science Lab Key! Unlock Room 106 across the Main Corridor.');
    }
    if (item.id === 'key_stairwell' && !this.flags['monster_active']) {
      this.flags['monster_active'] = true;
      this.monsterAggression = 2;
      this.monsterAI.forceSpawnNear(new THREE.Vector3(0, 0, -19), 'patrol');
      this.audio.playJumpscare(0.75);
      this.cameraShake = 0.45;
      this.showNotification('A creature just emerged in the corridor! Stay crouched or hide in lockers!');
    }
    if (item.id === 'keycard_principal' && this.chapter < 4) {
      this.chapter = 4;
      this.timePhase = 'lockdown';
      this.monsterAggression = 3;
      this.flags['monster_active'] = true;
      this.currentObjectiveId = 'obj_principal_override';
      this.audio.playLockdownAlarm();
      this.cameraShake = 0.7;
      this.monsterAI.forceSpawnNear(new THREE.Vector3(0, 0, -6), 'patrol');
      this.showNotification("PROTOCOL RED: SCHOOL LOCKDOWN INITIATED! Reach the Principal's Office!");
    }

    this.callbacks.onInventoryUpdate([...this.inventory]);
    this.emitHud();
  }

  private showNotification(msg: string): void {
    this.notificationText = msg;
    this.notificationTimer = 5.2;
    this.emitHud();
  }

  // ==================== MAIN GAME LOOP ====================
  private startLoop(): void {
    this.running = true;
    this.paused = false;
    this.lastTick = performance.now();
    this.scheduleNextTick();
  }

  private stopLoop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
  }

  private scheduleNextTick(): void {
    if (!this.running || this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed || !this.running) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (!this.running || this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTick) / 1000));
    this.lastTick = now;

    if (!this.paused) {
      this.updateGame(dt);
    }
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextTick();
  }

  private updateGame(dt: number): void {
    this.elapsed += dt;
    this.playTimeSeconds += dt;
    this.damageCooldown = Math.max(0, this.damageCooldown - dt);
    this.cameraShake = Math.max(0, this.cameraShake - dt * 1.6);

    if (this.notificationTimer > 0) {
      this.notificationTimer -= dt;
      if (this.notificationTimer <= 0) this.notificationText = null;
    }

    // 1. Player Movement & Physics
    let playerNoise = 0;
    const kb = this.settings.keyBindings;
    const modalFreeze = Boolean(this.activeDialogue || this.activeInspectDoc || this.uiModalOpen);

    if (!this.hidingSpot && !modalFreeze) {
      let forwardInput = (this.keys.has(kb.forward) || this.keys.has('ArrowUp') ? 1 : 0) -
        (this.keys.has(kb.backward) || this.keys.has('ArrowDown') ? 1 : 0);
      let strafeInput = (this.keys.has(kb.right) || this.keys.has('ArrowRight') ? 1 : 0) -
        (this.keys.has(kb.left) || this.keys.has('ArrowLeft') ? 1 : 0);

      // Combine mobile joystick
      if (Math.abs(this.touchMoveVec.x) > 0.08 || Math.abs(this.touchMoveVec.y) > 0.08) {
        strafeInput += this.touchMoveVec.x;
        forwardInput += this.touchMoveVec.y;
      }

      const moving = Math.hypot(forwardInput, strafeInput) > 0.1;
      const wantsSprint = this.keys.has(kb.sprint) || this.keys.has('ShiftRight') || this.touchSprint;
      this.isSprinting = moving && wantsSprint && !this.isCrouching && this.stamina > 3;

      if (this.isSprinting) {
        this.stamina = Math.max(0, this.stamina - dt * 21);
      } else {
        this.stamina = Math.min(100, this.stamina + dt * 14);
      }

      const speed = this.isCrouching ? 2.15 : this.isSprinting ? 5.65 : 3.45;
      this.tmpForward.set(-Math.sin(this.playerYaw), 0, -Math.cos(this.playerYaw)).normalize();
      this.tmpRight.set(Math.cos(this.playerYaw), 0, -Math.sin(this.playerYaw)).normalize();

      const moveVec = new THREE.Vector3()
        .addScaledVector(this.tmpForward, forwardInput)
        .addScaledVector(this.tmpRight, strafeInput);
      if (moveVec.lengthSq() > 1) moveVec.normalize();

      const stepX = moveVec.x * speed * dt;
      const stepZ = moveVec.z * speed * dt;

      this.moveWithCollision(stepX, stepZ);

      // Vertical floor height (North Stairwell smooth climb y: 0 -> 4.0 for z: -24..-32)
      const floorY = this.getFloorHeightAt(this.playerPos.x, this.playerPos.z);
      if (!this.isGrounded || this.playerPos.y > floorY + 0.05) {
        this.velocityY -= 14.5 * dt;
        this.playerPos.y += this.velocityY * dt;
        if (this.playerPos.y <= floorY) {
          this.playerPos.y = floorY;
          this.velocityY = 0;
          this.isGrounded = true;
        }
      } else {
        this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, floorY, 16, dt);
      }

      if (moving && this.isGrounded) {
        this.headBobPhase += dt * (this.isSprinting ? 13 : this.isCrouching ? 6 : 8.5);
        this.footstepAccum += dt * (this.isSprinting ? 2.8 : this.isCrouching ? 1.2 : 1.9);
        if (this.footstepAccum >= 1) {
          this.footstepAccum = 0;
          const zone = getZoneAt(this.playerPos);
          const surf = !zone.indoors ? 'outdoor' : zone.name.includes('Stair') ? 'stairs' : 'tile';
          this.audio.playFootstep(surf, this.isSprinting, this.isCrouching);
        }
        playerNoise = this.isSprinting ? 0.95 : this.isCrouching ? 0.12 : 0.45;
      }
    } else if (this.hidingSpot) {
      // Holding breath while hiding
      this.breathHold = Math.max(0.2, this.breathHold - dt * 0.08);
    }

    // 2. Camera Positioning & Cinematic Effects
    const targetEye = this.hidingSpot ? 1.38 : this.isCrouching ? 0.98 : 1.62;
    this.eyeHeight = THREE.MathUtils.damp(this.eyeHeight, targetEye, 10, dt);
    const bobOffset = !this.hidingSpot && this.isGrounded && playerNoise > 0.1
      ? Math.sin(this.headBobPhase) * (this.isSprinting ? 0.055 : 0.028)
      : 0;

    const shakeX = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.12 : 0;
    const shakeY = this.cameraShake > 0 ? (Math.random() - 0.5) * this.cameraShake * 0.12 : 0;

    this.camera.position.set(
      this.playerPos.x + shakeX,
      this.playerPos.y + this.eyeHeight + bobOffset + shakeY,
      this.playerPos.z,
    );
    this.camera.rotation.y = this.playerYaw;
    this.camera.rotation.x = this.playerPitch;

    // Subtle sprint & chase FOV widening
    const targetFov = this.settings.fov + (this.isSprinting ? 5 : 0) + (this.monsterAI.state === 'chase' ? 4 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
      this.camera.updateProjectionMatrix();
    }

    // 3. Flashlight Battery & Proximity Flicker
    if (this.flashlightOn && this.flashlightUnlocked) {
      this.battery = Math.max(0, this.battery - dt * 0.65);
      if (this.battery <= 0) {
        this.flashlightOn = false;
        this.showNotification('Flashlight battery died!');
      }
    }
    const distFlicker =
      this.audio.getDistortionLevel() > 0.55 && Math.sin(this.elapsed * 37) > 0.7 ? 0.25 : 1.0;
    this.flashlight.intensity = this.flashlightOn ? (this.battery < 15 ? 2.2 : 4.2) * distFlicker : 0;

    // 4. Monster AI Update
    this.camera.getWorldDirection(this.tmpForward);
    const monsterActive = Boolean(this.flags['monster_active']) || this.chapter >= 4;
    const mResult = this.monsterAI.update({
      playerPos: this.playerPos,
      playerCrouching: this.isCrouching,
      playerSprinting: this.isSprinting,
      playerFlashlightOn: this.flashlightOn,
      playerHiding: Boolean(this.hidingSpot),
      playerNoiseLevel: playerNoise,
      lastNoisePos: playerNoise > 0.35 ? this.playerPos.clone() : null,
      aggression: this.monsterAggression,
      active: monsterActive,
      dt,
      time: this.elapsed,
      cameraForward: this.tmpForward,
    });

    if (mResult.spottedTrigger) {
      this.cameraShake = 0.4;
      this.audio.playJumpscare(0.65);
    }
    if (mResult.lockerRattleEvent) {
      this.cameraShake = 0.35;
      this.showNotification('Hold still! Something is rattling your hiding spot...');
    }
    if (mResult.hitPlayerDamage > 0 && this.damageCooldown <= 0) {
      this.damageCooldown = 1.45;
      this.health = Math.max(0, this.health - mResult.hitPlayerDamage);
      this.cameraShake = 0.85;
      this.audio.playJumpscare(1.0);
      if (this.health <= 0) {
        this.stopLoop();
        if (document.pointerLockElement) document.exitPointerLock();
        this.callbacks.onGameOver('Caught by Subject-09 inside Oakridge High.');
        return;
      }
    }

    // Slow calm health recovery when monster is far
    if (mResult.distance > 20 && this.health > 0 && this.health < 100) {
      this.health = Math.min(100, this.health + dt * 1.2);
    }

    // 5. Dynamic Proximity Soundtrack Distortion + Ambient Horror Cues
    const zone = getZoneAt(this.playerPos);
    this.audio.updateProximity(monsterActive ? mResult.distance : 99, zone.indoors, dt);

    if (monsterActive && mResult.distance < 13) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        this.heartbeatTimer = Math.max(0.42, mResult.distance / 14);
        this.audio.playHeartbeat(1 - mResult.distance / 14);
      }
    }

    // Scripted atmospheric scares (fake scare in Ch 2, random distant whispers/bangs in Ch 2-5)
    if (this.chapter === 2 && !this.flags['fake_scare_locker'] && Math.abs(this.playerPos.z - 14.5) < 3.5 && Math.abs(this.playerPos.x) < 2) {
      this.flags['fake_scare_locker'] = true;
      this.audio.playDoorSlam(3, -0.8);
      this.cameraShake = 0.25;
      this.showNotification('A locker slams shut behind you—yet the hallway is empty.');
    }

    if (this.chapter >= 2) {
      this.scareTimer -= dt;
      if (this.scareTimer <= 0) {
        this.scareTimer = 15 + Math.random() * 14;
        const pan = Math.random() * 2 - 1;
        const roll = Math.random();
        if (roll < 0.35) this.audio.playDistantBang(pan);
        else if (roll < 0.65) this.audio.playWhisper(pan);
        else if (this.chapter >= 3) this.audio.playDistantScream(pan);
      }
    }

    // 6. Update World Doors, Atmosphere, NPCs, & Pickup bobbing
    this.world.updateDoors(dt);
    this.world.updateNpcs(this.chapter, this.elapsed);
    this.world.updateAtmosphere(this.timePhase, this.chapter, this.elapsed, dt, this.audio.getDistortionLevel());
    this.world.pickups.forEach((p, idx) => {
      if (!p.collected) {
        p.mesh.rotation.y = this.elapsed * 1.4 + idx;
      }
    });

    // 7. Find Closest Contextual Interactable in front of player
    this.updateInteractTarget();

    // 8. Throttled HUD Update (~18Hz)
    this.hudThrottle -= dt;
    if (this.hudThrottle <= 0) {
      this.hudThrottle = 0.055;
      this.emitHud(mResult.distance);
    }
  }

  private getFloorHeightAt(x: number, z: number): number {
    // 2nd Floor Mezzanine
    if (z <= -32 && x >= -10 && x <= 10 && this.playerPos.y >= 3.0) {
      return 4.0;
    }
    // North Stairwell ramp (z: -24 to -32, x: -2.1 to 2.1)
    if (x >= -2.1 && x <= 2.1 && z <= -24 && z >= -32) {
      const t = THREE.MathUtils.clamp((-24 - z) / 8, 0, 1);
      return t * 4.0;
    }
    return 0;
  }

  private moveWithCollision(dx: number, dz: number): void {
    const radius = 0.34;
    const minY = this.playerPos.y + 0.25;
    const maxY = this.playerPos.y + 1.65;

    const collides = (nx: number, nz: number): boolean => {
      // World outer bounds
      if (nx < -33.6 || nx > 17.6 || nz < -39.6 || nz > 23.6) return true;
      for (const c of this.world.colliders as AABB[]) {
        if (maxY <= c.minY || minY >= c.maxY) continue;
        if (
          nx + radius > c.minX &&
          nx - radius < c.maxX &&
          nz + radius > c.minZ &&
          nz - radius < c.maxZ
        ) {
          return true;
        }
      }
      return false;
    };

    if (!collides(this.playerPos.x + dx, this.playerPos.z)) {
      this.playerPos.x += dx;
    }
    if (!collides(this.playerPos.x, this.playerPos.z + dz)) {
      this.playerPos.z += dz;
    }
  }

  private updateInteractTarget(): void {
    if (this.hidingSpot) {
      this.activeInteractTarget = null;
      return;
    }
    this.camera.getWorldDirection(this.tmpForward);
    let best: SchoolWorld['interactables'][number] | null = null;
    let bestScore = Infinity;

    for (const target of this.world.interactables) {
      if (target.kind === 'pickup' && (target.ref as PickupRuntime).collected) continue;
      if (target.kind === 'npc') {
        const npc = target.ref as NpcConfig;
        if (this.chapter < npc.visibleFromChapter || this.chapter > npc.visibleUntilChapter) continue;
      }

      const dx = target.pos.x - this.camera.position.x;
      const dy = target.pos.y - this.camera.position.y;
      const dz = target.pos.z - this.camera.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > target.radius) continue;

      const dot = (dx * this.tmpForward.x + dy * this.tmpForward.y + dz * this.tmpForward.z) / Math.max(0.01, dist);
      if (dot < 0.45) continue;

      const score = dist * (1.5 - dot);
      if (score < bestScore) {
        bestScore = score;
        best = target;
      }
    }
    this.activeInteractTarget = best;
  }

  private emitHud(monsterDistance = 99): void {
    const zone = getZoneAt(this.playerPos);
    const obj = OBJECTIVES[this.currentObjectiveId] ?? OBJECTIVES.obj_talk_maya;
    const chTime = CHAPTER_TIMES[this.chapter];
    const activeTrack = this.audio.getActiveSlot();

    let promptText: string | null = null;
    let promptActionLabel: string | null = null;

    if (this.hidingSpot) {
      promptText = `Hiding inside ${this.hidingSpot.config.label}`;
      promptActionLabel = 'Exit Hiding Spot';
    } else if (this.activeInteractTarget) {
      const t = this.activeInteractTarget;
      if (t.kind === 'door') {
        const d = t.ref as DoorRuntime;
        promptText = d.isLocked ? d.config.lockedMessage ?? 'Locked' : `${d.isOpen ? 'Close' : 'Open'} ${d.config.label}`;
        promptActionLabel = d.isLocked ? 'Unlock' : d.isOpen ? 'Close' : 'Open';
      } else if (t.kind === 'hide') {
        const h = t.ref as HidingRuntime;
        promptText = `Hide inside ${h.config.label}`;
        promptActionLabel = 'Hide';
      } else if (t.kind === 'pickup') {
        const p = t.ref as PickupRuntime;
        promptText = `Take ${p.config.item.name}`;
        promptActionLabel = 'Take';
      } else if (t.kind === 'note') {
        const n = t.ref as NoteConfig;
        promptText = `Read "${n.doc.title}"`;
        promptActionLabel = 'Read';
      } else if (t.kind === 'npc') {
        const npc = t.ref as NpcConfig;
        promptText = `Talk to ${npc.name}`;
        promptActionLabel = 'Talk';
      } else if (t.kind === 'terminal_override') {
        promptText = 'Lockdown Override Console';
        promptActionLabel = 'Activate Override';
      } else if (t.kind === 'terminal_containment') {
        promptText = `Boiler Thermal Core (${this.collectedTapes}/4 Tapes)`;
        promptActionLabel = 'Purge Core';
      } else if (t.kind === 'evac_gate') {
        promptText = 'North Evacuation Gate';
        promptActionLabel = 'Escape School';
      }
    }

    this.callbacks.onHudUpdate({
      health: Math.round(this.health),
      stamina: Math.round(this.stamina),
      battery: Math.round(this.battery),
      flashlightUnlocked: this.flashlightUnlocked,
      flashlightOn: this.flashlightOn,
      isCrouching: this.isCrouching,
      isHiding: Boolean(this.hidingSpot),
      hidingLabel: this.hidingSpot?.config.label ?? '',
      chapter: this.chapter,
      timePhase: this.timePhase,
      clockText: chTime.clock,
      zoneName: zone.name,
      objectiveTitle: obj.title,
      objectiveDetail: obj.detail,
      promptText,
      promptActionLabel,
      monsterDistance,
      monsterState: this.monsterAI.state,
      distortionLevel: this.audio.getDistortionLevel(),
      activeTrackTitle: activeTrack.title,
      activeTrackArtist: activeTrack.artist,
      musicPlaying: this.audio.isMusicPlaying(),
      musicMuted: this.audio.isMusicMuted(),
      collectedTapes: this.collectedTapes,
      notificationText: this.notificationText,
      pointerLocked: this.pointerLocked,
      isTouchDevice: this.isTouchDevice,
      breathHold: this.breathHold,
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    window.removeEventListener('resize', this.onResize);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);
    document.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mouseup', this.onMouseUp);
    this.renderer.domElement.removeEventListener('mousedown', this.onCanvasMouseDown);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.onContextLost);

    this.world.dispose();
    this.monsterRig.dispose();
    this.mats.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
