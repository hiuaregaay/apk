import * as THREE from 'three';
import { buildKartRig3D, buildTankRig3D } from '../../three/arcade3dParts';
import { GameContext } from '../../engine/gameInterface';
import { PlayerInputState } from '../../types';
import { BaseParty3DGame } from './Party3DBase';

function pColorNum(ctx: GameContext, idx: number): number {
  return parseInt(ctx.profiles[idx].color.hex.replace('#', ''), 16);
}

// 1. CHAOS ARENA 3D
export class ChaosArena3D extends BaseParty3DGame {
  private platform: THREE.Mesh;
  private beamGroup: THREE.Group;
  private bumpers: { x: number; z: number }[] = [
    { x: -3.2, z: -2.2 }, { x: 3.2, z: -2.2 },
    { x: -3.2, z: 2.2 }, { x: 3.2, z: 2.2 },
  ];
  private scaleNow = 1;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0b1020, fog: 0x0b1020, rimColor: 0xf97316 }, 48);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D CHAOS ARENA · KNOCK RIVALS INTO THE LAVA!';

    const lava = new THREE.Mesh(
      new THREE.PlaneGeometry(42, 42),
      new THREE.MeshBasicMaterial({ color: 0xea580c }),
    );
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -0.75;
    this.scene.add(lava);

    this.platform = this.addArenaDeck(6.8, 4.8, '#334155', '#1e293b', 0xf97316, 8);

    const bumperMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.25, metalness: 0.4 });
    for (const b of this.bumpers) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 0.7, 14), bumperMat);
      m.position.set(b.x, 0.35, b.z);
      m.castShadow = true;
      this.scene.add(m);
    }

    this.beamGroup = new THREE.Group();
    const beamMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.9 });
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 11.2, 10), beamMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.y = 0.45;
    this.beamGroup.add(bar);
    this.scene.add(this.beamGroup);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.scaleNow = Math.max(0.48, 1 - this.time * 0.011);
    this.platform.scale.set(this.scaleNow, 1, this.scaleNow);
    const halfW = 6.8 * this.scaleNow;
    const halfD = 4.8 * this.scaleNow;

    this.beamGroup.rotation.y += dt * 1.15;
    const cos = Math.cos(this.beamGroup.rotation.y);
    const sin = Math.sin(this.beamGroup.rotation.y);

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 32, dashSpeed: 14, jumpVel: 9.5 });

      for (const b of this.bumpers) {
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < 0.92 && d > 0.01) {
          const nx = (p.x - b.x) / d;
          const nz = (p.z - b.z) / d;
          p.x = b.x + nx * 0.95;
          p.z = b.z + nz * 0.95;
          p.vx = nx * 10.5;
          p.vz = nz * 10.5;
          this.audio.playBounce();
        }
      }

      // Sweeper laser beam check (jumpable!)
      if (p.y < 0.65 && p.hitFlash <= 0) {
        const distLine = Math.abs(p.x * sin + p.z * cos);
        const along = Math.abs(p.x * cos - p.z * sin);
        if (distLine < 0.45 && along < 5.6) {
          p.hp -= 20;
          p.hitFlash = 0.7;
          p.vx += sin * 7;
          p.vz += cos * 7;
          this.audio.playHit();
          this.bursts.spawn(p.x, 0.6, p.z, 0xfef08a, 10, 5);
        }
      }

      if (Math.abs(p.x) > halfW + 0.25 || Math.abs(p.z) > halfD + 0.25) {
        p.hp -= 45 * dt;
        if (p.y <= 0.05) p.vy = -4;
      }
      if (p.hp <= 0) this.eliminate(p);
    }

    this.resolvePlayerBumps3D(1.05, 8.6);
    this.syncAllHeroes3D();

    const aliveCount = this.players.filter((p) => p.alive).length;
    if (aliveCount <= 1 || this.timeRemaining <= 0) {
      this.finishRound('HP', 'Rules Chaos Arena!', true, true);
    }
  }
}

