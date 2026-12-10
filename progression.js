// =====================================================
//  Réflexe Éclair ⚡ — PROGRESSION
//  XP, niveaux, avatars et thèmes à débloquer, écran profil.
// =====================================================
"use strict";

// --- Avatars : chacun se débloque à un niveau ---
const AVATARS = [
  { emoji: "🙂", niveau: 1 }, { emoji: "😎", niveau: 1 }, { emoji: "🦊", niveau: 2 },
  { emoji: "🐼", niveau: 3 }, { emoji: "🤖", niveau: 4 }, { emoji: "👽", niveau: 5 },
  { emoji: "🦄", niveau: 6 }, { emoji: "🐙", niveau: 7 }, { emoji: "🐉", niveau: 8 },
  { emoji: "🥷", niveau: 10 }, { emoji: "🧙", niveau: 12 }, { emoji: "👑", niveau: 15 },
];

// --- Thèmes : les couleurs du fond ---
const THEMES = [
  { id: "nuit",   nom: "Nuit violette",     niveau: 1,  couleurs: ["#4b2bb3", "#0d7fbf", "#8a1f8f", "#140a33"], particule: "#ffe98a" },
  { id: "ocean",  nom: "Océan",             niveau: 3,  couleurs: ["#0b5fa5", "#00a99d", "#1e3a8a", "#041429"], particule: "#9ff3ff" },
  { id: "soleil", nom: "Coucher de soleil", niveau: 5,  couleurs: ["#e0532d", "#a8295f", "#f29a38", "#260b25"], particule: "#ffd9a0" },
  { id: "matrix", nom: "Matrix",            niveau: 7,  couleurs: ["#11692f", "#064020", "#1a8f43", "#020d05"], particule: "#7dff9b" },
  { id: "sakura", nom: "Sakura",            niveau: 9,  couleurs: ["#d9578f", "#8a4fd8", "#ff7fb0", "#2b0f2a"], particule: "#ffd1e3" },
  { id: "or",     nom: "Or royal",          niveau: 12, couleurs: ["#9c6f00", "#5a3d00", "#c79a1a", "#140d00"], particule: "#fff3b0" },
];

// --- Combien d'XP pour passer chaque niveau ? ---
// Niveau 1 → 2 : 100 XP, puis 50 XP de plus à chaque niveau (150, 200…)
function xpPourPasser(niveau) {
  return 100 + (niveau - 1) * 50;
}

// À partir du total d'XP : niveau, XP dans le niveau actuel, XP à atteindre
function infosNiveau(xpTotal) {
  let niveau = 1;
  let reste = xpTotal;
  while (reste >= xpPourPasser(niveau)) {
    reste -= xpPourPasser(niveau);
    niveau++;
  }
  return { niveau, reste, besoin: xpPourPasser(niveau) };
}

// --- Les XP gagnés à la fin d'une partie solo ---
function calculerGainsXp(r, rang, recordBattu, infoDefi) {
  const gains = [{ label: "Partie terminée", xp: 20 }];
  const bonusRang = [30, 20, 10, 0][RANGS.indexOf(rang)];
  if (r.eligibleRang !== false && bonusRang > 0) {
    gains.push({ label: "Rang " + rang.emoji + " " + rang.nom, xp: bonusRang });
  }
  if (recordBattu) gains.push({ label: "Record battu", xp: 25 });
  if (infoDefi && infoDefi.premiereFois) {
    gains.push({ label: "Défi du jour", xp: 50 });
    gains.push({ label: "Série 🔥 " + pluriel(infoDefi.serie, "jour"), xp: Math.min(50, infoDefi.serie * 5) });
  }
  return gains;
}

