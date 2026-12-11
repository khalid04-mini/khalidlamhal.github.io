import * as THREE from "three";
import { distanceKm, points, pickCities, pinchRatio, isVictory } from "./logic.js";

const ROUNDS = 5;
const HOLD_MS = 1000; // durée du signe V pour valider

const $ = (id) => document.getElementById(id);

// ---------------------------------------------------------------- Globe 3D

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
$("globe").appendChild(renderer.domElement);

const earthTexture = new THREE.TextureLoader().load("./earth.jpg");
earthTexture.colorSpace = THREE.SRGBColorSpace;
scene.add(new THREE.Mesh(
  new THREE.SphereGeometry(1, 64, 64),
  new THREE.MeshBasicMaterial({ map: earthTexture })
));

function latLonToVector3(lat, lon, radius = 1) {
  const phi = THREE.MathUtils.degToRad(lat);
  const lambda = THREE.MathUtils.degToRad(lon);
  return new THREE.Vector3(
    radius * Math.cos(phi) * Math.cos(lambda),
    radius * Math.sin(phi),
    -radius * Math.cos(phi) * Math.sin(lambda)
  );
}

// La caméra tourne autour de la Terre : le point au centre de l'écran (le viseur)
// a exactement la latitude et la longitude de la caméra.
const view = { lat: 20, lon: 0, distance: 3 };

function rotate(dLon, dLat) {
  view.lon = THREE.MathUtils.euclideanModulo(view.lon + dLon + 180, 360) - 180;
  view.lat = THREE.MathUtils.clamp(view.lat + dLat, -85, 85);
}

// Déplacer le doigt ou la souris de (dx, dy) pixels fait "glisser" le globe.
function drag(dx, dy) {
  const speed = 0.1 * (view.distance - 1);
  rotate(-dx * speed, dy * speed);
}

renderer.setAnimationLoop(() => {
  camera.position.copy(latLonToVector3(view.lat, view.lon, view.distance));
  camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------------------------------------------------------------- Marqueurs

function createMarker(place, color) {
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.015, 16, 16),
    new THREE.MeshBasicMaterial({ color })
  );
  marker.position.copy(latLonToVector3(place.lat, place.lon, 1.01));
  scene.add(marker);
  return marker;
}

// Arc au-dessus du globe entre la réponse et la bonne ville.
function createArc(from, to) {
  const a = latLonToVector3(from.lat, from.lon).normalize();
  const b = latLonToVector3(to.lat, to.lon).normalize();
  const rotation = new THREE.Quaternion().setFromUnitVectors(a, b);
  const identity = new THREE.Quaternion();
  const path = [];
  for (let i = 0; i <= 64; i++) {
    const step = identity.clone().slerp(rotation, i / 64);
    path.push(a.clone().applyQuaternion(step).multiplyScalar(1.012));
  }
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(path),
    new THREE.LineBasicMaterial({ color: 0xffffff })
  );
  scene.add(line);
  return line;
}

// ---------------------------------------------------------------- Géolocalisation

let myPosition = null;

if (navigator.geolocation) {
  navigator.geolocation.getCurrentPosition(
    ({ coords }) => {
      myPosition = { lat: coords.latitude, lon: coords.longitude };
      createMarker(myPosition, 0x00aaff);
      view.lat = myPosition.lat;
      view.lon = myPosition.lon;
      $("position").textContent =
        `Ma position (point bleu) : ${myPosition.lat.toFixed(3)}, ${myPosition.lon.toFixed(3)}`;
    },
    (error) => {
      $("position").textContent = `Géolocalisation indisponible : ${error.message}`;
    },
    { timeout: 10000 }
  );
} else {
  $("position").textContent = "Géolocalisation non disponible sur ce navigateur";
}

// ---------------------------------------------------------------- Jeu

const game = { cities: [], round: 0, total: 0, state: "guess", drawings: [] };

function clearDrawings() {
  game.drawings.forEach((object) => {
    scene.remove(object);
    object.geometry.dispose();
    object.material.dispose();
  });
  game.drawings = [];
}

function askQuestion() {
  clearDrawings();
  game.state = "guess";
  const city = game.cities[game.round];
  $("question").textContent = `Où est ${city.name} (${city.country}) ?`;
  $("result").textContent = "Placez le viseur jaune sur la ville.";
  $("score").textContent = `Manche ${game.round + 1}/${ROUNDS} | Score : ${game.total}`;
  $("action").textContent = "Valider";
}

function newGame() {
  game.cities = pickCities(ROUNDS);
  game.round = 0;
  game.total = 0;
  askQuestion();
}

function validate() {
  const city = game.cities[game.round];
  const guess = { lat: view.lat, lon: view.lon };
  const km = distanceKm(guess, city);
  const won = points(km);
  game.total += won;
  game.state = "result";

  game.drawings = [
    createMarker(guess, 0xff3333),
    createMarker(city, 0x33ff66),
    createArc(guess, city),
  ];
  view.lat = city.lat;
  view.lon = city.lon;

  let text = `Erreur : ${Math.round(km)} km, +${won} points.`;
  if (myPosition) {
    text += ` ${city.name} est à ${Math.round(distanceKm(myPosition, city))} km de chez vous.`;
  }
  $("result").textContent = text;
  $("score").textContent = `Manche ${game.round + 1}/${ROUNDS} | Score : ${game.total}`;
  $("action").textContent = game.round + 1 < ROUNDS ? "Ville suivante" : "Voir le score final";
}

