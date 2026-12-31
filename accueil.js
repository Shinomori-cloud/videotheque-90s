/**
 * MODULE VUE ACCUEIL : "LA K7 SURPRISE DU JOUR", COMPTEURS & RAYONS 90'S
 */
(function () {
  const ORDRE_RAYONS = [
    'Films',
    'Séries',
    'Télévision',
    'Dessins animés',
    'Mangas',
    'Disney',
    'Animés US',
    'VHS'
  ];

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
     * Associe une couleur d'étiquette 90's selon le nom du rayon
     */
    obtenirClasseBadgeCategorie: function (categorie) {
      const nom = String(categorie || '').toLowerCase();
      if (nom.indexOf('film') !== -1 || nom.indexOf('disney') !== -1) return 'badge-cat-films';
      if (
        nom.indexOf('série') !== -1 ||
        nom.indexOf('serie') !== -1 ||
        nom.indexOf('manga') !== -1 ||
        nom.indexOf('anim') !== -1 ||
        nom.indexOf('dessin') !== -1
      ) {
        return 'badge-cat-series';
      }
      return 'badge-cat-tv';
    },

    /**
     * Trie les rayons selon l'ordre exact défini pour le Vidéo-Club
     */
    trierNomsRayons: function (nomsRayons) {
      const ordreMinuscule = ORDRE_RAYONS.map(function (r) { return r.toLowerCase(); });
      return nomsRayons.sort(function (a, b) {
        const ia = ordreMinuscule.indexOf(String(a || '').trim().toLowerCase());
        const ib = ordreMinuscule.indexOf(String(b || '').trim().toLowerCase());
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return String(a || '').localeCompare(String(b || ''), 'fr');
      });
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
     * Affiche la fiche de la K7 tirée au sort (sans icônes modernes, sans chemin brut ni taille)
     */
    rendreEncartSurprise: function () {
      const zoneContenu = document.getElementById('surprise-contenu');
      const zoneActions = document.getElementById('zone-action-surprise');
      const badgeCat = document.getElementById('surprise-categorie-badge');
      if (!zoneContenu || !zoneActions || !badgeCat) return;

      const candidats = VueAccueil.obtenirCandidatsSurprise();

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
          '<button type="button" id="btn-surprise-aller-scan" class="btn btn-primaire">Aller au Scan &amp; USB</button>';

        const btnScan = document.getElementById('btn-surprise-aller-scan');
        if (btnScan) {
          btnScan.addEventListener('click', function () {
            App.naviguerVers('fichiers');
          });
        }
        return;
      }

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

      const aCatalogue = Boolean(window.VueCatalogue && typeof VueCatalogue.obtenirInfosAffichage === 'function');
      const infos = aCatalogue
        ? VueCatalogue.obtenirInfosAffichage(video)
        : {
            titre: video.titreNormalise || video.titreAffiche || video.nomFichier,
            annee: video.annee || '',
            realisateur: video.realisateur || '',
            rayon: video.categorie || 'Collection',
            estDossier: Boolean(video.sousDossier)
          };

      badgeCat.textContent = infos.rayon || 'Collection';
      badgeCat.className = 'badge ' + VueAccueil.obtenirClasseBadgeCategorie(infos.rayon);

      let badgesPresenceHtml = '';
      if (video.surTelephone && video.surDisque) {
        badgesPresenceHtml =
          '<span class="badge badge-tel">Sur le téléphone</span>' +
          '<span class="badge badge-disque">Aussi sur le disque</span>';
      } else if (video.surTelephone) {
        badgesPresenceHtml = '<span class="badge badge-tel">Sur le téléphone</span>';
      } else {
        badgesPresenceHtml = '<span class="badge badge-disque-seul">Disque dur uniquement</span>';
      }

      const detailsSousTitre = [];
      if (infos.annee) detailsSousTitre.push(App.echapperHtml(infos.annee));
      if (infos.realisateur) detailsSousTitre.push(App.echapperHtml(infos.realisateur));

      if (infos.estDossier && window.VueCatalogue && typeof VueCatalogue.harmoniserNomEpisode === 'function') {
        detailsSousTitre.push(App.echapperHtml(VueCatalogue.harmoniserNomEpisode(video.nomFichier, infos.titre)));
      }

      const ligneDetailHtml = detailsSousTitre.length > 0
        ? '<div class="surprise-dossier">' + detailsSousTitre.join(' • ') + '</div>'
        : '';

      zoneContenu.innerHTML =
        '<div class="ligne-badges" style="margin-bottom: 8px;">' +
          badgesPresenceHtml +
        '</div>' +
        '<div class="surprise-titre">' + App.echapperHtml(infos.titre) + '</div>' +
        ligneDetailHtml;

      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      let boutonsHtml =
        '<button type="button" id="btn-surprise-lire" class="btn btn-primaire">Lire dans ' + nomLecteur + '</button>';

      if (!video.surTelephone && video.surDisque) {
        boutonsHtml +=
          '<button type="button" id="btn-surprise-copier" class="btn btn-cyan">Copier sur le tel</button>';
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
     * Affiche les 3 cartes de statistiques rapides en nombre de K7 (cohérent avec le Catalogue)
     */
    rendreCompteurs: function () {
      const grille = document.getElementById('grille-stats-accueil');
      if (!grille) return;

      const catalogue = App.etat.catalogue || [];
      const peutGrouper = Boolean(window.VueCatalogue && typeof VueCatalogue.construireGroupesK7 === 'function');

      let nbTotal = 0;
      let nbSurTel = 0;
      let nbDisqueSeul = 0;

      if (peutGrouper) {
        nbTotal = VueCatalogue.construireGroupesK7(catalogue).liste.length;
        nbSurTel = VueCatalogue.construireGroupesK7(
          catalogue.filter(function (v) { return Boolean(v.surTelephone); })
        ).liste.length;
        nbDisqueSeul = VueCatalogue.construireGroupesK7(
          catalogue.filter(function (v) { return !v.surTelephone && Boolean(v.surDisque); })
        ).liste.length;
      } else {
        nbTotal = catalogue.length;
        for (let i = 0; i < catalogue.length; i++) {
          if (catalogue[i].surTelephone) nbSurTel++;
          else if (catalogue[i].surDisque) nbDisqueSeul++;
        }
      }

      grille.innerHTML =
        '<div class="carte-stat" data-filtre-support="TOUS" style="border-top: 6px solid var(--orange-action);">' +
          '<span class="stat-valeur">' + nbTotal + '</span>' +
          '<span class="stat-libelle">Total collection (K7)</span>' +
        '</div>' +
        '<div class="carte-stat" data-filtre-support="TEL" style="border-top: 6px solid var(--cyan-succes);">' +
          '<span class="stat-valeur">' + nbSurTel + '</span>' +
          '<span class="stat-libelle">Sur mon Honor 200</span>' +
        '</div>' +
        '<div class="carte-stat" data-filtre-support="DISQUE_SEUL" style="border-top: 6px solid var(--jaune-arcade);">' +
          '<span class="stat-valeur">' + nbDisqueSeul + '</span>' +
          '<span class="stat-libelle">Disque dur seul</span>' +
        '</div>';

      grille.querySelectorAll('.carte-stat').forEach(function (carte) {
        carte.addEventListener('click', function () {
          if (App.etat && App.etat.filtresCatalogue) {
            App.etat.filtresCatalogue.tags = [];
          }
          App.ouvrirCatalogueFiltre({
            categorie: 'TOUTES',
            support: carte.dataset.filtreSupport
          });
        });
      });
    },

    /**
     * Affiche les boutons d'accès direct aux 8 rayons dans l'ordre exact choisi
     */
    rendreRayons: function () {
      const grille = document.getElementById('grille-rayons-accueil');
      if (!grille) return;

      const catalogue = App.etat.catalogue || [];
      if (catalogue.length === 0) {
        grille.innerHTML =
          '<div class="aide-champ">Tes rayons apparaîtront automatiquement ici dès ton premier scan.</div>';
        return;
      }

      const peutGrouper = Boolean(window.VueCatalogue && typeof VueCatalogue.construireGroupesK7 === 'function');
      const elements = peutGrouper ? VueCatalogue.construireGroupesK7(catalogue).liste : catalogue;

      const compteursParCat = {};
      for (let i = 0; i < elements.length; i++) {
        const cat = (peutGrouper ? elements[i].rayon : elements[i].categorie) || 'Non classé';
        compteursParCat[cat] = (compteursParCat[cat] || 0) + 1;
      }

      const categories = VueAccueil.trierNomsRayons(Object.keys(compteursParCat));

      let html = '';
      categories.forEach(function (cat) {
        const classeCouleur = VueAccueil.obtenirClasseBadgeCategorie(cat);
        html +=
          '<button type="button" class="btn ' + classeCouleur + ' btn-rayon-cat" data-cat="' + App.echapperHtml(cat) + '">' +
            '<span>' + App.echapperHtml(cat) + '</span>' +
            '<span class="badge badge-taille">' + compteursParCat[cat] + ' K7</span>' +
          '</button>';
      });

      grille.innerHTML = html;

      grille.querySelectorAll('.btn-rayon-cat').forEach(function (bouton) {
        bouton.addEventListener('click', function () {
          if (App.etat && App.etat.filtresCatalogue) {
            App.etat.filtresCatalogue.tags = [];
          }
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
