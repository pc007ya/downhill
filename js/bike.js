import * as THREE from 'three';

/**
 * Helper to create a cylinder tube connecting two 3D points.
 */
function createTube(p1, p2, radius, material, radialSegments = 10) {
  const v1 = new THREE.Vector3(...p1);
  const v2 = new THREE.Vector3(...p2);
  const dir = new THREE.Vector3().subVectors(v2, v1);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.copy(v1).add(v2).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Creates a detailed MTB wheel with knobby tread blocks, rim, hub, brake rotor, and spokes.
 */
function createWheel(radius, tireWidth, rimColor) {
  const wheel = new THREE.Group();

  // Tire torus (aligned in YZ plane so axle is along X)
  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.92,
    metalness: 0.05,
  });
  const tireGeo = new THREE.TorusGeometry(radius - tireWidth * 0.45, tireWidth * 0.52, 12, 28);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.rotation.y = Math.PI / 2;
  tire.castShadow = true;
  wheel.add(tire);

  // Rim ring
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    roughness: 0.35,
    metalness: 0.65,
  });
  const rimGeo = new THREE.TorusGeometry(radius - tireWidth * 0.92, 0.014, 8, 24);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  rim.rotation.y = Math.PI / 2;
  wheel.add(rim);

  // Hub
  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xd4d4d8,
    roughness: 0.25,
    metalness: 0.85,
  });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.12, 12), metalMat);
  hub.rotation.z = Math.PI / 2;
  wheel.add(hub);

  // Disc brake rotor on left side (-X)
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(0.105, 0.105, 0.008, 16),
    new THREE.MeshStandardMaterial({ color: 0xe4e4e7, roughness: 0.2, metalness: 0.9 })
  );
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = -0.048;
  wheel.add(rotor);

  // Spokes (8 pairs)
  const spokeMat = new THREE.MeshStandardMaterial({ color: 0x9ca3af, metalness: 0.8, roughness: 0.3 });
  const spokeCount = 10;
  for (let i = 0; i < spokeCount; i++) {
    const angle = (i / spokeCount) * Math.PI * 2;
    const spoke = new THREE.Mesh(
      new THREE.CylinderGeometry(0.003, 0.003, (radius - tireWidth * 0.9) * 2, 4),
      spokeMat
    );
    spoke.rotation.x = angle;
    wheel.add(spoke);
  }

  return wheel;
}

/**
 * Builds one of the 3 distinct Mountain Bike models.
 * Forward direction is -Z, up is +Y, right is +X.
 */
