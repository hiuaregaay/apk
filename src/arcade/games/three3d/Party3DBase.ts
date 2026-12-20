import * as THREE from 'three';
import { ArcadeAudio } from '../../audio/ArcadeAudio';
import {
  addStudioLightRig,
  BurstPool3D,
  createArcadeThree,
  createBurstPool,
  createRadialShadowTexture,
  ArcadeThreeHandle,
} from '../../three/arcadeThree';
import {
  animateHeroRig3D,
  buildHeroRig3D,
  createArenaFloorTex3D,
  HeroRig3D,
} from '../../three/arcade3dParts';
import { GameContext } from '../../engine/gameInterface';
import {
  ArcadeHudSnapshot,
  GameId,
  PlayerInputState,
  RoundResult,
} from '../../types';

export const PARTY_3D_IDS: ReadonlySet<GameId> = new Set<GameId>([
  'chaos_arena',
  'bomb_panic',
  'color_rush',
  'gravity_chaos',
  'lava_laps',
  'tiny_tank_tactics',
  'slimeball_scramble',
  'hex_drop',
  'meteor_dodge',
  'crystal_heist',
  'laser_tag',
  'crown_capture',
  'coin_rush',
  'hot_potato',
  'bumper_cars',
  'ice_slide',
  'sumo_splash',
  'cannon_royale',
  'snowball_fight',
  'laser_floor',
  'pinball_brawl',
  'treasure_trouble',
  'pizza_panic',
  'bug_bash',
  'magnet_mayhem',
  'ghost_grab',
  'wacky_workshop',
  'bouncy_castle',
  'tornado_escape',
  'asteroid_field',
  'gold_train',
  'donut_dash',
  'sushi_catch',
  'bubble_pop_party',
  'flag_frenzy',
  'star_chaser',
  'carpet_race',
  'sheep_herd',
  'paint_bomb',
  'rhythm_floor',
]);

export function isPartyGame3D(gameId: GameId): boolean {
  return PARTY_3D_IDS.has(gameId);
}

export interface PartyPlayer3D {
  index: number;
  x: number;
  y: number; // vertical jump altitude
  z: number;
  vx: number;
  vy: number;
  vz: number;
  fx: number;
  fz: number;
  yaw: number;
  hp: number;
  score: number;
  alive: boolean;
  eliminatedAt: number | null;
  dashCd: number;
  dashTimer: number;
  hitFlash: number;
  stunTimer: number;
  speedTimer: number;
  shielded: boolean;
  crown: boolean;
  ammo: number;
  lap: number;
  cpMask: number;
  rig: HeroRig3D;
}

export interface Party3DInstance {
  update: (dt: number, inputs: PlayerInputState[]) => void;
  getHudSnapshot: () => ArcadeHudSnapshot;
  isRoundOver: () => RoundResult | null;
  dispose: () => void;
}

// Corner spawns matching GameStage pods:
// P1 (BL): (-x, +z), P2 (BR): (+x, +z), P3 (TR): (+x, -z), P4 (TL): (-x, -z)
export const SPAWNS_3D: [number, number, number, number][] = [
  [-4.2, 3.0, 1, -0.4],
  [4.2, 3.0, -1, -0.4],
  [4.2, -3.0, -1, 0.4],
  [-4.2, -3.0, 1, 0.4],
];

export abstract class BaseParty3DGame implements Party3DInstance {
  protected handle: ArcadeThreeHandle;
  protected scene: THREE.Scene;
  protected camera: THREE.PerspectiveCamera;
  protected bursts: BurstPool3D;
  protected shadowTex: THREE.CanvasTexture;
  protected players: PartyPlayer3D[] = [];
  protected time = 0;
  protected timeRemaining = 45;
  protected banner: string | null = null;
  protected bannerTimer = 2.6;
  protected result: RoundResult | null = null;
  protected shake = 0;
  protected baseCamPos = new THREE.Vector3(0, 14.5, 9.6);
  protected baseLookAt = new THREE.Vector3(0, 0, 0);
  private ro: ResizeObserver;

