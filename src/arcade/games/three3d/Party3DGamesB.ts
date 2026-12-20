import * as THREE from 'three';
import { GameContext } from '../../engine/gameInterface';
import { GameId, PlayerInputState } from '../../types';
import { BaseParty3DGame, Party3DInstance } from './Party3DBase';
import {
  BombPanic3D,
  ChaosArena3D,
  ColorRush3D,
  CrystalHeist3D,
  GravityChaos3D,
  HexDrop3D,
  LaserTag3D,
  LavaLaps3D,
  MeteorDodge3D,
  SlimeballScramble3D,
  TinyTankTactics3D,
} from './Party3DGamesA';
import {
  AsteroidField3D,
  BouncyCastle3D,
  BugBash3D,
  BubblePopParty3D,
  CarpetRace3D,
  DonutDash3D,
  FlagFrenzy3D,
  GhostGrab3D,
  GoldTrain3D,
  MagnetMayhem3D,
  PaintBomb3D,
  PizzaPanic3D,
  RhythmFloor3D,
  SheepHerd3D,
  StarChaser3D,
  SushiCatch3D,
  TornadoEscape3D,
  TreasureTrouble3D,
  WackyWorkshop3D,
} from './Party3DGamesC';

function pColorNum(ctx: GameContext, idx: number): number {
  return parseInt(ctx.profiles[idx].color.hex.replace('#', ''), 16);
}

// 12. CROWN CAPTURE 3D
export class CrownCapture3D extends BaseParty3DGame {
  private looseCrown: THREE.Group;
  private crownPos = { x: 0, z: 0, holder: -1, dropCd: 0 };
  private accum = new Map<number, number>();

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x1a1423, fog: 0x1a1423, rimColor: 0xfacc15 }, 45);
    this.hudUnit = 'CROWN';
    this.banner = '3D CROWN CAPTURE · HOLD THE GOLD CROWN TO SCORE!';
    this.addArenaDeck(6.9, 4.9, '#78350f', '#451a03', 0xfbbf24, 7);
    this.addFenceWalls(6.9, 4.9, 0x92400e);

    this.looseCrown = new THREE.Group();
    const gMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.45, metalness: 0.65, roughness: 0.22 });
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.32, 0.25, 12), gMat);
    band.position.y = 0.65;
    this.looseCrown.add(band);
    this.scene.add(this.looseCrown);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.crownPos.dropCd = Math.max(0, this.crownPos.dropCd - dt);
    this.looseCrown.visible = this.crownPos.holder === -1;
    if (this.looseCrown.visible) {
      this.looseCrown.position.set(this.crownPos.x, Math.sin(this.time * 4) * 0.14, this.crownPos.z);
      this.looseCrown.rotation.y += dt * 2.5;
    }

    for (const p of this.players) {
      p.crown = this.crownPos.holder === p.index;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: p.crown ? 27 : 33, dashSpeed: 13.5, jumpVel: 9.2 });
      this.clampRect3D(p, 6.3, 4.3);

      if (this.crownPos.holder === -1 && this.crownPos.dropCd <= 0 && Math.hypot(p.x - this.crownPos.x, p.z - this.crownPos.z) < 0.95) {
        this.crownPos.holder = p.index;
        this.audio.playPowerup();
        this.bursts.spawn(p.x, 1.1, p.z, 0xfacc15, 12, 5);
      }

      if (p.crown) {
        const next = (this.accum.get(p.index) ?? 0) + dt * 2;
        if (next >= 1) {
          p.score += Math.floor(next);
          this.accum.set(p.index, next - Math.floor(next));
        } else {
          this.accum.set(p.index, next);
        }
      }
    }

    // Tag holder to knock crown loose!
    if (this.crownPos.holder >= 0 && this.crownPos.dropCd <= 0) {
      const h = this.players[this.crownPos.holder];
      for (const o of this.players) {
        if (o.index === h.index) continue;
        if (Math.hypot(o.x - h.x, o.z - h.z) < 1.08 && o.dashTimer > 0) {
          this.crownPos.holder = o.index;
          this.crownPos.dropCd = 0.7;
          this.audio.playSlap();
          this.bursts.spawn(h.x, 1.0, h.z, 0xfacc15, 12, 5.5);
          break;
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 7.2);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('PTS', 'Claims the Royal Crown!', false);
  }
}

