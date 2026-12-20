import * as THREE from 'three';
import { GameContext } from '../../engine/gameInterface';
import { PlayerInputState, RoundResult } from '../../types';
import { BaseParty3DGame, PartyPlayer3D } from './Party3DBase';

function pColorHex(ctx: GameContext, idx: number): number {
  return parseInt(ctx.profiles[idx].color.hex.replace('#', ''), 16);
}

// 22. TREASURE TROUBLE 3D — Cursed Temple Heist
export class TreasureTrouble3D extends BaseParty3DGame {
  private gems: { x: number; z: number; val: number; mesh: THREE.Mesh }[] = [];
  private boulders: { x: number; z: number; vx: number; vz: number; mesh: THREE.Mesh }[] = [];
  private traps: { x: number; z: number; owner: number; life: number; mesh: THREE.Mesh }[] = [];
  private trapCds = [0, 0, 0, 0];
  private spawnCd = 0.5;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x1c140d, fog: 0x1c140d, rimColor: 0xfacc15 }, 50);
    this.hudUnit = 'GOLD';
    this.banner = '3D TEMPLE HEIST · GRAB GEMS, STEAL & DODGE BOULDERS!';
    this.addArenaDeck(6.6, 4.6, '#57534e', '#44403c', 0xd97706, 8);
    this.addFenceWalls(6.6, 4.6, 0x78350f);

    const bGeo = new THREE.DodecahedronGeometry(0.62, 0);
    const bMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.8 });
    for (let i = 0; i < 2; i++) {
      const m = new THREE.Mesh(bGeo, bMat);
      m.castShadow = true;
      this.scene.add(m);
      this.boulders.push({
        x: i === 0 ? -3.5 : 3.5,
        z: i === 0 ? -1.8 : 1.8,
        vx: i === 0 ? 4.4 : -4.4,
        vz: i === 0 ? 3.2 : -3.2,
        mesh: m,
      });
    }
    for (let i = 0; i < 8; i++) this.spawnGem();
  }

  private spawnGem(): void {
    const val = Math.random() < 0.25 ? 3 : 1;
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(val > 1 ? 0.36 : 0.26, 0),
      new THREE.MeshStandardMaterial({
        color: val > 1 ? 0x10b981 : 0xfacc15,
        emissive: val > 1 ? 0x059669 : 0xca8a04,
        emissiveIntensity: 0.45,
        roughness: 0.2,
      }),
    );
    const x = (Math.random() - 0.5) * 11.2;
    const z = (Math.random() - 0.5) * 7.6;
    m.position.set(x, 0.42, z);
    m.castShadow = true;
    this.scene.add(m);
    this.gems.push({ x, z, val, mesh: m });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.spawnCd -= dt;
    if (this.spawnCd <= 0 && this.gems.length < 11) {
      this.spawnCd = 1.1;
      this.spawnGem();
    }

    for (const b of this.boulders) {
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (Math.abs(b.x) > 5.8) { b.x = Math.sign(b.x) * 5.8; b.vx *= -1; }
      if (Math.abs(b.z) > 3.8) { b.z = Math.sign(b.z) * 3.8; b.vz *= -1; }
      b.mesh.position.set(b.x, 0.62, b.z);
      b.mesh.rotation.x += dt * 4;
      b.mesh.rotation.z -= dt * 3;
    }

    for (let i = this.traps.length - 1; i >= 0; i--) {
      const t = this.traps[i];
      t.life -= dt;
      t.mesh.rotation.y += dt * 3;
      if (t.life <= 0) {
        this.scene.remove(t.mesh);
        this.traps.splice(i, 1);
      }
    }

    for (const p of this.players) {
      const inp = inputs[p.index];
      this.stepPlayer3D(p, inp, dt, {
        accel: 32,
        dashSpeed: 14,
        jumpVel: 0,
        onDash: () => {
          for (const other of this.players) {
            if (other === p || other.hitFlash > 0) continue;
            if (Math.hypot(other.x - p.x, other.z - p.z) < 1.6) {
              const steal = Math.min(2, other.score);
              other.score -= steal;
              p.score += steal;
              other.hitFlash = 0.6;
              this.audio.playCoin();
              this.bursts.spawn(other.x, 0.7, other.z, 0xfacc15, 10, 4);
            }
          }
        },
      });
      this.trapCds[p.index] = Math.max(0, this.trapCds[p.index] - dt);
      if (inp?.action2Pressed && this.trapCds[p.index] <= 0) {
        this.trapCds[p.index] = 2.2;
        const tm = new THREE.Mesh(
          new THREE.ConeGeometry(0.45, 0.35, 6),
          new THREE.MeshStandardMaterial({ color: pColorHex(this.ctx, p.index), emissive: 0x991b1b, emissiveIntensity: 0.4 }),
        );
        tm.position.set(p.x, 0.18, p.z);
        this.scene.add(tm);
        this.traps.push({ x: p.x, z: p.z, owner: p.index, life: 7, mesh: tm });
        this.audio.playWoodTap();
      }
      this.clampRect3D(p, 6.0, 4.0);

      for (let i = this.gems.length - 1; i >= 0; i--) {
        const g = this.gems[i];
        if (Math.hypot(p.x - g.x, p.z - g.z) < 0.95) {
          p.score += g.val;
          this.audio.playCoin();
          this.bursts.spawn(g.x, 0.4, g.z, g.val > 1 ? 0x10b981 : 0xfacc15, 8, 3.5);
          this.scene.remove(g.mesh);
          this.gems.splice(i, 1);
        }
      }
      for (const b of this.boulders) {
        if (p.hitFlash <= 0 && Math.hypot(p.x - b.x, p.z - b.z) < 1.05) {
          p.hitFlash = 0.85;
          p.stunTimer = 0.45;
          p.score = Math.max(0, p.score - 2);
          p.vx = b.vx * 1.4;
          p.vz = b.vz * 1.4;
          this.audio.playHit();
          this.addShake(0.25);
        }
      }
      for (let i = this.traps.length - 1; i >= 0; i--) {
        const t = this.traps[i];
        if (t.owner !== p.index && Math.hypot(p.x - t.x, p.z - t.z) < 0.85) {
          p.stunTimer = 0.9;
          p.score = Math.max(0, p.score - 1);
          this.players[t.owner].score += 1;
          this.audio.playHit();
          this.scene.remove(t.mesh);
          this.traps.splice(i, 1);
        }
      }
    }

    for (const g of this.gems) {
      g.mesh.rotation.y += dt * 2.5;
      g.mesh.position.y = 0.42 + Math.sin(this.time * 4 + g.x) * 0.08;
    }
    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('GOLD', 'Wins the Temple Heist!', false);
  }
}

// 23. PIZZA PANIC 3D — Co-op Kitchen Delivery
type PizzaStage = 'dough' | 'sauced' | 'cheesy' | 'baked';
export class PizzaPanic3D extends BaseParty3DGame {
  private holdings: (PizzaStage | 'raw_tomato' | 'cheese' | null)[] = [];
  private holdMeshes: THREE.Mesh[] = [];
  private ovenStage: { ready: boolean; timer: number; mesh: THREE.Mesh }[] = [];
  private teamPizzas = 0;
  private targetPizzas = 6;