  constructor(
    protected ctx: GameContext,
    mount: HTMLElement,
    theme: { bg: number; fog: number; keyColor?: number; rimColor?: number },
    duration = 45,
  ) {
    this.timeRemaining = duration;
    const maxDpr = ctx.arcadeSettings.graphicsQuality === 'low' ? 1 : 1.25;
    this.handle = createArcadeThree(mount, theme.bg, theme.fog, {
      maxDpr,
      shadows: false,
      fogNear: 20,
      fogFar: 46,
    });
    this.scene = this.handle.scene;

    const w = Math.max(200, mount.clientWidth);
    const h = Math.max(200, mount.clientHeight);
    this.camera = new THREE.PerspectiveCamera(44, w / h, 0.5, 80);
    this.updateCameraFraming(w, h);

    addStudioLightRig(this.scene, {
      keyPos: [8, 16, 8],
      keyColor: theme.keyColor ?? 0xfff4e0,
      shadowBounds: 10.5,
      shadowMapSize: 512,
      rimColor: theme.rimColor ?? 0x60a5fa,
    });

    this.shadowTex = createRadialShadowTexture(0.5);
    this.bursts = createBurstPool(this.scene, 48, 0.14);

    this.players = ctx.profiles.map((prof, i) => {
      const sp = SPAWNS_3D[i % SPAWNS_3D.length];
      const colorNum = parseInt(prof.color.hex.replace('#', ''), 16);
      const darkNum = parseInt(prof.color.darkHex.replace('#', ''), 16);
      const rig = buildHeroRig3D(colorNum, darkNum, prof.characterId, this.shadowTex, 0.95);
      rig.root.position.set(sp[0], 0, sp[1]);
      this.scene.add(rig.root);
      return {
        index: prof.index,
        x: sp[0],
        y: 0,
        z: sp[1],
        vx: 0,
        vy: 0,
        vz: 0,
        fx: sp[2],
        fz: sp[3],
        yaw: Math.atan2(-sp[3], sp[2]),
        hp: 100,
        score: 0,
        alive: true,
        eliminatedAt: null,
        dashCd: 0,
        dashTimer: 0,
        hitFlash: 0,
        stunTimer: 0,
        speedTimer: 0,
        shielded: false,
        crown: false,
        ammo: 1,
        lap: 0,
        cpMask: 0,
        rig,
      };
    });

    this.ro = new ResizeObserver(() => {
      const mw = Math.max(180, mount.clientWidth);
      const mh = Math.max(180, mount.clientHeight);
      this.handle.resize(mw, mh, this.camera);
      this.updateCameraFraming(mw, mh);
    });
    this.ro.observe(mount);
  }

  protected updateCameraFraming(w: number, h: number): void {
    const aspect = w / Math.max(1, h);
    // Widen distance on portrait screens so the full arena width fits cleanly!
    const distScale = aspect < 1 ? Math.min(1.55, 1.05 / Math.max(0.55, aspect)) : 1.0;
    this.baseCamPos.set(0, 14.5 * distScale, 9.6 * distScale);
    this.camera.position.copy(this.baseCamPos);
    this.camera.lookAt(this.baseLookAt);
  }