// 13. COIN RUSH 3D
interface Coin3D { x: number; z: number; val: number; mesh: THREE.Mesh; }
export class CoinRush3D extends BaseParty3DGame {
  private coins: Coin3D[] = [];
  private timer = 0.3;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0f1b2d, fog: 0x0f1b2d, rimColor: 0xfacc15 }, 42);
    this.hudUnit = 'COINS';
    this.banner = '3D COIN RUSH · SCOOP GOLD COINS & RUBY GEMS!';
    this.addArenaDeck(7.2, 5.2, '#475569', '#334155', 0xfbbf24, 8);
    this.addFenceWalls(7.2, 5.2, 0x1e293b);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.timer -= dt;
    if (this.timer <= 0 && this.coins.length < 14) {
      this.timer = 0.42;
      const isGem = Math.random() < 0.22;
      const cx = (Math.random() - 0.5) * 12.2;
      const cz = (Math.random() - 0.5) * 8.4;
      const mesh = new THREE.Mesh(
        isGem ? new THREE.OctahedronGeometry(0.36, 0) : new THREE.CylinderGeometry(0.34, 0.34, 0.1, 14),
        new THREE.MeshStandardMaterial({
          color: isGem ? 0xf43f5e : 0xfacc15,
          emissive: isGem ? 0xe11d48 : 0xca8a04,
          emissiveIntensity: 0.4,
          metalness: 0.5,
          roughness: 0.2,
        }),
      );
      if (!isGem) mesh.rotation.x = Math.PI / 2;
      mesh.position.set(cx, 0.55, cz);
      this.scene.add(mesh);
      this.coins.push({ x: cx, z: cz, val: isGem ? 3 : 1, mesh });
    }

    for (const c of this.coins) c.mesh.rotation.y += dt * 4;

    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 34, dashSpeed: 14, jumpVel: 8.5 });
      this.clampRect3D(p, 6.5, 4.5);

      for (let i = this.coins.length - 1; i >= 0; i--) {
        const c = this.coins[i];
        if (Math.hypot(p.x - c.x, p.z - c.z) < 0.92) {
          p.score += c.val;
          this.scene.remove(c.mesh);
          this.coins.splice(i, 1);
          this.audio.playCoin();
          this.bursts.spawn(c.x, 0.6, c.z, c.val > 1 ? 0xf43f5e : 0xfacc15, 7, 4);
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 7.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('COINS', 'Wins the Coin Rush!', false);
  }
}