function showEnd() {
  clearDrawings();
  game.state = "end";
  $("question").textContent = "Partie terminée !";
  $("result").textContent = `Score final : ${game.total} / ${ROUNDS * 1000}`;
  $("score").textContent = "";
  $("action").textContent = "Rejouer";
}

// Une seule action selon l'état du jeu (bouton, touche Entrée ou signe V).
function nextAction() {
  if (game.state === "guess") validate();
  else if (game.state === "end") newGame();
  else if (++game.round < ROUNDS) askQuestion();
  else showEnd();
}

$("action").addEventListener("click", (event) => {
  event.currentTarget.blur(); // évite que Entrée déclenche l'action deux fois
  nextAction();
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.repeat && event.target.tagName !== "BUTTON") nextAction();
});

// ---------------------------------------------------------------- Souris / tactile

let pointer = null;
const canvas = renderer.domElement;

canvas.addEventListener("pointerdown", (event) => {
  pointer = { x: event.clientX, y: event.clientY };
  canvas.setPointerCapture(event.pointerId);
});

canvas.addEventListener("pointermove", (event) => {
  if (!pointer) return;
  drag(event.clientX - pointer.x, event.clientY - pointer.y);
  pointer = { x: event.clientX, y: event.clientY };
});

canvas.addEventListener("pointerup", () => { pointer = null; });
canvas.addEventListener("pointercancel", () => { pointer = null; });

canvas.addEventListener("wheel", (event) => {
  view.distance = THREE.MathUtils.clamp(view.distance + event.deltaY * 0.002, 1.5, 5);
}, { passive: true });

// ---------------------------------------------------------------- Mains (ml5.js)

const video = $("video");
const overlay = $("overlay");
const ctx = overlay.getContext("2d");

const gesture = { pinching: false, last: null, victorySince: null, victoryUsed: false };

function resetGesture() {
  gesture.pinching = false;
  gesture.last = null;
  gesture.victorySince = null;
  gesture.victoryUsed = false;
  $("gauge-fill").style.width = "0";
}

function drawHand(points2d, color) {
  ctx.fillStyle = color;
  points2d.forEach(({ x, y }) => {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, 2 * Math.PI);
    ctx.fill();
  });
}

function onHands(hands) {
  ctx.clearRect(0, 0, overlay.width, overlay.height);

  if (hands.length === 0) {
    resetGesture();
    $("hand-status").textContent = "Montrez votre main à la caméra";
    return;
  }

  const hand = hands[0].keypoints;
  const victory = isVictory(hand);

  // Deux seuils différents pour que le pincement ne "clignote" pas.
  const ratio = pinchRatio(hand);
  gesture.pinching = !victory && ratio < (gesture.pinching ? 0.55 : 0.35);

  if (gesture.pinching) {
    // Milieu entre le pouce et l'index. x est inversé car l'image est en miroir.
    const point = {
      x: window.innerWidth * (1 - (hand[4].x + hand[8].x) / 2 / overlay.width),
      y: window.innerHeight * ((hand[4].y + hand[8].y) / 2 / overlay.height),
    };
    if (gesture.last && game.state === "guess") {
      drag(point.x - gesture.last.x, point.y - gesture.last.y);
    }
    gesture.last = point;
  } else {
    gesture.last = null;
  }

  let progress = 0;
  if (victory) {
    gesture.victorySince ??= performance.now();
    progress = Math.min(1, (performance.now() - gesture.victorySince) / HOLD_MS);
    if (progress === 1 && !gesture.victoryUsed) {
      gesture.victoryUsed = true; // il faut baisser les doigts avant de revalider
      nextAction();
    }
  } else {
    gesture.victorySince = null;
    gesture.victoryUsed = false;
  }
  $("gauge-fill").style.width = `${progress * 100}%`;

  drawHand(hand, gesture.pinching ? "#ffdd00" : victory ? "#33dd66" : "#00aaff");
  $("hand-status").textContent = gesture.pinching ? "Pincement : je tourne le globe"
    : victory ? "Signe V : validation..." : "Main détectée";
}

async function startCamera() {
  const button = $("start-camera");
  button.disabled = true;
  let stream = null;
  try {
    $("hand-status").textContent = "Autorisez la webcam...";
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 480 } });
    video.srcObject = stream;
    await video.play();

    // ml5 lit les attributs width/height de la vidéo
    video.width = overlay.width = video.videoWidth;
    video.height = overlay.height = video.videoHeight;
    $("preview").style.display = "block";

    $("hand-status").textContent = "Chargement du modèle IA...";
    const handPose = await ml5.handPose({ maxHands: 1 });
    await handPose.ready;
    handPose.detectStart(video, onHands);

    button.style.display = "none";
    $("hand-status").textContent = "Montrez votre main à la caméra";
  } catch (error) {
    console.error(error);
    stream?.getTracks().forEach((track) => track.stop());
    $("preview").style.display = "none";
    $("hand-status").textContent = `Webcam ou IA indisponible : ${error.message}`;
    button.disabled = false;
  }
}

$("start-camera").addEventListener("click", startCamera);

newGame();