  private stations: { kind: string; x: number; z: number; color: number }[] = [
    { kind: 'dough', x: -4.2, z: -3.2, color: 0xfde68a },
    { kind: 'tomato', x: -1.4, z: -3.2, color: 0xef4444 },
    { kind: 'cheese', x: 1.4, z: -3.2, color: 0xfacc15 },
    { kind: 'oven0', x: 4.4, z: -2.0, color: 0xf97316 },
    { kind: 'oven1', x: 4.4, z: 1.5, color: 0xf97316 },
    { kind: 'serve', x: 0, z: 3.3, color: 0x22c55e },
  ];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x2a1810, fog: 0x2a1810, rimColor: 0xfb923c }, 60);
    this.hudUnit = 'PIES';
    this.banner = '3D PIZZA CO-OP · GRAB DOUGH -> TOMATO -> CHEESE -> OVEN -> SERVE!';
    this.addArenaDeck(6.5, 4.5, '#fef3c7', '#fde68a', 0xb45309, 8);
    this.addFenceWalls(6.5, 4.5, 0x92400e);

    for (const st of this.stations) {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(st.kind === 'serve' ? 3.2 : 1.7, 0.72, 1.25),
        new THREE.MeshStandardMaterial({ color: st.color, roughness: 0.35 }),
      );
      box.position.set(st.x, 0.36, st.z);
      box.castShadow = true;
      this.scene.add(box);
    }

    for (let i = 0; i < 2; i++) {
      const pm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.45, 0.48, 0.14, 14),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0x000000 }),
      );
      pm.position.set(4.4, 0.85, i === 0 ? -2.0 : 1.5);
      pm.visible = false;
      this.scene.add(pm);
      this.ovenStage.push({ ready: false, timer: 0, mesh: pm });
    }

    for (const p of this.players) {
      this.holdings.push(null);
      const hm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.3, 0.12, 12),
        new THREE.MeshStandardMaterial({ color: 0xfde68a }),
      );
      hm.visible = false;
      this.scene.add(hm);
      this.holdMeshes[p.index] = hm;
    }
  }

  private itemColor(it: string | null): number {
    if (it === 'dough') return 0xfde68a;
    if (it === 'raw_tomato' || it === 'sauced') return 0xef4444;
    if (it === 'cheese' || it === 'cheesy') return 0xfacc15;
    if (it === 'baked') return 0xea580c;
    return 0xffffff;
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (let i = 0; i < this.ovenStage.length; i++) {
      const ov = this.ovenStage[i];
      if (ov.timer > 0) {
        ov.timer -= dt;
        if (ov.timer <= 0) {
          ov.ready = true;
          (ov.mesh.material as THREE.MeshStandardMaterial).color.setHex(0xea580c);
          (ov.mesh.material as THREE.MeshStandardMaterial).emissive.setHex(0xb45309);
          this.audio.playPowerup();
        }
      }
    }

    for (const p of this.players) {
      const inp = inputs[p.index];
      // Action2 is Dash, Action1 is Grab/Use
      const useInput: PlayerInputState = {
        moveX: inp?.moveX ?? 0,
        moveY: inp?.moveY ?? 0,
        action1Pressed: !!inp?.action2Pressed,
        action1Held: !!inp?.action2Held,
        action2Pressed: false,
        action2Held: false,
      };
      this.stepPlayer3D(p, useInput, dt, { accel: 34, dashSpeed: 13.5, jumpVel: 0 });
      this.clampRect3D(p, 5.9, 4.0);

      if (inp?.action1Pressed) {
        // Find nearest station
        let best = this.stations[0];
        let bestD = 99;
        for (const s of this.stations) {
          const d = Math.hypot(p.x - s.x, p.z - s.z);
          if (d < bestD) { bestD = d; best = s; }
        }
        if (bestD < 2.1) {
          const held = this.holdings[p.index];
          if (best.kind === 'dough' && !held) {
            this.holdings[p.index] = 'dough';
            this.audio.playWoodTap();
          } else if (best.kind === 'tomato') {
            if (held === 'dough') { this.holdings[p.index] = 'sauced'; p.score += 1; this.audio.playPaintSplash(); }
          } else if (best.kind === 'cheese') {
            if (held === 'sauced') { this.holdings[p.index] = 'cheesy'; p.score += 1; this.audio.playCoin(); }
          } else if (best.kind.startsWith('oven')) {
            const ovIdx = best.kind === 'oven0' ? 0 : 1;
            const ov = this.ovenStage[ovIdx];
            if (held === 'cheesy' && !ov.mesh.visible) {
              this.holdings[p.index] = null;
              ov.mesh.visible = true;
              ov.ready = false;
              ov.timer = 1.6;
              (ov.mesh.material as THREE.MeshStandardMaterial).color.setHex(0xfacc15);
              this.audio.playBombPlace();
            } else if (!held && ov.ready) {
              ov.mesh.visible = false;
              ov.ready = false;
              this.holdings[p.index] = 'baked';
              this.audio.playPowerup();
            }
          } else if (best.kind === 'serve' && held === 'baked') {
            this.holdings[p.index] = null;
            p.score += 5;
            this.teamPizzas++;
            this.audio.playGoal();
            this.bursts.spawn(0, 0.9, 3.3, 0x22c55e, 14, 5);
            this.banner = `SERVED ${this.teamPizzas} / ${this.targetPizzas} PIZZAS!`;
            this.bannerTimer = 1.8;
          }
        }
      }

      const hm = this.holdMeshes[p.index];
      const h = this.holdings[p.index];
      if (h) {
        hm.visible = true;
        hm.position.set(p.x, 1.38, p.z);
        (hm.material as THREE.MeshStandardMaterial).color.setHex(this.itemColor(h));
      } else {
        hm.visible = false;
      }
    }

    this.resolvePlayerBumps3D(1.0, 5.5);
    this.syncAllHeroes3D();

    if (this.teamPizzas >= this.targetPizzas || this.timeRemaining <= 0) {
      const won = this.teamPizzas >= this.targetPizzas;
      this.finishRound('PTS', won ? 'Kitchen Co-Op Victory!' : 'Shift Over!', false);
      if (this.result) {
        const res: RoundResult = { ...this.result, isCoopWin: won };
        this.result = res;
      }
    }
  }
}

// 24. BUG BASH 3D — Garden Beetle Survival
export class BugBash3D extends BaseParty3DGame {
  private bugs: { x: number; z: number; vx: number; vz: number; big: boolean; mesh: THREE.Mesh }[] = [];
  private waveRings: { mesh: THREE.Mesh; life: number }[] = [];
  private spawnCd = 0.6;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0f2918, fog: 0x0f2918, rimColor: 0x4ade80 }, 50);
    this.hudUnit = 'BUGS';
    this.banner = '3D BUG BASH · SLASH SWARMS WITH ACTION 1!';
    this.addArenaDeck(6.6, 4.6, '#22c55e', '#16a34a', 0x14532d, 8);
    this.addFenceWalls(6.6, 4.6, 0x713f12);

    const capMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.35 });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.5 });
    for (const [mx, mz] of [[-3.2, -2.1], [3.2, -2.1], [-3.2, 2.1], [3.2, 2.1]]) {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.55, 8), stemMat);
      stem.position.set(mx, 0.28, mz);
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.35, 10), capMat);
      cap.position.set(mx, 0.62, mz);
      this.scene.add(stem, cap);
    }
  }

  private spawnBug(): void {
    const big = Math.random() < 0.25;
    const edge = Math.floor(Math.random() * 4);
    const x = edge === 0 ? -6.2 : edge === 1 ? 6.2 : (Math.random() - 0.5) * 11;
    const z = edge === 2 ? -4.2 : edge === 3 ? 4.2 : (Math.random() - 0.5) * 7;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(big ? 0.42 : 0.28, 10, 8),
      new THREE.MeshStandardMaterial({ color: big ? 0xa855f7 : 0x1e293b, roughness: 0.35 }),
    );
    mesh.scale.set(1.2, 0.75, 1.0);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.bugs.push({ x, z, vx: 0, vz: 0, big, mesh });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.spawnCd -= dt;
    if (this.spawnCd <= 0 && this.bugs.length < 16) {
      this.spawnCd = 0.75;
      this.spawnBug();
    }

    for (let i = this.waveRings.length - 1; i >= 0; i--) {
      const w = this.waveRings[i];
      w.life -= dt;
      w.mesh.scale.addScalar(dt * 8.5);
      if (w.life <= 0) { this.scene.remove(w.mesh); this.waveRings.splice(i, 1); }
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      const inp = inputs[p.index];
      this.stepPlayer3D(p, inp, dt, { accel: 33, dashSpeed: 0, jumpVel: 9.2 });
      this.clampRect3D(p, 6.1, 4.1);

      if (inp?.action1Pressed && p.dashCd <= 0) {
        p.dashCd = 0.42;
        this.audio.playLaser();
        const ring = new THREE.Mesh(
          new THREE.TorusGeometry(0.45, 0.08, 6, 18),
          new THREE.MeshBasicMaterial({ color: pColorHex(this.ctx, p.index) }),
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.set(p.x, 0.25, p.z);
        this.scene.add(ring);
        this.waveRings.push({ mesh: ring, life: 0.28 });

        for (let i = this.bugs.length - 1; i >= 0; i--) {
          const b = this.bugs[i];
          if (Math.hypot(b.x - p.x, b.z - p.z) < 2.15) {
            p.score += b.big ? 3 : 1;
            this.bursts.spawn(b.x, 0.3, b.z, b.big ? 0xa855f7 : 0x4ade80, 9, 4);
            this.audio.playCoin();
            this.scene.remove(b.mesh);
            this.bugs.splice(i, 1);
          }
        }
      }
    }

    for (const b of this.bugs) {
      let target: PartyPlayer3D | null = null;
      let bd = 99;
      for (const p of this.players) {
        if (!p.alive) continue;
        const d = Math.hypot(p.x - b.x, p.z - b.z);
        if (d < bd) { bd = d; target = p; }
      }
      if (target && bd > 0.05) {
        const sp = b.big ? 3.2 : 4.2;
        b.vx = ((target.x - b.x) / bd) * sp;
        b.vz = ((target.z - b.z) / bd) * sp;
      }
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.mesh.position.set(b.x, 0.26, b.z);
      b.mesh.rotation.y = Math.atan2(-b.vz, b.vx);

      if (target && target.y < 0.45 && target.hitFlash <= 0 && Math.hypot(target.x - b.x, target.z - b.z) < 0.72) {
        target.hitFlash = 0.7;
        target.hp -= 18;
        this.audio.playHit();
        if (target.hp <= 0) this.eliminate(target);
      }
    }

    this.resolvePlayerBumps3D(1.0, 5.5);
    this.syncAllHeroes3D();
    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1 || this.timeRemaining <= 0) this.finishRound('BUGS', 'Squashed the Bug Swarm!', false);
  }
}