// --- Affiche les XP gagnés sur l'écran de fin ---
function afficherXp(gains, avant) {
  const total = gains.reduce((somme, g) => somme + g.xp, 0);
  const apres = infosNiveau(sauvegarde.xp);
  $("xp-gagne").textContent = "+" + total + " XP";
  $("xp-details").textContent = gains.map((g) => g.label + " +" + g.xp).join(" · ");
  $("xp-niveau").textContent = apres.niveau > avant.niveau
    ? "⭐ Niveau " + apres.niveau + " !"
    : "Niveau " + apres.niveau + " · " + apres.reste + " / " + apres.besoin + " XP";

  // La barre part de l'ancienne position, puis se remplit (animation CSS)
  const barre = $("xp-barre");
  const depart = apres.niveau > avant.niveau ? 0 : (avant.reste / avant.besoin) * 100;
  barre.style.transition = "none";
  barre.style.width = depart + "%";
  void barre.offsetWidth;
  barre.style.transition = "";
  setTimeout(() => {
    barre.style.width = (apres.reste / apres.besoin) * 100 + "%";
  }, 400);
}

// --- Annonce les niveaux gagnés et ce qu'ils débloquent ---
function annoncerNiveaux(avant, apres) {
  if (apres <= avant) return;
  sons.niveau();
  setTimeout(() => lancerConfettis(["#ffd23f", "#ffffff", "#ffe98a"]), 600);
  for (let n = avant + 1; n <= apres; n++) {
    notifier("⭐", "Niveau supérieur !", "Niveau " + n);
    AVATARS.filter((a) => a.niveau === n).forEach((a) => notifier(a.emoji, "Nouvel avatar débloqué !", "Va le choisir dans ton profil"));
    THEMES.filter((t) => t.niveau === n).forEach((t) => notifier("🎨", "Nouveau thème débloqué !", t.nom));
  }
}

// --- Gagner des XP en dehors d'une partie solo (ex. le duel) ---
function gagnerXp(nombre) {
  const avant = infosNiveau(sauvegarde.xp).niveau;
  sauvegarde.xp += nombre;
  return avant;
}

// =====================================================
//  THÈMES
// =====================================================
function appliquerTheme(id) {
  const theme = THEMES.find((t) => t.id === id) || THEMES[0];
  const racine = document.documentElement.style;
  racine.setProperty("--fond-a", theme.couleurs[0]);
  racine.setProperty("--fond-b", theme.couleurs[1]);
  racine.setProperty("--fond-c", theme.couleurs[2]);
  racine.setProperty("--nuit", theme.couleurs[3]);
  couleurParticules = theme.particule;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", theme.couleurs[3]);
}

// =====================================================
//  PROFIL (prénom, avatar, thème)
// =====================================================
let actionApresProfil = null; // ce qu'on fera après avoir validé le profil

// La petite puce "profil" en haut de l'écran titre
function majPuceProfil() {
  const n = infosNiveau(sauvegarde.xp);
  $("puce-avatar").textContent = sauvegarde.avatar;
  $("puce-nom").textContent = sauvegarde.prenom || "Choisis ton prénom";
  $("puce-niveau").textContent = "Niveau " + n.niveau;
  $("puce-xp").style.width = (n.reste / n.besoin) * 100 + "%";
}

function ouvrirProfil(message = "") {
  $("profil-message").textContent = message;
  $("champ-prenom").value = sauvegarde.prenom;
  $("champ-prenom").classList.remove("erreur");
  remplirProfil();
  afficherEcran("ecran-profil");
  // Si on vient pour le prénom, on place directement le curseur dedans
  if (!sauvegarde.prenom) setTimeout(() => $("champ-prenom").focus(), 350);
}

// Appelé quand on veut jouer sans prénom
function demanderPrenom(suite) {
  actionApresProfil = suite;
  ouvrirProfil("Choisis d'abord ton prénom pour jouer 🙂");
}