// 2. BOMB PANIC 3D
interface Bomb3D {
  x: number; z: number; vx: number; vz: number; fuse: number; owner: number;
  mesh: THREE.Group;
}
export class BombPanic3D extends BaseParty3DGame {
  private bombs: Bomb3D[] = [];
  private crates: { x: number; z: number; mesh: THREE.Mesh }[] = [];
  private cd = new Map<number, number>();

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x1e1b2e, fog: 0x1e1b2e, rimColor: 0xf59e0b }, 50);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D BOMB PANIC · DROP BOMBS (ACTION 1) & KICK THEM!';
    this.addArenaDeck(7.0, 5.0, '#475569', '#334155', 0x0f172a, 10);
    this.addFenceWalls(7.0, 5.0, 0x1e293b);

    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72 });
    const crateGeo = new THREE.BoxGeometry(0.95, 0.95, 0.95);
    const spots: [number, number][] = [
      [-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6], [0, 0], [0, -2.8], [0, 2.8],
    ];
    for (const [cx, cz] of spots) {
      const m = new THREE.Mesh(crateGeo, crateMat);
      m.position.set(cx, 0.48, cz);
      m.castShadow = true;
      this.scene.add(m);
      this.crates.push({ x: cx, z: cz, mesh: m });
    }
  }

  private spawnBomb(x: number, z: number, owner: number): void {
    const g = new THREE.Group();
    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(0.36, 14, 12),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.35, metalness: 0.4 }),
    );
    sphere.position.y = 0.36;
    sphere.castShadow = true;
    const spark = new THREE.Mesh(
      new THREE.SphereGeometry(0.11, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    spark.position.set(0, 0.76, 0);
    g.add(sphere, spark);
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.bombs.push({ x, z, vx: 0, vz: 0, fuse: 2.0, owner, mesh: g });
    this.audio.playWoodTap();
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const p of this.players) {
      if (!p.alive) continue;
      const inp = inputs[p.index];
      this.cd.set(p.index, Math.max(0, (this.cd.get(p.index) ?? 0) - dt));
      this.stepPlayer3D(p, inp, dt, { accel: 28, dashSpeed: 10, jumpVel: 8.8 });
      if (inp?.action1Pressed && (this.cd.get(p.index) ?? 0) <= 0) {
        this.cd.set(p.index, 0.9);
        this.spawnBomb(p.x + p.fx * 0.55, p.z + p.fz * 0.55, p.index);
      }
      this.clampRect3D(p, 6.4, 4.4);
      for (const c of this.crates) {
        const dx = p.x - c.x;
        const dz = p.z - c.z;
        if (Math.abs(dx) < 0.85 && Math.abs(dz) < 0.85) {
          if (Math.abs(dx) > Math.abs(dz)) p.x = c.x + Math.sign(dx || 1) * 0.86;
          else p.z = c.z + Math.sign(dz || 1) * 0.86;
        }
      }
    }

    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.fuse -= dt;
      b.x = THREE.MathUtils.clamp(b.x + b.vx * dt, -6.5, 6.5);
      b.z = THREE.MathUtils.clamp(b.z + b.vz * dt, -4.5, 4.5);
      b.vx *= Math.pow(0.08, dt);
      b.vz *= Math.pow(0.08, dt);
      b.mesh.position.set(b.x, 0, b.z);
      const pulse = 1 + (b.fuse < 0.7 ? Math.sin(this.time * 28) * 0.16 : 0.05);
      b.mesh.scale.setScalar(pulse);

      // Kick bomb when dashed into!
      for (const p of this.players) {
        if (!p.alive) continue;
        const d = Math.hypot(b.x - p.x, b.z - p.z);
        if (d < 0.85 && p.dashTimer > 0) {
          b.vx = p.fx * 11;
          b.vz = p.fz * 11;
        }
      }

      if (b.fuse <= 0) {
        this.scene.remove(b.mesh);
        this.bombs.splice(i, 1);
        this.audio.playExplosion();
        this.addShake(0.35);
        this.bursts.spawn(b.x, 0.5, b.z, 0xf97316, 18, 7.5);
        for (const p of this.players) {
          if (!p.alive || p.hitFlash > 0) continue;
          const dist = Math.hypot(p.x - b.x, p.z - b.z);
          if (dist < 2.6 && p.y < 1.1) {
            p.hp -= 35;
            p.hitFlash = 0.75;
            const ang = Math.atan2(p.z - b.z, p.x - b.x);
            p.vx += Math.cos(ang) * 9.5;
            p.vz += Math.sin(ang) * 9.5;
            if (p.hp <= 0) this.eliminate(p);
          }
        }
      }
    }

    this.resolvePlayerBumps3D(1.0, 5.5);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('HP', 'Wins Bomb Panic!', true, true);
    }
  }
}