// 14. HOT POTATO 3D
export class HotPotato3D extends BaseParty3DGame {
  private holderIdx = 0;
  private fuse = 9;
  private passCd = 0;
  private bombOrb: THREE.Mesh;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x201016, fog: 0x201016, rimColor: 0xef4444 }, 55);
    this.hudUnit = 'SAFE';
    this.banner = '3D HOT POTATO · TAG A RIVAL TO PASS THE BOMB!';
    this.addArenaDeck(6.9, 4.9, '#44403c', '#292524', 0xef4444, 7);
    this.addFenceWalls(6.9, 4.9, 0x57534e);

    this.bombOrb = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 12, 10),
      new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.8 }),
    );
    this.scene.add(this.bombOrb);
    this.holderIdx = Math.floor(Math.random() * this.players.length);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.passCd = Math.max(0, this.passCd - dt);
    this.fuse -= dt;

    for (const p of this.players) {
      if (!p.alive) continue;
      const isIt = p.index === this.holderIdx;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: isIt ? 35 : 30, dashSpeed: isIt ? 15 : 13, jumpVel: 8.5 });
      this.clampRect3D(p, 6.3, 4.3);
    }

    const holder = this.players[this.holderIdx];
    if (holder && holder.alive) {
      this.bombOrb.visible = true;
      this.bombOrb.position.set(holder.x, holder.y + 1.85 + Math.sin(this.time * 18) * 0.12, holder.z);
      if (this.passCd <= 0) {
        for (const o of this.players) {
          if (!o.alive || o.index === holder.index) continue;
          if (Math.hypot(o.x - holder.x, o.z - holder.z) < 1.15) {
            this.holderIdx = o.index;
            this.passCd = 0.65;
            this.audio.playSlap();
            this.bursts.spawn(o.x, 1.2, o.z, 0xfacc15, 8, 4.5);
            break;
          }
        }
      }
    }

    if (this.fuse <= 0) {
      if (holder && holder.alive) {
        this.audio.playExplosion();
        this.eliminate(holder);
      }
      const next = this.players.find((p) => p.alive);
      if (next) {
        this.holderIdx = next.index;
        this.fuse = 8.5;
      }
    }

    for (const p of this.players) if (p.alive) p.score = Math.round(this.time);
    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('SEC', 'Escapes the Bomb!', true);
    }
  }
}

// 15. BUMPER CARS 3D
export class BumperCars3D extends BaseParty3DGame {
  private cars: THREE.Group[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x160e2a, fog: 0x160e2a, rimColor: 0xf43f5e }, 45);
    this.hudUnit = 'KOs';
    this.banner = '3D BUMPER CARS · RAM RIVALS OFF THE NEON RINK!';
    this.addArenaDeck(6.6, 4.6, '#3b0764', '#581c87', 0xf43f5e, 7);

    this.players.forEach((p) => {
      p.rig.root.visible = false;
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.72, 0.42, 16),
        new THREE.MeshStandardMaterial({ color: pColorNum(ctx, p.index), roughness: 0.25, metalness: 0.3 }),
      );
      body.position.y = 0.28;
      body.castShadow = true;
      const tire = new THREE.Mesh(
        new THREE.TorusGeometry(0.66, 0.14, 8, 20),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.85 }),
      );
      tire.rotation.x = Math.PI / 2;
      tire.position.y = 0.22;
      const driver = new THREE.Mesh(
        new THREE.SphereGeometry(0.24, 10, 10),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
      );
      driver.position.y = 0.62;
      g.add(body, tire, driver);
      this.scene.add(g);
      this.cars.push(g);
    });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 28, friction: 0.14, dashSpeed: 16, jumpVel: 0 });
      this.cars[i].position.set(p.x, 0, p.z);
      this.cars[i].rotation.y = p.yaw;

      if (Math.abs(p.x) > 6.8 || Math.abs(p.z) > 4.8) {
        this.cars[i].visible = false;
        this.eliminate(p);
      } else {
        p.score = Math.round(this.time);
      }
    }

    this.resolvePlayerBumps3D(1.3, 10.5);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('SEC', 'Wins 3D Bumper Cars!', true);
    }
  }
}

// 16. ICE SLIDE 3D
export class IceSlide3D extends BaseParty3DGame {
  private platform: THREE.Mesh;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x082f49, fog: 0x082f49, rimColor: 0x7dd3fc }, 45);
    this.hudUnit = 'ICE';
    this.banner = '3D ICE SLIDE · DON’T SLIP OFF THE GLACIER!';
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: 0x0369a1 }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.y = -0.6;
    this.scene.add(ocean);
    this.platform = this.addArenaDeck(6.6, 4.7, '#bae6fd', '#e0f2fe', 0x38bdf8, 8);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    const shrink = Math.max(0.55, 1 - this.time * 0.009);
    this.platform.scale.set(shrink, 1, shrink);
    const hw = 6.6 * shrink;
    const hd = 4.7 * shrink;

    for (const p of this.players) {
      if (!p.alive) continue;
      // Low ice friction makes drift physics exhilarating!
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 20, friction: 0.42, dashSpeed: 13.5, jumpVel: 9.0 });
      if (Math.abs(p.x) > hw + 0.25 || Math.abs(p.z) > hd + 0.25) {
        this.eliminate(p);
      } else {
        p.score = Math.round(this.time);
      }
    }

    this.resolvePlayerBumps3D(1.05, 9.2);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('SEC', 'Rules the Glacier!', true);
    }
  }
}

