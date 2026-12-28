import * as THREE from 'three';
import { RIDERS, JERSEYS, BIKES, ATMOSPHERES } from './config.js';
import { buildBike } from './bike.js';
import { buildRider } from './rider.js';
import {
  JungleTerrainManager,
  getTrailCenterX,
  getTrailSlopeX,
  getTerrainHeight,
  getZoneAtZ,
  setRouteMode,
  getRouteMode,
  ZONE_INFO,
  TRAIL_HALF_WIDTH,
} from './terrain.js';
import { JungleAudioEngine } from './audio.js';

// ================= APP STATE =================
const state = {
  mode: 'garage', // 'garage' | 'riding'
  riderIdx: 0,
  jerseyIdx: 0,
  bikeIdx: 0,
  cameraMode: 'third', // 'third' | 'first' | 'cinema'
  startCameraMode: 'third',
  autopilot: true,
  atmoIdx: 0,
  audioEnabled: true,

  // Garage orbit preview
  orbitYaw: 0.62,
  orbitPitch: 0.22,
  orbitDist: 3.15,
  isDragging: false,
  lastPointerX: 0,
  lastPointerY: 0,

  // Bike physics
  x: 0,
  y: 0,
  z: 0,
  vy: 0,
  speed: 0,
  lateralOffset: 0,
  lateralVel: 0,
  yaw: 0,
  pitch: 0,
  roll: 0,
  steerAngle: 0,
  crankAngle: 0,
  wheelAngle: 0,
  rearWheelAngle: 0,
  brakeLeft: 0,
  brakeRight: 0,
  bumpOffset: 0,
  bumpVel: 0,
  grounded: true,
  distance: 0,
  startY: 0,
  time: 0,
};

const keys = {
  left: false,
  right: false,
  up: false,
  down: false,
  brakeLeft: false,
  brakeRight: false,
  jump: false,
};

// ================= THREE.JS SETUP =================
const container = document.getElementById('canvas-container');
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.08;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.08, 260);

// Procedural Jungle-Sky Environment Map (IBL) for realistic metallic bike, gold fork & goggle reflections!
{
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = new THREE.Scene();
  const envGeo = new THREE.SphereGeometry(20, 24, 16);
  const envMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        vec3 sky = mix(vec3(0.55, 0.82, 0.72), vec3(0.98, 0.96, 0.84), smoothstep(0.1, 0.85, vDir.y));
        vec3 ground = vec3(0.14, 0.28, 0.16);
        vec3 col = mix(ground, sky, smoothstep(-0.12, 0.22, vDir.y));
        float sun = pow(max(dot(vDir, normalize(vec3(0.45, 0.72, 0.35))), 0.0), 18.0);
        col += vec3(1.0, 0.95, 0.8) * sun * 1.4;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(envGeo, envMat));
  scene.environment = pmrem.fromScene(envScene, 0.04).texture;
  envGeo.dispose();
  envMat.dispose();
  pmrem.dispose();
}

// Sky Backdrop Sphere (smooth vertical gradient)
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(ATMOSPHERES[0].skyTop) },
    bottomColor: { value: new THREE.Color(ATMOSPHERES[0].skyBottom) },
  },
  vertexShader: `
    varying vec3 vWorldPos;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldPos = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    uniform vec3 topColor;
    uniform vec3 bottomColor;
    varying vec3 vWorldPos;
    void main() {
      float h = normalize(vWorldPos - cameraPosition).y;
      float t = smoothstep(-0.15, 0.65, h);
      gl_FragColor = vec4(mix(bottomColor, topColor, t), 1.0);
    }
  `,
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(210, 24, 16), skyMat);
scene.add(skyDome);

// Lighting
const hemiLight = new THREE.HemisphereLight(0xb7ebd0, 0x1e3a24, 1.05);
scene.add(hemiLight);

const ambientLight = new THREE.AmbientLight(0xffffff, 0.45);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xfff5d6, 2.4);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.near = 2;
sunLight.shadow.camera.far = 95;
const shadowBounds = 24;
sunLight.shadow.camera.left = -shadowBounds;
sunLight.shadow.camera.right = shadowBounds;
sunLight.shadow.camera.top = shadowBounds;
sunLight.shadow.camera.bottom = -shadowBounds;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);
scene.add(sunLight.target);

// Fog
scene.fog = new THREE.FogExp2(ATMOSPHERES[0].fogColor, ATMOSPHERES[0].fogDensity);

// Infinite Jungle Terrain
const terrainManager = new JungleTerrainManager(scene);

// Procedural Audio
const audioEngine = new JungleAudioEngine();

