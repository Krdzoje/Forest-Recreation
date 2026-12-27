import RAPIER from '@dimforge/rapier3d-compat';
import * as THREE from 'three';

export interface PhysicsTreeBody {
  id: string;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  impacted: boolean;
  onImpact?: (pos: THREE.Vector3) => void;
  age: number;
}

export interface PhysicsLogBody {
  id: string;
  body: RAPIER.RigidBody;
  collider: RAPIER.Collider;
  mesh: THREE.Object3D;
  age: number;
}

export interface StaticBoxColliderSpec {
  x: number;
  y: number;
  z: number;
  halfW: number;
  halfH: number;
  halfD: number;
  rotation: number;
}

/**
 * Rapier3D physics world (`@dimforge/rapier3d-compat`) powering realistic falling trees,
 * rolling/tumbling logs, ground slope collision, and physical object interactions.
 * Initializes WASM asynchronously so the first frame renders instantaneously without blocking.
 */
export class ForestPhysics {
  private world: RAPIER.World | null = null;
  private ready = false;
  private initializing = false;
  private groundCollider: RAPIER.Collider | null = null;
  private staticBoxSpecs: StaticBoxColliderSpec[] = [];
  private staticBoxColliders: RAPIER.Collider[] = [];
  private treeBodies = new Map<string, PhysicsTreeBody>();
  private logBodies = new Map<string, PhysicsLogBody>();
  private accum = 0;
  private readonly fixedStep = 1 / 60;
  private readonly maxLogs = 40;
  private readonly heightfieldSize = 220;
  private readonly heightfieldSafeBound = 104;
  private getHeight: ((x: number, z: number) => number) | null = null;
  private _pos = new THREE.Vector3();

  public async init(getHeight: (x: number, z: number) => number): Promise<boolean> {
    this.getHeight = getHeight;
    if (this.ready || this.initializing) return this.ready;
    this.initializing = true;
    try {
      await RAPIER.init();
      this.world = new RAPIER.World({ x: 0.0, y: -9.81, z: 0.0 });
      this.buildTerrainHeightfield(getHeight);
      this.rebuildStaticBoxes();
      this.ready = true;
      return true;
    } catch (err) {
      console.warn('[Physics] Rapier WASM initialization failed, using kinematic fallback:', err);
      this.ready = false;
      return false;
    } finally {
      this.initializing = false;
    }
  }

  public isReady(): boolean {
    return this.ready && this.world !== null;
  }

  public registerStaticBoxes(boxes: StaticBoxColliderSpec[]): void {
    this.staticBoxSpecs = boxes.slice();
    if (this.world && this.ready) {
      this.rebuildStaticBoxes();
    }
  }

  private rebuildStaticBoxes(): void {
    if (!this.world) return;
    for (const col of this.staticBoxColliders) {
      this.world.removeCollider(col, true);
    }
    this.staticBoxColliders = [];
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    for (const b of this.staticBoxSpecs) {
      e.set(0, b.rotation, 0);
      q.setFromEuler(e);
      const desc = RAPIER.ColliderDesc.cuboid(b.halfW, b.halfH, b.halfD)
        .setTranslation(b.x, b.y, b.z)
        .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
        .setFriction(0.75)
        .setRestitution(0.14);
      this.staticBoxColliders.push(this.world.createCollider(desc));
    }
  }

  public rebuildTerrain(getHeight: (x: number, z: number) => number): void {
    this.getHeight = getHeight;
    if (!this.world) return;
    if (this.groundCollider) {
      this.world.removeCollider(this.groundCollider, true);
      this.groundCollider = null;
    }
    this.buildTerrainHeightfield(getHeight);
    this.rebuildStaticBoxes();
  }

