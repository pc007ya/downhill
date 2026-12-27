import * as THREE from 'three';
import { getJerseyTexture } from './textures.js';

function createLimb(radiusTop, radiusBot, length, material) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBot, length, 10);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Orient a cylinder limb mesh (centered at midpoint) from point A to point B.
 */
function placeLimbBetween(mesh, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.001, dir.length());
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, len / mesh.userData.baseLen, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

/**
 * Simple 2-bone analytic IK solver for legs/arms so hands stay locked on grips and feet on pedals!
 */
function solveTwoBoneIK(rootPos, targetPos, len1, len2, bendDir) {
  const toTarget = new THREE.Vector3().subVectors(targetPos, rootPos);
  const dist = Math.min(len1 + len2 - 0.005, Math.max(0.05, toTarget.length()));
  const dir = toTarget.clone().normalize();

  // Law of cosines for angle at root
  const cosAngle = THREE.MathUtils.clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1
  );
  const angle = Math.acos(cosAngle);

  // Build orthonormal basis using bendDir
  const side = new THREE.Vector3().crossVectors(dir, bendDir);
  if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
  side.normalize();
  const orthoBend = new THREE.Vector3().crossVectors(side, dir).normalize();

  const jointPos = rootPos
    .clone()
    .addScaledVector(dir, Math.cos(angle) * len1)
    .addScaledVector(orthoBend, Math.sin(angle) * len1);

  return jointPos;
}

/**
 * Builds the 3D Mountain Bike Rider (male or female) wearing one of the 6 cycling jerseys.
 */
