// =====================================================
//  Réflexe Éclair ⚡ — MINI-JEUX
//   A. Couleur piège      : cliquer seulement si le mot ET sa couleur vont ensemble
//   B. Chasse aux cibles  : toucher 20 cibles le plus vite possible
//   C. Mémoire flash      : retenir une suite de couleurs qui s'allonge
// =====================================================
"use strict";

// Couleurs partagées par Couleur piège et Mémoire flash
const COULEURS_JEU = [
  { nom: "ROUGE", hex: "#ff4d5e", symbole: "●" },
  { nom: "VERT",  hex: "#3ddc84", symbole: "▲" },
  { nom: "BLEU",  hex: "#4d8dff", symbole: "■" },
  { nom: "JAUNE", hex: "#ffd23f", symbole: "★" },
];

// =====================================================
//  A. COULEUR PIÈGE
// =====================================================
const COULEUR_NB_CARTES = 20;   // nombre de cartes
const COULEUR_NB_BONNES = 8;    // cartes où il faut cliquer
const COULEUR_DUREE_MAX = 1400; // temps pour répondre à la 1re carte (ms)
const COULEUR_DUREE_MIN = 1000; // … et à la dernière (ça accélère !)

let cp = null; // la partie de Couleur piège en cours

function demarrerCouleur(parametres) {
  reglerHasard(0);
  // On prépare les 20 cartes : exactement 8 "bonnes", mélangées
  const bonnes = melanger(Array.from({ length: COULEUR_NB_CARTES }, (_, i) => i < COULEUR_NB_BONNES));
  const cartes = bonnes.map((bonne) => {
    const mot = Math.floor(hasard() * 4);
    let couleur = mot;
    if (!bonne) {
      // Une autre couleur que celle du mot
      couleur = (mot + 1 + Math.floor(hasard() * 3)) % 4;
    }
    return { mot, couleur, bonne };
  });

  cp = { defi: parametres.defi, cartes, index: -1, points: 0, resultats: [], etat: "repos", debut: 0 };
  jeuEnCours = {
    touche: (e) => {
      if (e.code === "Space" || e.key === " " || e.key === "Enter") {
        e.preventDefault();
        if (!e.repeat) clicCouleur();
      }
    },
    nettoyer: () => { cp = null; },
  };

  $("couleur-points").textContent = "0 pts";
  $("couleur-carte").textContent = "Carte 1 / " + COULEUR_NB_CARTES;
  $("mot-couleur").textContent = "";
  $("retour-couleur").textContent = "";
  $("carte-couleur").className = "carte-couleur";
  afficherEcran("ecran-couleur");
  decompte({ titre: (parametres.defi ? "📅 Défi · " : "") + "🌈 Couleur piège", regle: JEUX.couleur.regle }, carteSuivante);
}

function carteSuivante() {
  cp.index++;
  if (cp.index >= COULEUR_NB_CARTES) {
    finCouleur();
    return;
  }
  const carte = cp.cartes[cp.index];
  const duree = Math.round(COULEUR_DUREE_MAX - (COULEUR_DUREE_MAX - COULEUR_DUREE_MIN) * (cp.index / (COULEUR_NB_CARTES - 1)));
  cp.etat = "carte";
  cp.duree = duree;

  const mot = $("mot-couleur");
  mot.textContent = COULEURS_JEU[carte.mot].nom;
  mot.style.color = COULEURS_JEU[carte.couleur].hex;
  $("carte-couleur").className = "carte-couleur";
  pop(mot);
  $("couleur-carte").textContent = "Carte " + (cp.index + 1) + " / " + COULEUR_NB_CARTES;
  $("retour-couleur").textContent = "";

  // La barre de temps qui se vide (animation CSS)
  const minuteur = $("minuteur-couleur");
  minuteur.style.transition = "none";
  minuteur.style.transform = "scaleX(1)";
  void minuteur.offsetWidth;
  minuteur.style.transition = "transform " + duree + "ms linear";
  minuteur.style.transform = "scaleX(0)";

  cp.debut = performance.now();
  plusTard(tempsEcouleCouleur, duree);
}