// 3. COLOR RUSH 3D
export class ColorRush3D extends BaseParty3DGame {
  private cols = 7;
  private rows = 5;
  private tiles: { owner: number; gold: boolean; mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; x: number; z: number }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0f172a, fog: 0x0f172a, rimColor: 0xa855f7 }, 40);
    this.hudUnit = 'TILES';
    this.banner = '3D COLOR RUSH · CLAIM EXTRUDED TILES & GOLD SQUARES!';
    this.addArenaDeck(7.2, 5.2, '#1e293b', '#0f172a', 0x334155, 7);
    this.addFenceWalls(7.2, 5.2, 0x334155);

    const tileGeo = new THREE.BoxGeometry(1.78, 0.22, 1.72);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = (c - (this.cols - 1) / 2) * 1.92;
        const z = (r - (this.rows - 1) / 2) * 1.86;
        const isGold = (r === 2 && (c === 1 || c === 5 || c === 3));
        const mat = new THREE.MeshStandardMaterial({
          color: isGold ? 0xfacc15 : 0x475569,
          roughness: 0.35,
          metalness: 0.15,
        });
        const mesh = new THREE.Mesh(tileGeo, mat);
        mesh.position.set(x, 0.11, z);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.tiles.push({ owner: -1, gold: isGold, mesh, mat, x, z });
      }
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 34, dashSpeed: 14, jumpVel: 8.5 });
      this.clampRect3D(p, 6.5, 4.5);

      for (const t of this.tiles) {
        if (Math.abs(p.x - t.x) < 0.9 && Math.abs(p.z - t.z) < 0.85 && p.y < 0.6) {
          if (t.owner !== p.index) {
            t.owner = p.index;
            t.mat.color.setHex(pColorNum(this.ctx, p.index));
            t.mesh.position.y = 0.22;
            this.audio.playWoodTap();
            if (p.dashTimer > 0) this.bursts.spawn(t.x, 0.3, t.z, pColorNum(this.ctx, p.index), 4, 3);
          }
        }
      }
    }

    for (const t of this.tiles) {
      t.mesh.position.y = THREE.MathUtils.damp(t.mesh.position.y, 0.11, 10, dt);
    }

    for (const p of this.players) p.score = 0;
    for (const t of this.tiles) {
      if (t.owner >= 0) this.players[t.owner].score += t.gold ? 2 : 1;
    }

    this.resolvePlayerBumps3D(1.0, 7.2);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('TILES', 'Paints the Board!', false);
  }
}

// 4. GRAVITY CHAOS 3D
export class GravityChaos3D extends BaseParty3DGame {
  private stars: { x: number; z: number; mesh: THREE.Mesh }[] = [];
  private starTimer = 0.5;
  private lowGrav = false;
  private windX = 0;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0c1a3e, fog: 0x0c1a3e, rimColor: 0x38bdf8 }, 45);
    this.hudUnit = 'STARS';
    this.banner = '3D GRAVITY CHAOS · RIDE LOW-G WINDS & CATCH STARS!';
    this.addArenaDeck(6.5, 4.6, '#4338ca', '#312e81', 0x38bdf8, 8);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    const cycle = Math.floor(this.time / 7) % 3;
    this.lowGrav = cycle === 1;
    this.windX = cycle === 2 ? Math.sin(this.time * 1.4) * 9 : 0;

    this.starTimer -= dt;
    if (this.starTimer <= 0 && this.stars.length < 7) {
      this.starTimer = 1.1;
      const sx = (Math.random() - 0.5) * 10.5;
      const sz = (Math.random() - 0.5) * 7.4;
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.38, 0),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.6, roughness: 0.2 }),
      );
      mesh.position.set(sx, 0.85, sz);
      this.scene.add(mesh);
      this.stars.push({ x: sx, z: sz, mesh });
    }

    for (const s of this.stars) {
      s.mesh.rotation.y += dt * 3;
      s.mesh.position.y = 0.8 + Math.sin(this.time * 4 + s.x) * 0.2;
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      p.vx += this.windX * dt;
      this.stepPlayer3D(p, inputs[p.index], dt, {
        accel: 30,
        dashSpeed: 13.5,
        jumpVel: this.lowGrav ? 13 : 9.2,
        gravity: this.lowGrav ? 13 : 27,
      });

      for (let i = this.stars.length - 1; i >= 0; i--) {
        const st = this.stars[i];
        if (Math.hypot(p.x - st.x, p.z - st.z) < 0.95) {
          p.score += 1;
          this.scene.remove(st.mesh);
          this.stars.splice(i, 1);
          this.audio.playCoin();
          this.bursts.spawn(st.x, 0.8, st.z, 0xfacc15, 8, 4.5);
        }
      }

      if (Math.abs(p.x) > 6.85 || Math.abs(p.z) > 4.95) this.eliminate(p);
    }

    this.resolvePlayerBumps3D(1.05, 8.2);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('STARS', 'Defies Gravity!', true);
    }
  }
}