// 25. MAGNET MAYHEM 3D — Polarity Brawl
export class MagnetMayhem3D extends BaseParty3DGame {
  private orbs: { x: number; z: number; vx: number; vz: number; gold: boolean; mesh: THREE.Mesh }[] = [];
  private coil: THREE.Mesh;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0f172a, fog: 0x0f172a, rimColor: 0x38bdf8 }, 48);
    this.hudUnit = 'CORES';
    this.banner = '3D MAGNET MAYHEM · PULL CORES (ACT1) OR SHOCKWAVE RIVALS (ACT2)!';
    this.addArenaDeck(6.6, 4.6, '#1e293b', '#0f172a', 0x38bdf8, 8);
    this.addFenceWalls(6.6, 4.6, 0x334155);

    this.coil = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.65, 1.35, 12),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, metalness: 0.7 }),
    );
    this.coil.position.y = 0.68;
    this.coil.castShadow = true;
    this.scene.add(this.coil);

    for (let i = 0; i < 12; i++) this.spawnOrb();
  }

  private spawnOrb(): void {
    const gold = Math.random() < 0.25;
    const mesh = new THREE.Mesh(
      new THREE.IcosahedronGeometry(gold ? 0.34 : 0.25, 0),
      new THREE.MeshStandardMaterial({
        color: gold ? 0xfacc15 : 0x94a3b8,
        metalness: 0.85,
        roughness: 0.15,
        emissive: gold ? 0xb45309 : 0x1e40af,
        emissiveIntensity: 0.35,
      }),
    );
    const a = Math.random() * Math.PI * 2;
    const r = 1.8 + Math.random() * 2.8;
    const x = Math.cos(a) * r;
    const z = Math.sin(a) * (r * 0.7);
    mesh.position.set(x, 0.35, z);
    this.scene.add(mesh);
    this.orbs.push({ x, z, vx: 0, vz: 0, gold, mesh });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.coil.rotation.y += dt * 2.2;
    while (this.orbs.length < 12) this.spawnOrb();

    for (const p of this.players) {
      const inp = inputs[p.index];
      this.stepPlayer3D(p, inp, dt, { accel: 32, dashSpeed: 0, jumpVel: 0 });
      this.clampRect3D(p, 6.0, 4.0);

      // Push out of center coil
      const dc = Math.hypot(p.x, p.z);
      if (dc < 1.1 && dc > 0.01) {
        p.x = (p.x / dc) * 1.12;
        p.z = (p.z / dc) * 1.12;
      }

      // Action 1 held = Magnetic Attract
      if (inp?.action1Held) {
        for (const o of this.orbs) {
          const dx = p.x - o.x;
          const dz = p.z - o.z;
          const d = Math.hypot(dx, dz);
          if (d < 4.5 && d > 0.1) {
            o.vx += (dx / d) * 16 * dt;
            o.vz += (dz / d) * 16 * dt;
          }
        }
      }

      // Action 2 pressed = Repel Shockwave
      if (inp?.action2Pressed && p.dashCd <= 0) {
        p.dashCd = 0.85;
        this.audio.playLaser();
        this.bursts.spawn(p.x, 0.4, p.z, 0x38bdf8, 12, 6);
        for (const other of this.players) {
          if (other === p) continue;
          const dx = other.x - p.x;
          const dz = other.z - p.z;
          const d = Math.hypot(dx, dz);
          if (d < 3.0 && d > 0.05) {
            other.vx += (dx / d) * 13;
            other.vz += (dz / d) * 13;
            other.stunTimer = 0.35;
          }
        }
      }
    }

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.vx *= Math.pow(0.25, dt);
      o.vz *= Math.pow(0.25, dt);
      o.x += o.vx * dt;
      o.z += o.vz * dt;
      o.mesh.position.set(o.x, 0.35, o.z);
      o.mesh.rotation.y += dt * 3;
      for (const p of this.players) {
        if (Math.hypot(p.x - o.x, p.z - o.z) < 0.9) {
          p.score += o.gold ? 3 : 1;
          this.audio.playCoin();
          this.scene.remove(o.mesh);
          this.orbs.splice(i, 1);
          break;
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 7);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('CORES', 'Mastered Polarity!', false);
  }
}

// 26. GHOST GRAB 3D — Mansion Hide & Seek
export class GhostGrab3D extends BaseParty3DGame {
  private seekerIdx = 0;
  private roleTimer = 15;
  private coneMesh: THREE.Mesh;
  private props: { x: number; z: number; w: number; d: number }[] = [
    { x: -3.2, z: -2.0, w: 1.6, d: 0.9 },
    { x: 3.2, z: -2.0, w: 1.6, d: 0.9 },
    { x: -3.2, z: 2.0, w: 1.6, d: 0.9 },
    { x: 3.2, z: 2.0, w: 1.6, d: 0.9 },
    { x: 0, z: 0, w: 1.5, d: 1.5 },
  ];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x0b0718, fog: 0x0b0718, rimColor: 0xc084fc }, 50);
    this.hudUnit = 'PTS';
    this.banner = '3D GHOST GRAB · SEEKER HUNTS WITH FLASHLIGHT BEAM!';
    this.addArenaDeck(6.6, 4.6, '#312e81', '#1e1b4b', 0x7e22ce, 8);
    this.addFenceWalls(6.6, 4.6, 0x4c1d95);

    const pMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.7 });
    for (const pr of this.props) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(pr.w, 1.0, pr.d), pMat);
      m.position.set(pr.x, 0.5, pr.z);
      m.castShadow = true;
      this.scene.add(m);
    }

    const coneGeo = new THREE.ConeGeometry(1.5, 4.4, 16, 1, true);
    coneGeo.translate(0, -2.2, 0);
    coneGeo.rotateX(Math.PI / 2);
    coneGeo.rotateY(Math.PI / 2);
    this.coneMesh = new THREE.Mesh(
      coneGeo,
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.34, side: THREE.DoubleSide }),
    );
    this.coneMesh.position.y = 0.55;
    this.scene.add(this.coneMesh);
    this.players[0].crown = true;
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.roleTimer -= dt;
    if (this.roleTimer <= 0) {
      this.roleTimer = 15;
      this.players[this.seekerIdx].crown = false;
      this.seekerIdx = (this.seekerIdx + 1) % this.players.length;
      this.players[this.seekerIdx].crown = true;
      this.banner = `${this.ctx.profiles[this.seekerIdx].color.label} IS NOW THE SEEKER!`;
      this.bannerTimer = 2.0;
      this.audio.playPowerup();
    }

    const seeker = this.players[this.seekerIdx];
    this.coneMesh.position.set(seeker.x, 0.55, seeker.z);
    this.coneMesh.rotation.y = seeker.yaw - Math.PI / 2;

    for (const p of this.players) {
      const isSeeker = p.index === this.seekerIdx;
      const inp = inputs[p.index];
      this.stepPlayer3D(p, inp, dt, { accel: isSeeker ? 35 : 31, dashSpeed: 13.5, jumpVel: 0 });
      this.clampRect3D(p, 6.0, 4.0);

      for (const pr of this.props) {
        const hw = pr.w * 0.5 + 0.42;
        const hd = pr.d * 0.5 + 0.42;
        const dx = p.x - pr.x;
        const dz = p.z - pr.z;
        if (Math.abs(dx) < hw && Math.abs(dz) < hd) {
          if (hw - Math.abs(dx) < hd - Math.abs(dz)) p.x = pr.x + Math.sign(dx || 1) * hw;
          else p.z = pr.z + Math.sign(dz || 1) * hd;
        }
      }

      if (!isSeeker) {
        p.score += dt * 1.4;
        const dx = p.x - seeker.x;
        const dz = p.z - seeker.z;
        const dist = Math.hypot(dx, dz);
        if (p.hitFlash <= 0 && dist < 4.0 && dist > 0.05) {
          const dot = (dx * seeker.fx + dz * seeker.fz) / dist;
          if (dot > 0.8 && seeker.dashTimer > 0 || dist < 1.35) {
            p.hitFlash = 2.2;
            p.stunTimer = 0.8;
            seeker.score += 12;
            this.audio.playHit();
            this.bursts.spawn(p.x, 0.6, p.z, 0xfef08a, 12, 5);
          }
        }
      }
    }

    this.resolvePlayerBumps3D(1.0, 6);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('PTS', 'Haunted the Mansion!', false);
  }
}