// Le joueur a cliqué
function clicCouleur() {
  if (!cp || cp.etat !== "carte") return;
  const temps = Math.round(performance.now() - cp.debut);
  const carte = cp.cartes[cp.index];
  if (carte.bonne) {
    // Bonne réponse : 100 points + un bonus de vitesse (jusqu'à 100)
    const points = 100 + Math.max(0, Math.min(100, Math.round((1200 - temps) / 8)));
    resoudreCarte("touche", temps, points, "+" + points + " ✅", "bien");
    sons.bravo(temps);
  } else {
    resoudreCarte("erreur", temps, -100, "Raté ! −100 ❌", "mal");
    sons.rate();
    secouer($("carte-couleur"));
  }
}

// Personne n'a cliqué à temps
function tempsEcouleCouleur() {
  if (!cp || cp.etat !== "carte") return;
  const carte = cp.cartes[cp.index];
  if (carte.bonne) {
    resoudreCarte("oubli", null, 0, "Trop tard ! Il fallait cliquer 😬", "mal");
    sons.petitRate();
  } else {
    resoudreCarte("ignore", null, 50, "+50 · Bien vu 👀", "bien");
    sons.touche(4);
  }
}

function resoudreCarte(type, temps, points, texte, classe) {
  annulerMinuteurs();
  cp.etat = "entre";
  cp.points += points;
  cp.resultats.push({ type, temps, points });
  $("couleur-points").textContent = Math.max(0, cp.points) + " pts";
  $("retour-couleur").textContent = texte;
  $("carte-couleur").className = "carte-couleur " + classe;
  // On fige la barre de temps
  const minuteur = $("minuteur-couleur");
  minuteur.style.transform = getComputedStyle(minuteur).transform;
  minuteur.style.transition = "none";
  plusTard(carteSuivante, 550);
}

$("zone-couleur").addEventListener("pointerdown", (e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  e.preventDefault();
  clicCouleur();
});

function finCouleur() {
  const r = cp.resultats;
  const points = Math.max(0, cp.points);
  const touches = r.filter((x) => x.type === "touche");
  const erreurs = r.filter((x) => x.type === "erreur").length;
  const oublis = r.filter((x) => x.type === "oubli").length;
  const bonnes = r.filter((x) => x.type === "touche" || x.type === "ignore").length;
  const moyenne = touches.length ? Math.round(touches.reduce((s, x) => s + x.temps, 0) / touches.length) : null;

  const barres = r.map((x) => {
    if (x.type === "touche") return { valeur: x.temps, etiquette: x.temps, couleur: "#3ddc84" };
    if (x.type === "ignore") return { valeur: null, etiquette: "✓", couleur: "#ffffff88" };
    return { valeur: null, etiquette: "✗", couleur: "#ff5a6e" };
  });

  terminerPartie({
    jeu: "couleur",
    defi: cp.defi,
    titre: erreurs + oublis === 0 ? "Parfait, " + sauvegarde.prenom + " ! 🌈" : "Bien joué " + sauvegarde.prenom + " !",
    valeurRang: points,
    scoreRecord: points,
    stats: [
      { label: "Points", valeur: points },
      { label: "Bonnes réponses", valeur: bonnes + " / " + COULEUR_NB_CARTES },
    ],
    graphique: {
      titre: "Tes cartes une par une (temps de clic en ms)",
      barres,
      moyenne,
      max: 1000,
      legende: (moyenne !== null ? ["━ clic moyen " + moyenne + " ms"] : []).concat(["✓ bien ignorée", "✗ erreur ou oubli"]),
    },
    lignesTeams: [
      "Score : " + points + " pts · " + bonnes + "/" + COULEUR_NB_CARTES + " bonnes réponses",
      "Erreurs : " + erreurs + " · Oublis : " + oublis,
    ],
    infos: { erreurs, oublis, points },
  });
  cp = null;
}