  private buildTerrainHeightfield(getHeight: (x: number, z: number) => number): void {
    if (!this.world) return;
    // Sample a clean 64x64 heightfield across the 220m core wilderness for accurate rolling & bounce
    const rows = 64;
    const cols = 64;
    const size = this.heightfieldSize;
    const heights = new Float32Array((rows + 1) * (cols + 1));

    // Rapier heightfield column-major ordering: index = c * (rows + 1) + r
    for (let c = 0; c <= cols; c++) {
      const wx = (c / cols - 0.5) * size;
      for (let r = 0; r <= rows; r++) {
        const wz = (r / rows - 0.5) * size;
        heights[c * (rows + 1) + r] = getHeight(wx, wz);
      }
    }

    const colliderDesc = RAPIER.ColliderDesc.heightfield(rows, cols, heights, {
      x: size,
      y: 1.0,
      z: size,
    })
      .setFriction(0.78)
      .setRestitution(0.12);

    this.groundCollider = this.world.createCollider(colliderDesc);
  }

  /**
   * Registers a felled tree trunk as a dynamic Rapier rigid body tipped away from the player.
   * Uses a capsule aligned with the tree mesh (pivot shifted to bottom-center via collider offset).
   */
  public spawnFallingTree(
    id: string,
    mesh: THREE.Object3D,
    x: number,
    baseY: number,
    z: number,
    height: number,
    radius: number,
    fallDirX: number,
    fallDirZ: number,
    onImpact?: (pos: THREE.Vector3) => void,
  ): boolean {
    if (!this.world || !this.ready) return false;

    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, baseY + 0.52, z)
      .setLinearDamping(0.22)
      .setAngularDamping(0.38)
      .setCcdEnabled(true);
    const body = this.world.createRigidBody(bodyDesc);

    const halfH = Math.max(0.5, (height * 0.68) * 0.5);
    const colRadius = Math.max(0.18, radius * 0.92);
    const colliderDesc = RAPIER.ColliderDesc.capsule(halfH, colRadius)
      .setTranslation(0, halfH + colRadius * 0.4, 0)
      .setDensity(680)
      .setFriction(0.82)
      .setRestitution(0.08);
    const collider = this.world.createCollider(colliderDesc, body);

    // Apply initial realistic lumberjack hinge impulse pushing the crown cleanly away from player
    const mass = body.mass();
    body.applyTorqueImpulse(
      {
        x: fallDirZ * mass * height * 1.15,
        y: 0,
        z: -fallDirX * mass * height * 1.15,
      },
      true,
    );
    body.applyImpulse(
      {
        x: fallDirX * mass * 0.65,
        y: 0,
        z: fallDirZ * mass * 0.65,
      },
      true,
    );