// 27. WACKY WORKSHOP 3D — Conveyor Crate Delivery
export class WackyWorkshop3D extends BaseParty3DGame {
  private crates: { x: number; z: number; carrier: number; gold: boolean; mesh: THREE.Mesh }[] = [];
  private beltOffset = 0;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x1e293b, fog: 0x1e293b, rimColor: 0xf59e0b }, 50);
    this.hudUnit = 'TOYS';
    this.banner = '3D WORKSHOP · GRAB CRATES OFF THE BELT TO TOP/BOTTOM BAYS!';
    this.addArenaDeck(6.6, 4.6, '#475569', '#334155', 0xf59e0b, 8);
    this.addFenceWalls(6.6, 4.6, 0x1e293b);

    const belt = new THREE.Mesh(
      new THREE.BoxGeometry(12.2, 0.14, 1.5),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 }),
    );
    belt.position.set(0, 0.07, 0);
    this.scene.add(belt);

    const bayMat = new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x15803d, emissiveIntensity: 0.4 });
    for (const bz of [-3.6, 3.6]) {
      const bay = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.18, 1.0), bayMat);
      bay.position.set(0, 0.09, bz);
      this.scene.add(bay);
    }
    for (let i = 0; i < 6; i++) this.spawnCrate(-5 + i * 2);
  }

  private spawnCrate(x = -5.8): void {
    const gold = Math.random() < 0.25;
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.65, 0.65),
      new THREE.MeshStandardMaterial({ color: gold ? 0xfacc15 : 0xf97316, roughness: 0.35 }),
    );
    mesh.position.set(x, 0.45, 0);
    mesh.castShadow = true;
    this.scene.add(mesh);
    this.crates.push({ x, z: 0, carrier: -1, gold, mesh });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.beltOffset += dt;
    while (this.crates.length < 7) this.spawnCrate(-5.8);

    for (const p of this.players) {
      const inp = inputs[p.index];
      this.stepPlayer3D(p, inp, dt, { accel: 33, dashSpeed: 13, jumpVel: 0 });
      this.clampRect3D(p, 6.0, 4.0);
      if (Math.abs(p.z) < 0.75) p.x += dt * 1.9;

      if (inp?.action1Pressed) {
        const held = this.crates.find((c) => c.carrier === p.index);
        if (held) {
          held.carrier = -1;
          held.x = p.x;
          held.z = p.z;
          this.audio.playWoodTap();
        } else {
          const near = this.crates.find((c) => c.carrier === -1 && Math.hypot(c.x - p.x, c.z - p.z) < 1.25);
          if (near) {
            near.carrier = p.index;
            this.audio.playWoodTap();
          }
        }
      }
    }

    for (let i = this.crates.length - 1; i >= 0; i--) {
      const c = this.crates[i];
      if (c.carrier >= 0) {
        const owner = this.players[c.carrier];
        c.x = owner.x;
        c.z = owner.z;
        c.mesh.position.set(c.x, 1.45, c.z);
        if (Math.abs(c.x) < 1.8 && Math.abs(Math.abs(c.z) - 3.6) < 0.85) {
          owner.score += c.gold ? 3 : 1;
          this.audio.playCoin();
          this.bursts.spawn(c.x, 0.7, c.z, c.gold ? 0xfacc15 : 0x22c55e, 10, 4.5);
          this.scene.remove(c.mesh);
          this.crates.splice(i, 1);
          continue;
        }
      } else {
        if (Math.abs(c.z) < 0.8) c.x += dt * 2.1;
        c.mesh.position.set(c.x, 0.45, c.z);
        if (c.x > 6.3) {
          c.x = -6.0;
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 7);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('TOYS', 'Built the Most Toys!', false);
  }
}

// 28. BOUNCY CASTLE 3D — Mega Inflatable Star Arena
export class BouncyCastle3D extends BaseParty3DGame {
  private pillars: { x: number; z: number; mesh: THREE.Mesh }[] = [];
  private stars: { x: number; z: number; gold: boolean; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x4c0519, fog: 0x4c0519, rimColor: 0xf472b6 }, 45);
    this.hudUnit = 'STARS';
    this.banner = '3D BOUNCY CASTLE · RICOCHET OFF PILLARS & GRAB STARS!';
    this.addArenaDeck(6.6, 4.6, '#f472b6', '#ec4899', 0xfacc15, 8);
    this.addFenceWalls(6.6, 4.6, 0xa855f7);

    const spots: [number, number][] = [[-2.8, -1.7], [2.8, -1.7], [-2.8, 1.7], [2.8, 1.7], [0, 0]];
    for (const [bx, bz] of spots) {
      const m = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.65, 1.1, 14),
        new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.3 }),
      );
      m.position.set(bx, 0.55, bz);
      m.castShadow = true;
      this.scene.add(m);
      this.pillars.push({ x: bx, z: bz, mesh: m });
    }
    for (let i = 0; i < 8; i++) this.spawnStar();
  }

  private spawnStar(): void {
    const gold = Math.random() < 0.25;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(gold ? 0.38 : 0.27, 0),
      new THREE.MeshStandardMaterial({
        color: gold ? 0xfacc15 : 0x38bdf8,
        emissive: gold ? 0xca8a04 : 0x0284c7,
        emissiveIntensity: 0.5,
      }),
    );
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() - 0.5) * 7.4;
    mesh.position.set(x, 0.55, z);
    this.scene.add(mesh);
    this.stars.push({ x, z, gold, mesh });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    while (this.stars.length < 9) this.spawnStar();

    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 35, friction: 0.25, dashSpeed: 15, jumpVel: 10.5 });
      this.clampRect3D(p, 6.0, 4.0, 1.15);

      for (const pl of this.pillars) {
        const dx = p.x - pl.x;
        const dz = p.z - pl.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.1 && d > 0.01) {
          const nx = dx / d;
          const nz = dz / d;
          p.x = pl.x + nx * 1.12;
          p.z = pl.z + nz * 1.12;
          p.vx = nx * 12.5;
          p.vz = nz * 12.5;
          pl.mesh.scale.set(1.25, 0.85, 1.25);
          this.audio.playBounce();
        }
      }

      for (let i = this.stars.length - 1; i >= 0; i--) {
        const s = this.stars[i];
        if (Math.hypot(p.x - s.x, p.z - s.z) < 0.95) {
          p.score += s.gold ? 3 : 1;
          this.audio.playCoin();
          this.bursts.spawn(s.x, 0.6, s.z, s.gold ? 0xfacc15 : 0x38bdf8, 8, 4);
          this.scene.remove(s.mesh);
          this.stars.splice(i, 1);
        }
      }
    }

    for (const pl of this.pillars) {
      pl.mesh.scale.x = THREE.MathUtils.damp(pl.mesh.scale.x, 1, 10, dt);
      pl.mesh.scale.y = THREE.MathUtils.damp(pl.mesh.scale.y, 1, 10, dt);
      pl.mesh.scale.z = THREE.MathUtils.damp(pl.mesh.scale.z, 1, 10, dt);
    }
    for (const s of this.stars) {
      s.mesh.rotation.y += dt * 3;
      s.mesh.position.y = 0.55 + Math.sin(this.time * 4 + s.x) * 0.12;
    }

    this.resolvePlayerBumps3D(1.05, 10.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('STARS', 'Ruled the Bouncy Castle!', false);
  }
}

// 29. TORNADO ESCAPE 3D — Swirling Vortex Farmyard
export class TornadoEscape3D extends BaseParty3DGame {
  private twisters: { x: number; z: number; vx: number; vz: number; group: THREE.Group }[] = [];
  private apples: { x: number; z: number; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x064e3b, fog: 0x064e3b, rimColor: 0xfde047 }, 55);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D TORNADO ESCAPE · OUTRUN THE TWISTERS!';
    this.addArenaDeck(6.6, 4.6, '#4ade80', '#22c55e', 0xca8a04, 8);
    this.addFenceWalls(6.6, 4.6, 0x854d0e);

    const count = ctx.match.arenaIndex === 2 ? 2 : 1;
    const ringMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.72, roughness: 0.4 });
    for (let i = 0; i < count; i++) {
      const grp = new THREE.Group();
      for (let r = 0; r < 5; r++) {
        const torus = new THREE.Mesh(new THREE.TorusGeometry(0.32 + r * 0.18, 0.11, 6, 16), ringMat);
        torus.rotation.x = Math.PI / 2;
        torus.position.y = 0.25 + r * 0.48;
        grp.add(torus);
      }
      this.scene.add(grp);
      this.twisters.push({
        x: i === 0 ? 0 : -3,
        z: 0,
        vx: i === 0 ? 2.8 : -2.6,
        vz: i === 0 ? 2.2 : -2.0,
        group: grp,
      });
    }
    for (let i = 0; i < 6; i++) this.spawnApple();
  }

  private spawnApple(): void {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4 }),
    );
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() - 0.5) * 7;
    m.position.set(x, 0.3, z);
    this.scene.add(m);
    this.apples.push({ x, z, mesh: m });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    while (this.apples.length < 6) this.spawnApple();
    const speedBoost = 1 + this.time * 0.015;

    for (const tw of this.twisters) {
      tw.x += tw.vx * speedBoost * dt;
      tw.z += tw.vz * speedBoost * dt;
      if (Math.abs(tw.x) > 5.4) { tw.x = Math.sign(tw.x) * 5.4; tw.vx *= -1; }
      if (Math.abs(tw.z) > 3.5) { tw.z = Math.sign(tw.z) * 3.5; tw.vz *= -1; }
      tw.group.position.set(tw.x, 0, tw.z);
      tw.group.rotation.y += dt * 11;
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 34, dashSpeed: 14.5, jumpVel: 9.0 });
      this.clampRect3D(p, 6.0, 4.0);

      for (const tw of this.twisters) {
        const dx = tw.x - p.x;
        const dz = tw.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 4.2 && d > 0.1) {
          const pull = (1 - d / 4.2) * 18 * dt;
          p.vx += (dx / d) * pull;
          p.vz += (dz / d) * pull;
        }
        if (d < 1.15 && p.hitFlash <= 0) {
          p.hp -= 22;
          p.hitFlash = 0.75;
          p.vx = -(dx / (d || 1)) * 12;
          p.vz = -(dz / (d || 1)) * 12;
          this.audio.playHit();
          this.addShake(0.28);
          if (p.hp <= 0) this.eliminate(p);
        }
      }

      for (let i = this.apples.length - 1; i >= 0; i--) {
        const a = this.apples[i];
        if (Math.hypot(p.x - a.x, p.z - a.z) < 0.9) {
          p.hp = Math.min(100, p.hp + 8);
          p.score += 1;
          this.audio.playCoin();
          this.scene.remove(a.mesh);
          this.apples.splice(i, 1);
        }
      }
    }

    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1 || this.timeRemaining <= 0) this.finishRound('HP', 'Survived the Twister!', true, true);
  }
}