// 5. LAVA LAPS 3D
export class LavaLaps3D extends BaseParty3DGame {
  private karts: THREE.Group[] = [];
  private sweeper: THREE.Mesh;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x1a0b09, fog: 0x1a0b09, rimColor: 0xf97316 }, 45);
    this.hudUnit = 'LAPS';
    this.banner = '3D LAVA LAPS · RACE 3 LAPS AROUND THE VOLCANO!';

    const lava = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshBasicMaterial({ color: 0xea580c }),
    );
    lava.rotation.x = -Math.PI / 2;
    lava.position.y = -0.35;
    this.scene.add(lava);

    // Racing circuit deck
    this.addArenaDeck(7.2, 5.2, '#334155', '#1e293b', 0xfbbf24, 6);
    const island = new THREE.Mesh(
      new THREE.CylinderGeometry(2.2, 2.5, 0.9, 18),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.75 }),
    );
    island.position.y = 0.45;
    island.castShadow = true;
    this.scene.add(island);

    // Checkered finish strip on bottom straight
    const finish = new THREE.Mesh(
      new THREE.BoxGeometry(0.45, 0.05, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 }),
    );
    finish.position.set(0, 0.03, 3.6);
    this.scene.add(finish);

    this.sweeper = new THREE.Mesh(
      new THREE.BoxGeometry(6.8, 0.35, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xea580c, emissiveIntensity: 0.8 }),
    );
    this.sweeper.position.y = 0.4;
    this.scene.add(this.sweeper);

    // Replace humanoid visual visibility with composite 3D racing karts!
    const kartSpots: [number, number][] = [[-1.0, 3.1], [-1.8, 4.1], [1.0, 3.1], [1.8, 4.1]];
    this.players.forEach((p, idx) => {
      p.rig.root.visible = false;
      p.x = kartSpots[idx][0];
      p.z = kartSpots[idx][1];
      p.fx = 1;
      p.fz = 0;
      const kart = buildKartRig3D(pColorNum(ctx, p.index), this.shadowTex);
      kart.position.set(p.x, 0, p.z);
      this.scene.add(kart);
      this.karts.push(kart);
    });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.sweeper.rotation.y += dt * 0.85;
    const sweepCos = Math.cos(this.sweeper.rotation.y);
    const sweepSin = Math.sin(this.sweeper.rotation.y);

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      const prevX = p.x;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 34, friction: 0.025, dashSpeed: 15.5, jumpVel: 0 });
      this.clampRect3D(p, 6.6, 4.6);

      // Push off inner volcano core
      const cd = Math.hypot(p.x, p.z);
      if (cd < 2.9 && cd > 0.01) {
        const nx = p.x / cd;
        const nz = p.z / cd;
        p.x = nx * 2.92;
        p.z = nz * 2.92;
        p.vx += nx * 4;
        p.vz += nz * 4;
      }

      // Checkpoints clockwise: 1=Right(+X), 2=Top(-Z), 4=Left(-X), finish cross x>=0 & z>2.2
      if (p.x > 3.5) p.cpMask |= 1;
      if (p.z < -2.4) p.cpMask |= 2;
      if (p.x < -3.5) p.cpMask |= 4;
      if (p.z > 2.2 && prevX < 0 && p.x >= 0 && p.cpMask === 7) {
        p.cpMask = 0;
        p.lap += 1;
        p.score = p.lap;
        this.audio.playGoal();
        this.bursts.spawn(p.x, 0.5, p.z, pColorNum(this.ctx, p.index), 14, 5.5);
        if (p.lap >= 3) {
          this.finishRound('LAPS', 'Takes Checkered Flag!', false);
        }
      }

      // Volcano sweeper bump
      if (p.hitFlash <= 0) {
        const distLine = Math.abs(p.x * sweepSin + p.z * sweepCos);
        const along = Math.abs(p.x * sweepCos - p.z * sweepSin);
        if (distLine < 0.45 && along < 3.4) {
          p.hitFlash = 0.7;
          p.vx *= -0.6;
          p.vz *= -0.6;
          this.audio.playHit();
        }
      }

      const k = this.karts[i];
      k.position.set(p.x, 0, p.z);
      k.rotation.y = p.yaw;
    }

    this.resolvePlayerBumps3D(1.15, 7.5);
    if (this.timeRemaining <= 0) this.finishRound('LAPS', 'Leads Lava Laps!', false);
  }
}

