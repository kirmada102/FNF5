import * as THREE from 'https://unpkg.com/three@0.160.0/build/three.module.js';
import { GLTFLoader } from 'https://unpkg.com/three@0.160.0/examples/jsm/loaders/GLTFLoader.js';

const overlay = document.getElementById('overlay');
const overlayContent = document.getElementById('overlayContent');
let startBtn = document.getElementById('startBtn');
const hudText = document.getElementById('hudText');
// -----------------------------------------------------------------------------
// Level 1 audio (music + nature) with onscreen volume sliders
// -----------------------------------------------------------------------------
const natureSound = new Audio('naturesound.mp3');
const musicSound = new Audio('Music.mp3');
[natureSound, musicSound].forEach((a) => {
  a.loop = true;
  a.volume = 0.6;
});

const audioControls = document.createElement('div');
audioControls.style.position = 'fixed';
audioControls.style.right = '12px';
audioControls.style.top = '12px';
audioControls.style.zIndex = '2';
audioControls.style.background = 'rgba(0,0,0,0.55)';
audioControls.style.padding = '8px 12px';
audioControls.style.border = '2px solid rgba(255,255,255,0.2)';
audioControls.style.borderRadius = '8px';
audioControls.style.fontFamily = 'VT323, monospace';
audioControls.style.fontSize = '18px';
audioControls.style.display = 'none';
audioControls.innerHTML = `
  <div style="margin-bottom:6px;">
    Music volume
    <input id="musicVol" type="range" min="0" max="1" step="0.01" value="0.6" style="width:120px;">
  </div>
  <div>
    Nature sound volume
    <input id="natureVol" type="range" min="0" max="1" step="0.01" value="0.6" style="width:120px;">
  </div>
`;
document.body.appendChild(audioControls);

const musicVol = audioControls.querySelector('#musicVol');
const natureVol = audioControls.querySelector('#natureVol');
musicVol.addEventListener('input', () => (musicSound.volume = Number(musicVol.value)));
natureVol.addEventListener('input', () => (natureSound.volume = Number(natureVol.value)));

function setAudioControlsVisible(flag) {
  audioControls.style.display = flag ? 'block' : 'none';
}

function startLevel1Audio() {
  natureSound.play().catch(() => {});
  musicSound.play().catch(() => {});
}

function stopLevel1Audio() {
  natureSound.pause();
  musicSound.pause();
  natureSound.currentTime = 0;
  musicSound.currentTime = 0;
}

const overlayDefaultHTML = overlayContent.innerHTML;
const overlayDefaultClass = overlayContent.className;

let introAccepted = false;

function bindStartButton() {
  startBtn = document.getElementById('startBtn');
  if (startBtn) startBtn.onclick = handleStartClick;
}

function restoreOverlayCard() {
  overlayContent.className = overlayDefaultClass;
  overlayContent.style.background = '';
  overlayContent.style.boxShadow = '';
  overlayContent.style.padding = '';
  overlayContent.innerHTML = overlayDefaultHTML;
  bindStartButton();
}

function handleStartClick() {
  if (!introAccepted) {
    resetToForest();
    showIntroLetter();
    return;
  }
  renderer.domElement.requestPointerLock();
}

bindStartButton();

const WORLD_SIZE = 320;
const GROUND_Y = 0;
const PLAYER_HEIGHT = 1.8;
const PLAYER_RADIUS = 0.45;
const MOVE_SPEED = 7.5;
const JUMP_SPEED = 6.8;
const GRAVITY = -18.0;

const FOREST_TARGET = 10;
const ISTANBUL_TARGET = 10;

const ISTANBUL = {
  origin: new THREE.Vector3(0, 0, 0),
  length: 140,
  roadWidth: 18,
  sidewalk: 4,
  buildingDepth: 10
};

// Bakery (Level 1) for TIRAMISSYOU shop
const BAKERY = {
  x: -70,
  z: 40,
  width: 16,
  depth: 12,
  height: 9
};
let bakeryGroup = null;
let bakeryDoorPivot = null;
let bakeryDoorTarget = 0;
let bakeryBoy = null;
let bakeryBubble = null;
let bakeryBubbleTimer = 0;
let bakeryInShop = false;

const lanternSound = new Audio('lantern-show.mp3');
lanternSound.loop = true;
lanternSound.volume = 0.7;
const newYearMusic = new Audio('assets/new-year/new-year-song.mp3');
newYearMusic.loop = true;
newYearMusic.volume = 0.65;

const LANTERN_DURATION = 132;
let lanternShowActive = false;
let lanternShowDone = false;
let lanternShowTimer = 0;
const lanterns = [];

const lanternPaperMat = new THREE.MeshStandardMaterial({
  color: 0xfff4c7,
  emissive: 0xffc85a,
  emissiveIntensity: 3.2,
  transparent: true,
  opacity: 0.9
});

const lanternGlowMat = new THREE.SpriteMaterial({
  color: 0xffd27a,
  transparent: true,
  opacity: 0.95,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});

let introLetterActive = false;

let inIstanbul = false;
let istanbulGroup = null;
let starField = null;
let stageLocked = false;
let finalPending = false;
let finalTimer = 0;
let finalLetterShown = false;
let finalTypeTimer = null;
let finalLetterAutoHideTimer = null;
let finalNextYearPromptShown = false;

const newYear = {
  active: false,
  phase: 'walk',
  group: null,
  bench: null,
  waypoint: null,
  boy: null,
  cats: [],
  boats: [],
  scenery: [],
  houseRowsStarted: false,
  trees: [],
  treeLights: [],
  lightBulbs: [],
  leaves: [],
  leafInstances: null,
  birds: [],
  stars: null,
  fireworkPoints: null,
  fireworkParticles: [],
  elapsed: 0,
  effectsElapsed: 0,
  boatElapsed: 0,
  messageElapsed: 0,
  promptShown: false,
  messageShown: false,
  replayShown: false,
  sitPromptShown: false
};
let newYearMessagePoints = null;
let mapDragLook = null;
let newYearGuide = null;

let heartsCollected = 0;
let levelStartTime = 0;
let paused = true;
let pointerLocked = false;
let thirdPerson = false;
let pauseStart = null;
// fade layer for smooth transitions
const fadeLayer = document.createElement('div');
fadeLayer.style.position = 'fixed';
fadeLayer.style.inset = '0';
fadeLayer.style.background = '#000';
fadeLayer.style.opacity = '0';
fadeLayer.style.pointerEvents = 'none';
fadeLayer.style.transition = 'opacity 1s ease';
fadeLayer.style.zIndex = '6';
document.body.appendChild(fadeLayer);

function fadeFromBlack(duration = 1000) {
  fadeLayer.style.transition = `opacity ${duration}ms ease`;
  fadeLayer.style.opacity = '1';
  requestAnimationFrame(() => {
    requestAnimationFrame(() => (fadeLayer.style.opacity = '0'));
  });
}

const keys = {};
// =============================================================================
// Touch Controls (Mobile)
// =============================================================================
const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

if (isTouchDevice) {
  document.body.style.touchAction = 'none';

  const touchUI = document.createElement('div');
  touchUI.style.position = 'fixed';
  touchUI.style.inset = '0';
  touchUI.style.pointerEvents = 'none';
  touchUI.style.zIndex = '2';
  document.body.appendChild(touchUI);

  // Left joystick
  const leftBase = document.createElement('div');
  const leftStick = document.createElement('div');
  leftBase.style.position = 'absolute';
  leftBase.style.left = '5%';
  leftBase.style.bottom = '10%';
  leftBase.style.width = '120px';
  leftBase.style.height = '120px';
  leftBase.style.borderRadius = '50%';
  leftBase.style.background = 'rgba(255,255,255,0.08)';
  leftBase.style.border = '1px solid rgba(255,255,255,0.2)';
  leftBase.style.pointerEvents = 'auto';

  leftStick.style.position = 'absolute';
  leftStick.style.left = '50%';
  leftStick.style.top = '50%';
  leftStick.style.width = '52px';
  leftStick.style.height = '52px';
  leftStick.style.marginLeft = '-26px';
  leftStick.style.marginTop = '-26px';
  leftStick.style.borderRadius = '50%';
  leftStick.style.background = 'rgba(255,255,255,0.25)';
  leftStick.style.border = '1px solid rgba(255,255,255,0.35)';
  leftBase.appendChild(leftStick);

  // Right look pad
  const rightPad = document.createElement('div');
  rightPad.style.position = 'absolute';
  rightPad.style.right = '5%';
  rightPad.style.bottom = '10%';
  rightPad.style.width = '140px';
  rightPad.style.height = '140px';
  rightPad.style.borderRadius = '50%';
  rightPad.style.background = 'rgba(255,255,255,0.05)';
  rightPad.style.border = '1px solid rgba(255,255,255,0.2)';
  rightPad.style.pointerEvents = 'auto';

  // Jump button
  const jumpBtn = document.createElement('div');
  jumpBtn.textContent = 'JUMP';
  jumpBtn.style.position = 'absolute';
  jumpBtn.style.right = '6%';
  jumpBtn.style.bottom = '30%';
  jumpBtn.style.width = '80px';
  jumpBtn.style.height = '80px';
  jumpBtn.style.borderRadius = '50%';
  jumpBtn.style.background = 'rgba(255,77,141,0.8)';
  jumpBtn.style.border = '2px solid rgba(255,255,255,0.4)';
  jumpBtn.style.color = '#fff';
  jumpBtn.style.fontFamily = 'VT323, monospace';
  jumpBtn.style.fontSize = '18px';
  jumpBtn.style.display = 'flex';
  jumpBtn.style.alignItems = 'center';
  jumpBtn.style.justifyContent = 'center';
  jumpBtn.style.pointerEvents = 'auto';

  touchUI.appendChild(leftBase);
  touchUI.appendChild(rightPad);
  touchUI.appendChild(jumpBtn);

  const moveState = { active: false, x: 0, y: 0, cx: 0, cy: 0 };
  const lookState = { active: false, x: 0, y: 0 };

  function setMoveKeys(x, y) {
    const dead = 0.2;
    keys['KeyW'] = y < -dead;
    keys['ArrowUp'] = keys['KeyW'];
    keys['KeyS'] = y > dead;
    keys['ArrowDown'] = keys['KeyS'];
    keys['KeyA'] = x < -dead;
    keys['ArrowLeft'] = keys['KeyA'];
    keys['KeyD'] = x > dead;
    keys['ArrowRight'] = keys['KeyD'];
  }

  leftBase.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    moveState.active = true;
    moveState.cx = t.clientX;
    moveState.cy = t.clientY;
  }, { passive: true });

  leftBase.addEventListener('touchmove', (e) => {
    if (!moveState.active) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - moveState.cx;
    const dy = t.clientY - moveState.cy;
    const max = 45;
    const clampedX = Math.max(-max, Math.min(max, dx));
    const clampedY = Math.max(-max, Math.min(max, dy));
    leftStick.style.transform = `translate(${clampedX}px, ${clampedY}px)`;
    moveState.x = clampedX / max;
    moveState.y = clampedY / max;
    setMoveKeys(moveState.x, moveState.y);
  }, { passive: true });

  leftBase.addEventListener('touchend', () => {
    moveState.active = false;
    moveState.x = 0;
    moveState.y = 0;
    leftStick.style.transform = 'translate(0, 0)';
    setMoveKeys(0, 0);
  }, { passive: true });

  rightPad.addEventListener('touchstart', (e) => {
    const t = e.changedTouches[0];
    lookState.active = true;
    lookState.x = t.clientX;
    lookState.y = t.clientY;
  }, { passive: true });

  rightPad.addEventListener('touchmove', (e) => {
    if (!lookState.active) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - lookState.x;
    const dy = t.clientY - lookState.y;
    lookState.x = t.clientX;
    lookState.y = t.clientY;
    const sensitivity = 0.004;
    yaw -= dx * sensitivity;
    pitch -= dy * sensitivity;
    pitch = Math.max(-1.2, Math.min(1.2, pitch));
  }, { passive: true });

  rightPad.addEventListener('touchend', () => {
    lookState.active = false;
  }, { passive: true });

  jumpBtn.addEventListener('touchstart', () => {
    keys['Space'] = true;
  }, { passive: true });

  jumpBtn.addEventListener('touchend', () => {
    keys['Space'] = false;
  }, { passive: true });

  document.addEventListener('touchstart', () => {
    if (overlay.style.display === 'none') {
      pointerLocked = true;
      paused = false;
    }
  }, { passive: true });
}

window.addEventListener('keydown', (e) => {
  keys[e.code] = true;
  if (e.code === 'KeyV') thirdPerson = !thirdPerson;
  // Keep the browser from scrolling the page while WASD/arrow keys drive the game.
  if (!paused && overlay.style.display === 'none' &&
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
    e.preventDefault();
  }
});
window.addEventListener('keyup', (e) => (keys[e.code] = false));

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.25;
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.domElement.style.position = 'fixed';
renderer.domElement.style.inset = '0';
renderer.domElement.style.width = '100vw';
renderer.domElement.style.height = '100vh';
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x8ec9ff);
scene.fog = new THREE.Fog(0x8ec9ff, 90, 300);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 800);
scene.add(camera);

const ambient = new THREE.HemisphereLight(0xdce8ff, 0x4a5a3a, 0.5);
scene.add(ambient);

const sunGroup = new THREE.Group();
const sunMesh = new THREE.Mesh(
  new THREE.SphereGeometry(6, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xfff2c4 })
);
sunMesh.position.set(140, 180, 60);
sunGroup.add(sunMesh);
scene.add(sunGroup);

const sunLight = new THREE.DirectionalLight(0xfff1d6, 1.4);
sunLight.position.copy(sunMesh.position);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(1024, 1024);
sunLight.shadow.camera.near = 1;
sunLight.shadow.camera.far = 600;
sunLight.shadow.camera.left = -200;
sunLight.shadow.camera.right = 200;
sunLight.shadow.camera.top = 200;
sunLight.shadow.camera.bottom = -200;
scene.add(sunLight);

sunLight.target.position.set(0, 0, 0);
scene.add(sunLight.target);

