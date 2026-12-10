// =====================================================
//  Réflexe Éclair ⚡ — DUEL (2 à 4 joueurs sur le même appareil)
//  Touches A, C, N, P — ou une zone de l'écran par joueur.
//  7 manches. Au vert : le 1er marque 5 points, puis 3, 2, 1.
// =====================================================
"use strict";

const DUEL_TOUCHES = ["a", "c", "n", "p"];
const DUEL_MANCHES = 7;
const DUEL_POINTS = [5, 3, 2, 1];
const DUEL_ATTENTE_MAX = 2000; // après le vert, on attend les retardataires 2 s au plus
const DUEL_COULEURS = [
  { nom: "Rose",      hex: "#ff5fa2" },
  { nom: "Cyan",      hex: "#3ec5ff" },
  { nom: "Jaune",     hex: "#ffd23f" },
  { nom: "Violet",    hex: "#b388ff" },
  { nom: "Orange",    hex: "#ff9f43" },
  { nom: "Turquoise", hex: "#2ee6d6" },
];

let duel = null; // le duel en cours

// =====================================================
//  RÉGLAGES DES JOUEURS
// =====================================================
function ouvrirReglagesDuel() {
  remplirReglagesDuel();
  $("duel-erreur").textContent = "";
  afficherEcran("ecran-duel-config");
}

function remplirReglagesDuel() {
  const reglages = sauvegarde.duel;
  // Boutons "2 / 3 / 4 joueurs"
  document.querySelectorAll(".choix-nombre button").forEach((bouton) => {
    const choisi = Number(bouton.dataset.nombre) === reglages.nombre;
    bouton.classList.toggle("choisi", choisi);
    bouton.setAttribute("aria-pressed", choisi ? "true" : "false");
  });

  const liste = $("liste-joueurs");
  liste.innerHTML = "";
  for (let j = 0; j < reglages.nombre; j++) {
    const couleur = DUEL_COULEURS[reglages.couleurs[j]];
    const ligne = document.createElement("div");
    ligne.className = "ligne-joueur";
    ligne.style.setProperty("--joueur", couleur.hex);

    const touche = document.createElement("kbd");
    touche.className = "touche-joueur";
    touche.textContent = DUEL_TOUCHES[j].toUpperCase();
    touche.title = "Touche du joueur " + (j + 1);

    const champ = document.createElement("input");
    champ.type = "text";
    champ.maxLength = 12;
    champ.placeholder = "Joueur " + (j + 1);
    champ.value = reglages.noms[j] || (j === 0 ? sauvegarde.prenom : "");
    champ.setAttribute("aria-label", "Prénom du joueur " + (j + 1) + " (touche " + DUEL_TOUCHES[j].toUpperCase() + ")");
    champ.addEventListener("input", () => {
      reglages.noms[j] = champ.value.trim();
      sauver();
    });

    const pastilles = document.createElement("div");
    pastilles.className = "pastilles";
    pastilles.setAttribute("role", "group");
    pastilles.setAttribute("aria-label", "Couleur du joueur " + (j + 1));
    DUEL_COULEURS.forEach((c, index) => {
      const pastille = document.createElement("button");
      pastille.className = "pastille" + (reglages.couleurs[j] === index ? " choisie" : "");
      pastille.style.background = c.hex;
      pastille.setAttribute("aria-label", c.nom);
      pastille.setAttribute("aria-pressed", reglages.couleurs[j] === index ? "true" : "false");
      pastille.addEventListener("click", () => choisirCouleurDuel(j, index));
      pastilles.appendChild(pastille);
    });

    ligne.append(touche, champ, pastilles);
    liste.appendChild(ligne);
  }
}

// Si la couleur est déjà prise par un autre joueur, on échange les deux
function choisirCouleurDuel(joueur, couleur) {
  const c = sauvegarde.duel.couleurs;
  const autre = c.indexOf(couleur);
  if (autre !== -1 && autre !== joueur) c[autre] = c[joueur];
  c[joueur] = couleur;
  sauver();
  sons.clic();
  remplirReglagesDuel();
}

document.querySelectorAll(".choix-nombre button").forEach((bouton) => {
  bouton.addEventListener("click", () => {
    sauvegarde.duel.nombre = Number(bouton.dataset.nombre);
    sauver();
    sons.clic();
    remplirReglagesDuel();
  });
});

$("bouton-duel-go").addEventListener("click", demarrerDuel);

