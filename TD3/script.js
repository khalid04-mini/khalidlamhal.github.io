import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000011);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
camera.position.set(3, 0, 0);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

scene.add(new THREE.AmbientLight(0xffffff, 1.5));

const light = new THREE.DirectionalLight(0xffffff, 1.5);
light.position.set(5, 3, 2);
scene.add(light);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.enablePan = false;
controls.minDistance = 1.3;
controls.maxDistance = 6;

const earth = new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshStandardMaterial({ color: 0x2266cc })
);
scene.add(earth);

function animate() {
  controls.update();
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(animate);

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});



const textureLoader = new THREE.TextureLoader();

const earthTexture = textureLoader.load("./earth.jpg");
earthTexture.colorSpace = THREE.SRGBColorSpace;

earth.material = new THREE.MeshStandardMaterial({ map: earthTexture });



function latLonToVector3(lat, lon, radius = 1) {
  const phi = THREE.MathUtils.degToRad(lat);
  const lambda = THREE.MathUtils.degToRad(lon);

  return new THREE.Vector3(
    radius * Math.cos(phi) * Math.cos(lambda),
    radius * Math.sin(phi),
    -radius * Math.cos(phi) * Math.sin(lambda)
  );
}

function addMarker(lat, lon, color) {
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 16, 16),
    new THREE.MeshBasicMaterial({ color })
  );
  marker.position.copy(latLonToVector3(lat, lon, 1.015));
  scene.add(marker);
  return marker;
}

addMarker(48.8566, 2.3522, 0xffff00); // test : Paris
camera.position.copy(latLonToVector3(30, 5, 3));


const info = document.getElementById("info");

navigator.geolocation.getCurrentPosition(
  (position) => {
    const { latitude, longitude } = position.coords;
    addMarker(latitude, longitude, 0xff0000);
    camera.position.copy(latLonToVector3(latitude, longitude, 3));
    info.textContent = `Ma position : ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  },
  (error) => {
    info.textContent = `Géolocalisation impossible : ${error.message}`;
  }
);



const API_KEY = "rc_live_22b9c02ef0584faa909b417e4ffb16d3";
const flags = [];
const EXCLUDED = ["il"]; // codes pays à ne pas afficher (il = Israël)

function addFlag(country) {
    const { lat, lng } = country.coordinates;
    const code = country.codes.alpha_2.toLowerCase();
    const EXCLUDED = ["il"]; 
    if (!code || EXCLUDED.includes(code)) return;
    const texture = textureLoader.load(`https://flagcdn.com/w80/${code}.png`);
    texture.colorSpace = THREE.SRGBColorSpace;

    const flag = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture }));
    flag.position.copy(latLonToVector3(lat, lng, 1.03));
    flag.scale.set(0.045, 0.03, 1);
    flag.userData = country;

    flags.push(flag);
    scene.add(flag);
}

async function loadCountries() {
  const fields = "names.common,codes.alpha_2,coordinates,capitals,population";
  let offset = 0;
  let more = true;

  while (more) {
    const url = `https://api.restcountries.com/countries/v5?limit=100&offset=${offset}&response_fields=${fields}&api_key=${API_KEY}`;
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const { data } = await response.json();
    data.objects.forEach(addFlag);

    more = data.meta.more;
    offset += 100;
  }
}

loadCountries().catch((error) => {
  console.error(error);
  info.textContent = `Erreur API : ${error.message}`;
});



const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

renderer.domElement.addEventListener("click", (event) => {
  mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
  mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(mouse, camera);

  // la terre est incluse pour ne pas cliquer sur un drapeau caché derrière
  const [hit] = raycaster.intersectObjects([earth, ...flags]);
  if (!hit || hit.object === earth) return;

  const country = hit.object.userData;
  const capital = country.capitals?.[0]?.name ?? "aucune";
  info.textContent = `${country.names.common} | Capitale : ${capital} | Population : ${country.population.toLocaleString("fr-FR")}`;
});