// 6. TINY TANK TACTICS 3D
interface Shell3D {
  x: number; z: number; vx: number; vz: number; owner: number; bounces: number; mesh: THREE.Mesh;
}
export class TinyTankTactics3D extends BaseParty3DGame {
  private tanks: { root: THREE.Group; turret: THREE.Group }[] = [];
  private shells: Shell3D[] = [];
  private fireCd = new Map<number, number>();
  private blocks: { x: number; z: number }[] = [
    { x: -2.6, z: 0 }, { x: 2.6, z: 0 }, { x: 0, z: -2.1 }, { x: 0, z: 2.1 },
  ];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x1a1f2e, fog: 0x1a1f2e, rimColor: 0x38bdf8 }, 55);
    this.hudUnit = 'KOs';
    this.banner = '3D TANK TACTICS · RICOCHET SHELLS OFF WALLS!';
    this.addArenaDeck(7.2, 5.2, '#64748b', '#475569', 0x0f172a, 8);
    this.addFenceWalls(7.2, 5.2, 0x334155);

    const blkMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.65 });
    for (const b of this.blocks) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.85, 1.1), blkMat);
      m.position.set(b.x, 0.425, b.z);
      m.castShadow = true;
      this.scene.add(m);
    }

    for (const p of this.players) {
      p.rig.root.visible = false;
      const t = buildTankRig3D(
        pColorNum(ctx, p.index),
        parseInt(ctx.profiles[p.index].color.darkHex.replace('#', ''), 16),
      );
      t.root.position.set(p.x, 0, p.z);
      this.scene.add(t.root);
      this.tanks.push(t);
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      if (!p.alive) continue;
      const inp = inputs[p.index];
      this.fireCd.set(p.index, Math.max(0, (this.fireCd.get(p.index) ?? 0) - dt));
      this.stepPlayer3D(p, inp, dt, { accel: 26, friction: 0.02, dashSpeed: 10, jumpVel: 0 });
      this.clampRect3D(p, 6.4, 4.4);

      for (const b of this.blocks) {
        const dx = p.x - b.x;
        const dz = p.z - b.z;
        if (Math.abs(dx) < 1.0 && Math.abs(dz) < 1.0) {
          if (Math.abs(dx) > Math.abs(dz)) p.x = b.x + Math.sign(dx || 1) * 1.02;
          else p.z = b.z + Math.sign(dz || 1) * 1.02;
        }
      }

      if (inp?.action1Pressed && (this.fireCd.get(p.index) ?? 0) <= 0) {
        this.fireCd.set(p.index, 0.55);
        const mesh = new THREE.Mesh(
          new THREE.SphereGeometry(0.18, 10, 8),
          new THREE.MeshBasicMaterial({ color: 0xfef08a }),
        );
        const sx = p.x + p.fx * 0.85;
        const sz = p.z + p.fz * 0.85;
        mesh.position.set(sx, 0.44, sz);
        this.scene.add(mesh);
        this.shells.push({ x: sx, z: sz, vx: p.fx * 11, vz: p.fz * 11, owner: p.index, bounces: 2, mesh });
        this.audio.playLaser();
      }

      this.tanks[i].root.position.set(p.x, 0, p.z);
      this.tanks[i].root.rotation.y = p.yaw;
      this.tanks[i].turret.rotation.y = 0;
    }

    for (let i = this.shells.length - 1; i >= 0; i--) {
      const s = this.shells[i];
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      s.mesh.position.set(s.x, 0.44, s.z);

      let remove = false;
      if (Math.abs(s.x) > 6.8) { s.x = Math.sign(s.x) * 6.8; s.vx = -s.vx; s.bounces--; }
      if (Math.abs(s.z) > 4.8) { s.z = Math.sign(s.z) * 4.8; s.vz = -s.vz; s.bounces--; }
      for (const b of this.blocks) {
        if (Math.abs(s.x - b.x) < 0.65 && Math.abs(s.z - b.z) < 0.65) {
          if (Math.abs(s.x - b.x) > Math.abs(s.z - b.z)) s.vx = -s.vx;
          else s.vz = -s.vz;
          s.bounces--;
        }
      }

      for (let pi = 0; pi < this.players.length; pi++) {
        const p = this.players[pi];
        if (!p.alive || (s.owner === p.index && s.bounces === 2)) continue;
        if (Math.hypot(p.x - s.x, p.z - s.z) < 0.72) {
          if (s.owner !== p.index) this.players[s.owner].score += 1;
          this.tanks[pi].root.visible = false;
          this.eliminate(p);
          remove = true;
          break;
        }
      }

      if (remove || s.bounces < 0) {
        this.scene.remove(s.mesh);
        this.shells.splice(i, 1);
      }
    }

    this.resolvePlayerBumps3D(1.15, 5);
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('KOs', 'Commands the Arena!', true);
    }
  }
}