    this.treeBodies.set(id, { id, body, collider, mesh, impacted: false, onImpact, age: 0 });
    return true;
  }

  public removeTreeBody(id: string): void {
    const rec = this.treeBodies.get(id);
    if (!rec || !this.world) return;
    this.world.removeRigidBody(rec.body);
    this.treeBodies.delete(id);
  }

  /**
   * Registers a dropped/harvested wooden log as a dynamic rolling Rapier cylinder/capsule
   * so logs bounce realistically off terrain slopes and roll slightly after landing.
   */
  public spawnRollingLog(
    id: string,
    mesh: THREE.Object3D,
    x: number,
    y: number,
    z: number,
    length = 1.45,
    radius = 0.2,
    impulseX = 0,
    impulseZ = 0,
  ): boolean {
    if (!this.world || !this.ready) return false;
    // Outside the Rapier heightfield, keep logs grounded kinematically so they never fall into the void
    if (Math.abs(x) > this.heightfieldSafeBound || Math.abs(z) > this.heightfieldSafeBound) {
      return false;
    }

    // Enforce mobile-safe active rigid-body cap
    if (this.logBodies.size >= this.maxLogs) {
      const oldestKey = this.logBodies.keys().next().value;
      if (oldestKey) this.removeLogBody(oldestKey);
    }

    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, mesh.rotation.y, 0));
    const bodyDesc = RAPIER.RigidBodyDesc.dynamic()
      .setTranslation(x, y + 0.32, z)
      .setRotation({ x: q.x, y: q.y, z: q.z, w: q.w })
      .setLinearDamping(0.32)
      .setAngularDamping(0.55);
    const body = this.world.createRigidBody(bodyDesc);

    const colliderDesc = RAPIER.ColliderDesc.cylinder(Math.max(0.25, length * 0.45), radius)
      .setTranslation(0, 0.2, 0)
      .setRotation({ x: 0, y: 0, z: Math.SQRT1_2, w: Math.SQRT1_2 })
      .setDensity(540)
      .setFriction(0.72)
      .setRestitution(0.18);
    const collider = this.world.createCollider(colliderDesc, body);

    if (impulseX !== 0 || impulseZ !== 0) {
      const m = body.mass();
      body.applyImpulse({ x: impulseX * m, y: 1.4 * m, z: impulseZ * m }, true);
    }

    this.logBodies.set(id, { id, body, collider, mesh, age: 0 });
    return true;
  }

  public removeLogBody(id: string): void {
    const rec = this.logBodies.get(id);
    if (!rec || !this.world) return;
    this.world.removeRigidBody(rec.body);
    this.logBodies.delete(id);
  }

  public getLogPosition(id: string): { x: number; y: number; z: number } | null {
    const rec = this.logBodies.get(id);
    if (!rec) return null;
    const t = rec.body.translation();
    return { x: t.x, y: t.y, z: t.z };
  }

  public step(dt: number): void {
    if (!this.world || !this.ready) return;

    this.accum = Math.min(this.accum + dt, 0.1);
    while (this.accum >= this.fixedStep) {
      this.world.step();
      this.accum -= this.fixedStep;
    }

    // Sync falling tree meshes directly to Rapier rigid bodies & detect physical ground impact
    for (const rec of this.treeBodies.values()) {
      rec.age += dt;
      const t = rec.body.translation();
      const r = rec.body.rotation();
      rec.mesh.position.set(t.x, t.y, t.z);
      rec.mesh.quaternion.set(r.x, r.y, r.z, r.w);

      if (!rec.impacted && rec.age > 0.35) {
        const upY = 1 - 2 * (r.x * r.x + r.z * r.z);
        if (upY < 0.25) {
          rec.impacted = true;
          this._pos.set(t.x, t.y, t.z);
          rec.onImpact?.(this._pos);
        }
      }
    }

    // Sync rolling/dropped log meshes to Rapier rigid bodies & prevent slope tunneling or edge fall-off
    for (const rec of this.logBodies.values()) {
      rec.age += dt;
      const t = rec.body.translation();
      let cx = t.x;
      let cy = t.y;
      let cz = t.z;
      let corrected = false;
      if (Math.abs(cx) > this.heightfieldSafeBound) {
        cx = Math.sign(cx) * this.heightfieldSafeBound;
        corrected = true;
      }
      if (Math.abs(cz) > this.heightfieldSafeBound) {
        cz = Math.sign(cz) * this.heightfieldSafeBound;
        corrected = true;
      }
      if (this.getHeight) {
        const floorY = this.getHeight(cx, cz) + 0.08;
        if (cy < floorY) {
          cy = floorY;
          corrected = true;
        }
      }
      if (corrected) {
        rec.body.setTranslation({ x: cx, y: cy, z: cz }, true);
        const vel = rec.body.linvel();
        rec.body.setLinvel(
          {
            x: Math.abs(t.x) > this.heightfieldSafeBound ? 0 : vel.x * 0.4,
            y: Math.max(0, vel.y),
            z: Math.abs(t.z) > this.heightfieldSafeBound ? 0 : vel.z * 0.4,
          },
          true,
        );
      } else if (rec.body.isSleeping()) {
        continue;
      }
      const r = rec.body.rotation();
      rec.mesh.position.set(cx, cy, cz);
      rec.mesh.quaternion.set(r.x, r.y, r.z, r.w);
    }
  }

  public clearDynamicBodies(): void {
    if (!this.world) return;
    for (const rec of this.treeBodies.values()) {
      this.world.removeRigidBody(rec.body);
    }
    this.treeBodies.clear();
    for (const rec of this.logBodies.values()) {
      this.world.removeRigidBody(rec.body);
    }
    this.logBodies.clear();
  }

  public dispose(): void {
    this.clearDynamicBodies();
    if (this.world) {
      this.world.free();
      this.world = null;
    }
    this.ready = false;
  }
}