// 17. SUMO SPLASH 3D
export class SumoSplash3D extends BaseParty3DGame {
  private ringMesh: THREE.Mesh;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0c4a6e, fog: 0x0c4a6e, rimColor: 0x38bdf8 }, 45);
    this.hudUnit = 'SUMO';
    this.banner = '3D SUMO SPLASH · BUMP OPPONENTS INTO THE POOL!';
    const pool = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: 0x0284c7 }),
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = -0.35;
    this.scene.add(pool);

    this.ringMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(5.5, 5.7, 0.5, 28),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.45, metalness: 0.08 }),
    );
    this.ringMesh.position.y = -0.25;
    this.ringMesh.receiveShadow = true;
    this.scene.add(this.ringMesh);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    const rScale = Math.max(0.54, 1 - this.time * 0.01);
    this.ringMesh.scale.set(rScale, 1, rScale);
    const maxR = 5.5 * rScale;

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 30, dashSpeed: 14.5, jumpVel: 8.5 });
      if (Math.hypot(p.x, p.z) > maxR + 0.25) {
        this.bursts.spawn(p.x, 0.1, p.z, 0xe0f2fe, 14, 5.5);
        this.eliminate(p);
      } else {
        p.score = Math.round(this.time);
      }
    }

    this.resolvePlayerBumps3D(1.08, 10.5);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('SEC', 'Wins 3D Sumo Splash!', true);
    }
  }
}

// 18. CANNON ROYALE 3D
interface CannonBall3D { x: number; z: number; vx: number; vz: number; mesh: THREE.Mesh; }
export class CannonRoyale3D extends BaseParty3DGame {
  private balls: CannonBall3D[] = [];
  private spawnTimer = 0.6;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0b2239, fog: 0x0b2239, rimColor: 0xf59e0b }, 46);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D CANNON ROYALE · DODGE BROADSIDES ON THE GALLEON!';
    this.addArenaDeck(7.0, 4.9, '#92400e', '#78350f', 0x451a03, 7);
    this.addFenceWalls(7.0, 4.9, 0x78350f);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.32, 0.78 - this.time * 0.008);
      const fromLeft = Math.random() < 0.5;
      const z = (Math.random() - 0.5) * 8.2;
      const x = fromLeft ? -7.5 : 7.5;
      const vx = fromLeft ? 9.5 : -9.5;
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.42, 12, 10),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.65 }),
      );
      mesh.position.set(x, 0.42, z);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.balls.push({ x, z, vx, vz: (Math.random() - 0.5) * 2.2, mesh });
      this.audio.playWoodTap();
    }

    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, 0.42, b.z);
      for (const p of this.players) {
        if (!p.alive || p.hitFlash > 0 || p.y > 0.8) continue;
        if (Math.hypot(p.x - b.x, p.z - b.z) < 0.88) {
          p.hp -= 28;
          p.hitFlash = 0.75;
          p.vx += b.vx * 0.8;
          this.audio.playExplosion();
          this.bursts.spawn(p.x, 0.6, p.z, 0xf97316, 10, 5);
          if (p.hp <= 0) this.eliminate(p);
        }
      }
      if (Math.abs(b.x) > 8.6 || Math.abs(b.z) > 6.2) {
        this.scene.remove(b.mesh);
        this.balls.splice(i, 1);
      }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 32, dashSpeed: 13.5, jumpVel: 9.6 });
      this.clampRect3D(p, 6.4, 4.3);
    }

    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('HP', 'Rules the High Seas!', true, true);
    }
  }
}