// 30. ASTEROID FIELD 3D — Zero-G Space Dodge
export class AsteroidField3D extends BaseParty3DGame {
  private rocks: { x: number; z: number; vx: number; vz: number; r: number; mesh: THREE.Mesh }[] = [];
  private crystals: { x: number; z: number; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x050816, fog: 0x050816, rimColor: 0x38bdf8 }, 55);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D ASTEROID FIELD · THRUST & DODGE DRIFTING SPACE ROCKS!';
    this.addArenaDeck(6.6, 4.6, '#1e1b4b', '#0f172a', 0x6366f1, 8);

    const rMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.78 });
    for (let i = 0; i < 6; i++) {
      const r = 0.42 + (i % 2) * 0.16;
      const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rMat);
      m.castShadow = true;
      this.scene.add(m);
      this.rocks.push({
        x: (Math.random() - 0.5) * 11,
        z: (Math.random() - 0.5) * 7,
        vx: (i % 2 === 0 ? 1 : -1) * (2.6 + Math.random() * 1.8),
        vz: (i % 3 === 0 ? 1 : -1) * (2.2 + Math.random() * 1.6),
        r,
        mesh: m,
      });
    }
    for (let i = 0; i < 5; i++) this.spawnCrystal();
  }

  private spawnCrystal(): void {
    const m = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.28, 0),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.6 }),
    );
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() - 0.5) * 7;
    m.position.set(x, 0.35, z);
    this.scene.add(m);
    this.crystals.push({ x, z, mesh: m });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    while (this.crystals.length < 5) this.spawnCrystal();

    for (const r of this.rocks) {
      r.x += r.vx * dt;
      r.z += r.vz * dt;
      if (Math.abs(r.x) > 6.6) { r.x = -Math.sign(r.x) * 6.5; }
      if (Math.abs(r.z) > 4.6) { r.z = -Math.sign(r.z) * 4.5; }
      r.mesh.position.set(r.x, r.r, r.z);
      r.mesh.rotation.x += dt * 1.7;
      r.mesh.rotation.y += dt * 1.4;
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 26, friction: 0.2, dashSpeed: 13.5, jumpVel: 8.8 });
      this.clampRect3D(p, 6.2, 4.2, 0.85);

      for (const r of this.rocks) {
        if (p.hitFlash <= 0 && p.y < 0.65 && Math.hypot(p.x - r.x, p.z - r.z) < r.r + 0.45) {
          p.hp -= 24;
          p.hitFlash = 0.75;
          p.vx += r.vx * 1.5;
          p.vz += r.vz * 1.5;
          this.audio.playHit();
          this.addShake(0.28);
          if (p.hp <= 0) this.eliminate(p);
        }
      }

      for (let i = this.crystals.length - 1; i >= 0; i--) {
        const c = this.crystals[i];
        if (Math.hypot(p.x - c.x, p.z - c.z) < 0.9) {
          p.score += 5;
          this.audio.playCoin();
          this.scene.remove(c.mesh);
          this.crystals.splice(i, 1);
        }
      }
    }

    for (const c of this.crystals) c.mesh.rotation.y += dt * 3;
    this.resolvePlayerBumps3D(1.0, 6);
    this.syncAllHeroes3D();
    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1 || this.timeRemaining <= 0) this.finishRound('HP', 'Survived Zero-G!', true, true);
  }
}

// 31. GOLD TRAIN 3D — Wild West Express Heist
export class GoldTrain3D extends BaseParty3DGame {
  private trainGroup: THREE.Group;
  private trainX = -11;
  private sacks: { x: number; z: number; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x3b1f0e, fog: 0x3b1f0e, rimColor: 0xf59e0b }, 50);
    this.hudUnit = 'GOLD';
    this.banner = '3D GOLD TRAIN · LOOT GOLD SACKS & JUMP PAST THE EXPRESS!';
    this.addArenaDeck(6.6, 4.6, '#d97706', '#b45309', 0x78350f, 8);
    this.addFenceWalls(6.6, 4.6, 0x78350f);

    // Railway ties
    const tieMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.85 });
    for (let x = -6; x <= 6; x += 0.9) {
      const tie = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.08, 1.8), tieMat);
      tie.position.set(x, 0.04, 0);
      this.scene.add(tie);
    }

    this.trainGroup = new THREE.Group();
    const loco = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 1.15, 1.3),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 }),
    );
    loco.position.set(1.8, 0.65, 0);
    const car = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.95, 1.25),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35 }),
    );
    car.position.set(-1.1, 0.55, 0);
    this.trainGroup.add(loco, car);
    this.scene.add(this.trainGroup);

    for (let i = 0; i < 6; i++) this.spawnSack();
  }

  private spawnSack(): void {
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(0.32, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.4 }),
    );
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() < 0.5 ? -1 : 1) * (1.2 + Math.random() * 2.5);
    m.position.set(x, 0.32, z);
    this.scene.add(m);
    this.sacks.push({ x, z, mesh: m });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.trainX += dt * 7.5;
    if (this.trainX > 11) {
      this.trainX = -11;
      for (let i = 0; i < 3; i++) this.spawnSack();
    }
    this.trainGroup.position.set(this.trainX, 0, 0);

    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 33, dashSpeed: 14, jumpVel: 9.8 });
      this.clampRect3D(p, 6.0, 4.0);

      // Train collision
      if (p.hitFlash <= 0 && p.y < 0.9 && Math.abs(p.z) < 1.0 && Math.abs(p.x - this.trainX) < 3.1) {
        p.hitFlash = 0.85;
        p.stunTimer = 0.45;
        p.score = Math.max(0, p.score - 2);
        p.vz = (p.z >= 0 ? 1 : -1) * 11;
        this.audio.playHit();
        this.addShake(0.28);
      }

      for (let i = this.sacks.length - 1; i >= 0; i--) {
        const s = this.sacks[i];
        if (Math.hypot(p.x - s.x, p.z - s.z) < 0.9) {
          p.score += 1;
          this.audio.playCoin();
          this.bursts.spawn(s.x, 0.4, s.z, 0xfacc15, 8, 4);
          this.scene.remove(s.mesh);
          this.sacks.splice(i, 1);
        }
      }
    }

    while (this.sacks.length < 7) this.spawnSack();
    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('GOLD', 'Robbed the Express!', false);
  }
}

// 32. DONUT DASH 3D — Rolling Bakery Donuts
export class DonutDash3D extends BaseParty3DGame {
  private donuts: { x: number; z: number; vx: number; vz: number; mesh: THREE.Mesh }[] = [];
  private sprinkles: { x: number; z: number; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x3b0764, fog: 0x3b0764, rimColor: 0xf472b6 }, 45);
    this.hudUnit = 'SWEETS';
    this.banner = '3D DONUT DASH · DODGE GIANT FROSTED DONUTS & GRAB TREATS!';
    this.addArenaDeck(6.6, 4.6, '#fbcfe8', '#f9a8d4', 0xdb2777, 8);
    this.addFenceWalls(6.6, 4.6, 0x9d174d);

    const dColors = [0xf43f5e, 0x38bdf8, 0xfacc15];
    for (let i = 0; i < 3; i++) {
      const m = new THREE.Mesh(
        new THREE.TorusGeometry(0.58, 0.28, 10, 18),
        new THREE.MeshStandardMaterial({ color: dColors[i], roughness: 0.3 }),
      );
      m.castShadow = true;
      this.scene.add(m);
      this.donuts.push({
        x: (i - 1) * 3.5,
        z: i % 2 === 0 ? -2.2 : 2.2,
        vx: (i % 2 === 0 ? 1 : -1) * 4.5,
        vz: (i % 2 === 0 ? 1 : -1) * 3.6,
        mesh: m,
      });
    }
    for (let i = 0; i < 8; i++) this.spawnSprinkle();
  }

  private spawnSprinkle(): void {
    const m = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.16, 0.22, 4, 8),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.45 }),
    );
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() - 0.5) * 7.2;
    m.position.set(x, 0.32, z);
    this.scene.add(m);
    this.sprinkles.push({ x, z, mesh: m });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    while (this.sprinkles.length < 9) this.spawnSprinkle();
    for (const d of this.donuts) {
      d.x += d.vx * dt;
      d.z += d.vz * dt;
      if (Math.abs(d.x) > 5.6) { d.x = Math.sign(d.x) * 5.6; d.vx *= -1; }
      if (Math.abs(d.z) > 3.7) { d.z = Math.sign(d.z) * 3.7; d.vz *= -1; }
      d.mesh.position.set(d.x, 0.72, d.z);
      d.mesh.rotation.y += dt * 4;
      d.mesh.rotation.x += dt * 3;
    }

    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 34, dashSpeed: 14, jumpVel: 9.0 });
      this.clampRect3D(p, 6.0, 4.0);
      for (const d of this.donuts) {
        if (p.hitFlash <= 0 && p.y < 0.7 && Math.hypot(p.x - d.x, p.z - d.z) < 1.05) {
          p.hitFlash = 0.75;
          p.stunTimer = 0.4;
          p.vx += d.vx * 1.4;
          p.vz += d.vz * 1.4;
          this.audio.playBounce();
        }
      }
      for (let i = this.sprinkles.length - 1; i >= 0; i--) {
        const s = this.sprinkles[i];
        if (Math.hypot(p.x - s.x, p.z - s.z) < 0.9) {
          p.score += 1;
          p.speedTimer = 1.6;
          this.audio.playCoin();
          this.scene.remove(s.mesh);
          this.sprinkles.splice(i, 1);
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 8);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('SWEETS', 'Sweetest Racer!', false);
  }
}

