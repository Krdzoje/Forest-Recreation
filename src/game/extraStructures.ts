import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { StructureType } from './types';

/**
 * Multi-part composite 3D meshes for the 20 new buildable structures:
 * houses, tree sheds, barn, windmill (animated sails!), silo, greenhouse, farm shed,
 * coop, animal pen, stone well, rain collector, hay bale stack, scarecrow, footbridge,
 * cooking hearth, lantern post, dining table, and trading stall.
 */
export function buildExtraStructureMesh(
  type: StructureType,
  textures: ProceduralTextureSet,
  isPreview = false,
): THREE.Group | null {
  const group = new THREE.Group();
  const logMat = new THREE.MeshStandardMaterial({
    map: textures.pineBarkColor,
    normalMap: textures.pineBarkNormal,
    roughness: 0.92,
    color: 0x76593e,
  });
  const plankMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    normalMap: textures.woodPlankNormal,
    roughness: 0.8,
    color: 0xa6835c,
  });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x4b3624, roughness: 0.88 });
  const barnRedMat = new THREE.MeshStandardMaterial({
    map: textures.woodPlankColor,
    roughness: 0.78,
    color: 0x8e332c,
  });
  const trimWhiteMat = new THREE.MeshStandardMaterial({ color: 0xd8d3c8, roughness: 0.72 });
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.rockColor,
    normalMap: textures.rockNormal,
    roughness: 0.88,
    color: 0x7b8079,
  });
  const slateMat = new THREE.MeshStandardMaterial({ color: 0x3b444b, roughness: 0.65, metalness: 0.12 });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x5c6469, roughness: 0.35, metalness: 0.82 });
  const hayMat = new THREE.MeshStandardMaterial({ color: 0xdab84e, roughness: 0.95 });
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0xc9be9f, roughness: 0.9, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x9cd2db,
    roughness: 0.15,
    metalness: 0.1,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });
  const lanternMat = new THREE.MeshStandardMaterial({
    color: 0xffd996,
    emissive: 0xffa63d,
    emissiveIntensity: isPreview ? 0.2 : 1.4,
    roughness: 0.22,
  });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3b8aa3,
    roughness: 0.12,
    metalness: 0.18,
  });

  switch (type) {
    case 'tree_shed': {
      // Elevated wooden tree shed on 4 sturdy timber stilts with ladder & lantern
      for (const [lx, lz] of [[-1.3, -1.2], [1.3, -1.2], [-1.3, 1.2], [1.3, 1.2]]) {
        const stilt = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 1.65, 8), logMat);
        stilt.position.set(lx, 0.82, lz);
        group.add(stilt);
      }
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.2, 3.0), plankMat);
      deck.position.y = 1.65;
      const wallB = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.9, 0.2), plankMat);
      wallB.position.set(0, 2.7, -1.2);
      const wallL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.9, 2.5), plankMat);
      wallL.position.set(-1.3, 2.7, -0.05);
      const wallR = wallL.clone();
      wallR.position.x = 1.3;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 3.4), darkWoodMat);
      roof.position.set(0, 3.72, 0);
      roof.rotation.x = 0.18;
      const ladder = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.9, 0.12), logMat);
      ladder.position.set(0, 0.85, 1.55);
      ladder.rotation.x = -0.25;
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.24, 0.2), lanternMat);
      lamp.position.set(1.2, 3.15, 1.2);
      group.add(deck, wallB, wallL, wallR, roof, ladder, lamp);
      break;
    }
    case 'log_cabin': {
      // Classic notched log cabin with stone chimney & warm windows
      const base = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.34, 5.0), stoneMat);
      base.position.y = 0.17;
      const body = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.6, 4.6), logMat);
      body.position.y = 1.64;
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.22, 5.4), darkWoodMat);
      roofL.position.set(-1.45, 3.62, 0);
      roofL.rotation.z = 0.56;
      const roofR = roofL.clone();
      roofR.position.x = 1.45;
      roofR.rotation.z = -0.56;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.82, 4.9, 0.82), stoneMat);
      chimney.position.set(2.1, 2.45, -1.2);
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.05, 0.2), darkWoodMat);
      door.position.set(0, 1.32, 2.32);
      const winL = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 0.16), lanternMat);
      winL.position.set(-1.55, 1.78, 2.32);
      const winR = winL.clone();
      winR.position.x = 1.55;
      const porch = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.18, 1.25), plankMat);
      porch.position.set(0, 0.26, 2.85);
      group.add(base, body, roofL, roofR, chimney, door, winL, winR, porch);
      break;
    }
    case 'stone_house': {
      // Solid stone masonry cottage with slate gable roof
      const walls = new THREE.Mesh(new THREE.BoxGeometry(5.4, 2.8, 4.8), stoneMat);
      walls.position.y = 1.4;
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.2, 5.4), slateMat);
      roofL.position.set(-1.45, 3.45, 0);
      roofL.rotation.z = 0.58;
      const roofR = roofL.clone();
      roofR.position.x = 1.45;
      roofR.rotation.z = -0.58;
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.1, 0.18), darkWoodMat);
      door.position.set(0, 1.05, 2.42);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.18, 0.24), logMat);
      trim.position.set(0, 2.15, 2.42);
      const win = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.82, 0.16), lanternMat);
      win.position.set(-1.6, 1.65, 2.42);
      const win2 = win.clone();
      win2.position.x = 1.6;
      const chimney = new THREE.Mesh(new THREE.BoxGeometry(0.75, 4.5, 0.75), stoneMat);
      chimney.position.set(-2.0, 2.25, -1.4);
      group.add(walls, roofL, roofR, door, trim, win, win2, chimney);
      break;
    }
    case 'two_story_house': {
      // Tall homestead house with upper balcony, railings, and double gables
      const f1 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.8, 5.6), plankMat);
      f1.position.y = 1.4;
      const f2 = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.6, 5.6), logMat);
      f2.position.y = 4.1;
      const balcony = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.18, 1.4), plankMat);
      balcony.position.set(0, 2.85, 3.35);
      const rail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.12, 0.12), trimWhiteMat);
      rail.position.set(0, 3.65, 3.98);
      for (const rx of [-3.2, -1.6, 0, 1.6, 3.2]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.85, 0.14), trimWhiteMat);
        p.position.set(rx, 3.28, 3.98);
        group.add(p);
      }
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.22, 6.4), slateMat);
      roofL.position.set(-1.85, 6.18, 0);
      roofL.rotation.z = 0.56;
      const roofR = roofL.clone();
      roofR.position.x = 1.85;
      roofR.rotation.z = -0.56;
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.15, 0.2), darkWoodMat);
      door.position.set(0, 1.08, 2.82);
      for (const [wx, wy] of [[-2.1, 1.65], [2.1, 1.65], [-2.1, 4.2], [0, 4.2], [2.1, 4.2]]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.86, 0.16), lanternMat);
        w.position.set(wx, wy, 2.82);
        group.add(w);
      }
      group.add(f1, f2, balcony, rail, roofL, roofR, door);
      break;
    }
    case 'barn': {
      // Classic red-trimmed wooden barn with pitched gambrel roof & cross-braced doors
      const main = new THREE.Mesh(new THREE.BoxGeometry(6.8, 3.8, 6.0), barnRedMat);
      main.position.y = 1.9;
      const loft = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.8, 6.0), barnRedMat);
      loft.position.y = 4.65;
      const roofL = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.2, 6.6), slateMat);
      roofL.position.set(-1.7, 5.55, 0);
      roofL.rotation.z = 0.45;
      const roofR = roofL.clone();
      roofR.position.x = 1.7;
      roofR.rotation.z = -0.45;
      const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.9, 0.18), trimWhiteMat);
      doorFrame.position.set(0, 1.45, 3.04);
      const doorIn = new THREE.Mesh(new THREE.BoxGeometry(2.2, 2.65, 0.22), darkWoodMat);
      doorIn.position.set(0, 1.38, 3.06);
      const loftWin = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 0.18), trimWhiteMat);
      loftWin.position.set(0, 4.35, 3.04);
      group.add(main, loft, roofL, roofR, doorFrame, doorIn, loftWin);
      break;
    }
    case 'windmill': {
      // Tall tapered wooden windmill tower with 4 rotating lattice sails!
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 2.15, 7.6, 8), plankMat);
      tower.position.y = 3.8;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.25, 2.45, 1.2, 8), stoneMat);
      base.position.y = 0.6;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.45, 1.55, 8), slateMat);
      cap.position.y = 8.35;
      const sailsPivot = new THREE.Group();
      sailsPivot.name = 'WindmillSails';
      sailsPivot.position.set(0, 7.1, 1.38);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.55, 10), metalMat);
      hub.rotation.x = Math.PI / 2;
      sailsPivot.add(hub);
      for (let i = 0; i < 4; i++) {
        const blade = new THREE.Group();
        blade.rotation.z = (i * Math.PI) / 2;
        const spar = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3.8, 0.12), darkWoodMat);
        spar.position.y = 1.9;
        const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 2.95), fabricMat);
        sail.position.set(0.46, 2.15, 0.04);
        blade.add(spar, sail);
        sailsPivot.add(blade);
      }
      group.add(base, tower, cap, sailsPivot);
      break;
    }
    case 'silo': {
      const body = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.58, 6.2, 16), plankMat);
      body.position.y = 3.1;
      const dome = new THREE.Mesh(new THREE.SphereGeometry(1.56, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), metalMat);
      dome.position.y = 6.2;
      for (const hy of [1.1, 2.5, 3.9, 5.3]) {
        const hoop = new THREE.Mesh(new THREE.TorusGeometry(1.59, 0.05, 6, 20), metalMat);
        hoop.rotation.x = Math.PI / 2;
        hoop.position.y = hy;
        group.add(hoop);
      }
      group.add(body, dome);
      break;
    }
    case 'greenhouse': {
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.55, 3.4), stoneMat);
      base.position.y = 0.275;
      const glassBody = new THREE.Mesh(new THREE.BoxGeometry(4.5, 2.0, 3.3), glassMat);
      glassBody.position.y = 1.55;
      for (const px of [-2.2, 0, 2.2]) {
        for (const pz of [-1.6, 1.6]) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.15, 0.12), logMat);
          p.position.set(px, 1.6, pz);
          group.add(p);
        }
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.8, 1.15, 4), glassMat);
      roof.scale.set(1.22, 1, 0.92);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.12;
      // Raised green planter boxes inside
      const bedMat = new THREE.MeshStandardMaterial({ color: 0x4b7f36, roughness: 0.9 });
      for (const bz of [-0.95, 0.95]) {
        const bed = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.42, 0.78), bedMat);
        bed.position.set(0, 0.72, bz);
        group.add(bed);
      }
      group.add(base, glassBody, roof);
      break;
    }
    case 'farm_shed': {
      const floor = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.16, 2.6), plankMat);
      floor.position.y = 0.08;
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.18), plankMat);
      back.position.set(0, 1.18, -1.2);
      const lWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.2, 2.4), plankMat);
      lWall.position.set(-1.55, 1.18, 0);
      const rWall = lWall.clone();
      rWall.position.x = 1.55;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.15, 3.0), darkWoodMat);
      roof.position.set(0, 2.42, 0.05);
      roof.rotation.x = 0.2;
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.7), hayMat);
      crate.position.set(-0.85, 0.48, -0.5);
      group.add(floor, back, lWall, rWall, roof, crate);
      break;
    }
    case 'chicken_coop': {
      for (const [lx, lz] of [[-0.9, -0.7], [0.9, -0.7], [-0.9, 0.7], [0.9, 0.7]]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.6, 0.14), logMat);
        leg.position.set(lx, 0.3, lz);
        group.add(leg);
      }
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.25, 1.65), plankMat);
      box.position.y = 1.22;
      const roof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.15, 2.0), barnRedMat);
      roof.position.y = 1.98;
      roof.rotation.x = 0.18;
      const ramp = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.1, 1.5), plankMat);
      ramp.position.set(0, 0.42, 1.25);
      ramp.rotation.x = 0.56;
      group.add(box, roof, ramp);
      break;
    }
    case 'animal_pen': {
      // Split-rail fenced corral with water trough and hay rack
      const posts = [
        [-2.8, -2.4], [0, -2.4], [2.8, -2.4],
        [-2.8, 0], [2.8, 0],
        [-2.8, 2.4], [2.8, 2.4],
      ];
      for (const [px, pz] of posts) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 1.35, 7), logMat);
        post.position.set(px, 0.68, pz);
        group.add(post);
      }
      const rails: Array<[number, number, number, number]> = [
        [0, -2.4, 5.7, 0],
        [-2.8, 0, 4.9, Math.PI / 2],
        [2.8, 0, 4.9, Math.PI / 2],
      ];
      for (const [rx, rz, len, rot] of rails) {
        for (const ry of [0.48, 0.96]) {
          const r = new THREE.Mesh(new THREE.BoxGeometry(len, 0.11, 0.12), plankMat);
          r.position.set(rx, ry, rz);
          r.rotation.y = rot;
          group.add(r);
        }
      }
      const trough = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.48, 0.65), logMat);
      trough.position.set(-1.3, 0.24, -1.5);
      const tWater = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 0.48), waterMat);
      tWater.rotation.x = -Math.PI / 2;
      tWater.position.set(-1.3, 0.49, -1.5);
      const hay = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.62, 0.72), hayMat);
      hay.position.set(1.5, 0.31, -1.5);
      group.add(trough, tWater, hay);
      break;
    }
    case 'watering_well': {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.02, 1.05, 12, 1, true), stoneMat);
      ring.position.y = 0.52;
      const innerWater = new THREE.Mesh(new THREE.CircleGeometry(0.84, 12), waterMat);
      innerWater.rotation.x = -Math.PI / 2;
      innerWater.position.y = 0.72;
      for (const sx of [-0.88, 0.88]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), logMat);
        post.position.set(sx, 1.55, 0);
        group.add(post);
      }
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.55, 1.15, 4), darkWoodMat);
      roof.rotation.y = Math.PI / 4;
      roof.position.y = 3.0;
      const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6), metalMat);
      axle.rotation.z = Math.PI / 2;
      axle.position.y = 1.95;
      group.add(ring, innerWater, roof, axle);
      break;
    }
    case 'rain_collector': {
      // Log frame stand (The Forest style) holding an inverted Turtle Shell basin filled with rainwater!
      const postPositions: Array<[number, number]> = [
        [-0.52, -0.52], [0.52, -0.52], [-0.52, 0.52], [0.52, 0.52],
      ];
      for (const [px, pz] of postPositions) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.88, 7), logMat);
        post.position.set(px, 0.44, pz);
        group.add(post);
      }
      for (const bz of [-0.52, 0.52]) {
        const railX = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.16, 6), logMat);
        railX.rotation.z = Math.PI / 2;
        railX.position.set(0, 0.62, bz);
        group.add(railX);
      }
      for (const bx of [-0.52, 0.52]) {
        const railZ = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 1.16, 6), logMat);
        railZ.rotation.x = Math.PI / 2;
        railZ.position.set(bx, 0.62, 0);
        group.add(railZ);
      }
      const shellMat = new THREE.MeshStandardMaterial({ color: 0x466838, roughness: 0.72, metalness: 0.05 });
      const rimMat = new THREE.MeshStandardMaterial({ color: 0xb8a87e, roughness: 0.78 });
      const shellBasin = new THREE.Mesh(
        new THREE.SphereGeometry(0.58, 14, 9, 0, Math.PI * 2, Math.PI * 0.48, Math.PI * 0.52),
        shellMat,
      );
      shellBasin.scale.set(1.06, 0.72, 1.24);
      shellBasin.position.y = 0.88;
      const shellRim = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.042, 7, 16), rimMat);
      shellRim.rotation.x = Math.PI / 2;
      shellRim.scale.set(1.05, 1.23, 1);
      shellRim.position.y = 0.89;
      const waterTop = new THREE.Mesh(new THREE.CircleGeometry(0.53, 14), waterMat);
      waterTop.rotation.x = -Math.PI / 2;
      waterTop.scale.set(1.02, 1.2, 1);
      waterTop.position.y = 0.85;
      group.add(shellBasin, shellRim, waterTop);
      break;
    }
    case 'hay_bale_stack': {
      const specs: Array<[number, number, number, number]> = [
        [-0.65, 0.36, 0, 0.06],
        [0.65, 0.36, 0, -0.04],
        [0, 0.36, -0.82, 0.12],
        [0, 1.05, -0.3, -0.1],
      ];
      for (const [bx, by, bz, ry] of specs) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.68, 0.72), hayMat);
        b.position.set(bx, by, bz);
        b.rotation.y = ry;
        group.add(b);
      }
      break;
    }
    case 'scarecrow': {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.25, 6), logMat);
      pole.position.y = 1.12;
      const arms = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.75, 6), logMat);
      arms.rotation.z = Math.PI / 2;
      arms.position.y = 1.52;
      const coat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.92, 0.32), barnRedMat);
      coat.position.y = 1.24;
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 10, 8), hayMat);
      head.position.y = 1.98;
      const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 10), darkWoodMat);
      brim.position.y = 2.18;
      const crown = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.38, 8), darkWoodMat);
      crown.position.y = 2.38;
      group.add(pole, arms, coat, head, brim, crown);
      break;
    }
    case 'wooden_bridge': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.18, 5.2), plankMat);
      deck.position.y = 0.52;
      group.add(deck);
      for (const sx of [-1.12, 1.12]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.12, 5.2), logMat);
        rail.position.set(sx, 1.32, 0);
        group.add(rail);
        for (const rz of [-2.3, 0, 2.3]) {
          const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.35, 0.14), logMat);
          p.position.set(sx, 0.68, rz);
          group.add(p);
        }
      }
      break;
    }
    case 'campfire_grill': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.28, 0.34, 10), stoneMat);
      base.position.y = 0.17;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 1.95, 6), metalMat);
        leg.position.set(Math.cos(a) * 0.68, 0.92, Math.sin(a) * 0.68);
        leg.rotation.z = Math.cos(a) * 0.34;
        leg.rotation.x = -Math.sin(a) * 0.34;
        group.add(leg);
      }
      const grate = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.06, 12), metalMat);
      grate.position.y = 0.68;
      const ember = new THREE.Mesh(new THREE.SphereGeometry(0.24, 8, 6), lanternMat);
      ember.position.y = 0.38;
      group.add(base, grate, ember);
      break;
    }
    case 'lantern_post': {
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), stoneMat);
      plinth.position.y = 0.18;
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 3.1, 7), logMat);
      post.position.y = 1.75;
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.1), darkWoodMat);
      arm.position.set(0.35, 3.18, 0);
      const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.28), lanternMat);
      lamp.position.set(0.65, 2.86, 0);
      if (!isPreview) {
        const pLight = new THREE.PointLight(0xffb562, 14, 18, 1.5);
        pLight.position.set(0.65, 2.86, 0);
        group.add(pLight);
      }
      group.add(plinth, post, arm, lamp);
      break;
    }
    case 'wooden_table': {
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.12, 1.1), plankMat);
      top.position.y = 0.78;
      for (const lx of [-0.85, 0.85]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.76, 1.0), logMat);
        leg.position.set(lx, 0.38, 0);
        group.add(leg);
      }
      for (const bz of [-0.88, 0.88]) {
        const bench = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.09, 0.38), plankMat);
        bench.position.set(0, 0.44, bz);
        group.add(bench);
      }
      group.add(top);
      break;
    }
    case 'market_stall': {
      const counter = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.92, 1.15), plankMat);
      counter.position.set(0, 0.46, 0.2);
      for (const [px, pz] of [[-1.45, -0.7], [1.45, -0.7], [-1.45, 0.72], [1.45, 0.72]]) {
        const p = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.45, 0.14), logMat);
        p.position.set(px, 1.22, pz);
        group.add(p);
      }
      const awning = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 2.0), barnRedMat);
      awning.position.set(0, 2.42, 0.05);
      awning.rotation.x = 0.22;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 2.02), trimWhiteMat);
      stripe.position.set(0, 2.43, 0.05);
      stripe.rotation.x = 0.22;
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.55), hayMat);
      basket.position.set(-0.7, 1.1, 0.2);
      group.add(counter, awning, stripe, basket);
      break;
    }
    case 'wall_piece': {
      // Stacked horizontal notched logs — classic Forest wall segment (3.0m wide x 2.7m tall)
      for (let i = 0; i < 9; i++) {
        const log = new THREE.Mesh(new THREE.CylinderGeometry(0.155, 0.16, 3.08, 8), logMat);
        log.rotation.z = Math.PI / 2;
        log.position.set(0, 0.15 + i * 0.295, (i % 2 === 0 ? 0.01 : -0.01));
        group.add(log);
      }
      for (const px of [-1.42, 1.42]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.85, 8), darkWoodMat);
        post.position.set(px, 1.42, 0);
        group.add(post);
      }
      break;
    }
    case 'door_frame': {
      // Split stacked logs around a crisp central 1.2m × 2.1m open doorway
      for (const sx of [-1.05, 1.05]) {
        for (let i = 0; i < 7; i++) {
          const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.145, 0.92, 8), logMat);
          log.rotation.z = Math.PI / 2;
          log.position.set(sx, 0.15 + i * 0.29, 0);
          group.add(log);
        }
        const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.18, 0.28), darkWoodMat);
        jamb.position.set(sx > 0 ? 0.62 : -0.62, 1.09, 0);
        group.add(jamb);
      }
      for (let i = 0; i < 2; i++) {
        const header = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.08, 8), logMat);
        header.rotation.z = Math.PI / 2;
        header.position.set(0, 2.28 + i * 0.29, 0);
        group.add(header);
      }
      const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 0.32), darkWoodMat);
      lintel.position.set(0, 2.14, 0);
      group.add(lintel);
      break;
    }
    case 'door_piece': {
      // Swinging planked door hinged on the left side ('DoorPivot')
      const pivot = new THREE.Group();
      pivot.name = 'DoorPivot';
      pivot.position.set(-0.56, 0, 0);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.08, 0.12), plankMat);
      panel.position.set(0.56, 1.04, 0);
      for (const ry of [0.42, 1.62]) {
        const brace = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.16, 0.16), darkWoodMat);
        brace.position.set(0.56, ry, 0);
        pivot.add(brace);
      }
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), metalMat);
      handle.position.set(0.96, 1.02, 0.1);
      const handleBack = handle.clone();
      handleBack.position.z = -0.1;
      pivot.add(panel, handle, handleBack);
      group.add(pivot);
      break;
    }
    case 'window_frame': {
      // Log wall with framed open window opening
      for (let i = 0; i < 3; i++) {
        const bot = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 3.08, 8), logMat);
        bot.rotation.z = Math.PI / 2;
        bot.position.set(0, 0.15 + i * 0.29, 0);
        group.add(bot);
      }
      for (const sx of [-1.06, 1.06]) {
        for (let i = 0; i < 4; i++) {
          const side = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 0.9, 8), logMat);
          side.rotation.z = Math.PI / 2;
          side.position.set(sx, 1.02 + i * 0.29, 0);
          group.add(side);
        }
      }
      for (let i = 0; i < 2; i++) {
        const top = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.15, 3.08, 8), logMat);
        top.rotation.z = Math.PI / 2;
        top.position.set(0, 2.22 + i * 0.29, 0);
        group.add(top);
      }
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.1, 0.34), darkWoodMat);
      sill.position.set(0, 0.9, 0);
      const pane = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.12, 0.05), glassMat);
      pane.position.set(0, 1.5, 0);
      group.add(sill, pane);
      break;
    }
    case 'floor_piece': {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.2, 3.1), plankMat);
      deck.position.y = 0.12;
      for (const bx of [-1.2, 0, 1.2]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 3.04), darkWoodMat);
        beam.position.set(bx, 0.06, 0);
        group.add(beam);
      }
      group.add(deck);
      break;
    }
    case 'roof_piece': {
      const slope = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.18, 3.4), darkWoodMat);
      slope.position.set(0, 1.45, 0);
      slope.rotation.x = 0.42;
      for (const bx of [-1.35, 1.35]) {
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.22, 3.3), logMat);
        rafter.position.set(bx, 1.34, 0);
        rafter.rotation.x = 0.42;
        group.add(rafter);
      }
      group.add(slope);
      break;
    }
    case 'stairs_piece': {
      // 7 sturdy walkable timber steps rising 2.1m over 3.0m run
      for (let i = 0; i < 7; i++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.48), plankMat);
        step.position.set(0, 0.18 + i * 0.3, -1.25 + i * 0.42);
        group.add(step);
      }
      for (const sx of [-0.72, 0.72]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.22, 3.45), darkWoodMat);
        rail.position.set(sx, 1.05, 0.02);
        rail.rotation.x = -0.62;
        group.add(rail);
      }
      break;
    }
    case 'fence_gate': {
      // Twin sturdy fence posts + swinging wooden gate pivot ('GatePivot')
      for (const px of [-1.18, 1.18]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 1.38, 8), logMat);
        post.position.set(px, 0.69, 0);
        group.add(post);
      }
      const pivot = new THREE.Group();
      pivot.name = 'GatePivot';
      pivot.position.set(-1.08, 0, 0);
      for (const ry of [0.42, 0.88]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.12, 0.12), plankMat);
        rail.position.set(1.07, ry, 0);
        pivot.add(rail);
      }
      const diag = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.1, 0.1), darkWoodMat);
      diag.position.set(1.07, 0.65, 0);
      diag.rotation.z = 0.22;
      pivot.add(diag);
      group.add(pivot);
      break;
    }
    case 'torch_stand': {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.18, 8), stoneMat);
      base.position.y = 0.09;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 1.65, 7), logMat);
      pole.position.y = 0.92;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.1, 0.22, 8), metalMat);
      cup.position.y = 1.76;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.14, 0.42, 8),
        new THREE.MeshBasicMaterial({ color: 0xffa632 }),
      );
      flame.position.y = 2.02;
      const core = new THREE.Mesh(
        new THREE.ConeGeometry(0.07, 0.24, 6),
        new THREE.MeshBasicMaterial({ color: 0xfff0a0 }),
      );
      core.position.y = 1.96;
      if (!isPreview) {
        const light = new THREE.PointLight(0xffa94d, 11, 14, 1.6);
        light.position.y = 2.15;
        group.add(light);
      }
      group.add(base, pole, cup, flame, core);
      break;
    }
    case 'furnace': {
      // Enclosed stone dome furnace with iron flue chimney & glowing firebox
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.28, 1.35), stoneMat);
      plinth.position.y = 0.14;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.15, 1.18), stoneMat);
      body.position.y = 0.85;
      const arch = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.2), metalMat);
      arch.position.set(0, 0.62, 0.56);
      const glow = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.36, 0.08),
        lanternMat,
      );
      glow.position.set(0, 0.58, 0.64);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.18, 1.28), stoneMat);
      cap.position.y = 1.48;
      const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 1.25, 8), stoneMat);
      flue.position.set(0, 2.15, -0.25);
      if (!isPreview) {
        const fLight = new THREE.PointLight(0xff8a30, 8.5, 10, 1.6);
        fLight.position.set(0, 0.85, 0.9);
        group.add(fLight);
      }
      group.add(plinth, body, arch, glow, cap, flue);
      break;
    }
    default:
      return null;
  }

  group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && !isPreview) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });
  return group;
}