// 19. SNOWBALL FIGHT 3D
interface Snowball3D { x: number; y: number; z: number; vx: number; vy: number; vz: number; owner: number; mesh: THREE.Mesh; }
export class SnowballFight3D extends BaseParty3DGame {
  private snowballs: Snowball3D[] = [];
  private cd = new Map<number, number>();

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0f172a, fog: 0x0f172a, rimColor: 0xbae6fd }, 45);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D SNOWBALL FIGHT · PELT RIVALS WITH ACTION 1!';
    this.addArenaDeck(7.2, 5.2, '#f8fafc', '#e2e8f0', 0x7dd3fc, 8);
    this.addFenceWalls(7.2, 5.2, 0x38bdf8);

    const fortMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.7 });
    for (const [fx, fz] of [[-2.4, 0], [2.4, 0], [0, -2.0], [0, 2.0]]) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.65), fortMat);
      m.position.set(fx, 0.35, fz);
      m.castShadow = true;
      this.scene.add(m);
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const p of this.players) {
      if (!p.alive) continue;
      const inp = inputs[p.index];
      this.cd.set(p.index, Math.max(0, (this.cd.get(p.index) ?? 0) - dt));
      this.stepPlayer3D(p, inp, dt, { accel: 31, dashSpeed: 0, jumpVel: 9.0 });
      this.clampRect3D(p, 6.5, 4.5);

      if (inp?.action1Pressed && (this.cd.get(p.index) ?? 0) <= 0) {
        this.cd.set(p.index, 0.38);
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.24, 10, 8),
          new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
        );
        const sx = p.x + p.fx * 0.65;
        const sz = p.z + p.fz * 0.65;
        mesh.position.set(sx, 0.75, sz);
        this.scene.add(mesh);
        this.snowballs.push({ x: sx, y: 0.75, z: sz, vx: p.fx * 12.5, vy: 2.2, vz: p.fz * 12.5, owner: p.index, mesh });
        this.audio.playJump();
      }
    }

    for (let i = this.snowballs.length - 1; i >= 0; i--) {
      const s = this.snowballs[i];
      s.vy -= 9.5 * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, Math.max(0.2, s.y), s.z);

      let gone = s.y <= 0 || Math.abs(s.x) > 7.1 || Math.abs(s.z) > 5.1;
      for (const p of this.players) {
        if (!p.alive || p.index === s.owner || p.hitFlash > 0) continue;
        if (Math.hypot(p.x - s.x, p.z - s.z) < 0.78 && Math.abs(p.y + 0.6 - s.y) < 1.1) {
          p.hp -= 22;
          p.hitFlash = 0.5;
          p.stunTimer = 0.25;
          this.audio.playSlap();
          this.bursts.spawn(p.x, 0.7, p.z, 0xffffff, 10, 4.5);
          if (p.hp <= 0) this.eliminate(p);
          gone = true;
          break;
        }
      }

      if (gone) {
        this.scene.remove(s.mesh);
        this.snowballs.splice(i, 1);
      }
    }

    this.resolvePlayerBumps3D(1.0, 6);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('HP', 'Wins the Snowball War!', true, true);
    }
  }
}

