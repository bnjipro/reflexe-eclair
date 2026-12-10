// =====================================================
//  Réflexe Éclair ⚡ — LE CŒUR DU JEU
//
//  Ce fichier contient ce qui est commun à tous les jeux.
//  Les autres fichiers ajoutent chacun une partie :
//   - progression.js : XP, niveaux, avatars, thèmes, profil
//   - defi.js        : le défi du jour
//   - reflexe.js     : Classique, Survie, Piège
//   - minijeux.js    : Couleur piège, Chasse aux cibles, Mémoire flash
//   - duel.js        : le duel jusqu'à 4 joueurs
//
//  Sommaire de ce fichier :
//   1. Réglages et liste des jeux    7. Fin de partie (commune)
//   2. Hasard                        8. Graphique
//   3. Sauvegarde                    9. Copier pour Teams
//   4. Sons                         10. Succès et notifications
//   5. Effets visuels               11. Écran titre et menus
//   6. Écrans, minuteurs, décompte  12. Clavier, démarrage, PWA
// =====================================================
"use strict";

// =====================================================
//  1. RÉGLAGES ET LISTE DES JEUX
// =====================================================

// Les rangs, du meilleur au moins bon (les mêmes pour tous les jeux)
const RANGS = [
  { emoji: "⚡", nom: "Éclair",  couleur: "#ffe14d" },
  { emoji: "🐆", nom: "Guépard", couleur: "#ffb547" },
  { emoji: "🐇", nom: "Lapin",   couleur: "#ff9ecd" },
  { emoji: "🐢", nom: "Tortue",  couleur: "#7bd389" },
];

// Affiche des millisecondes en secondes : 12345 → "12,3 s"
const secondes = (ms) => (ms / 1000).toFixed(1).replace(".", ",") + " s";
const pluriel = (n, mot) => n + " " + mot + (n > 1 ? "s" : "");

// La liste de tous les jeux solo.
//  - rang.sens "bas"  : plus la valeur est petite, mieux c'est (des ms)
//    rang.sens "haut" : plus la valeur est grande, mieux c'est (des points)
//  - rang.seuils : valeurs à atteindre pour [Éclair, Guépard, Lapin]
//  - record.sens : pareil, pour le record
const JEUX = {
  classique: {
    nom: "Classique", icone: "🎯", desc: "5 manches, vise la meilleure moyenne",
    regle: "Clique dès que l'écran devient VERT !",
    rang: { sens: "bas", seuils: [250, 320, 420] }, record: { sens: "bas" },
    format: (v) => v + " ms", ecart: (d) => d + " ms à gagner",
  },
  survie: {
    nom: "Survie", icone: "🔥", desc: "Continue tant que tu restes sous 400 ms",
    regle: "Reste sous 400 ms le plus longtemps possible !",
    rang: { sens: "bas", seuils: [250, 320, 420] }, record: { sens: "haut" },
    format: (v) => v + " ms", ecart: (d) => d + " ms à gagner",
    formatRecord: (v) => pluriel(v, "manche"),
  },
  piege: {
    nom: "Piège", icone: "🧊", desc: "Si l'écran devient bleu, ne clique PAS !",
    regle: "Clique au VERT… mais jamais au BLEU !",
    rang: { sens: "bas", seuils: [250, 320, 420] }, record: { sens: "bas" },
    format: (v) => v + " ms", ecart: (d) => d + " ms à gagner",
  },
  couleur: {
    nom: "Couleur piège", icone: "🌈", desc: "Clique si le mot ET sa couleur correspondent",
    regle: "Clique seulement si le mot ET sa couleur correspondent !",
    rang: { sens: "haut", seuils: [2000, 1800, 1500] }, record: { sens: "haut" },
    format: (v) => v + " pts", ecart: (d) => pluriel(d, "point") + " de plus",
  },
  cibles: {
    nom: "Chasse aux cibles", icone: "🏹", desc: "Touche 20 cibles le plus vite possible",
    regle: "Touche les 20 cibles le plus vite possible !",
    rang: { sens: "bas", seuils: [11000, 14000, 18000] }, record: { sens: "bas" },
    format: (v) => secondes(v), ecart: (d) => secondes(d) + " à gagner",
  },
  memoire: {
    nom: "Mémoire flash", icone: "🧠", desc: "Retiens une suite de couleurs qui s'allonge",
    regle: "Regarde la suite de couleurs, puis refais-la !",
    rang: { sens: "haut", seuils: [12, 9, 6] }, record: { sens: "haut" },
    format: (v) => "suite de " + v, ecart: (d) => pluriel(d, "couleur") + " de plus",
    formatRecord: (v) => pluriel(v, "couleur"),
  },
};

// L'ordre des cartes sur l'écran titre
const ORDRE_JEUX = ["classique", "survie", "piege", "couleur", "cibles", "memoire"];

// Raccourci pour récupérer un élément de la page par son id
const $ = (id) => document.getElementById(id);

// Nombre aléatoire entre min et max (pour le décor uniquement)
const aleatoire = (min, max) => min + Math.random() * (max - min);

// L'utilisateur préfère-t-il moins d'animations ? (réglage de l'appareil)
const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// Adresse du jeu (pour "Viens me battre")
const URL_JEU = location.protocol.startsWith("http") ? location.origin + location.pathname : "";

// Trouve le rang qui correspond à une valeur dans un jeu
function rangPour(jeu, valeur) {
  if (valeur === null || valeur === undefined) return RANGS[3];
  const { sens, seuils } = JEUX[jeu].rang;
  for (let i = 0; i < seuils.length; i++) {
    if (sens === "bas" ? valeur < seuils[i] : valeur >= seuils[i]) return RANGS[i];
  }
  return RANGS[3];
}

// Écrit un record joliment
function texteRecord(jeu, valeur) {
  if (valeur === null || valeur === undefined) return "–";
  const j = JEUX[jeu];
  return j.formatRecord ? j.formatRecord(valeur) : j.format(valeur);
}

