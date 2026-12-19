import * as THREE from 'three';
import { AudioEngine } from '../audio/AudioEngine';
import { MonsterState } from '../types';
import { DoorRuntime, SchoolWorld } from '../world/schoolBuilder';
import { MONSTER_WAYPOINTS, WaypointNode } from '../world/schoolMap';
import { MonsterRig } from './MonsterModel';

export interface MonsterContext {
  playerPos: THREE.Vector3;
  playerCrouching: boolean;
  playerSprinting: boolean;
  playerFlashlightOn: boolean;
  playerHiding: boolean;
  playerNoiseLevel: number; // 0..1
  lastNoisePos: THREE.Vector3 | null;
  aggression: number; // 1..4
  active: boolean;
  dt: number;
  time: number;
  cameraForward: THREE.Vector3;
}

export interface MonsterUpdateResult {
  distance: number;
  state: MonsterState;
  hitPlayerDamage: number;
  spottedTrigger: boolean;
  lockerRattleEvent: boolean;
}

export class MonsterAI {
  public state: MonsterState = 'dormant';
  public position = new THREE.Vector3(12, 0, -16);
  public yaw = 0;

  private targetPos = new THREE.Vector3(0, 0, -12);
  private pathQueue: THREE.Vector3[] = [];
  private stateTimer = 0;
  private loseSightTimer = 0;
  private footstepTimer = 0;
  private breathTimer = 2.0;
  private doorBashCooldown = 0;
  private sawPlayerHide = false;
  private ambushCooldown = 18;
  private currentWaypointId = 'wp_storage_deep';

  private rig: MonsterRig;
  private world: SchoolWorld;
  private audio: AudioEngine;
  private raycaster = new THREE.Raycaster();
  private tmpVec = new THREE.Vector3();
  private tmpDir = new THREE.Vector3();

  constructor(rig: MonsterRig, world: SchoolWorld, audio: AudioEngine) {
    this.rig = rig;
    this.world = world;
    this.audio = audio;
  }

  public reset(startPos?: [number, number, number], active = false): void {
    this.position.set(...(startPos ?? [12, 0, -16]));
    this.rig.root.position.copy(this.position);
    this.state = active ? 'patrol' : 'dormant';
    this.rig.root.visible = active;
    this.pathQueue = [];
    this.stateTimer = 0;
    this.loseSightTimer = 0;
    this.sawPlayerHide = false;
    this.pickRandomPatrolPath();
  }

  public notifyNoise(pos: THREE.Vector3, radius: number): void {
    if (this.state === 'dormant' || this.state === 'chase') return;
    const dist = this.position.distanceTo(pos);
    if (dist <= radius) {
      this.state = 'investigate';
      this.stateTimer = 7.5;
      this.buildPathTo(pos);
    }
  }

  public forceSpawnNear(pos: THREE.Vector3, newState: MonsterState = 'patrol'): void {
    this.position.copy(pos);
    this.rig.root.position.copy(pos);
    this.rig.root.visible = true;
    this.state = newState;
    this.stateTimer = 8;
    this.pickRandomPatrolPath();
  }

  private findClosestWaypoint(pos: THREE.Vector3): WaypointNode {
    let best = MONSTER_WAYPOINTS[0];
    let bestDist = Infinity;
    for (const wp of MONSTER_WAYPOINTS) {
      const dx = wp.pos[0] - pos.x;
      const dz = wp.pos[2] - pos.z;
      const d = dx * dx + dz * dz;
      if (d < bestDist) {
        bestDist = d;
        best = wp;
      }
    }
    return best;
  }

