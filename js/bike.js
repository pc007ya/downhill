import * as THREE from 'three';
import {buildMTB} from './mtb-bike.js';
import {buildEMTB} from './emtb-bike.js';
import {attachHandContacts} from './mtb-hand-contacts.js';

function createTube(p1, p2, rTop, rBot, material, radialSegments = 12) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = Math.max(0.001, dir.length());
  const geo = new THREE.CylinderGeometry(rTop, rBot, len, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Creates a spiral coil spring mesh between two points (for Vortex DH 200 rear shock!).
 */
function createCoilSpring(p1, p2, coilRadius, wireRadius, turns, material) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  const pts = [];
  const steps = turns * 12;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const angle = t * turns * Math.PI * 2;
    pts.push(new THREE.Vector3(
      Math.cos(angle) * coilRadius,
      (t - 0.5) * len,
      Math.sin(angle) * coilRadius
    ));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const geo = new THREE.TubeGeometry(curve, steps, wireRadius, 6, false);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  return mesh;
}

/**
 * High-detail MTB wheel with 3D knobby tread lugs, sidewall ring, rim,
 * 16 spokes, hub, disc brake rotor, and optional rear 12-speed cassette.
 */
function createWheel(radius, tireWidth, rimColor, isRear = false) {
  const wheel = new THREE.Group();

  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x161618,
    roughness: 0.9,
    metalness: 0.04,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({
    color: 0x3b2f24,
    roughness: 0.85,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.25,
    metalness: 0.72,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xe4e4e7,
    roughness: 0.2,
    metalness: 0.92,
  });
  const hubMat = new THREE.MeshStandardMaterial({
    color: 0x27272a,
    roughness: 0.3,
    metalness: 0.8,
  });

  // Main Tire Carcass
  const tireMajor = radius - tireWidth * 0.48;
  const tireTube = tireWidth * 0.48;
  const tire = new THREE.Mesh(new THREE.TorusGeometry(tireMajor, tireTube, 14, 36), rubberMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  // 3D Knobby Tread Lugs around the outer circumference (24 blocks)
  const knobGeo = new THREE.BoxGeometry(tireWidth * 0.72, 0.018, 0.028);
  const knobCount = 26;
  for (let i = 0; i < knobCount; i++) {
    const a = (i / knobCount) * Math.PI * 2;
    const knob = new THREE.Mesh(knobGeo, rubberMat);
    const kr = radius - 0.004;
    knob.position.set(0, Math.cos(a) * kr, Math.sin(a) * kr);
    knob.rotation.x = a;
    wheel.add(knob);
  }

  // Subtle tanwall / dark sidewall accent strip
  const sidewall = new THREE.Mesh(
    new THREE.TorusGeometry(tireMajor - tireTube * 0.52, 0.009, 8, 32),
    sidewallMat
  );
  sidewall.rotation.y = Math.PI / 2;
  wheel.add(sidewall);

  // Deep-section Alloy/Carbon Rim
  const rimRad = radius - tireWidth * 0.96;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(rimRad, 0.017, 10, 32), rimMat);
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);

  // Hub Shell & Flanges
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.125, 14), hubMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);
  for (const side of [-1, 1]) {
    const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.01, 14), rimMat);
    flange.rotation.z = Math.PI / 2;
    flange.position.x = side * 0.036;
    wheel.add(flange);
  }

  // Ventilated Disc Brake Rotor (left side -X)
  const rotorOuter = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 6, 24), steelMat);
  rotorOuter.rotation.y = Math.PI / 2;
  rotorOuter.position.x = -0.048;
  wheel.add(rotorOuter);
  for (let i = 0; i < 6; i++) {
    const spider = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.2, 0.014), hubMat);
    spider.position.x = -0.048;
    spider.rotation.x = (i / 6) * Math.PI;
    wheel.add(spider);
  }

  // Rear 12-speed Cassette (right side +X)
  if (isRear) {
    const cogs = [0.095, 0.078, 0.062, 0.048, 0.036];
    cogs.forEach((cr, idx) => {
      const cog = new THREE.Mesh(
        new THREE.CylinderGeometry(cr, cr, 0.005, 16),
        idx === 0 ? hubMat : steelMat
      );
      cog.rotation.z = Math.PI / 2;
      cog.position.x = 0.032 + idx * 0.008;
      wheel.add(cog);
    });
  }

  // 16 Cross-Laced Spokes
  const spokeCount = 16;
  const spokeLen = rimRad * 2 - 0.02;
  const spokeGeo = new THREE.CylinderGeometry(0.0024, 0.0024, spokeLen, 4);
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI;
    const spoke = new THREE.Mesh(spokeGeo, steelMat);
    spoke.rotation.x = angle;
    spoke.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.08;
    wheel.add(spoke);
  }

  return wheel;
}

