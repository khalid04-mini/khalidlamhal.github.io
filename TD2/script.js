import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1, 6);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const ambient = new THREE.AmbientLight(0xffffff, 1);
scene.add(ambient);

const light = new THREE.DirectionalLight(0xffffff, 2);
light.position.set(3, 5, 4);
scene.add(light);

const cube = new THREE.Mesh(
  new THREE.BoxGeometry(1.5, 1.5, 1.5),
  new THREE.MeshStandardMaterial({ color: 0xff0000 })
);
cube.position.x = -2;
scene.add(cube);

function animate() {
  cube.rotation.x += 0.01;
  cube.rotation.y += 0.01;

  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});


const texture = new THREE.TextureLoader().load("./texture.gif");
texture.colorSpace = THREE.SRGBColorSpace;

cube.material = new THREE.MeshStandardMaterial({ map: texture });

let duck;

new GLTFLoader().load("./Duck.glb", (gltf) => {
  duck = gltf.scene;
  duck.position.set(1.5, -1, 0);
  scene.add(duck);
}, undefined, (err) => {
  console.error(err);
});

  if (duck) {
    duck.rotation.y += 0.01;
  }

  function onOrientation(event) {
  if (event.beta === null) return;

  camera.position.x = event.gamma / 15;
  camera.position.y = 1 + (event.beta - 45) / 15;
  camera.lookAt(0, 0, 0);
}

function onMotion(event) {
  const acc = event.accelerationIncludingGravity;
  if (!acc || acc.x === null) return;

  const force = Math.abs(acc.x) + Math.abs(acc.y) + Math.abs(acc.z);
  const scale = force > 20 ? 1.5 : 1;

  cube.scale.set(scale, scale, scale);
}

document.getElementById("start").addEventListener("click", async () => {
  if (typeof DeviceOrientationEvent.requestPermission === "function") {
    await DeviceOrientationEvent.requestPermission();
  }

  if (typeof DeviceMotionEvent.requestPermission === "function") {
    await DeviceMotionEvent.requestPermission();
  }

  window.addEventListener("deviceorientation", onOrientation);
  window.addEventListener("devicemotion", onMotion);
});


scene.background = new THREE.Color(0x111122);
scene.fog = new THREE.Fog(0x111122, 5, 15);

const count = 1000;
const positions = new Float32Array(count * 3);

for (let i = 0; i < count * 3; i++) {
  positions[i] = (Math.random() - 0.5) * 20;
}

const rainGeometry = new THREE.BufferGeometry();
rainGeometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));

const rain = new THREE.Points(
  rainGeometry,
  new THREE.PointsMaterial({ color: 0xaaaaff, size: 0.05 })
);
scene.add(rain);


  const p = rain.geometry.attributes.position;

  for (let i = 0; i < count; i++) {
    let y = p.getY(i) - 0.05;
    if (y < -10) y = 10;
    p.setY(i, y);
  }

  p.needsUpdate = true;