  private buildPathTo(goal: THREE.Vector3): void {
    const startWp = this.findClosestWaypoint(this.position);
    const goalWp = this.findClosestWaypoint(goal);

    if (startWp.id === goalWp.id) {
      this.pathQueue = [goal.clone()];
      return;
    }

    const queue: string[] = [startWp.id];
    const parent = new Map<string, string | null>();
    parent.set(startWp.id, null);

    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur === goalWp.id) break;
      const node = MONSTER_WAYPOINTS.find((w) => w.id === cur);
      if (!node) continue;
      for (const nxt of node.neighbors) {
        if (!parent.has(nxt)) {
          parent.set(nxt, cur);
          queue.push(nxt);
        }
      }
    }

    const path: THREE.Vector3[] = [];
    let cur: string | null = goalWp.id;
    if (parent.has(cur)) {
      while (cur) {
        const wp = MONSTER_WAYPOINTS.find((w) => w.id === cur);
        if (wp) path.unshift(new THREE.Vector3(wp.pos[0], 0, wp.pos[2]));
        cur = parent.get(cur) ?? null;
      }
      path.push(goal.clone());
    } else {
      path.push(goal.clone());
    }
    this.pathQueue = path;
  }

  private pickRandomPatrolPath(preferNearPos?: THREE.Vector3): void {
    let candidates = MONSTER_WAYPOINTS.filter((w) => w.id !== this.currentWaypointId);
    if (preferNearPos) {
      candidates = candidates.filter((w) => {
        const d = Math.hypot(w.pos[0] - preferNearPos.x, w.pos[2] - preferNearPos.z);
        return d > 8 && d < 24;
      });
      if (candidates.length === 0) candidates = MONSTER_WAYPOINTS;
    }
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.currentWaypointId = chosen.id;
    this.buildPathTo(new THREE.Vector3(chosen.pos[0], 0, chosen.pos[2]));
  }

  private hasLineOfSight(playerPos: THREE.Vector3): boolean {
    const origin = this.tmpVec.set(this.position.x, 1.55, this.position.z);
    const target = new THREE.Vector3(playerPos.x, 1.45, playerPos.z);
    this.tmpDir.subVectors(target, origin);
    const dist = this.tmpDir.length();
    if (dist < 0.2) return true;
    this.tmpDir.divideScalar(dist);

    this.raycaster.set(origin, this.tmpDir);
    this.raycaster.near = 0.2;
    this.raycaster.far = dist;

    // Check against wall/door AABBs cleanly with Ray.intersectBox
    const box = new THREE.Box3();
    const hitPoint = new THREE.Vector3();
    for (const c of this.world.colliders) {
      if (c.maxY < 1.2) continue; // ignore low desks/benches so monster sees over tables
      box.min.set(c.minX, c.minY, c.minZ);
      box.max.set(c.maxX, c.maxY, c.maxZ);
      if (this.raycaster.ray.intersectBox(box, hitPoint)) {
        if (hitPoint.distanceTo(origin) < dist - 0.3) {
          return false;
        }
      }
    }
    return true;
  }

  private checkDoorsOnPath(pan: number, distToPlayer: number): void {
    if (this.doorBashCooldown > 0) return;
    for (const d of this.world.doors as DoorRuntime[]) {
      if (d.isOpen) continue;
      const cx = (d.collider.minX + d.collider.maxX) * 0.5;
      const cz = (d.collider.minZ + d.collider.maxZ) * 0.5;
      const dist = Math.hypot(this.position.x - cx, this.position.z - cz);
      if (dist < 1.85) {
        this.doorBashCooldown = 1.6;
        if (!d.isLocked) {
          d.isOpen = true;
          this.audio.playDoorSlam(distToPlayer, pan);
        } else {
          // Bang on locked door and pick another patrol target
          this.audio.playDoorSlam(distToPlayer, pan);
          this.pickRandomPatrolPath();
        }
        break;
      }
    }
  }

  public update(ctx: MonsterContext): MonsterUpdateResult {
    const distToPlayer = Math.hypot(
      this.position.x - ctx.playerPos.x,
      this.position.z - ctx.playerPos.z,
    );

    if (!ctx.active) {
      this.state = 'dormant';
      this.rig.root.visible = false;
      return {
        distance: 99,
        state: 'dormant',
        hitPlayerDamage: 0,
        spottedTrigger: false,
        lockerRattleEvent: false,
      };
    }

    this.rig.root.visible = true;
    if (this.state === 'dormant') {
      this.state = 'patrol';
      this.pickRandomPatrolPath();
    }

    this.doorBashCooldown = Math.max(0, this.doorBashCooldown - ctx.dt);
    this.stateTimer -= ctx.dt;
    this.ambushCooldown -= ctx.dt;

    // Stereo pan relative to player's facing vector
    const toMonster = new THREE.Vector3(
      this.position.x - ctx.playerPos.x,
      0,
      this.position.z - ctx.playerPos.z,
    ).normalize();
    const rightVec = new THREE.Vector3(-ctx.cameraForward.z, 0, ctx.cameraForward.x).normalize();
    const pan = THREE.MathUtils.clamp(toMonster.dot(rightVec), -1, 1);

    // 1. Perception: Sight & Hearing
    let sightRange = 16 + ctx.aggression * 2.5;
    if (ctx.playerCrouching) sightRange *= 0.65;
    if (ctx.playerFlashlightOn) sightRange *= 1.32;

    const canSee =
      !ctx.playerHiding &&
      ctx.playerPos.y < 2.5 && // monster patrols ground floor
      distToPlayer <= sightRange &&
      this.hasLineOfSight(ctx.playerPos);

    let spottedTrigger = false;
    let lockerRattleEvent = false;
    let hitPlayerDamage = 0;

    if (canSee) {
      this.sawPlayerHide = false;
      this.loseSightTimer = 3.5 + ctx.aggression * 0.6;
      if (this.state !== 'chase') {
        if (distToPlayer < 13 || ctx.aggression >= 2) {
          this.state = 'chase';
          this.audio.playMonsterShriek();
          spottedTrigger = true;
        } else {
          this.state = 'stalk';
          this.stateTimer = 4.0;
        }
      }
      this.targetPos.copy(ctx.playerPos);
      this.pathQueue = [ctx.playerPos.clone()];
    } else {
      // If player is hiding and monster was already chasing nearby, remember briefly
      if (ctx.playerHiding && this.state === 'chase' && distToPlayer < 7.5 && !this.sawPlayerHide) {
        this.sawPlayerHide = true;
        this.state = 'search';
        this.stateTimer = 6.5;
        lockerRattleEvent = true;
        this.audio.playDoorSlam(distToPlayer, pan);
      } else if (ctx.playerHiding && !this.sawPlayerHide && this.state === 'chase') {
        this.state = 'search';
        this.stateTimer = 6.0;
      }

      // Hearing check
      if (!ctx.playerHiding && ctx.playerNoiseLevel > 0.35 && ctx.lastNoisePos) {
        const hearDist = (ctx.playerSprinting ? 20 : 11) + ctx.aggression * 2;
        if (distToPlayer <= hearDist && this.state !== 'chase') {
          this.state = 'investigate';
          this.stateTimer = 7.0;
          this.buildPathTo(ctx.lastNoisePos);
        }
      }
    }

    // 2. State Transitions when player isn't directly visible
    if (!canSee) {
      if (this.state === 'chase') {
        this.loseSightTimer -= ctx.dt;
        if (this.loseSightTimer <= 0) {
          this.state = 'search';
          this.stateTimer = 7.0;
          this.pickRandomPatrolPath(this.position);
        }
      } else if (this.state === 'stalk') {
        if (this.stateTimer <= 0) {
          this.state = 'chase';
          this.audio.playMonsterShriek();
        }
      } else if (this.state === 'investigate' || this.state === 'search') {
        if (this.stateTimer <= 0) {
          this.state = 'patrol';
          this.sawPlayerHide = false;
          this.pickRandomPatrolPath();
        }
      }
    }

    // Unexpected Relocation (only when far & invisible to create suspense without unfair teleport kills)
    if (
      this.state === 'patrol' &&
      this.ambushCooldown <= 0 &&
      distToPlayer > 28 &&
      ctx.aggression >= 2
    ) {
      this.ambushCooldown = 26 - ctx.aggression * 3;
      const flankCandidates = MONSTER_WAYPOINTS.filter((w) => {
        const d = Math.hypot(w.pos[0] - ctx.playerPos.x, w.pos[2] - ctx.playerPos.z);
        return d > 15 && d < 24;
      });
      if (flankCandidates.length > 0) {
        const pick = flankCandidates[Math.floor(Math.random() * flankCandidates.length)];
        this.position.set(pick.pos[0], 0, pick.pos[2]);
        this.pickRandomPatrolPath(ctx.playerPos);
        this.audio.playDistantBang(pan);
      }
    }

    // 3. Movement along pathQueue
    const speedMap: Record<MonsterState, number> = {
      dormant: 0,
      patrol: 2.35 + ctx.aggression * 0.22,
      investigate: 3.1 + ctx.aggression * 0.25,
      stalk: 3.7 + ctx.aggression * 0.3,
      search: 2.5,
      chase: 5.15 + ctx.aggression * 0.32,
    };
    const moveSpeed = speedMap[this.state];

    if (this.pathQueue.length === 0) {
      this.pickRandomPatrolPath();
    }

    const nextTarget = this.pathQueue[0];
    let actualSpeed = 0;
    if (nextTarget && moveSpeed > 0) {
      const dx = nextTarget.x - this.position.x;
      const dz = nextTarget.z - this.position.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.65) {
        this.pathQueue.shift();
      } else {
        const vx = (dx / d) * moveSpeed;
        const vz = (dz / d) * moveSpeed;
        this.position.x += vx * ctx.dt;
        this.position.z += vz * ctx.dt;
        actualSpeed = moveSpeed;

        const targetYaw = Math.atan2(dx, dz);
        let diff = targetYaw - this.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.yaw += diff * Math.min(1, ctx.dt * 8);
      }
    }

    this.checkDoorsOnPath(pan, distToPlayer);

    // 4. Attack / Catch check
    if (
      !ctx.playerHiding &&
      ctx.playerPos.y < 1.5 &&
      distToPlayer < 1.65 &&
      (this.state === 'chase' || this.state === 'stalk')
    ) {
      hitPlayerDamage = 38 + ctx.aggression * 8;
    }

    // 5. Spatial Audio (Footsteps & Breathing)
    this.footstepTimer -= ctx.dt;
    if (actualSpeed > 0.5 && this.footstepTimer <= 0) {
      this.footstepTimer = this.state === 'chase' ? 0.28 : 0.52;
      this.audio.playMonsterFootstep(distToPlayer, pan);
    }

    this.breathTimer -= ctx.dt;
    if (this.breathTimer <= 0) {
      this.breathTimer = this.state === 'chase' ? 1.1 : 2.6;
      this.audio.playMonsterBreath(distToPlayer, pan);
    }

    // 6. Update 3D Rig Transform & Animation
    this.rig.root.position.copy(this.position);
    this.rig.root.rotation.y = this.yaw;
    this.rig.animate(this.state, actualSpeed, ctx.time, ctx.dt);

    return {
      distance: distToPlayer,
      state: this.state,
      hitPlayerDamage,
      spottedTrigger,
      lockerRattleEvent,
    };
  }
}
