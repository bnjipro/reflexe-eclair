// =====================================================
//  Réflexe Éclair ⚡ — mini-jeu de temps de réaction
//  Fichier organisé en parties :
//   1. Réglages        6. Déroulement du jeu
//   2. Sauvegarde      7. Fin de partie + graphique
//   3. Sons            8. Succès
//   4. Effets visuels  9. Écrans annexes
//   5. Écrans         10. Boutons et clavier
// =====================================================
"use strict";

// =====================================================
//  1. RÉGLAGES
// =====================================================
const MODES = {
  classique: { nom: "Classique", icone: "🎯", manches: 5 },
  survie:    { nom: "Survie",    icone: "🔥", manches: Infinity, limite: 400 },
  piege:     { nom: "Piège",     icone: "🧊", manches: 5 },
};

const DELAI_MIN = 2000;        // attente minimum avant le vert (ms)
const DELAI_MAX = 5000;        // attente maximum avant le vert (ms)
const DUREE_PIEGE = 1000;      // combien de temps l'écran bleu reste affiché (ms)
const CHANCE_PIEGE = 0.4;      // 40 % de chance d'avoir un piège (mode Piège)
const MANCHES_POUR_RECORD = 3; // il faut au moins 3 manches réussies pour un record de moyenne
const TEMPS_HUMAIN_MIN = 100;  // en dessous de 100 ms, c'est impossible : on a cliqué au hasard !

// Les rangs, du plus rapide au plus lent ("max" = moyenne à ne pas dépasser)
const RANGS = [
  { max: 250,      emoji: "⚡", nom: "Éclair",  couleur: "#ffe14d" },
  { max: 320,      emoji: "🐆", nom: "Guépard", couleur: "#ffb547" },
  { max: 420,      emoji: "🐇", nom: "Lapin",   couleur: "#ff9ecd" },
  { max: Infinity, emoji: "🐢", nom: "Tortue",  couleur: "#7bd389" },
];

// Raccourci pour récupérer un élément de la page par son id
const $ = (id) => document.getElementById(id);

// Nombre aléatoire entre min et max
const aleatoire = (min, max) => min + Math.random() * (max - min);

// L'utilisateur préfère-t-il moins d'animations ? (réglage de l'ordinateur)
const calme = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// =====================================================
//  2. SAUVEGARDE (localStorage)
//  Tout est rangé dans un seul objet, enregistré en JSON.
// =====================================================
const CLE_SAUVEGARDE = "reflexe-eclair-v2";

