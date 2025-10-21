import * as THREE from "three";
import { OrbitControls } from "three/controls/OrbitControls.js";

/* Setup renderer, scene, camera */
const canvas = document.getElementById('glcanvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setClearColor(0xffffff, 0); // transparent to allow CSS bg

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
camera.position.set(0, 0, 6);

/* Responsive sizing */
function resize() {
  const rect = canvas.getBoundingClientRect();
  const w = Math.max(1, rect.width);
  const h = Math.max(1, rect.height);
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas);
resize();

/* Lighting */
const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.7);
scene.add(hemi);
const dir = new THREE.DirectionalLight(0xffffff, 0.9);
dir.position.set(5, 6, 7);
scene.add(dir);

/* Big centered object - rounded icosahedron-like via subdivision of Icosahedron + smooth material */
const geo = new THREE.IcosahedronGeometry(1.6, 5); // large, relatively smooth
const mat = new THREE.MeshStandardMaterial({
  color: 0x0b78ff,
  roughness: 0.25,
  metalness: 0.15,
  flatShading: false,
  envMapIntensity: 0.8
});
const mesh = new THREE.Mesh(geo, mat);
mesh.rotation.x = 0.2;
scene.add(mesh);

/* Subtle wireframe overlay for visual interest */
const wireMat = new THREE.MeshBasicMaterial({ color: 0x0b78ff, wireframe: true, opacity: 0.08, transparent: true });
const wire = new THREE.Mesh(geo, wireMat);
wire.scale.setScalar(1.004);
scene.add(wire);

/* Controls */
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.dampingFactor = 0.08;
controls.minDistance = 2.2;
controls.maxDistance = 12;
controls.rotateSpeed = 0.5;

/* Rotation speed control */
const speedInput = document.getElementById('speed');
let baseSpeed = parseFloat(speedInput.value) || 0.4;
speedInput.addEventListener('input', (e) => baseSpeed = parseFloat(e.target.value));

// remove old counter button click handler and replace with display-only wiring
const counterBtn = document.getElementById('counter');
let clickCount = 0;
// make the button read-only (still focusable for accessibility)
counterBtn.setAttribute('aria-pressed', 'false');
counterBtn.addEventListener('click', (e) => {
  // prevent clicks on the UI from increasing the count
  e.preventDefault();
  e.stopPropagation();
  // small feedback animation but do not change count
  counterBtn.animate(
    [{ transform: 'scale(1)' }, { transform: 'scale(1.03)' }, { transform: 'scale(1)' }],
    { duration: 160, easing: 'ease-out' }
  );
});

// SHOP / Grandma upgrade: +1 score per second
const scoreLabel = document.getElementById('scoreLabel');
const incomeLabel = document.getElementById('incomeLabel');
const buyGrandmaBtn = document.getElementById('buyGrandma');

let grandmaCount = 0;
let grandmaCost = 25;
let incomePerSecond = 0;

// create click sound (uploaded asset)
const clickSound = new Audio('/pop-402322.mp3');
clickSound.preload = 'auto';
clickSound.crossOrigin = 'anonymous';
clickSound.volume = 0.9;
clickSound.load();

// update shop UI
function updateShopUI() {
  buyGrandmaBtn.textContent = `Buy Grandma — Cost: ${grandmaCost}`;
  incomeLabel.textContent = `(+${incomePerSecond} /s)`;
  scoreLabel.textContent = `Score: ${clickCount}`;
  buyGrandmaBtn.disabled = clickCount < grandmaCost;
}
updateShopUI();

// buy handler
buyGrandmaBtn.addEventListener('click', () => {
  if (clickCount >= grandmaCost) {
    // spend clicks as currency
    clickCount -= grandmaCost;
    grandmaCount += 1;
    incomePerSecond = grandmaCount; // each grandma = +1 /s
    // increase price (simple scaling)
    grandmaCost = Math.ceil(grandmaCost * 1.33);
    updateShopUI();
    counterBtn.textContent = `Clicks: ${clickCount}`;
  }
});

// passive income loop: adds to score every second
setInterval(() => {
  if (incomePerSecond > 0) {
    clickCount += incomePerSecond;
    // reflect passive income in UI
    updateShopUI();
    counterBtn.textContent = `Clicks: ${clickCount}`;
  }
}, 1000);

/* Interaction: click to pulse material color */
let pulse = 0;
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

canvas.addEventListener('pointerdown', (event) => {
  // set pointer coords for raycast (normalized device coords)
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const intersects = raycaster.intersectObject(mesh, false);
  if (intersects.length > 0) {
    // hit the ball: increment counter and trigger visual pulse
    clickCount += 1;
    counterBtn.textContent = `Clicks: ${clickCount}`;
    updateShopUI();
    // play click sound
    try { clickSound.currentTime = 0; clickSound.play(); } catch(e) { /* fallback: ignore */ }
    counterBtn.setAttribute('aria-pressed', 'true');
    counterBtn.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }],
      { duration: 180, easing: 'ease-out' }
    );
    setTimeout(() => counterBtn.setAttribute('aria-pressed', 'false'), 220);

    // start mesh pulse
    pulse = 1;
  } else {
    // click on canvas but not on mesh: do nothing (no count)
  }
});

/* Hover effect: change cursor */
canvas.addEventListener('pointerenter', () => canvas.style.cursor = 'grab');
canvas.addEventListener('pointerdown', () => canvas.style.cursor = 'grabbing');
canvas.addEventListener('pointerup', () => canvas.style.cursor = 'grab');
canvas.addEventListener('pointerleave', () => canvas.style.cursor = 'default');

/* Animation loop */
const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);

  const dt = clock.getDelta();
  mesh.rotation.y += baseSpeed * 0.25 * dt;
  wire.rotation.y = mesh.rotation.y * 0.98;
  controls.update();

  if (pulse > 0) {
    // pulse effect: animate material color & scale briefly
    const t = Math.sin(pulse * Math.PI);
    mat.emissive = new THREE.Color().setHSL(0.6 - 0.2 * t, 0.7, 0.12 + 0.3 * t);
    const s = 1 + 0.12 * t;
    mesh.scale.setScalar(s);
    pulse -= dt * 1.8;
  } else {
    // smoothly return emissive & scale
    mat.emissive.lerp(new THREE.Color(0x000000), 0.08);
    mesh.scale.lerp(new THREE.Vector3(1,1,1), 0.08);
  }

  renderer.render(scene, camera);
}
animate();

/* Accessibility: simple keyboard shortcuts */
window.addEventListener('keydown', (e) => {
  if (e.key === '0') { // reset view
    camera.position.set(0, 0, 6);
    controls.target.set(0,0,0);
    controls.update();
  }
});