function remplirProfil() {
  const n = infosNiveau(sauvegarde.xp);
  $("profil-avatar").textContent = sauvegarde.avatar;
  $("profil-niveau").textContent = "Niveau " + n.niveau;
  $("profil-xp").textContent = n.reste + " / " + n.besoin + " XP pour le niveau " + (n.niveau + 1);
  const pourcent = Math.round((n.reste / n.besoin) * 100);
  $("profil-xp-remplie").style.width = pourcent + "%";
  $("profil-barre").setAttribute("aria-valuenow", pourcent);

  const morceaux = [pluriel(sauvegarde.parties, "partie") + " jouée" + (sauvegarde.parties > 1 ? "s" : "")];
  if (sauvegarde.meilleurTemps !== null) morceaux.push("meilleur temps " + sauvegarde.meilleurTemps + " ms");
  morceaux.push("série défi 🔥 " + serieDefi());
  $("profil-stats").textContent = morceaux.join(" · ");

  // Avatars
  const grilleAvatars = $("grille-avatars");
  grilleAvatars.innerHTML = "";
  AVATARS.forEach((a) => {
    const bouton = document.createElement("button");
    const debloque = n.niveau >= a.niveau;
    bouton.className = "choix" + (a.emoji === sauvegarde.avatar ? " choisi" : "");
    bouton.disabled = !debloque;
    bouton.setAttribute("aria-pressed", a.emoji === sauvegarde.avatar ? "true" : "false");
    if (debloque) {
      bouton.textContent = a.emoji;
      bouton.setAttribute("aria-label", "Avatar " + a.emoji);
    } else {
      bouton.innerHTML = '<span aria-hidden="true">🔒</span><small></small>';
      bouton.querySelector("small").textContent = "Niv. " + a.niveau;
      bouton.setAttribute("aria-label", "Niv. " + a.niveau + " : avatar verrouillé");
    }
    bouton.addEventListener("click", () => {
      sauvegarde.avatar = a.emoji;
      sauver();
      sons.clic();
      remplirProfil();
    });
    grilleAvatars.appendChild(bouton);
  });

  // Thèmes
  const grilleThemes = $("grille-themes");
  grilleThemes.innerHTML = "";
  THEMES.forEach((t) => {
    const bouton = document.createElement("button");
    const debloque = n.niveau >= t.niveau;
    bouton.className = "choix theme" + (t.id === sauvegarde.theme ? " choisi" : "");
    bouton.disabled = !debloque;
    bouton.setAttribute("aria-pressed", t.id === sauvegarde.theme ? "true" : "false");
    bouton.style.background = "linear-gradient(135deg, " + t.couleurs[0] + ", " + t.couleurs[2] + " 50%, " + t.couleurs[1] + ")";
    const nom = document.createElement("span");
    nom.textContent = debloque ? t.nom : "🔒 Niv. " + t.niveau;
    bouton.appendChild(nom);
    bouton.setAttribute("aria-label", debloque ? t.nom + " : thème" : "🔒 Niv. " + t.niveau + " : thème " + t.nom + " verrouillé");
    bouton.addEventListener("click", () => {
      sauvegarde.theme = t.id;
      sauver();
      appliquerTheme(t.id);
      sons.clic();
      remplirProfil();
    });
    grilleThemes.appendChild(bouton);
  });
}

function validerProfil() {
  const champ = $("champ-prenom");
  const prenom = champ.value.trim();
  if (prenom === "") {
    relancerAnimation(champ, "erreur");
    $("profil-message").textContent = "Écris ton prénom pour continuer 🙂";
    champ.focus();
    sons.rate();
    return;
  }
  sauvegarde.prenom = prenom;
  sauver();
  sons.clic();
  const suite = actionApresProfil;
  actionApresProfil = null;
  if (suite) suite();
  else allerAuMenu();
}

$("puce-profil").addEventListener("click", () => {
  sons.clic();
  actionApresProfil = null;
  ouvrirProfil();
});
$("bouton-profil-ok").addEventListener("click", validerProfil);
$("champ-prenom").addEventListener("keydown", (evenement) => {
  if (evenement.key === "Enter") validerProfil();
});