  protected addArenaDeck(
    halfW: number,
    halfD: number,
    primaryHex: string,
    secondaryHex: string,
    trimHex = 0x1e293b,
    tiles = 8,
  ): THREE.Mesh {
    const tex = createArenaFloorTex3D(primaryHex, secondaryHex, 'rgba(255,255,255,0.12)', tiles);
    tex.repeat.set(1, 1);
    const slab = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2, 0.7, halfD * 2),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.65, metalness: 0.08 }),
    );
    slab.position.y = -0.35;
    slab.receiveShadow = true;
    this.scene.add(slab);

    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(halfW * 2 + 0.4, 0.4, halfD * 2 + 0.4),
      new THREE.MeshStandardMaterial({ color: trimHex, roughness: 0.55, metalness: 0.2 }),
    );
    rim.position.y = -0.52;
    this.scene.add(rim);
    return slab;
  }

  protected addFenceWalls(halfW: number, halfD: number, colorHex = 0x334155): void {
    const mat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.45, metalness: 0.3 });
    const specs: [number, number, number, number, number][] = [
      [0, -halfD - 0.15, halfW * 2 + 0.4, 0.5, 0.3],
      [0, halfD + 0.15, halfW * 2 + 0.4, 0.5, 0.3],
      [-halfW - 0.15, 0, 0.3, 0.5, halfD * 2],
      [halfW + 0.15, 0, 0.3, 0.5, halfD * 2],
    ];
    for (const [x, z, w, h, d] of specs) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      wall.position.set(x, h / 2, z);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.scene.add(wall);
    }
  }

  protected get audio(): ArcadeAudio {
    return this.ctx.audio;
  }

  protected stepPlayer3D(
    p: PartyPlayer3D,
    inp: PlayerInputState | undefined,
    dt: number,
    opts?: {
      accel?: number;
      friction?: number;
      dashSpeed?: number;
      jumpVel?: number;
      gravity?: number;
      onDash?: () => void;
      onJump?: () => void;
    },
  ): void {
    const accel = opts?.accel ?? 30;
    const friction = opts?.friction ?? 0.015;
    const dashSpeed = opts?.dashSpeed ?? 12.8;
    const jumpVel = opts?.jumpVel ?? 9.2;
    const gravity = opts?.gravity ?? 26;

    p.dashCd = Math.max(0, p.dashCd - dt);
    p.dashTimer = Math.max(0, p.dashTimer - dt);
    p.hitFlash = Math.max(0, p.hitFlash - dt);
    p.stunTimer = Math.max(0, p.stunTimer - dt);
    p.speedTimer = Math.max(0, p.speedTimer - dt);

    let mx = inp?.moveX ?? 0;
    let mz = inp?.moveY ?? 0;
    const mag = Math.hypot(mx, mz);
    if (mag > 0.08) {
      mx /= Math.max(1, mag);
      mz /= Math.max(1, mag);
      p.fx = mx;
      p.fz = mz;
      p.yaw = Math.atan2(-mz, mx);
      if (p.stunTimer <= 0) {
        const boost = p.speedTimer > 0 ? 1.38 : 1;
        p.vx += mx * accel * boost * dt;
        p.vz += mz * accel * boost * dt;
      }
    }

    if (inp?.action1Pressed && p.dashCd <= 0 && p.stunTimer <= 0 && dashSpeed > 0) {
      p.dashCd = 0.95;
      p.dashTimer = 0.22;
      p.vx = p.fx * dashSpeed;
      p.vz = p.fz * dashSpeed;
      this.audio.playDash();
      opts?.onDash?.();
    }

    if (inp?.action2Pressed && p.y <= 0.05 && p.stunTimer <= 0 && jumpVel > 0) {
      p.vy = jumpVel;
      this.audio.playJump();
      opts?.onJump?.();
    }

    const damp = Math.pow(friction, dt);
    p.vx *= damp;
    p.vz *= damp;
    p.x += p.vx * dt;
    p.z += p.vz * dt;

    if (p.y > 0 || p.vy > 0) {
      p.vy -= gravity * dt;
      p.y += p.vy * dt;
      if (p.y < 0) {
        p.y = 0;
        p.vy = 0;
      }
    }
  }

  protected clampRect3D(p: PartyPlayer3D, halfW: number, halfD: number, bounce = 0.45): void {
    if (p.x < -halfW) { p.x = -halfW; p.vx = Math.abs(p.vx) * bounce; }
    if (p.x > halfW) { p.x = halfW; p.vx = -Math.abs(p.vx) * bounce; }
    if (p.z < -halfD) { p.z = -halfD; p.vz = Math.abs(p.vz) * bounce; }
    if (p.z > halfD) { p.z = halfD; p.vz = -Math.abs(p.vz) * bounce; }
  }

  protected resolvePlayerBumps3D(minDist = 1.05, force = 7.2): void {
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (!a.alive) continue;
      for (let j = i + 1; j < this.players.length; j++) {
        const b = this.players[j];
        if (!b.alive) continue;
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const d = Math.hypot(dx, dz);
        if (d < minDist && d > 0.005) {
          const nx = dx / d;
          const nz = dz / d;
          const ov = (minDist - d) * 0.5;
          a.x -= nx * ov;
          a.z -= nz * ov;
          b.x += nx * ov;
          b.z += nz * ov;
          const af = force * (a.dashTimer > 0 ? 1.6 : 0.8);
          const bf = force * (b.dashTimer > 0 ? 1.6 : 0.8);
          a.vx -= nx * bf;
          a.vz -= nz * bf;
          b.vx += nx * af;
          b.vz += nz * af;
        }
      }
    }
  }

  protected syncAllHeroes3D(): void {
    for (const p of this.players) {
      animateHeroRig3D(p.rig, p.x, p.y, p.z, p.yaw, Math.hypot(p.vx, p.vz), this.time, {
        alive: p.alive,
        dashing: p.dashTimer > 0,
        stunned: p.stunTimer > 0,
        hitFlash: p.hitFlash > 0,
        crown: p.crown,
        shielded: p.shielded,
      });
    }
  }

  protected addShake(amt: number): void {
    if (this.ctx.arcadeSettings.screenShake) {
      this.shake = Math.min(0.65, Math.max(this.shake, amt));
    }
  }

  protected eliminate(p: PartyPlayer3D): void {
    if (!p.alive) return;
    p.alive = false;
    p.hp = 0;
    p.eliminatedAt = this.time;
    p.rig.root.visible = false;
    this.bursts.spawn(p.x, p.y + 0.6, p.z, parseInt(this.ctx.profiles[p.index].color.hex.replace('#', ''), 16), 14, 6);
    this.audio.playEliminate();
    this.addShake(0.32);
  }

  protected finishRound(unit: string, winPhrase: string, elimMode: boolean, rankByHp = false): void {
    if (this.result) return;
    this.audio.playVictory();
    const sorted = [...this.players].sort((a, b) => {
      if (elimMode) {
        if (a.alive !== b.alive) return a.alive ? -1 : 1;
        const ta = a.eliminatedAt ?? 9999;
        const tb = b.eliminatedAt ?? 9999;
        if (ta !== tb) return tb - ta;
        if (rankByHp && a.hp !== b.hp) return b.hp - a.hp;
      }
      return b.score - a.score;
    });
    const top = sorted[0];
    const winners = sorted
      .filter((p) => {
        if (elimMode) {
          if (p.alive !== top.alive) return false;
          if ((p.eliminatedAt ?? 9999) !== (top.eliminatedAt ?? 9999)) return false;
          if (rankByHp && Math.round(p.hp) !== Math.round(top.hp)) return false;
        }
        return Math.round(p.score) === Math.round(top.score);
      })
      .map((p) => p.index);

    this.result = {
      winnerIndices: winners,
      reason:
        winners.length === 1
          ? `${this.ctx.profiles[winners[0]].color.label} ${winPhrase}`
          : 'Shared Party Victory!',
      entries: sorted.map((p, idx) => ({
        playerIndex: p.index,
        roundScore: rankByHp ? Math.round(p.hp) + Math.round(p.score) : Math.round(p.score) + (elimMode && p.alive ? 50 : 0),
        alive: p.alive,
        placement: idx + 1,
        statText: rankByHp ? `${Math.round(p.hp)} HP` : `${Math.round(p.score)} ${unit}`,
      })),
    };
  }

  protected hudUnit = 'PTS';
  protected hudUseHp = false;

  public getHudSnapshot(): ArcadeHudSnapshot {
    return {
      timeRemaining: this.timeRemaining,
      roundNumber: this.ctx.roundNumber,
      totalRoundsToWin: this.ctx.match.roundsToWin,
      bannerText: this.bannerTimer > 0 ? this.banner : null,
      players: this.players.map((p) => ({
        index: p.index,
        label: this.ctx.profiles[p.index].color.label,
        hex: this.ctx.profiles[p.index].color.hex,
        alive: p.alive,
        hp: Math.round(p.hp),
        score: Math.round(p.score),
        roundWins: this.ctx.roundWins[p.index] ?? 0,
        statusTag: !p.alive
          ? 'OUT'
          : this.hudUseHp
            ? `${Math.round(p.hp)} HP`
            : `${Math.round(p.score)} ${this.hudUnit}`,
      })),
    };
  }

  public isRoundOver(): RoundResult | null {
    return this.result;
  }

  protected abstract onStep(dt: number, inputs: PlayerInputState[]): void;

  public update(dt: number, inputs: PlayerInputState[]): void {
    this.time += dt;
    if (this.bannerTimer > 0) this.bannerTimer -= dt;
    if (!this.result) {
      this.timeRemaining = Math.max(0, this.timeRemaining - dt);
      this.onStep(dt, inputs);
    }
    this.bursts.update(dt);

    if (this.shake > 0.005) {
      this.camera.position.set(
        this.baseCamPos.x + (Math.random() - 0.5) * this.shake,
        this.baseCamPos.y + (Math.random() - 0.5) * this.shake * 0.5,
        this.baseCamPos.z + (Math.random() - 0.5) * this.shake,
      );
      this.shake *= Math.pow(0.02, dt);
    } else {
      this.camera.position.copy(this.baseCamPos);
    }
    this.camera.lookAt(this.baseLookAt);
    this.handle.renderer.render(this.scene, this.camera);
  }

  public dispose(): void {
    this.ro.disconnect();
    this.shadowTex.dispose();
    this.handle.dispose();
  }
}