// ================= ATMOSPHERIC PARTICLES (Pollen / Fireflies) =================
const MOTE_COUNT = 240;
const motePositions = new Float32Array(MOTE_COUNT * 3);
for (let i = 0; i < MOTE_COUNT; i++) {
  motePositions[i * 3] = (Math.random() - 0.5) * 44;
  motePositions[i * 3 + 1] = Math.random() * 14;
  motePositions[i * 3 + 2] = (Math.random() - 0.5) * 60;
}
const moteGeo = new THREE.BufferGeometry();
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
const moteMat = new THREE.PointsMaterial({
  color: 0xfef08a,
  size: 0.16,
  transparent: true,
  opacity: 0.55,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
const motes = new THREE.Points(moteGeo, moteMat);
scene.add(motes);

// ================= REAR WHEEL DIRT SPRAY PARTICLES =================
const DUST_COUNT = 55;
const dustData = [];
const dustPositions = new Float32Array(DUST_COUNT * 3);
for (let i = 0; i < DUST_COUNT; i++) {
  dustData.push({ life: 0, vx: 0, vy: 0, vz: 0 });
  dustPositions[i * 3 + 1] = -9999;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
const dustMat = new THREE.PointsMaterial({
  color: 0x8b623f,
  size: 0.24,
  transparent: true,
  opacity: 0.65,
  depthWrite: false,
});
const dustPoints = new THREE.Points(dustGeo, dustMat);
scene.add(dustPoints);
let dustCursor = 0;

function spawnDirtParticle(wx, wy, wz, speed) {
  const idx = dustCursor;
  dustCursor = (dustCursor + 1) % DUST_COUNT;
  dustPositions[idx * 3] = wx + (Math.random() - 0.5) * 0.18;
  dustPositions[idx * 3 + 1] = wy + 0.08;
  dustPositions[idx * 3 + 2] = wz + (Math.random() - 0.5) * 0.18;
  dustData[idx].life = 0.35 + Math.random() * 0.35;
  dustData[idx].vx = (Math.random() - 0.5) * 1.4;
  dustData[idx].vy = 0.8 + Math.random() * (1.2 + speed * 0.04);
  dustData[idx].vz = 1.5 + Math.random() * 2.0;
}

// ================= BIKE + RIDER ASSEMBLY =================
const actorRoot = new THREE.Group();
scene.add(actorRoot);

let bikeParts = null;
let riderParts = null;

function disposeActor(part) {
  if (!part) return;
  if (typeof part.dispose === 'function') { part.dispose(); return; }
  const geometries = new Set(), materials = new Set();
  part.root.traverse(obj => {
    if (obj.isInstancedMesh) obj.dispose();
    if (obj.geometry) geometries.add(obj.geometry);
    if (obj.material) for (const m of Array.isArray(obj.material)?obj.material:[obj.material]) materials.add(m);
  });
  geometries.forEach(g=>g.dispose());
  materials.forEach(m=>m.dispose()); // shared cached fabric and jersey textures are retained
}
function rebuildRiderAndBike() {
  disposeActor(bikeParts);
  disposeActor(riderParts);
  while (actorRoot.children.length > 0) {
    actorRoot.remove(actorRoot.children[0]);
  }
  const riderCfg = RIDERS[state.riderIdx];
  const jerseyCfg = JERSEYS[state.jerseyIdx];
  const bikeCfg = BIKES[state.bikeIdx];

  bikeParts = buildBike(bikeCfg);
  riderParts = buildRider(riderCfg, jerseyCfg);

  actorRoot.add(bikeParts.root);
  actorRoot.add(riderParts.root);

  // Immediately pose rider onto bike
  riderParts.updatePose(bikeParts, {
    crankAngle: state.crankAngle,
    leanAngle: state.roll,
    bumpOffset: state.bumpOffset,
    time: state.time,
    speed: state.speed,
    steerAngle: state.steerAngle,
    mode: state.mode, grounded: state.grounded, pedaling: keys.up, brakeLeft:state.brakeLeft, brakeRight:state.brakeRight,
  });

  updateHudRiderInfo();
}

function applyAtmosphere(idx) {
  state.atmoIdx = idx % ATMOSPHERES.length;
  const a = ATMOSPHERES[state.atmoIdx];
  skyMat.uniforms.topColor.value.set(a.skyTop);
  skyMat.uniforms.bottomColor.value.set(a.skyBottom);
  scene.fog.color.set(a.fogColor);
  scene.fog.density = a.fogDensity;
  sunLight.color.set(a.sunColor);
  sunLight.intensity = a.sunIntensity;
  hemiLight.color.set(a.hemiSky);
  hemiLight.groundColor.set(a.hemiGround);
  hemiLight.intensity = a.hemiIntensity;
  ambientLight.intensity = a.ambientIntensity;

  moteMat.color.set(a.fireflies ? 0xd9f99d : 0xfef3c7);
  moteMat.size = a.fireflies ? 0.24 : 0.14;
  moteMat.opacity = a.fireflies ? 0.82 : 0.45;

  document.getElementById('atmo-icon').textContent = a.icon;
  document.getElementById('atmo-label').textContent = a.name;
}

function resetRidePosition() {
  state.z = 0;
  state.lateralOffset = 0;
  state.lateralVel = 0;
  state.x = getTrailCenterX(0);
  state.y = getTerrainHeight(state.x, 0);
  state.startY = state.y;
  state.vy = 0;
  state.speed = 0;
  state.distance = 0;
  state.yaw = Math.atan(getTrailSlopeX(0));
  state.pitch = -0.18;
  state.roll = 0;
  state.steerAngle = 0;
  state.grounded = true;
  terrainManager.update(0);
}

// ================= UI BINDINGS =================
const garageOverlay = document.getElementById('garage-overlay');
const hudOverlay = document.getElementById('hud-overlay');
const speedVignette = document.getElementById('speed-vignette');

function renderGarageUI() {
  document.getElementById('rider-count').textContent = RIDERS.length + ' 款';
  document.getElementById('jersey-count').textContent = JERSEYS.length + ' 款';
  document.getElementById('bike-count').textContent = BIKES.length + ' 款';
  // 1. Riders (Male / Female)
  const genderEl = document.getElementById('gender-options');
  genderEl.innerHTML = '';
  RIDERS.forEach((r, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `choice-card ${idx === state.riderIdx ? 'selected' : ''}`;
    btn.innerHTML = `
      <div class="gender-avatar">${r.icon}</div>
      <div class="choice-meta">
        <span class="choice-name">${r.name}</span>
        <span class="choice-sub">${r.subtitle}</span>
      </div>
    `;
    btn.addEventListener('click', () => {
      state.riderIdx = idx;
      renderGarageUI();
      rebuildRiderAndBike();
    });
    genderEl.appendChild(btn);
  });

  // 2. Jerseys (6 styles)
  const jerseyEl = document.getElementById('jersey-options');
  jerseyEl.innerHTML = '';
  JERSEYS.forEach((j, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `jersey-card ${idx === state.jerseyIdx ? 'selected' : ''}`;
    btn.innerHTML = `
      <div class="jersey-swatch" style="background: ${j.swatchCss};"></div>
      <span class="jersey-label">${j.name}</span>
    `;
    btn.addEventListener('click', () => {
      state.jerseyIdx = idx;
      renderGarageUI();
      rebuildRiderAndBike();
    });
    jerseyEl.appendChild(btn);
  });

  // 3. Bikes (3 styles)
  const bikeEl = document.getElementById('bike-options');
  bikeEl.innerHTML = '';
  BIKES.forEach((b, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `bike-card ${idx === state.bikeIdx ? 'selected' : ''}`;
    btn.innerHTML = `
      <div class="bike-top">
        <div class="bike-title-wrap">
          <span class="bike-dot" style="background:${b.frameColor}; box-shadow: 0 0 0 2px ${b.accentColor};"></span>
          <span class="bike-name">${b.name}</span>
        </div>
        <span class="bike-tag">${b.tag}</span>
      </div>
      <span class="bike-desc">${b.desc}</span>
      <div class="bike-stats">
        <div class="mini-stat">
          <span>避震</span>
          <div class="stat-bar"><div class="stat-bar-fill" style="width:${b.stats.suspension}%"></div></div>
        </div>
        <div class="mini-stat">
          <span>極速</span>
          <div class="stat-bar"><div class="stat-bar-fill" style="width:${b.stats.speed}%"></div></div>
        </div>
        <div class="mini-stat">
          <span>操控</span>
          <div class="stat-bar"><div class="stat-bar-fill" style="width:${b.stats.handling}%"></div></div>
        </div>
      </div>
    `;
    btn.addEventListener('click', () => {
      state.bikeIdx = idx;
      renderGarageUI();
      rebuildRiderAndBike();
    });
    bikeEl.appendChild(btn);
  });
}

function updateHudRiderInfo() {
  const rider = RIDERS[state.riderIdx];
  const jersey = JERSEYS[state.jerseyIdx];
  const bike = BIKES[state.bikeIdx];
  document.getElementById('hud-setup-label').textContent = `${rider.name} · ${jersey.name} · ${bike.name}`;
  document.getElementById('hud-jersey-dot').style.background = jersey.secondary;
}

function setCameraMode(mode) {
  state.cameraMode = mode;
  document.querySelectorAll('.camera-switcher .hud-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.cam === mode);
  });
}

function cycleCameraMode() {
  const order = ['third', 'first', 'cinema'];
  const next = order[(order.indexOf(state.cameraMode) + 1) % order.length];
  setCameraMode(next);
}

function setAutopilot(enabled) {
  state.autopilot = enabled;
  const btn = document.getElementById('autopilot-btn');
  const label = document.getElementById('autopilot-label');
  btn.classList.toggle('active', enabled);
  label.textContent = enabled ? '自動巡航' : '手動操控';
}

function startRide() {
  audioEngine.init();
  state.mode = 'riding';
  state.cameraMode = state.startCameraMode;
  setCameraMode(state.cameraMode);
  state.speed = BIKES[state.bikeIdx].baseCruiseSpeed * 0.72;
  garageOverlay.classList.remove('active');
  hudOverlay.classList.add('active');
  container.classList.add('riding');
}

function returnToGarage() {
  state.mode = 'garage';
  state.speed = 0; state.brakeLeft=state.brakeRight=0;
  hudOverlay.classList.remove('active');
  garageOverlay.classList.add('active');
  container.classList.remove('riding');
  if (riderParts) riderParts.setFirstPersonMode(false);
}

// Start camera segmented buttons
document.querySelectorAll('#start-camera-options .seg-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.startCameraMode = btn.dataset.cam;
    document.querySelectorAll('#start-camera-options .seg-btn').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
  });
});

