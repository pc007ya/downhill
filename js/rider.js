import * as THREE from 'three';
import { getJerseyTexture, getFabricBumpTexture } from './textures.js';

/**
 * Smooth capsule limb that eliminates sharp seams at shoulder/elbow/knee joints.
 */
function createCapsuleLimb(radius, length, material) {
  const geo = new THREE.CapsuleGeometry(radius, Math.max(0.02, length - radius * 2), 6, 12);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData.baseLen = length;
  return mesh;
}

function placeLimbBetween(mesh, a, b) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = Math.max(0.01, dir.length());
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.scale.set(1, len / mesh.userData.baseLen, 1);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
}

function solveTwoBoneIK(rootPos, targetPos, len1, len2, bendDir) {
  const toTarget = new THREE.Vector3().subVectors(targetPos, rootPos);
  const dist = Math.min(len1 + len2 - 0.005, Math.max(0.05, toTarget.length()));
  const dir = toTarget.clone().normalize();

  const cosAngle = THREE.MathUtils.clamp(
    (len1 * len1 + dist * dist - len2 * len2) / (2 * len1 * dist),
    -1,
    1
  );
  const angle = Math.acos(cosAngle);

  const side = new THREE.Vector3().crossVectors(dir, bendDir);
  if (side.lengthSq() < 1e-5) side.set(1, 0, 0);
  side.normalize();
  const orthoBend = new THREE.Vector3().crossVectors(side, dir).normalize();

  return rootPos
    .clone()
    .addScaledVector(dir, Math.cos(angle) * len1)
    .addScaledVector(orthoBend, Math.sin(angle) * len1);
}

/**
 * Builds an anatomically sculpted 3D Mountain Bike Rider (Male or Female)
 * with pro full-face/enduro helmet, iridium goggles, detailed jersey & hydration pack.
 */