// 7. SLIMEBALL SCRAMBLE 3D
export class SlimeballScramble3D extends BaseParty3DGame {
  private ballMesh: THREE.Mesh;
  private ball = { x: 0, y: 1.5, z: 0, vx: 0, vy: 0, vz: 0, lastTouch: -1 };

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0b1a14, fog: 0x0b1a14, rimColor: 0x4ade80 }, 50);
    this.hudUnit = 'GOALS';
    this.banner = '3D SLIMEBALL · SCORE INTO LEFT OR RIGHT GOALS!';
    this.addArenaDeck(7.4, 5.0, '#16a34a', '#15803d', 0x052e16, 8);
    this.addFenceWalls(7.4, 5.0, 0x166534);

    // Goal arches at -X and +X
    const goalMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3, metalness: 0.5 });
    for (const side of [-1, 1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.25, 3.2), goalMat);
      bar.position.set(side * 7.1, 1.3, 0);
      this.scene.add(bar);
    }

    this.ballMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.62, 18, 14),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.1 }),
    );
    this.ballMesh.castShadow = true;
    this.scene.add(this.ballMesh);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 32, dashSpeed: 14.5, jumpVel: 9.5 });
      this.clampRect3D(p, 6.8, 4.4);

      const dx = this.ball.x - p.x;
      const dz = this.ball.z - p.z;
      const d = Math.hypot(dx, dz);
      if (d < 1.15 && d > 0.01 && Math.abs(this.ball.y - (p.y + 0.6)) < 1.4) {
        const nx = dx / d;
        const nz = dz / d;
        const pow = p.dashTimer > 0 ? 15 : 9.2;
        this.ball.vx = nx * pow + p.vx * 0.4;
        this.ball.vz = nz * pow + p.vz * 0.4;
        this.ball.vy = Math.max(this.ball.vy, 4.8);
        this.ball.lastTouch = p.index;
        this.audio.playBounce();
      }
    }

    this.ball.vy -= 20 * dt;
    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;
    this.ball.z += this.ball.vz * dt;
    if (this.ball.y < 0.62) { this.ball.y = 0.62; this.ball.vy = Math.abs(this.ball.vy) * 0.72; }
    if (Math.abs(this.ball.z) > 4.35) { this.ball.z = Math.sign(this.ball.z) * 4.35; this.ball.vz *= -0.85; }

    if (Math.abs(this.ball.x) > 6.85) {
      if (Math.abs(this.ball.z) < 1.55) {
        if (this.ball.lastTouch >= 0) this.players[this.ball.lastTouch].score += 1;
        this.audio.playGoal();
        this.bursts.spawn(this.ball.x, 1, 0, 0xfacc15, 18, 6.5);
        this.ball.x = 0; this.ball.y = 3.2; this.ball.z = 0;
        this.ball.vx = 0; this.ball.vy = 0; this.ball.vz = 0;
      } else {
        this.ball.x = Math.sign(this.ball.x) * 6.85;
        this.ball.vx *= -0.85;
      }
    }

    this.ballMesh.position.set(this.ball.x, this.ball.y, this.ball.z);
    this.ballMesh.rotation.z -= this.ball.vx * dt * 1.2;
    this.ballMesh.rotation.x += this.ball.vz * dt * 1.2;

    this.resolvePlayerBumps3D(1.05, 7);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('GOALS', 'Wins Slimeball!', false);
  }
}

// 8. HEX DROP 3D
interface HexTile3D {
  x: number; z: number; state: 'solid' | 'cracking' | 'fallen'; timer: number;
  mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial;
}
export class HexDrop3D extends BaseParty3DGame {
  private hexes: HexTile3D[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0f172a, fog: 0x0f172a, rimColor: 0x38bdf8 }, 48);
    this.hudUnit = 'ALIVE';
    this.banner = '3D HEX DROP · KEEP MOVING AS HEXAGONS COLLAPSE!';

    const hexGeo = new THREE.CylinderGeometry(0.95, 0.92, 0.35, 6);
    for (let r = -2; r <= 2; r++) {
      for (let c = -3; c <= 3; c++) {
        const x = c * 1.72 + (Math.abs(r) % 2) * 0.86;
        const z = r * 1.5;
        if (Math.hypot(x * 0.72, z) > 5.0) continue;
        const mat = new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.35, metalness: 0.15 });
        const mesh = new THREE.Mesh(hexGeo, mat);
        mesh.position.set(x, -0.175, z);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.hexes.push({ x, z, state: 'solid', timer: 0.55, mesh, mat });
      }
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const h of this.hexes) {
      if (h.state === 'cracking') {
        h.timer -= dt;
        h.mesh.position.x = h.x + Math.sin(this.time * 40) * 0.04;
        if (h.timer <= 0) h.state = 'fallen';
      } else if (h.state === 'fallen') {
        h.mesh.position.y -= 8 * dt;
        h.mesh.visible = h.mesh.position.y > -5;
      }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 31, dashSpeed: 12.5, jumpVel: 9.8 });

      let groundedOnHex = false;
      for (const h of this.hexes) {
        if (h.state === 'fallen') continue;
        if (Math.hypot(p.x - h.x, p.z - h.z) < 0.96) {
          groundedOnHex = true;
          if (p.y <= 0.15 && h.state === 'solid') {
            h.state = 'cracking';
            h.mat.color.setHex(0xf97316);
          }
        }
      }

      if (!groundedOnHex && p.y <= 0.05) {
        this.eliminate(p);
      } else {
        p.score = Math.round(this.time);
      }
    }

    this.resolvePlayerBumps3D(1.0, 7);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('SEC', 'Conquers Hex Drop!', true);
    }
  }
}