/**
 * Builds one of the 3 high-detail 3D Mountain Bikes.
 * Forward = -Z, Up = +Y, Right = +X.
 */
export function buildBike(bikeCfg) {
  if(bikeCfg.geometry === "emtb-r02") return buildEMTB(bikeCfg);
  if(bikeCfg.geometry === "mtb-r1") return attachHandContacts(buildMTB(bikeCfg));
  const root = new THREE.Group();
  const r = bikeCfg.wheelRadius;
  const isDH = bikeCfg.type === 'downhill';
  const isXC = bikeCfg.type === 'hardtail';

  const frontZ = isDH ? -0.68 : -0.61;
  const rearZ = 0.59;
  const bbPos = [0, 0.34, 0.06];
  const seatCluster = [0, isDH ? 0.72 : 0.79, 0.23];
  const headTop = [0, isDH ? 0.95 : 0.91, isDH ? -0.43 : -0.39];
  const headBot = [0, 0.76, isDH ? -0.48 : -0.44];

  const frameMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.frameColor,
    roughness: isDH ? 0.32 : 0.2,
    metalness: isXC ? 0.35 : 0.65,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.accentColor,
    roughness: 0.25,
    metalness: 0.6,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.5,
    metalness: 0.35,
  });
  const forkMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.forkColor,
    roughness: 0.28,
    metalness: 0.55,
  });
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.stanchionColor,
    roughness: 0.12,
    metalness: 0.95,
  });
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.22,
    metalness: 0.9,
  });

  const chassis = new THREE.Group();
  root.add(chassis);

  // Hydroformed Main Frame Tubes (tapered radii for organic MTB silhouette!)
  const rad = isDH ? 0.034 : isXC ? 0.023 : 0.029;
  // Head tube
  chassis.add(createTube(headBot, headTop, rad * 0.95, rad * 1.05, frameMat, 14));
  // Down tube (flared near bottom bracket)
  chassis.add(createTube(headBot, bbPos, rad * 0.95, rad * 1.25, frameMat, 14));
  // Top tube (sloping hydroformed)
  chassis.add(createTube(headTop, seatCluster, rad * 0.95, rad * 0.78, frameMat, 14));
  // Seat tube
  chassis.add(createTube(bbPos, seatCluster, rad * 0.85, rad * 0.95, frameMat, 12));
  // Headtube gusset brace
  chassis.add(createTube(
    [0, headTop[1] - 0.07, headTop[2] + 0.10],
    [0, headBot[1] - 0.06, headBot[2] + 0.09],
    rad * 0.52,
    rad * 0.52,
    accentMat
  ));

  // Brand Accent Collar / Graphic Wrap on Down Tube
  const midDown1 = [0, THREE.MathUtils.lerp(headBot[1], bbPos[1], 0.32), THREE.MathUtils.lerp(headBot[2], bbPos[2], 0.32)];
  const midDown2 = [0, THREE.MathUtils.lerp(headBot[1], bbPos[1], 0.62), THREE.MathUtils.lerp(headBot[2], bbPos[2], 0.62)];
  chassis.add(createTube(midDown1, midDown2, rad * 1.12, rad * 1.22, accentMat, 14));

  // Rear Triangle (Chainstays + Seatstays + Brake Caliper + Dropouts)
  for (const side of [-1, 1]) {
    const rearHub = [side * 0.078, r, rearZ];
    const bbSide = [side * 0.044, bbPos[1], bbPos[2]];
    const seatSide = [side * 0.042, seatCluster[1] - 0.07, seatCluster[2]];
    chassis.add(createTube(bbSide, rearHub, 0.017, 0.013, frameMat));
    chassis.add(createTube(seatSide, rearHub, 0.014, 0.012, isXC ? frameMat : accentMat));
  }
  // Rear hydraulic brake caliper on left stay
  const rearCaliper = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.045, 0.055), darkMat);
  rearCaliper.position.set(-0.062, r + 0.09, rearZ - 0.04);
  chassis.add(rearCaliper);

  // Suspension Linkage + Rear Shock (Trail & Downhill) OR Water Bottle (XC)
  if (!isXC) {
    const rockerPivot = [0, seatCluster[1] - 0.12, seatCluster[2] - 0.03];
    const shockTop = [0, seatCluster[1] - 0.13, seatCluster[2] - 0.09];
    const shockBot = [0, bbPos[1] + 0.12, bbPos[2] - 0.13];

    // CNC Rocker Link Arms
    for (const side of [-1, 1]) {
      chassis.add(createTube(
        [side * 0.038, rockerPivot[1], rockerPivot[2] + 0.05],
        [side * 0.032, shockTop[1], shockTop[2]],
        0.012, 0.012, accentMat
      ));
    }
    // Shock Body
    chassis.add(createTube(shockTop, shockBot, 0.022, 0.018, darkMat));
    if (isDH) {
      // Real 3D Spiral Coil Spring on Vortex DH 200!
      chassis.add(createCoilSpring(
        [0, THREE.MathUtils.lerp(shockTop[1], shockBot[1], 0.15), THREE.MathUtils.lerp(shockTop[2], shockBot[2], 0.15)],
        [0, THREE.MathUtils.lerp(shockTop[1], shockBot[1], 0.85), THREE.MathUtils.lerp(shockTop[2], shockBot[2], 0.85)],
        0.033, 0.0065, 7, accentMat
      ));
    } else {
      // Piggyback air shock canister on Apex Trail 140
      chassis.add(createTube(
        [0, shockTop[1] - 0.03, shockTop[2] - 0.04],
        [0, shockBot[1] + 0.08, shockBot[2] - 0.03],
        0.013, 0.013, stanchionMat
      ));
    }
  } else {
    // Sleek Water Bottle & Cage on Aero XC 100
    const bottle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.19, 12),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.4 })
    );
    bottle.position.set(0, 0.56, -0.13);
    bottle.rotation.x = 0.72;
    chassis.add(bottle);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.034, 0.035, 10), accentMat);
    cap.position.set(0, 0.64, -0.21);
    cap.rotation.x = 0.72;
    chassis.add(cap);
  }

  // Dropper Seatpost + Sculpted MTB Saddle
  const saddleY = isDH ? 0.89 : 0.96;
  const saddleZ = seatCluster[2] + 0.05;
  chassis.add(createTube(seatCluster, [0, saddleY - 0.03, saddleZ], 0.014, 0.017, stanchionMat));
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.036, 0.27), darkMat);
  saddle.position.set(0, saddleY, saddleZ + 0.015);
  saddle.castShadow = true;
  chassis.add(saddle);
  // Saddle rails
  for (const side of [-1, 1]) {
    chassis.add(createTube([side * 0.025, saddleY - 0.02, saddleZ - 0.06], [side * 0.025, saddleY - 0.02, saddleZ + 0.08], 0.004, 0.004, metalMat));
  }

  // ================= STEERING ASSEMBLY & FIRST-PERSON COCKPIT =================
  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(headTop[0], headTop[1], headTop[2]);
  chassis.add(steeringGroup);

  const relFrontAxleY = r - headTop[1];
  const relFrontAxleZ = frontZ - headTop[2];
  const forkSpan = 0.078;

  for (const side of [-1, 1]) {
    const x = side * forkSpan;
    const upperStart = [x, bikeCfg.dualCrown ? 0.07 : -0.14, 0.0];
    const midFork = [x, relFrontAxleY * 0.45, relFrontAxleZ * 0.45];
    const axleEnd = [x, relFrontAxleY, relFrontAxleZ];

    // Upper Stanchion (glossy Kashima gold or silver)
    steeringGroup.add(createTube(upperStart, midFork, isDH ? 0.021 : 0.017, isDH ? 0.021 : 0.017, stanchionMat, 14));
    // Lower Fork Leg
    steeringGroup.add(createTube(midFork, axleEnd, isDH ? 0.027 : 0.023, isDH ? 0.022 : 0.019, forkMat, 14));
    // Fork Seal Ring
    const seal = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.018, 12), darkMat);
    seal.position.set(midFork[0], midFork[1], midFork[2]);
    seal.rotation.x = 0.36;
    steeringGroup.add(seal);
  }

  // Fork Crown(s) & Fork Arch Bridge
  steeringGroup.add(createTube([-forkSpan, -0.14, 0], [forkSpan, -0.14, 0], 0.022, 0.022, forkMat));
  if (bikeCfg.dualCrown) {
    steeringGroup.add(createTube([-forkSpan, 0.055, 0], [forkSpan, 0.055, 0], 0.021, 0.021, accentMat));
  }
  // Fork lower arch bridge + Front Mudguard Fender (looks awesome in 1st-person!)
  const archY = relFrontAxleY * 0.5 + 0.04;
  const archZ = relFrontAxleZ * 0.5;
  steeringGroup.add(createTube([-forkSpan, archY, archZ], [forkSpan, archY, archZ], 0.014, 0.014, forkMat));
  const fender = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.24), darkMat);
  fender.position.set(0, archY + 0.035, archZ - 0.05);
  fender.rotation.x = 0.28;
  steeringGroup.add(fender);

  // CNC Stem + Top Cap + Faceplate Bolts (clearly visible in 1st-person!)
  const stemTop = [0, 0.11, -0.055];
  steeringGroup.add(createTube([0, 0.02, 0], [0, 0.105, 0], 0.021, 0.021, darkMat));
  steeringGroup.add(createTube([0, 0.095, 0], stemTop, 0.023, 0.023, darkMat));
  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.008, 14), accentMat);
  topCap.position.set(0, 0.112, 0);
  steeringGroup.add(topCap);

  // Wide Riser MTB Handlebars with backsweep
  const barHalfWidth = isDH ? 0.42 : isXC ? 0.36 : 0.39;
  const leftBarEnd = [-barHalfWidth, stemTop[1] + 0.035, stemTop[2] + 0.065];
  const rightBarEnd = [barHalfWidth, stemTop[1] + 0.035, stemTop[2] + 0.065];
  steeringGroup.add(createTube(stemTop, leftBarEnd, 0.0155, 0.0135, darkMat, 12));
  steeringGroup.add(createTube(stemTop, rightBarEnd, 0.0155, 0.0135, darkMat, 12));

  // Grips, Lock Rings, Hydraulic Brake Master Cylinders, Levers & Shifter Pod
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.95 });
  for (const side of [-1, 1]) {
    const end = side < 0 ? leftBarEnd : rightBarEnd;
    const inner = [side * (barHalfWidth - 0.135), stemTop[1] + 0.024, stemTop[2] + 0.044];
    steeringGroup.add(createTube(inner, end, 0.021, 0.021, gripMat, 12));

    // Inner & Outer Anodized Lock-on Rings
    for (const pt of [inner, end]) {
      const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.012, 12), accentMat);
      ring.rotation.z = Math.PI / 2;
      ring.position.set(pt[0], pt[1], pt[2]);
      steeringGroup.add(ring);
    }

    // Hydraulic Brake Reservoir & Curved Lever
    const clampX = side * (barHalfWidth - 0.165);
    const reservoir = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.022, 0.034), darkMat);
    reservoir.position.set(clampX, stemTop[1] + 0.028, stemTop[2] + 0.018);
    steeringGroup.add(reservoir);

    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.01, 0.018), metalMat);
    lever.position.set(side * (barHalfWidth - 0.135), stemTop[1] + 0.016, stemTop[2] - 0.016);
    lever.rotation.y = side * 0.24;
    steeringGroup.add(lever);

    // Curved Brake Cable dropping toward headtube
    const cableCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(clampX, stemTop[1] + 0.02, stemTop[2] - 0.005),
      new THREE.Vector3(side * 0.12, stemTop[1] - 0.04, -0.14),
      new THREE.Vector3(side * 0.03, -0.05, -0.03),
    ]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(cableCurve, 10, 0.0038, 5, false), darkMat);
    steeringGroup.add(cable);
  }

  // Front Wheel (inside steeringGroup)
  const frontWheel = createWheel(r, bikeCfg.tireWidth, bikeCfg.rimColor, false);
  frontWheel.position.set(0, relFrontAxleY, relFrontAxleZ);
  steeringGroup.add(frontWheel);

  // Rear Wheel (on root)
  const rearWheel = createWheel(r, bikeCfg.tireWidth, bikeCfg.rimColor, true);
  rearWheel.position.set(0, r, rearZ);
  root.add(rearWheel);

  // Crankset, Chainring, Chain & Flat MTB Pedals
  const crankGroup = new THREE.Group();
  crankGroup.position.set(bbPos[0], bbPos[1], bbPos[2]);
  chassis.add(crankGroup);

  const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.012, 20), darkMat);
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.056;
  crankGroup.add(chainring);
  const spiderRing = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.008, 6, 16), accentMat);
  spiderRing.rotation.y = Math.PI / 2;
  spiderRing.position.x = 0.062;
  crankGroup.add(spiderRing);

  // Upper & lower chain lines connecting front chainring to rear cassette
  chassis.add(createTube([0.058, bbPos[1] + 0.088, bbPos[2]], [0.048, r + 0.065, rearZ], 0.0045, 0.0045, metalMat, 6));
  chassis.add(createTube([0.058, bbPos[1] - 0.088, bbPos[2]], [0.048, r - 0.075, rearZ], 0.0045, 0.0045, metalMat, 6));

  const crankLen = 0.17;
  crankGroup.add(createTube([-0.064, 0, 0], [-0.064, -crankLen, 0], 0.013, 0.011, darkMat));
  crankGroup.add(createTube([0.064, 0, 0], [0.064, crankLen, 0], 0.013, 0.011, darkMat));

  const leftPedal = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.018, 0.095), accentMat);
  leftPedal.position.set(-0.115, -crankLen, 0);
  crankGroup.add(leftPedal);

  const rightPedal = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.018, 0.095), accentMat);
  rightPedal.position.set(0.115, crankLen, 0);
  crankGroup.add(rightPedal);

  const leftGripLocal = new THREE.Vector3(
    headTop[0] + leftBarEnd[0] * 0.86,
    headTop[1] + leftBarEnd[1],
    headTop[2] + leftBarEnd[2]
  );
  const rightGripLocal = new THREE.Vector3(
    headTop[0] + rightBarEnd[0] * 0.86,
    headTop[1] + rightBarEnd[1],
    headTop[2] + rightBarEnd[2]
  );

  return attachHandContacts({
    root,
    chassis,
    steeringGroup,
    frontWheel,
    rearWheel,
    crankGroup,
    leftPedal,
    rightPedal,
    leftGripLocal,
    rightGripLocal,
    saddlePos: new THREE.Vector3(0, saddleY + 0.04, saddleZ + 0.02),
    bbPos: new THREE.Vector3(...bbPos),
    crankLen,
  });
}
