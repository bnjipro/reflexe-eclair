// =====================================================
//  Réflexe Éclair ⚡ — mini-jeu de temps de réaction
// =====================================================

// ----- Réglages du jeu -----
const NOMBRE_MANCHES = 5;
const DELAI_MIN = 2000; // 2 secondes (en millisecondes)
const DELAI_MAX = 5000; // 5 secondes
const CLE_RECORD = "reflexe-eclair-record"; // nom utilisé dans localStorage

// ----- On récupère les éléments de la page -----
const ecranAccueil = document.getElementById("ecran-accueil");
const ecranJeu = document.getElementById("ecran-jeu");
const ecranFin = document.getElementById("ecran-fin");

const champPrenom = document.getElementById("champ-prenom");
const boutonCommencer = document.getElementById("bouton-commencer");
const recordAccueil = document.getElementById("record-accueil");

const zoneJeu = document.getElementById("zone-jeu");
const infoManche = document.getElementById("info-manche");
const messageJeu = document.getElementById("message-jeu");
const detailJeu = document.getElementById("detail-jeu");
const listeTemps = document.getElementById("liste-temps");

const titreFin = document.getElementById("titre-fin");
const rangElement = document.getElementById("rang");
const statMoyenne = document.getElementById("stat-moyenne");
const statMeilleur = document.getElementById("stat-meilleur");
const statRecord = document.getElementById("stat-record");
const nouveauRecord = document.getElementById("nouveau-record");
const boutonCopier = document.getElementById("bouton-copier");
const boutonRejouer = document.getElementById("bouton-rejouer");
const messageCopie = document.getElementById("message-copie");

// ----- Variables qui changent pendant la partie -----
let prenom = "";
let mancheActuelle = 0;  // numéro de la manche (1 à 5)
let temps = [];          // temps de chaque manche (null = manche ratée)
let etat = "repos";      // "attente" (rouge), "go" (vert), "pause" (entre deux manches), "repos"
let minuteur = null;     // le setTimeout qui fera passer au vert
let heureDuVert = 0;     // moment exact où l'écran est devenu vert
let texteScore = "";     // texte à copier pour Teams

// =====================================================
//  Petits sons (fabriqués avec la Web Audio API,
//  donc pas besoin de fichiers mp3)
// =====================================================
let audio = null;

function jouerSon(frequence, duree, type = "sine") {
  // On crée le "moteur audio" au premier son (les navigateurs l'exigent après un clic)
  if (!audio) {
    audio = new (window.AudioContext || window.webkitAudioContext)();
  }
  const oscillateur = audio.createOscillator(); // génère la note
  const volume = audio.createGain();            // règle le volume

  oscillateur.type = type;
  oscillateur.frequency.value = frequence;
  volume.gain.setValueAtTime(0.2, audio.currentTime);
  // Le son s'éteint doucement pour ne pas faire "clac"
  volume.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duree);

  oscillateur.connect(volume);
  volume.connect(audio.destination);
  oscillateur.start();
  oscillateur.stop(audio.currentTime + duree);
}

const sons = {
  go: () => jouerSon(880, 0.15, "square"),          // bip aigu quand ça passe au vert
  bravo: () => jouerSon(660, 0.2, "triangle"),      // petit son de réussite
  rate: () => jouerSon(150, 0.4, "sawtooth"),       // son grave quand c'est trop tôt
  fin: () => {                                       // petite mélodie de fin
    jouerSon(523, 0.2, "triangle");
    setTimeout(() => jouerSon(659, 0.2, "triangle"), 150);
    setTimeout(() => jouerSon(784, 0.4, "triangle"), 300);
  },
};

// =====================================================
//  Outils
// =====================================================

// Affiche un seul écran et cache les autres
function afficherEcran(ecran) {
  ecranAccueil.classList.remove("actif");
  ecranJeu.classList.remove("actif");
  ecranFin.classList.remove("actif");
  ecran.classList.add("actif");
}

// Change la couleur de la zone de jeu (attente, go, resultat, trop-tot)
function changerCouleur(classe) {
  zoneJeu.className = "zone " + classe;
}

// Lit le record enregistré (ou null s'il n'y en a pas)
function lireRecord() {
  const valeur = localStorage.getItem(CLE_RECORD);
  return valeur ? Number(valeur) : null;
}

// Affiche le record sur l'écran d'accueil
function afficherRecordAccueil() {
  const record = lireRecord();
  recordAccueil.textContent = record ? "🏆 Ton record : " + record + " ms" : "";
}

// Choisit le rang fun selon la moyenne
function trouverRang(moyenne) {
  if (moyenne === null) return "🐢 Tortue";
  if (moyenne < 250) return "⚡ Éclair";
  if (moyenne < 320) return "🐆 Guépard";
  if (moyenne < 420) return "🐇 Lapin";
  return "🐢 Tortue";
}

// =====================================================
//  Déroulement du jeu
// =====================================================

// Quand on clique sur « Commencer »
function commencerPartie() {
  prenom = champPrenom.value.trim();
  if (prenom === "") {
    champPrenom.focus();
    champPrenom.placeholder = "Écris ton prénom ici 🙂";
    return;
  }

  // On remet tout à zéro
  mancheActuelle = 0;
  temps = [];
  listeTemps.innerHTML = "";

  afficherEcran(ecranJeu);
  lancerManche();
}

// Démarre une nouvelle manche : écran rouge puis vert après un délai aléatoire
function lancerManche() {
  mancheActuelle = mancheActuelle + 1;
  etat = "attente";

  infoManche.textContent = "Manche " + mancheActuelle + " / " + NOMBRE_MANCHES;
  messageJeu.textContent = "Attends…";
  detailJeu.textContent = "Ne clique pas encore !";
  changerCouleur("attente");

  // Délai aléatoire entre 2 et 5 secondes
  const delai = DELAI_MIN + Math.random() * (DELAI_MAX - DELAI_MIN);
  minuteur = setTimeout(passerAuVert, delai);
}

