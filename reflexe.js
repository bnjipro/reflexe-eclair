// =====================================================
//  Réflexe Éclair ⚡ — JEUX DE RÉFLEXES
//  Classique (5 manches), Survie (sous 400 ms), Piège (écran bleu)
// =====================================================
"use strict";

const DELAI_MIN = 2000;        // attente minimum avant le vert (ms)
const DELAI_MAX = 5000;        // attente maximum avant le vert (ms)
const DUREE_PIEGE = 1000;      // combien de temps l'écran bleu reste affiché (ms)
const CHANCE_PIEGE = 0.4;      // 40 % de chance d'avoir un piège (mode Piège)
const MANCHES_POUR_RECORD = 3; // il faut au moins 3 manches réussies pour un record de moyenne
const TEMPS_HUMAIN_MIN = 100;  // en dessous de 100 ms, c'est impossible : on a cliqué au hasard !
const LIMITE_SURVIE = 400;     // en Survie, il faut rester sous 400 ms
const MANCHES_REFLEXE = { classique: 5, survie: Infinity, piege: 5 };

// Éléments de l'écran de jeu
const zoneJeu = $("zone-jeu");
const infoManche = $("info-manche");
const messageJeu = $("message-jeu");
const detailJeu = $("detail-jeu");
const listeTemps = $("liste-temps");

let partie = null;     // infos de la partie en cours
let etat = "repos";    // "compte", "attente", "piege", "go", "pause", "suspendu", "repos"
let heureDuVert = 0;   // moment exact où l'écran est devenu vert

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
  if (partie.mode === "survie") {
    const reussies = partie.manches.filter((m) => m.echec === null).length;
    infoManche.textContent = "Série : " + reussies;
  } else {
    const total = MANCHES_REFLEXE[partie.mode];
    infoManche.textContent = "Manche " + Math.min(partie.manches.length + 1, total) + " / " + total;
  }
}

// --- Démarrer une partie ---
function demarrerReflexe(mode, parametres) {
  partie = {
    mode: mode,
    defi: parametres.defi,
    manches: [],      // chaque manche : { temps: nombre ou null, echec: null / "tot" / "piege" / "anticipe" / "lent" }
    piegesVus: 0,     // nombre d'écrans bleus vus (mode Piège)
    piegesManche: 0,  // écrans bleus dans la manche en cours
  };
  jeuEnCours = {
    touche: toucheReflexe,
    nettoyer: () => {
      etat = "repos";
      partie = null;
    },
  };
  listeTemps.innerHTML = "";
  $("info-mode").textContent = (parametres.defi ? "📅 Défi · " : "") + JEUX[mode].icone + " " + JEUX[mode].nom;
  majInfoManche();
  etat = "compte";
  changerCouleur("compte");
  afficherMessage("", "", false);
  afficherEcran("ecran-jeu");
  decompte({ titre: JEUX[mode].icone + " " + JEUX[mode].nom, regle: JEUX[mode].regle }, lancerManche);
}

// --- Une nouvelle manche : rouge, puis vert (ou bleu en mode Piège) ---
function lancerManche() {
  reglerHasard(partie.manches.length); // défi : même manche pour tout le monde
  etat = "attente";
  partie.piegesManche = 0;
  changerCouleur("attente");
  majInfoManche();
  const conseil = partie.mode === "piege" ? "Clique au VERT… mais jamais au BLEU !" : "Ne clique pas encore !";
  afficherMessage("Attends…", conseil, false);
  planifierSuite(aleatoireJeu(DELAI_MIN, DELAI_MAX));
}