document.getElementById('start-ride-btn').addEventListener('click', startRide);
document.getElementById('garage-btn').addEventListener('click', returnToGarage);

document.querySelectorAll('.camera-switcher .hud-btn').forEach((btn) => {
  btn.addEventListener('click', () => setCameraMode(btn.dataset.cam));
});

function selectRouteMode(mode) {
  setRouteMode(mode);
  document.querySelectorAll('.route-switcher .hud-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.route === mode);
  });
  terrainManager.rebuildAhead(state.z);
}

document.querySelectorAll('.route-switcher .hud-btn').forEach((btn) => {
  btn.addEventListener('click', () => selectRouteMode(btn.dataset.route));
});

document.getElementById('autopilot-btn').addEventListener('click', () => {
  setAutopilot(!state.autopilot);
});

document.getElementById('atmosphere-btn').addEventListener('click', () => {
  applyAtmosphere(state.atmoIdx + 1);
});

document.getElementById('audio-btn').addEventListener('click', () => {
  audioEngine.init();
  state.audioEnabled = !state.audioEnabled;
  audioEngine.setEnabled(state.audioEnabled);
  document.getElementById('audio-icon').textContent = state.audioEnabled ? '🔊' : '🔇';
});

// Touch controls
function bindTouchHold(id, keyName) {
  const el = document.getElementById(id);
  const onStart = (e) => {
    e.preventDefault();
    el.setPointerCapture?.(e.pointerId);
    keys[keyName] = true;
    if (keyName === 'left' || keyName === 'right') setAutopilot(false);
  };
  const onEnd = (e) => {
    e.preventDefault();
    keys[keyName] = false;
  };
  el.addEventListener('pointerdown', onStart);
  el.addEventListener('pointerup', onEnd);
  el.addEventListener('pointerleave', onEnd);
  el.addEventListener('pointercancel', onEnd);
  el.addEventListener('lostpointercapture', onEnd);
}
bindTouchHold('touch-left', 'left');
bindTouchHold('touch-right', 'right');
bindTouchHold('touch-jump', 'jump');
bindTouchHold('touch-brake', 'down');
bindTouchHold('touch-pedal', 'up');
const clearKeys=()=>Object.keys(keys).forEach(k=>keys[k]=false);
window.addEventListener('blur',clearKeys);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearKeys()});