// =====================================================
//  LE DUEL
// =====================================================
function demarrerDuel() {
  const reglages = sauvegarde.duel;
  const joueurs = [];
  for (let j = 0; j < reglages.nombre; j++) {
    joueurs.push({
      nom: reglages.noms[j] || "Joueur " + (j + 1),
      couleur: DUEL_COULEURS[reglages.couleurs[j]].hex,
      touche: DUEL_TOUCHES[j],
      score: 0,
      ancienRang: j,
      tempsTotal: 0,   // pour départager les égalités
      victoires: 0,    // manches gagnées
    });
  }
  sons.clic();
  duel = { joueurs, manche: 0, etat: "repos", heureVert: 0, arrivees: [], faux: new Set(), piegeFait: false };
  jeuEnCours = {
    touche: toucheDuel,
    nettoyer: () => {
      duel = null;
      $("tableau").hidden = true;
    },
  };
  creerZonesDuel();
  $("tableau").hidden = true;
  majFeu("attente", "Prêts ?");
  afficherEcran("ecran-duel");
  decompte({ titre: "👥 Duel à " + joueurs.length, regle: "Appuie sur ta touche dès que le rond devient VERT !" }, mancheDuel);
}

// Crée une zone par joueur
function creerZonesDuel() {
  const conteneur = $("zones-duel");
  conteneur.innerHTML = "";
  conteneur.className = "zones-duel joueurs-" + duel.joueurs.length;
  duel.joueurs.forEach((joueur, j) => {
    const zone = document.createElement("div");
    zone.className = "zone-joueur";
    zone.style.setProperty("--joueur", joueur.couleur);
    zone.innerHTML =
      '<div class="zone-joueur-texte">' +
      '<b class="zj-nom"></b>' +
      '<span class="zj-touche"></span>' +
      '<span class="zj-statut">Prêt</span>' +
      '<span class="zj-score">0 pt</span>' +
      "</div>";
    zone.querySelector(".zj-nom").textContent = joueur.nom;
    zone.querySelector(".zj-touche").textContent = "Touche " + joueur.touche.toUpperCase();
    zone.addEventListener("pointerdown", (e) => {
      e.preventDefault();
      appuiDuel(j);
    });
    conteneur.appendChild(zone);
  });
}

function zoneDuel(j) {
  return $("zones-duel").children[j];
}

function statutDuel(j, texte, classe = "") {
  const zone = zoneDuel(j);
  zone.querySelector(".zj-statut").textContent = texte;
  zone.classList.remove("gagne", "faux", "appuye");
  if (classe) zone.classList.add(classe);
}

function majFeu(classe, texte) {
  $("feu").className = "feu " + classe;
  $("feu-texte").textContent = texte;
  $("feu-manche").textContent = "Manche " + Math.max(1, duel ? duel.manche : 1) + " / " + DUEL_MANCHES;
}

// --- Une manche ---
function mancheDuel() {
  duel.manche++;
  duel.etat = "attente";
  duel.arrivees = [];
  duel.faux = new Set();
  duel.piegeFait = false;
  $("tableau").hidden = true;
  duel.joueurs.forEach((joueur, j) => {
    statutDuel(j, "Attends…");
    zoneDuel(j).querySelector(".zj-score").textContent = pluriel(joueur.score, "pt");
  });
  majFeu("attente", "Attends…");
  plusTard(suiteDuel, aleatoire(DELAI_MIN, DELAI_MAX));
}

// Après l'attente : un piège bleu (1 fois sur 4) ou le vert
function suiteDuel() {
  if (!duel.piegeFait && Math.random() < 0.25) {
    duel.piegeFait = true;
    duel.etat = "piege";
    majFeu("piege", "PIÈGE !");
    sons.piege();
    plusTard(() => {
      duel.etat = "attente";
      majFeu("attente", "Attends…");
      plusTard(suiteDuel, aleatoire(1000, 2500));
    }, DUREE_PIEGE);
    return;
  }
  duel.etat = "go";
  duel.heureVert = performance.now();
  majFeu("go", "VITE !");
  sons.go();
  plusTard(finMancheDuel, DUEL_ATTENTE_MAX);
}

function toucheDuel(e) {
  if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const j = DUEL_TOUCHES.indexOf(e.key.toLowerCase());
  if (j !== -1 && j < duel.joueurs.length) {
    e.preventDefault();
    appuiDuel(j);
  } else if ((e.key === " " || e.key === "Enter") && duel.etat === "tableau") {
    e.preventDefault();
    continuerDuel();
  }
}