function chargerSauvegarde() {
  const defaut = {
    prenom: "",
    son: true,
    parties: 0,
    meilleurTemps: null,                                 // meilleur temps tous modes confondus
    records: { classique: null, survie: null, piege: null },
    succes: {},                                          // ex. { rapide300: true }
  };
  try {
    const texte = localStorage.getItem(CLE_SAUVEGARDE);
    if (texte) {
      const lu = JSON.parse(texte);
      return {
        ...defaut,
        ...lu,
        records: { ...defaut.records, ...lu.records },
        succes: { ...lu.succes },
      };
    }
    // Récupère le record de l'ancienne version du jeu, s'il existe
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
//  3. SONS (générés avec la Web Audio API, sans fichier)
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
  clic:    () => note(660, 0.07, { type: "triangle", volume: 0.12 }),
  bip:     () => note(520, 0.12, { type: "square", volume: 0.08 }),
  partez:  () => note(1046, 0.3, { type: "square", volume: 0.1 }),
  go:      () => note(880, 0.12, { type: "square", volume: 0.1 }),
  piege:   () => note(300, 0.3, { type: "sine", volume: 0.2, glisse: 900 }),
  rate:    () => note(200, 0.4, { type: "sawtooth", volume: 0.15, glisse: 70 }),
  // Plus on est rapide, plus le son est aigu !
  bravo: (temps) => {
    const base = temps < 250 ? 1046 : temps < 320 ? 880 : temps < 420 ? 740 : 587;
    note(base, 0.12, { type: "triangle" });
    note(base * 1.5, 0.2, { type: "triangle", delai: 0.08 });
  },
  fin:     () => melodie([523, 659, 784, 1046], 0.12, { type: "triangle" }),
  record:  () => melodie([523, 659, 784, 1046, 784, 1046, 1318], 0.1, { type: "square", volume: 0.09 }),
  succes:  () => melodie([880, 1175, 1568], 0.08, { type: "sine" }),
  tonnerre: () => note(90, 0.6, { type: "sawtooth", volume: 0.06, glisse: 40 }),
};

// =====================================================
//  4. EFFETS VISUELS : décor, éclairs, confettis, flash
// =====================================================
const canvasFond = $("fond");
const ctxFond = canvasFond.getContext("2d");
const canvasConfettis = $("confettis");
const ctxConfettis = canvasConfettis.getContext("2d");
let largeur = 0;
let hauteur = 0;

// Ajuste la taille des canvas à la fenêtre (net aussi sur les écrans "retina")
function redimensionner() {
  const ratio = window.devicePixelRatio || 1;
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
let prochainEclair = 1500;

// Fabrique un éclair : une ligne en zigzag qui descend, avec parfois une branche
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
  // Une branche qui part du milieu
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

  // Pas besoin de dessiner le décor pendant une partie (la zone colorée le cache)
  if (ecranActuel !== "ecran-jeu") {
    // Étincelles
    etincelles.forEach((e) => {
      e.y -= e.vitesse;
      if (e.y < -10) {
        e.y = hauteur + 10;
        e.x = Math.random() * largeur;
      }
      const brillance = 0.4 + 0.4 * Math.sin(temps / 500 + e.phase);
      ctxFond.globalAlpha = brillance;
      ctxFond.fillStyle = "#ffe98a";
      ctxFond.beginPath();
      ctxFond.arc(e.x, e.y, e.rayon, 0, Math.PI * 2);
      ctxFond.fill();
    });

    // Un nouvel éclair de temps en temps, seulement sur l'écran titre
    if (!calme && ecranActuel === "ecran-titre" && temps > prochainEclair) {
      creerEclair();
      flash();
      prochainEclair = temps + aleatoire(4000, 9000);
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
requestAnimationFrame(boucleFond);

// --- Flash blanc ---
function flash() {
  const element = $("flash");
  element.classList.remove("actif");
  void element.offsetWidth; // astuce : force le navigateur à relancer l'animation
  element.classList.add("actif");
}

// --- Confettis ---
let confettis = [];
let animationConfettis = null;
const COULEURS_CONFETTIS = ["#ffd23f", "#ff5fa2", "#3ec5ff", "#6dffa6", "#ffffff", "#ff8a3d"];

function lancerConfettis() {
  for (let i = 0; i < 180; i++) {
    confettis.push({
      x: largeur / 2 + aleatoire(-largeur * 0.15, largeur * 0.15),
      y: hauteur * 0.35,
      vx: aleatoire(-9, 9),
      vy: aleatoire(-17, -5),
      taille: aleatoire(6, 12),
      couleur: COULEURS_CONFETTIS[Math.floor(Math.random() * COULEURS_CONFETTIS.length)],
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
  // On enlève ceux qui sont tombés hors de l'écran
  confettis = confettis.filter((c) => c.y < hauteur + 30);

  if (confettis.length > 0) {
    animationConfettis = requestAnimationFrame(boucleConfettis);
  } else {
    animationConfettis = null;
    ctxConfettis.clearRect(0, 0, largeur, hauteur);
  }
}

// --- Secousse de l'écran (+ vibration du téléphone si possible) ---
function secouer(element) {
  if (!calme) {
    element.classList.remove("secousse");
    void element.offsetWidth;
    element.classList.add("secousse");
  }
  if (navigator.vibrate) navigator.vibrate([90, 50, 90]);
}

// --- Petit "pop" sur un texte ---
function pop(element) {
  element.classList.remove("pop");
  void element.offsetWidth;
  element.classList.add("pop");
}

// =====================================================
//  5. ÉCRANS
// =====================================================
let ecranActuel = "ecran-titre";

function afficherEcran(id) {
  document.querySelectorAll(".ecran").forEach((ecran) => {
    ecran.classList.toggle("actif", ecran.id === id);
  });
  ecranActuel = id;
  // Remonte en haut de l'écran (utile sur mobile)
  $(id).scrollTop = 0;
}

// =====================================================
//  6. DÉROULEMENT DU JEU
// =====================================================

// Éléments de l'écran de jeu
const zoneJeu = $("zone-jeu");
const infoMode = $("info-mode");
const infoManche = $("info-manche");
const messageJeu = $("message-jeu");
const detailJeu = $("detail-jeu");
const listeTemps = $("liste-temps");

let modeChoisi = "classique";
let partie = null;     // infos de la partie en cours
let etat = "repos";    // "compte", "attente", "piege", "go", "pause", "suspendu", "repos"
let heureDuVert = 0;   // moment exact où l'écran est devenu vert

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

// Change la couleur de la zone (compte, attente, go, piege, resultat, rate)
function changerCouleur(classe) {
  zoneJeu.className = "zone " + classe;
}

// Écrit le gros message et la petite ligne en dessous
function afficherMessage(gros, petit, avecPop = true) {
  messageJeu.textContent = gros;
  detailJeu.textContent = petit;
  if (avecPop) pop(messageJeu);
}

// Met à jour "Manche 2 / 5" ou "Série : 3"
function majInfoManche() {
  const numero = partie.manches.length + 1;
  if (partie.mode === "survie") {
    const reussies = partie.manches.filter((m) => m.echec === null).length;
    infoManche.textContent = "Série : " + reussies;
  } else {
    infoManche.textContent = "Manche " + Math.min(numero, MODES[partie.mode].manches) + " / " + MODES[partie.mode].manches;
  }
}

// --- Démarrer une partie ---
function demarrerPartie() {
  const champ = $("champ-prenom");
  const prenom = champ.value.trim();
  if (prenom === "") {
    champ.classList.remove("erreur");
    void champ.offsetWidth;
    champ.classList.add("erreur");
    champ.placeholder = "Écris ton prénom ici 🙂";
    champ.focus();
    sons.rate();
    return;
  }
  sauvegarde.prenom = prenom;
  sauver();
  sons.clic();

  // Nouvelle partie : tout à zéro
  annulerMinuteurs();
  partie = {
    mode: modeChoisi,
    prenom: prenom,
    manches: [],      // chaque manche : { temps: nombre ou null, echec: null / "tot" / "piege" / "anticipe" / "lent" }
    piegesVus: 0,     // nombre d'écrans bleus vus (mode Piège)
    piegesManche: 0,  // écrans bleus dans la manche en cours
  };
  listeTemps.innerHTML = "";
  infoMode.textContent = MODES[modeChoisi].icone + " " + MODES[modeChoisi].nom;
  majInfoManche();

  if (document.activeElement) document.activeElement.blur(); // évite qu'Espace "clique" un bouton
  afficherEcran("ecran-jeu");
  compteARebours(3);
}

// --- Compte à rebours 3, 2, 1, Partez ! ---
function compteARebours(nombre) {
  etat = "compte";
  changerCouleur("compte");
  if (nombre > 0) {
    afficherMessage(nombre, "Prépare-toi…");
    sons.bip();
    plusTard(() => compteARebours(nombre - 1), 800);
  } else {
    afficherMessage("Partez !", "");
    sons.partez();
    plusTard(lancerManche, 700);
  }
}

// --- Une nouvelle manche : rouge, puis vert (ou bleu en mode Piège) ---
function lancerManche() {
  etat = "attente";
  partie.piegesManche = 0;
  changerCouleur("attente");
  majInfoManche();
  const conseil = partie.mode === "piege" ? "Clique au VERT… mais jamais au BLEU !" : "Ne clique pas encore !";
  afficherMessage("Attends…", conseil, false);
  planifierSuite(aleatoire(DELAI_MIN, DELAI_MAX));
}

// Après le délai : soit un piège bleu, soit le vert
function planifierSuite(delai) {
  plusTard(() => {
    const piegePossible = partie.mode === "piege" && partie.piegesManche < 2;
    if (piegePossible && Math.random() < CHANCE_PIEGE) {
      montrerPiege();
    } else {
      passerAuVert();
    }
  }, delai);
}

// Écran bleu : il ne faut PAS cliquer !
function montrerPiege() {
  etat = "piege";
  partie.piegesManche++;
  partie.piegesVus++;
  changerCouleur("piege");
  afficherMessage("🚫 PIÈGE", "Ne clique surtout pas !");
  sons.piege();
  // Si on a résisté : retour au rouge, puis on attend encore un peu
  plusTard(() => {
    etat = "attente";
    changerCouleur("attente");
    afficherMessage("Attends…", "Bien résisté ! 😎", false);
    planifierSuite(aleatoire(1000, 2500));
  }, DUREE_PIEGE);
}

// L'écran devient vert : c'est le moment de cliquer !
function passerAuVert() {
  etat = "go";
  changerCouleur("go");
  afficherMessage("CLIQUE !", "", false);
  heureDuVert = performance.now();
  sons.go();
}

// --- Le joueur a cliqué, touché l'écran ou appuyé sur Espace ---
function reaction() {
  if (etat === "attente") {
    finManche(null, "tot");
  } else if (etat === "piege") {
    finManche(null, "piege");
  } else if (etat === "go") {
    finManche(Math.round(performance.now() - heureDuVert), null);
  } else if (etat === "suspendu") {
    lancerManche(); // reprise après une pause
  }
  // Dans les autres états (compte à rebours, entre deux manches), on ignore le clic
}

// Petit commentaire selon le temps
function commentaire(temps) {
  if (temps < 200) return "Incroyable ! 🤯";
  if (temps < 250) return "Foudroyant ! ⚡";
  if (temps < 320) return "Super rapide ! 🐆";
  if (temps < 420) return "Pas mal ! 🐇";
  return "Tu peux faire mieux ! 🐢";
}

// --- Fin d'une manche ---
function finManche(temps, echec) {
  annulerMinuteurs();
  etat = "pause";

  // Moins de 100 ms : personne n'est aussi rapide, c'est un clic "au hasard"
  if (echec === null && temps < TEMPS_HUMAIN_MIN) {
    echec = "anticipe";
  }
  // En Survie, un temps de 400 ms ou plus fait perdre
  if (echec === null && partie.mode === "survie" && temps >= MODES.survie.limite) {
    echec = "lent";
  }
  partie.manches.push({ temps: temps, echec: echec });

  // Affichage du résultat de la manche
  if (echec === "tot") {
    changerCouleur("rate");
    afficherMessage("Trop tôt ! 😅", "Manche ratée…");
  } else if (echec === "piege") {
    changerCouleur("rate");
    afficherMessage("Piégé ! 🙈", "Il ne fallait pas cliquer sur le bleu…");
  } else if (echec === "anticipe") {
    changerCouleur("rate");
    afficherMessage("Anticipé ! 🔮", temps + " ms : trop rapide pour être vrai, tu as deviné !");
  } else if (echec === "lent") {
    changerCouleur("rate");
    afficherMessage(temps + " ms", "Trop lent ! La limite est 400 ms 🐌");
  } else {
    changerCouleur("resultat");
    afficherMessage(temps + " ms", commentaire(temps));
    sons.bravo(temps);
  }
  if (echec !== null) {
    sons.rate();
    secouer($("ecran-jeu"));
  }

  // Étiquette dans la liste en bas
  const etiquette = document.createElement("li");
  const numero = partie.manches.length;
  if (temps === null) {
    etiquette.textContent = numero + ". ✗";
    etiquette.classList.add("rate");
  } else {
    etiquette.textContent = numero + ". " + temps + " ms";
    if (echec) etiquette.classList.add("rate");
  }
  listeTemps.appendChild(etiquette);
  // En Survie, la liste peut devenir longue : on ne garde que les 12 dernières
  while (listeTemps.children.length > 12) listeTemps.removeChild(listeTemps.firstChild);

  if (partie.mode === "survie") majInfoManche();

  // Partie terminée ?
  const terminee = partie.mode === "survie"
    ? echec !== null
    : partie.manches.length >= MODES[partie.mode].manches;

  if (terminee) {
    plusTard(finDePartie, 1600);
  } else {
    plusTard(lancerManche, 1300);
  }
}

// --- Quitter la partie en cours ---
function quitterPartie() {
  annulerMinuteurs();
  etat = "repos";
  partie = null;
  sons.clic();
  allerAuMenu();
}

// --- Si on change d'onglet pendant une manche, on met en pause ---
document.addEventListener("visibilitychange", () => {
  const enCours = ["compte", "attente", "piege", "go"].includes(etat);
  if (document.hidden && partie && enCours) {
    annulerMinuteurs();
    etat = "suspendu";
    changerCouleur("compte");
    afficherMessage("Pause ⏸️", "Clique ou appuie sur Espace pour reprendre", false);
  }
});

// =====================================================
//  7. FIN DE PARTIE + GRAPHIQUE
// =====================================================
let texteScore = ""; // texte à copier pour Teams

function trouverRang(moyenne) {
  if (moyenne === null) return RANGS[RANGS.length - 1];
  return RANGS.find((rang) => moyenne < rang.max);
}

// Affichage d'un record selon le mode
function texteRecord(mode, valeur) {
  if (valeur === null || valeur === undefined) return "–";
  if (mode === "survie") return valeur + (valeur > 1 ? " manches" : " manche");
  return valeur + " ms";
}

function finDePartie() {
  etat = "repos";
  const mode = partie.mode;
  const manches = partie.manches;

  // Les temps des manches réussies seulement
  const reussis = manches.filter((m) => m.echec === null).map((m) => m.temps);
  let moyenne = null;
  let meilleur = null;
  if (reussis.length > 0) {
    moyenne = Math.round(reussis.reduce((total, t) => total + t, 0) / reussis.length);
    meilleur = Math.min(...reussis);
  }

  // --- Statistiques générales ---
  sauvegarde.parties++;
  if (meilleur !== null && (sauvegarde.meilleurTemps === null || meilleur < sauvegarde.meilleurTemps)) {
    sauvegarde.meilleurTemps = meilleur;
  }

  // --- Record du mode ---
  // Survie : le plus de manches réussies. Autres modes : la plus petite moyenne.
  const ancienRecord = sauvegarde.records[mode];
  let recordBattu = false;
  if (mode === "survie") {
    if (reussis.length > 0 && (ancienRecord === null || reussis.length > ancienRecord)) {
      sauvegarde.records.survie = reussis.length;
      recordBattu = true;
    }
  } else if (reussis.length >= MANCHES_POUR_RECORD) {
    if (ancienRecord === null || moyenne < ancienRecord) {
      sauvegarde.records[mode] = moyenne;
      recordBattu = true;
    }
  }

  // --- Succès ---
  const nouveauxSucces = verifierSucces({ mode, manches, reussis, moyenne, meilleur, piegesVus: partie.piegesVus });
  sauver();

  // --- Rang ---
  const rang = trouverRang(moyenne);
  const ecranFin = $("ecran-fin");
  ecranFin.style.setProperty("--couleur-rang", rang.couleur);
  $("badge-emoji").textContent = rang.emoji;
  $("badge-nom").textContent = rang.nom;

  // Titre
  let titre;
  if (reussis.length === 0) titre = "Aïe, " + partie.prenom + "… 😬";
  else if (mode === "survie") titre = "Série de " + reussis.length + " !";
  else titre = "Bravo " + partie.prenom + " !";
  $("titre-fin").textContent = titre;

  // Conseil : combien de ms pour le rang suivant ?
  const index = RANGS.indexOf(rang);
  let conseil;
  if (moyenne === null) {
    conseil = "Aucune manche réussie… on retente ? 💪";
  } else if (index === 0) {
    conseil = "Le rang ultime ! Tu es plus rapide que la foudre ⚡";
  } else {
    const suivant = RANGS[index - 1];
    conseil = "Encore " + (moyenne - suivant.max + 1) + " ms à gagner pour devenir " + suivant.emoji + " " + suivant.nom + " !";
  }
  $("conseil").textContent = conseil;

  // Statistiques
  if (mode === "survie") {
    $("stat1-label").textContent = "Série";
    $("stat1").textContent = reussis.length;
    $("stat2-label").textContent = "Moyenne";
    $("stat2").textContent = moyenne !== null ? moyenne + " ms" : "–";
  } else {
    $("stat1-label").textContent = "Moyenne";
    $("stat1").textContent = moyenne !== null ? moyenne + " ms" : "–";
    $("stat2-label").textContent = "Meilleur temps";
    $("stat2").textContent = meilleur !== null ? meilleur + " ms" : "–";
  }
  // Dans la petite case, on écrit "9" plutôt que "9 manches" (le titre de la case suffit)
  const record = sauvegarde.records[mode];
  $("stat-record").textContent = mode === "survie" && record !== null ? record : texteRecord(mode, record);

  let messageRecord = "";
  if (recordBattu) {
    messageRecord = "🎉 Nouveau record ! 🎉";
  } else if (mode !== "survie" && reussis.length < MANCHES_POUR_RECORD) {
    messageRecord = "(Réussis au moins " + MANCHES_POUR_RECORD + " manches pour battre ton record)";
  }
  $("nouveau-record").textContent = messageRecord;
  $("nouveau-record").classList.toggle("indice", !recordBattu); // style plus discret pour l'indice
  $("message-copie").textContent = "";

  dessinerGraphique(manches, moyenne, mode);

  // --- Texte pour Teams ---
  const tempsListe = manches.map((m) => (m.temps === null ? "✗" : m.temps)).join(" · ");
  const lignes = [
    "⚡ Réflexe Éclair — " + partie.prenom,
    "Mode : " + MODES[mode].icone + " " + MODES[mode].nom,
    "Rang : " + rang.emoji + " " + rang.nom,
  ];
  if (mode === "survie") lignes.push("Série : " + reussis.length + " manche" + (reussis.length > 1 ? "s" : "") + " sous 400 ms");
  lignes.push("Moyenne : " + (moyenne !== null ? moyenne + " ms" : "–") + " · Meilleur : " + (meilleur !== null ? meilleur + " ms" : "–"));
  lignes.push("Mes temps : " + tempsListe);
  if (recordBattu) lignes.push("🎉 Nouveau record perso !");
  if (location.protocol.startsWith("http")) lignes.push("👉 Viens me battre : " + location.origin + location.pathname);
  texteScore = lignes.join("\n");

  // --- Affichage, avec effets ---
  ecranFin.classList.remove("ecran-fin-actif");
  void ecranFin.offsetWidth;
  ecranFin.classList.add("ecran-fin-actif"); // relance l'animation du badge
  afficherEcran("ecran-fin");

  if (recordBattu) {
    sons.record();
    flash();
    lancerConfettis();
  } else {
    sons.fin();
  }
  afficherNotifications(nouveauxSucces);
}

// Dessine le graphique en barres des temps de chaque manche (en SVG)
function dessinerGraphique(manches, moyenne, mode) {
  const L = 600;          // largeur du dessin
  const H = 200;          // hauteur de la zone des barres
  const haut = 24;        // place au-dessus pour les nombres
  const n = manches.length;
  const max = Math.max(500, ...manches.map((m) => m.temps || 0));
  const colonne = L / n;
  const largeurBarre = Math.min(70, colonne * 0.65);
  const avecNombres = n <= 12;
  const echelle = (t) => (t / max) * H;

  let svg = '<svg viewBox="0 -' + haut + " " + L + " " + (H + haut + 26) + '" role="img" aria-label="Graphique des temps">';

  // Lignes repères (250 ms = Éclair, 400 ms = limite Survie)
  const reperes = mode === "survie" ? [250, 400] : [250];
  reperes.forEach((valeur) => {
    const y = H - echelle(valeur);
    svg += '<line x1="0" x2="' + L + '" y1="' + y + '" y2="' + y + '" stroke="#ffffff55" stroke-dasharray="6 6"/>';
  });

  manches.forEach((m, i) => {
    const centre = colonne * i + colonne / 2;
    const x = centre - largeurBarre / 2;
    let couleur;
    let hauteurBarre;
    let etiquette;
    if (m.temps === null) {
      couleur = "#ff5a6e";
      hauteurBarre = 14;
      etiquette = "✗";
    } else {
      couleur = m.echec ? "#ff5a6e" : trouverRang(m.temps).couleur;
      hauteurBarre = Math.max(6, echelle(m.temps));
      etiquette = m.temps;
    }
    const y = H - hauteurBarre;
    svg += '<rect class="barre" style="animation-delay:' + (0.3 + i * 0.08) + 's" x="' + x + '" y="' + y +
      '" width="' + largeurBarre + '" height="' + hauteurBarre + '" rx="8" fill="' + couleur + '"/>';
    if (avecNombres) {
      svg += '<text x="' + centre + '" y="' + (y - 7) + '" fill="white" font-size="17" font-weight="800" text-anchor="middle">' + etiquette + "</text>";
    }
    if (n <= 20 || i % 5 === 4) {
      svg += '<text x="' + centre + '" y="' + (H + 20) + '" fill="#ffffffaa" font-size="14" text-anchor="middle">' + (i + 1) + "</text>";
    }
  });

  // Ligne de la moyenne
  if (moyenne !== null) {
    const y = H - echelle(moyenne);
    svg += '<line x1="0" x2="' + L + '" y1="' + y + '" y2="' + y + '" stroke="#ffd23f" stroke-width="3"/>';
  }

  svg += "</svg>";
  $("graphique").innerHTML = svg;

  // Légende sous le graphique
  let legende = "";
  if (moyenne !== null) legende += '<span class="leg-moyenne">━ moyenne ' + moyenne + " ms</span>";
  legende += "<span>┅ 250 ms (rang Éclair)</span>";
  if (mode === "survie") legende += "<span>┅ 400 ms (limite Survie)</span>";
  $("legende").innerHTML = legende;
}

// Copie le score dans le presse-papiers
function copierScore() {
  const message = $("message-copie");
  copierTexte(texteScore)
    .then(() => {
      message.textContent = "✅ Copié ! Colle-le dans Teams avec Ctrl+V (ou Cmd+V)";
      sons.succes();
    })
    .catch(() => {
      message.textContent = "😕 La copie n'a pas marché, réessaie.";
    });
}

// Copie un texte : méthode moderne, avec une méthode de secours pour les vieux navigateurs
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

// =====================================================
//  8. SUCCÈS À DÉBLOQUER
//  Chaque succès a un test : une fonction qui reçoit
//  les infos de la partie et répond vrai ou faux.
// =====================================================
const SUCCES = [
  { id: "debut",     icone: "👟", nom: "Premier pas",   desc: "Termine ta première partie",
    test: () => true },
  { id: "rapide300", icone: "🚀", nom: "Fusée",         desc: "Un temps sous 300 ms",
    test: (p) => p.meilleur !== null && p.meilleur < 300 },
  { id: "rapide200", icone: "💥", nom: "Supersonique",  desc: "Un temps sous 200 ms",
    test: (p) => p.meilleur !== null && p.meilleur < 200 },
  { id: "sansfaute", icone: "🎯", nom: "Sans faute",    desc: "Mode Classique : 5 manches sur 5",
    test: (p) => p.mode === "classique" && p.reussis.length === 5 },
  { id: "eclair",    icone: "⚡", nom: "Foudroyant",    desc: "Obtiens le rang Éclair (3 manches réussies min.)",
    test: (p) => p.reussis.length >= 3 && p.moyenne < 250 },
  { id: "survie5",   icone: "🔥", nom: "Survivant",     desc: "Mode Survie : 5 manches d'affilée",
    test: (p) => p.mode === "survie" && p.reussis.length >= 5 },
  { id: "survie15",  icone: "🦾", nom: "Increvable",    desc: "Mode Survie : 15 manches d'affilée",
    test: (p) => p.mode === "survie" && p.reussis.length >= 15 },
  { id: "lynx",      icone: "🦉", nom: "Œil de lynx",   desc: "Mode Piège : évite au moins 2 pièges sans te faire avoir",
    test: (p) => p.mode === "piege" && p.piegesVus >= 2 && !p.manches.some((m) => m.echec === "piege") },
  { id: "metronome", icone: "🎵", nom: "Métronome",     desc: "Mode Classique : 5 temps à moins de 60 ms d'écart",
    test: (p) => p.mode === "classique" && p.reussis.length === 5 &&
      Math.max(...p.reussis) - Math.min(...p.reussis) <= 60 },
  { id: "accro",     icone: "🎮", nom: "Accro",         desc: "Joue 10 parties",
    test: () => sauvegarde.parties >= 10 },
];

// Vérifie quels succès viennent d'être débloqués
function verifierSucces(infosPartie) {
  const nouveaux = [];
  SUCCES.forEach((succes) => {
    if (!sauvegarde.succes[succes.id] && succes.test(infosPartie)) {
      sauvegarde.succes[succes.id] = true;
      nouveaux.push(succes);
    }
  });
  return nouveaux;
}

// Affiche les succès débloqués, un par un, en bas de l'écran
function afficherNotifications(liste) {
  liste.forEach((succes, i) => {
    setTimeout(() => {
      const toast = document.createElement("div");
      toast.className = "toast";
      const icone = document.createElement("span");
      icone.className = "icone";
      icone.textContent = succes.icone;
      const texte = document.createElement("div");
      const petit = document.createElement("small");
      petit.textContent = "Succès débloqué !";
      const nom = document.createElement("b");
      nom.textContent = succes.nom;
      texte.append(petit, nom);
      toast.append(icone, texte);
      $("toasts").appendChild(toast);
      sons.succes();
      setTimeout(() => toast.remove(), 3400);
    }, 900 + i * 1200);
  });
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
    const texte = document.createElement("div");
    const nom = document.createElement("b");
    nom.textContent = succes.nom;
    const desc = document.createElement("small");
    desc.textContent = succes.desc;
    texte.append(nom, desc);
    carte.append(icone, texte);
    grille.appendChild(carte);
  });

  const total = nombreSucces();
  let resume = total + " / " + SUCCES.length + " débloqués";
  if (sauvegarde.meilleurTemps !== null) resume += " · Meilleur temps : " + sauvegarde.meilleurTemps + " ms";
  $("resume-succes").textContent = resume;
}

function nombreSucces() {
  return SUCCES.filter((succes) => sauvegarde.succes[succes.id]).length;
}

// =====================================================
//  9. ÉCRAN TITRE ET ÉCRANS ANNEXES
// =====================================================

// Met à jour les records affichés sur les cartes et le compteur de succès
function majEcranTitre() {
  document.querySelectorAll("[data-record]").forEach((element) => {
    const mode = element.dataset.record;
    const valeur = sauvegarde.records[mode];
    element.textContent = valeur === null ? "" : "🏆 Record : " + texteRecord(mode, valeur);
  });
  $("compteur-succes").textContent = nombreSucces() + "/" + SUCCES.length;
}

function choisirMode(mode) {
  modeChoisi = mode;
  document.querySelectorAll(".carte-mode").forEach((carte) => {
    const estChoisi = carte.dataset.mode === mode;
    carte.classList.toggle("choisi", estChoisi);
    carte.setAttribute("aria-pressed", estChoisi);
  });
}

function allerAuMenu() {
  majEcranTitre();
  afficherEcran("ecran-titre");
}

function majBoutonSon() {
  $("bouton-son").textContent = sauvegarde.son ? "🔊" : "🔇";
  $("bouton-son").setAttribute("aria-label", sauvegarde.son ? "Couper le son" : "Activer le son");
}

// =====================================================
//  10. BOUTONS ET CLAVIER
// =====================================================

// Cartes des modes
document.querySelectorAll(".carte-mode").forEach((carte) => {
  carte.addEventListener("click", () => {
    choisirMode(carte.dataset.mode);
    sons.clic();
  });
});

$("bouton-jouer").addEventListener("click", demarrerPartie);

$("bouton-aide").addEventListener("click", () => {
  sons.clic();
  afficherEcran("ecran-aide");
});

$("bouton-succes").addEventListener("click", () => {
  sons.clic();
  remplirSucces();
  afficherEcran("ecran-succes");
});

document.querySelectorAll(".bouton-retour").forEach((bouton) => {
  bouton.addEventListener("click", () => {
    sons.clic();
    allerAuMenu();
  });
});

$("bouton-quitter").addEventListener("click", quitterPartie);
$("bouton-copier").addEventListener("click", copierScore);
$("bouton-rejouer").addEventListener("click", demarrerPartie);
$("bouton-menu").addEventListener("click", () => {
  sons.clic();
  allerAuMenu();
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
  const logo = $("logo");
  logo.classList.remove("zap");
  void logo.offsetWidth;
  logo.classList.add("zap");
  if (!calme) creerEclair();
  flash();
  sons.tonnerre();
});

// La zone de jeu : "pointerdown" marche pour la souris ET le tactile,
// et réagit dès qu'on appuie (plus rapide que "click")
zoneJeu.addEventListener("pointerdown", (evenement) => {
  if (evenement.pointerType === "mouse" && evenement.button !== 0) return; // clic gauche seulement
  evenement.preventDefault();
  reaction();
});

// Clavier
document.addEventListener("keydown", (evenement) => {
  // Espace pendant le jeu = réagir
  if (ecranActuel === "ecran-jeu" && (evenement.code === "Space" || evenement.key === " ")) {
    evenement.preventDefault(); // empêche la page de défiler
    if (!evenement.repeat) reaction(); // ignore la touche maintenue enfoncée
    return;
  }
  // Échap = quitter / retour au menu
  if (evenement.key === "Escape") {
    if (ecranActuel === "ecran-jeu") quitterPartie();
    else if (ecranActuel !== "ecran-titre") allerAuMenu();
    return;
  }
  // Entrée dans le champ prénom = Jouer
  if (evenement.key === "Enter" && document.activeElement === $("champ-prenom")) {
    demarrerPartie();
  }
});

// =====================================================
//  AU CHARGEMENT DE LA PAGE
// =====================================================
$("champ-prenom").value = sauvegarde.prenom;
majBoutonSon();
majEcranTitre();