// 33. SUSHI CATCH 3D — Kaiten Sushi Belt
export class SushiCatch3D extends BaseParty3DGame {
  private plates: { angle: number; val: number; group: THREE.Group }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x261710, fog: 0x261710, rimColor: 0xf97316 }, 45);
    this.hudUnit = 'SUSHI';
    this.banner = '3D SUSHI CATCH · SCOOP NIGIRI OFF THE ROTATING BAR!';
    this.addArenaDeck(6.6, 4.6, '#d97706', '#b45309', 0x78350f, 8);
    this.addFenceWalls(6.6, 4.6, 0x451a03);

    const track = new THREE.Mesh(
      new THREE.TorusGeometry(3.0, 0.55, 6, 28),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 }),
    );
    track.rotation.x = Math.PI / 2;
    track.position.y = 0.08;
    this.scene.add(track);

    for (let i = 0; i < 10; i++) this.spawnPlate((i / 10) * Math.PI * 2);
  }

  private spawnPlate(angle: number): void {
    const val = Math.random() < 0.25 ? 3 : 1;
    const grp = new THREE.Group();
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.38, 0.08, 12),
      new THREE.MeshStandardMaterial({ color: val > 1 ? 0xfacc15 : 0xf8fafc, roughness: 0.25 }),
    );
    const fish = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.16, 0.24),
      new THREE.MeshStandardMaterial({ color: val > 1 ? 0xf97316 : 0xf43f5e, roughness: 0.3 }),
    );
    fish.position.y = 0.12;
    grp.add(plate, fish);
    this.scene.add(grp);
    this.plates.push({ angle, val, group: grp });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    while (this.plates.length < 10) this.spawnPlate(Math.random() * Math.PI * 2);

    for (const pl of this.plates) {
      pl.angle += dt * 0.72;
      const x = Math.cos(pl.angle) * 3.0;
      const z = Math.sin(pl.angle) * 2.55;
      pl.group.position.set(x, 0.22, z);
    }

    for (const p of this.players) {
      const inp = inputs[p.index];
      this.stepPlayer3D(p, inp, dt, { accel: 34, dashSpeed: 13.5, jumpVel: 0 });
      this.clampRect3D(p, 6.0, 4.0);

      for (let i = this.plates.length - 1; i >= 0; i--) {
        const pl = this.plates[i];
        const px = pl.group.position.x;
        const pz = pl.group.position.z;
        const reach = inp?.action2Pressed ? 1.45 : 0.9;
        if (Math.hypot(p.x - px, p.z - pz) < reach) {
          p.score += pl.val;
          this.audio.playCoin();
          this.bursts.spawn(px, 0.4, pz, pl.val > 1 ? 0xfacc15 : 0xf97316, 8, 4);
          this.scene.remove(pl.group);
          this.plates.splice(i, 1);
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 7);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('SUSHI', 'Master Sushi Chef!', false);
  }
}

// 34. BUBBLE POP PARTY 3D — Coral Lagoon Pearl Bubbles
export class BubblePopParty3D extends BaseParty3DGame {
  private bubbles: { x: number; y: number; z: number; gold: boolean; mesh: THREE.Mesh }[] = [];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x06374b, fog: 0x06374b, rimColor: 0x22d3ee }, 45);
    this.hudUnit = 'POPS';
    this.banner = '3D BUBBLE POP · POP PEARL BUBBLES BEFORE RIVALS!';
    this.addArenaDeck(6.6, 4.6, '#22d3ee', '#06b6d4', 0x0284c7, 8);
    this.addFenceWalls(6.6, 4.6, 0x0369a1);
    for (let i = 0; i < 10; i++) this.spawnBubble();
  }

  private spawnBubble(): void {
    const gold = Math.random() < 0.22;
    const m = new THREE.Mesh(
      new THREE.SphereGeometry(gold ? 0.48 : 0.34, 12, 10),
      new THREE.MeshStandardMaterial({
        color: gold ? 0xfef08a : 0xe0f2fe,
        emissive: gold ? 0xeab308 : 0x38bdf8,
        emissiveIntensity: 0.35,
        transparent: true,
        opacity: 0.85,
        roughness: 0.1,
      }),
    );
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() - 0.5) * 7.2;
    m.position.set(x, 0.45, z);
    this.scene.add(m);
    this.bubbles.push({ x, y: 0.45, z, gold, mesh: m });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    while (this.bubbles.length < 11) this.spawnBubble();

    for (const b of this.bubbles) {
      b.mesh.position.y = b.y + Math.sin(this.time * 3.5 + b.x) * 0.16;
    }

    for (const p of this.players) {
      const inp = inputs[p.index];
      this.stepPlayer3D(p, inp, dt, { accel: 34, dashSpeed: 14, jumpVel: 9.0 });
      this.clampRect3D(p, 6.0, 4.0);

      for (let i = this.bubbles.length - 1; i >= 0; i--) {
        const b = this.bubbles[i];
        const reach = inp?.action2Pressed ? 1.55 : 0.95;
        if (Math.hypot(p.x - b.x, p.z - b.z) < reach) {
          p.score += b.gold ? 3 : 1;
          this.audio.playBounce();
          this.bursts.spawn(b.x, 0.5, b.z, b.gold ? 0xfacc15 : 0x67e8f9, 10, 4.5);
          this.scene.remove(b.mesh);
          this.bubbles.splice(i, 1);
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 7.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('POPS', 'Bubble Pop Champion!', false);
  }
}

// 35. FLAG FRENZY 3D — Capture & Bank Flags
export class FlagFrenzy3D extends BaseParty3DGame {
  private flagGroup: THREE.Group;
  private flagX = 0;
  private flagZ = 0;
  private carrierIdx: number | null = null;
  private bases: [number, number][] = [[-4.8, 3.2], [4.8, 3.2], [4.8, -3.2], [-4.8, -3.2]];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x062d1b, fog: 0x062d1b, rimColor: 0xfacc15 }, 50);
    this.hudUnit = 'CAPS';
    this.banner = '3D FLAG FRENZY · CARRY CENTER FLAG TO YOUR CORNER BASE!';
    this.addArenaDeck(6.6, 4.6, '#16a34a', '#15803d', 0xfacc15, 8);
    this.addFenceWalls(6.6, 4.6, 0x14532d);

    for (let i = 0; i < this.players.length; i++) {
      const [bx, bz] = this.bases[i];
      const pad = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.0, 0.14, 16),
        new THREE.MeshStandardMaterial({ color: pColorHex(ctx, i), emissive: pColorHex(ctx, i), emissiveIntensity: 0.28 }),
      );
      pad.position.set(bx, 0.08, bz);
      this.scene.add(pad);
    }

    this.flagGroup = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.5, 8),
      new THREE.MeshStandardMaterial({ color: 0xfef08a, metalness: 0.5 }),
    );
    pole.position.y = 0.75;
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.4, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xeab308, emissiveIntensity: 0.55 }),
    );
    banner.position.set(0.32, 1.25, 0);
    this.flagGroup.add(pole, banner);
    this.scene.add(this.flagGroup);
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (const p of this.players) {
      const inp = inputs[p.index];
      const speedMod = this.carrierIdx === p.index ? 27 : 34;
      this.stepPlayer3D(p, inp, dt, {
        accel: speedMod,
        dashSpeed: 13.5,
        jumpVel: 0,
        onDash: () => {
          if (this.carrierIdx !== null && this.carrierIdx !== p.index) {
            const carrier = this.players[this.carrierIdx];
            if (Math.hypot(carrier.x - p.x, carrier.z - p.z) < 1.55) {
              this.carrierIdx = p.index;
              this.audio.playPowerup();
              this.bursts.spawn(p.x, 1.1, p.z, 0xfacc15, 10, 4.5);
            }
          }
        },
      });
      this.clampRect3D(p, 6.0, 4.0);

      if (this.carrierIdx === null && Math.hypot(p.x - this.flagX, p.z - this.flagZ) < 1.0) {
        this.carrierIdx = p.index;
        this.audio.playPowerup();
      }
      if (this.carrierIdx === p.index) {
        const [bx, bz] = this.bases[p.index];
        if (Math.hypot(p.x - bx, p.z - bz) < 1.05) {
          p.score += 1;
          this.carrierIdx = null;
          this.flagX = 0;
          this.flagZ = 0;
          this.audio.playGoal();
          this.bursts.spawn(bx, 0.8, bz, pColorHex(this.ctx, p.index), 14, 5.5);
        }
      }
    }

    if (this.carrierIdx !== null) {
      const c = this.players[this.carrierIdx];
      this.flagX = c.x;
      this.flagZ = c.z;
      this.flagGroup.position.set(c.x, 0.8, c.z);
    } else {
      this.flagGroup.position.set(this.flagX, 0.05, this.flagZ);
    }
    this.flagGroup.rotation.y += dt * 2.5;

    this.resolvePlayerBumps3D(1.05, 8);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('CAPS', 'Captured Victory!', false);
  }
}