// Keyboard Controls
window.addEventListener('keydown', (e) => {
  const rideKeys=['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyA','KeyD','KeyW','KeyS','KeyQ','KeyE'];
  if(state.mode==='riding'&&rideKeys.includes(e.code))e.preventDefault();
  if(e.repeat && !rideKeys.includes(e.code))return;
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
    keys.left = true;
    if (state.mode === 'riding' && state.autopilot) setAutopilot(false);
  } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
    keys.right = true;
    if (state.mode === 'riding' && state.autopilot) setAutopilot(false);
  } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
    keys.up = true;
  } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
    keys.down = true;
  } else if(e.code==='KeyQ'){
    keys.brakeLeft=true;
  } else if(e.code==='KeyE'){
    keys.brakeRight=true;
  } else if (e.code === 'Space') {
    keys.jump = true;
  } else if (e.code === 'KeyC' || e.code === 'KeyV') {
    if (state.mode === 'riding') cycleCameraMode();
  } else if (e.code === 'KeyR') {
    if (state.mode === 'riding') {
      const order = ['mix', 'dirt', 'wood', 'rock'];
      const next = order[(order.indexOf(getRouteMode()) + 1) % order.length];
      selectRouteMode(next);
    }
  } else if (e.code === 'KeyM') {
    if (state.mode === 'riding') setAutopilot(!state.autopilot);
  } else if (e.code === 'KeyT') {
    applyAtmosphere(state.atmoIdx + 1);
  } else if (e.code === 'KeyU') {
    audioEngine.init();
    state.audioEnabled = !state.audioEnabled;
    audioEngine.setEnabled(state.audioEnabled);
    document.getElementById('audio-icon').textContent = state.audioEnabled ? '🔊' : '🔇';
  } else if (e.code === 'Escape') {
    if (state.mode === 'riding') returnToGarage();
  }
});

window.addEventListener('keyup', (e) => {
  if (e.code === 'ArrowLeft' || e.code === 'KeyA') keys.left = false;
  else if (e.code === 'ArrowRight' || e.code === 'KeyD') keys.right = false;
  else if (e.code === 'ArrowUp' || e.code === 'KeyW') keys.up = false;
  else if (e.code === 'ArrowDown' || e.code === 'KeyS') keys.down = false;
  else if(e.code==='KeyQ') keys.brakeLeft=false;
  else if(e.code==='KeyE') keys.brakeRight=false;
  else if (e.code === 'Space') keys.jump = false;
});

// Garage 360° Drag-to-Orbit Interaction
container.addEventListener('pointerdown', (e) => {
  if (state.mode !== 'garage') return;
  state.isDragging = true;
  state.lastPointerX = e.clientX;
  state.lastPointerY = e.clientY;
});

window.addEventListener('pointermove', (e) => {
  if (!state.isDragging || state.mode !== 'garage') return;
  const dx = e.clientX - state.lastPointerX;
  const dy = e.clientY - state.lastPointerY;
  state.lastPointerX = e.clientX;
  state.lastPointerY = e.clientY;
  state.orbitYaw -= dx * 0.008;
  state.orbitPitch = THREE.MathUtils.clamp(state.orbitPitch + dy * 0.005, 0.04, 0.65);
});