// 20. LASER FLOOR 3D
export class LaserFloor3D extends BaseParty3DGame {
  private beams: { angle: number; speed: number; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x050814, fog: 0x050814, rimColor: 0xec4899 }, 45);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D LASER FLOOR · JUMP OVER THE SWEEPING LASERS!';
    this.addArenaDeck(6.8, 4.8, '#0f172a', '#1e293b', 0xec4899, 8);
    this.addFenceWalls(6.8, 4.8, 0x334155);

    const beamMat = new THREE.MeshBasicMaterial({ color: 0xf43f5e });
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 13.4, 8), beamMat);
      m.rotation.z = Math.PI / 2;
      m.position.y = 0.42;
      this.scene.add(m);
      this.beams.push({ angle: i * (Math.PI / 2), speed: i === 0 ? 1.25 : -0.95, mesh: m });
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    const accelFactor = 1 + this.time * 0.018;
    for (const b of this.beams) {
      b.angle += b.speed * accelFactor * dt;
      b.mesh.rotation.y = b.angle;
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 33, dashSpeed: 13, jumpVel: 10.6, gravity: 24 });
      this.clampRect3D(p, 6.2, 4.2);

      if (p.y < 0.65 && p.hitFlash <= 0) {
        for (const b of this.beams) {
          const cos = Math.cos(b.angle);
          const sin = Math.sin(b.angle);
          const distLine = Math.abs(p.x * sin + p.z * cos);
          const along = Math.abs(p.x * cos - p.z * sin);
          if (distLine < 0.36 && along < 6.7) {
            p.hp -= 26;
            p.hitFlash = 0.7;
            this.audio.playHit();
            this.bursts.spawn(p.x, 0.6, p.z, 0xf43f5e, 10, 5);
            if (p.hp <= 0) this.eliminate(p);
            break;
          }
        }
      }
    }

    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('HP', 'Mastered the Laser Floor!', true, true);
    }
  }
}

// 21. PINBALL BRAWL 3D
export class PinballBrawl3D extends BaseParty3DGame {
  private bumpers: { x: number; z: number; mesh: THREE.Mesh }[] = [];
  private pinballs: { x: number; z: number; vx: number; vz: number; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x130b24, fog: 0x130b24, rimColor: 0xa855f7 }, 45);
    this.hudUnit = 'SCORE';
    this.banner = '3D PINBALL BRAWL · HIT GLOWING BUMPERS FOR POINTS!';
    this.addArenaDeck(7.0, 5.0, '#3b0764', '#1e1b4b', 0xa855f7, 7);
    this.addFenceWalls(7.0, 5.0, 0x6b21a8);

    const bSpots: [number, number][] = [[-2.8, -1.7], [2.8, -1.7], [-2.8, 1.7], [2.8, 1.7], [0, 0]];
    for (const [bx, bz] of bSpots) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.72, 0.55, 16),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.45, roughness: 0.25 }),
      );
      m.position.set(bx, 0.28, bz);
      m.castShadow = true;
      this.scene.add(m);
      this.bumpers.push({ x: bx, z: bz, mesh: m });
    }

    for (let i = 0; i < 2; i++) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.55, 16, 12),
        new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.85, roughness: 0.15 }),
      );
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.pinballs.push({
        x: i === 0 ? -4.5 : 4.5,
        z: i === 0 ? 1.5 : -1.5,
        vx: i === 0 ? 7.5 : -7.5,
        vz: i === 0 ? -6.5 : 6.5,
        mesh,
      });
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const pb of this.pinballs) {
      pb.x += pb.vx * dt;
      pb.z += pb.vz * dt;
      if (Math.abs(pb.x) > 6.3) { pb.x = Math.sign(pb.x) * 6.3; pb.vx *= -1; }
      if (Math.abs(pb.z) > 4.3) { pb.z = Math.sign(pb.z) * 4.3; pb.vz *= -1; }
      for (const b of this.bumpers) {
        const dx = pb.x - b.x;
        const dz = pb.z - b.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.2 && d > 0.01) {
          pb.vx = (dx / d) * 9.5;
          pb.vz = (dz / d) * 9.5;
        }
      }
      pb.mesh.position.set(pb.x, 0.55, pb.z);
    }

    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 33, dashSpeed: 14, jumpVel: 8.8 });
      this.clampRect3D(p, 6.4, 4.4);

      for (const b of this.bumpers) {
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < 1.15 && d > 0.01) {
          const nx = (p.x - b.x) / d;
          const nz = (p.z - b.z) / d;
          p.x = b.x + nx * 1.18;
          p.z = b.z + nz * 1.18;
          p.vx = nx * 11.5;
          p.vz = nz * 11.5;
          p.score += 10;
          b.mesh.scale.setScalar(1.25);
          this.audio.playBounce();
          this.bursts.spawn(b.x, 0.7, b.z, 0xfacc15, 8, 4.5);
        }
      }

      for (const pb of this.pinballs) {
        if (p.hitFlash <= 0 && p.y < 0.7 && Math.hypot(p.x - pb.x, p.z - pb.z) < 1.0) {
          p.hitFlash = 0.6;
          p.vx += pb.vx * 1.2;
          p.vz += pb.vz * 1.2;
          this.audio.playHit();
        }
      }
    }

    for (const b of this.bumpers) {
      b.mesh.scale.setScalar(THREE.MathUtils.damp(b.mesh.scale.x, 1, 12, dt));
    }

    this.resolvePlayerBumps3D(1.05, 8);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('PTS', 'Wins Pinball Brawl!', false);
  }
}