// 36. STAR CHASER 3D — Cosmic Observatory Roof
export class StarChaser3D extends BaseParty3DGame {
  private stars: { x: number; y: number; z: number; superStar: boolean; mesh: THREE.Mesh; ring: THREE.Mesh }[] = [];
  private spawnCd = 0.4;

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x05081e, fog: 0x05081e, rimColor: 0xfacc15 }, 45);
    this.hudUnit = 'STARS';
    this.banner = '3D STAR CHASER · CATCH FALLING COMET STARS!';
    this.addArenaDeck(6.6, 4.6, '#1e1b4b', '#312e81', 0x6366f1, 8);
    this.addFenceWalls(6.6, 4.6, 0x4338ca);
  }

  private spawnFallingStar(): void {
    const superStar = Math.random() < 0.25;
    const x = (Math.random() - 0.5) * 11;
    const z = (Math.random() - 0.5) * 7.2;
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(superStar ? 0.42 : 0.28, 0),
      new THREE.MeshStandardMaterial({
        color: superStar ? 0xf472b6 : 0xfacc15,
        emissive: superStar ? 0xdb2777 : 0xca8a04,
        emissiveIntensity: 0.7,
      }),
    );
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.52, 16),
      new THREE.MeshBasicMaterial({ color: superStar ? 0xf472b6 : 0xfacc15, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(x, 0.05, z);
    mesh.position.set(x, 6.2, z);
    this.scene.add(mesh, ring);
    this.stars.push({ x, y: 6.2, z, superStar, mesh, ring });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.spawnCd -= dt;
    if (this.spawnCd <= 0 && this.stars.length < 8) {
      this.spawnCd = 0.55;
      this.spawnFallingStar();
    }

    for (let i = this.stars.length - 1; i >= 0; i--) {
      const s = this.stars[i];
      if (s.y > 0.45) s.y = Math.max(0.45, s.y - dt * 3.6);
      s.mesh.position.y = s.y;
      s.mesh.rotation.y += dt * 4;
    }

    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 35, dashSpeed: 14.5, jumpVel: 9.5 });
      this.clampRect3D(p, 6.0, 4.0);
      for (let i = this.stars.length - 1; i >= 0; i--) {
        const s = this.stars[i];
        if (s.y < 1.35 + p.y && Math.hypot(p.x - s.x, p.z - s.z) < 0.98) {
          p.score += s.superStar ? 3 : 1;
          this.audio.playCoin();
          this.bursts.spawn(s.x, 0.6, s.z, s.superStar ? 0xf472b6 : 0xfacc15, 10, 4.5);
          this.scene.remove(s.mesh, s.ring);
          this.stars.splice(i, 1);
        }
      }
    }

    this.resolvePlayerBumps3D(1.05, 8);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('STARS', 'Top Star Catcher!', false);
  }
}

// 37. CARPET RACE 3D — Sky Bazaar Ring Checkpoints
export class CarpetRace3D extends BaseParty3DGame {
  private carpets: THREE.Mesh[] = [];
  private gateMesh: THREE.Mesh;
  private cps: [number, number][] = [[0, -3.1], [-4.5, 0], [0, 3.1], [4.5, 0]];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x1e3a5f, fog: 0x1e3a5f, rimColor: 0xfacc15 }, 50);
    this.hudUnit = 'RINGS';
    this.banner = '3D CARPET RACE · FLY THROUGH GLOWING GOLD SKY RINGS!';
    this.addArenaDeck(6.6, 4.6, '#fde68a', '#fcd34d', 0xd97706, 8);

    const dome = new THREE.Mesh(
      new THREE.CylinderGeometry(1.1, 1.3, 1.3, 12),
      new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.55 }),
    );
    dome.position.y = 0.65;
    dome.castShadow = true;
    this.scene.add(dome);

    this.gateMesh = new THREE.Mesh(
      new THREE.TorusGeometry(0.85, 0.11, 8, 22),
      new THREE.MeshBasicMaterial({ color: 0xfacc15 }),
    );
    this.gateMesh.rotation.x = Math.PI / 2;
    this.gateMesh.position.set(this.cps[0][0], 0.14, this.cps[0][1]);
    this.scene.add(this.gateMesh);

    for (const p of this.players) {
      const mat = new THREE.MeshStandardMaterial({ color: pColorHex(ctx, p.index), roughness: 0.4 });
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.08, 0.72), mat);
      this.scene.add(c);
      this.carpets.push(c);
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.gateMesh.rotation.z += dt * 3;
    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 35, friction: 0.08, dashSpeed: 15, jumpVel: 8.5 });
      this.clampRect3D(p, 6.0, 4.0);
      const dc = Math.hypot(p.x, p.z);
      if (dc < 1.55 && dc > 0.01) {
        p.x = (p.x / dc) * 1.57;
        p.z = (p.z / dc) * 1.57;
      }

      const target = this.cps[p.cpMask % this.cps.length];
      if (Math.hypot(p.x - target[0], p.z - target[1]) < 1.35) {
        p.cpMask++;
        p.score += 1;
        this.audio.playCoin();
        this.bursts.spawn(target[0], 0.5, target[1], pColorHex(this.ctx, p.index), 8, 4);
      }

      const cm = this.carpets[p.index];
      cm.position.set(p.x, p.y + 0.06, p.z);
      cm.rotation.y = p.yaw;
    }

    this.resolvePlayerBumps3D(1.05, 7);
    this.syncAllHeroes3D();
    for (const p of this.players) p.rig.root.position.y += 0.14;
    if (this.timeRemaining <= 0) this.finishRound('RINGS', 'Ruled the Skies!', false);
  }
}

// 38. SHEEP HERD 3D — Flock Herding Pasture
export class SheepHerd3D extends BaseParty3DGame {
  private sheep: { x: number; z: number; vx: number; vz: number; gold: boolean; group: THREE.Group }[] = [];
  private barns: [number, number][] = [[-5.0, 3.3], [5.0, 3.3], [5.0, -3.3], [-5.0, -3.3]];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x14532d, fog: 0x14532d, rimColor: 0x86efac }, 50);
    this.hudUnit = 'WOOL';
    this.banner = '3D SHEEP HERD · HERD FLUFFY SHEEP INTO YOUR CORNER BARN!';
    this.addArenaDeck(6.6, 4.6, '#4ade80', '#22c55e', 0x15803d, 8);
    this.addFenceWalls(6.6, 4.6, 0x854d0e);

    for (let i = 0; i < this.players.length; i++) {
      const [bx, bz] = this.barns[i];
      const pad = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 0.12, 1.4),
        new THREE.MeshStandardMaterial({ color: pColorHex(ctx, i), emissive: pColorHex(ctx, i), emissiveIntensity: 0.28 }),
      );
      pad.position.set(bx, 0.06, bz);
      this.scene.add(pad);
    }
    for (let i = 0; i < 8; i++) this.spawnSheep();
  }

  private spawnSheep(): void {
    const gold = Math.random() < 0.2;
    const g = new THREE.Group();
    const wool = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.42, 0.42),
      new THREE.MeshStandardMaterial({ color: gold ? 0xfacc15 : 0xf8fafc, roughness: 0.7 }),
    );
    wool.position.y = 0.28;
    const head = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.22, 0.22),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 }),
    );
    head.position.set(0.32, 0.34, 0);
    g.add(wool, head);
    const x = (Math.random() - 0.5) * 6;
    const z = (Math.random() - 0.5) * 4;
    g.position.set(x, 0, z);
    this.scene.add(g);
    this.sheep.push({ x, z, vx: 0, vz: 0, gold, group: g });
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    while (this.sheep.length < 8) this.spawnSheep();

    for (const p of this.players) {
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 34, dashSpeed: 13.5, jumpVel: 0 });
      this.clampRect3D(p, 6.0, 4.0);
    }

    for (let i = this.sheep.length - 1; i >= 0; i--) {
      const s = this.sheep[i];
      for (const p of this.players) {
        const dx = s.x - p.x;
        const dz = s.z - p.z;
        const d = Math.hypot(dx, dz);
        if (d < 1.35 && d > 0.01) {
          const force = p.dashTimer > 0 ? 11 : 6.2;
          s.vx = (dx / d) * force;
          s.vz = (dz / d) * force;
        }
      }
      s.vx *= Math.pow(0.15, dt);
      s.vz *= Math.pow(0.15, dt);
      s.x += s.vx * dt;
      s.z += s.vz * dt;
      if (Math.abs(s.x) > 5.8) { s.x = Math.sign(s.x) * 5.8; s.vx *= -0.7; }
      if (Math.abs(s.z) > 3.9) { s.z = Math.sign(s.z) * 3.9; s.vz *= -0.7; }
      s.group.position.set(s.x, 0, s.z);
      if (Math.hypot(s.vx, s.vz) > 0.2) s.group.rotation.y = Math.atan2(-s.vz, s.vx);

      let banked = false;
      for (let pi = 0; pi < this.players.length; pi++) {
        const [bx, bz] = this.barns[pi];
        if (Math.abs(s.x - bx) < 1.0 && Math.abs(s.z - bz) < 0.85) {
          this.players[pi].score += s.gold ? 3 : 1;
          this.audio.playCoin();
          this.bursts.spawn(bx, 0.5, bz, s.gold ? 0xfacc15 : 0xffffff, 8, 4);
          this.scene.remove(s.group);
          this.sheep.splice(i, 1);
          banked = true;
          break;
        }
      }
      if (banked) continue;
    }

    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('WOOL', 'Champion Shepherd!', false);
  }
}

