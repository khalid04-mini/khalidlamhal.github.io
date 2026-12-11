// Calculs du jeu, sans affichage (donc faciles à tester).

export const CITIES = [
  ["Paris", "France", 48.857, 2.352],
  ["Londres", "Royaume-Uni", 51.507, -0.128],
  ["Madrid", "Espagne", 40.417, -3.704],
  ["Rome", "Italie", 41.903, 12.496],
  ["Berlin", "Allemagne", 52.52, 13.405],
  ["Moscou", "Russie", 55.756, 37.617],
  ["Istanbul", "Turquie", 41.008, 28.978],
  ["Reykjavik", "Islande", 64.147, -21.942],
  ["Rabat", "Maroc", 34.021, -6.841],
  ["Alger", "Algérie", 36.754, 3.059],
  ["Le Caire", "Égypte", 30.044, 31.236],
  ["Dakar", "Sénégal", 14.716, -17.467],
  ["Nairobi", "Kenya", -1.292, 36.822],
  ["Le Cap", "Afrique du Sud", -33.925, 18.424],
  ["Dubaï", "Émirats arabes unis", 25.205, 55.271],
  ["New Delhi", "Inde", 28.614, 77.209],
  ["Bangkok", "Thaïlande", 13.756, 100.502],
  ["Pékin", "Chine", 39.904, 116.407],
  ["Tokyo", "Japon", 35.676, 139.65],
  ["Jakarta", "Indonésie", -6.209, 106.846],
  ["Sydney", "Australie", -33.869, 151.209],
  ["Auckland", "Nouvelle-Zélande", -36.848, 174.763],
  ["New York", "États-Unis", 40.713, -74.006],
  ["Los Angeles", "États-Unis", 34.052, -118.244],
  ["Montréal", "Canada", 45.502, -73.567],
  ["Mexico", "Mexique", 19.433, -99.133],
  ["La Havane", "Cuba", 23.113, -82.366],
  ["Lima", "Pérou", -12.046, -77.043],
  ["Rio de Janeiro", "Brésil", -22.907, -43.173],
  ["Buenos Aires", "Argentine", -34.604, -58.382],
].map(([name, country, lat, lon]) => ({ name, country, lat, lon }));

const EARTH_RADIUS_KM = 6371;
const toRad = (degrees) => (degrees * Math.PI) / 180;

// Distance à vol d'oiseau entre deux points {lat, lon} (formule de haversine).
export function distanceKm(a, b) {
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

// 1000 points si on est pile dessus, de moins en moins quand on s'éloigne.
export function points(km) {
  return Math.round(1000 * Math.exp(-km / 2000));
}

export function pickCities(count) {
  const pool = [...CITIES];
  const picked = [];
  while (picked.length < count) {
    picked.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  }
  return picked;
}

// ----- Reconnaissance des gestes à partir des 21 points de la main -----

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Un doigt est tendu si son bout est plus loin du poignet que son articulation.
const extended = (hand, tip, joint) =>
  dist(hand[0], hand[tip]) > dist(hand[0], hand[joint]) * 1.15;

// Écart pouce-index, rapporté à la taille de la paume (indépendant de la distance à la caméra).
export function pinchRatio(hand) {
  return dist(hand[4], hand[8]) / dist(hand[0], hand[9]);
}

// Signe "V" : index et majeur tendus, annulaire et auriculaire repliés.
export function isVictory(hand) {
  return extended(hand, 8, 6) && extended(hand, 12, 10) &&
    !extended(hand, 16, 14) && !extended(hand, 20, 18);
}