function appuiDuel(j) {
  if (!duel) return;
  if (duel.etat === "tableau") return;
  if (duel.faux.has(j) || duel.arrivees.some((a) => a.j === j)) return; // a déjà joué
  const zone = zoneDuel(j);

  if (duel.etat === "attente" || duel.etat === "piege") {
    // Faux départ !
    duel.faux.add(j);
    statutDuel(j, duel.etat === "piege" ? "Piégé ! 🙈" : "Faux départ ! 😵", "faux");
    sons.petitRate();
    if (!calme) relancerAnimation(zone, "secousse");
    if (duel.faux.size === duel.joueurs.length) {
      annulerMinuteurs();
      plusTard(finMancheDuel, 600);
    }
    return;
  }

  if (duel.etat === "go") {
    const temps = Math.round(performance.now() - duel.heureVert);
    if (temps < TEMPS_HUMAIN_MIN) {
      duel.faux.add(j);
      statutDuel(j, "Anticipé ! 🔮", "faux");
      sons.petitRate();
    } else {
      duel.arrivees.push({ j, temps });
      const place = duel.arrivees.length;
      statutDuel(j, (place === 1 ? "1er" : place + "e") + " · " + temps + " ms", place === 1 ? "gagne" : "appuye");
      sons.touche(10 - place * 2);
    }
    // Tout le monde a joué ? On termine tout de suite
    if (duel.arrivees.length + duel.faux.size === duel.joueurs.length) {
      annulerMinuteurs();
      plusTard(finMancheDuel, 500);
    }
  }
}

// --- Fin de manche : points et tableau animé ---
function finMancheDuel() {
  if (!duel || duel.etat === "tableau") return;
  annulerMinuteurs();
  duel.etat = "tableau";
  const gains = duel.joueurs.map(() => 0);
  duel.arrivees.forEach((a, place) => {
    gains[a.j] = DUEL_POINTS[place] || 0;
    duel.joueurs[a.j].tempsTotal += a.temps;
  });
  if (duel.arrivees.length > 0) duel.joueurs[duel.arrivees[0].j].victoires++;
  duel.joueurs.forEach((joueur, j) => {
    if (!duel.faux.has(j) && !duel.arrivees.some((a) => a.j === j)) {
      statutDuel(j, "Trop lent… 🐢");
      joueur.tempsTotal += DUEL_ATTENTE_MAX;
    }
    if (duel.faux.has(j)) joueur.tempsTotal += DUEL_ATTENTE_MAX;
    joueur.score += gains[j];
  });
  majFeu("fin", duel.arrivees.length ? "🏁" : "Personne !");

  plusTard(() => afficherTableau(gains), 900);
}

// Classement : plus de points d'abord, puis le plus rapide en cas d'égalité
function classementDuel() {
  return duel.joueurs
    .map((joueur, j) => ({ ...joueur, j }))
    .sort((a, b) => b.score - a.score || a.tempsTotal - b.tempsTotal);
}

function afficherTableau(gains) {
  const lignes = $("tableau-lignes");
  const classement = classementDuel();
  const hauteurLigne = 62;
  lignes.style.height = duel.joueurs.length * hauteurLigne + "px";
  lignes.innerHTML = "";
  $("tableau-titre").textContent = duel.manche >= DUEL_MANCHES
    ? "Résultat final…"
    : "Après la manche " + duel.manche + " / " + DUEL_MANCHES;
  $("bouton-suite-duel").textContent = duel.manche >= DUEL_MANCHES ? "Voir le podium 🏆" : "Manche suivante ➜";

  duel.joueurs.forEach((joueur, j) => {
    const ligne = document.createElement("div");
    ligne.className = "ligne-tableau";
    ligne.style.setProperty("--joueur", joueur.couleur);
    // Elle part de son ancienne place…
    ligne.style.transform = "translateY(" + joueur.ancienRang * hauteurLigne + "px)";
    ligne.innerHTML = '<span class="lt-place"></span><b class="lt-nom"></b><span class="lt-gain"></span><span class="lt-score"></span>';
    ligne.querySelector(".lt-nom").textContent = joueur.nom;
    ligne.querySelector(".lt-gain").textContent = gains[j] > 0 ? "+" + gains[j] : "";
    ligne.querySelector(".lt-score").textContent = joueur.score - gains[j];
    lignes.appendChild(ligne);
  });

  $("tableau").hidden = false;
  pop($("tableau").firstElementChild);

  // … puis glisse vers sa nouvelle place, et le score augmente
  setTimeout(() => {
    if (!duel) return;
    classement.forEach((c, rang) => {
      const ligne = lignes.children[c.j];
      ligne.style.transform = "translateY(" + rang * hauteurLigne + "px)";
      ligne.querySelector(".lt-place").textContent = ["🥇", "🥈", "🥉", "4"][rang];
      ligne.querySelector(".lt-score").textContent = c.score;
      if (gains[c.j] > 0) ligne.classList.add("monte");
      duel.joueurs[c.j].ancienRang = rang;
    });
  }, 450);

  // On continue tout seul au bout de 4 secondes
  plusTard(continuerDuel, 4000);
}