export function buildRider(riderCfg, jerseyCfg) {
  const root = new THREE.Group();

  const jerseyTex = getJerseyTexture(jerseyCfg);
  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    roughness: 0.65,
    metalness: 0.05,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.primary,
    roughness: 0.65,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: riderCfg.skinColor,
    roughness: 0.6,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: riderCfg.shortsColor,
    roughness: 0.78,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.helmetColor,
    roughness: 0.8,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.75,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.helmetColor,
    roughness: 0.25,
    metalness: 0.2,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.visorColor,
    roughness: 0.3,
    metalness: 0.3,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: riderCfg.hairColor,
    roughness: 0.75,
  });
  const goggleMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.1,
    metalness: 0.85,
  });

  // Pelvis / Hips
  const pelvis = new THREE.Mesh(
    new THREE.BoxGeometry(riderCfg.hipWidth, 0.16, 0.22),
    shortsMat
  );
  pelvis.castShadow = true;
  root.add(pelvis);

  // Torso (Upper Body Group so rider can lean & pump!)
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const torsoGeo = new THREE.CylinderGeometry(
    riderCfg.shoulderWidth * 0.44,
    riderCfg.hipWidth * 0.44,
    riderCfg.torsoHeight,
    12
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, jerseyMat);
  torsoMesh.position.y = riderCfg.torsoHeight * 0.5;
  torsoMesh.scale.set(1.15, 1, 0.72);
  torsoMesh.castShadow = true;
  torsoGroup.add(torsoMesh);

  // Hydration pack / trail backpack
  const packMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.75 });
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.32, 0.11), packMat);
  pack.position.set(0, riderCfg.torsoHeight * 0.52, 0.15);
  pack.castShadow = true;
  torsoGroup.add(pack);
  const packAccent = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.12), visorMat);
  packAccent.position.set(0, riderCfg.torsoHeight * 0.62, 0.155);
  torsoGroup.add(packAccent);

  // Head & MTB Helmet Group (hidden in 1st-person view!)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, riderCfg.torsoHeight + 0.14, -0.04);
  torsoGroup.add(headGroup);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.1, 10), skinMat);
  neck.position.y = -0.07;
  headGroup.add(neck);

  // Head sphere
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), skinMat);
  head.castShadow = true;
  headGroup.add(head);

  // MTB Helmet Shell
  const helmet = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
    helmetMat
  );
  helmet.position.set(0, 0.02, 0.01);
  helmet.castShadow = true;
  headGroup.add(helmet);

  // Helmet Visor Peak (facing -Z)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.12), visorMat);
  visor.position.set(0, 0.075, -0.145);
  visor.rotation.x = 0.22;
  headGroup.add(visor);

  // Trail Goggles
  const goggles = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.062, 0.05), goggleMat);
  goggles.position.set(0, 0.015, -0.115);
  headGroup.add(goggles);

  // Hair / Ponytail for Female Rider
  let ponytail = null;
  if (riderCfg.hasPonytail) {
    ponytail = new THREE.Group();
    ponytail.position.set(0, -0.02, 0.13);
    const tail1 = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.28, 10), hairMat);
    tail1.rotation.x = Math.PI * 0.72;
    tail1.position.set(0, -0.07, 0.11);
    tail1.castShadow = true;
    ponytail.add(tail1);
    headGroup.add(ponytail);
  } else {
    // Short hair back cap under helmet
    const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.126, 10, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.35), hairMat);
    backHair.position.set(0, 0.0, 0.02);
    headGroup.add(backHair);
  }

  // Arms (Upper arm + Forearm + Gloved Hand)
  const upperArmLen = 0.30;
  const forearmLen = 0.28;
  const arms = [];
  for (const side of [-1, 1]) {
    const upper = createLimb(0.055, 0.045, upperArmLen, sleeveMat);
    upper.userData.baseLen = upperArmLen;
    const fore = createLimb(0.044, 0.036, forearmLen, skinMat);
    fore.userData.baseLen = forearmLen;
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), gloveMat);
    hand.castShadow = true;
    root.add(upper, fore, hand);
    arms.push({ side, upper, fore, hand });
  }

  // Legs (Thigh + Shin + Knee Pad + Shoe)
  const thighLen = 0.41;
  const shinLen = 0.40;
  const legs = [];
  for (const side of [-1, 1]) {
    const thigh = createLimb(0.076, 0.058, thighLen, shortsMat);
    thigh.userData.baseLen = thighLen;
    const shin = createLimb(0.052, 0.040, shinLen, skinMat);
    shin.userData.baseLen = shinLen;
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 8), gloveMat);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.07, 0.21), shoeMat);
    shoe.castShadow = true;
    root.add(thigh, shin, kneePad, shoe);
    legs.push({ side, thigh, shin, kneePad, shoe });
  }

  // Update pose each frame so rider dynamically grips handlebars & pedals cranks!
  function updatePose(bikeParts, state) {
    const { crankAngle, leanAngle, bumpOffset, time, speed, steerAngle } = state;

    // Attack position over saddle (stands slightly off saddle when going fast downhill!)
    const standFactor = THREE.MathUtils.clamp(speed / 22, 0, 1);
    const hipY = bikeParts.saddlePos.y + 0.06 + standFactor * 0.09 - bumpOffset * 0.4;
    const hipZ = bikeParts.saddlePos.z + 0.03 + standFactor * 0.04;
    const hipX = -leanAngle * 0.14;

    pelvis.position.set(hipX, hipY, hipZ);
    torsoGroup.position.set(hipX, hipY + 0.06, hipZ);

    // Forward downhill crouch
    const pitch = -0.62 - standFactor * 0.14 + Math.sin(time * 5.0) * 0.015;
    torsoGroup.rotation.set(pitch, -steerAngle * 0.22, leanAngle * 0.25);

    // Keep head looking straight down the trail
    headGroup.rotation.set(-pitch * 0.72, steerAngle * 0.35, -leanAngle * 0.2);

    // Animate female ponytail streaming in the jungle wind
    if (ponytail) {
      const windLift = THREE.MathUtils.clamp(speed / 26, 0, 1) * 0.65;
      ponytail.rotation.x = windLift + Math.sin(time * (8 + speed * 0.3)) * 0.14;
      ponytail.rotation.z = Math.cos(time * 6.5) * 0.12 - leanAngle * 0.4;
    }

    // Update matrices so we can read exact shoulder world-local positions
    torsoGroup.updateMatrix();

    // Update Arms IK to handlebar grips
    const steerQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), steerAngle);
    for (const arm of arms) {
      const shoulderLocal = new THREE.Vector3(
        arm.side * (riderCfg.shoulderWidth * 0.52),
        riderCfg.torsoHeight * 0.88,
        0
      ).applyMatrix4(torsoGroup.matrix);

      const baseGrip = arm.side < 0 ? bikeParts.leftGripLocal : bikeParts.rightGripLocal;
      // Rotate grip slightly with steering
      const pivot = new THREE.Vector3(0, 0.92, -0.40);
      const gripPos = baseGrip.clone().sub(pivot).applyQuaternion(steerQuat).add(pivot);

      const elbowPos = solveTwoBoneIK(
        shoulderLocal,
        gripPos,
        upperArmLen,
        forearmLen,
        new THREE.Vector3(arm.side * 0.6, -0.4, 0.7).normalize()
      );

      placeLimbBetween(arm.upper, shoulderLocal, elbowPos);
      placeLimbBetween(arm.fore, elbowPos, gripPos);
      arm.hand.position.copy(gripPos);
    }

    // Update Legs IK to rotating crank pedals
    for (const leg of legs) {
      const hipJoint = new THREE.Vector3(
        hipX + leg.side * (riderCfg.hipWidth * 0.38),
        hipY - 0.04,
        hipZ
      );

      const angle = crankAngle + (leg.side < 0 ? Math.PI : 0);
      const pedalPos = new THREE.Vector3(
        leg.side * 0.12,
        bikeParts.bbPos.y + Math.cos(angle) * bikeParts.crankLen + 0.04,
        bikeParts.bbPos.z + Math.sin(angle) * bikeParts.crankLen
      );

      const kneePos = solveTwoBoneIK(
        hipJoint,
        pedalPos,
        thighLen,
        shinLen,
        new THREE.Vector3(leg.side * 0.15, 0.3, -1.0).normalize()
      );

      placeLimbBetween(leg.thigh, hipJoint, kneePos);
      placeLimbBetween(leg.shin, kneePos, pedalPos);
      leg.kneePad.position.copy(kneePos);
      leg.shoe.position.set(pedalPos.x, pedalPos.y - 0.015, pedalPos.z - 0.03);
    }
  }

  return {
    root,
    headGroup,
    torsoGroup,
    updatePose,
  };
}