// =====================================================
//  B. CHASSE AUX CIBLES
// =====================================================
const CIBLES_NB = 20;
const CIBLES_PENALITE = 500; // un tir à côté coûte 0,5 s

let ch = null; // la partie de Chasse aux cibles en cours

function demarrerCibles(parametres) {
  reglerHasard(0);
  ch = { defi: parametres.defi, n: 0, debut: 0, dernier: 0, temps: [], rates: 0, actif: false, x: 50, y: 50 };
  jeuEnCours = {
    touche: null, // au clavier, la cible a le focus : Entrée la "clique" (géré plus bas)
    nettoyer: () => {
      if (ch) ch.actif = false;
      ch = null;
      $("cible").hidden = true;
    },
  };
  $("cibles-compteur").textContent = "Cible 0 / " + CIBLES_NB;
  $("cibles-chrono").textContent = "0,0 s";
  $("cible").hidden = true;
  afficherEcran("ecran-cibles");
  decompte({ titre: (parametres.defi ? "📅 Défi · " : "") + "🏹 Chasse aux cibles", regle: JEUX.cibles.regle }, () => {
    ch.actif = true;
    ch.debut = performance.now();
    ch.dernier = ch.debut;
    nouvelleCible();
    requestAnimationFrame(boucleChrono);
  });
}

// Le chronomètre en haut de l'écran
function boucleChrono() {
  if (!ch || !ch.actif) return;
  $("cibles-chrono").textContent = secondes(performance.now() - ch.debut + ch.rates * CIBLES_PENALITE);
  requestAnimationFrame(boucleChrono);
}

function nouvelleCible() {
  const cible = $("cible");
  // Nouvelle position, pas trop près de l'ancienne (en % de l'arène)
  let x;
  let y;
  let essais = 0;
  do {
    x = aleatoireJeu(8, 92);
    y = aleatoireJeu(8, 92);
    essais++;
  } while (Math.hypot(x - ch.x, y - ch.y) < 25 && essais < 10);
  ch.x = x;
  ch.y = y;
  cible.style.left = x + "%";
  cible.style.top = y + "%";
  cible.hidden = false;
  relancerAnimation(cible, "apparait");
  cible.focus({ preventScroll: true }); // pour jouer au clavier (Entrée)
}

function toucherCible() {
  if (!ch || !ch.actif) return;
  const maintenant = performance.now();
  ch.temps.push(Math.round(maintenant - ch.dernier));
  ch.dernier = maintenant;
  ch.n++;
  sons.touche(ch.n);
  explosion(ch.x, ch.y);
  $("cibles-compteur").textContent = "Cible " + ch.n + " / " + CIBLES_NB;
  if (ch.n >= CIBLES_NB) {
    ch.actif = false;
    $("cible").hidden = true;
    $("cibles-chrono").textContent = secondes(maintenant - ch.debut + ch.rates * CIBLES_PENALITE);
    plusTard(finCibles, 700);
  } else {
    nouvelleCible();
  }
}

// Petit cercle qui s'agrandit là où la cible a été touchée
function explosion(x, y) {
  const rond = document.createElement("span");
  rond.className = "explosion";
  rond.style.left = x + "%";
  rond.style.top = y + "%";
  $("arene").appendChild(rond);
  setTimeout(() => rond.remove(), 500);
}

// Texte "+0,5 s" qui s'envole là où on a raté
function texteVolant(clientX, clientY, texte) {
  const arene = $("arene").getBoundingClientRect();
  const bulle = document.createElement("span");
  bulle.className = "texte-volant";
  bulle.textContent = texte;
  bulle.style.left = clientX - arene.left + "px";
  bulle.style.top = clientY - arene.top + "px";
  $("arene").appendChild(bulle);
  setTimeout(() => bulle.remove(), 800);
}