function createBlockTexture(palette, size = 64, block = 8) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  for (let y = 0; y < size; y += block) {
    for (let x = 0; x < size; x += block) {
      const color = palette[Math.floor(Math.random() * palette.length)];
      ctx.fillStyle = color;
      ctx.fillRect(x, y, block, block);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

function createCobbleTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#4b4b4b';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 8) {
    for (let x = 0; x < size; x += 8) {
      const shade = 60 + Math.random() * 30;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x + 1, y + 1, 6, 6);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 18);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function createBrickTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#7b5a4a';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 12) {
    for (let x = 0; x < size; x += 24) {
      ctx.fillStyle = Math.random() < 0.5 ? '#6f5145' : '#8c6a5a';
      ctx.fillRect(x + (y % 24 === 0 ? 0 : 12), y + 2, 20, 8);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createPlasterTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#b89b7a';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2000; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.05})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function createStoneTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#8f8579';
  ctx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y += 10) {
    for (let x = 0; x < size; x += 16) {
      const shade = 120 + Math.random() * 30;
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x + (y % 20 === 0 ? 0 : 8), y + 2, 14, 7);
    }
  }

  for (let i = 0; i < 3000; i++) {
    ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.06})`;
    ctx.fillRect(Math.random() * size, Math.random() * size, 2, 2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 4);
  return tex;
}

function createArchedWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, 64, 96);
  ctx.fillStyle = 'rgba(255,200,140,0.95)';
  ctx.beginPath();
  ctx.moveTo(12, 50);
  ctx.lineTo(12, 90);
  ctx.lineTo(52, 90);
  ctx.lineTo(52, 50);
  ctx.arc(32, 50, 20, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(0,0,0,0.15)';
  ctx.fillRect(14, 70, 36, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function createNeonSign(text, color) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 32px Arial';
  const pad = 16;
  const w = ctx.measureText(text).width + pad * 2;
  canvas.width = w;
  canvas.height = 60;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 12;
  ctx.fillText(text, pad, 40);

  const tex = new THREE.CanvasTexture(canvas);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(canvas.width / 35, canvas.height / 35),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
}

// Bakery helpers
function createNeonSignFont(text, color, font = 'bold 32px Calibri') {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = font;
  const pad = 16;
  const w = ctx.measureText(text).width + pad * 2;
  canvas.width = w;
  canvas.height = 60;

  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  ctx.fillText(text, pad, 40);

  const tex = new THREE.CanvasTexture(canvas);
  return new THREE.Mesh(
    new THREE.PlaneGeometry(canvas.width / 35, canvas.height / 35),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true })
  );
}

function createFrameTexture(label, color = '#5b3d2d', bg = '#f7e7d2') {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = color;
  ctx.font = 'bold 16px Calibri';
  ctx.fillText(label, 12, 52);
  const tex = new THREE.CanvasTexture(canvas);
  return tex;
}

function createStarField() {
  if (starField) return;
  const starCount = 900;
  const positions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 400;
    positions[i * 3 + 1] = 60 + Math.random() * 140;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 400;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.9 });
  starField = new THREE.Points(geom, mat);
  starField.visible = false;
  scene.add(starField);
}

// TIRAMISSYOU bakery (Level 1)
function createBakery() {
  if (bakeryGroup) return;
  bakeryGroup = new THREE.Group();

  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2f2a25, roughness: 0.8 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0xdedede, roughness: 1 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.width, BAKERY.depth), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(BAKERY.x, 0.02, BAKERY.z);
  bakeryGroup.add(floor);

  const back = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.width, BAKERY.height), wallMat);
  back.position.set(BAKERY.x, BAKERY.height / 2, BAKERY.z - BAKERY.depth / 2);
  bakeryGroup.add(back);

  const left = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.depth, BAKERY.height), wallMat);
  left.rotation.y = Math.PI / 2;
  left.position.set(BAKERY.x - BAKERY.width / 2, BAKERY.height / 2, BAKERY.z);
  bakeryGroup.add(left);

  const right = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.depth, BAKERY.height), wallMat);
  right.rotation.y = -Math.PI / 2;
  right.position.set(BAKERY.x + BAKERY.width / 2, BAKERY.height / 2, BAKERY.z);
  bakeryGroup.add(right);

  const frontLeft = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.width * 0.35, BAKERY.height), wallMat);
  frontLeft.position.set(BAKERY.x - BAKERY.width * 0.325, BAKERY.height / 2, BAKERY.z + BAKERY.depth / 2);
  frontLeft.rotation.y = Math.PI;
  bakeryGroup.add(frontLeft);

  const frontRight = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.width * 0.35, BAKERY.height), wallMat);
  frontRight.position.set(BAKERY.x + BAKERY.width * 0.325, BAKERY.height / 2, BAKERY.z + BAKERY.depth / 2);
  frontRight.rotation.y = Math.PI;
  bakeryGroup.add(frontRight);

  const frontTop = new THREE.Mesh(new THREE.PlaneGeometry(BAKERY.width * 0.3, BAKERY.height * 0.35), wallMat);
  frontTop.position.set(BAKERY.x, BAKERY.height * 0.825, BAKERY.z + BAKERY.depth / 2);
  frontTop.rotation.y = Math.PI;
  bakeryGroup.add(frontTop);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(BAKERY.width + 0.5, 0.4, BAKERY.depth + 0.5), roofMat);
  roof.position.set(BAKERY.x, BAKERY.height + 0.2, BAKERY.z);
  bakeryGroup.add(roof);

  const doorMat = new THREE.MeshStandardMaterial({ color: 0x99c7ff, transparent: true, opacity: 0.45 });
  bakeryDoorPivot = new THREE.Group();
  bakeryDoorPivot.position.set(BAKERY.x - 1.0, 0.1, BAKERY.z + BAKERY.depth / 2 + 0.02);
  const door = new THREE.Mesh(new THREE.BoxGeometry(2.0, 4.0, 0.08), doorMat);
  door.position.set(1.0, 2.0, 0);
  bakeryDoorPivot.add(door);
  bakeryGroup.add(bakeryDoorPivot);

  const caseMat = new THREE.MeshStandardMaterial({ color: 0xd9b08c });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xb9e0ff, transparent: true, opacity: 0.35 });
  const caseBase = new THREE.Mesh(new THREE.BoxGeometry(6, 0.9, 1.6), caseMat);
  caseBase.position.set(BAKERY.x, 0.45, BAKERY.z + 2.0);
  bakeryGroup.add(caseBase);
  const caseGlass = new THREE.Mesh(new THREE.BoxGeometry(6, 0.9, 1.6), glassMat);
  caseGlass.position.set(BAKERY.x, 1.35, BAKERY.z + 2.0);
  bakeryGroup.add(caseGlass);

  for (let i = 0; i < 10; i++) {
    const cake = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.5), new THREE.MeshStandardMaterial({ color: 0x6b3e2e }));
    cake.position.set(BAKERY.x - 2.5 + i * 0.55, 1.05, BAKERY.z + 2.0);
    bakeryGroup.add(cake);
  }

  const tableMat = new THREE.MeshStandardMaterial({ color: 0x3b2b1f });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x2f2f2f });
  for (let i = 0; i < 2; i++) {
    const table = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.1, 12), tableMat);
    table.position.set(BAKERY.x - 3 + i * 6, 0.5, BAKERY.z - 1.5);
    bakeryGroup.add(table);
    for (const dx of [-1.0, 1.0]) {
      const chair = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.4), chairMat);
      chair.position.set(table.position.x + dx, 0.25, table.position.z);
      bakeryGroup.add(chair);
    }
  }

  const frameTex1 = createFrameTexture('TIRAMISU');
  const frameTex2 = createFrameTexture('CAKE');
  const frameMat1 = new THREE.MeshStandardMaterial({ map: frameTex1 });
  const frameMat2 = new THREE.MeshStandardMaterial({ map: frameTex2 });
  const frame1 = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.5), frameMat1);
  frame1.position.set(BAKERY.x - 4.5, 4.0, BAKERY.z - 5.8);
  bakeryGroup.add(frame1);
  const frame2 = new THREE.Mesh(new THREE.PlaneGeometry(2, 1.5), frameMat2);
  frame2.position.set(BAKERY.x + 4.5, 4.0, BAKERY.z - 5.8);
  bakeryGroup.add(frame2);

  const neon = createNeonSignFont("TANU'S TIRA'S", '#ff66cc', 'bold 30px Calibri');
  neon.position.set(BAKERY.x, BAKERY.height - 1.2, BAKERY.z + BAKERY.depth / 2 + 0.1);
  bakeryGroup.add(neon);

  const nameSign = createNeonSignFont('TIRAMISSYOU', '#ffd27a', 'bold 28px Calibri');
  nameSign.position.set(BAKERY.x, BAKERY.height - 2.0, BAKERY.z + BAKERY.depth / 2 + 0.12);
  bakeryGroup.add(nameSign);

  bakeryBoy = createBoy();
  bakeryBoy.position.set(BAKERY.x, 0, BAKERY.z - 2);
  bakeryBubble = createSpeechBubble('Hi, Love would you like to have some TIRAMISU ?');
  bakeryBubble.position.set(0, 2.4, 0);
  bakeryBubble.visible = false;
  bakeryBoy.add(bakeryBubble);
  bakeryGroup.add(bakeryBoy);

  scene.add(bakeryGroup);
}

function updateBakery(delta) {
  if (!bakeryGroup) return;

  const doorPos = new THREE.Vector3(BAKERY.x, 0, BAKERY.z + BAKERY.depth / 2);
  const dist = player.position.distanceTo(doorPos);
  bakeryDoorTarget = dist < 4 ? -Math.PI / 2 : 0;

  if (bakeryDoorPivot) {
    bakeryDoorPivot.rotation.y += (bakeryDoorTarget - bakeryDoorPivot.rotation.y) * 0.12;
  }

  const inside =
    Math.abs(player.position.x - BAKERY.x) < BAKERY.width / 2 - 1 &&
    Math.abs(player.position.z - BAKERY.z) < BAKERY.depth / 2 - 1;

  if (inside && !bakeryInShop) {
    bakeryInShop = true;
    bakeryBubble.visible = true;
    bakeryBubbleTimer = 2.5;
  }
  if (!inside) {
    bakeryInShop = false;
  }
  if (bakeryBubbleTimer > 0) {
    bakeryBubbleTimer -= delta;
    if (bakeryBubbleTimer <= 0 && bakeryBubble) bakeryBubble.visible = false;
  }
}
const grassTopTex = createBlockTexture(['#5fbf5a', '#59b354', '#64c563']);
const grassSideTex = createBlockTexture(['#4da04b', '#5fbf5a', '#8a5a2b']);
const dirtTex = createBlockTexture(['#8a5a2b', '#7a4a22', '#6b3e1d']);
const trunkTex = createBlockTexture(['#8a5a2b', '#7a4a22', '#6b3e1d']);
const blossomTex = createBlockTexture(['#f8c6db', '#f6b3d0', '#f29ac2', '#e57aa5', '#fbd9e8', '#ffd6e7']);
const cloudTex = createBlockTexture(['#ffffff', '#f4f6f9', '#e8f1ff']);

const grassTopMat = new THREE.MeshStandardMaterial({ map: grassTopTex });
const grassSideMat = new THREE.MeshStandardMaterial({ map: grassSideTex });
const dirtMat = new THREE.MeshStandardMaterial({ map: dirtTex });

const groundGeo = new THREE.BoxGeometry(WORLD_SIZE, 6, WORLD_SIZE);
const groundMat = [grassSideMat, grassSideMat, grassTopMat, dirtMat, grassSideMat, grassSideMat];
const ground = new THREE.Mesh(groundGeo, groundMat);
grassTopTex.repeat.set(WORLD_SIZE / 8, WORLD_SIZE / 8);
grassSideTex.repeat.set(WORLD_SIZE / 8, 1);
dirtTex.repeat.set(WORLD_SIZE / 8, 1);

ground.position.y = GROUND_Y - 3;
ground.receiveShadow = true;
scene.add(ground);

const GRASS_MULTIPLIER = 20;
const grassLayerA = 50000 * GRASS_MULTIPLIER;
const grassLayerB = 20000 * GRASS_MULTIPLIER;
const grassLayerC = 10000 * GRASS_MULTIPLIER;

const grassGeoA = new THREE.PlaneGeometry(0.05, 0.22);
const grassGeoB = new THREE.PlaneGeometry(0.06, 0.28);
const grassGeoC = new THREE.PlaneGeometry(0.07, 0.32);

const grassMatA = new THREE.MeshStandardMaterial({ color: 0x4aa24f, side: THREE.DoubleSide });
const grassMatB = new THREE.MeshStandardMaterial({ color: 0x45984a, side: THREE.DoubleSide });
const grassMatC = new THREE.MeshStandardMaterial({ color: 0x3f8f45, side: THREE.DoubleSide });

const grassA = new THREE.InstancedMesh(grassGeoA, grassMatA, grassLayerA);
const grassB = new THREE.InstancedMesh(grassGeoB, grassMatB, grassLayerB);
const grassC = new THREE.InstancedMesh(grassGeoC, grassMatC, grassLayerC);

grassA.receiveShadow = true;
grassB.receiveShadow = true;
grassC.receiveShadow = true;

scene.add(grassA);
scene.add(grassB);
scene.add(grassC);

function scatterGrass(mesh, count, heightMin, heightMax) {
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const x = (Math.random() - 0.5) * (WORLD_SIZE - 4);
    const z = (Math.random() - 0.5) * (WORLD_SIZE - 4);
    const h = heightMin + Math.random() * (heightMax - heightMin);
    dummy.position.set(x, h * 0.5, z);
    dummy.rotation.set((Math.random() - 0.5) * 0.4, Math.random() * Math.PI, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

scatterGrass(grassA, grassLayerA, 0.12, 0.2);
scatterGrass(grassB, grassLayerB, 0.16, 0.26);
scatterGrass(grassC, grassLayerC, 0.2, 0.3);

const flowerCount = 140;
const stemGeo = new THREE.CylinderGeometry(0.03, 0.05, 0.45, 5);
const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f9f4a });
const flowerGeo = new THREE.IcosahedronGeometry(0.12, 0);
const flowerMat = new THREE.MeshStandardMaterial({ color: 0xf8c6db });
const stemMesh = new THREE.InstancedMesh(stemGeo, stemMat, flowerCount);
const flowerMesh = new THREE.InstancedMesh(flowerGeo, flowerMat, flowerCount);
scene.add(stemMesh);
scene.add(flowerMesh);

{
  const dummy = new THREE.Object3D();
  for (let i = 0; i < flowerCount; i++) {
    const x = (Math.random() - 0.5) * (WORLD_SIZE - 12);
    const z = (Math.random() - 0.5) * (WORLD_SIZE - 12);
    const h = 0.35 + Math.random() * 0.25;
    dummy.position.set(x, h * 0.5, z);
    dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(1, h, 1);
    dummy.updateMatrix();
    stemMesh.setMatrixAt(i, dummy.matrix);
    dummy.position.y = h + 0.08;
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    flowerMesh.setMatrixAt(i, dummy.matrix);
  }
  stemMesh.instanceMatrix.needsUpdate = true;
  flowerMesh.instanceMatrix.needsUpdate = true;
}

const whiteFlowerCount = 2200;
const whiteFlowerTex = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 64, 64);
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2;
    const x = 32 + Math.cos(angle) * 12;
    const y = 32 + Math.sin(angle) * 12;
    ctx.beginPath();
    ctx.arc(x, y, 10, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd27a';
  ctx.beginPath();
  ctx.arc(32, 32, 6, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
})();

const whiteFlowerMat = new THREE.MeshStandardMaterial({
  map: whiteFlowerTex,
  transparent: true,
  alphaTest: 0.2,
  side: THREE.DoubleSide
});
const whiteFlowerGeo = new THREE.PlaneGeometry(0.2, 0.2);
const whiteFlowers = new THREE.InstancedMesh(whiteFlowerGeo, whiteFlowerMat, whiteFlowerCount);
scene.add(whiteFlowers);

{
  const dummy = new THREE.Object3D();
  for (let i = 0; i < whiteFlowerCount; i++) {
    const x = (Math.random() - 0.5) * (WORLD_SIZE - 8);
    const z = (Math.random() - 0.5) * (WORLD_SIZE - 8);
    dummy.position.set(x, 0.05, z);
    dummy.rotation.set(-Math.PI / 2, Math.random() * Math.PI * 2, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    whiteFlowers.setMatrixAt(i, dummy.matrix);
  }
  whiteFlowers.instanceMatrix.needsUpdate = true;
}

const trunkMat = new THREE.MeshStandardMaterial({ map: trunkTex });
const blossomMat = new THREE.MeshStandardMaterial({ map: blossomTex });
const cloudMat = new THREE.MeshStandardMaterial({ map: cloudTex, transparent: true, opacity: 0.95 });
const blossomGeo = new THREE.IcosahedronGeometry(1.4, 0);
const blossomSmallGeo = new THREE.IcosahedronGeometry(0.9, 0);
const petalGeo = new THREE.PlaneGeometry(0.32, 0.22);
const petalMat = new THREE.MeshStandardMaterial({
  color: 0xf7b2d9,
  transparent: true,
  opacity: 0.85,
  side: THREE.DoubleSide
});
const petals = [];
const petalPileCount = 420;
const petalPileMat = new THREE.MeshStandardMaterial({
  color: 0xf4a9cf,
  transparent: true,
  opacity: 0.7,
  side: THREE.DoubleSide
});
const petalPile = new THREE.InstancedMesh(petalGeo, petalPileMat, petalPileCount);
petalPile.receiveShadow = true;
petalPile.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
scene.add(petalPile);
const petalPileDummy = new THREE.Object3D();
let petalPileIndex = 0;

{
  for (let i = 0; i < petalPileCount; i++) {
    petalPileDummy.scale.set(0, 0, 0);
    petalPileDummy.updateMatrix();
    petalPile.setMatrixAt(i, petalPileDummy.matrix);
  }
  petalPile.instanceMatrix.needsUpdate = true;
}

let windStrength = 0;
let windTarget = 0;
let windAngle = 0;
let windAngleTarget = 0;
let windTimer = 0;

const trees = [];
const cityBlossomTrees = [];
const treeColliders = [];

function createTree(x, z) {
  const tree = new THREE.Group();
  const trunkHeight = 7.5 + Math.random() * 3.5;
  const trunkRadius = 0.8 + Math.random() * 0.25;
  const trunkGeo = new THREE.CylinderGeometry(trunkRadius * 0.6, trunkRadius, trunkHeight, 8);
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = trunkHeight / 2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const blossomVarMat = blossomMat.clone();
  const blossomColor = new THREE.Color(0xf7b2d9);
  blossomColor.offsetHSL((Math.random() - 0.5) * 0.04, (Math.random() - 0.5) * 0.12, (Math.random() - 0.5) * 0.12);
  blossomVarMat.color.copy(blossomColor);

  const branchCount = 5 + Math.floor(Math.random() * 4);
  for (let i = 0; i < branchCount; i++) {
    const startY = trunkHeight * 0.45 + Math.random() * trunkHeight * 0.35;
    const length = 2.2 + Math.random() * 2.2;
    const radius = trunkRadius * 0.45;
    const angleY = Math.random() * Math.PI * 2;
    const angleUp = THREE.MathUtils.degToRad(25 + Math.random() * 35);

    const holder = new THREE.Group();
    holder.position.y = startY;
    holder.rotation.y = angleY;
    holder.rotation.z = angleUp;

    const branchGeo = new THREE.CylinderGeometry(radius * 0.4, radius, length, 6);
    const branch = new THREE.Mesh(branchGeo, trunkMat);
    branch.position.y = length / 2;
    branch.castShadow = true;
    holder.add(branch);
    tree.add(holder);

    const horiz = Math.sin(angleUp) * length;
    const tipX = Math.sin(angleY) * horiz;
    const tipZ = Math.cos(angleY) * horiz;
    const tipY = startY + Math.cos(angleUp) * length;

    for (let b = 0; b < 3; b++) {
      const bloom = new THREE.Mesh(blossomSmallGeo, blossomVarMat);
      bloom.position.set(
        tipX + (Math.random() - 0.5) * 1.2,
        tipY + (Math.random() - 0.5) * 1.2,
        tipZ + (Math.random() - 0.5) * 1.2
      );
      bloom.scale.setScalar(0.7 + Math.random() * 0.5);
      bloom.castShadow = true;
      tree.add(bloom);
    }
  }

  const canopyCount = 22 + Math.floor(Math.random() * 10);
  for (let i = 0; i < canopyCount; i++) {
    const bloom = new THREE.Mesh(blossomGeo, blossomVarMat);
    const radius = 2.8 + Math.random() * 3.5;
    const angle = Math.random() * Math.PI * 2;
    const y = trunkHeight * 0.6 + Math.random() * 4.2;
    bloom.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
    bloom.scale.setScalar(0.5 + Math.random() * 0.8);
    bloom.castShadow = true;
    tree.add(bloom);
  }

  tree.position.set(x, 0, z);
  tree.userData.spawnY = trunkHeight + 4;
  tree.userData.spawnRadius = 5.5;
  scene.add(tree);
  trees.push(tree);
  treeColliders.push({ x, z, r: 2.4 });
}

function createLitBlossomTree(parent, x, z, scale = 1.0, addGlow = false) {
  const tree = new THREE.Group();
  const trunkHeight = (5.2 + Math.random() * 1.8) * scale;
  const trunkRadius = (0.45 + Math.random() * 0.15) * scale;

  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(trunkRadius * 0.65, trunkRadius, trunkHeight, 8),
    trunkMat
  );
  trunk.position.y = trunkHeight * 0.5;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  tree.add(trunk);

  const blossomVarMat = blossomMat.clone();
  const blossomColor = new THREE.Color(0xf7b2d9);
  blossomColor.offsetHSL((Math.random() - 0.5) * 0.03, 0.05 + Math.random() * 0.08, 0.03 + Math.random() * 0.08);
  blossomVarMat.color.copy(blossomColor);

  const canopyCount = 18 + Math.floor(Math.random() * 8);
  for (let i = 0; i < canopyCount; i++) {
    const bloom = new THREE.Mesh(blossomSmallGeo, blossomVarMat);
    const r = (1.8 + Math.random() * 2.2) * scale;
    const a = Math.random() * Math.PI * 2;
    const y = trunkHeight * (0.65 + Math.random() * 0.5);
    bloom.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    bloom.scale.setScalar((0.55 + Math.random() * 0.55) * scale);
    bloom.castShadow = true;
    tree.add(bloom);
  }

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd98c,
    emissive: 0xffc35a,
    emissiveIntensity: 2.8
  });
  const bulbGeo = new THREE.SphereGeometry(0.055 * scale, 8, 8);

  // Trunk wrap LEDs.
  const trunkBulbs = 20;
  for (let i = 0; i < trunkBulbs; i++) {
    const t = i / trunkBulbs;
    const angle = t * Math.PI * 9;
    const y = 0.2 * scale + t * (trunkHeight - 0.2 * scale);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(Math.cos(angle) * trunkRadius * 1.02, y, Math.sin(angle) * trunkRadius * 1.02);
    tree.add(bulb);
  }

  // Canopy LEDs.
  const canopyBulbs = 26;
  for (let i = 0; i < canopyBulbs; i++) {
    const r = (1.2 + Math.random() * 2.4) * scale;
    const a = Math.random() * Math.PI * 2;
    const y = trunkHeight * (0.7 + Math.random() * 0.5);
    const bulb = new THREE.Mesh(bulbGeo, bulbMat);
    bulb.position.set(Math.cos(a) * r, y, Math.sin(a) * r);
    tree.add(bulb);
  }

  if (addGlow) {
    const glow = new THREE.PointLight(0xffd98c, 0.85, 14 * scale, 2);
    glow.position.set(0, trunkHeight * 0.82, 0);
    tree.add(glow);
  }

  tree.position.set(x, 0, z);
  tree.userData.spawnY = trunkHeight + 2.2 * scale;
  tree.userData.spawnRadius = 3.2 * scale;
  parent.add(tree);
  cityBlossomTrees.push(tree);
  return tree;
}

for (let i = 0; i < 70; i++) {
  const x = (Math.random() - 0.5) * (WORLD_SIZE - 40);
  const z = (Math.random() - 0.5) * (WORLD_SIZE - 40);
  createTree(x, z);
}

function spawnPetalFromTree(tree) {
  const petal = new THREE.Mesh(petalGeo, petalMat);
  const radius = tree.userData.spawnRadius ?? 5;
  const height = tree.userData.spawnY ?? 10;
  petal.position.set(
    tree.position.x + (Math.random() - 0.5) * radius * 2,
    height + Math.random() * 2,
    tree.position.z + (Math.random() - 0.5) * radius * 2
  );
  petal.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  petal.castShadow = true;
  scene.add(petal);

  petals.push({
    mesh: petal,
    vel: new THREE.Vector3((Math.random() - 0.5) * 0.6, -0.4 - Math.random() * 0.4, (Math.random() - 0.5) * 0.6),
    spin: new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3, (Math.random() - 0.5) * 3),
    life: 8 + Math.random() * 4
  });
}

function placePetalPile(position) {
  const offset = 0.4;
  petalPileDummy.position.set(
    position.x + (Math.random() - 0.5) * offset,
    0.03,
    position.z + (Math.random() - 0.5) * offset
  );
  petalPileDummy.rotation.set(-Math.PI / 2, 0, Math.random() * Math.PI * 2);
  const scale = 0.4 + Math.random() * 0.8;
  petalPileDummy.scale.set(scale, scale, scale);
  petalPileDummy.updateMatrix();
  petalPile.setMatrixAt(petalPileIndex, petalPileDummy.matrix);
  petalPileIndex = (petalPileIndex + 1) % petalPileCount;
  petalPile.instanceMatrix.needsUpdate = true;
}

const clouds = [];
function createCloud(x, y, z) {
  const cloud = new THREE.Group();
  const puffGeo = new THREE.BoxGeometry(6, 3, 4);
  const puffCount = 4 + Math.floor(Math.random() * 3);

  for (let i = 0; i < puffCount; i++) {
    const puff = new THREE.Mesh(puffGeo, cloudMat);
    puff.position.set((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 6);
    puff.castShadow = true;
    cloud.add(puff);
  }

  cloud.position.set(x, y, z);
  scene.add(cloud);
  clouds.push({ mesh: cloud, speed: 1 + Math.random() * 0.6 });
}

for (let i = 0; i < 14; i++) {
  createCloud(
    (Math.random() - 0.5) * WORLD_SIZE,
    26 + Math.random() * 20,
    (Math.random() - 0.5) * WORLD_SIZE
  );
}

const cats = [];
const catMoods = ['lazy', 'happy', 'jumpy'];

function createCatFurTexture(base, stripe, belly) {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // Pixel noise keeps the fur from looking flat.
  for (let i = 0; i < 1600; i++) {
    const alpha = 0.05 + Math.random() * 0.2;
    ctx.fillStyle = Math.random() < 0.5 ? `rgba(255,255,255,${alpha * 0.45})` : `rgba(0,0,0,${alpha})`;
    ctx.fillRect((Math.random() * size) | 0, (Math.random() * size) | 0, 1, 1);
  }

  ctx.fillStyle = stripe;
  for (let y = 6; y < size; y += 12) {
    const w = 4 + ((Math.random() * 6) | 0);
    const x = (Math.random() * (size - w)) | 0;
    ctx.fillRect(x, y, w, 2);
    if (Math.random() < 0.65) ctx.fillRect((x + 8) % (size - w), y + 3, w, 2);
  }

  ctx.fillStyle = belly;
  ctx.fillRect(20, 38, 24, 18);

  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function createCat(x, z, follow = false) {
  const group = new THREE.Group();

  const coats = [
    { base: '#71553b', stripe: '#4f3928', belly: '#b7a38a', paw: 0xded9cd, eye: 0xf4d544, nose: 0xcf928a, ear: 0xc79b8f },
    { base: '#8f6a47', stripe: '#62472f', belly: '#cab596', paw: 0xe7e1d5, eye: 0xf3db56, nose: 0xd79b92, ear: 0xcfaa9f },
    { base: '#5a5a5f', stripe: '#3e3e44', belly: '#b7b9bf', paw: 0xe0e1e8, eye: 0xe6d24a, nose: 0xc78a8a, ear: 0xd0a1a1 },
    { base: '#d1b18a', stripe: '#9b7a59', belly: '#eadbc7', paw: 0xf0e5d7, eye: 0xe8d650, nose: 0xd9a0a0, ear: 0xd5aba2 }
  ];
  const coat = coats[Math.floor(Math.random() * coats.length)];
  const furTexture = createCatFurTexture(coat.base, coat.stripe, coat.belly);

  const furMat = new THREE.MeshStandardMaterial({ map: furTexture, roughness: 0.95, metalness: 0.02 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(coat.stripe), roughness: 0.92 });
  const bellyMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(coat.belly), roughness: 0.9 });
  const pawMat = new THREE.MeshStandardMaterial({ color: coat.paw, roughness: 0.88 });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  const eyeIrisMat = new THREE.MeshStandardMaterial({ color: coat.eye, emissive: coat.eye, emissiveIntensity: 0.42 });
  const eyePupilMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.3 });
  const noseMat = new THREE.MeshStandardMaterial({ color: coat.nose, roughness: 0.8 });
  const earInnerMat = new THREE.MeshStandardMaterial({ color: coat.ear, roughness: 0.8 });
  const whiskerMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.25, metalness: 0.05 });

  const withShadow = (mesh) => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  const body = withShadow(new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.46, 0.52), furMat));
  body.position.y = 0.44;
  group.add(body);

  const shoulder = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.38, 0.5), furMat));
  shoulder.position.set(0.35, 0.53, 0);
  group.add(shoulder);

  const haunch = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.38, 0.5), furMat));
  haunch.position.set(-0.42, 0.5, 0);
  group.add(haunch);

  const chest = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.22, 0.34), bellyMat));
  chest.position.set(0.62, 0.29, 0);
  group.add(chest);

  const spineStripe = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 0.2), stripeMat));
  spineStripe.position.set(-0.02, 0.66, 0);
  group.add(spineStripe);

  const head = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.48, 0.5), furMat));
  head.position.set(1.0, 0.65, 0);
  group.add(head);

  const muzzle = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.29, 0.19, 0.24), bellyMat));
  muzzle.position.set(1.24, 0.51, 0);
  group.add(muzzle);

  const chin = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.2), pawMat));
  chin.position.set(1.26, 0.4, 0);
  group.add(chin);

  const leftEar = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.14), furMat));
  const rightEar = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.18, 0.14), furMat));
  leftEar.position.set(1.02, 0.93, -0.17);
  rightEar.position.set(1.02, 0.93, 0.17);
  leftEar.rotation.x = -0.14;
  rightEar.rotation.x = -0.14;
  group.add(leftEar, rightEar);

  const leftEarInner = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.09), earInnerMat));
  const rightEarInner = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.09, 0.09), earInnerMat));
  leftEarInner.position.set(1.08, 0.91, -0.17);
  rightEarInner.position.set(1.08, 0.91, 0.17);
  group.add(leftEarInner, rightEarInner);

  const leftEyeWhite = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.045), eyeWhiteMat));
  const rightEyeWhite = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.11, 0.045), eyeWhiteMat));
  leftEyeWhite.position.set(1.24, 0.66, -0.13);
  rightEyeWhite.position.set(1.24, 0.66, 0.13);
  group.add(leftEyeWhite, rightEyeWhite);

  const leftIris = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.03), eyeIrisMat));
  const rightIris = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.085, 0.03), eyeIrisMat));
  leftIris.position.set(1.27, 0.66, -0.13);
  rightIris.position.set(1.27, 0.66, 0.13);
  group.add(leftIris, rightIris);

  const leftPupil = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.07, 0.02), eyePupilMat));
  const rightPupil = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.07, 0.02), eyePupilMat));
  leftPupil.position.set(1.29, 0.66, -0.13);
  rightPupil.position.set(1.29, 0.66, 0.13);
  group.add(leftPupil, rightPupil);

  const nose = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.055, 0.07), noseMat));
  nose.position.set(1.29, 0.55, 0);
  group.add(nose);

  const mouth = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.08), eyePupilMat));
  mouth.position.set(1.27, 0.47, 0);
  group.add(mouth);

  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const whisker = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.01, 0.01), whiskerMat));
      whisker.position.set(1.22, 0.52 + i * 0.045, side * (0.145 + i * 0.01));
      whisker.rotation.y = side * (0.22 + i * 0.04);
      group.add(whisker);
    }
  }

  const legPositions = [
    [-0.47, -0.18],
    [-0.47, 0.18],
    [0.5, -0.18],
    [0.5, 0.18]
  ];
  legPositions.forEach((p) => {
    const legUpper = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.24, 0.17), furMat));
    legUpper.position.set(p[0], 0.23, p[1]);
    group.add(legUpper);

    const legLower = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.18, 0.145), furMat));
    legLower.position.set(p[0], 0.1, p[1]);
    group.add(legLower);

    const paw = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.06, 0.18), pawMat));
    paw.position.set(p[0], 0.01, p[1]);
    group.add(paw);
  });

  const tail = new THREE.Group();
  tail.position.set(-0.82, 0.74, 0);
  tail.rotation.z = 0.6;

  const tailSeg1 = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.12), furMat));
  tailSeg1.position.x = -0.22;
  tail.add(tailSeg1);

  const tailJoint1 = new THREE.Group();
  tailJoint1.position.x = -0.44;
  tailJoint1.rotation.z = 0.22;
  tail.add(tailJoint1);

  const tailSeg2 = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.11, 0.11), furMat));
  tailSeg2.position.x = -0.17;
  tailJoint1.add(tailSeg2);

  const tailJoint2 = new THREE.Group();
  tailJoint2.position.x = -0.34;
  tailJoint2.rotation.z = 0.18;
  tailJoint1.add(tailJoint2);

  const tailSeg3 = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.1, 0.1), furMat));
  tailSeg3.position.x = -0.12;
  tailJoint2.add(tailSeg3);

  const tailStripe = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.13), stripeMat));
  tailStripe.position.set(-0.18, 0, 0);
  tailJoint1.add(tailStripe);

  const tailTip = withShadow(new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 0.08), pawMat));
  tailTip.position.x = -0.22;
  tailJoint2.add(tailTip);

  group.add(tail);

  const mood = catMoods[Math.floor(Math.random() * catMoods.length)];
  const speed = mood === 'lazy' ? 0.8 : mood === 'jumpy' ? 1.6 : 1.2;

  group.position.set(x, 0, z);
  scene.add(group);

  cats.push({
    mesh: group,
    tail,
    mood,
    mode: follow ? 'follow' : 'wander',
    speed: follow ? 2.1 : speed,
    target: new THREE.Vector3(x, 0, z),
    timer: Math.random() * 4 + 2,
    followOffset: new THREE.Vector3(Math.random() * 3 - 1.5, 0, Math.random() * 3 - 1.5),
    bob: Math.random() * Math.PI * 2
  });
}

for (let i = 0; i < 6; i++) {
  const x = (Math.random() - 0.5) * (WORLD_SIZE - 80);
  const z = (Math.random() - 0.5) * (WORLD_SIZE - 80);
  createCat(x, z, i < 2);
}

const birds = [];
const birdColors = [0xf7d170, 0xf2c06b, 0xf59b2c];

function createBird(x, y, z) {
  const group = new THREE.Group();
  const bodyColor = new THREE.Color(birdColors[Math.floor(Math.random() * birdColors.length)]);
  const bodyMat = new THREE.MeshStandardMaterial({ color: bodyColor });
  const wingMat = new THREE.MeshStandardMaterial({ color: bodyColor.clone().offsetHSL(0, -0.1, -0.12) });
  const beakMat = new THREE.MeshStandardMaterial({ color: 0xf59b2c });
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1a });

  const body = new THREE.Mesh(new THREE.IcosahedronGeometry(0.35, 0), bodyMat);
  body.scale.set(1.3, 0.9, 0.9);
  body.castShadow = true;
  group.add(body);

  const head = new THREE.Mesh(new THREE.IcosahedronGeometry(0.22, 0), bodyMat);
  head.position.set(0.5, 0.05, 0);
  head.castShadow = true;
  group.add(head);

  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.25, 6), beakMat);
  beak.rotation.z = Math.PI / 2;
  beak.position.set(0.66, 0.02, 0);
  beak.castShadow = true;
  group.add(beak);

  const eyeGeo = new THREE.SphereGeometry(0.04, 6, 6);
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(0.52, 0.08, -0.1);
  rightEye.position.set(0.52, 0.08, 0.1);
  group.add(leftEye, rightEye);

  const wingGeo = new THREE.BoxGeometry(0.6, 0.06, 1.1);
  const leftWingPivot = new THREE.Group();
  const rightWingPivot = new THREE.Group();
  leftWingPivot.position.set(0.05, 0.02, -0.4);
  rightWingPivot.position.set(0.05, 0.02, 0.4);
  const leftWing = new THREE.Mesh(wingGeo, wingMat);
  const rightWing = new THREE.Mesh(wingGeo, wingMat);
  leftWing.position.z = -0.55;
  rightWing.position.z = 0.55;
  leftWing.castShadow = true;
  rightWing.castShadow = true;
  leftWingPivot.add(leftWing);
  rightWingPivot.add(rightWing);
  group.add(leftWingPivot, rightWingPivot);

  const tail = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.3, 6), wingMat);
  tail.rotation.z = -Math.PI / 2;
  tail.position.set(-0.5, 0.02, 0);
  tail.castShadow = true;
  group.add(tail);

  group.position.set(x, y, z);
  scene.add(group);

  birds.push({
    mesh: group,
    leftWing: leftWingPivot,
    rightWing: rightWingPivot,
    speed: 6 + Math.random() * 4,
    phase: Math.random() * Math.PI * 2
  });
}

for (let i = 0; i < 10; i++) {
  createBird(
    (Math.random() - 0.5) * WORLD_SIZE,
    18 + Math.random() * 10,
    (Math.random() - 0.5) * WORLD_SIZE
  );
}

const butterflies = [];
const butterflyCount = 18;

function createButterflyMesh() {
  const group = new THREE.Group();
  const wingMat = new THREE.MeshStandardMaterial({
    color: 0xff92c7,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide
  });

  const topWingGeo = new THREE.CircleGeometry(0.22, 16);
  const botWingGeo = new THREE.CircleGeometry(0.16, 16);

  const leftWing = new THREE.Group();
  const rightWing = new THREE.Group();

  const topL = new THREE.Mesh(topWingGeo, wingMat);
  const botL = new THREE.Mesh(botWingGeo, wingMat);
  topL.position.set(0.0, 0.05, 0);
  botL.position.set(0.0, -0.08, 0);
  leftWing.add(topL, botL);

  const topR = new THREE.Mesh(topWingGeo, wingMat);
  const botR = new THREE.Mesh(botWingGeo, wingMat);
  topR.position.set(0.0, 0.05, 0);
  botR.position.set(0.0, -0.08, 0);
  rightWing.add(topR, botR);

  leftWing.position.set(-0.08, 0, 0);
  rightWing.position.set(0.08, 0, 0);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.25, 8), new THREE.MeshStandardMaterial({ color: 0x333333 }));
  body.rotation.z = Math.PI / 2;

  group.add(leftWing, rightWing, body);

  return { group, leftWing, rightWing };
}

function createButterfly(x, y, z) {
  const { group, leftWing, rightWing } = createButterflyMesh();
  group.position.set(x, y, z);
  scene.add(group);

  butterflies.push({
    group,
    leftWing,
    rightWing,
    phase: Math.random() * Math.PI * 2,
    speed: 0.5 + Math.random() * 0.8,
    height: 2 + Math.random() * 2,
    dir: Math.random() * Math.PI * 2
  });
}

for (let i = 0; i < butterflyCount; i++) {
  createButterfly(
    (Math.random() - 0.5) * (WORLD_SIZE - 40),
    2 + Math.random() * 2,
    (Math.random() - 0.5) * (WORLD_SIZE - 40)
  );
}

const skinMat = new THREE.MeshStandardMaterial({ color: 0xffd1b3 });
const hairMat = new THREE.MeshStandardMaterial({ color: 0x2b1b0a });
const boyShirtMat = new THREE.MeshStandardMaterial({ color: 0x2c5aa0 });
const boyPantsMat = new THREE.MeshStandardMaterial({ color: 0x2a2a2a });
const shoeMat = new THREE.MeshStandardMaterial({ color: 0x222222 });

function createHandModel({ skin }) {
  const hand = new THREE.Group();
  const palm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.16), skin);
  palm.castShadow = true;
  hand.add(palm);
  return hand;
}

function createHumanoid({ shirt, pants, hair, skin, shoes }) {
  const group = new THREE.Group();

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 0.3), shirt);
  torso.position.y = 1.0;
  torso.castShadow = true;
  group.add(torso);

  const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), skin);
  head.position.y = 1.55;
  head.castShadow = true;
  group.add(head);

  const hairPiece = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.42), hair);
  hairPiece.position.set(0, 1.72, 0);
  hairPiece.castShadow = true;
  group.add(hairPiece);

  const eyeGeo = new THREE.BoxGeometry(0.05, 0.05, 0.02);
  const eyeMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
  const leftEye = new THREE.Mesh(eyeGeo, eyeMat);
  const rightEye = new THREE.Mesh(eyeGeo, eyeMat);
  leftEye.position.set(-0.08, 1.58, 0.2);
  rightEye.position.set(0.08, 1.58, 0.2);
  group.add(leftEye, rightEye);

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.06), skin);
  nose.position.set(0, 1.5, 0.22);
  group.add(nose);

  const legGeo = new THREE.BoxGeometry(0.2, 0.5, 0.2);
  const leftLeg = new THREE.Mesh(legGeo, pants);
  const rightLeg = new THREE.Mesh(legGeo, pants);
  leftLeg.position.set(-0.15, 0.25, 0);
  rightLeg.position.set(0.15, 0.25, 0);
  leftLeg.castShadow = true;
  rightLeg.castShadow = true;
  group.add(leftLeg, rightLeg);

  const shoeGeo = new THREE.BoxGeometry(0.22, 0.08, 0.3);
  const leftShoe = new THREE.Mesh(shoeGeo, shoes);
  const rightShoe = new THREE.Mesh(shoeGeo, shoes);
  leftShoe.position.set(-0.15, 0.05, 0.03);
  rightShoe.position.set(0.15, 0.05, 0.03);
  group.add(leftShoe, rightShoe);

  const armGeo = new THREE.BoxGeometry(0.18, 0.5, 0.18);
  const leftArm = new THREE.Group();
  const rightArm = new THREE.Group();
  const leftArmMesh = new THREE.Mesh(armGeo, shirt);
  const rightArmMesh = new THREE.Mesh(armGeo, shirt);
  leftArmMesh.position.y = -0.25;
  rightArmMesh.position.y = -0.25;
  leftArmMesh.castShadow = true;
  rightArmMesh.castShadow = true;
  leftArm.add(leftArmMesh);
  rightArm.add(rightArmMesh);

  const leftHand = createHandModel({ skin });
  const rightHand = createHandModel({ skin });
  leftHand.position.set(0, -0.55, -0.02);
  rightHand.position.set(0, -0.55, -0.02);
  leftArm.add(leftHand);
  rightArm.add(rightHand);

  leftArm.position.set(-0.45, 1.15, 0);
  rightArm.position.set(0.45, 1.15, 0);
  group.add(leftArm, rightArm);

  group.userData.leftArm = leftArm;
  group.userData.rightArm = rightArm;
  group.userData.leftLeg = leftLeg;
  group.userData.rightLeg = rightLeg;
  group.userData.head = head;

  return group;
}

function createShirtLabel(text) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 28px Arial';
  const padding = 16;
  const w = ctx.measureText(text).width + padding * 2;
  canvas.width = w;
  canvas.height = 50;

  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = '#000';
  ctx.shadowBlur = 6;
  ctx.fillText(text, padding, 34);

  const tex = new THREE.CanvasTexture(canvas);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(canvas.width / 80, canvas.height / 80), mat);
  plane.renderOrder = 2;
  return plane;
}

function createBoy() {
  const boy = createHumanoid({
    shirt: boyShirtMat,
    pants: boyPantsMat,
    hair: hairMat,
    skin: skinMat,
    shoes: shoeMat
  });

  const label = createShirtLabel('KIRMADA');
  label.position.set(0, 1.05, 0.17);
  boy.add(label);

  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.05), hairMat);
  beard.position.set(0, 1.42, 0.22);
  boy.add(beard);

  return boy;
}

function createSpeechBubble(text) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = '24px monospace';
  const padding = 12;
  const textWidth = ctx.measureText(text).width;
  canvas.width = textWidth + padding * 2;
  canvas.height = 44;

  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  if (ctx.roundRect) {
    ctx.roundRect(2, 2, canvas.width - 4, canvas.height - 4, 8);
  } else {
    ctx.rect(2, 2, canvas.width - 4, canvas.height - 4);
  }
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#222';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, padding, canvas.height / 2);

  const texture = new THREE.CanvasTexture(canvas);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true }));
  sprite.scale.set(canvas.width / 35, canvas.height / 35, 1);
  return sprite;
}

function createRose() {
  const rose = new THREE.Group();
  const stem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.03, 0.03, 0.5, 6),
    new THREE.MeshStandardMaterial({ color: 0x3f8f3f })
  );
  stem.position.y = 0.25;
  stem.castShadow = true;
  rose.add(stem);

  const bloom = new THREE.Mesh(
    new THREE.IcosahedronGeometry(0.12, 0),
    new THREE.MeshStandardMaterial({ color: 0xe9345b })
  );
  bloom.position.y = 0.55;
  bloom.castShadow = true;
  rose.add(bloom);

  const leaf = new THREE.Mesh(
    new THREE.BoxGeometry(0.1, 0.02, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x4f9f4a })
  );
  leaf.position.set(0.06, 0.35, 0);
  leaf.rotation.z = 0.4;
  rose.add(leaf);

  return rose;
}

const encounters = [];
let boyEncounterDone = false;

function setupEncountersForLevel() {
  encounters.length = 0;
  boyEncounterDone = false;
  encounters.push({
    trigger: Math.ceil(getLevelTarget() * 0.6),
    active: false,
    done: false,
    state: 'idle',
    timer: 0,
    boy: null,
    bubble: null,
    rose: null,
    leaveTarget: null
  });
}

function startEncounter(enc) {
  const boy = createBoy();
  const angle = Math.random() * Math.PI * 2;
  const startDist = 12;
  boy.position.set(
    player.position.x + Math.cos(angle) * startDist,
    0,
    player.position.z + Math.sin(angle) * startDist
  );

  const bubble = createSpeechBubble('Hi!');
  bubble.position.set(0, 2.4, 0);
  bubble.visible = false;
  boy.add(bubble);

  const rose = createRose();
  rose.position.set(0.15, 0.4, 0.25);
  boy.userData.rightArm.add(rose);

  scene.add(boy);

  enc.active = true;
  enc.state = 'approach';
  enc.timer = 0;
  enc.boy = boy;
  enc.bubble = bubble;
  enc.rose = rose;
  enc.leaveTarget = new THREE.Vector3(
    player.position.x + (Math.random() * 2 - 1) * 16,
    0,
    player.position.z + (Math.random() * 2 - 1) * 16
  );
}

function moveToward(obj, target, speed, delta) {
  const dir = target.clone().sub(obj.position);
  dir.y = 0;
  const dist = dir.length();
  if (dist > 0.01) {
    dir.normalize();
    obj.position.addScaledVector(dir, speed * delta);
    obj.rotation.y = Math.atan2(dir.x, dir.z);
  }
  return dist;
}

function updateEncounters(delta, timeSeconds) {
  const active = encounters.find((enc) => enc.active);
  if (!active) {
    for (const enc of encounters) {
      if (!enc.done && heartsCollected >= enc.trigger) {
        startEncounter(enc);
        break;
      }
    }
  }

  encounters.forEach((enc) => {
    if (!enc.active) return;
    const boy = enc.boy;

    if (enc.state === 'approach') {
      const dist = moveToward(boy, player.position, 2.4, delta);
      if (dist < 2.0) {
        enc.state = 'greet';
        enc.timer = 1.2;
        enc.bubble.visible = true;
      }
    } else if (enc.state === 'greet') {
      enc.timer -= delta;
      if (enc.timer <= 0) {
        enc.bubble.visible = false;
        enc.state = 'give';
        enc.timer = 1.4;
      }
    } else if (enc.state === 'give') {
      enc.timer -= delta;
      if (enc.timer <= 0) {
        boy.userData.rightArm.remove(enc.rose);
        const drop = createRose();
        drop.position.set(player.position.x + 0.4, 0, player.position.z + 0.4);
        scene.add(drop);
        enc.state = 'dance';
        enc.timer = 2.0;
      }
    } else if (enc.state === 'dance') {
      enc.timer -= delta;
      const swing = Math.sin(timeSeconds * 6) * 0.6;
      boy.userData.leftArm.rotation.z = swing;
      boy.userData.rightArm.rotation.z = -swing;
      boy.userData.leftLeg.rotation.x = Math.sin(timeSeconds * 6) * 0.4;
      boy.userData.rightLeg.rotation.x = -Math.sin(timeSeconds * 6) * 0.4;
      if (enc.timer <= 0) {
        enc.state = 'leave';
      }
    } else if (enc.state === 'leave') {
      const dist = moveToward(boy, enc.leaveTarget, 2.6, delta);
      if (dist < 0.6) {
        scene.remove(boy);
        enc.active = false;
        enc.done = true;
        boyEncounterDone = true;
      }
    }
  });
}

const heartTexture = (() => {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#000000';
  ctx.clearRect(0, 0, 64, 64);
  ctx.translate(32, 32);
  ctx.scale(1.6, 1.6);
  ctx.fillStyle = '#ff3b7a';
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.bezierCurveTo(-16, -6, -20, -14, 0, -6);
  ctx.bezierCurveTo(20, -14, 16, -6, 0, 12);
  ctx.fill();

  const texture = new THREE.CanvasTexture(canvas);
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestFilter;
  return texture;
})();

const heartMaterial = new THREE.SpriteMaterial({ map: heartTexture, transparent: true });
let hearts = [];

function spawnHearts(count) {
  hearts.forEach((h) => scene.remove(h.sprite));
  hearts = [];

  for (let i = 0; i < count; i++) {
    const sprite = new THREE.Sprite(heartMaterial.clone());

    let px, pz;
    if (inIstanbul) {
      px = (Math.random() - 0.5) * (ISTANBUL.roadWidth - 4);
      pz = (Math.random() - 0.5) * (ISTANBUL.length - 10);
    } else {
      px = (Math.random() - 0.5) * (WORLD_SIZE - 60);
      pz = (Math.random() - 0.5) * (WORLD_SIZE - 60);
    }

    sprite.position.set(px, 2.6, pz);
    sprite.scale.set(2.4, 2.4, 1);
    scene.add(sprite);

    hearts.push({
      sprite,
      baseY: sprite.position.y,
      floatOffset: Math.random() * Math.PI * 2
    });
  }

  // Force last heart to sit inside the bakery in Level 1
  if (!inIstanbul && hearts.length > 0 && bakeryGroup) {
    const last = hearts[hearts.length - 1].sprite;
    last.position.set(BAKERY.x, 2.6, BAKERY.z);
    hearts[hearts.length - 1].baseY = last.position.y;
  }
}

function getLevelTarget() {
  return inIstanbul ? ISTANBUL_TARGET : FOREST_TARGET;
}

const playerMat = new THREE.MeshStandardMaterial({ color: 0xff4d8d });
const playerMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, PLAYER_HEIGHT, 0.9), playerMat);
playerMesh.castShadow = true;
playerMesh.visible = false;
scene.add(playerMesh);

const shadowDisc = new THREE.Mesh(
  new THREE.CircleGeometry(0.6, 16),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25 })
);
shadowDisc.rotation.x = -Math.PI / 2;
shadowDisc.position.y = GROUND_Y + 0.02;
scene.add(shadowDisc);

const player = {
  position: new THREE.Vector3(0, PLAYER_HEIGHT / 2, 0),
  velocity: new THREE.Vector3(),
  onGround: true
};

let yaw = 0;
let pitch = 0;

renderer.domElement.addEventListener('click', () => {
  if (!pointerLocked && !paused && overlay.style.display === 'none') {
    renderer.domElement.requestPointerLock?.();
  }
});

renderer.domElement.addEventListener('pointerdown', (event) => {
  if (!newYear.active || pointerLocked || !['walk', 'boat'].includes(newYear.phase)) return;
  mapDragLook = { id: event.pointerId, x: event.clientX, y: event.clientY };
  renderer.domElement.setPointerCapture(event.pointerId);
});
renderer.domElement.addEventListener('pointermove', (event) => {
  if (!mapDragLook || mapDragLook.id !== event.pointerId) return;
  yaw -= (event.clientX - mapDragLook.x) * 0.006;
  pitch = Math.max(-1.0, Math.min(1.0, pitch - (event.clientY - mapDragLook.y) * 0.006));
  mapDragLook.x = event.clientX;
  mapDragLook.y = event.clientY;
  updateCamera();
});
['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
  renderer.domElement.addEventListener(type, () => (mapDragLook = null));
});

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
  // Escape releases the mouse but should not cover the game with an empty overlay.
  // Click the scene again to recapture the pointer; WASD keeps working meanwhile.
  if (pointerLocked) overlay.style.display = 'none';
  if (!pointerLocked) mapDragLook = null;
});

document.addEventListener('mousemove', (event) => {
  if (!pointerLocked) return;
  const sensitivity = 0.0022;
  yaw -= event.movementX * sensitivity;
  pitch -= event.movementY * sensitivity;
  pitch = Math.max(-1.2, Math.min(1.2, pitch));
});

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const sec = Math.floor(seconds % 60);
  return `${minutes}:${sec.toString().padStart(2, '0')}`;
}

function updateHud(timeSeconds) {
  const label = inIstanbul ? 'Dream City' : 'Love City';
  const target = getLevelTarget();
  hudText.textContent = `${label} | Hearts ${heartsCollected}/${target} | Time ${formatTime(timeSeconds)}`;
}

function showMessage(title, body, buttonLabel, onClick) {
  if (pointerLocked) document.exitPointerLock();
  overlay.style.display = 'flex';
  overlayContent.innerHTML = `
    <h2>${title}</h2>
    <p>${body}</p>
    <button id="overlayBtn">${buttonLabel}</button>
  `;
  document.getElementById('overlayBtn').onclick = onClick;
}

function showLevel2Quiz(onCorrect) {
  if (pointerLocked) document.exitPointerLock();
  fadeFromBlack(400);
  overlay.style.display = 'flex';
  overlayContent.className = 'overlay-card';
  overlayContent.style.background = 'rgba(15, 23, 32, 0.92)';
  overlayContent.style.boxShadow = '0 18px 40px rgba(0,0,0,0.4)';
  overlayContent.style.padding = '24px 28px';

  overlayContent.innerHTML = `
    <h2>Level 2 Gate</h2>
    <p>Do you know when was the first time you said I love you to me?</p>
    <div style="text-align:left;margin:16px 0;">
      <label style="display:block;margin:8px 0;">
        <input type="radio" name="lvl2" value="a"> a. 10th March 2024
      </label>
      <label style="display:block;margin:8px 0;">
        <input type="radio" name="lvl2" value="b"> b. 22nd Jan 2024
      </label>
      <label style="display:block;margin:8px 0;">
        <input type="radio" name="lvl2" value="c"> c. 29th Feb 2024
      </label>
    </div>
    <div id="mcqMsg" style="min-height:18px;"></div>
    <button id="mcqBtn">Submit</button>
  `;

  const msg = document.getElementById('mcqMsg');
  document.getElementById('mcqBtn').onclick = () => {
    const sel = document.querySelector('input[name="lvl2"]:checked');
    if (!sel) {
      msg.textContent = 'Please select an answer.';
      return;
    }
    if (sel.value === 'a') {
      overlay.style.display = 'none';
      msg.textContent = '';
      onCorrect();
    } else {
      msg.textContent = 'Wrong answer. Try again.';
    }
  };
}

function showIntroLetter() {
  paused = true;
  introLetterActive = true;
  overlay.style.display = 'flex';
  overlay.style.background = 'rgba(0,0,0,0.35)';
  overlayContent.className = 'vintage';
  overlayContent.style.background = 'transparent';
  overlayContent.style.boxShadow = 'none';
  overlayContent.style.padding = '0';

  overlayContent.innerHTML = `
    <div style="
      position: relative;
      background: #f8e1c2;
      border: 6px solid #c19055;
      border-radius: 10px;
      padding: 28px 28px 38px;
      box-shadow: 0 18px 40px rgba(0,0,0,0.5);
      font-family: 'Courier New', 'Lucida Console', monospace;
      color: #3b2f2f;
    ">
      <div style="
        position: absolute;
        left: 18px;
        right: 18px;
        bottom: -16px;
        height: 14px;
        background: #e6c49a;
        border: 4px solid #c19055;
        border-top: none;
        border-radius: 0 0 10px 10px;
      "></div>

      <h2 style="margin-top:0;">Love Quest — Letter</h2>
      <p><strong>Controls:</strong> W A S D or Arrow keys to move, Space to jump. Click the game once to capture the mouse, then move your mouse or laptop touchpad to look around. Press Escape to release the mouse; click the game to capture it again. In the canal, click and drag to look around if pointer capture is unavailable.
      If you play on phone then just use the touch keys. 
      (I'd recommend to play on Laptop with headphones)</p>

      <p>This game consists of 2 levels. If you clear both of them and collect all the 
      hearts then you will recieve a big gift at the end.</p>

      <p><strong>Rules -</strong><br>
      Collect all the hearts Specially in level 1 - make sure u first collect the hearts in the field  
      and at then the last one in your favourite bakery.<br>
      Love me forever and ever and ever.</p>

      <p>You are advised to agree the follow:</p>

      <label style="display:block;margin:8px 0;">
        <input type="checkbox" class="intro-check"> i love the developer with all my heart.
      </label>
      <label style="display:block;margin:8px 0;">
        <input type="checkbox" class="intro-check"> I will play this game with all the love i have for him.
      </label>
      <label style="display:block;margin:8px 0;">
        <input type="checkbox" class="intro-check"> He is a bit stupid though (cause he is not with me)
      </label>

      <div id="introMsg" style="margin-top:12px;font-size:14px;min-height:18px;"></div>

      <button id="introAccept" style="
        margin-top:12px;width:100%;padding:12px;font-weight:bold;
        background:#ff3b7a;color:#fff;border:none;border-radius:8px;cursor:pointer;
      ">Next</button>

      <button id="introReject" style="
        margin-top:8px;width:100%;padding:10px;font-weight:bold;
        background:#333;color:#fff;border:none;border-radius:8px;cursor:pointer;
      ">Reject</button>
    </div>
  `;

  const checks = Array.from(document.querySelectorAll('.intro-check'));
  const msg = document.getElementById('introMsg');

  document.getElementById('introAccept').onclick = () => {
    const allChecked = checks.every((c) => c.checked);
    if (!allChecked) {
      msg.textContent = 'Please tick all the boxes to continue.';
      return;
    }
    overlay.style.display = 'none';
    overlay.style.background = '';
    introLetterActive = false;
    introAccepted = true;
    restoreOverlayCard();
    resetToForest();
    startStage();
    paused = false;
    renderer.domElement.requestPointerLock();
  };

  document.getElementById('introReject').onclick = () => {
    msg.textContent = 'You must accept to play.';
  };
}

function startStage() {
  heartsCollected = 0;
  levelStartTime = clock.getElapsedTime();
  spawnHearts(getLevelTarget());
  setupEncountersForLevel();
  paused = false;
  pauseStart = null;
  stageLocked = false;
  fadeFromBlack(1000);
}

function setWorldVisible(flag) {
  ground.visible = flag;
  grassA.visible = flag;
  grassB.visible = flag;
  grassC.visible = flag;
  stemMesh.visible = flag;
  flowerMesh.visible = flag;
  whiteFlowers.visible = flag;
  if (bakeryGroup) bakeryGroup.visible = flag && !inIstanbul;
  trees.forEach((t) => (t.visible = flag));
  clouds.forEach((c) => (c.mesh.visible = flag));
  cats.forEach((c) => (c.mesh.visible = flag));
  birds.forEach((b) => (b.mesh.visible = flag));
  butterflies.forEach((b) => (b.group.visible = flag));
  petalPile.visible = flag;
}

function clearFallingPetals() {
  for (let i = petals.length - 1; i >= 0; i--) {
    scene.remove(petals[i].mesh);
    petals.splice(i, 1);
  }
}

function resetToForest() {
  newYearMusic.pause();
  newYearMusic.currentTime = 0;
  newYear.active = false;
  newYear.phase = 'walk';
  newYear.elapsed = 0;
  newYear.effectsElapsed = 0;
  newYear.boatElapsed = 0;
  newYear.messageElapsed = 0;
  newYear.promptShown = false;
  newYear.messageShown = false;
  newYear.replayShown = false;
  newYear.sitPromptShown = false;
  if (newYear.group) newYear.group.visible = false;
  newYear.cats.forEach((cat) => {
    cat.mesh.visible = false;
  });
  newYear.fireworkParticles = [];
  if (newYear.fireworkPoints) {
    newYear.fireworkPoints.geometry.setDrawRange(0, 0);
  }
  if (newYearMessagePoints) {
    camera.remove(newYearMessagePoints);
    newYearMessagePoints.geometry.dispose();
    newYearMessagePoints.material.dispose();
    newYearMessagePoints = null;
  }
  if (newYearGuide) newYearGuide.style.display = 'none';
  finalNextYearPromptShown = false;

  inIstanbul = false;
  if (istanbulGroup) istanbulGroup.visible = false;
  if (starField) starField.visible = false;
  setWorldVisible(true);

  scene.background = new THREE.Color(0x8ec9ff);
  scene.fog = new THREE.Fog(0x8ec9ff, 90, 300);

  sunLight.intensity = 1.4;
  sunLight.position.set(140, 180, 60);
  sunLight.target.position.set(0, 0, 0);
  sunLight.target.updateMatrixWorld();
  sunMesh.visible = true;
  sunMesh.position.set(140, 180, 60);
  ambient.intensity = 0.5;
  lanternShowActive = false;
  lanternShowDone = false;
  lanternShowTimer = 0;
  for (let i = lanterns.length - 1; i >= 0; i--) {
    scene.remove(lanterns[i].mesh);
    lanterns.splice(i, 1);
  }
  finalPending = false;
  finalTimer = 0;
  finalLetterShown = false;
  if (finalTypeTimer) {
    clearInterval(finalTypeTimer);
    finalTypeTimer = null;
  }
  if (finalLetterAutoHideTimer) {
    clearTimeout(finalLetterAutoHideTimer);
    finalLetterAutoHideTimer = null;
  }
  clearFallingPetals();
  player.position.set(0, PLAYER_HEIGHT / 2, 0);
  setAudioControlsVisible(true);
  startLevel1Audio();
}

function addBalcony(group, x, y, z, side) {
  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.15, 1.2),
    new THREE.MeshStandardMaterial({ color: 0x333333 })
  );
  base.position.set(x, y, z);
  group.add(base);

  const rail = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.4, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x222222 })
  );
  rail.position.set(x, y + 0.25, z + side * 0.55);
  group.add(rail);

  const pot = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: 0x6a3b2a })
  );
  pot.position.set(x - 0.6, y + 0.2, z);
  group.add(pot);

  const plant = new THREE.Mesh(
    new THREE.SphereGeometry(0.2, 8, 8),
    new THREE.MeshStandardMaterial({ color: 0x3e8f3e })
  );
  plant.position.set(x - 0.6, y + 0.35, z);
  group.add(plant);
}

function addCafeCluster(group, x, z) {
  const tableMat = new THREE.MeshStandardMaterial({ color: 0x3b2b1f });
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x2f2f2f });

  const tableGeo = new THREE.CylinderGeometry(0.7, 0.7, 0.1, 12);
  const chairGeo = new THREE.BoxGeometry(0.35, 0.45, 0.35);

  const offsets = [
    [-0.9, -1.0], [0.9, -1.0],
    [-0.9, 0.0], [0.9, 0.0],
    [-0.9, 1.0], [0.9, 1.0]
  ];

  offsets.forEach((o) => {
    const table = new THREE.Mesh(tableGeo, tableMat);
    table.position.set(x + o[0], 0.42, z + o[1]);
    group.add(table);

    for (const dx of [-0.8, 0.8]) {
      const chair = new THREE.Mesh(chairGeo, chairMat);
      chair.position.set(x + o[0] + dx, 0.22, z + o[1]);
      group.add(chair);
    }

    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffcc88, emissive: 0xffcc88, emissiveIntensity: 1 })
    );
    lamp.position.set(x + o[0], 0.6, z + o[1]);
    group.add(lamp);
  });
}

function createIstanbulStreet() {
  if (istanbulGroup) return;
  istanbulGroup = new THREE.Group();

  const roadTex = createCobbleTexture();
  const roadMat = new THREE.MeshStandardMaterial({ map: roadTex, roughness: 1 });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(ISTANBUL.roadWidth, ISTANBUL.length), roadMat);
  road.rotation.x = -Math.PI / 2;
  road.position.set(ISTANBUL.origin.x, 0.01, ISTANBUL.origin.z);
  istanbulGroup.add(road);

  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x555555 });
  const sidewalkGeo = new THREE.PlaneGeometry(ISTANBUL.sidewalk, ISTANBUL.length);
  const leftSide = new THREE.Mesh(sidewalkGeo, sidewalkMat);
  const rightSide = new THREE.Mesh(sidewalkGeo, sidewalkMat);
  leftSide.rotation.x = -Math.PI / 2;
  rightSide.rotation.x = -Math.PI / 2;
  leftSide.position.set(-ISTANBUL.roadWidth / 2 - ISTANBUL.sidewalk / 2, 0.02, 0);
  rightSide.position.set(ISTANBUL.roadWidth / 2 + ISTANBUL.sidewalk / 2, 0.02, 0);
  istanbulGroup.add(leftSide, rightSide);

  const brickTex = createBrickTexture();
  const plasterTex = createPlasterTexture();

  const colors = [0xc94b4b, 0xd6b65d, 0x8fbf7d, 0xb27fca, 0x7ea7d8];
  for (let z = -60; z < 60; z += 14) {
    for (const side of [-1, 1]) {
      const w = 8 + Math.random() * 4;
      const h = 10 + Math.random() * 12;
      const d = ISTANBUL.buildingDepth;

      const useBrick = Math.random() < 0.4;
      const buildingMat = new THREE.MeshStandardMaterial({
        color: colors[Math.floor(Math.random() * colors.length)],
        map: useBrick ? brickTex : plasterTex,
        roughness: 1
      });

      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingMat);
      building.position.set(
        side * (ISTANBUL.roadWidth / 2 + ISTANBUL.sidewalk + w / 2),
        h / 2,
        z + (Math.random() - 0.5) * 4
      );
      istanbulGroup.add(building);

      for (let fy = 2; fy < h - 2; fy += 3) {
        for (let wx = -w / 2 + 1; wx < w / 2 - 1; wx += 2.5) {
          const win = new THREE.Mesh(
            new THREE.BoxGeometry(0.6, 1, 0.1),
            new THREE.MeshStandardMaterial({
              color: 0x222222,
              emissive: 0xffcc88,
              emissiveIntensity: 0.8
            })
          );
          win.position.set(
            building.position.x + wx,
            fy + 1,
            building.position.z + side * (d / 2 + 0.05)
          );
          istanbulGroup.add(win);
        }

        if (Math.random() < 0.4) {
          addBalcony(
            istanbulGroup,
            building.position.x,
            fy + 0.7,
            building.position.z + side * (d / 2 + 0.7),
            side
          );
        }
      }

      if (Math.random() < 0.5) {
        const neon = createNeonSign('CAFFE CAFFE', '#ff66cc');
        neon.position.set(
          building.position.x,
          2.2,
          building.position.z + side * (d / 2 + 0.6)
        );
        istanbulGroup.add(neon);
      }

      if (Math.random() < 0.5) {
        addCafeCluster(
          istanbulGroup,
          side * (ISTANBUL.roadWidth / 2 + 2.6),
          building.position.z + (Math.random() - 0.5) * 4
        );
      }
    }
  }

  for (let z = -55; z <= 55; z += 12) {
    for (let i = 0; i < 6; i++) {
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 6, 6),
        new THREE.MeshStandardMaterial({
          color: 0xffd27a,
          emissive: 0xffd27a,
          emissiveIntensity: 1.1
        })
      );
      bulb.position.set(-ISTANBUL.roadWidth / 2 + i * (ISTANBUL.roadWidth / 5), 7.2, z);
      istanbulGroup.add(bulb);
    }
  }

  // Extra city blocks around the main street
  const sideStreetMat = new THREE.MeshStandardMaterial({ color: 0x2d2d2d, roughness: 1 });
  const sideStreet = new THREE.Mesh(new THREE.PlaneGeometry(22, 120), sideStreetMat);
  sideStreet.rotation.x = -Math.PI / 2;
  sideStreet.position.set(ISTANBUL.roadWidth / 2 + 16, 0.01, 0);
  istanbulGroup.add(sideStreet);

  const sideStreet2 = sideStreet.clone();
  sideStreet2.position.x = -ISTANBUL.roadWidth / 2 - 16;
  istanbulGroup.add(sideStreet2);

  const cityColors = [0xc2c6cc, 0xb5b2a8, 0x9aa5b1, 0x8c7f9f];
  for (let i = 0; i < 20; i++) {
    const w = 8 + Math.random() * 10;
    const h = 18 + Math.random() * 18;
    const d = 10 + Math.random() * 8;
    const mat = new THREE.MeshStandardMaterial({ color: cityColors[Math.floor(Math.random() * cityColors.length)], roughness: 0.8 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    const side = Math.random() < 0.5 ? -1 : 1;
    b.position.set(side * (ISTANBUL.roadWidth / 2 + 16 + Math.random() * 20), h / 2, (Math.random() - 0.5) * 120);
    istanbulGroup.add(b);
  }

  // Street lamps along edges (reduced count for better performance).
  cityBlossomTrees.length = 0;
  for (let z = -60; z <= 60; z += 16) {
    for (const side of [-1, 1]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 8, 10), new THREE.MeshStandardMaterial({ color: 0x222222 }));
      pole.position.set(side * (ISTANBUL.roadWidth / 2 + 2), 4, z);
      istanbulGroup.add(pole);
      const lamp = new THREE.PointLight(0xffe27a, 1.05, 22, 2);
      lamp.position.set(pole.position.x, 7.5, z);
      istanbulGroup.add(lamp);
    }
  }

  const towerGroup = new THREE.Group();
  const towerStoneTex = createStoneTexture();
  const towerMat = new THREE.MeshStandardMaterial({ map: towerStoneTex, roughness: 0.9 });

  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(6, 7, 24, 16), towerMat);
  towerBase.position.y = 12;
  towerGroup.add(towerBase);

  const balcony = new THREE.Mesh(
    new THREE.CylinderGeometry(7.2, 7.2, 1.2, 16),
    new THREE.MeshStandardMaterial({ color: 0x6f6258 })
  );
  balcony.position.y = 24.5;
  towerGroup.add(balcony);

  const cone = new THREE.Mesh(
    new THREE.ConeGeometry(6.5, 10, 16),
    new THREE.MeshStandardMaterial({ color: 0x3d3d3d, roughness: 0.7 })
  );
  cone.position.y = 30;
  towerGroup.add(cone);

  const spire = new THREE.Mesh(
    new THREE.CylinderGeometry(0.3, 0.5, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd27a })
  );
  spire.position.y = 36;
  towerGroup.add(spire);

  const archedTex = createArchedWindowTexture();
  const archedMat = new THREE.MeshStandardMaterial({
    map: archedTex,
    transparent: true,
    emissive: 0xffc27a,
    emissiveIntensity: 1.2
  });

  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3), archedMat);
    win.position.set(Math.cos(angle) * 6.6, 22, Math.sin(angle) * 6.6);
    win.lookAt(0, 22, 0);
    towerGroup.add(win);
  }

  for (let i = 0; i < 12; i++) {
    const win = new THREE.Mesh(
      new THREE.BoxGeometry(0.6, 1.2, 0.2),
      new THREE.MeshStandardMaterial({
        color: 0x222222,
        emissive: 0xffcc88,
        emissiveIntensity: 1
      })
    );
    const angle = (i / 12) * Math.PI * 2;
    win.position.set(Math.cos(angle) * 6.5, 14 + (i % 3) * 4, Math.sin(angle) * 6.5);
    win.lookAt(0, win.position.y, 0);
    towerGroup.add(win);
  }

  const towerLight = new THREE.PointLight(0xffd2a4, 1.6, 80, 2);
  towerLight.position.set(0, 18, -70);
  towerGroup.add(towerLight);

  towerGroup.position.set(0, 0, -70);
  istanbulGroup.add(towerGroup);

  scene.add(istanbulGroup);
}

function enterIstanbulStreet() {
  stopLevel1Audio();
  setAudioControlsVisible(false);
  clearFallingPetals();
  createStarField();
  createIstanbulStreet();

  inIstanbul = true;
  setWorldVisible(false);

  if (istanbulGroup) istanbulGroup.visible = true;
  if (starField) starField.visible = true;

  scene.background = new THREE.Color(0x060912);
  scene.fog = new THREE.Fog(0x060912, 20, 180);

  sunLight.intensity = 0.25;
  sunMesh.visible = false;
  ambient.intensity = 0.2;

  player.position.set(0, PLAYER_HEIGHT / 2, 50);
  camera.position.copy(player.position).add(new THREE.Vector3(0, 0.6, 0));
  fadeFromBlack(1000);
}

function randomLanternSpawn() {
  const pick = Math.random();
  let pos;
  if (pick < 0.5) {
    const side = Math.random() < 0.5 ? -1 : 1;
    pos = new THREE.Vector3(
      side * (ISTANBUL.roadWidth / 2 + ISTANBUL.sidewalk + ISTANBUL.buildingDepth + 2 + Math.random() * 6),
      1 + Math.random() * 0.6,
      (Math.random() - 0.5) * (ISTANBUL.length - 10)
    );
  } else if (pick < 0.8) {
    pos = new THREE.Vector3(
      (Math.random() - 0.5) * 16,
      1 + Math.random() * 0.8,
      -70 + (Math.random() - 0.5) * 14
    );
  } else {
    pos = new THREE.Vector3(
      (Math.random() - 0.5) * (ISTANBUL.roadWidth - 2),
      1 + Math.random() * 0.4,
      (Math.random() - 0.5) * (ISTANBUL.length - 10)
    );
  }

  if (pos.z < -50 && Math.abs(pos.x) < 5) {
    pos.x = (pos.x < 0 ? -1 : 1) * (6 + Math.random() * 6);
  }

  return pos;
}

function createLantern() {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.9, 10), lanternPaperMat);
  group.add(body);

  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lanternPaperMat);
  flame.position.y = -0.2;
  group.add(flame);

  const glow = new THREE.Sprite(lanternGlowMat.clone());
  glow.scale.set(2.0, 2.0, 1);
  glow.position.y = 0.1;
  group.add(glow);

  const pos = randomLanternSpawn();
  group.position.copy(pos);

  scene.add(group);

  lanterns.push({
    mesh: group,
    vel: new THREE.Vector3((Math.random() - 0.5) * 0.22, 1.0 + Math.random() * 0.8, (Math.random() - 0.5) * 0.22),
    sway: Math.random() * Math.PI * 2,
    life: 14 + Math.random() * 10
  });
}

function createCar(color = 0x4444ff) {
  const car = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 1.2), new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0.2 }));
  body.position.y = 0.45;
  car.add(body);
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.6, 1.0), new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4 }));
  top.position.set(0.1, 0.95, 0);
  car.add(top);
  const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.3, 12);
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 1 });
  const wheels = [
    [-1.0, 0.15, -0.55],
    [1.0, 0.15, -0.55],
    [-1.0, 0.15, 0.55],
    [1.0, 0.15, 0.55]
  ];
  wheels.forEach((p) => {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.rotation.z = Math.PI / 2;
    w.position.set(p[0], p[1], p[2]);
    car.add(w);
  });
  return car;
}

function startLanternShow() {
  lanternShowActive = true;
  lanternShowDone = false;
  lanternShowTimer = LANTERN_DURATION;

  lanternSound.currentTime = 0;
  lanternSound.play().catch(() => {});
}

function updateLanternShow(delta, timeSeconds) {
  if (!lanternShowActive) return;

  lanternShowTimer -= delta;

  const spawnCount = Math.floor(35 * delta) + (Math.random() < 0.6 ? 1 : 0);
  for (let i = 0; i < spawnCount; i++) createLantern();

  for (let i = lanterns.length - 1; i >= 0; i--) {
    const l = lanterns[i];
    l.sway += delta * 2;
    const swirl = Math.sin(timeSeconds * 1.2 + l.sway) * 0.04;
    l.mesh.position.x += swirl;
    l.mesh.position.z += Math.cos(l.sway) * 0.02;

    l.mesh.position.addScaledVector(l.vel, delta);
    l.life -= delta;

    if (l.life <= 0 || l.mesh.position.y > 90) {
      scene.remove(l.mesh);
      lanterns.splice(i, 1);
    }
  }

  if (lanternShowTimer <= 0) {
    lanternShowActive = false;
    lanternShowDone = true;
    lanternSound.pause();
    lanternSound.currentTime = 0;
  }
}

function clampToWorld() {
  const limit = WORLD_SIZE / 2 - 6;
  player.position.x = Math.max(-limit, Math.min(limit, player.position.x));
  player.position.z = Math.max(-limit, Math.min(limit, player.position.z));
}

function resolveTreeCollisions() {
  for (const t of treeColliders) {
    const dx = player.position.x - t.x;
    const dz = player.position.z - t.z;
    const dist = Math.hypot(dx, dz);
    const minDist = PLAYER_RADIUS + t.r;
    if (dist > 0 && dist < minDist) {
      const push = (minDist - dist) / dist;
      player.position.x += dx * push;
      player.position.z += dz * push;
    }
  }
}

function resolveBakeryCollision() {
  if (inIstanbul || !bakeryGroup) return;
  const halfW = BAKERY.width / 2 - 0.5;
  const halfD = BAKERY.depth / 2 - 0.5;
  const doorWidth = 2.4;
  const frontZ = BAKERY.z + halfD;
  const px = player.position.x - BAKERY.x;
  const pz = player.position.z - BAKERY.z;

  // Outside bounds, nothing to do
  if (Math.abs(px) > halfW + 1.0 || Math.abs(pz) > halfD + 1.0) return;

  // Allow doorway gap on the front wall
  const atFrontWall = pz > halfD - PLAYER_RADIUS;
  const withinDoor = Math.abs(px) < doorWidth / 2;

  if (atFrontWall && withinDoor) return;

  // Clamp inside rectangular prism
  const clampedX = Math.max(-halfW, Math.min(halfW, px));
  const clampedZ = Math.max(-halfD, Math.min(halfD, pz));
  const dx = clampedX - px;
  const dz = clampedZ - pz;
  if (Math.abs(dx) > Math.abs(dz)) {
    player.position.x += dx;
  } else {
    player.position.z += dz;
  }

  // keep just outside front wall if collided there
  player.position.z = Math.min(player.position.z, frontZ - PLAYER_RADIUS * 0.8);
}

function updatePlayer(delta) {
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.sin(yaw + Math.PI / 2), 0, Math.cos(yaw + Math.PI / 2));
  const move = new THREE.Vector3();

  if (keys['KeyW'] || keys['ArrowUp']) move.add(forward);
  if (keys['KeyS'] || keys['ArrowDown']) move.sub(forward);
  if (keys['KeyA'] || keys['ArrowLeft']) move.sub(right);
  if (keys['KeyD'] || keys['ArrowRight']) move.add(right);

  if (move.lengthSq() > 0) move.normalize();

  player.velocity.x = move.x * MOVE_SPEED;
  player.velocity.z = move.z * MOVE_SPEED;

  if ((keys['Space'] || keys['KeyX']) && player.onGround) {
    player.velocity.y = JUMP_SPEED;
    player.onGround = false;
  }

  player.velocity.y += GRAVITY * delta;

  player.position.x += player.velocity.x * delta;
  player.position.z += player.velocity.z * delta;
  player.position.y += player.velocity.y * delta;

  if (player.position.y <= PLAYER_HEIGHT / 2) {
    player.position.y = PLAYER_HEIGHT / 2;
    player.velocity.y = 0;
    player.onGround = true;
  }

  if (!inIstanbul) {
    clampToWorld();
    resolveTreeCollisions();
    resolveBakeryCollision();
  }

  playerMesh.position.copy(player.position);
  shadowDisc.position.x = player.position.x;
  shadowDisc.position.z = player.position.z;
}

function updateCamera() {
  if (thirdPerson) {
    const offset = new THREE.Vector3(0, 3.2, 7.5);
    offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    camera.position.copy(player.position).add(offset);
    camera.lookAt(player.position.x, player.position.y + 1.0, player.position.z);
  } else {
    camera.position.copy(player.position).add(new THREE.Vector3(0, 0.6, 0));
    camera.rotation.order = 'YXZ';
    camera.rotation.y = yaw;
    camera.rotation.x = pitch;
  }
}

function updateClouds(delta) {
  clouds.forEach((c) => {
    c.mesh.position.x += c.speed * delta;
    if (c.mesh.position.x > WORLD_SIZE / 2 + 30) {
      c.mesh.position.x = -WORLD_SIZE / 2 - 30;
    }
  });
}

function updateWind(delta) {
  windTimer -= delta;
  if (windTimer <= 0) {
    windTarget = (Math.random() * 2 - 1) * 0.9;
    windAngleTarget = Math.random() * Math.PI * 2;
    windTimer = 2 + Math.random() * 3.5;
  }
  windStrength += (windTarget - windStrength) * 0.8 * delta;
  windAngle += (windAngleTarget - windAngle) * 0.6 * delta;
}

function updateCats(delta, timeSeconds) {
  const limit = WORLD_SIZE / 2 - 10;
  cats.forEach((cat) => {
    if (cat.mode === 'wander') {
      cat.timer -= delta;
      const dist = cat.mesh.position.distanceTo(cat.target);
      if (cat.timer <= 0 || dist < 0.6) {
        cat.target.set(
          (Math.random() - 0.5) * (WORLD_SIZE - 60),
          0,
          (Math.random() - 0.5) * (WORLD_SIZE - 60)
        );
        cat.timer = Math.random() * 4 + 2;
      }
    } else {
      cat.target.copy(player.position).add(cat.followOffset);
      cat.target.y = 0;
    }

    const dir = cat.target.clone().sub(cat.mesh.position);
    dir.y = 0;
    const dist = dir.length();
    if (dist > 0.05) {
      dir.normalize();
      cat.mesh.position.addScaledVector(dir, cat.speed * delta);
      cat.mesh.rotation.y = Math.atan2(dir.x, dir.z);
    }

    for (const t of treeColliders) {
      const dx = cat.mesh.position.x - t.x;
      const dz = cat.mesh.position.z - t.z;
      const d = Math.hypot(dx, dz);
      if (d > 0 && d < t.r + 0.7) {
        const push = (t.r + 0.7 - d) / d;
        cat.mesh.position.x += dx * push;
        cat.mesh.position.z += dz * push;
      }
    }

    cat.mesh.position.x = Math.max(-limit, Math.min(limit, cat.mesh.position.x));
    cat.mesh.position.z = Math.max(-limit, Math.min(limit, cat.mesh.position.z));
    cat.mesh.position.y = 0;

    cat.tail.rotation.y = Math.sin(timeSeconds * 6 + cat.mesh.position.x * 0.2) * 0.6;
    if (cat.mood === 'jumpy') {
      cat.mesh.position.y = Math.abs(Math.sin(timeSeconds * 4 + cat.bob)) * 0.05;
    }
  });
}

function updateBirds(delta, timeSeconds) {
  const wrap = WORLD_SIZE / 2 + 40;
  birds.forEach((bird) => {
    bird.phase += delta * 6;
    const flap = Math.sin(bird.phase) * 0.9;
    bird.leftWing.rotation.z = flap;
    bird.rightWing.rotation.z = -flap;

    bird.mesh.position.x += bird.speed * delta;
    bird.mesh.position.z += Math.sin(timeSeconds + bird.phase) * 0.3 * delta;
    bird.mesh.rotation.y = Math.PI / 2;

    if (bird.mesh.position.x > wrap) {
      bird.mesh.position.x = -wrap;
      bird.mesh.position.z = (Math.random() - 0.5) * WORLD_SIZE;
      bird.mesh.position.y = 18 + Math.random() * 10;
      bird.speed = 6 + Math.random() * 4;
    }
  });
}

function updateButterflies(delta, timeSeconds) {
  butterflies.forEach((b) => {
    b.phase += delta * 8;
    const flap = Math.sin(b.phase) * 0.9;
    b.leftWing.rotation.y = flap;
    b.rightWing.rotation.y = -flap;

    b.group.position.y = b.height + Math.sin(timeSeconds * 2 + b.phase) * 0.3;
    b.group.position.x += Math.cos(b.dir) * b.speed * delta;
    b.group.position.z += Math.sin(b.dir) * b.speed * delta;

    if (Math.abs(b.group.position.x) > WORLD_SIZE / 2) b.group.position.x *= -1;
    if (Math.abs(b.group.position.z) > WORLD_SIZE / 2) b.group.position.z *= -1;
  });
}

function updatePetals(delta, timeSeconds) {
  if (inIstanbul) return;

  if (trees.length > 0 && petals.length < 260 && Math.random() < 0.5) {
    const tree = trees[Math.floor(Math.random() * trees.length)];
    spawnPetalFromTree(tree);
  }

  const gustX = Math.cos(windAngle) * windStrength;
  const gustZ = Math.sin(windAngle) * windStrength;
  const swirlBase = Math.sin(timeSeconds * 0.7) * 0.2;
  for (let i = petals.length - 1; i >= 0; i--) {
    const p = petals[i];
    const swirl = Math.sin(timeSeconds * 1.4 + p.mesh.position.y) * 0.25 + swirlBase;
    p.vel.x += (gustX + -gustZ * swirl) * delta;
    p.vel.z += (gustZ + gustX * swirl) * delta;
    p.vel.y += Math.sin(timeSeconds + p.mesh.position.x) * 0.01;
    p.mesh.position.addScaledVector(p.vel, delta);
    p.mesh.rotation.x += p.spin.x * delta;
    p.mesh.rotation.y += p.spin.y * delta;
    p.mesh.rotation.z += p.spin.z * delta;
    p.life -= delta;

    if (p.mesh.position.y <= 0.05) {
      placePetalPile(p.mesh.position);
      scene.remove(p.mesh);
      petals.splice(i, 1);
      continue;
    }

    if (p.life <= 0) {
      scene.remove(p.mesh);
      petals.splice(i, 1);
    }
  }
}

function updateHearts(timeSeconds) {
  for (let i = hearts.length - 1; i >= 0; i -= 1) {
    const h = hearts[i];
    h.sprite.position.y = h.baseY + Math.sin(timeSeconds * 2 + h.floatOffset) * 0.35;
    h.sprite.material.rotation = timeSeconds;

    const distance = h.sprite.position.distanceTo(player.position);
    if (distance < 1.5) {
      scene.remove(h.sprite);
      hearts.splice(i, 1);
      heartsCollected += 1;
    }
  }
}

const clock = new THREE.Clock();

function showFinalLetter() {
  finalLetterShown = true;
  finalPending = false;
  finalNextYearPromptShown = false;
  if (finalTypeTimer) clearInterval(finalTypeTimer);
  if (finalLetterAutoHideTimer) clearTimeout(finalLetterAutoHideTimer);
  if (pointerLocked) document.exitPointerLock();
  overlay.style.display = 'flex';
  overlayContent.className = 'overlay-card';
  overlayContent.style.background = 'rgba(18, 24, 32, 0.85)';
  overlayContent.style.boxShadow = '0 18px 40px rgba(0,0,0,0.5)';
  overlayContent.style.padding = '24px 28px';

  const text = `2 years with you my love and I think the reason every moment of our journey has been so beautiful is because you were a part of every scenery.
I wish to live the whole eternity with you and you and you till the galaxies collide the world collapse and everything comes to dust. Happy valentines day my love.
I hope you love my small gift that i have working on for months.

I love you Tanu. I always will

- yours geet`;

  overlayContent.innerHTML = `
    <div style="background: rgba(255,255,255,0.15); border: 2px solid rgba(255,255,255,0.25); padding: 18px; border-radius: 12px; box-shadow: inset 0 0 12px rgba(255,255,255,0.35);">
      <pre id="finalType" style="white-space:pre-wrap;font-family:'Courier New', monospace;font-size:15px;color:#e8f0ff;margin:0;min-height:220px;"></pre>
    </div>
  `;

  const targetEl = document.getElementById('finalType');
  let idx = 0;
  const speed = 12;
  finalTypeTimer = setInterval(() => {
    targetEl.textContent = text.slice(0, idx);
    idx += 1;
    if (idx > text.length && finalTypeTimer) {
      clearInterval(finalTypeTimer);
      finalTypeTimer = null;
      showNextYearPrompt();
    }
  }, speed);

  fadeFromBlack(900);
}

function showNextYearPrompt() {
  if (finalNextYearPromptShown) return;
  finalNextYearPromptShown = true;

  const prompt = document.createElement('div');
  prompt.style.cssText = [
    'margin:18px auto 0',
    'padding:14px 16px',
    'max-width:380px',
    'border:1px solid rgba(255,220,150,.65)',
    'border-radius:12px',
    'background:rgba(34,24,33,.88)',
    'color:#fff3dc',
    'font:18px VT323,monospace',
    'text-align:center'
  ].join(';');
  prompt.innerHTML = `
    <div style="font-size:28px;line-height:1.1">✨</div>
    <strong>Wait... the game is not over yet!</strong>
    <div style="margin-top:5px">Want to go into the next year?</div>
    <button id="goNextYearBtn" style="margin-top:10px">Yes, let's go!</button>
  `;
  overlayContent.appendChild(prompt);
  prompt.querySelector('#goNextYearBtn').onclick = startNewYearMap;
}

function makeNewYearHouse(x, z, color, isCafe = false) {
  const house = new THREE.Group();
  const wall = new THREE.MeshStandardMaterial({ color, roughness: 0.9 });
  const roof = new THREE.MeshStandardMaterial({ color: 0x392c2b, roughness: 0.95 });
  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd995,
    emissive: isCafe ? 0xff9d42 : 0x000000,
    emissiveIntensity: isCafe ? 0.65 : 0
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(8, 10, 9), wall);
  body.position.y = 5;
  body.castShadow = true;
  body.receiveShadow = true;
  house.add(body);

  // Two sloped roof pieces give each block a recognizable Dutch gable.
  const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.45, 9.5), roof);
  roofLeft.position.set(-2.0, 10.8, 0);
  roofLeft.rotation.z = -0.58;
  const roofRight = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.45, 9.5), roof);
  roofRight.position.set(2.0, 10.8, 0);
  roofRight.rotation.z = 0.58;
  house.add(roofLeft, roofRight);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xeee4d0, roughness: 0.72 });
  for (const face of [-1, 1]) {
    for (const floorY of [3.1, 6.7]) {
      for (const x of [-2.65, 0, 2.65]) {
        const z = face * 4.58;
        const window = new THREE.Mesh(new THREE.BoxGeometry(1.28, 1.85, 0.12), windowMat);
        window.position.set(x, floorY, z);
        house.add(window);
        for (const dx of [-0.72, 0.72]) {
          const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.0, 0.16), frameMat);
          jamb.position.set(x + dx, floorY, z + face * 0.09);
          house.add(jamb);
        }
        for (const dy of [-1.0, 1.0]) {
          const lintel = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.1, 0.16), frameMat);
          lintel.position.set(x, floorY + dy, z + face * 0.09);
          house.add(lintel);
        }
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.14), frameMat);
        mullion.position.set(x, floorY, z + face * 0.1);
        house.add(mullion);
      }
    }
  }

  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.35, 2.7, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x33241e, roughness: 0.78 })
  );
  door.position.set(0, 1.35, 4.61);
  house.add(door);

  if (isCafe) {
    const awning = new THREE.Mesh(
      new THREE.BoxGeometry(5.2, 0.28, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xb34343 })
    );
    awning.position.set(0, 3.9, 5.0);
    house.add(awning);
    const sign = createNeonSignFont('CANAL CAFE', '#ffe4a6', 'bold 25px Calibri');
    sign.position.set(0, 4.7, 5.08);
    house.add(sign);
  }

  house.position.set(x, 0, z);
  newYear.group.add(house);
}

function makeNewYearBoat(z, color = 0x8c4c32) {
  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(4.4, 0.75, 8),
    new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
  );
  hull.position.y = 0.7;
  hull.castShadow = true;
  boat.add(hull);

  const cabin = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 1.3, 2.6),
    new THREE.MeshStandardMaterial({ color: 0xd0a66f, roughness: 0.75 })
  );
  cabin.position.set(0, 1.65, 0.3);
  boat.add(cabin);

  const windowMat = new THREE.MeshStandardMaterial({
    color: 0xffd987,
    emissive: 0xffa53a,
    emissiveIntensity: 0.9
  });
  [-0.75, 0.75].forEach((x) => {
    const window = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.5, 0.08), windowMat);
    window.position.set(x, 1.7, 1.64);
    boat.add(window);
  });

  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xe9e3d4, metalness: 0.5 })
  );
  flagPole.position.set(0, 3.0, -3.2);
  boat.add(flagPole);
  [0xc8102e, 0xffffff, 0x003da5].forEach((color, index) => {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.28, 0.04),
      new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide })
    );
    stripe.position.set(0.86, 4.25 - index * 0.28, -3.2);
    boat.add(stripe);
  });

  boat.position.set(18.5, 0, z);
  newYear.group.add(boat);
  newYear.boats.push(boat);
  return boat;
}

function addNewYearHouseRows() {
  if (newYear.houseRowsStarted) return;
  newYear.houseRowsStarted = true;

  const loader = new GLTFLoader();
  const models = [
    'assets/new-year/british-terraced-house.glb',
    'assets/new-year/parisian-apartment-building.glb'
  ];
  Promise.all(models.map((url) => new Promise((resolve, reject) => {
    loader.load(url, (gltf) => resolve(gltf.scene), undefined, reject);
  }))).then((templates) => {
    const housePositions = [];
    for (let i = 0; i < 13; i++) {
      const z = -72 + i * 12;
      housePositions.push({ x: 37, z, side: 1, model: i % 2, height: 8.7 + (i % 3) * 0.65 });
      housePositions.push({ x: -22, z: z + 4, side: -1, model: (i + 1) % 2, height: 8.5 + ((i + 1) % 3) * 0.7 });
    }

    housePositions.forEach(({ x, z, side, model, height }, index) => {
      const facade = new THREE.Group();
      const building = templates[model].clone(true);
      const bounds = new THREE.Box3().setFromObject(building);
      const size = bounds.getSize(new THREE.Vector3());
      const center = bounds.getCenter(new THREE.Vector3());
      const scale = height / Math.max(size.y, 0.001);
      building.scale.setScalar(scale);
      building.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
      building.traverse((object) => {
        if (!object.isMesh) return;
        object.castShadow = true;
        object.receiveShadow = true;
      });
      facade.add(building);
      // Both facades face the central street/canal promenade.
      facade.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      facade.position.set(x, 0, z);

      if (index === 5 || index === 18) {
        const sign = new THREE.Mesh(
          new THREE.BoxGeometry(2.4, 0.55, 0.12),
          new THREE.MeshStandardMaterial({ color: 0x344c45, emissive: 0x15382c, emissiveIntensity: 0.65, roughness: 0.8 })
        );
        sign.position.set(0, Math.min(height * 0.42, 4.2), 4.7);
        facade.add(sign);
        const label = createNeonSignFont('CANAL CAFE', '#ffe4a6', 'bold 22px Calibri');
        label.position.set(0, sign.position.y - 0.13, 4.61);
        facade.add(label);
      }

      newYear.group.add(facade);
    });
    console.info('Loaded 26 PBR canal houses.');
  }).catch((error) => {
    console.error('Could not load canal house models:', error);
    newYear.houseRowsStarted = false;
  });
}

function createNewYearCanal() {
  if (newYear.group) return;
  newYear.group = new THREE.Group();
  const starPositions = new Float32Array(900 * 3);
  for (let i = 0; i < 900; i++) {
    starPositions[i * 3] = (Math.random() - 0.5) * 130;
    starPositions[i * 3 + 1] = 18 + Math.random() * 48;
    starPositions[i * 3 + 2] = (Math.random() - 0.5) * 160;
  }
  const starGeometry = new THREE.BufferGeometry();
  starGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  newYear.stars = new THREE.Points(
    starGeometry,
    new THREE.PointsMaterial({ color: 0xfff1c7, size: 0.48, transparent: true, opacity: 0.9 })
  );
  newYear.stars.visible = false;
  newYear.group.add(newYear.stars);

  const pavingCanvas = document.createElement('canvas');
  pavingCanvas.width = 512;
  pavingCanvas.height = 512;
  const pavingCtx = pavingCanvas.getContext('2d');
  pavingCtx.fillStyle = '#514d4a';
  pavingCtx.fillRect(0, 0, 512, 512);
  // Warm Dutch brick paving in a staggered running-bond pattern.
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 ? -32 : 0;
    for (let col = -1; col < 9; col++) {
      const x = col * 66 + offset;
      const y = row * 32;
      const shade = 91 + Math.floor(Math.random() * 48);
      pavingCtx.fillStyle = `rgb(${shade},${Math.max(48, shade - 27)},${Math.max(36, shade - 40)})`;
      pavingCtx.fillRect(x + 2, y + 2, 62, 28);
      pavingCtx.fillStyle = 'rgba(255,215,174,.10)';
      pavingCtx.fillRect(x + 4, y + 4, 58, 2);
      pavingCtx.strokeStyle = 'rgba(30,22,18,.7)';
      pavingCtx.strokeRect(x + 2, y + 2, 62, 28);
    }
  }
  const pavingTexture = new THREE.CanvasTexture(pavingCanvas);
  pavingTexture.colorSpace = THREE.SRGBColorSpace;
  pavingTexture.wrapS = pavingTexture.wrapT = THREE.RepeatWrapping;
  pavingTexture.repeat.set(2, 7);
  const street = new THREE.Mesh(
    new THREE.BoxGeometry(25, 0.25, 170),
    new THREE.MeshStandardMaterial({ map: pavingTexture, roughness: 0.96 })
  );
  street.position.set(0, -0.15, 0);
  street.receiveShadow = true;
  newYear.group.add(street);

  // Extend the brick ground to both house rows so their bases never hang over void.
  const houseGroundMaterial = new THREE.MeshStandardMaterial({
    map: pavingTexture,
    roughness: 0.98,
    color: 0xc6b7a4
  });
  for (const x of [-22, 37]) {
    const houseGround = new THREE.Mesh(
      new THREE.BoxGeometry(14, 0.3, 170),
      houseGroundMaterial
    );
    houseGround.position.set(x, -0.175, 0);
    houseGround.receiveShadow = true;
    newYear.group.add(houseGround);
  }

  // Small planted verges break up the hardscape and frame the canal walk.
  const vergeMat = new THREE.MeshStandardMaterial({ color: 0x526345, roughness: 1 });
  for (const x of [-10.8, 8.8]) {
    const verge = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.18, 164), vergeMat);
    verge.position.set(x, 0.03, 0);
    verge.receiveShadow = true;
    newYear.group.add(verge);
  }

  const flowerColors = [0xffd75e, 0xf6f1df, 0xe8757b, 0xc3a3e8];
  const flowerStem = new THREE.MeshStandardMaterial({ color: 0x527044, roughness: 0.95 });
  const flowerHeads = flowerColors.map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.72 }));
  const stemGeo = new THREE.CylinderGeometry(0.018, 0.025, 0.32, 5);
  const petalGeo = new THREE.SphereGeometry(0.095, 7, 6);
  for (const x of [-10.8, 8.8]) {
    const stems = new THREE.InstancedMesh(stemGeo, flowerStem, 115);
    const heads = flowerHeads.map(mat => new THREE.InstancedMesh(petalGeo, mat, 115));
    const dummy = new THREE.Object3D();
    const counts = flowerColors.map(() => 0);
    for (let i = 0; i < 115; i++) {
      const z = -79 + Math.random() * 158;
      const flowerX = x + (Math.random() - 0.5) * 1.15;
      const height = 0.22 + Math.random() * 0.28;
      dummy.position.set(flowerX, 0.14 + height / 2, z);
      dummy.scale.set(1, height / 0.32, 1);
      dummy.rotation.set(0, Math.random() * Math.PI, (Math.random() - 0.5) * 0.2);
      dummy.updateMatrix();
      stems.setMatrixAt(i, dummy.matrix);
      const colorIndex = Math.floor(Math.random() * flowerColors.length);
      dummy.position.set(flowerX, 0.18 + height, z);
      dummy.scale.setScalar(0.75 + Math.random() * 0.8);
      dummy.updateMatrix();
      heads[colorIndex].setMatrixAt(counts[colorIndex]++, dummy.matrix);
    }
    stems.instanceMatrix.needsUpdate = true;
    stems.castShadow = true;
    newYear.group.add(stems, ...heads);
    heads.forEach((head, index) => {
      head.count = counts[index];
      head.instanceMatrix.needsUpdate = true;
      newYear.group.add(head);
    });
  }

  // Street trees carry warm fairy lights, switched on only for the night ride.
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x59402c, roughness: 0.96 });
  const canopyMats = [0x476d49, 0x557c50, 0x668753].map(color => new THREE.MeshStandardMaterial({ color, roughness: 0.92 }));
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 5.2, 9);
  const branchGeo = new THREE.CylinderGeometry(0.1, 0.2, 2.65, 7);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 7; i++) {
    const x = i % 2 ? 8.2 : -10.2;
    const z = -62 + Math.floor(i / 2) * 19;
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeo, trunkMat);
    trunk.position.y = 2.6;
    trunk.castShadow = true;
    tree.add(trunk);
    for (let b = 0; b < 7; b++) {
      const angle = (b / 7) * Math.PI * 2 + i * 0.37;
      const branch = new THREE.Mesh(branchGeo, trunkMat);
      branch.position.set(Math.cos(angle) * 0.62, 2.55 + (b % 3) * 0.68, Math.sin(angle) * 0.62);
      branch.rotation.z = -Math.cos(angle) * 0.82;
      branch.rotation.x = Math.sin(angle) * 0.82;
      branch.castShadow = true;
      tree.add(branch);
    }
    for (let c = 0; c < 8; c++) {
      const crown = new THREE.Mesh(crownGeo, canopyMats[(i + c) % canopyMats.length]);
      crown.position.set((Math.random() - 0.5) * 3.4, 5.25 + (c % 3) * 0.9 + Math.random() * 0.6, (Math.random() - 0.5) * 3.0);
      crown.scale.set(1.65 + Math.random() * 0.6, 1.55 + Math.random() * 0.65, 1.6 + Math.random() * 0.55);
      crown.castShadow = true;
      tree.add(crown);
    }
    tree.position.set(x, 0, z);
    newYear.group.add(tree);
    newYear.trees.push(tree);

    for (let l = 0; l < 2; l++) {
      const angle = Math.random() * Math.PI * 2;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xffd66b, emissive: 0xffb52e, emissiveIntensity: 0 })
      );
      bulb.position.set(Math.cos(angle) * 1.5, 5.6 + Math.random() * 2.1, Math.sin(angle) * 1.3);
      tree.add(bulb);
      const glow = new THREE.PointLight(0xffc44d, 0, 11, 2);
      glow.position.copy(bulb.position);
      glow.castShadow = false;
      tree.add(glow);
      newYear.lightBulbs.push(bulb);
      newYear.treeLights.push(glow);
    }
  }

  // Leaf particles rest in the canopy and drift down in the sunny walk scene.
  const leafGeo = new THREE.PlaneGeometry(0.34, 0.19);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xa2ad55, side: THREE.DoubleSide, roughness: 0.9 });
  newYear.leafInstances = new THREE.InstancedMesh(leafGeo, leafMat, 54);
  const leafDummy = new THREE.Object3D();
  for (let i = 0; i < 54; i++) {
    const tree = newYear.trees[i % newYear.trees.length];
    const position = new THREE.Vector3(tree.position.x + (Math.random() - 0.5) * 4.5, 5.5 + Math.random() * 3.0, tree.position.z + (Math.random() - 0.5) * 4.0);
    const state = { x: position.x, y: position.y, z: position.z, speed: 0.45 + Math.random() * 0.75, phase: Math.random() * Math.PI * 2 };
    newYear.leaves.push(state);
    leafDummy.position.set(state.x, state.y, state.z);
    leafDummy.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    leafDummy.updateMatrix();
    newYear.leafInstances.setMatrixAt(i, leafDummy.matrix);
  }
  newYear.leafInstances.instanceMatrix.needsUpdate = true;
  newYear.group.add(newYear.leafInstances);

  // A small flock crosses the visible sky during daytime.
  for (let i = 0; i < 9; i++) {
    const bird = new THREE.Group();
    const birdMat = new THREE.MeshStandardMaterial({ color: 0x34434a, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.SphereGeometry(0.12, 7, 6), birdMat);
    body.scale.set(1.5, 0.7, 0.75);
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.045, 0.12), birdMat);
    const rightWing = leftWing.clone();
    leftWing.position.x = -0.22;
    rightWing.position.x = 0.22;
    bird.add(body, leftWing, rightWing);
    bird.position.set(-18 + Math.random() * 36, 12 + Math.random() * 12, -70 + Math.random() * 140);
    newYear.group.add(bird);
    newYear.birds.push({ mesh: bird, leftWing, rightWing, speed: 2 + Math.random() * 2, phase: Math.random() * Math.PI * 2 });
  }

  const waterCanvas = document.createElement('canvas');
  waterCanvas.width = 512;
  waterCanvas.height = 512;
  const waterCtx = waterCanvas.getContext('2d');
  const waterGradient = waterCtx.createLinearGradient(0, 0, 512, 512);
  waterGradient.addColorStop(0, '#1d596c');
  waterGradient.addColorStop(0.5, '#397f8a');
  waterGradient.addColorStop(1, '#17445a');
  waterCtx.fillStyle = waterGradient;
  waterCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 180; i++) {
    waterCtx.strokeStyle = `rgba(190,225,222,${0.04 + Math.random() * 0.12})`;
    waterCtx.lineWidth = 1 + Math.random() * 2;
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    waterCtx.beginPath();
    waterCtx.moveTo(x, y);
    waterCtx.quadraticCurveTo(x + 18, y - 4, x + 36 + Math.random() * 45, y + 1);
    waterCtx.stroke();
  }
  const waterTexture = new THREE.CanvasTexture(waterCanvas);
  waterTexture.colorSpace = THREE.SRGBColorSpace;
  waterTexture.wrapS = waterTexture.wrapT = THREE.RepeatWrapping;
  waterTexture.repeat.set(1, 5);
  const canal = new THREE.Mesh(
    new THREE.BoxGeometry(16, 0.5, 170),
    new THREE.MeshPhysicalMaterial({ map: waterTexture, color: 0xb9d8d8, roughness: 0.2, metalness: 0.24, clearcoat: 0.8, clearcoatRoughness: 0.18 })
  );
  canal.position.set(20.5, -0.35, 0);
  newYear.group.add(canal);

  const oppositeBank = new THREE.Mesh(
    new THREE.BoxGeometry(8, 0.5, 170),
    new THREE.MeshStandardMaterial({ color: 0x77716b, roughness: 0.95 })
  );
  oppositeBank.position.set(33, -0.15, 0);
  newYear.group.add(oppositeBank);

  const railMat = new THREE.MeshStandardMaterial({ color: 0x202c2e, metalness: 0.45 });
  const rail = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.8, 165), railMat);
  rail.position.set(11.9, 0.35, 0);
  newYear.group.add(rail);
  for (let z = -80; z <= 80; z += 5) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.1, 0.18), railMat);
    post.position.set(11.9, 0.25, z);
    newYear.group.add(post);
  }

  addNewYearHouseRows();

  // A small wooden bench beside the canal is the first waypoint.
  const bench = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x684329, roughness: 0.85 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.18, 0.75), wood);
  seat.position.y = 0.85;
  bench.add(seat);
  const back = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.95, 0.16), wood);
  back.position.set(0, 1.35, -0.3);
  bench.add(back);
  for (const x of [-1.1, 1.1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.85, 0.55), wood);
    leg.position.set(x, 0.42, 0);
    bench.add(leg);
  }
  bench.position.set(2.5, 0, -18);
  newYear.group.add(bench);
  newYear.bench = bench;
  for (const z of [-43, 13, 43]) {
    const extraBench = bench.clone(true);
    extraBench.position.set(3.2, 0, z);
    newYear.group.add(extraBench);
  }

  newYear.waypoint = new THREE.Group();
  const arrowStem = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 1.45, 8),
    new THREE.MeshStandardMaterial({ color: 0xffdf55, emissive: 0x8a5d00, emissiveIntensity: 0.7 })
  );
  arrowStem.position.y = 1.6;
  const arrowHead = new THREE.Mesh(
    new THREE.ConeGeometry(0.5, 0.85, 4),
    new THREE.MeshStandardMaterial({ color: 0xffdf55, emissive: 0x8a5d00, emissiveIntensity: 0.7 })
  );
  arrowHead.rotation.z = Math.PI;
  arrowHead.position.y = 0.55;
  newYear.waypoint.add(arrowStem, arrowHead);
  newYear.waypoint.position.set(2.5, 3.2, -18);
  newYear.group.add(newYear.waypoint);

  // Canal lamps and moving boats make the daytime map feel alive.
  for (let z = -65; z <= 65; z += 22) {
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.12, 4.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x253034 })
    );
    pole.position.set(7.5, 2.1, z);
    newYear.group.add(pole);
    const lamp = new THREE.Mesh(
      new THREE.SphereGeometry(0.28, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0xffe6a3, emissive: 0xffb84d, emissiveIntensity: 0.35 })
    );
    lamp.position.set(7.5, 4.25, z);
    newYear.group.add(lamp);
  }
  makeNewYearBoat(-46, 0x8d4e35);
  makeNewYearBoat(5, 0x345f72);
  makeNewYearBoat(54, 0x9a6940);

  const black = new THREE.MeshStandardMaterial({ color: 0x111214, roughness: 0.82 });
  const hood = new THREE.MeshStandardMaterial({ color: 0x08090b, roughness: 0.92 });
  const darkJeans = new THREE.MeshStandardMaterial({ color: 0x202327, roughness: 0.9 });
  newYear.boy = createHumanoid({ shirt: black, pants: darkJeans, hair: hood, skin: skinMat, shoes: shoeMat });
  const hoodBack = new THREE.Mesh(new THREE.SphereGeometry(0.28, 10, 8), hood);
  hoodBack.scale.set(1, 1.1, 0.6);
  hoodBack.position.set(0, 1.59, -0.17);
  newYear.boy.add(hoodBack);
  const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.29, 0.14, 12), hood);
  capTop.position.set(0, 1.8, 0.02);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.06, 0.32), hood);
  capBrim.position.set(0, 1.74, 0.22);
  newYear.boy.add(capTop, capBrim);

  // Keep the bouquet attached to the hand so it stays visible as he walks in.
  const bouquet = new THREE.Group();
  const stemMaterial = new THREE.MeshStandardMaterial({ color: 0x2d7139, roughness: 0.9 });
  const wrapMaterial = new THREE.MeshStandardMaterial({ color: 0xf3d7c6, roughness: 0.8 });
  const flowerColors = [0xe94262, 0xffc64a, 0xfff0e2, 0xc74a92, 0xff785b, 0xf2a6b8];
  for (let i = 0; i < flowerColors.length; i++) {
    const angle = (i / flowerColors.length) * Math.PI * 2;
    const x = Math.cos(angle) * 0.11;
    const z = Math.sin(angle) * 0.1;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 0.34, 5), stemMaterial);
    stem.position.set(x * 0.55, -0.02, z * 0.55);
    bouquet.add(stem);
    const bloom = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 8, 6),
      new THREE.MeshStandardMaterial({ color: flowerColors[i], roughness: 0.7 })
    );
    bloom.position.set(x, 0.14, z);
    bouquet.add(bloom);
  }
  const bouquetWrap = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.34, 8), wrapMaterial);
  bouquetWrap.position.set(0, -0.12, 0);
  bouquet.add(bouquetWrap);
  bouquet.rotation.x = -0.25;
  bouquet.position.set(0.02, -0.48, 0.2);
  newYear.boy.userData.rightArm.add(bouquet);
  newYear.boy.userData.bouquet = bouquet;
  newYear.boy.visible = false;
  newYear.group.add(newYear.boy);

  const riderPink = new THREE.MeshStandardMaterial({ color: 0xff4d8d, roughness: 0.8 });
  newYear.rider = createHumanoid({ shirt: riderPink, pants: darkJeans, hair: hairMat, skin: skinMat, shoes: shoeMat });
  newYear.rider.visible = false;
  newYear.group.add(newYear.rider);

  const boat = new THREE.Group();
  const hull = new THREE.Mesh(
    new THREE.BoxGeometry(4.8, 0.75, 10),
    new THREE.MeshStandardMaterial({ color: 0x542f29, roughness: 0.55 })
  );
  hull.position.y = 0.55;
  hull.castShadow = true;
  boat.add(hull);
  const gunwale = new THREE.Mesh(
    new THREE.BoxGeometry(4.9, 0.16, 10.1),
    new THREE.MeshStandardMaterial({ color: 0xc18a52 })
  );
  gunwale.position.y = 0.98;
  boat.add(gunwale);
  const flagPole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.055, 3.2, 8),
    new THREE.MeshStandardMaterial({ color: 0xe9e3d4, metalness: 0.5 })
  );
  flagPole.position.set(0, 3.0, -4.0);
  boat.add(flagPole);
  [0xc8102e, 0xffffff, 0x003da5].forEach((color, index) => {
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(1.7, 0.28, 0.04),
      new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide })
    );
    stripe.position.set(0.86, 4.25 - index * 0.28, -4.0);
    boat.add(stripe);
  });
  newYear.rideBoat = boat;
  newYear.group.add(boat);
  boat.visible = false;

  // Seven of the existing detailed cats join the canal walk.
  const firstNewCat = cats.length;
  for (let i = 0; i < 7; i++) createCat(-6 + (i % 4) * 3.5, 13 + Math.floor(i / 4) * 4, i < 4);
  newYear.cats = cats.splice(firstNewCat);
  newYear.cats.forEach((cat) => {
    cat.mesh.visible = false;
    newYear.group.add(cat.mesh);
  });

  const positions = new Float32Array(1800 * 3);
  const colors = new Float32Array(1800 * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setDrawRange(0, 0);
  const points = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 0.55, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false })
  );
  newYear.fireworkPoints = points;
  newYear.group.add(points);

  scene.add(newYear.group);
  newYear.group.visible = false;
}

function startNewYearMap() {
  if (pointerLocked) document.exitPointerLock();
  stopLevel1Audio();
  lanternSound.pause();
  lanternSound.currentTime = 0;
  lanternShowActive = false;
  lanternShowDone = false;
  lanternShowTimer = 0;
  for (let i = lanterns.length - 1; i >= 0; i--) {
    scene.remove(lanterns[i].mesh);
    lanterns.splice(i, 1);
  }
  newYearMusic.pause();
  newYearMusic.currentTime = 0;
  newYearMusic.play().catch((error) => console.warn('New Year music could not start:', error));
  if (finalTypeTimer) clearInterval(finalTypeTimer);
  if (finalLetterAutoHideTimer) clearTimeout(finalLetterAutoHideTimer);
  overlay.style.display = 'none';

  createNewYearCanal();
  addNewYearHouseRows();
  if (newYear.boy.parent === newYear.rideBoat) {
    newYear.rideBoat.remove(newYear.boy);
    newYear.group.add(newYear.boy);
  }
  if (newYear.rider.parent === newYear.rideBoat) {
    newYear.rideBoat.remove(newYear.rider);
    newYear.group.add(newYear.rider);
  }
  setWorldVisible(false);
  if (istanbulGroup) istanbulGroup.visible = false;
  if (starField) starField.visible = false;
  newYear.group.visible = true;
  newYear.cats.forEach((cat) => {
    cat.mesh.visible = true;
    cat.mesh.position.set(-7 + Math.random() * 14, 0, 12 + Math.random() * 16);
    cat.mode = Math.random() < 0.55 ? 'follow' : 'wander';
    cat.timer = 1 + Math.random() * 2;
  });

  newYear.active = true;
  newYear.phase = 'walk';
  newYear.elapsed = 0;
  newYear.effectsElapsed = 0;
  newYear.boatElapsed = 0;
  newYear.messageElapsed = 0;
  newYear.promptShown = false;
  newYear.messageShown = false;
  newYear.replayShown = false;
  newYear.sitPromptShown = false;
  newYear.fireworkParticles = [];
  newYear.boy.visible = false;
  newYear.rideBoat.visible = false;
  newYear.rider.visible = false;
  newYear.waypoint.visible = true;
  newYear.stars.visible = false;

  newYearGuide = document.getElementById('newYearGuide');
  if (!newYearGuide) {
    newYearGuide = document.createElement('div');
    newYearGuide.id = 'newYearGuide';
    newYearGuide.style.cssText = 'position:fixed;z-index:2;top:68px;left:50%;transform:translateX(-50%);padding:10px 18px;border:1px solid rgba(255,230,174,.7);border-radius:999px;background:rgba(8,24,31,.84);color:#fff3d4;font:22px VT323,monospace;text-align:center;pointer-events:none;white-space:nowrap;box-shadow:0 6px 24px rgba(0,0,0,.24)';
    document.body.appendChild(newYearGuide);
  }
  newYearGuide.textContent = '↓  FOLLOW THE ARROW · SIT ON THE BENCH  ↓';
  newYearGuide.style.display = 'block';

  inIstanbul = true;
  scene.background = new THREE.Color(0x82c9e8);
  scene.fog = new THREE.Fog(0x82c9e8, 100, 260);
  sunMesh.visible = true;
  // The key light is deliberately placed camera-right for a warm side-lit street.
  sunLight.position.set(44, 58, 12);
  sunLight.target.position.set(0, 0, 0);
  sunLight.target.updateMatrixWorld();
  sunMesh.position.copy(sunLight.position);
  sunLight.intensity = 1.55;
  ambient.intensity = 0.62;
  newYear.treeLights.forEach(light => { light.intensity = 0; });
  newYear.lightBulbs.forEach(bulb => { bulb.material.emissiveIntensity = 0; });
  thirdPerson = false;
  yaw = 0;
  pitch = 0;
  player.position.set(0, PLAYER_HEIGHT / 2, 42);
  player.velocity.set(0, 0, 0);
  player.onGround = true;
  playerMesh.visible = true;
  playerMesh.scale.set(1, 1, 1);
  shadowDisc.visible = true;
  paused = false;
  hudText.textContent = 'Netherlands Canal | Follow the arrow to the bench';
  updateCamera();
  renderer.domElement.requestPointerLock();
}

function updateNewYearCats(delta, timeSeconds) {
  newYear.cats.forEach((cat, index) => {
    if (newYear.phase === 'walk' && cat.mode === 'follow') {
      cat.target.copy(player.position).add(cat.followOffset);
      cat.target.y = 0;
    } else if (newYear.phase === 'boyApproach') {
      cat.target.set(player.position.x + Math.sin(index + timeSeconds) * 2, 0, player.position.z + Math.cos(index + timeSeconds) * 2);
    } else if (cat.mode === 'wander') {
      cat.timer -= delta;
      if (cat.timer <= 0 || cat.mesh.position.distanceTo(cat.target) < 0.8) {
        cat.target.set(-8 + Math.random() * 16, 0, -35 + Math.random() * 50);
        cat.timer = 2 + Math.random() * 3;
      }
    }

    const direction = cat.target.clone().sub(cat.mesh.position);
    direction.y = 0;
    if (direction.length() > 0.1) {
      direction.normalize();
      cat.mesh.position.addScaledVector(direction, cat.speed * delta);
      cat.mesh.rotation.y = Math.atan2(direction.x, direction.z);
    }
    cat.mesh.position.y = cat.mood === 'jumpy' ? Math.abs(Math.sin(timeSeconds * 5 + cat.bob)) * 0.32 : 0;
    cat.tail.rotation.y = Math.sin(timeSeconds * 6 + index) * 0.6;
  });
}

function showNewYearQuestion() {
  if (newYear.promptShown) return;
  newYear.promptShown = true;
  newYear.phase = 'question';
  paused = true;
  showMessage('A little question...', 'Wanna go into the new year together?', 'Yes!', startNewYearBoat);
}

function startNewYearBoyApproach() {
  overlay.style.display = 'none';
  paused = false;
  player.position.set(2.5, PLAYER_HEIGHT * 0.65 / 2, -18);
  player.velocity.set(0, 0, 0);
  playerMesh.position.copy(player.position);
  playerMesh.scale.y = 0.65;
  newYear.phase = 'boyApproach';
  newYear.elapsed = 0;
  newYear.waypoint.visible = false;
  newYear.boy.visible = true;
  newYear.boy.position.set(-12, 0, -27);
  newYear.boy.rotation.y = Math.PI / 2;
}

function startNewYearBoat() {
  overlay.style.display = 'none';
  paused = false;
  newYear.phase = 'boat';
  newYear.effectsElapsed = 0;
  newYear.boatElapsed = 0;
  newYear.messageElapsed = 0;
  newYear.messageShown = false;
  newYear.boy.visible = false;
  newYear.cats.forEach((cat) => (cat.mesh.visible = false));
  newYear.waypoint.visible = false;
  newYear.stars.visible = true;
  if (newYearGuide) newYearGuide.style.display = 'none';
  newYear.rideBoat.visible = true;
  newYear.rider.visible = true;
  newYear.group.remove(newYear.rider, newYear.boy);
  newYear.rideBoat.add(newYear.rider, newYear.boy);
  newYear.rider.position.set(-0.9, 1.0, 0.4);
  newYear.rider.rotation.y = Math.PI;
  newYear.boy.position.set(0.9, 1.0, -0.3);
  newYear.boy.rotation.y = Math.PI;
  newYear.rideBoat.position.set(18.5, 0, -20);
  player.position.set(18.5, PLAYER_HEIGHT / 2, -20);
  newYear.boy.visible = true;
  playerMesh.visible = false;
  shadowDisc.visible = false;

  scene.background = new THREE.Color(0x061124);
  scene.fog = new THREE.Fog(0x061124, 35, 180);
  sunMesh.visible = false;
  sunLight.intensity = 0.1;
  ambient.intensity = 0.28;
  // Fourteen canopy lights make warm pools on the brick walk at night.
  newYear.treeLights.forEach(light => { light.intensity = 2.2; });
  newYear.lightBulbs.forEach(bulb => { bulb.material.emissiveIntensity = 2.4; });
  fadeFromBlack(1300);

}

function createFireworkGreeting() {
  const canvas = document.createElement('canvas');
  canvas.width = 1400;
  canvas.height = 240;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 82px Georgia';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText('HAPPY NEW YEAR, MY LOVE!!', canvas.width / 2, canvas.height / 2, canvas.width - 100);

  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
  const positions = [];
  const colors = [];
  const palette = [0xffe08a, 0xff5b71, 0x7cecff, 0xffffff];
  for (let y = 0; y < canvas.height; y += 3) {
    for (let x = 0; x < canvas.width; x += 3) {
      if (pixels[(y * canvas.width + x) * 4 + 3] < 128) continue;
      positions.push((x - canvas.width / 2) * 0.018, (canvas.height / 2 - y) * 0.018 + 1.8, -16);
      const color = new THREE.Color(palette[Math.floor(Math.random() * palette.length)]);
      colors.push(color.r, color.g, color.b);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  newYearMessagePoints = new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 0.13, vertexColors: true, transparent: true, opacity: 0.98, depthTest: false, depthWrite: false })
  );
  newYearMessagePoints.renderOrder = 999;
  camera.add(newYearMessagePoints);
}

function spawnNewYearFirework() {
  const center = new THREE.Vector3(
    8 + Math.random() * 28,
    15 + Math.random() * 17,
    -55 + Math.random() * 90
  );
  const palette = [new THREE.Color(0xff486a), new THREE.Color(0xffdd66), new THREE.Color(0x62e6ff), new THREE.Color(0xff8be8), new THREE.Color(0xffffff)];
  const color = palette[Math.floor(Math.random() * palette.length)];
  for (let i = 0; i < 48; i++) {
    const direction = new THREE.Vector3(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1).normalize();
    newYear.fireworkParticles.push({
      position: center.clone(),
      velocity: direction.multiplyScalar(3 + Math.random() * 5),
      life: 1.5 + Math.random() * 1.2,
      color
    });
  }
}

function updateNewYearEffects(delta) {
  newYear.effectsElapsed += delta;
  if (newYear.effectsElapsed <= 20 && Math.random() < delta * 3.0) spawnNewYearFirework();

  for (let i = newYear.fireworkParticles.length - 1; i >= 0; i--) {
    const particle = newYear.fireworkParticles[i];
    particle.velocity.y -= 2.2 * delta;
    particle.position.addScaledVector(particle.velocity, delta);
    particle.life -= delta;
    if (particle.life <= 0) newYear.fireworkParticles.splice(i, 1);
  }

  const positions = newYear.fireworkPoints.geometry.attributes.position.array;
  const colors = newYear.fireworkPoints.geometry.attributes.color.array;
  const count = Math.min(newYear.fireworkParticles.length, positions.length / 3);
  for (let i = 0; i < count; i++) {
    const p = newYear.fireworkParticles[i];
    positions[i * 3] = p.position.x;
    positions[i * 3 + 1] = p.position.y;
    positions[i * 3 + 2] = p.position.z;
    colors[i * 3] = p.color.r;
    colors[i * 3 + 1] = p.color.g;
    colors[i * 3 + 2] = p.color.b;
  }
  newYear.fireworkPoints.geometry.attributes.position.needsUpdate = true;
  newYear.fireworkPoints.geometry.attributes.color.needsUpdate = true;
  newYear.fireworkPoints.geometry.setDrawRange(0, count);

}

function updateNewYearScene(delta, timeSeconds) {
  newYear.elapsed += delta;
  if (newYear.phase === 'walk' && newYear.leafInstances) {
    const leafDummy = updateNewYearScene.leafDummy || (updateNewYearScene.leafDummy = new THREE.Object3D());
    newYear.leaves.forEach((leaf, index) => {
      leaf.phase += delta * 1.6;
      leaf.y -= leaf.speed * delta;
      leaf.x += Math.sin(leaf.phase) * delta * 0.45;
      leaf.z += Math.cos(leaf.phase * 0.7) * delta * 0.24;
      if (leaf.y < 0.18) {
        const tree = newYear.trees[index % newYear.trees.length];
        leaf.x = tree.position.x + (Math.random() - 0.5) * 3;
        leaf.y = 5.8 + Math.random() * 2.8;
        leaf.z = tree.position.z + (Math.random() - 0.5) * 3;
      }
      leafDummy.position.set(leaf.x, leaf.y, leaf.z);
      leafDummy.rotation.set(leaf.phase, leaf.phase * 0.8, Math.sin(leaf.phase) * 0.9);
      leafDummy.scale.setScalar(0.75 + (Math.sin(leaf.phase * 1.3) + 1) * 0.18);
      leafDummy.updateMatrix();
      newYear.leafInstances.setMatrixAt(index, leafDummy.matrix);
    });
    newYear.leafInstances.instanceMatrix.needsUpdate = true;
  }
  if (newYear.phase === 'walk') {
    newYear.birds.forEach((bird, index) => {
      bird.mesh.position.x += bird.speed * delta;
      if (bird.mesh.position.x > 22) bird.mesh.position.x = -22;
      const flap = Math.sin(timeSeconds * 9 + bird.phase + index) * 0.42;
      bird.leftWing.rotation.z = flap;
      bird.rightWing.rotation.z = -flap;
    });
  }
  newYear.boats.forEach((boat, index) => {
    boat.position.z += delta * (index % 2 ? -2.0 : 1.45);
    if (boat.position.z > 85) boat.position.z = -85;
    if (boat.position.z < -85) boat.position.z = 85;
  });
  updateNewYearCats(delta, timeSeconds);

  if (newYear.phase === 'walk') {
    if (!paused) updatePlayer(delta);
    updateCamera();
    hudText.textContent = 'Netherlands Canal | Follow the golden arrow to the bench';
    newYear.waypoint.position.y = 3.2 + Math.sin(timeSeconds * 2.5) * 0.22;
    const distance = Math.hypot(player.position.x - 2.5, player.position.z + 18);
    if (distance < 3.4) {
      hudText.textContent = 'Press E to sit on the bench';
      if (newYearGuide) newYearGuide.textContent = '↓  SIT ON THE BENCH  ↓';
      if (!newYear.sitPromptShown) {
        newYear.sitPromptShown = true;
        paused = true;
        showMessage('You found the bench', 'Take a seat by the canal?', 'Sit down', startNewYearBoyApproach);
      }
    }
  } else if (newYear.phase === 'boyApproach') {
    hudText.textContent = 'A familiar face is walking over...';
    const target = new THREE.Vector3(2.5, 0, -21);
    const distance = moveToward(newYear.boy, target, 2.2, delta);
    if (distance < 1.8) showNewYearQuestion();
  } else if (newYear.phase === 'boat') {
    newYear.boatElapsed += delta;
    newYear.rideBoat.position.z -= delta * 1.7;
    newYear.rideBoat.position.y = Math.sin(timeSeconds * 1.7) * 0.12;
    player.position.set(newYear.rideBoat.position.x, PLAYER_HEIGHT / 2, newYear.rideBoat.position.z);
    hudText.textContent = 'A quiet boat ride into the new year...';

    // Let the boat settle into the night scene, then run a full 20-second show.
    if (newYear.boatElapsed >= 4.5 && !newYear.messageShown) {
      updateNewYearEffects(delta);
      if (newYear.effectsElapsed >= 20) {
        newYear.fireworkParticles = [];
        newYear.fireworkPoints.geometry.setDrawRange(0, 0);
        newYear.messageShown = true;
        createFireworkGreeting();
      }
    }
    if (newYear.messageShown) newYear.messageElapsed += delta;
    if (newYear.messageElapsed >= 9 && !newYear.replayShown) {
      newYear.replayShown = true;
      showMessage('One more adventure?', 'Happy New Year, my love!', 'Play again', () => {
        overlay.style.display = 'none';
        resetToForest();
        level = 1;
        startStage();
        renderer.domElement.requestPointerLock();
      });
    }
  }
}

function handleStageCompletion() {
  if (stageLocked) return;
  stageLocked = true;

  if (!inIstanbul) {
    showLevel2Quiz(() => {
      enterIstanbulStreet();
      startStage();
      renderer.domElement.requestPointerLock();
    });
  } else {
    // The final letter is shown after the complete lantern show in animate().
  }
}

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();
  const levelTime = elapsed - levelStartTime;

  if (introLetterActive) {
    renderer.render(scene, camera);
    return;
  }

  if (newYear.active) {
    updateNewYearScene(delta, elapsed);
    if (newYear.phase !== 'walk') updateCamera();
    renderer.render(scene, camera);
    return;
  }

  if (paused) {
    renderer.render(scene, camera);
    return;
  }

  updatePlayer(delta);
  updateCamera();
  if (!inIstanbul) {
    updateClouds(delta);
    updateBakery(delta);
  }
  updateWind(delta);
  updateCats(delta, elapsed);
  updateBirds(delta, elapsed);
  updateButterflies(delta, elapsed);
  updateEncounters(delta, elapsed);
  updateLanternShow(delta, elapsed);
  updatePetals(delta, elapsed);
  updateHearts(elapsed);
  if (finalPending) {
    finalTimer -= delta;
    if (finalTimer <= 0 && !finalLetterShown) {
      showFinalLetter();
    }
  }
  updateHud(levelTime);

  if (heartsCollected >= getLevelTarget()) {
    if (inIstanbul) {
      if (!lanternShowActive && !lanternShowDone) startLanternShow();
      if (lanternShowDone && !finalLetterShown && !finalPending) showFinalLetter();
    } else {
      handleStageCompletion();
    }
  }

  renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

updateHud(0);
createBakery();
showIntroLetter();
animate();

// Query-string preview shortcut for reviewing the canal scene directly.
if (new URLSearchParams(window.location.search).get('preview') === 'canal') {
  introLetterActive = false;
  introAccepted = true;
  startNewYearMap();
}