export function createParty3DGame(gameId: GameId, ctx: GameContext, mount: HTMLElement): Party3DInstance | null {
  switch (gameId) {
    case 'chaos_arena': return new ChaosArena3D(ctx, mount);
    case 'bomb_panic': return new BombPanic3D(ctx, mount);
    case 'color_rush': return new ColorRush3D(ctx, mount);
    case 'gravity_chaos': return new GravityChaos3D(ctx, mount);
    case 'lava_laps': return new LavaLaps3D(ctx, mount);
    case 'tiny_tank_tactics': return new TinyTankTactics3D(ctx, mount);
    case 'slimeball_scramble': return new SlimeballScramble3D(ctx, mount);
    case 'hex_drop': return new HexDrop3D(ctx, mount);
    case 'meteor_dodge': return new MeteorDodge3D(ctx, mount);
    case 'crystal_heist': return new CrystalHeist3D(ctx, mount);
    case 'laser_tag': return new LaserTag3D(ctx, mount);
    case 'crown_capture': return new CrownCapture3D(ctx, mount);
    case 'coin_rush': return new CoinRush3D(ctx, mount);
    case 'hot_potato': return new HotPotato3D(ctx, mount);
    case 'bumper_cars': return new BumperCars3D(ctx, mount);
    case 'ice_slide': return new IceSlide3D(ctx, mount);
    case 'sumo_splash': return new SumoSplash3D(ctx, mount);
    case 'cannon_royale': return new CannonRoyale3D(ctx, mount);
    case 'snowball_fight': return new SnowballFight3D(ctx, mount);
    case 'laser_floor': return new LaserFloor3D(ctx, mount);
    case 'pinball_brawl': return new PinballBrawl3D(ctx, mount);
    case 'treasure_trouble': return new TreasureTrouble3D(ctx, mount);
    case 'pizza_panic': return new PizzaPanic3D(ctx, mount);
    case 'bug_bash': return new BugBash3D(ctx, mount);
    case 'magnet_mayhem': return new MagnetMayhem3D(ctx, mount);
    case 'ghost_grab': return new GhostGrab3D(ctx, mount);
    case 'wacky_workshop': return new WackyWorkshop3D(ctx, mount);
    case 'bouncy_castle': return new BouncyCastle3D(ctx, mount);
    case 'tornado_escape': return new TornadoEscape3D(ctx, mount);
    case 'asteroid_field': return new AsteroidField3D(ctx, mount);
    case 'gold_train': return new GoldTrain3D(ctx, mount);
    case 'donut_dash': return new DonutDash3D(ctx, mount);
    case 'sushi_catch': return new SushiCatch3D(ctx, mount);
    case 'bubble_pop_party': return new BubblePopParty3D(ctx, mount);
    case 'flag_frenzy': return new FlagFrenzy3D(ctx, mount);
    case 'star_chaser': return new StarChaser3D(ctx, mount);
    case 'carpet_race': return new CarpetRace3D(ctx, mount);
    case 'sheep_herd': return new SheepHerd3D(ctx, mount);
    case 'paint_bomb': return new PaintBomb3D(ctx, mount);
    case 'rhythm_floor': return new RhythmFloor3D(ctx, mount);
    default: return null;
  }
}