// Après le délai : soit un piège bleu, soit le vert
function planifierSuite(delai) {
  plusTard(() => {
    const piegePossible = partie.mode === "piege" && partie.piegesManche < 2;
    if (piegePossible && hasard() < CHANCE_PIEGE) {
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
    planifierSuite(aleatoireJeu(1000, 2500));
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
  // Dans les autres états (décompte, entre deux manches), on ignore le clic
}

function toucheReflexe(evenement) {
  if (evenement.code === "Space" || evenement.key === " ") {
    evenement.preventDefault(); // empêche la page de défiler
    if (!evenement.repeat) reaction(); // ignore la touche maintenue enfoncée
  }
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
  if (echec === null && temps < TEMPS_HUMAIN_MIN) echec = "anticipe";
  // En Survie, un temps de 400 ms ou plus fait perdre
  if (echec === null && partie.mode === "survie" && temps >= LIMITE_SURVIE) echec = "lent";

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
  etiquette.textContent = numero + ". " + (temps === null ? "✗" : temps + " ms");
  if (echec) etiquette.classList.add("rate");
  listeTemps.appendChild(etiquette);
  // En Survie, la liste peut devenir longue : on ne garde que les 12 dernières
  while (listeTemps.children.length > 12) listeTemps.removeChild(listeTemps.firstChild);

  if (partie.mode === "survie") majInfoManche();

  // Partie terminée ?
  const terminee = partie.mode === "survie"
    ? echec !== null
    : partie.manches.length >= MANCHES_REFLEXE[partie.mode];

  plusTard(terminee ? finReflexe : lancerManche, terminee ? 1600 : 1300);
}

// --- Si on change d'onglet pendant une manche, on met en pause ---
document.addEventListener("visibilitychange", () => {
  const enCours = ["compte", "attente", "piege", "go"].includes(etat);
  if (document.hidden && partie && enCours && ecranActuel === "ecran-jeu") {
    annulerMinuteurs();
    cacherDecompte();
    etat = "suspendu";
    changerCouleur("compte");
    afficherMessage("Pause ⏸️", "Clique ou appuie sur Espace pour reprendre", false);
  }
});

// La zone de jeu : "pointerdown" marche pour la souris ET le tactile,
// et réagit dès qu'on appuie (plus rapide que "click")
zoneJeu.addEventListener("pointerdown", (evenement) => {
  if (evenement.pointerType === "mouse" && evenement.button !== 0) return; // clic gauche seulement
  evenement.preventDefault();
  reaction();
});

// --- Fin de la partie : on prépare le résultat pour l'écran de fin ---
function finReflexe() {
  etat = "repos";
  const mode = partie.mode;
  const manches = partie.manches;
  const prenom = sauvegarde.prenom;

  // Les temps des manches réussies seulement
  const reussis = manches.filter((m) => m.echec === null).map((m) => m.temps);
  let moyenne = null;
  let meilleur = null;
  if (reussis.length > 0) {
    moyenne = Math.round(reussis.reduce((total, t) => total + t, 0) / reussis.length);
    meilleur = Math.min(...reussis);
  }

  // Record : Survie = le plus de manches ; sinon la plus petite moyenne (3 manches réussies min.)
  let scoreRecord = null;
  let indice = "";
  if (mode === "survie") {
    scoreRecord = reussis.length > 0 ? reussis.length : null;
  } else if (reussis.length >= MANCHES_POUR_RECORD) {
    scoreRecord = moyenne;
  } else {
    indice = "(Réussis au moins " + MANCHES_POUR_RECORD + " manches pour battre ton record)";
  }

  let titre;
  if (reussis.length === 0) titre = "Aïe, " + prenom + "… 😬";
  else if (mode === "survie") titre = "Série de " + reussis.length + " !";
  else titre = "Bravo " + prenom + " !";

  const stats = mode === "survie"
    ? [{ label: "Série", valeur: reussis.length }, { label: "Moyenne", valeur: moyenne !== null ? moyenne + " ms" : "–" }]
    : [{ label: "Moyenne", valeur: moyenne !== null ? moyenne + " ms" : "–" }, { label: "Meilleur temps", valeur: meilleur !== null ? meilleur + " ms" : "–" }];

  // Le graphique : une barre par manche, de la couleur du rang
  const barres = manches.map((m) => ({
    valeur: m.temps,
    etiquette: m.temps === null ? "✗" : m.temps,
    couleur: m.echec ? "#ff5a6e" : rangPour("classique", m.temps).couleur,
  }));
  const legende = [];
  if (moyenne !== null) legende.push("━ moyenne " + moyenne + " ms");
  legende.push("┅ 250 ms (rang Éclair)");
  if (mode === "survie") legende.push("┅ 400 ms (limite Survie)");

  const lignesTeams = [];
  if (mode === "survie") lignesTeams.push("Série : " + pluriel(reussis.length, "manche") + " sous 400 ms");
  lignesTeams.push("Moyenne : " + (moyenne !== null ? moyenne + " ms" : "–") + " · Meilleur : " + (meilleur !== null ? meilleur + " ms" : "–"));
  lignesTeams.push("Mes temps : " + manches.map((m) => (m.temps === null ? "✗" : m.temps)).join(" · "));

  terminerPartie({
    jeu: mode,
    defi: partie.defi,
    titre,
    valeurRang: moyenne,
    eligibleRang: reussis.length >= MANCHES_POUR_RECORD,
    scoreRecord,
    indice,
    stats,
    graphique: {
      titre: "Tes temps manche par manche",
      barres,
      moyenne,
      reperes: mode === "survie" ? [250, 400] : [250],
      legende,
      max: 500,
    },
    lignesTeams,
    infos: { reussis, manches, piegesVus: partie.piegesVus, moyenne, meilleur },
  });
  partie = null;
}