// 39. PAINT BOMB 3D — 3D Ink Splash Grid
export class PaintBomb3D extends BaseParty3DGame {
  private cols = 8;
  private rows = 6;
  private tiles: { owner: number; mesh: THREE.Mesh; x: number; z: number }[] = [];
  private bombs: { x: number; z: number; owner: number; timer: number; mesh: THREE.Mesh }[] = [];
  private bombCds = [0, 0, 0, 0];

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x18181b, fog: 0x18181b, rimColor: 0xf43f5e }, 45);
    this.hudUnit = 'TILES';
    this.banner = '3D PAINT BOMB · DROP INK BOMBS TO PAINT THE MOST TILES!';
    this.addFenceWalls(6.4, 4.5, 0x27272a);

    const tileGeo = new THREE.BoxGeometry(1.45, 0.2, 1.38);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const x = (c - (this.cols - 1) / 2) * 1.54;
        const z = (r - (this.rows - 1) / 2) * 1.46;
        const mesh = new THREE.Mesh(
          tileGeo,
          new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 }),
        );
        mesh.position.set(x, -0.1, z);
        mesh.receiveShadow = true;
        this.scene.add(mesh);
        this.tiles.push({ owner: -1, mesh, x, z });
      }
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      b.timer -= dt;
      b.mesh.scale.setScalar(1 + Math.sin(this.time * 18) * 0.14);
      if (b.timer <= 0) {
        this.audio.playPaintSplash();
        const col = pColorHex(this.ctx, b.owner);
        this.bursts.spawn(b.x, 0.5, b.z, col, 16, 6.5);
        for (const t of this.tiles) {
          if (Math.hypot(t.x - b.x, t.z - b.z) < 2.2) {
            t.owner = b.owner;
            (t.mesh.material as THREE.MeshStandardMaterial).color.setHex(col);
          }
        }
        this.scene.remove(b.mesh);
        this.bombs.splice(i, 1);
      }
    }

    for (const p of this.players) {
      const inp = inputs[p.index];
      // Action 1 = Splash Paint Bomb, Action 2 = Dash
      const mapped: PlayerInputState = {
        moveX: inp?.moveX ?? 0,
        moveY: inp?.moveY ?? 0,
        action1Pressed: !!inp?.action2Pressed,
        action1Held: !!inp?.action2Held,
        action2Pressed: false,
        action2Held: false,
      };
      this.stepPlayer3D(p, mapped, dt, { accel: 33, dashSpeed: 13.5, jumpVel: 0 });
      this.clampRect3D(p, 5.8, 4.1);

      // Paint stepped tile
      const hex = pColorHex(this.ctx, p.index);
      for (const t of this.tiles) {
        if (Math.abs(p.x - t.x) < 0.72 && Math.abs(p.z - t.z) < 0.68 && t.owner !== p.index) {
          t.owner = p.index;
          (t.mesh.material as THREE.MeshStandardMaterial).color.setHex(hex);
        }
      }

      this.bombCds[p.index] = Math.max(0, this.bombCds[p.index] - dt);
      if (inp?.action1Pressed && this.bombCds[p.index] <= 0) {
        this.bombCds[p.index] = 1.1;
        const bm = new THREE.Mesh(
          new THREE.SphereGeometry(0.36, 12, 10),
          new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.45 }),
        );
        bm.position.set(p.x, 0.36, p.z);
        this.scene.add(bm);
        this.bombs.push({ x: p.x, z: p.z, owner: p.index, timer: 1.0, mesh: bm });
        this.audio.playBombPlace();
      }
    }

    for (const p of this.players) p.score = this.tiles.filter((t) => t.owner === p.index).length;
    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    if (this.timeRemaining <= 0) this.finishRound('TILES', 'Painted the Studio!', false);
  }
}

// 40. RHYTHM FLOOR 3D — Disco Beat Light Tiles
export class RhythmFloor3D extends BaseParty3DGame {
  private tiles: { c: number; x: number; z: number; mesh: THREE.Mesh }[] = [];
  private palette = [0xef4444, 0x3b82f6, 0x22c55e, 0xfacc15];
  private targetColor = 0;
  private beatTimer = 3.2;
  private beatPhase: 'warn' | 'drop' = 'warn';

  constructor(ctx: GameContext, mount: HTMLElement) {
    super(ctx, mount, { bg: 0x100521, fog: 0x100521, rimColor: 0xe879f9 }, 50);
    this.hudUnit = 'HP';
    this.hudUseHp = true;
    this.banner = '3D RHYTHM FLOOR · STAND ON SAFE BEAT COLOR OR HOP!';
    this.addFenceWalls(6.4, 4.5, 0x6b21a8);

    const tileGeo = new THREE.BoxGeometry(1.45, 0.25, 1.4);
    for (let r = 0; r < 6; r++) {
      for (let c = 0; c < 8; c++) {
        const ci = (r * 3 + c) % 4;
        const x = (c - 3.5) * 1.54;
        const z = (r - 2.5) * 1.46;
        const mesh = new THREE.Mesh(
          tileGeo,
          new THREE.MeshStandardMaterial({ color: this.palette[ci], emissive: this.palette[ci], emissiveIntensity: 0.22 }),
        );
        mesh.position.set(x, -0.12, z);
        this.scene.add(mesh);
        this.tiles.push({ c: ci, x, z, mesh });
      }
    }
    this.pickBeat();
  }

  private pickBeat(): void {
    this.targetColor = Math.floor(Math.random() * 4);
    this.beatPhase = 'warn';
    this.beatTimer = Math.max(1.8, 3.2 - this.time * 0.03);
    const names = ['RED', 'BLUE', 'GREEN', 'YELLOW'];
    this.banner = `BEAT TARGET: STAND ON ${names[this.targetColor]}!`;
    this.bannerTimer = 1.6;
    for (const t of this.tiles) {
      const safe = t.c === this.targetColor;
      const mat = t.mesh.material as THREE.MeshStandardMaterial;
      mat.emissiveIntensity = safe ? 0.65 : 0.06;
      t.mesh.position.y = -0.12;
    }
  }

  protected onStep(dt: number, inputs: PlayerInputState[]): void {
    this.beatTimer -= dt;
    if (this.beatPhase === 'warn' && this.beatTimer <= 0) {
      this.beatPhase = 'drop';
      this.beatTimer = 0.9;
      this.audio.playPowerup();
      for (const t of this.tiles) {
        if (t.c !== this.targetColor) t.mesh.position.y = -0.55;
      }
      for (const p of this.players) {
        if (!p.alive || p.y > 0.45) continue;
        const tile = this.tiles.find((t) => Math.abs(p.x - t.x) < 0.78 && Math.abs(p.z - t.z) < 0.74);
        if (tile && tile.c !== this.targetColor) {
          p.hp -= 30;
          p.hitFlash = 0.65;
          this.audio.playHit();
          this.addShake(0.25);
          if (p.hp <= 0) this.eliminate(p);
        } else {
          p.score += 1;
        }
      }
    } else if (this.beatPhase === 'drop' && this.beatTimer <= 0) {
      this.pickBeat();
    }

    for (const p of this.players) {
      if (!p.alive) continue;
      this.stepPlayer3D(p, inputs[p.index], dt, { accel: 35, dashSpeed: 14, jumpVel: 9.8 });
      this.clampRect3D(p, 5.8, 4.1);
    }

    this.resolvePlayerBumps3D(1.0, 6.5);
    this.syncAllHeroes3D();
    const alive = this.players.filter((p) => p.alive);
    if (alive.length <= 1 || this.timeRemaining <= 0) this.finishRound('HP', 'Disco Champion!', true, true);
  }
}