// =====================================================
//  2. HASARD
//  Les jeux utilisent hasard() au lieu de Math.random().
//  Pour le défi du jour, on le remplace par un hasard "à graine" :
//  la même graine donne toujours la même suite de nombres,
//  donc tout le monde a exactement le même défi !
// =====================================================
let hasard = Math.random;
let graineActuelle = null; // null = partie normale

const aleatoireJeu = (min, max) => min + hasard() * (max - min);

// Générateur "mulberry32" : petit, rapide et toujours pareil pour une même graine
function creerHasard(graine) {
  let a = graine >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Transforme un texte (ex. une date) en nombre
function graineTexte(texte) {
  let h = 2166136261;
  for (const lettre of texte) {
    h ^= lettre.codePointAt(0);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

// Au début de chaque manche, on repart d'une graine précise (défi seulement).
// Ainsi, même si un joueur rate une manche, la suivante reste identique pour tous.
function reglerHasard(numero) {
  if (graineActuelle !== null) hasard = creerHasard(graineActuelle + numero * 7919);
}

// Mélange un tableau (avec le hasard du jeu)
function melanger(tableau) {
  for (let i = tableau.length - 1; i > 0; i--) {
    const j = Math.floor(hasard() * (i + 1));
    [tableau[i], tableau[j]] = [tableau[j], tableau[i]];
  }
  return tableau;
}

// =====================================================
//  3. SAUVEGARDE (localStorage)
//  Tout est rangé dans un seul objet, enregistré en JSON.
// =====================================================
const CLE_SAUVEGARDE = "reflexe-eclair-v2";
const VERSION_SAUVEGARDE = 3;

function chargerSauvegarde() {
  const defaut = {
    version: VERSION_SAUVEGARDE,
    prenom: "",
    son: false,              // mode discret : son coupé par défaut
    parties: 0,
    meilleurTemps: null,     // meilleur temps de réaction, tous modes confondus
    records: { classique: null, survie: null, piege: null, couleur: null, cibles: null, memoire: null },
    succes: {},              // ex. { rapide300: true }
    joues: {},               // les jeux déjà essayés, ex. { cibles: true }
    xp: 0,
    avatar: "🙂",
    theme: "nuit",
    dernierRapide: null,     // dernier jeu de la partie rapide
    defi: { dernierJour: null, serie: 0, meilleureSerie: 0, meilleur: null, jourMeilleur: null },
    duel: { nombre: 4, noms: ["", "", "", ""], couleurs: [0, 1, 2, 3] },
  };
  try {
    const texte = localStorage.getItem(CLE_SAUVEGARDE);
    if (texte) {
      const lu = JSON.parse(texte);
      const s = {
        ...defaut,
        ...lu,
        records: { ...defaut.records, ...lu.records },
        succes: { ...lu.succes },
        joues: { ...lu.joues },
        defi: { ...defaut.defi, ...lu.defi },
        duel: { ...defaut.duel, ...lu.duel },
      };
      // Mise à jour d'une ancienne sauvegarde : on passe en mode discret
      if (!lu.version || lu.version < 3) s.son = false;
      s.version = VERSION_SAUVEGARDE;
      return s;
    }
    // Récupère le record de la toute première version du jeu, s'il existe
    const ancien = Number(localStorage.getItem("reflexe-eclair-record"));
    if (ancien > 0) defaut.meilleurTemps = ancien;
  } catch (erreur) {
    // localStorage indisponible (navigation privée…) : on joue sans sauvegarde
  }
  return defaut;
}

function sauver() {
  try {
    localStorage.setItem(CLE_SAUVEGARDE, JSON.stringify(sauvegarde));
  } catch (erreur) {
    // tant pis, la partie continue
  }
}

const sauvegarde = chargerSauvegarde();

// =====================================================
//  4. SONS (générés avec la Web Audio API, sans fichier)
// =====================================================
let audio = null;

// Joue une note : fréquence (Hz), durée (s) et quelques options
function note(frequence, duree, options = {}) {
  if (!sauvegarde.son) return;
  const { type = "sine", volume = 0.18, delai = 0, glisse = null } = options;
  try {
    // Le moteur audio se crée au premier son (les navigateurs l'exigent après un clic)
    if (!audio) audio = new (window.AudioContext || window.webkitAudioContext)();
    if (audio.state === "suspended") audio.resume();

    const debut = audio.currentTime + delai;
    const oscillateur = audio.createOscillator(); // fabrique le son
    const gain = audio.createGain();              // règle le volume

    oscillateur.type = type;
    oscillateur.frequency.setValueAtTime(frequence, debut);
    if (glisse) oscillateur.frequency.exponentialRampToValueAtTime(glisse, debut + duree);

    // Le volume monte très vite puis redescend doucement (pas de "clac")
    gain.gain.setValueAtTime(0.0001, debut);
    gain.gain.exponentialRampToValueAtTime(volume, debut + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, debut + duree);

    oscillateur.connect(gain);
    gain.connect(audio.destination);
    oscillateur.start(debut);
    oscillateur.stop(debut + duree + 0.05);
  } catch (erreur) {
    // pas de son disponible : pas grave
  }
}

// Joue plusieurs notes à la suite (une petite mélodie)
function melodie(frequences, ecart, options) {
  frequences.forEach((f, i) => note(f, 0.22, { ...options, delai: i * ecart }));
}

const sons = {
  clic:      () => note(660, 0.07, { type: "triangle", volume: 0.12 }),
  bip:       () => note(520, 0.12, { type: "square", volume: 0.08 }),
  partez:    () => note(1046, 0.3, { type: "square", volume: 0.1 }),
  go:        () => note(880, 0.12, { type: "square", volume: 0.1 }),
  piege:     () => note(300, 0.3, { type: "sine", volume: 0.2, glisse: 900 }),
  rate:      () => note(200, 0.4, { type: "sawtooth", volume: 0.15, glisse: 70 }),
  petitRate: () => note(160, 0.15, { type: "sawtooth", volume: 0.08 }),
  // Plus on est rapide, plus le son est aigu !
  bravo: (temps) => {
    const base = temps < 250 ? 1046 : temps < 320 ? 880 : temps < 420 ? 740 : 587;
    note(base, 0.12, { type: "triangle" });
    note(base * 1.5, 0.2, { type: "triangle", delai: 0.08 });
  },
  touche:    (n) => note(500 + n * 40, 0.08, { type: "triangle", volume: 0.12 }),
  fin:       () => melodie([523, 659, 784, 1046], 0.12, { type: "triangle" }),
  record:    () => melodie([523, 659, 784, 1046, 784, 1046, 1318], 0.1, { type: "square", volume: 0.09 }),
  succes:    () => melodie([880, 1175, 1568], 0.08, { type: "sine" }),
  niveau:    () => melodie([392, 523, 659, 784, 1046], 0.09, { type: "triangle", volume: 0.15 }),
  tonnerre:  () => note(90, 0.6, { type: "sawtooth", volume: 0.06, glisse: 40 }),
};

// =====================================================
//  5. EFFETS VISUELS : décor, éclairs, confettis, flash
// =====================================================
const canvasFond = $("fond");
const ctxFond = canvasFond.getContext("2d");
const canvasConfettis = $("confettis");
const ctxConfettis = canvasConfettis.getContext("2d");
let largeur = 0;
let hauteur = 0;
let couleurParticules = "#ffe98a"; // changée par le thème choisi

// Ajuste la taille des canvas à la fenêtre (net aussi sur les écrans "retina")
function redimensionner() {
  const ratio = Math.min(window.devicePixelRatio || 1, 2);
  largeur = window.innerWidth;
  hauteur = window.innerHeight;
  [canvasFond, canvasConfettis].forEach((canvas) => {
    canvas.width = largeur * ratio;
    canvas.height = hauteur * ratio;
    canvas.getContext("2d").setTransform(ratio, 0, 0, ratio, 0, 0);
  });
}
window.addEventListener("resize", redimensionner);
redimensionner();

// --- Petites étincelles qui flottent dans le fond ---
const etincelles = [];
for (let i = 0; i < (calme ? 15 : 45); i++) {
  etincelles.push({
    x: Math.random() * largeur,
    y: Math.random() * hauteur,
    rayon: aleatoire(1, 3),
    vitesse: aleatoire(0.2, 0.8),
    phase: Math.random() * Math.PI * 2,
  });
}

// --- Éclairs dessinés dans le fond (sur l'écran titre) ---
let eclairs = [];
let prochainEclair = 2500;

// Fabrique un éclair : une ligne en zigzag qui descend, avec une branche
function creerEclair() {
  const points = [];
  let x = aleatoire(largeur * 0.1, largeur * 0.9);
  let y = 0;
  points.push([x, y]);
  while (y < hauteur * aleatoire(0.45, 0.8)) {
    x += aleatoire(-45, 45);
    y += aleatoire(20, 50);
    points.push([x, y]);
  }
  const milieu = points[Math.floor(points.length / 2)];
  const branche = [milieu];
  let bx = milieu[0];
  let by = milieu[1];
  for (let i = 0; i < 5; i++) {
    bx += aleatoire(-10, 50) * (Math.random() < 0.5 ? -1 : 1);
    by += aleatoire(15, 35);
    branche.push([bx, by]);
  }
  eclairs.push({ points, branche, opacite: 1 });
}

function dessinerLigne(ctx, points) {
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  points.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.stroke();
}

// La boucle d'animation du décor (environ 60 fois par seconde)
function boucleFond(temps) {
  ctxFond.clearRect(0, 0, largeur, hauteur);

  // Pendant un jeu en plein écran, le décor est caché : on ne dessine rien
  const ecran = $(ecranActuel);
  if (!ecran || !ecran.classList.contains("plein")) {
    etincelles.forEach((e) => {
      e.y -= e.vitesse;
      if (e.y < -10) {
        e.y = hauteur + 10;
        e.x = Math.random() * largeur;
      }
      ctxFond.globalAlpha = 0.4 + 0.4 * Math.sin(temps / 500 + e.phase);
      ctxFond.fillStyle = couleurParticules;
      ctxFond.beginPath();
      ctxFond.arc(e.x, e.y, e.rayon, 0, Math.PI * 2);
      ctxFond.fill();
    });

    // Un nouvel éclair de temps en temps, seulement sur l'écran titre
    if (!calme && ecranActuel === "ecran-titre" && temps > prochainEclair) {
      creerEclair();
      flash();
      prochainEclair = temps + aleatoire(5000, 10000);
    }

    // Dessin des éclairs, qui s'effacent petit à petit
    eclairs.forEach((eclair) => {
      ctxFond.globalAlpha = eclair.opacite;
      ctxFond.lineJoin = "round";
      ctxFond.strokeStyle = "#ffd23f";
      ctxFond.lineWidth = 7;
      dessinerLigne(ctxFond, eclair.points);
      ctxFond.lineWidth = 4;
      dessinerLigne(ctxFond, eclair.branche);
      ctxFond.strokeStyle = "#ffffff";
      ctxFond.lineWidth = 2.5;
      dessinerLigne(ctxFond, eclair.points);
      eclair.opacite -= 0.03;
    });
    eclairs = eclairs.filter((eclair) => eclair.opacite > 0);
    ctxFond.globalAlpha = 1;
  }

  requestAnimationFrame(boucleFond);
}

// --- Flash blanc ---
function flash() {
  relancerAnimation($("flash"), "actif");
}

// --- Confettis ---
let confettis = [];
let animationConfettis = null;
const COULEURS_CONFETTIS = ["#ffd23f", "#ff5fa2", "#3ec5ff", "#6dffa6", "#ffffff", "#ff8a3d"];

function lancerConfettis(couleurs = COULEURS_CONFETTIS) {
  const nombre = calme ? 60 : 180;
  for (let i = 0; i < nombre; i++) {
    confettis.push({
      x: largeur / 2 + aleatoire(-largeur * 0.15, largeur * 0.15),
      y: hauteur * 0.35,
      vx: aleatoire(-9, 9),
      vy: aleatoire(-17, -5),
      taille: aleatoire(6, 12),
      couleur: couleurs[Math.floor(Math.random() * couleurs.length)],
      angle: Math.random() * Math.PI,
      rotation: aleatoire(-0.3, 0.3),
    });
  }
  if (!animationConfettis) animationConfettis = requestAnimationFrame(boucleConfettis);
}

function boucleConfettis() {
  ctxConfettis.clearRect(0, 0, largeur, hauteur);
  confettis.forEach((c) => {
    c.vy += 0.35;   // gravité
    c.vx *= 0.99;   // frottement de l'air
    c.x += c.vx;
    c.y += c.vy;
    c.angle += c.rotation;
    ctxConfettis.save();
    ctxConfettis.translate(c.x, c.y);
    ctxConfettis.rotate(c.angle);
    ctxConfettis.fillStyle = c.couleur;
    // cos(angle) donne l'effet de confetti qui tourne sur lui-même
    ctxConfettis.fillRect(-c.taille / 2, -c.taille / 4, c.taille, (c.taille / 2) * Math.cos(c.angle * 3));
    ctxConfettis.restore();
  });
  confettis = confettis.filter((c) => c.y < hauteur + 30);

  if (confettis.length > 0) {
    animationConfettis = requestAnimationFrame(boucleConfettis);
  } else {
    animationConfettis = null;
    ctxConfettis.clearRect(0, 0, largeur, hauteur);
  }
}

// --- Relance une animation CSS sur un élément ---
function relancerAnimation(element, classe) {
  element.classList.remove(classe);
  void element.offsetWidth; // astuce : force le navigateur à "oublier" l'animation
  element.classList.add(classe);
}

// --- Secousse de l'écran (+ vibration du téléphone si possible) ---
function secouer(element) {
  if (!calme) relancerAnimation(element, "secousse");
  if (navigator.vibrate) navigator.vibrate([90, 50, 90]);
}

// --- Petit "pop" sur un texte ---
function pop(element) {
  relancerAnimation(element, "pop");
}

// =====================================================
//  6. ÉCRANS, MINUTEURS, DÉCOMPTE
// =====================================================
let ecranActuel = "ecran-titre";

function afficherEcran(id) {
  document.querySelectorAll(".ecran").forEach((ecran) => {
    const actif = ecran.id === id;
    ecran.classList.toggle("actif", actif);
    ecran.setAttribute("aria-hidden", actif ? "false" : "true");
  });
  ecranActuel = id;
  // Pendant le duel, on cache le bouton son (un joueur pourrait le toucher par accident)
  document.body.classList.toggle("en-duel", id === "ecran-duel");
  const ecran = $(id);
  // Pendant un jeu, les notifications sont cachées (elles gêneraient)
  const enJeu = ecran.classList.contains("plein");
  document.body.classList.toggle("en-jeu", enJeu);
  if (enJeu) $("toasts").innerHTML = "";
  ecran.scrollTop = 0;
  // On place le "focus" sur le nouvel écran : utile au clavier et aux lecteurs d'écran,
  // et ça évite qu'Espace "clique" un bouton de l'écran précédent.
  ecran.focus({ preventScroll: true });
}

// --- Gestion des minuteurs ---
// On garde la liste de tous les setTimeout du jeu, pour pouvoir
// tout annuler d'un coup (si on quitte la partie, par exemple).
let minuteurs = [];

function plusTard(fonction, delai) {
  const id = setTimeout(() => {
    minuteurs = minuteurs.filter((m) => m !== id);
    fonction();
  }, delai);
  minuteurs.push(id);
}

function annulerMinuteurs() {
  minuteurs.forEach((id) => clearTimeout(id));
  minuteurs = [];
}

// --- Le jeu en cours ---
// Chaque jeu, quand il démarre, remplit cet objet :
//   touche(evenement) : ce qu'il fait quand on appuie sur une touche
//   nettoyer()        : ce qu'il faut ranger si on quitte en cours de route
let jeuEnCours = null;

// Quitter le jeu en cours (bouton ✕ ou touche Échap)
function quitterJeu() {
  annulerMinuteurs();
  cacherDecompte();
  if (jeuEnCours && jeuEnCours.nettoyer) jeuEnCours.nettoyer();
  jeuEnCours = null;
  graineActuelle = null;
  hasard = Math.random;
  sons.clic();
  allerAuMenu();
}

// --- Décompte 3, 2, 1, Partez ! (commun à tous les jeux) ---
function decompte(infos, suite) {
  const boite = $("compte");
  $("compte-titre").textContent = infos.titre || "";
  $("compte-regle").textContent = infos.regle || "";
  boite.classList.add("visible");
  let n = 3;
  const etape = () => {
    const nombre = $("compte-nombre");
    if (n > 0) {
      nombre.textContent = n;
      sons.bip();
      n--;
      pop(nombre);
      plusTard(etape, 800);
    } else {
      nombre.textContent = "Partez !";
      pop(nombre);
      sons.partez();
      plusTard(() => {
        cacherDecompte();
        suite();
      }, 550);
    }
  };
  etape();
}

function cacherDecompte() {
  $("compte").classList.remove("visible");
}

// --- Lancer un jeu solo ---
// options.defi = true pour jouer le défi du jour
function lancerJeu(jeu, options = {}) {
  // Il faut un prénom pour jouer (pour le score à partager)
  if (!sauvegarde.prenom) {
    demanderPrenom(() => lancerJeu(jeu, options));
    return;
  }
  sons.clic();
  annulerMinuteurs();

  // Défi du jour : hasard identique pour tout le monde
  if (options.defi) {
    graineActuelle = defiDuJour().graine;
    hasard = creerHasard(graineActuelle);
  } else {
    graineActuelle = null;
    hasard = Math.random;
  }

  const parametres = { defi: !!options.defi };
  if (jeu === "classique" || jeu === "survie" || jeu === "piege") demarrerReflexe(jeu, parametres);
  else if (jeu === "couleur") demarrerCouleur(parametres);
  else if (jeu === "cibles") demarrerCibles(parametres);
  else if (jeu === "memoire") demarrerMemoire(parametres);
}

// --- Partie rapide : un jeu court au hasard (jamais deux fois le même de suite) ---
const JEUX_RAPIDES = ["classique", "piege", "couleur", "cibles"];

function partieRapide() {
  const choix = JEUX_RAPIDES.filter((j) => j !== sauvegarde.dernierRapide);
  const jeu = choix[Math.floor(Math.random() * choix.length)];
  sauvegarde.dernierRapide = jeu;
  sauver();
  lancerJeu(jeu);
}

// =====================================================
//  7. FIN DE PARTIE (commune à tous les jeux solo)
//
//  Chaque jeu appelle terminerPartie(resultat) avec un objet :
//   jeu          : "classique", "couleur"…
//   titre        : ex. "Bravo Léa !"
//   valeurRang   : la valeur qui donne le rang (ms, points…) ou null
//   eligibleRang : false si la partie est trop courte pour compter
//   scoreRecord  : la valeur à comparer au record, ou null
//   indice       : petit message si le record ne pouvait pas compter
//   stats        : deux cases [{ label, valeur }, { label, valeur }]
//   graphique    : { titre, barres, moyenne, reperes, legende, max }
//   lignesTeams  : les lignes propres au jeu pour le texte à copier
//   infos        : détails utilisés par les succès
//   defi         : true si c'était le défi du jour
// =====================================================
let texteScore = "";      // texte à copier pour Teams
let relancer = null;      // ce que fait le bouton "Rejouer"

function terminerPartie(r) {
  annulerMinuteurs();
  jeuEnCours = null;
  graineActuelle = null;
  hasard = Math.random;

  const jeu = JEUX[r.jeu];
  relancer = () => lancerJeu(r.jeu, { defi: r.defi });

  // --- Statistiques générales ---
  sauvegarde.parties++;
  sauvegarde.joues[r.jeu] = true;
  const meilleur = r.infos && typeof r.infos.meilleur === "number" ? r.infos.meilleur : null;
  if (meilleur !== null && (sauvegarde.meilleurTemps === null || meilleur < sauvegarde.meilleurTemps)) {
    sauvegarde.meilleurTemps = meilleur;
  }

  // --- Record du jeu ---
  const ancienRecord = sauvegarde.records[r.jeu];
  let recordBattu = false;
  if (r.scoreRecord !== null && r.scoreRecord !== undefined) {
    const mieux = ancienRecord === null ||
      (jeu.record.sens === "bas" ? r.scoreRecord < ancienRecord : r.scoreRecord > ancienRecord);
    if (mieux) {
      sauvegarde.records[r.jeu] = r.scoreRecord;
      recordBattu = true;
    }
  }

  // --- Rang ---
  const rang = rangPour(r.jeu, r.valeurRang);

  // --- Défi du jour ---
  const infoDefi = r.defi ? enregistrerDefi(r) : null;

  // --- XP et succès ---
  const niveauAvant = infosNiveau(sauvegarde.xp);
  const gains = calculerGainsXp(r, rang, recordBattu, infoDefi);
  sauvegarde.xp += gains.reduce((total, g) => total + g.xp, 0);

  const infosSucces = { ...r.infos, jeu: r.jeu, rang, eligibleRang: r.eligibleRang !== false };
  const nouveauxSucces = verifierSuccesEtXp(infosSucces, gains);
  sauver();

  // --- Affichage ---
  const ecranFin = $("ecran-fin");
  ecranFin.style.setProperty("--couleur-rang", rang.couleur);
  $("badge-emoji").textContent = rang.emoji;
  $("badge-nom").textContent = rang.nom;
  $("titre-fin").textContent = r.titre;
  $("etiquette-defi").hidden = !r.defi;

  // Conseil : combien manque-t-il pour le rang suivant ?
  const index = RANGS.indexOf(rang);
  let conseil;
  if (r.valeurRang === null || r.valeurRang === undefined) {
    conseil = "Pas de score cette fois… on retente ? 💪";
  } else if (index === 0) {
    conseil = "Le rang ultime ! Tu es plus rapide que la foudre ⚡";
  } else {
    const suivant = RANGS[index - 1];
    const seuil = jeu.rang.seuils[index - 1];
    const ecart = jeu.rang.sens === "bas" ? r.valeurRang - seuil + 1 : seuil - r.valeurRang;
    conseil = "Encore " + jeu.ecart(ecart) + " pour devenir " + suivant.emoji + " " + suivant.nom + " !";
  }
  $("conseil").textContent = conseil;

  // Statistiques
  $("stat1-label").textContent = r.stats[0].label;
  $("stat1").textContent = r.stats[0].valeur;
  $("stat2-label").textContent = r.stats[1].label;
  $("stat2").textContent = r.stats[1].valeur;
  const record = sauvegarde.records[r.jeu];
  // En Survie / Mémoire, la case affiche juste le nombre (le titre "Record" suffit)
  $("stat-record").textContent = record === null ? "–" : jeu.formatRecord ? record : jeu.format(record);

  const messageRecord = $("nouveau-record");
  if (recordBattu) messageRecord.textContent = "🎉 Nouveau record ! 🎉";
  else messageRecord.textContent = r.indice || "";
  messageRecord.classList.toggle("indice", !recordBattu);
  $("message-copie").textContent = "";

  afficherXp(gains, niveauAvant);

  if (r.graphique) {
    $("bloc-graphique").hidden = false;
    $("graphique-titre").textContent = r.graphique.titre;
    dessinerGraphique(r.graphique);
  } else {
    $("bloc-graphique").hidden = true;
  }

  // --- Texte pour Teams ---
  const prenom = sauvegarde.prenom;
  const lignes = [];
  if (r.defi) {
    lignes.push("📅 Défi Réflexe Éclair du " + dateCourte() + " — " + prenom);
  } else {
    lignes.push("⚡ Réflexe Éclair — " + prenom + " (niveau " + infosNiveau(sauvegarde.xp).niveau + ")");
  }
  lignes.push("Jeu : " + jeu.icone + " " + jeu.nom);
  lignes.push("Rang : " + rang.emoji + " " + rang.nom);
  lignes.push(...r.lignesTeams);
  if (recordBattu) lignes.push("🎉 Nouveau record perso !");
  if (infoDefi) lignes.push("🔥 " + pluriel(infoDefi.serie, "jour") + " d'affilée");
  if (URL_JEU) lignes.push((r.defi ? "👉 À toi de jouer : " : "👉 Viens me battre : ") + URL_JEU);
  texteScore = lignes.join("\n");

  // --- Affichage, avec effets ---
  relancerAnimation(ecranFin, "ecran-fin-actif"); // relance l'animation du badge
  afficherEcran("ecran-fin");

  if (recordBattu) {
    sons.record();
    flash();
    lancerConfettis();
  } else {
    sons.fin();
  }
  nouveauxSucces.forEach((s) => notifier(s.icone, "Succès débloqué ! +" + XP_SUCCES + " XP", s.nom, true));
  annoncerNiveaux(niveauAvant.niveau, infosNiveau(sauvegarde.xp).niveau);
}

// Vérifie les succès, ajoute leurs XP, et recommence
// (car les XP gagnés peuvent débloquer un succès de niveau !)
function verifierSuccesEtXp(infos, gains) {
  const tous = [];
  for (let tour = 0; tour < 5; tour++) {
    const nouveaux = verifierSucces(infos);
    if (nouveaux.length === 0) break;
    tous.push(...nouveaux);
    sauvegarde.xp += nouveaux.length * XP_SUCCES;
  }
  if (gains && tous.length > 0) {
    gains.push({ label: tous.length + " succès", xp: tous.length * XP_SUCCES });
  }
  return tous;
}

// =====================================================
//  8. GRAPHIQUE EN BARRES (dessiné en SVG)
//  config.barres : [{ valeur (hauteur) ou null, etiquette, couleur }]
// =====================================================
function dessinerGraphique(config) {
  const L = 600;          // largeur du dessin
  const H = 200;          // hauteur de la zone des barres
  const haut = 24;        // place au-dessus pour les nombres
  const barres = config.barres;
  const n = Math.max(1, barres.length);
  const max = Math.max(config.max || 500, ...barres.map((b) => b.valeur || 0));
  const colonne = L / n;
  const largeurBarre = Math.min(70, colonne * 0.65);
  const avecNombres = n <= 12;
  const echelle = (v) => (v / max) * H;

  let svg = '<svg viewBox="0 -' + haut + " " + L + " " + (H + haut + 26) + '" role="img" aria-label="' + config.titre + '">';

  // Lignes repères en pointillés
  (config.reperes || []).forEach((valeur) => {
    const y = H - echelle(valeur);
    svg += '<line x1="0" x2="' + L + '" y1="' + y + '" y2="' + y + '" stroke="#ffffff55" stroke-dasharray="6 6"/>';
  });

  barres.forEach((b, i) => {
    const centre = colonne * i + colonne / 2;
    const x = centre - largeurBarre / 2;
    const hauteurBarre = b.valeur === null ? 14 : Math.max(6, echelle(b.valeur));
    const y = H - hauteurBarre;
    svg += '<rect class="barre" style="animation-delay:' + (0.3 + i * 0.05) + 's" x="' + x + '" y="' + y +
      '" width="' + largeurBarre + '" height="' + hauteurBarre + '" rx="' + Math.min(8, largeurBarre / 3) + '" fill="' + b.couleur + '"/>';
    if (avecNombres) {
      svg += '<text x="' + centre + '" y="' + (y - 7) + '" fill="white" font-size="17" font-weight="800" text-anchor="middle">' + b.etiquette + "</text>";
    }
    if (n <= 20 || i % 5 === 4) {
      svg += '<text x="' + centre + '" y="' + (H + 20) + '" fill="#ffffffaa" font-size="14" text-anchor="middle">' + (i + 1) + "</text>";
    }
  });

  // Ligne de la moyenne
  const avecMoyenne = config.moyenne !== null && config.moyenne !== undefined;
  if (avecMoyenne) {
    const y = H - echelle(config.moyenne);
    svg += '<line x1="0" x2="' + L + '" y1="' + y + '" y2="' + y + '" stroke="#ffd23f" stroke-width="3"/>';
  }

  svg += "</svg>";
  $("graphique").innerHTML = svg;
  $("legende").innerHTML = (config.legende || []).map((texte, i) =>
    "<span" + (i === 0 && avecMoyenne ? ' class="leg-moyenne"' : "") + ">" + texte + "</span>").join("");
}

// =====================================================
//  9. COPIER POUR TEAMS
// =====================================================

// Copie un texte : méthode moderne, avec une méthode de secours
function copierTexte(texte) {
  const secours = () => new Promise((ok, pasOk) => {
    const zone = document.createElement("textarea");
    zone.value = texte;
    zone.style.position = "fixed";
    zone.style.opacity = "0";
    document.body.appendChild(zone);
    zone.select();
    try {
      document.execCommand("copy") ? ok() : pasOk();
    } catch (erreur) {
      pasOk();
    }
    zone.remove();
  });
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(texte).catch(secours);
  }
  return secours();
}

// Copie un texte et affiche le résultat dans un paragraphe
function copierEtDire(texte, idMessage) {
  copierTexte(texte)
    .then(() => {
      $(idMessage).textContent = "✅ Copié ! Colle-le dans Teams avec Ctrl+V (ou Cmd+V)";
      sons.succes();
    })
    .catch(() => {
      $(idMessage).textContent = "😕 La copie n'a pas marché, réessaie.";
    });
}

// =====================================================
//  10. SUCCÈS ET NOTIFICATIONS
//  Chaque succès a un test : une fonction qui reçoit
//  les infos de la partie et répond vrai ou faux.
// =====================================================
const XP_SUCCES = 30;

const SUCCES = [
  { id: "debut",     icone: "👟", nom: "Premier pas",     desc: "Termine ta première partie",
    test: () => true },
  { id: "rapide300", icone: "🚀", nom: "Fusée",           desc: "Un temps de réaction sous 300 ms",
    test: (p) => typeof p.meilleur === "number" && p.meilleur < 300 },
  { id: "rapide200", icone: "💥", nom: "Supersonique",    desc: "Un temps de réaction sous 200 ms",
    test: (p) => typeof p.meilleur === "number" && p.meilleur < 200 },
  { id: "sansfaute", icone: "🎯", nom: "Sans faute",      desc: "Classique : 5 manches sur 5",
    test: (p) => p.jeu === "classique" && p.reussis.length === 5 },
  { id: "eclair",    icone: "⚡", nom: "Foudroyant",      desc: "Obtiens le rang Éclair dans n'importe quel jeu",
    test: (p) => p.eligibleRang && p.rang === RANGS[0] },
  { id: "survie5",   icone: "🔥", nom: "Survivant",       desc: "Survie : 5 manches d'affilée",
    test: (p) => p.jeu === "survie" && p.reussis.length >= 5 },
  { id: "survie15",  icone: "🦾", nom: "Increvable",      desc: "Survie : 15 manches d'affilée",
    test: (p) => p.jeu === "survie" && p.reussis.length >= 15 },
  { id: "lynx",      icone: "🦉", nom: "Œil de lynx",     desc: "Piège : évite au moins 2 pièges sans te faire avoir",
    test: (p) => p.jeu === "piege" && p.piegesVus >= 2 && !p.manches.some((m) => m.echec === "piege") },
  { id: "metronome", icone: "🎵", nom: "Métronome",       desc: "Classique : 5 temps à moins de 60 ms d'écart",
    test: (p) => p.jeu === "classique" && p.reussis.length === 5 &&
      Math.max(...p.reussis) - Math.min(...p.reussis) <= 60 },
  { id: "arcenciel", icone: "🌈", nom: "Arc-en-ciel",     desc: "Couleur piège : aucune erreur, aucun oubli",
    test: (p) => p.jeu === "couleur" && p.erreurs === 0 && p.oublis === 0 },
  { id: "chasseur",  icone: "🏹", nom: "Chasseur",        desc: "Chasse aux cibles : 20 cibles en moins de 15 s",
    test: (p) => p.jeu === "cibles" && p.total < 15000 },
  { id: "memoire10", icone: "🧠", nom: "Cerveau d'acier", desc: "Mémoire flash : retiens une suite de 10",
    test: (p) => p.jeu === "memoire" && p.suite >= 10 },
  { id: "explorateur", icone: "🧭", nom: "Touche-à-tout", desc: "Joue aux 6 jeux solo",
    test: () => ORDRE_JEUX.every((j) => sauvegarde.joues[j]) },
  { id: "duel4",     icone: "👥", nom: "Soirée jeux",     desc: "Termine un duel à 4 joueurs",
    test: (p) => p.jeu === "duel" && p.joueurs === 4 },
  { id: "defi3",     icone: "📅", nom: "Régulier",        desc: "Défi du jour : 3 jours d'affilée",
    test: () => serieDefi() >= 3 },
  { id: "defi7",     icone: "🗓️", nom: "Inarrêtable",     desc: "Défi du jour : 7 jours d'affilée",
    test: () => serieDefi() >= 7 },
  { id: "niveau5",   icone: "⭐", nom: "Étoile montante", desc: "Atteins le niveau 5",
    test: () => infosNiveau(sauvegarde.xp).niveau >= 5 },
  { id: "niveau10",  icone: "🌟", nom: "Légende",         desc: "Atteins le niveau 10",
    test: () => infosNiveau(sauvegarde.xp).niveau >= 10 },
  { id: "accro",     icone: "🎮", nom: "Accro",           desc: "Joue 25 parties",
    test: () => sauvegarde.parties >= 25 },
];

// Vérifie quels succès viennent d'être débloqués
function verifierSucces(infosPartie) {
  const nouveaux = [];
  SUCCES.forEach((succes) => {
    if (sauvegarde.succes[succes.id]) return;
    let reussi = false;
    try {
      reussi = succes.test(infosPartie);
    } catch (erreur) {
      reussi = false; // une info manque : ce succès n'est pas pour cette partie
    }
    if (reussi) {
      sauvegarde.succes[succes.id] = true;
      nouveaux.push(succes);
    }
  });
  return nouveaux;
}

function nombreSucces() {
  return SUCCES.filter((succes) => sauvegarde.succes[succes.id]).length;
}

// --- Notifications en haut de l'écran, une par une ---
let prochaineNotification = 0;

function notifier(icone, petit, titre, avecSon = false) {
  const maintenant = Date.now();
  const debut = Math.max(maintenant + 700, prochaineNotification);
  prochaineNotification = debut + 1100;
  setTimeout(() => {
    const toast = document.createElement("div");
    toast.className = "toast";
    const symbole = document.createElement("span");
    symbole.className = "icone";
    symbole.textContent = icone;
    symbole.setAttribute("aria-hidden", "true");
    const texte = document.createElement("div");
    const ligne1 = document.createElement("small");
    ligne1.textContent = petit;
    const ligne2 = document.createElement("b");
    ligne2.textContent = titre;
    texte.append(ligne1, ligne2);
    toast.append(symbole, texte);
    $("toasts").appendChild(toast);
    if (avecSon) sons.succes();
    setTimeout(() => toast.remove(), 3400);
  }, debut - maintenant);
}

// Remplit l'écran des succès
function remplirSucces() {
  const grille = $("grille-succes");
  grille.innerHTML = "";
  SUCCES.forEach((succes) => {
    const debloque = sauvegarde.succes[succes.id] === true;
    const carte = document.createElement("div");
    carte.className = "carte-succes" + (debloque ? "" : " verrouille");
    const icone = document.createElement("span");
    icone.className = "icone";
    icone.textContent = debloque ? succes.icone : "🔒";
    icone.setAttribute("aria-hidden", "true");
    const texte = document.createElement("div");
    const nom = document.createElement("b");
    nom.textContent = succes.nom;
    const desc = document.createElement("small");
    desc.textContent = (debloque ? "" : "À débloquer : ") + succes.desc;
    texte.append(nom, desc);
    carte.append(icone, texte);
    grille.appendChild(carte);
  });

  let resume = nombreSucces() + " / " + SUCCES.length + " débloqués";
  if (sauvegarde.meilleurTemps !== null) resume += " · Meilleur temps : " + sauvegarde.meilleurTemps + " ms";
  $("resume-succes").textContent = resume;
}

// =====================================================
//  11. ÉCRAN TITRE ET MENUS
// =====================================================

// Crée les cartes des jeux solo
function creerCartesJeux() {
  const grille = $("grille-jeux");
  ORDRE_JEUX.forEach((id) => {
    const jeu = JEUX[id];
    const carte = document.createElement("button");
    carte.className = "carte-mode";
    carte.dataset.jeu = id;
    const morceaux = [
      ["mode-icone", jeu.icone],
      ["mode-nom", jeu.nom],
      ["mode-desc", jeu.desc],
      ["mode-record", ""],
    ];
    morceaux.forEach(([classe, texte]) => {
      const span = document.createElement("span");
      span.className = classe;
      span.textContent = texte;
      if (classe === "mode-icone") span.setAttribute("aria-hidden", "true");
      carte.appendChild(span);
    });
    carte.addEventListener("click", () => lancerJeu(id));
    grille.appendChild(carte);
  });
}

// Met à jour tout ce qui change sur l'écran titre
function majEcranTitre() {
  document.querySelectorAll(".carte-mode").forEach((carte) => {
    const id = carte.dataset.jeu;
    const valeur = sauvegarde.records[id];
    carte.querySelector(".mode-record").textContent = valeur === null ? "" : "🏆 " + texteRecord(id, valeur);
  });
  $("compteur-succes").textContent = nombreSucces() + "/" + SUCCES.length;
  majPuceProfil();
  majCarteDefi();
}

function allerAuMenu() {
  majEcranTitre();
  afficherEcran("ecran-titre");
}

function majBoutonSon() {
  const bouton = $("bouton-son");
  bouton.textContent = sauvegarde.son ? "🔊" : "🔇";
  bouton.setAttribute("aria-pressed", sauvegarde.son ? "true" : "false");
  bouton.setAttribute("aria-label", sauvegarde.son ? "Couper le son" : "Activer le son");
}

// --- Boutons du menu ---
$("bouton-rapide").addEventListener("click", partieRapide);
$("carte-duel").addEventListener("click", () => {
  sons.clic();
  ouvrirReglagesDuel();
});

$("bouton-aide").addEventListener("click", () => {
  sons.clic();
  afficherEcran("ecran-aide");
});

$("bouton-succes").addEventListener("click", () => {
  sons.clic();
  remplirSucces();
  afficherEcran("ecran-succes");
});

document.querySelectorAll(".bouton-retour, .bouton-menu").forEach((bouton) => {
  bouton.addEventListener("click", () => {
    sons.clic();
    allerAuMenu();
  });
});

document.querySelectorAll(".bouton-quitter").forEach((bouton) => {
  bouton.addEventListener("click", quitterJeu);
});

$("bouton-copier").addEventListener("click", () => copierEtDire(texteScore, "message-copie"));
$("bouton-rejouer").addEventListener("click", () => {
  if (relancer) relancer();
});

$("bouton-son").addEventListener("click", () => {
  sauvegarde.son = !sauvegarde.son;
  sauver();
  majBoutonSon();
  sons.clic();
});

// Quand l'animation "zap" du logo est finie, on retire la classe (le logo se remet à flotter)
$("logo").addEventListener("animationend", (evenement) => {
  if (evenement.animationName === "zap") $("logo").classList.remove("zap");
});

// Un clic sur le logo fait tomber la foudre ⚡
$("logo").addEventListener("click", () => {
  relancerAnimation($("logo"), "zap");
  if (!calme) creerEclair();
  flash();
  sons.tonnerre();
});

// =====================================================
//  12. CLAVIER, DÉMARRAGE, APPLICATION INSTALLABLE
// =====================================================
document.addEventListener("keydown", (evenement) => {
  // Échap = quitter le jeu / revenir au menu
  if (evenement.key === "Escape") {
    if (jeuEnCours) quitterJeu();
    else if (ecranActuel !== "ecran-titre") allerAuMenu();
    return;
  }
  // Pendant un jeu, c'est le jeu qui s'occupe des touches
  if (jeuEnCours && jeuEnCours.touche) jeuEnCours.touche(evenement);
});

// --- Application installable : le bouton "Installer" ---
let demandeInstallation = null;
window.addEventListener("beforeinstallprompt", (evenement) => {
  evenement.preventDefault();          // on garde la demande pour plus tard
  demandeInstallation = evenement;
  $("bouton-installer").hidden = false;
});
$("bouton-installer").addEventListener("click", () => {
  if (!demandeInstallation) return;
  demandeInstallation.prompt();
  demandeInstallation.userChoice.finally(() => {
    demandeInstallation = null;
    $("bouton-installer").hidden = true;
  });
});
window.addEventListener("appinstalled", () => {
  $("bouton-installer").hidden = true;
  notifier("📲", "C'est fait !", "Jeu installé");
});

// --- Fonctionnement hors ligne (service worker) ---
const enLocal = location.hostname === "localhost" || location.hostname === "127.0.0.1";
if ("serviceWorker" in navigator && (location.protocol === "https:" || enLocal)) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {
      // pas grave : le jeu marche quand même en ligne
    });
  });
}

// --- Écran de chargement ---
function cacherChargement() {
  const ecran = $("chargement");
  if (!ecran || ecran.classList.contains("cache")) return;
  ecran.classList.add("cache");
  document.body.classList.add("pret"); // lance les animations du logo
  setTimeout(() => ecran.remove(), 600);
}

// --- Au démarrage (quand tous les fichiers sont chargés) ---
window.addEventListener("DOMContentLoaded", () => {
  creerCartesJeux();
  appliquerTheme(sauvegarde.theme);
  majBoutonSon();
  majEcranTitre();
  document.querySelectorAll(".ecran:not(.actif)").forEach((e) => e.setAttribute("aria-hidden", "true"));
  requestAnimationFrame(boucleFond);

  // On attend les polices (au plus 2,5 s), avec un petit délai pour l'animation
  const polices = document.fonts ? document.fonts.ready : Promise.resolve();
  const minimum = new Promise((ok) => setTimeout(ok, 500));
  const maximum = new Promise((ok) => setTimeout(ok, 2500));
  Promise.race([Promise.all([polices, minimum]), maximum]).then(cacherChargement);
});