export function buildBike(bikeCfg) {
  const root = new THREE.Group();
  const r = bikeCfg.wheelRadius;
  const frontZ = bikeCfg.type === 'downhill' ? -0.66 : -0.60;
  const rearZ = 0.58;
  const bbPos = [0, 0.34, 0.06];
  const seatCluster = [0, bikeCfg.type === 'downhill' ? 0.72 : 0.78, 0.22];
  const headTop = [0, bikeCfg.type === 'downhill' ? 0.94 : 0.90, bikeCfg.type === 'downhill' ? -0.42 : -0.39];
  const headBot = [0, 0.76, bikeCfg.type === 'downhill' ? -0.47 : -0.44];

  const frameMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.frameColor,
    roughness: 0.28,
    metalness: bikeCfg.type === 'xc' ? 0.25 : 0.55,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.accentColor,
    roughness: 0.32,
    metalness: 0.45,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.65,
    metalness: 0.3,
  });
  const forkMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.forkColor,
    roughness: 0.35,
    metalness: 0.5,
  });
  const stanchionMat = new THREE.MeshStandardMaterial({
    color: bikeCfg.stanchionColor,
    roughness: 0.15,
    metalness: 0.9,
  });

  // Suspension body group (bounces slightly over bumps independently of wheels)
  const chassis = new THREE.Group();
  root.add(chassis);

  // Main Frame Tubes
  const tubeRad = bikeCfg.type === 'downhill' ? 0.032 : bikeCfg.type === 'xc' ? 0.022 : 0.027;
  // Head tube
  chassis.add(createTube(headBot, headTop, tubeRad * 0.95, frameMat));
  // Down tube
  chassis.add(createTube(headBot, bbPos, tubeRad * 1.05, frameMat));
  // Top tube
  chassis.add(createTube(headTop, seatCluster, tubeRad * 0.88, frameMat));
  // Seat tube
  chassis.add(createTube(bbPos, seatCluster, tubeRad * 0.85, frameMat));

  // Accent stripe collar on down tube
  const midDown = [
    0,
    (headBot[1] + bbPos[1]) * 0.5,
    (headBot[2] + bbPos[2]) * 0.5,
  ];
  const midDown2 = [
    0,
    midDown[1] + 0.08,
    midDown[2] - 0.09,
  ];
  chassis.add(createTube(midDown, midDown2, tubeRad * 1.12, accentMat));

  // Rear Triangle (Chainstays + Seatstays)
  for (const side of [-1, 1]) {
    const rearHub = [side * 0.075, r, rearZ];
    const bbSide = [side * 0.04, bbPos[1], bbPos[2]];
    const seatSide = [side * 0.035, seatCluster[1] - 0.06, seatCluster[2]];
    chassis.add(createTube(bbSide, rearHub, 0.016, frameMat));
    chassis.add(createTube(seatSide, rearHub, 0.014, bikeCfg.type === 'hardtail' ? frameMat : accentMat));
  }

  // Rear Shock for Full-Suspension & Downhill models
  if (bikeCfg.type !== 'hardtail') {
    const shockTop = [0, seatCluster[1] - 0.11, seatCluster[2] - 0.05];
    const shockBot = [0, bbPos[1] + 0.12, bbPos[2] - 0.11];
    chassis.add(createTube(shockTop, shockBot, 0.024, darkMat));
    chassis.add(createTube(
      [0, (shockTop[1] + shockBot[1]) * 0.5, (shockTop[2] + shockBot[2]) * 0.5],
      shockBot,
      bikeCfg.type === 'downhill' ? 0.032 : 0.02,
      bikeCfg.type === 'downhill' ? accentMat : stanchionMat
    ));
  }

  // Seatpost + Saddle
  const saddleY = bikeCfg.type === 'downhill' ? 0.88 : 0.95;
  const saddleZ = seatCluster[2] + 0.05;
  chassis.add(createTube(seatCluster, [0, saddleY - 0.02, saddleZ], 0.015, darkMat));
  const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.27), darkMat);
  saddle.position.set(0, saddleY, saddleZ + 0.02);
  saddle.castShadow = true;
  chassis.add(saddle);

  // Steering Assembly (Fork + Handlebars + Front Wheel)
  const steeringGroup = new THREE.Group();
  steeringGroup.position.set(headTop[0], headTop[1], headTop[2]);
  chassis.add(steeringGroup);

  // Relative front axle position inside steeringGroup
  const relFrontAxleY = r - headTop[1];
  const relFrontAxleZ = frontZ - headTop[2];
  const forkSpan = 0.075;

  for (const side of [-1, 1]) {
    const x = side * forkSpan;
    const upperStart = [x, bikeCfg.dualCrown ? 0.06 : -0.14, 0.0];
    const midFork = [x, relFrontAxleY * 0.48, relFrontAxleZ * 0.48];
    const axleEnd = [x, relFrontAxleY, relFrontAxleZ];

    // Stanchion (upper shiny/gold tube)
    steeringGroup.add(createTube(upperStart, midFork, bikeCfg.dualCrown ? 0.02 : 0.016, stanchionMat));
    // Lower fork leg
    steeringGroup.add(createTube(midFork, axleEnd, bikeCfg.dualCrown ? 0.025 : 0.021, forkMat));
  }

  // Fork crown(s)
  steeringGroup.add(createTube([-forkSpan, -0.14, 0], [forkSpan, -0.14, 0], 0.022, forkMat));
  if (bikeCfg.dualCrown) {
    steeringGroup.add(createTube([-forkSpan, 0.05, 0], [forkSpan, 0.05, 0], 0.02, accentMat));
  }

  // Stem & Wide MTB Handlebars
  const stemTop = [0, 0.11, -0.05];
  steeringGroup.add(createTube([0, 0.02, 0], stemTop, 0.02, darkMat));

  const barHalfWidth = bikeCfg.type === 'downhill' ? 0.41 : bikeCfg.type === 'xc' ? 0.35 : 0.38;
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.95 });
  // Left & right slightly swept-back riser bars
  const leftBarEnd = [-barHalfWidth, stemTop[1] + 0.03, stemTop[2] + 0.06];
  const rightBarEnd = [barHalfWidth, stemTop[1] + 0.03, stemTop[2] + 0.06];
  steeringGroup.add(createTube(stemTop, leftBarEnd, 0.015, darkMat));
  steeringGroup.add(createTube(stemTop, rightBarEnd, 0.015, darkMat));

  // Grips + Accent Lock Rings + Brake Levers (visible in 1st person!)
  for (const side of [-1, 1]) {
    const end = side < 0 ? leftBarEnd : rightBarEnd;
    const inner = [side * (barHalfWidth - 0.13), stemTop[1] + 0.02, stemTop[2] + 0.04];
    steeringGroup.add(createTube(inner, end, 0.021, gripMat));
    // Accent ring
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(0.023, 0.023, 0.015, 10), accentMat);
    ring.rotation.z = Math.PI / 2;
    ring.position.set(inner[0], inner[1], inner[2]);
    steeringGroup.add(ring);
    // Brake lever
    const lever = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.012, 0.025), stanchionMat);
    lever.position.set(side * (barHalfWidth - 0.15), stemTop[1] + 0.005, stemTop[2] - 0.015);
    lever.rotation.y = side * 0.25;
    steeringGroup.add(lever);
  }

  // Front Wheel (mounted inside steeringGroup so it turns with handlebars)
  const frontWheel = createWheel(r, bikeCfg.tireWidth, bikeCfg.rimColor);
  frontWheel.position.set(0, relFrontAxleY, relFrontAxleZ);
  steeringGroup.add(frontWheel);

  // Rear Wheel (mounted on root so chassis can compress slightly above it)
  const rearWheel = createWheel(r, bikeCfg.tireWidth, bikeCfg.rimColor);
  rearWheel.position.set(0, r, rearZ);
  root.add(rearWheel);

  // Crankset + Pedals
  const crankGroup = new THREE.Group();
  crankGroup.position.set(bbPos[0], bbPos[1], bbPos[2]);
  chassis.add(crankGroup);

  const chainring = new THREE.Mesh(
    new THREE.CylinderGeometry(0.095, 0.095, 0.012, 16),
    darkMat
  );
  chainring.rotation.z = Math.PI / 2;
  chainring.position.x = 0.055;
  crankGroup.add(chainring);

  const crankLen = 0.17;
  // Left crank down, right crank up
  crankGroup.add(createTube([-0.06, 0, 0], [-0.06, -crankLen, 0], 0.012, darkMat));
  crankGroup.add(createTube([0.06, 0, 0], [0.06, crankLen, 0], 0.012, darkMat));

  const leftPedal = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.085), accentMat);
  leftPedal.position.set(-0.11, -crankLen, 0);
  crankGroup.add(leftPedal);

  const rightPedal = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.018, 0.085), accentMat);
  rightPedal.position.set(0.11, crankLen, 0);
  crankGroup.add(rightPedal);

  // Compute handlebar grip world-local positions (relative to bike root) for rider IK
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

  return {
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
  };
}