function continuerDuel() {
  if (!duel || duel.etat !== "tableau") return;
  annulerMinuteurs();
  sons.clic();
  if (duel.manche >= DUEL_MANCHES) finDuel();
  else mancheDuel();
}

$("bouton-suite-duel").addEventListener("click", continuerDuel);
$("bouton-stop-duel").addEventListener("click", quitterJeu);

// =====================================================
//  PODIUM
// =====================================================
let texteDuel = "";

function finDuel() {
  const classement = classementDuel();
  const nombre = duel.joueurs.length;
  duel = null;
  jeuEnCours = null;

  // Le podium : 2e à gauche, 1er au milieu, 3e à droite
  const podium = $("podium");
  podium.innerHTML = "";
  const ordre = [1, 0, 2].filter((i) => i < classement.length);
  ordre.forEach((place, k) => {
    const c = classement[place];
    const marche = document.createElement("div");
    marche.className = "marche marche-" + (place + 1);
    marche.style.setProperty("--joueur", c.couleur);
    marche.style.animationDelay = 0.3 + k * 0.25 + "s";
    marche.innerHTML = '<span class="marche-medaille"></span><b class="marche-nom"></b><span class="marche-points"></span><div class="marche-bloc"><span></span></div>';
    marche.querySelector(".marche-medaille").textContent = ["🥇", "🥈", "🥉"][place];
    marche.querySelector(".marche-nom").textContent = c.nom;
    marche.querySelector(".marche-points").textContent = pluriel(c.score, "pt");
    marche.querySelector(".marche-bloc span").textContent = place + 1;
    podium.appendChild(marche);
  });

  const autres = $("podium-autres");
  autres.textContent = classement.length > 3 ? "4e : " + classement[3].nom + " · " + pluriel(classement[3].score, "pt") : "";

  const gagnant = classement[0];
  const egalite = classement.length > 1 && classement[1].score === gagnant.score;
  $("titre-podium").textContent = "🏆 " + gagnant.nom + " gagne !";
  $("duel-copie").textContent = egalite ? "Égalité de points : départagés par le temps total de réaction ⏱️" : "";

  // Texte pour Teams
  const lignes = ["👥 Duel Réflexe Éclair à " + nombre + " joueurs"];
  classement.forEach((c, i) => lignes.push(["🥇", "🥈", "🥉", "4️⃣"][i] + " " + c.nom + " — " + pluriel(c.score, "pt")));
  if (URL_JEU) lignes.push("👉 Revanche ? " + URL_JEU);
  texteDuel = lignes.join("\n");

  // XP pour le propriétaire de l'appareil, et succès
  sauvegarde.parties++;
  const avant = gagnerXp(20);
  const nouveaux = verifierSuccesEtXp({ jeu: "duel", joueurs: nombre }, null);
  sauver();

  afficherEcran("ecran-duel-fin");
  sons.record();
  flash();
  lancerConfettis([gagnant.couleur, "#ffffff", "#ffd23f"]);
  notifier("⭐", "Duel terminé", "+20 XP");
  nouveaux.forEach((s) => notifier(s.icone, "Succès débloqué ! +" + XP_SUCCES + " XP", s.nom, true));
  annoncerNiveaux(avant, infosNiveau(sauvegarde.xp).niveau);
}

$("bouton-revanche").addEventListener("click", demarrerDuel);
$("bouton-duel-reglages").addEventListener("click", () => {
  sons.clic();
  ouvrirReglagesDuel();
});
$("bouton-duel-copier").addEventListener("click", () => copierEtDire(texteDuel, "duel-copie"));