// L'écran devient vert : c'est le moment de cliquer !
function passerAuVert() {
  etat = "go";
  changerCouleur("go");
  messageJeu.textContent = "CLIQUE !";
  detailJeu.textContent = "";
  heureDuVert = performance.now(); // on note l'heure précise
  sons.go();
}

// Le joueur a cliqué (ou appuyé sur Espace)
function reaction() {
  if (etat === "attente") {
    // Trop tôt ! On annule le passage au vert
    clearTimeout(minuteur);
    etat = "pause";
    changerCouleur("trop-tot");
    messageJeu.textContent = "Trop tôt ! 😅";
    detailJeu.textContent = "Manche ratée…";
    sons.rate();
    enregistrerTemps(null);
  } else if (etat === "go") {
    // Bon clic : on calcule le temps de réaction
    const tempsReaction = Math.round(performance.now() - heureDuVert);
    etat = "pause";
    changerCouleur("resultat");
    messageJeu.textContent = tempsReaction + " ms";
    detailJeu.textContent = "Bien joué ! 👍";
    sons.bravo();
    enregistrerTemps(tempsReaction);
  }
  // Si etat === "pause", on ignore le clic
}

// Garde le temps de la manche et passe à la suite
function enregistrerTemps(valeur) {
  temps.push(valeur);

  // On ajoute une petite étiquette dans la liste en bas
  const li = document.createElement("li");
  if (valeur === null) {
    li.textContent = "M" + mancheActuelle + " : raté";
    li.classList.add("rate");
  } else {
    li.textContent = "M" + mancheActuelle + " : " + valeur + " ms";
  }
  listeTemps.appendChild(li);

  // Après 1,5 seconde : manche suivante ou fin de partie
  setTimeout(() => {
    if (mancheActuelle < NOMBRE_MANCHES) {
      lancerManche();
    } else {
      finDePartie();
    }
  }, 1500);
}

// Calcule les résultats et affiche l'écran de fin
function finDePartie() {
  etat = "repos";

  // On garde seulement les manches réussies
  const reussis = temps.filter((t) => t !== null);

  let moyenne = null;
  let meilleur = null;
  if (reussis.length > 0) {
    const somme = reussis.reduce((total, t) => total + t, 0);
    moyenne = Math.round(somme / reussis.length);
    meilleur = Math.min(...reussis);
  }

  // Record personnel : on compare le meilleur temps avec l'ancien record
  const ancienRecord = lireRecord();
  let battu = false;
  if (meilleur !== null && (ancienRecord === null || meilleur < ancienRecord)) {
    localStorage.setItem(CLE_RECORD, meilleur);
    battu = true;
  }
  const record = lireRecord();

  const rang = trouverRang(moyenne);
  const rates = NOMBRE_MANCHES - reussis.length;

  // Affichage
  titreFin.textContent = "Bravo " + prenom + " !";
  rangElement.textContent = rang;
  statMoyenne.textContent = moyenne !== null ? moyenne + " ms" : "–";
  statMeilleur.textContent = meilleur !== null ? meilleur + " ms" : "–";
  statRecord.textContent = record !== null ? record + " ms" : "–";
  nouveauRecord.textContent = battu ? "🎉 Nouveau record !" : "";
  messageCopie.textContent = "";

  // Texte prêt à coller dans Teams
  texteScore =
    "⚡ Réflexe Éclair — " + prenom + "\n" +
    "Rang : " + rang + "\n" +
    "Moyenne : " + (moyenne !== null ? moyenne + " ms" : "–") + "\n" +
    "Meilleur temps : " + (meilleur !== null ? meilleur + " ms" : "–") + "\n" +
    "Manches ratées : " + rates + " / " + NOMBRE_MANCHES;

  afficherEcran(ecranFin);
  sons.fin();
}

// Copie le score dans le presse-papiers
function copierScore() {
  navigator.clipboard.writeText(texteScore)
    .then(() => {
      messageCopie.textContent = "✅ Copié ! Colle-le dans Teams avec Ctrl+V";
    })
    .catch(() => {
      messageCopie.textContent = "😕 La copie n'a pas marché, essaie encore.";
    });
}

// Retour à l'accueil
function rejouer() {
  afficherRecordAccueil();
  afficherEcran(ecranAccueil);
  champPrenom.focus();
}

// =====================================================
//  On branche les boutons et le clavier
// =====================================================
boutonCommencer.addEventListener("click", commencerPartie);
boutonCopier.addEventListener("click", copierScore);
boutonRejouer.addEventListener("click", rejouer);

// "mousedown" réagit dès qu'on appuie (plus rapide que "click")
zoneJeu.addEventListener("mousedown", reaction);
// Sur tablette / téléphone
zoneJeu.addEventListener("touchstart", (evenement) => {
  evenement.preventDefault(); // évite un double déclenchement
  reaction();
});

document.addEventListener("keydown", (evenement) => {
  // Touche Entrée sur l'accueil = Commencer
  if (evenement.key === "Enter" && ecranAccueil.classList.contains("actif")) {
    commencerPartie();
  }
  // Touche Espace pendant le jeu = réagir
  if (evenement.code === "Space" && ecranJeu.classList.contains("actif")) {
    evenement.preventDefault(); // empêche la page de défiler
    if (!evenement.repeat) reaction(); // ignore la touche maintenue enfoncée
  }
});

// Au chargement de la page
afficherRecordAccueil();
champPrenom.focus();