$("cible").addEventListener("pointerdown", (e) => {
  e.preventDefault();
  e.stopPropagation(); // pour ne pas compter aussi un "tir à côté"
  toucherCible();
});
$("cible").addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") && !e.repeat) {
    e.preventDefault();
    toucherCible();
  }
});
$("arene").addEventListener("pointerdown", (e) => {
  if (!ch || !ch.actif) return;
  if (e.pointerType === "mouse" && e.button !== 0) return;
  e.preventDefault();
  ch.rates++;
  sons.petitRate();
  texteVolant(e.clientX, e.clientY, "+0,5 s");
  if (navigator.vibrate) navigator.vibrate(40);
  $("cible").focus({ preventScroll: true });
});

function finCibles() {
  const total = Math.round(ch.temps.reduce((s, t) => s + t, 0) + ch.rates * CIBLES_PENALITE);
  const parCible = Math.round(total / CIBLES_NB);
  const barres = ch.temps.map((t) => ({ valeur: t, etiquette: t, couleur: rangPour("cibles", t * CIBLES_NB).couleur }));

  terminerPartie({
    jeu: "cibles",
    defi: ch.defi,
    titre: "20 cibles en " + secondes(total) + " !",
    valeurRang: total,
    scoreRecord: total,
    indice: ch.rates > 0 ? "Tirs ratés : " + ch.rates + " (+" + secondes(ch.rates * CIBLES_PENALITE) + ")" : "",
    stats: [
      { label: "Temps total", valeur: secondes(total) },
      { label: "Par cible", valeur: parCible + " ms" },
    ],
    graphique: {
      titre: "Temps pour chaque cible (ms)",
      barres,
      moyenne: Math.round(ch.temps.reduce((s, t) => s + t, 0) / CIBLES_NB),
      max: 1000,
      legende: ["━ moyenne par cible", "Tirs ratés : " + ch.rates],
    },
    lignesTeams: ["Temps : " + secondes(total) + " pour 20 cibles (" + pluriel(ch.rates, "tir raté").replace("tir ratés", "tirs ratés") + ")"],
    infos: { total, rates: ch.rates },
  });
  ch = null;
}

// =====================================================
//  C. MÉMOIRE FLASH
// =====================================================
const MEMOIRE_DEPART = 3; // longueur de la première suite

let mf = null; // la partie de Mémoire flash en cours

// Crée les 4 boutons de couleur (une seule fois)
COULEURS_JEU.forEach((c, i) => {
  const pad = document.createElement("button");
  pad.className = "pad";
  pad.style.setProperty("--pad", c.hex);
  pad.innerHTML = '<span class="pad-symbole" aria-hidden="true"></span><small aria-hidden="true"></small>';
  pad.querySelector(".pad-symbole").textContent = c.symbole;
  pad.querySelector("small").textContent = i + 1;
  pad.setAttribute("aria-label", c.nom.toLowerCase() + ", touche " + (i + 1));
  pad.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    appuiMemoire(i);
  });
  $("pads").appendChild(pad);
});

// Note de musique de chaque couleur (do, mi, sol, do aigu)
const NOTES_PADS = [392, 494, 587, 784];

function demarrerMemoire(parametres) {
  reglerHasard(0);
  const suite = [];
  for (let i = 0; i < MEMOIRE_DEPART; i++) suite.push(Math.floor(hasard() * 4));
  mf = { defi: parametres.defi, suite, position: 0, etat: "repos", reussie: 0, temps: [], debutTour: 0 };
  jeuEnCours = {
    touche: (e) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 4 && !e.repeat) {
        e.preventDefault();
        appuiMemoire(n - 1);
      }
    },
    nettoyer: () => { mf = null; },
  };
  $("memoire-niveau").textContent = "Suite de " + MEMOIRE_DEPART;
  $("memoire-message").textContent = "Prépare-toi…";
  majPads(false);
  afficherEcran("ecran-memoire");
  decompte({ titre: (parametres.defi ? "📅 Défi · " : "") + "🧠 Mémoire flash", regle: JEUX.memoire.regle }, montrerSuite);
}

