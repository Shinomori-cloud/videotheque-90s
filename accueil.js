/**
 * MODULE VUE ACCUEIL : "LA K7 SURPRISE DU JOUR", COMPTEURS & RAYONS 90'S
 */
(function () {
  const VueAccueil = {
    idSurpriseActuelle: null,
    uniquementSurTel: false,

    /**
     * Branche les événements de la page d'accueil au démarrage
     */
    initialiser: function () {
      const btnTirer = document.getElementById('btn-tirer-surprise');
      if (btnTirer) {
        btnTirer.addEventListener('click', function () {
          VueAccueil.tirerNouvelleSurprise(true);
        });
      }

      const checkTel = document.getElementById('filtre-surprise-tel');
      if (checkTel) {
        checkTel.addEventListener('change', function () {
          VueAccueil.uniquementSurTel = Boolean(checkTel.checked);
          VueAccueil.tirerNouvelleSurprise(false);
        });
      }
    },

    /**
     * Retourne la liste des vidéos éligibles au tirage au sort
     */
    obtenirCandidatsSurprise: function () {
      const catalogue = (window.App && App.etat && App.etat.catalogue) || [];
      if (!VueAccueil.uniquementSurTel) {
        return catalogue;
      }
      return catalogue.filter(function (v) {
        return Boolean(v.surTelephone);
      });
    },

    /**
     * Choisit une vidéo au hasard (évite de répéter immédiatement la même K7)
     */
    tirerNouvelleSurprise: function (notifierTirage) {
      const candidats = VueAccueil.obtenirCandidatsSurprise();

      if (candidats.length === 0) {
        VueAccueil.idSurpriseActuelle = null;
        VueAccueil.rendreEncartSurprise();
        if (notifierTirage) {
          App.notifier(
            VueAccueil.uniquementSurTel
              ? 'Aucune vidéo marquée « Sur le téléphone » pour le moment.'
              : 'Ton catalogue est vide : lance un premier scan pour tirer une K7 !',
            'alerte'
          );
        }
        return;
      }

      let bassin = candidats;
      if (candidats.length > 1 && VueAccueil.idSurpriseActuelle) {
        bassin = candidats.filter(function (v) {
          return v.idVideo !== VueAccueil.idSurpriseActuelle;
        });
      }

      const indexAleatoire = Math.floor(Math.random() * bassin.length);
      VueAccueil.idSurpriseActuelle = bassin[indexAleatoire].idVideo;
      VueAccueil.rendreEncartSurprise();
    },

    /**
     * Associe une couleur d'étiquette 90's selon le nom de la catégorie
     */
    obtenirClasseBadgeCategorie: function (categorie) {
      const nom = String(categorie || '').toLowerCase();
      if (nom.indexOf('film') !== -1) return 'badge-cat-films';
      if (nom.indexOf('série') !== -1 || nom.indexOf('serie') !== -1) return 'badge-cat-series';
      return 'badge-cat-tv';
    },

    /**
     * Redessine toute la vue Accueil
     */
    rendre: function () {
      VueAccueil.rendreEncartSurprise();
      VueAccueil.rendreCompteurs();
      VueAccueil.rendreRayons();
    },

    /**
     * Affiche la fiche de la K7 tirée au sort et ses boutons d'action directs
     */
    rendreEncartSurprise: function () {
      const zoneContenu = document.getElementById('surprise-contenu');
      const zoneActions = document.getElementById('zone-action-surprise');
      const badgeCat = document.getElementById('surprise-categorie-badge');
      if (!zoneContenu || !zoneActions || !badgeCat) return;

      const candidats = VueAccueil.obtenirCandidatsSurprise();

      // Cas où aucune vidéo ne correspond encore
      if (candidats.length === 0) {
        VueAccueil.idSurpriseActuelle = null;
        badgeCat.textContent = 'Rayon vide';
        badgeCat.className = 'badge badge-taille';

        if (VueAccueil.uniquementSurTel && App.etat.catalogue.length > 0) {
          zoneContenu.innerHTML =
            '<div class="surprise-titre">Aucune K7 sur ton téléphone</div>' +
            '<div class="surprise-dossier">Décoche l’option ci-dessus pour piocher dans ton disque dur, ou scanne le dossier vidéo de ton Honor 200.</div>';
        } else {
          zoneContenu.innerHTML =
            '<div class="surprise-titre">Bienvenue dans ton Vidéo-Club 90’s !</div>' +
            '<div class="surprise-dossier">Ouvre l’onglet « Scan &amp; USB » en bas de l’écran pour scanner ton disque dur une première fois.</div>';
        }

        zoneActions.innerHTML =
          '<button type="button" id="btn-surprise-aller-scan" class="btn btn-primaire">🔌 Aller au Scan &amp; USB</button>';

        const btnScan = document.getElementById('btn-surprise-aller-scan');
        if (btnScan) {
          btnScan.addEventListener('click', function () {
            App.naviguerVers('fichiers');
          });
        }
        return;
      }

      // Vérifie que la K7 affichée fait toujours partie des candidats valides
      let video = null;
      for (let i = 0; i < candidats.length; i++) {
        if (candidats[i].idVideo === VueAccueil.idSurpriseActuelle) {
          video = candidats[i];
          break;
        }
      }

      if (!video) {
        const idx = Math.floor(Math.random() * candidats.length);
        video = candidats[idx];
        VueAccueil.idSurpriseActuelle = video.idVideo;
      }

      // Mise à jour du bandeau catégorie
      badgeCat.textContent = video.categorie || 'Collection';
      badgeCat.className = 'badge ' + VueAccueil.obtenirClasseBadgeCategorie(video.categorie);

      // Badges de présence Disque / Téléphone
      let badgesPresenceHtml = '';
      if (video.surTelephone && video.surDisque) {
        badgesPresenceHtml =
          '<span class="badge badge-tel">📱 Sur le téléphone</span>' +
          '<span class="badge badge-disque">💾 Aussi sur le disque</span>';
      } else if (video.surTelephone) {
        badgesPresenceHtml = '<span class="badge badge-tel">📱 Sur le téléphone</span>';
      } else {
        badgesPresenceHtml = '<span class="badge badge-disque-seul">💾 Disque dur uniquement</span>';
      }

      const tailleHtml = video.tailleLisible
        ? '<span class="badge badge-taille">' + App.echapperHtml(video.tailleLisible) + '</span>'
        : '';

      const precisionDossier = video.sousDossier
        ? 'Dossier : ' + App.echapperHtml(video.sousDossier) + ' • ' + App.echapperHtml(video.nomFichier)
        : 'Fichier : ' + App.echapperHtml(video.nomFichier);

      zoneContenu.innerHTML =
        '<div class="ligne-badges" style="margin-bottom: 8px;">' +
          badgesPresenceHtml +
          tailleHtml +
        '</div>' +
        '<div class="surprise-titre">' + App.echapperHtml(video.titreAffiche || video.nomFichier) + '</div>' +
        '<div class="surprise-dossier">' + precisionDossier + '</div>';

      // Boutons d'action adaptés à l'emplacement de la vidéo
      let boutonsHtml =
        '<button type="button" id="btn-surprise-lire" class="btn btn-primaire">▶ Lire dans VLC</button>';

      if (!video.surTelephone && video.surDisque) {
        boutonsHtml +=
          '<button type="button" id="btn-surprise-copier" class="btn btn-cyan">📥 Copier sur le tel</button>';
      }

      zoneActions.innerHTML = boutonsHtml;

      const btnLire = document.getElementById('btn-surprise-lire');
      if (btnLire) {
        btnLire.addEventListener('click', function () {
          if (window.VueCatalogue && typeof window.VueCatalogue.lancerVideo === 'function') {
            window.VueCatalogue.lancerVideo(video.idVideo);
          }
        });
      }

      const btnCopier = document.getElementById('btn-surprise-copier');
      if (btnCopier) {
        btnCopier.addEventListener('click', function () {
          if (window.VueFichiers && typeof window.VueFichiers.copierVersTelephone === 'function') {
            window.VueFichiers.copierVersTelephone(video.idVideo, btnCopier);
          }
        });
      }
    },

    /**
     * Affiche les 3 cartes de statistiques rapides cliquables
     */
    rendreCompteurs: function () {
      const grille = document.getElementById('grille-stats-accueil');
      if (!grille) return;

      const catalogue = App.etat.catalogue || [];
      let nbSurTel = 0;
      let nbDisqueSeul = 0;

      for (let i = 0; i < catalogue.length; i++) {
        if (catalogue[i].surTelephone) {
          nbSurTel++;
        } else if (catalogue[i].surDisque) {
          nbDisqueSeul++;
        }
      }

      grille.innerHTML =
        '<div class="carte-stat" data-filtre-support="TOUS" style="border-top: 6px solid var(--orange-action);">' +
          '<span class="stat-valeur">' + catalogue.length + '</span>' +
          '<span class="stat-libelle">📼 Total collection</span>' +
        '</div>' +
        '<div class="carte-stat" data-filtre-support="TEL" style="border-top: 6px solid var(--cyan-succes);">' +
          '<span class="stat-valeur">' + nbSurTel + '</span>' +
          '<span class="stat-libelle">📱 Sur mon Honor 200</span>' +
        '</div>' +
        '<div class="carte-stat" data-filtre-support="DISQUE_SEUL" style="border-top: 6px solid var(--jaune-arcade);">' +
          '<span class="stat-valeur">' + nbDisqueSeul + '</span>' +
          '<span class="stat-libelle">💾 Disque dur seul</span>' +
        '</div>';

      grille.querySelectorAll('.carte-stat').forEach(function (carte) {
        carte.addEventListener('click', function () {
          App.ouvrirCatalogueFiltre({
            categorie: 'TOUTES',
            support: carte.dataset.filtreSupport
          });
        });
      });
    },

    /**
     * Affiche les boutons d'accès direct aux catégories (Films, Séries, Journées TV...)
     */
    rendreRayons: function () {
      const grille = document.getElementById('grille-rayons-accueil');
      if (!grille) return;

      const catalogue = App.etat.catalogue || [];
      if (catalogue.length === 0) {
        grille.innerHTML =
          '<div class="aide-champ">Tes rayons (Films, Séries, Journées TV…) apparaîtront automatiquement ici dès ton premier scan.</div>';
        return;
      }

      const compteursParCat = {};
      for (let i = 0; i < catalogue.length; i++) {
        const cat = catalogue[i].categorie || 'Non classé';
        compteursParCat[cat] = (compteursParCat[cat] || 0) + 1;
      }

      const categories = Object.keys(compteursParCat).sort(function (a, b) {
        return a.localeCompare(b, 'fr');
      });

      let html = '';
      categories.forEach(function (cat) {
        const classeCouleur = VueAccueil.obtenirClasseBadgeCategorie(cat);
        html +=
          '<button type="button" class="btn ' + classeCouleur + ' btn-rayon-cat" data-cat="' + App.echapperHtml(cat) + '">' +
            '<span>📁 ' + App.echapperHtml(cat) + '</span>' +
            '<span class="badge badge-taille">' + compteursParCat[cat] + '</span>' +
          '</button>';
      });

      grille.innerHTML = html;

      grille.querySelectorAll('.btn-rayon-cat').forEach(function (bouton) {
        bouton.addEventListener('click', function () {
          App.ouvrirCatalogueFiltre({
            categorie: bouton.dataset.cat,
            support: 'TOUS'
          });
        });
      });
    }
  };

  window.VueAccueil = VueAccueil;
})();