window.addEventListener('pointerup', () => {
  state.isDragging = false;
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ================= SMOOTH CAMERA STATE =================
const camPos = new THREE.Vector3(2, 2.5, 3);
const camLook = new THREE.Vector3(0, 1, 0);
const targetCamPos = new THREE.Vector3();
const targetCamLook = new THREE.Vector3();

// ================= MAIN ANIMATION LOOP =================
const hudSpeedEl = document.getElementById('hud-speed');
const hudDistEl = document.getElementById('hud-distance');
const hudDropEl = document.getElementById('hud-drop');
const hudZoneIconEl = document.getElementById('hud-zone-icon');
const hudZoneLabelEl = document.getElementById('hud-zone-label');
let lastZoneId = '';

let lastTime = performance.now();
const qaEnabled=new URLSearchParams(location.search).get('qa')==='1';
const qaFrame=new Float64Array(8192),qaRender=new Float64Array(8192);
let qaCount=0;
if(qaEnabled)window.__downhillQA={
  reset(){qaCount=0},
  sample(){return {callbacks:Array.from(qaFrame.subarray(0,Math.min(qaCount,8192))),
    renders:Array.from(qaRender.subarray(0,Math.min(qaCount,8192))),state:{...state},renderer:{
      calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,geometries:renderer.info.memory.geometries,
      textures:renderer.info.memory.textures}, chunks:terrainManager.chunks.size,
      batches:[...terrainManager.chunks.values()].map(g=>g.userData.batchStats??null),
      webgl2:renderer.capabilities.isWebGL2}},
};
const focus=new THREE.Vector3(), rightVec=new THREE.Vector3(), localEye=new THREE.Vector3(),
  localLook=new THREE.Vector3(), worldEye=new THREE.Vector3(), worldLook=new THREE.Vector3();
let hudLast=0, previousJump=false;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.max(0, Math.min(0.05, (now - lastTime) / 1000));
  lastTime = now;
  state.time += dt;

  const bikeCfg = BIKES[state.bikeIdx];
  const currentZone = getZoneAtZ(state.z);

  if (state.mode === 'riding') {
    // Update active route zone badge when crossing into a new section
    if (currentZone !== lastZoneId) {
      lastZoneId = currentZone;
      const zInfo = ZONE_INFO[currentZone] || ZONE_INFO.dirt;
      hudZoneIconEl.textContent = zInfo.icon;
      hudZoneLabelEl.textContent = zInfo.name;
      dustMat.color.set(currentZone === 'rock' ? 0x94a3b8 : 0x9b6e44);
    }

    // --- SPEED & GRAVITY DOWNHILL PHYSICS ---
    const slopeAhead = getTerrainHeight(state.x, state.z - 2.0) - getTerrainHeight(state.x, state.z + 1.0);
    const gravityBoost = Math.max(0, -slopeAhead) * 4.5;
    const zoneSpeedBonus = currentZone === 'wood' ? 1.8 : currentZone === 'rock' ? -1.2 : 0.4;

    state.brakeLeft=THREE.MathUtils.lerp(state.brakeLeft,(keys.down||keys.brakeLeft)?1:0,1-Math.exp(-15*dt));
    state.brakeRight=THREE.MathUtils.lerp(state.brakeRight,(keys.down||keys.brakeRight)?1:0,1-Math.exp(-15*dt));
    const braking=state.brakeLeft+state.brakeRight;
    let targetSpeed = bikeCfg.baseCruiseSpeed + gravityBoost + zoneSpeedBonus;
    if (keys.up) targetSpeed = bikeCfg.maxSpeed;
    if (braking>0.05) targetSpeed = THREE.MathUtils.lerp(targetSpeed,8.5,Math.min(1,braking/1.4));

    // Smooth acceleration / braking
    const accelRate = braking>0.05 ? 5.5 : keys.up ? 3.2 : 1.6;
    state.speed = THREE.MathUtils.lerp(state.speed, targetSpeed, 1 - Math.exp(-accelRate * dt));

    // Advance forward along -Z
    const dz = state.speed * dt;
    state.z -= dz;
    const prevX=state.x;

    // --- STEERING (Autopilot Flow Line OR Manual) ---
    const trailCenter = getTrailCenterX(state.z);
    const trailSlope = getTrailSlopeX(state.z);

    let steerInput = 0;
    if (state.autopilot) {
      // Keep tighter center line on elevated wooden boardwalk, carve wider on dirt/rock
      const carveAmp = currentZone === 'wood' ? 0.35 : 0.95;
      const desiredOffset = Math.sin(state.z * 0.045) * carveAmp;
      const err = desiredOffset - state.lateralOffset;
      steerInput = THREE.MathUtils.clamp(err * 1.25, -1, 1);
    } else {
      if (keys.left) steerInput -= 1;
      if (keys.right) steerInput += 1;
    }

    const maxLatSpeed = 7.2 * bikeCfg.handling;
    state.lateralVel = THREE.MathUtils.lerp(state.lateralVel, steerInput * maxLatSpeed, 1 - Math.exp(-7.5 * dt));
    state.lateralOffset += state.lateralVel * dt;

    // Soft guardrail (keeps bike cleanly on boardwalk deck if in wood zone)
    const maxOffset = currentZone === 'wood' ? 1.42 : TRAIL_HALF_WIDTH + 0.35;
    if (Math.abs(state.lateralOffset) > maxOffset) {
      state.lateralOffset = Math.sign(state.lateralOffset) * maxOffset;
      state.lateralVel *= -0.25;
    }

    state.x = trailCenter + state.lateralOffset;
    state.distance += Math.hypot(dz,state.x-prevX);

    // --- VERTICAL TERRAIN FOLLOWING & JUMPING ---
    const groundY = getTerrainHeight(state.x, state.z);
    const wasGrounded = state.grounded;

    if (state.grounded && keys.jump && !previousJump) {
      state.vy = 5.4 + (bikeCfg.type === 'hardtail' ? 0.6 : 0);
      state.grounded = false;
    }

    if (!state.grounded) {
      state.vy -= 17.5 * dt;
      state.y += state.vy * dt;
      if (state.y <= groundY) {
        const impact = Math.abs(state.vy);
        state.y = groundY;
        state.vy = 0;
        state.grounded = true;
        state.bumpVel -= Math.min(1.6, impact * 0.16) * bikeCfg.suspensionSoftness;
        if (!wasGrounded && impact > 2.2) {
          audioEngine.playLandingThump(impact / 9);
        }
      }
    } else {
      // Natural airtime launch off sculpted dirt tabletop jumps & steep rock drops!
      const heightDiff = state.y - groundY;
      if (heightDiff > 0.24 && state.speed > 18) {
        state.grounded = false;
        state.vy = currentZone === 'dirt' ? 2.4 : 1.0;
      } else {
        state.y = groundY;
      }
    }

    previousJump=keys.jump;
    // Zone-specific suspension vibration (chunky rock garden chatter vs smooth wood vs dirt)
    const chatterMult = currentZone === 'rock' ? 2.3 : currentZone === 'wood' ? 0.45 : 1.0;
    const microShake = state.grounded
      ? (Math.sin(state.z * 3.1) * 0.015 + Math.cos(state.z * 7.3) * 0.008) * (state.speed / 22) * chatterMult
      : 0;
    const springK = 85;
    const damp = 12;
    state.bumpVel += (-springK * state.bumpOffset - damp * state.bumpVel) * dt;
    state.bumpOffset = THREE.MathUtils.clamp(state.bumpOffset + state.bumpVel * dt + microShake, -0.14, 0.08);

    // Compute bike orientation (Yaw along trail + lateral velocity, Pitch along slope, Roll into turns)
    const targetYaw = -Math.atan(trailSlope + state.lateralVel / Math.max(8, state.speed));
    const frontOffset=Math.abs(bikeParts?.meta?.frontAxle?.[2]??0.61);
    const rearOffset=Math.abs(bikeParts?.meta?.rearAxle?.[2]??0.59);
    const frontGround = getTerrainHeight(state.x - Math.sin(targetYaw) * frontOffset, state.z - Math.cos(targetYaw) * frontOffset);
    const rearGround = getTerrainHeight(state.x + Math.sin(targetYaw) * rearOffset, state.z + Math.cos(targetYaw) * rearOffset);
    const targetPitch = state.grounded
      ? Math.atan2(frontGround - rearGround, frontOffset+rearOffset)
      : THREE.MathUtils.clamp(state.vy * 0.045, -0.35, 0.35);

    const turnRate = (targetYaw - state.yaw) / Math.max(0.016, dt);
    const targetRoll = THREE.MathUtils.clamp(turnRate * 0.16 - steerInput * 0.24, -0.42, 0.42);

    state.yaw = THREE.MathUtils.lerp(state.yaw, targetYaw, 1 - Math.exp(-10 * dt));
    state.pitch = THREE.MathUtils.lerp(state.pitch, targetPitch, 1 - Math.exp(-11 * dt));
    state.roll = THREE.MathUtils.lerp(state.roll, targetRoll, 1 - Math.exp(-8 * dt));
    state.steerAngle = THREE.MathUtils.lerp(state.steerAngle, -steerInput * 0.28, 1 - Math.exp(-12 * dt));

    // Wheel & Crank Rotation
    state.wheelAngle = (state.wheelAngle - (state.speed / (bikeCfg.frontWheelRadius??bikeCfg.wheelRadius)) * dt) % (2*Math.PI);
    state.rearWheelAngle = (state.rearWheelAngle - (state.speed / (bikeCfg.rearWheelRadius??bikeCfg.wheelRadius)) * dt) % (2*Math.PI);
    if (keys.up || state.speed < 7) {
      state.crankAngle=(state.crankAngle+(keys.up?9.5:5.2)*dt)%(2*Math.PI);
    } else {
      // Neutral attack position: pedals level, either foot leading.
      const target=Math.PI/2 + Math.round((state.crankAngle-Math.PI/2)/Math.PI)*Math.PI;
      state.crankAngle=THREE.MathUtils.lerp(state.crankAngle,target,1-Math.exp(-7*dt));
    }

    // Stream infinite jungle chunks ahead
    terrainManager.update(state.z);

    // Spawn dirt/gravel kick-up particles behind rear wheel (none on clean wooden boardwalk)
    if (state.grounded && currentZone !== 'wood' && state.speed > 10 && Math.random() < 0.65) {
      const rearWorldX = state.x + Math.sin(state.yaw) * 0.65;
      const rearWorldZ = state.z + Math.cos(state.yaw) * 0.65;
      spawnDirtParticle(rearWorldX, state.y, rearWorldZ, state.speed);
    }

    // Update HUD telemetry
    // Physics uses m/s; HUD converts to km/h and is throttled to 10 Hz.
    if (now-hudLast>=100) {
      hudLast=now;
      hudSpeedEl.textContent = Math.round(state.speed * 3.6);
      hudDistEl.textContent = `${(state.distance / 1000).toFixed(2)} km`;
      const dropMeters = Math.max(0, Math.round(state.startY - state.y));
      hudDropEl.textContent = `-${dropMeters} m`;
    }
    speedVignette.style.opacity = String(THREE.MathUtils.clamp(0.2 + (state.speed - 14) * 0.025, 0.2, 0.72));
  } else {
    // --- GARAGE SHOWCASE MODE ---
    if (!state.isDragging) {
      state.orbitYaw += dt * 0.18;
    }
    state.bumpOffset = Math.sin(state.time * 2.1) * 0.008;
    state.steerAngle = Math.sin(state.time * 0.8) * 0.08;
    state.roll = 0;
    speedVignette.style.opacity = '0.32';
  }

  // --- APPLY TRANSFORMS TO BIKE & RIDER ---
  actorRoot.position.set(state.x, state.y, state.z);
  actorRoot.rotation.order = 'YXZ';
  actorRoot.rotation.set(state.pitch, state.yaw, state.roll);

  if (bikeParts && riderParts) {
    // Static frame/linkage models cannot translate the chassis independently
    // of their rear axle; keep the rigid frame assembled and let rider absorb bumps.
    bikeParts.chassis.position.y = 0;
    bikeParts.steeringGroup.rotation.y = state.steerAngle;
    bikeParts.frontWheel.rotation.x = state.wheelAngle;
    bikeParts.rearWheel.rotation.x = state.rearWheelAngle;
    bikeParts.crankGroup.rotation.x = -state.crankAngle;
    if(bikeParts.updatePedals)bikeParts.updatePedals();
    else if(!bikeParts.levelsPedals){
      bikeParts.leftPedal.rotation.x=state.crankAngle;
      bikeParts.rightPedal.rotation.x=state.crankAngle;
    }
    bikeParts.updateSuspension?.(state.bumpOffset);
    bikeParts.setBrakeInput?.(state.brakeLeft,state.brakeRight);

    riderParts.updatePose(bikeParts, {
      crankAngle: state.crankAngle,
      leanAngle: state.roll,
      bumpOffset: state.bumpOffset,
      time: state.time,
      speed: state.speed,
      steerAngle: state.steerAngle,
      mode: state.mode, grounded: state.grounded, pedaling: keys.up, brakeLeft:state.brakeLeft, brakeRight:state.brakeRight,
    });

    // Hide head, torso & upper arms in 1st-person view so only forearms, gloves & cockpit show with zero clipping
    const isFirstPerson = state.mode === 'riding' && state.cameraMode === 'first';
    riderParts.setFirstPersonMode(isFirstPerson);
  }

  // --- CAMERA UPDATE ---
  if (state.mode === 'garage') {
    focus.set(state.x,state.y+1.02,state.z);
    // Offset slightly left so bike sits nicely beside the right-side customization panel
    const ox = Math.sin(state.orbitYaw) * Math.cos(state.orbitPitch) * state.orbitDist;
    const oy = Math.sin(state.orbitPitch) * state.orbitDist;
    const oz = Math.cos(state.orbitYaw) * Math.cos(state.orbitPitch) * state.orbitDist;
    targetCamPos.set(focus.x + ox, focus.y + oy + 0.12, focus.z + oz);

    // Shift look target slightly right in screen space to frame rider cleanly on the left-center
    rightVec.set(Math.cos(state.orbitYaw),0,-Math.sin(state.orbitYaw));
    targetCamLook.copy(focus).addScaledVector(rightVec,window.innerWidth<=900?0:0.55);
    if(window.innerWidth<=900) targetCamLook.y-=0.65;

    camPos.lerp(targetCamPos, 1 - Math.exp(-8 * dt));
    camLook.lerp(targetCamLook, 1 - Math.exp(-8 * dt));
    camera.fov = THREE.MathUtils.lerp(camera.fov, 48, 1 - Math.exp(-6 * dt));
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  } else if (state.cameraMode === 'first') {
    // FIRST-PERSON CHEST/CHIN GOPRO MTB POV (shows handlebars, gloved hands, fork & front tire!)
    actorRoot.updateMatrixWorld(true);
    localEye.set(0, 1.38 + state.bumpOffset * 0.45, 0.06);
    localLook.set(
      -state.steerAngle * 0.65,
      0.74 + state.bumpOffset * 0.2,
      -3.2
    );
    worldEye.copy(localEye).applyMatrix4(actorRoot.matrixWorld);
    worldLook.copy(localLook).applyMatrix4(actorRoot.matrixWorld);

    camera.position.copy(worldEye);
    camera.lookAt(worldLook);
    // Subtle exhilarating banking roll in first-person
    camera.rotation.z += state.roll * 0.35;

    const targetFov = 78 + THREE.MathUtils.clamp((state.speed - 14) * 0.85, 0, 12);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
  } else if (state.cameraMode === 'cinema') {
    // CINEMATIC SIDE-FRONT TRACKING CAM
    const sideAngle = Math.sin(state.time * 0.28) * 1.15;
    const dist = 4.6;
    const camX = state.x + Math.sin(state.yaw + sideAngle) * dist;
    const camZ = state.z + Math.cos(state.yaw + sideAngle) * dist;
    const groundAtCam = getTerrainHeight(camX, camZ);
    targetCamPos.set(camX, Math.max(state.y + 1.75, groundAtCam + 0.9), camZ);
    targetCamLook.set(state.x, state.y + 1.05, state.z - 1.2);

    camPos.lerp(targetCamPos, 1 - Math.exp(-4.5 * dt));
    camLook.lerp(targetCamLook, 1 - Math.exp(-7 * dt));
    camera.fov = THREE.MathUtils.lerp(camera.fov, 54, 1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  } else {
    // THIRD-PERSON CHASE CAM
    const backDist = 4.2 + THREE.MathUtils.clamp((state.speed - 16) * 0.05, 0, 0.9);
    const upDist = 2.05;
    const camX = state.x + Math.sin(state.yaw) * backDist;
    const camZ = state.z + Math.cos(state.yaw) * backDist;
    const groundAtCam = getTerrainHeight(camX, camZ);

    targetCamPos.set(camX, Math.max(state.y + upDist, groundAtCam + 1.1), camZ);
    targetCamLook.set(
      state.x - Math.sin(state.yaw) * 4.5,
      state.y + 1.05,
      state.z - Math.cos(state.yaw) * 4.5
    );

    camPos.lerp(targetCamPos, 1 - Math.exp(-7.5 * dt));
    camLook.lerp(targetCamLook, 1 - Math.exp(-9.0 * dt));

    const targetFov = 62 + THREE.MathUtils.clamp((state.speed - 15) * 0.55, 0, 11);
    camera.fov = THREE.MathUtils.lerp(camera.fov, targetFov, 1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
    camera.position.copy(camPos);
    camera.lookAt(camLook);
  }

  // --- KEEP SKY, SUN SHADOWS & JUNGLE MOTES FOLLOWING RIDER ---
  skyDome.position.copy(camera.position);
  sunLight.position.set(state.x + 18, state.y + 34, state.z + 12);
  sunLight.target.position.set(state.x, state.y, state.z - 8);
  sunLight.target.updateMatrixWorld();

  // Floating jungle pollen / fireflies wrap smoothly around rider
  const mPos = moteGeo.attributes.position.array;
  for (let i = 0; i < MOTE_COUNT; i++) {
    const ix = i * 3;
    mPos[ix] += Math.sin(state.time * 0.9 + i) * dt * 0.28;
    mPos[ix + 1] += Math.cos(state.time * 1.1 + i * 1.7) * dt * 0.18;

    // Wrap around rider box
    if (mPos[ix + 2] > state.z + 20) mPos[ix + 2] -= 60;
    if (mPos[ix + 2] < state.z - 40) mPos[ix + 2] += 60;
    if (mPos[ix] > state.x + 22) mPos[ix] -= 44;
    if (mPos[ix] < state.x - 22) mPos[ix] += 44;
    if (mPos[ix + 1] > state.y + 12) mPos[ix + 1] -= 14;
    if (mPos[ix + 1] < state.y - 2) mPos[ix + 1] += 14;
  }
  moteGeo.attributes.position.needsUpdate = true;

  // Update rear-wheel dirt spray particles
  const dPos = dustGeo.attributes.position.array;
  for (let i = 0; i < DUST_COUNT; i++) {
    const d = dustData[i];
    if (d.life > 0) {
      d.life -= dt;
      d.vy -= 5.8 * dt;
      dPos[i * 3] += d.vx * dt;
      dPos[i * 3 + 1] += d.vy * dt;
      dPos[i * 3 + 2] += d.vz * dt;
      if (d.life <= 0) {
        dPos[i * 3 + 1] = -9999;
      }
    }
  }
  dustGeo.attributes.position.needsUpdate = true;

  // Audio update
  audioEngine.update(dt, {
    speed: state.speed,
    grounded: state.grounded,
    riding: state.mode === 'riding',
    zone: currentZone,
  });

  renderer.render(scene, camera);
  if(qaEnabled && !document.hidden && qaCount<qaFrame.length) {
    qaFrame[qaCount]=now;qaRender[qaCount]=performance.now();qaCount++;
  }
}

// ================= BOOTSTRAP =================
resetRidePosition();
renderGarageUI();
rebuildRiderAndBike();
applyAtmosphere(0);
requestAnimationFrame(animate);
