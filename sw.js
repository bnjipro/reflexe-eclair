// =====================================================
//  Réflexe Éclair ⚡ — SERVICE WORKER
//  Il garde une copie du jeu sur l'appareil pour qu'il
//  marche même sans Internet.
//
//  Stratégie : on essaie d'abord Internet (pour avoir la
//  dernière version), et si ça ne répond pas, on prend la copie.
//
//  ⚠️ Si tu ajoutes un nouveau fichier au jeu, ajoute-le
//  dans la liste FICHIERS et change le numéro de VERSION.
// =====================================================

const VERSION = "reflexe-eclair-v3-1";

const FICHIERS = [
  "./",
  "index.html",
  "style.css",
  "script.js",
  "progression.js",
  "defi.js",
  "reflexe.js",
  "minijeux.js",
  "duel.js",
  "manifest.webmanifest",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
  "icons/apple-touch-icon.png",
];

// Installation : on met tous les fichiers de côté
self.addEventListener("install", (evenement) => {
  evenement.waitUntil(
    caches.open(VERSION).then((cache) => cache.addAll(FICHIERS)).then(() => self.skipWaiting())
  );
});

// Activation : on supprime les anciennes copies
self.addEventListener("activate", (evenement) => {
  evenement.waitUntil(
    caches.keys()
      .then((noms) => Promise.all(noms.filter((nom) => nom !== VERSION).map((nom) => caches.delete(nom))))
      .then(() => self.clients.claim())
  );
});

// Internet d'abord (3 s maximum), sinon la copie
function reseauPuisCopie(requete) {
  return new Promise((resoudre) => {
    let fini = false;
    const copie = () => caches.match(requete, { ignoreSearch: true })
      .then((reponse) => reponse || (requete.mode === "navigate" ? caches.match("index.html") : undefined));

    const minuteur = setTimeout(() => {
      copie().then((reponse) => {
        if (reponse && !fini) {
          fini = true;
          resoudre(reponse);
        }
      });
    }, 3000);

    fetch(requete)
      .then((reponse) => {
        if (reponse.ok) {
          const clone = reponse.clone();
          caches.open(VERSION).then((cache) => cache.put(requete, clone));
        }
        clearTimeout(minuteur);
        if (!fini) {
          fini = true;
          resoudre(reponse);
        }
      })
      .catch(() => {
        clearTimeout(minuteur);
        copie().then((reponse) => {
          if (!fini) {
            fini = true;
            resoudre(reponse || Response.error());
          }
        });
      });
  });
}

// Polices Google : la copie d'abord (elles ne changent jamais)
function copiePuisReseau(requete) {
  return caches.match(requete).then((enCache) => {
    if (enCache) return enCache;
    return fetch(requete).then((reponse) => {
      const clone = reponse.clone();
      caches.open(VERSION).then((cache) => cache.put(requete, clone));
      return reponse;
    });
  });
}

self.addEventListener("fetch", (evenement) => {
  const requete = evenement.request;
  if (requete.method !== "GET") return;
  const url = new URL(requete.url);

  if (url.origin === "https://fonts.googleapis.com" || url.origin === "https://fonts.gstatic.com") {
    evenement.respondWith(copiePuisReseau(requete));
  } else if (url.origin === self.location.origin) {
    evenement.respondWith(reseauPuisCopie(requete));
  }
});
