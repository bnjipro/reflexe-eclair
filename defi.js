// =====================================================
//  Réflexe Éclair ⚡ — DÉFI DU JOUR
//  Chaque jour, un défi identique pour tout le monde :
//  la date sert de "graine" au hasard, donc même jeu,
//  mêmes délais, mêmes pièges, mêmes cibles pour tous.
// =====================================================
"use strict";

// Les jeux possibles pour le défi (Survie est trop long, on l'évite)
const JEUX_DEFI = ["classique", "piege", "couleur", "cibles", "memoire"];

// La date du jour, à l'heure locale : "2026-12-10"
function dateDuJour(date = new Date()) {
  const deux = (n) => String(n).padStart(2, "0");
  return date.getFullYear() + "-" + deux(date.getMonth() + 1) + "-" + deux(date.getDate());
}

// La veille d'une date "AAAA-MM-JJ"
function veille(jour) {
  const [a, m, j] = jour.split("-").map(Number);
  return dateDuJour(new Date(a, m - 1, j - 1, 12));
}

// La date en court, pour les textes : "10/12"
function dateCourte() {
  const d = new Date();
  return String(d.getDate()).padStart(2, "0") + "/" + String(d.getMonth() + 1).padStart(2, "0");
}

// Le défi d'aujourd'hui : quel jeu, et quelle graine
function defiDuJour() {
  const jour = dateDuJour();
  const graine = graineTexte("reflexe-eclair-" + jour);
  const jeu = JEUX_DEFI[Math.floor(creerHasard(graine)() * JEUX_DEFI.length)];
  return { jour, jeu, graine };
}

// La série actuelle : elle est "cassée" si on a raté hier ET aujourd'hui
function serieDefi() {
  const d = sauvegarde.defi;
  const aujourdhui = dateDuJour();
  if (d.dernierJour === aujourdhui || d.dernierJour === veille(aujourdhui)) return d.serie;
  return 0;
}

function defiFait() {
  return sauvegarde.defi.dernierJour === dateDuJour();
}

// Appelé par terminerPartie() quand on finit le défi
function enregistrerDefi(r) {
  const { jour, jeu } = defiDuJour();
  const d = sauvegarde.defi;
  let premiereFois = false;

  if (d.dernierJour !== jour) {
    premiereFois = true;
    d.serie = d.dernierJour === veille(jour) ? d.serie + 1 : 1;
    d.dernierJour = jour;
    d.meilleureSerie = Math.max(d.meilleureSerie, d.serie);
  }

  // Meilleur score du jour (on peut retenter pour s'améliorer)
  if (d.jourMeilleur !== jour) {
    d.jourMeilleur = jour;
    d.meilleur = null;
  }
  const v = r.valeurRang;
  if (v !== null && v !== undefined) {
    const sens = JEUX[jeu].rang.sens;
    if (d.meilleur === null || (sens === "bas" ? v < d.meilleur : v > d.meilleur)) d.meilleur = v;
  }
  return { premiereFois, serie: d.serie };
}

// Texte à copier depuis la carte du défi
function texteDefi() {
  const { jeu } = defiDuJour();
  const d = sauvegarde.defi;
  const lignes = ["📅 Défi Réflexe Éclair du " + dateCourte() + " — " + sauvegarde.prenom];
  lignes.push("Jeu : " + JEUX[jeu].icone + " " + JEUX[jeu].nom);
  if (d.meilleur !== null && d.jourMeilleur === dateDuJour()) {
    const rang = rangPour(jeu, d.meilleur);
    lignes.push("Mon meilleur score : " + JEUX[jeu].format(d.meilleur) + " (" + rang.emoji + " " + rang.nom + ")");
  }
  lignes.push("🔥 " + pluriel(serieDefi(), "jour") + " d'affilée");
  if (URL_JEU) lignes.push("👉 À toi de jouer : " + URL_JEU);
  return lignes.join("\n");
}

// Temps restant avant le prochain défi : "5 h 12 min"
function tempsAvantDemain() {
  const maintenant = new Date();
  const demain = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + 1);
  const minutes = Math.ceil((demain - maintenant) / 60000);
  const h = Math.floor(minutes / 60);
  return (h > 0 ? h + " h " : "") + (minutes % 60) + " min";
}

// Met à jour la carte du défi sur l'écran titre
function majCarteDefi() {
  const { jeu } = defiDuJour();
  const d = sauvegarde.defi;
  $("defi-date").textContent = "· " + dateCourte();
  $("defi-icone").textContent = JEUX[jeu].icone;
  $("defi-nom").textContent = JEUX[jeu].nom;
  $("defi-serie").textContent = serieDefi();
  $("defi-message").textContent = "";

  const fait = defiFait();
  $("carte-defi").classList.toggle("fait", fait);
  $("bouton-defi-partager").hidden = !fait;
  $("bouton-defi").textContent = fait ? "🔁 Retenter" : "Relever le défi";

  let statut;
  if (fait) {
    statut = "✅ Fait !";
    if (d.meilleur !== null && d.jourMeilleur === dateDuJour()) statut += " Ton meilleur : " + JEUX[jeu].format(d.meilleur) + ".";
    statut += " Nouveau défi dans " + tempsAvantDemain() + ".";
  } else if (d.dernierJour === veille(dateDuJour())) {
    statut = "Joue aujourd'hui pour garder ta série 🔥 !";
  } else {
    statut = "Le même défi pour tout le monde aujourd'hui !";
  }
  $("defi-statut").textContent = statut;
}

$("bouton-defi").addEventListener("click", () => lancerJeu(defiDuJour().jeu, { defi: true }));
$("bouton-defi-partager").addEventListener("click", () => copierEtDire(texteDefi(), "defi-message"));