// Active ou désactive les boutons
function majPads(actifs) {
  $("pads").classList.toggle("actifs", actifs);
}

// Allume un bouton un court instant
function allumerPad(i, duree) {
  const pad = $("pads").children[i];
  pad.classList.add("allume");
  note(NOTES_PADS[i], Math.min(0.4, duree / 1000), { type: "triangle", volume: 0.15 });
  setTimeout(() => pad.classList.remove("allume"), duree);
}

// L'ordinateur montre la suite
function montrerSuite() {
  mf.etat = "montre";
  majPads(false);
  $("memoire-niveau").textContent = "Suite de " + mf.suite.length;
  $("memoire-message").textContent = "Regarde bien… 👀";
  // Ça accélère au fil des niveaux
  const pas = Math.max(330, 620 - mf.suite.length * 25);
  mf.suite.forEach((couleur, i) => {
    plusTard(() => allumerPad(couleur, pas * 0.7), 500 + i * pas);
  });
  plusTard(aToi, 500 + mf.suite.length * pas);
}

function aToi() {
  mf.etat = "joue";
  mf.position = 0;
  majPads(true);
  $("memoire-message").textContent = "À toi ! (" + mf.suite.length + " couleurs)";
  mf.debutTour = performance.now();
}

function appuiMemoire(i) {
  if (!mf || mf.etat !== "joue") return;
  allumerPad(i, 180);
  if (i === mf.suite[mf.position]) {
    mf.position++;
    if (mf.position === mf.suite.length) {
      // Suite complète ✅
      mf.reussie = mf.suite.length;
      mf.temps.push(Math.round(performance.now() - mf.debutTour));
      mf.etat = "montre";
      majPads(false);
      $("memoire-message").textContent = "Bravo ! ✅";
      setTimeout(() => sons.succes(), 200);
      mf.suite.push(Math.floor(hasard() * 4));
      plusTard(montrerSuite, 1000);
    }
  } else {
    // Erreur ❌
    mf.etat = "fini";
    majPads(false);
    const attendue = COULEURS_JEU[mf.suite[mf.position]];
    $("memoire-message").textContent = "Raté ! Il fallait " + attendue.symbole + " " + attendue.nom.toLowerCase();
    sons.rate();
    secouer($("pads"));
    const bonPad = $("pads").children[mf.suite[mf.position]];
    relancerAnimation(bonPad, "indice");
    plusTard(finMemoire, 1800);
  }
}

function finMemoire() {
  const n = mf.reussie;
  const barres = mf.temps.map((t, i) => ({
    valeur: t,
    etiquette: secondes(t).replace(" s", ""),
    couleur: rangPour("memoire", MEMOIRE_DEPART + i).couleur,
  }));

  terminerPartie({
    jeu: "memoire",
    defi: mf.defi,
    titre: n > 0 ? "Suite de " + n + " retenue !" : "Aïe, " + sauvegarde.prenom + "… 😬",
    valeurRang: n > 0 ? n : null,
    scoreRecord: n > 0 ? n : null,
    stats: [
      { label: "Plus longue suite", valeur: n },
      { label: "Niveaux réussis", valeur: mf.temps.length },
    ],
    graphique: barres.length ? {
      titre: "Temps pour refaire chaque suite (secondes)",
      barres,
      max: 3000,
      legende: ["Chaque barre = une suite réussie (de " + MEMOIRE_DEPART + " à " + Math.max(n, MEMOIRE_DEPART) + " couleurs)"],
    } : null,
    lignesTeams: ["Suite retenue : " + pluriel(n, "couleur")],
    infos: { suite: n },
  });
  mf = null;
}