export function buildRider(riderCfg, jerseyCfg) {
  const root = new THREE.Group();
  const isFemale = riderCfg.id === 'female';

  const jerseyTex = getJerseyTexture(jerseyCfg);
  const fabricBump = getFabricBumpTexture();

  const jerseyMat = new THREE.MeshStandardMaterial({
    map: jerseyTex,
    bumpMap: fabricBump,
    bumpScale: 0.006,
    roughness: 0.72,
    metalness: 0.04,
  });
  const sleeveMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.primary,
    bumpMap: fabricBump,
    bumpScale: 0.005,
    roughness: 0.72,
  });
  const cuffMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.accent,
    roughness: 0.55,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: riderCfg.skinColor,
    roughness: 0.55,
    metalness: 0.02,
  });
  const shortsMat = new THREE.MeshStandardMaterial({
    color: riderCfg.shortsColor,
    bumpMap: fabricBump,
    bumpScale: 0.008,
    roughness: 0.82,
  });
  const gloveMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.helmetColor,
    roughness: 0.65,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x18181b,
    roughness: 0.45,
    metalness: 0.2,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.68,
  });
  const soleMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.7,
  });
  const helmetMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.helmetColor,
    roughness: 0.18,
    metalness: 0.25,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.visorColor,
    roughness: 0.22,
    metalness: 0.35,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: riderCfg.hairColor,
    roughness: 0.72,
  });
  const goggleLensMat = new THREE.MeshStandardMaterial({
    color: jerseyCfg.visorColor,
    roughness: 0.08,
    metalness: 0.95,
  });

  // Sculpted Pelvis / MTB Trail Shorts Hip
  const pelvis = new THREE.Mesh(
    new THREE.CapsuleGeometry(riderCfg.hipWidth * 0.35, 0.08, 6, 12),
    shortsMat
  );
  pelvis.rotation.z = Math.PI / 2;
  pelvis.scale.set(0.92, 0.88, 0.72);
  pelvis.castShadow = true;
  root.add(pelvis);

  // ================= SCULPTED ATHLETIC TORSO (LatheGeometry) =================
  const torsoGroup = new THREE.Group();
  root.add(torsoGroup);

  const th = riderCfg.torsoHeight;
  const sw = riderCfg.shoulderWidth * 0.5;
  const hw = riderCfg.hipWidth * 0.48;
  const waistW = isFemale ? hw * 0.78 : hw * 0.92;
  const chestW = isFemale ? sw * 0.92 : sw * 1.02;

  const profilePts = [
    new THREE.Vector2(hw * 0.92, 0.0),
    new THREE.Vector2(hw * 0.96, th * 0.12),
    new THREE.Vector2(waistW, th * 0.34),
    new THREE.Vector2(chestW * 0.96, th * 0.68),
    new THREE.Vector2(sw, th * 0.86),
    new THREE.Vector2(sw * 0.62, th * 0.97),
    new THREE.Vector2(0.068, th * 1.02),
  ];
  const torsoGeo = new THREE.LatheGeometry(profilePts, 20);
  const torsoMesh = new THREE.Mesh(torsoGeo, jerseyMat);
  torsoMesh.scale.set(1.05, 1.0, 0.68);
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  torsoGroup.add(torsoMesh);

  // Rounded Shoulder Caps (seamless sleeve blend)
  for (const side of [-1, 1]) {
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 12, 10), sleeveMat);
    cap.position.set(side * (sw * 0.92), th * 0.85, 0);
    cap.castShadow = true;
    torsoGroup.add(cap);
  }

  // Detailed Trail Hydration Backpack + Straps + Accent Strip
  const packGroup = new THREE.Group();
  packGroup.position.set(0, th * 0.52, 0.155);
  torsoGroup.add(packGroup);

  const packBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.17, 6, 12), armorMat);
  packBody.scale.set(1.08, 1.0, 0.56);
  packBody.castShadow = true;
  packGroup.add(packBody);

  const packStripe = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.032, 0.02), visorMat);
  packStripe.position.set(0, 0.075, 0.056);
  packGroup.add(packStripe);

  // Shoulder Harness Straps
  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.24, 0.18), armorMat);
    strap.position.set(side * 0.095, 0.08, -0.065);
    strap.rotation.x = 0.22;
    packGroup.add(strap);
  }

  // ================= PRO ENDURO / DH HELMET & HEAD =================
  const headGroup = new THREE.Group();
  headGroup.position.set(0, th + 0.145, -0.04);
  torsoGroup.add(headGroup);

  // Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.064, 0.11, 12), skinMat);
  neck.position.y = -0.07;
  headGroup.add(neck);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.118, 16, 14), skinMat);
  head.scale.set(0.92, 1.04, 1.0);
  head.castShadow = true;
  headGroup.add(head);

  // Aero MTB Helmet Outer Shell (glossy with rear drop coverage)
  const helmetShell = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.64),
    helmetMat
  );
  helmetShell.position.set(0, 0.022, 0.012);
  helmetShell.scale.set(0.98, 1.0, 1.12);
  helmetShell.castShadow = true;
  headGroup.add(helmetShell);

  // Top Aero Accent Stripe + Vent Louvers
  const helmetCrest = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.024, 0.22), visorMat);
  helmetCrest.position.set(0, 0.165, 0.01);
  headGroup.add(helmetCrest);

  // Aggressive Adjustable Sun Visor Peak + Side Bolts
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.018, 0.135), visorMat);
  visor.position.set(0, 0.085, -0.155);
  visor.rotation.x = 0.2;
  visor.castShadow = true;
  headGroup.add(visor);

  // Lightweight Enduro Chin Guard Bar
  const chinBar = new THREE.Mesh(
    new THREE.TorusGeometry(0.118, 0.022, 8, 16, Math.PI * 0.92),
    armorMat
  );
  chinBar.rotation.x = Math.PI / 2 + 0.18;
  chinBar.rotation.z = Math.PI * 0.04;
  chinBar.position.set(0, -0.055, -0.03);
  headGroup.add(chinBar);

  // Iridium-Tinted MX Goggles + Wrap-Around Strap
  const goggleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.185, 0.072, 0.05), armorMat);
  goggleFrame.position.set(0, 0.018, -0.115);
  headGroup.add(goggleFrame);

  const goggleLens = new THREE.Mesh(new THREE.BoxGeometry(0.168, 0.056, 0.016), goggleLensMat);
  goggleLens.position.set(0, 0.018, -0.138);
  headGroup.add(goggleLens);

  const goggleStrap = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.014, 6, 20), visorMat);
  goggleStrap.rotation.x = Math.PI / 2;
  goggleStrap.position.set(0, 0.022, 0.01);
  goggleStrap.scale.set(0.99, 1.12, 1);
  headGroup.add(goggleStrap);

  // Multi-segment Animated Ponytail (Female) or Tapered Hair Back (Male)
  let ponytail = null;
  let ponytailTip = null;
  if (riderCfg.hasPonytail) {
    ponytail = new THREE.Group();
    ponytail.position.set(0, -0.02, 0.14);
    const tie = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.01, 6, 12), visorMat);
    ponytail.add(tie);

    const upperHair = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.14, 6, 10), hairMat);
    upperHair.rotation.x = Math.PI * 0.68;
    upperHair.position.set(0, -0.05, 0.075);
    upperHair.castShadow = true;
    ponytail.add(upperHair);

    ponytailTip = new THREE.Group();
    ponytailTip.position.set(0, -0.10, 0.15);
    const lowerHair = new THREE.Mesh(new THREE.ConeGeometry(0.038, 0.18, 10), hairMat);
    lowerHair.rotation.x = Math.PI * 0.72;
    lowerHair.position.set(0, -0.04, 0.06);
    lowerHair.castShadow = true;
    ponytailTip.add(lowerHair);
    ponytail.add(ponytailTip);

    headGroup.add(ponytail);
  } else {
    const backHair = new THREE.Mesh(
      new THREE.SphereGeometry(0.122, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.35),
      hairMat
    );
    backHair.position.set(0, 0.0, 0.02);
    headGroup.add(backHair);
  }

  // ================= SCULPTED ARMS & ARMORED GLOVES =================
  const upperArmLen = 0.30;
  const forearmLen = 0.28;
  const arms = [];
  for (const side of [-1, 1]) {
    const upper = createCapsuleLimb(isFemale ? 0.046 : 0.054, upperArmLen, sleeveMat);
    const fore = createCapsuleLimb(isFemale ? 0.038 : 0.044, forearmLen, skinMat);
    const elbowPad = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), armorMat);
    const wristCuff = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 10), cuffMat);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), gloveMat);
    hand.scale.set(0.95, 0.85, 1.15);
    hand.castShadow = true;
    root.add(upper, fore, elbowPad, wristCuff, hand);
    arms.push({ side, upper, fore, elbowPad, wristCuff, hand });
  }

  // ================= SCULPTED LEGS, KNEE ARMOR & MTB SHOES =================
  const thighLen = 0.41;
  const shinLen = 0.40;
  const legs = [];
  for (const side of [-1, 1]) {
    const thigh = createCapsuleLimb(isFemale ? 0.066 : 0.074, thighLen, shortsMat);
    const shin = createCapsuleLimb(isFemale ? 0.044 : 0.05, shinLen, skinMat);
    const kneePad = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.075, 6, 10), armorMat);
    kneePad.castShadow = true;

    // Two-tone MTB Flat-Pedal Shoe
    const shoeGroup = new THREE.Group();
    const upperShoe = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.058, 0.215), shoeMat);
    upperShoe.position.y = 0.012;
    upperShoe.castShadow = true;
    const midsole = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.022, 0.22), soleMat);
    midsole.position.y = -0.024;
    const shoeAccent = new THREE.Mesh(new THREE.BoxGeometry(0.099, 0.016, 0.08), cuffMat);
    shoeAccent.position.set(0, 0.02, -0.03);
    shoeGroup.add(upperShoe, midsole, shoeAccent);

    root.add(thigh, shin, kneePad, shoeGroup);
    legs.push({ side, thigh, shin, kneePad, shoe: shoeGroup });
  }

  function updatePose(bikeParts, state) {
    const { crankAngle, leanAngle, bumpOffset, time, speed, steerAngle } = state;

    const standFactor = THREE.MathUtils.clamp(speed / 22, 0, 1);
    const hipY = bikeParts.saddlePos.y + 0.06 + standFactor * 0.09 - bumpOffset * 0.4;
    const hipZ = bikeParts.saddlePos.z + 0.03 + standFactor * 0.04;
    const hipX = -leanAngle * 0.14;

    pelvis.position.set(hipX, hipY, hipZ);
    torsoGroup.position.set(hipX, hipY + 0.05, hipZ);

    const pitch = -0.62 - standFactor * 0.14 + Math.sin(time * 5.0) * 0.015;
    torsoGroup.rotation.set(pitch, -steerAngle * 0.22, leanAngle * 0.25);
    headGroup.rotation.set(-pitch * 0.72, steerAngle * 0.35, -leanAngle * 0.2);

    if (ponytail) {
      const windLift = THREE.MathUtils.clamp(speed / 26, 0, 1) * 0.68;
      ponytail.rotation.x = windLift + Math.sin(time * (8 + speed * 0.3)) * 0.14;
      ponytail.rotation.z = Math.cos(time * 6.5) * 0.12 - leanAngle * 0.42;
      if (ponytailTip) {
        ponytailTip.rotation.x = Math.sin(time * (11 + speed * 0.35) - 0.8) * 0.22;
      }
    }

    torsoGroup.updateMatrix();

    // Arms IK
    const steerQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), steerAngle);
    for (const arm of arms) {
      const shoulderLocal = new THREE.Vector3(
        arm.side * (riderCfg.shoulderWidth * 0.5),
        riderCfg.torsoHeight * 0.85,
        0
      ).applyMatrix4(torsoGroup.matrix);

      const baseGrip = arm.side < 0 ? bikeParts.leftGripLocal : bikeParts.rightGripLocal;
      const pivot = new THREE.Vector3(0, 0.92, -0.40);
      const gripPos = baseGrip.clone().sub(pivot).applyQuaternion(steerQuat).add(pivot);

      const elbowPos = solveTwoBoneIK(
        shoulderLocal,
        gripPos,
        upperArmLen,
        forearmLen,
        new THREE.Vector3(arm.side * 0.65, -0.4, 0.65).normalize()
      );

      placeLimbBetween(arm.upper, shoulderLocal, elbowPos);
      placeLimbBetween(arm.fore, elbowPos, gripPos);
      arm.elbowPad.position.copy(elbowPos);
      arm.wristCuff.position.copy(gripPos).lerp(elbowPos, 0.16);
      arm.wristCuff.quaternion.copy(arm.fore.quaternion);
      arm.hand.position.copy(gripPos);
    }

    // Legs IK
    for (const leg of legs) {
      const hipJoint = new THREE.Vector3(
        hipX + leg.side * (riderCfg.hipWidth * 0.36),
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
      leg.kneePad.position.copy(kneePos).add(new THREE.Vector3(0, 0, -0.02));
      leg.shoe.position.set(pedalPos.x, pedalPos.y - 0.01, pedalPos.z - 0.03);
    }
  }

  function setFirstPersonMode(isFP) {
    headGroup.visible = !isFP;
    torsoGroup.visible = !isFP;
    for (const arm of arms) {
      arm.upper.visible = !isFP;
      arm.elbowPad.visible = !isFP;
    }
  }

  return {
    root,
    headGroup,
    torsoGroup,
    updatePose,
    setFirstPersonMode,
  };
}