// 9. METEOR DODGE 3D
interface Meteor3D { x: number; y: number; z: number; mesh: THREE.Mesh; ring: THREE.Mesh; }
export class MeteorDodge3D extends BaseParty3DGame {
  private meteors: Meteor3D[] = [];
  private spawnTimer = 0.6;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x160a1e, fog: 0x160a1e, rimColor: 0xef4444 }, 45);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D METEOR DODGE · ESCAPE RED TARGET RINGS!';
    this.addArenaDeck(7.0, 4.9, '#3f3f46', '#27272a', 0xef4444, 7);
    this.addFenceWalls(7.0, 4.9, 0x52525b);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnTimer = Math.max(0.28, 0.72 - this.time * 0.008);
      const mx = (Math.random() - 0.5) * 12;
      const mz = (Math.random() - 0.5) * 8.2;
      const mesh = new THREE.Mesh(
        new THREE.DodecahedronGeometry(0.65, 0),
        new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xdc2626, emissiveIntensity: 0.55, roughness: 0.6 }),
      );
      mesh.position.set(mx, 11, mz);
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(0.65, 0.95, 20),
        new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(mx, 0.04, mz);
      this.scene.add(mesh, ring);
      this.meteors.push({ x: mx, y: 11, z: mz, mesh, ring });
    }

    for (let i = this.meteors.length - 1; i >= 0; i--) {
      const m = this.meteors[i];
      m.y -= 13.5 * dt;
      m.mesh.position.y = m.y;
      m.mesh.rotation.x += dt * 4;
      m.mesh.rotation.y += dt * 3;
      if (m.y <= 0.45) {
        this.scene.remove(m.mesh, m.ring);
        this.meteors.splice(i, 1);
        this.audio.playExplosion();
        this.addShake(0.28);
        this.bursts.spawn(m.x, 0.4, m.z, 0xf97316, 14, 6);
        for (const p of this.players) {
          if (!p.alive || p.hitFlash > 0) continue;
          if (Math.hypot(p.x - m.x, p.z - m.z) < 1.55) {
            p.hp -= 34;
            p.hitFlash = 0.7;
            if (p.hp <= 0) this.eliminate(p);
          }
        }
      }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 33, dashSpeed: 14, jumpVel: 8.5 });
      this.clampRect3D(p, 6.4, 4.3);
    }

    this.resolvePlayerBumps3D(1.0, 7);
    this.syncAllHeroes3D();
    if (this.players.filter((p) => p.alive).length <= 1 || this.timeRemaining <= 0) {
      this.finishRound('HP', 'Survives the Meteor Storm!', true, true);
    }
  }
}

// 10. CRYSTAL HEIST 3D
export class CrystalHeist3D extends BaseParty3DGame {
  private gems: { x: number; z: number; mesh: THREE.Mesh }[] = [];
  private carry = new Map<number, number>();
  private spawnCd = 0.4;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x110e24, fog: 0x110e24, rimColor: 0xc084fc }, 48);
    this.hudUnit = 'GEMS';
    this.banner = '3D CRYSTAL HEIST · HAUL GEMS BACK TO YOUR VAULT!';
    this.addArenaDeck(7.2, 5.2, '#312e81', '#1e1b4b', 0x6d28d9, 8);
    this.addFenceWalls(7.2, 5.2, 0x4c1d95);

    const vaultSpots: [number, number][] = [[-5.6, 3.8], [5.6, 3.8], [5.6, -3.8], [-5.6, -3.8]];
    this.players.forEach((p, idx) => {
      const [vx, vz] = vaultSpots[idx % 4];
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 1.15, 0.14, 18),
        new THREE.MeshStandardMaterial({ color: pColorNum(ctx, p.index), roughness: 0.3 }),
      );
      pad.position.set(vx, 0.07, vz);
      this.scene.add(pad);
    });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.spawnCd -= dt;
    if (this.spawnCd <= 0 && this.gems.length < 7) {
      this.spawnCd = 1.05;
      const gx = (Math.random() - 0.5) * 6.5;
      const gz = (Math.random() - 0.5) * 4.5;
      const mesh = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.42, 0),
        new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.65, roughness: 0.15 }),
      );
      mesh.position.set(gx, 0.65, gz);
      this.scene.add(mesh);
      this.gems.push({ x: gx, z: gz, mesh });
    }

    for (const g of this.gems) g.mesh.rotation.y += dt * 3.2;

    const vaultSpots: [number, number][] = [[-5.6, 3.8], [5.6, 3.8], [5.6, -3.8], [-5.6, -3.8]];
    for (let pi = 0; pi < this.players.length; pi++) {
      const p = this.players[pi];
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 31, dashSpeed: 13.5, jumpVel: 8.5 });
      this.clampRect3D(p, 6.6, 4.6);

      const carried = this.carry.get(p.index) ?? 0;
      if (carried < 3) {
        for (let i = this.gems.length - 1; i >= 0; i--) {
          const gm = this.gems[i];
          if (Math.hypot(p.x - gm.x, p.z - gm.z) < 0.9) {
            this.scene.remove(gm.mesh);
            this.gems.splice(i, 1);
            this.carry.set(p.index, carried + 1);
            this.audio.playCoin();
            break;
          }
        }
      }

      const [vx, vz] = vaultSpots[pi % 4];
      if ((this.carry.get(p.index) ?? 0) > 0 && Math.hypot(p.x - vx, p.z - vz) < 1.25) {
        const drop = this.carry.get(p.index) ?? 0;
        p.score += drop;
        this.carry.set(p.index, 0);
        this.audio.playGoal();
        this.bursts.spawn(vx, 0.6, vz, pColorNum(this.ctx, p.index), 12, 5);
      }
    }

    this.resolvePlayerBumps3D(1.05, 7);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('GEMS', 'Wins the Crystal Heist!', false);
  }
}

// 11. LASER TAG 3D
interface LaserBolt3D { x: number; z: number; vx: number; vz: number; owner: number; bounces: number; mesh: THREE.Mesh; }
export class LaserTag3D extends BaseParty3DGame {
  private bolts: LaserBolt3D[] = [];
  private cd = new Map<number, number>();
  private pillars: [number, number][] = [[-2.5, -1.6], [2.5, -1.6], [-2.5, 1.6], [2.5, 1.6]];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x090d1a, fog: 0x090d1a, rimColor: 0x22d3ee }, 45);
    this.hudUnit = 'TAGS';
    this.banner = '3D LASER TAG · SHOOT WITH ACTION 1 · BOUNCE LASERS!';
    this.addArenaDeck(7.2, 5.2, '#0f172a', '#1e293b', 0x22d3ee, 8);
    this.addFenceWalls(7.2, 5.2, 0x0891b2);

    const pMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.45, roughness: 0.25 });
    for (const [px, pz] of this.pillars) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.2, 0.95), pMat);
      m.position.set(px, 0.6, pz);
      m.castShadow = true;
      this.scene.add(m);
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const p of this.players) {
      const inp = inputs[p.index];
      this.cd.set(p.index, Math.max(0, (this.cd.get(p.index) ?? 0) - dt));
      this.stepPlayer3D(p, inp, dt, { accel: 33, dashSpeed: 0, jumpVel: 9.2 });
      this.clampRect3D(p, 6.5, 4.5);

      for (const [px, pz] of this.pillars) {
        const dx = p.x - px;
        const dz = p.z - pz;
        if (Math.abs(dx) < 0.92 && Math.abs(dz) < 0.92) {
          if (Math.abs(dx) > Math.abs(dz)) p.x = px + Math.sign(dx || 1) * 0.94;
          else p.z = pz + Math.sign(dz || 1) * 0.94;
        }
      }

      if (inp?.action1Pressed && (this.cd.get(p.index) ?? 0) <= 0) {
        this.cd.set(p.index, 0.42);
        const col = pColorNum(this.ctx, p.index);
        const mesh = new THREE.Mesh(
          new THREE.BoxGeometry(0.55, 0.14, 0.14),
          new THREE.MeshBasicMaterial({ color: col }),
        );
        mesh.rotation.y = p.yaw;
        const bx = p.x + p.fx * 0.7;
        const bz = p.z + p.fz * 0.7;
        mesh.position.set(bx, 0.55, bz);
        this.scene.add(mesh);
        this.bolts.push({ x: bx, z: bz, vx: p.fx * 14, vz: p.fz * 14, owner: p.index, bounces: 1, mesh });
        this.audio.playLaser();
      }
    }

    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i];
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, 0.55, b.z);
      b.mesh.rotation.y = Math.atan2(-b.vz, b.vx);

      let dead = false;
      if (Math.abs(b.x) > 6.8) { b.x = Math.sign(b.x) * 6.8; b.vx = -b.vx; b.bounces--; }
      if (Math.abs(b.z) > 4.8) { b.z = Math.sign(b.z) * 4.8; b.vz = -b.vz; b.bounces--; }
      for (const [px, pz] of this.pillars) {
        if (Math.abs(b.x - px) < 0.56 && Math.abs(b.z - pz) < 0.56) { dead = true; break; }
      }

      for (const p of this.players) {
        if (p.index === b.owner || p.hitFlash > 0) continue;
        if (Math.hypot(p.x - b.x, p.z - b.z) < 0.68 && p.y < 0.85) {
          this.players[b.owner].score += 1;
          p.hitFlash = 0.75;
          p.stunTimer = 0.3;
          this.audio.playHit();
          this.bursts.spawn(p.x, 0.6, p.z, pColorNum(this.ctx, b.owner), 10, 5);
          dead = true;
          break;
        }
      }

      if (dead || b.bounces < 0) {
        this.scene.remove(b.mesh);
        this.bolts.splice(i, 1);
      }
    }

    this.resolvePlayerBumps3D(1.0, 5.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('TAGS', 'Wins 3D Laser Tag!', false);
  }
}
