/**
 * MODULE VUE CATALOGUE : RAYONS DE CASSETTES VHS, POCHETTES TMDB & LANCEMENT VLC
 */
(function () {
  const VueCatalogue = {
    groupesCourants: {},
    groupeModaleActif: null,

    /**
     * Branche les filtres, la recherche, la bascule Rayons/Liste et la modale Fiche K7
     */
    initialiser: function () {
      if (!App.etat.filtresCatalogue.modeAffichage) {
        App.etat.filtresCatalogue.modeAffichage = 'RAYONS';
      }

      const champRecherche = document.getElementById('champ-recherche-catalogue');
      if (champRecherche) {
        champRecherche.addEventListener('input', function () {
          App.etat.filtresCatalogue.recherche = champRecherche.value.trim();
          VueCatalogue.rendreListeUniquement();
        });
      }

      const selectTri = document.getElementById('select-tri-catalogue');
      if (selectTri) {
        selectTri.addEventListener('change', function () {
          App.etat.filtresCatalogue.tri = selectTri.value;
          VueCatalogue.rendreListeUniquement();
        });
      }

      const btnMode = document.getElementById('btn-mode-affichage');
      if (btnMode) {
        btnMode.addEventListener('click', function () {
          const actuel = App.etat.filtresCatalogue.modeAffichage || 'RAYONS';
          App.etat.filtresCatalogue.modeAffichage = actuel === 'RAYONS' ? 'LISTE' : 'RAYONS';
          VueCatalogue.synchroniserControlesFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      const conteneurSupport = document.getElementById('puces-support');
      if (conteneurSupport) {
        conteneurSupport.addEventListener('click', function (e) {
          const puce = e.target.closest('.puce-filtre');
          if (!puce || !puce.dataset.support) return;

          App.etat.filtresCatalogue.support = puce.dataset.support;
          VueCatalogue.synchroniserControlesFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      const conteneurCategories = document.getElementById('puces-categories');
      if (conteneurCategories) {
        conteneurCategories.addEventListener('click', function (e) {
          const puce = e.target.closest('.puce-filtre');
          if (!puce || !puce.dataset.categorie) return;

          App.etat.filtresCatalogue.categorie = puce.dataset.categorie;
          VueCatalogue.rendrePucesCategories();
          VueCatalogue.rendreListeUniquement();
        });
      }

      // Délégation des clics sur les cassettes et cartes du catalogue
      const listeCatalogue = document.getElementById('liste-catalogue');
      if (listeCatalogue) {
        listeCatalogue.addEventListener('click', function (e) {
          const boutonAction = e.target.closest('[data-action-k7]');
          if (boutonAction) {
            e.stopPropagation();
            VueCatalogue.executerActionBouton(boutonAction);
            return;
          }

          const boitier = e.target.closest('[data-ouvrir-groupe]');
          if (boitier && boitier.dataset.ouvrirGroupe) {
            VueCatalogue.ouvrirModaleFicheK7(boitier.dataset.ouvrirGroupe);
          }
        });
      }

      // Délégation des clics dans la modale Fiche K7 détaillée
      const modaleDetail = document.getElementById('modale-detail-k7');
      const btnFermerDetail = document.getElementById('btn-fermer-detail-k7');
      if (btnFermerDetail) {
        btnFermerDetail.addEventListener('click', function () {
          VueCatalogue.fermerModaleFicheK7();
        });
      }
      if (modaleDetail) {
        modaleDetail.addEventListener('click', function (e) {
          if (e.target === modaleDetail) {
            VueCatalogue.fermerModaleFicheK7();
            return;
          }
          const boutonAction = e.target.closest('[data-action-k7]');
          if (boutonAction) {
            VueCatalogue.executerActionBouton(boutonAction);
          }
        });
      }
    },

    /**
     * Exécute une action sur une vidéo ou un groupe (Lire, Copier, Supprimer, Recherche TMDB manuelle)
     */
    executerActionBouton: function (boutonAction) {
      const action = boutonAction.dataset.actionK7;
      const idVideo = boutonAction.dataset.idVideo;
      const cleGroupe = boutonAction.dataset.cleGroupe;

      if (action === 'OUVRIR_FICHE' && cleGroupe) {
        VueCatalogue.ouvrirModaleFicheK7(cleGroupe);
        return;
      }

      if (action === 'RECHERCHER_TMDB_MANUEL' && cleGroupe) {
        VueCatalogue.rechercherTmdbManuelPourGroupe(cleGroupe, boutonAction);
        return;
      }

      if (!idVideo) return;

      if (action === 'LIRE') {
        VueCatalogue.lancerVideo(idVideo);
      } else if (action === 'COPIER_TEL') {
        if (window.VueFichiers && typeof window.VueFichiers.copierVersTelephone === 'function') {
          window.VueFichiers.copierVersTelephone(idVideo, boutonAction);
        }
      } else if (action === 'SUPPRIMER_TEL') {
        if (window.VueFichiers && typeof window.VueFichiers.supprimerDuTelephone === 'function') {
          window.VueFichiers.supprimerDuTelephone(idVideo, boutonAction);
        }
      }
    },

    /**
     * Synchronise l'état visuel des champs, puces et bouton de vue
     */
    synchroniserControlesFiltres: function () {
      const filtres = App.etat.filtresCatalogue;

      const champRecherche = document.getElementById('champ-recherche-catalogue');
      if (champRecherche && champRecherche.value !== filtres.recherche) {
        champRecherche.value = filtres.recherche;
      }

      const selectTri = document.getElementById('select-tri-catalogue');
      if (selectTri && selectTri.value !== filtres.tri) {
        selectTri.value = filtres.tri;
      }

      const btnMode = document.getElementById('btn-mode-affichage');
      if (btnMode) {
        const estRayons = (filtres.modeAffichage || 'RAYONS') === 'RAYONS';
        btnMode.textContent = estRayons ? '📋 Vue Liste' : '📼 Rayons VHS';
      }

      document.querySelectorAll('#puces-support .puce-filtre').forEach(function (puce) {
        puce.classList.toggle('actif', puce.dataset.support === filtres.support);
      });
    },

    /**
     * Associe la couleur d'étiquette 90's selon la catégorie
     */
    obtenirClasseBadgeCategorie: function (categorie) {
      const nom = String(categorie || '').toLowerCase();
      if (nom.indexOf('film') !== -1) return 'badge-cat-films';
      if (nom.indexOf('série') !== -1 || nom.indexOf('serie') !== -1 || nom.indexOf('anim') !== -1 || nom.indexOf('oav') !== -1) {
        return 'badge-cat-series';
      }
      return 'badge-cat-tv';
    },

    /**
     * Retourne les infos normalisées (TMDB si disponible, sinon extraction locale du nom de fichier)
     */
    obtenirInfosAffichage: function (video) {
      let analyseLocale = null;
      if ((!video.titreNormalise || !video.annee || !video.realisateur) && window.MoteurTmdb && typeof MoteurTmdb.analyserMedia === 'function') {
        analyseLocale = MoteurTmdb.analyserMedia(video);
      }

      const titre = video.titreNormalise || (analyseLocale && analyseLocale.titreRequete) || video.titreAffiche || video.nomFichier || 'Sans titre';
      const annee = video.annee || (analyseLocale && analyseLocale.annee) || '';
      const realisateur = video.realisateur || (analyseLocale && analyseLocale.realisateur) || '';
      const typeMedia = video.typeMedia || (analyseLocale && analyseLocale.typeMedia) || 'Film';
      const afficheUrl = video.afficheUrl || '';

      return {
        titre: titre,
        annee: annee,
        realisateur: realisateur,
        typeMedia: typeMedia,
        afficheUrl: afficheUrl
      };
    },

    /**
     * Redessine les puces de catégories et la galerie de cassettes
     */
    rendre: function () {
      VueCatalogue.synchroniserControlesFiltres();
      VueCatalogue.rendrePucesCategories();
      VueCatalogue.rendreListeUniquement();
      if (VueCatalogue.groupeModaleActif) {
        VueCatalogue.rafraichirModaleSiOuverte();
      }
    },

    /**
     * Génère les boutons de filtre pour chaque rayon existant dans le catalogue
     */
    rendrePucesCategories: function () {
      const conteneur = document.getElementById('puces-categories');
      if (!conteneur) return;

      const catalogue = App.etat.catalogue || [];
      const ensembleCategories = {};

      for (let i = 0; i < catalogue.length; i++) {
        const cat = catalogue[i].categorie || 'Non classé';
        ensembleCategories[cat] = (ensembleCategories[cat] || 0) + 1;
      }

      const nomsCategories = Object.keys(ensembleCategories).sort(function (a, b) {
        return a.localeCompare(b, 'fr');
      });

      if (
        App.etat.filtresCatalogue.categorie !== 'TOUTES' &&
        !ensembleCategories[App.etat.filtresCatalogue.categorie]
      ) {
        App.etat.filtresCatalogue.categorie = 'TOUTES';
      }

      const catActive = App.etat.filtresCatalogue.categorie;
      let html =
        '<button type="button" class="puce-filtre ' +
        (catActive === 'TOUTES' ? 'actif' : '') +
        '" data-categorie="TOUTES">Tous les rayons</button>';

      nomsCategories.forEach(function (cat) {
        const classeActive = catActive === cat ? 'actif' : '';
        html +=
          '<button type="button" class="puce-filtre ' + classeActive + '" data-categorie="' + App.echapperHtml(cat) + '">' +
            App.echapperHtml(cat) + ' (' + ensembleCategories[cat] + ')' +
          '</button>';
      });

      conteneur.innerHTML = html;
    },

    /**
     * Regroupe les épisodes d'une même série en un seul boîtier VHS pour l'affichage en rayon
     */
    construireGroupesK7: function (videosFiltrees) {
      const mapGroupes = {};
      const listeGroupes = [];

      for (let i = 0; i < videosFiltrees.length; i++) {
        const v = videosFiltrees[i];
        const infos = VueCatalogue.obtenirInfosAffichage(v);
        const cat = v.categorie || 'Non classé';

        const estSerie = infos.typeMedia.indexOf('Série') !== -1;
        let cleGroupe = 'FILM__' + v.idVideo;

        if (estSerie) {
          if (v.tmdbId) {
            cleGroupe = 'SERIE_TMDB__' + cat + '__' + v.tmdbId;
          } else if (v.sousDossier) {
            const segments = v.sousDossier.split('/').map(function (s) { return s.trim(); }).filter(Boolean);
            let nomSerieDossier = segments[0] || '';
            if (/^(?:saison|season|s)\s*\d{1,2}$/i.test(nomSerieDossier)) {
              nomSerieDossier = infos.titre;
            }
            cleGroupe = 'SERIE_DOSSIER__' + cat + '__' + nomSerieDossier.toLowerCase();
          } else {
            cleGroupe = 'SERIE_TITRE__' + cat + '__' + infos.titre.toLowerCase();
          }
        }

        if (!mapGroupes[cleGroupe]) {
          const nouveauGroupe = {
            cleGroupe: cleGroupe,
            categorie: cat,
            estSerie: estSerie,
            titre: infos.titre,
            annee: infos.annee,
            realisateur: infos.realisateur,
            afficheUrl: infos.afficheUrl,
            typeMedia: infos.typeMedia,
            surTelephone: Boolean(v.surTelephone),
            surDisque: Boolean(v.surDisque),
            tailleTotale: Number(v.tailleOctets) || 0,
            videos: [v]
          };
          mapGroupes[cleGroupe] = nouveauGroupe;
          listeGroupes.push(nouveauGroupe);
        } else {
          const g = mapGroupes[cleGroupe];
          g.videos.push(v);
          g.tailleTotale += Number(v.tailleOctets) || 0;
          if (v.surTelephone) g.surTelephone = true;
          if (v.surDisque) g.surDisque = true;
          if (!g.afficheUrl && infos.afficheUrl) g.afficheUrl = infos.afficheUrl;
          if (!g.annee && infos.annee) g.annee = infos.annee;
          if (!g.realisateur && infos.realisateur) g.realisateur = infos.realisateur;
          if (v.titreNormalise) g.titre = v.titreNormalise;
        }
      }

      return {
        map: mapGroupes,
        liste: listeGroupes
      };
    },

    /**
     * Trie une liste de vidéos ou de boîtiers K7 selon le critère actif
     */
    trierElements: function (elements, modeTri, estGroupe) {
      elements.sort(function (a, b) {
        const infosA = estGroupe ? a : VueCatalogue.obtenirInfosAffichage(a);
        const infosB = estGroupe ? b : VueCatalogue.obtenirInfosAffichage(b);

        const titreA = infosA.titre || '';
        const titreB = infosB.titre || '';
        const anneeA = parseInt(infosA.annee, 10) || 0;
        const anneeB = parseInt(infosB.annee, 10) || 0;
        const tailleA = estGroupe ? a.tailleTotale : (Number(a.tailleOctets) || 0);
        const tailleB = estGroupe ? b.tailleTotale : (Number(b.tailleOctets) || 0);

        switch (modeTri) {
          case 'TITRE_DESC':
            return titreB.localeCompare(titreA, 'fr', { numeric: true });
          case 'ANNEE_DESC':
            if (anneeB !== anneeA) return anneeB - anneeA;
            return titreA.localeCompare(titreB, 'fr', { numeric: true });
          case 'ANNEE_ASC':
            if (anneeA !== anneeB) {
              if (!anneeA) return 1;
              if (!anneeB) return -1;
              return anneeA - anneeB;
            }
            return titreA.localeCompare(titreB, 'fr', { numeric: true });
          case 'TAILLE_DESC':
            return tailleB - tailleA;
          case 'TAILLE_ASC':
            return tailleA - tailleB;
          case 'DOSSIER_ASC': {
            const dosA = estGroupe ? (a.videos[0].sousDossier || '') : (a.sousDossier || '');
            const dosB = estGroupe ? (b.videos[0].sousDossier || '') : (b.sousDossier || '');
            const comp = dosA.localeCompare(dosB, 'fr', { numeric: true });
            return comp !== 0 ? comp : titreA.localeCompare(titreB, 'fr', { numeric: true });
          }
          case 'TITRE_ASC':
          default:
            return titreA.localeCompare(titreB, 'fr', { numeric: true });
        }
      });
    },

    /**
     * Filtre, trie et affiche soit les Rayons VHS illustrés, soit la Vue Liste classique
     */
    rendreListeUniquement: function () {
      const conteneur = document.getElementById('liste-catalogue');
      const elCompteur = document.getElementById('compteur-catalogue');
      if (!conteneur) return;

      const catalogue = App.etat.catalogue || [];
      const filtres = App.etat.filtresCatalogue;
      const terme = (filtres.recherche || '').toLowerCase();
      const modeRayons = (filtres.modeAffichage || 'RAYONS') === 'RAYONS';

      // 1. Filtrage (inclut le titre normalisé, l'année et le réalisateur)
      const resultats = catalogue.filter(function (video) {
        if (filtres.support === 'TEL' && !video.surTelephone) {
          return false;
        }
        if (filtres.support === 'DISQUE_SEUL' && (video.surTelephone || !video.surDisque)) {
          return false;
        }
        if (filtres.categorie !== 'TOUTES' && (video.categorie || 'Non classé') !== filtres.categorie) {
          return false;
        }

        if (terme) {
          const infos = VueCatalogue.obtenirInfosAffichage(video);
          const blocRecherche = (
            infos.titre + ' ' +
            infos.annee + ' ' +
            infos.realisateur + ' ' +
            (video.titreAffiche || '') + ' ' +
            (video.nomFichier || '') + ' ' +
            (video.categorie || '') + ' ' +
            (video.sousDossier || '')
          ).toLowerCase();

          if (blocRecherche.indexOf(terme) === -1) {
            return false;
          }
        }

        return true;
      });

      // 2. Mise à jour du compteur rétro
      if (elCompteur) {
        elCompteur.textContent = resultats.length + (resultats.length > 1 ? ' fichiers' : ' fichier');
      }

      // 3. Affichage si aucun résultat
      if (resultats.length === 0) {
        conteneur.className = 'grille-catalogue';
        if (catalogue.length === 0) {
          conteneur.innerHTML =
            '<div class="etat-vide" style="grid-column: 1 / -1;">' +
              '<div style="font-size: 2rem;">📼</div>' +
              '<div style="font-weight: 900; font-size: 1.1rem;">Aucune cassette enregistrée</div>' +
              '<p class="aide-champ">Rends-toi dans l’onglet « Scan &amp; USB » pour scanner ton disque dur ou ton téléphone.</p>' +
            '</div>';
        } else {
          conteneur.innerHTML =
            '<div class="etat-vide" style="grid-column: 1 / -1;">' +
              '<div style="font-size: 1.8rem;">🔍</div>' +
              '<div style="font-weight: 900;">Aucune K7 ne correspond à tes filtres actuels</div>' +
              '<button type="button" id="btn-reinitialiser-filtres" class="btn btn-secondaire btn-petit">Réinitialiser les filtres</button>' +
            '</div>';

          const btnReset = document.getElementById('btn-reinitialiser-filtres');
          if (btnReset) {
            btnReset.addEventListener('click', function () {
              App.etat.filtresCatalogue.recherche = '';
              App.etat.filtresCatalogue.support = 'TOUS';
              App.etat.filtresCatalogue.categorie = 'TOUTES';
              VueCatalogue.rendre();
            });
          }
        }
        return;
      }

      // 4. Construction des groupes K7 (utile en mode Rayons et pour la modale détail)
      const regroupement = VueCatalogue.construireGroupesK7(resultats);
      VueCatalogue.groupesCourants = regroupement.map;

      if (modeRayons) {
        conteneur.className = 'conteneur-rayons-vhs';
        conteneur.innerHTML = VueCatalogue.construireHtmlRayons(regroupement.liste, filtres.tri);
      } else {
        conteneur.className = 'grille-catalogue';
        VueCatalogue.trierElements(resultats, filtres.tri, false);
        conteneur.innerHTML = VueCatalogue.construireHtmlListe(resultats);
      }
    },

    /**
     * Génère les étagères par rayon avec les cassettes VHS alignées et leurs pochettes
     */
    construireHtmlRayons: function (listeGroupes, modeTri) {
      const parRayon = {};
      for (let i = 0; i < listeGroupes.length; i++) {
        const g = listeGroupes[i];
        if (!parRayon[g.categorie]) {
          parRayon[g.categorie] = [];
        }
        parRayon[g.categorie].push(g);
      }

      const nomsRayons = Object.keys(parRayon).sort(function (a, b) {
        return a.localeCompare(b, 'fr');
      });

      const sectionsHtml = [];

      for (let r = 0; r < nomsRayons.length; r++) {
        const nomRayon = nomsRayons[r];
        const cassettes = parRayon[nomRayon];
        VueCatalogue.trierElements(cassettes, modeTri, true);

        const itemsHtml = [];
        for (let c = 0; c < cassettes.length; c++) {
          const k7 = cassettes[c];
          const classeSupport = k7.surTelephone ? 'sur-tel' : 'disque-seul';
          const pastilleSupport = k7.surTelephone ? '📱' : '💾';
          const nbVideos = k7.videos.length;

          const metaParties = [];
          if (k7.annee) metaParties.push(App.echapperHtml(k7.annee));
          if (k7.realisateur) metaParties.push(App.echapperHtml(k7.realisateur));
          const sousLigneMeta = metaParties.length > 0
            ? metaParties.join(' • ')
            : App.echapperHtml(k7.typeMedia);

          const badgeSerie = (k7.estSerie || nbVideos > 1)
            ? '<span class="vhs-badge-episodes">' + nbVideos + ' ép.</span>'
            : '';

          let visuelPochette = '';
          if (k7.afficheUrl) {
            visuelPochette =
              '<img class="vhs-image-affiche" src="' + App.echapperHtml(k7.afficheUrl) + '" alt="' + App.echapperHtml(k7.titre) + '" loading="lazy" />';
          } else {
            visuelPochette =
              '<div class="vhs-pochette-secours">' +
                '<span class="vhs-secours-logo">VHS 90</span>' +
                '<span class="vhs-secours-titre">' + App.echapperHtml(k7.titre) + '</span>' +
                (k7.annee ? '<span class="vhs-secours-annee">' + App.echapperHtml(k7.annee) + '</span>' : '') +
              '</div>';
          }

          let actionRapide = '';
          if (nbVideos === 1) {
            actionRapide =
              '<button type="button" class="btn btn-primaire btn-petit vhs-btn-rapide" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(k7.videos[0].idVideo) + '">' +
                '▶ Lire' +
              '</button>';
          } else {
            actionRapide =
              '<button type="button" class="btn btn-cyan btn-petit vhs-btn-rapide" data-action-k7="OUVRIR_FICHE" data-cle-groupe="' + App.echapperHtml(k7.cleGroupe) + '">' +
                '📂 Épisodes (' + nbVideos + ')' +
              '</button>';
          }

          itemsHtml.push(
            '<article class="boitier-vhs ' + classeSupport + '" data-ouvrir-groupe="' + App.echapperHtml(k7.cleGroupe) + '">' +
              '<div class="vhs-cadre-affiche">' +
                '<div class="vhs-tranche-gauche ' + classeSupport + '"></div>' +
                visuelPochette +
                '<span class="vhs-pastille-support" title="' + (k7.surTelephone ? 'Présent sur le téléphone' : 'Sur le disque dur') + '">' + pastilleSupport + '</span>' +
                badgeSerie +
              '</div>' +
              '<div class="vhs-legende">' +
                '<h3 class="vhs-titre-normalise">' + App.echapperHtml(k7.titre) + '</h3>' +
                '<div class="vhs-meta-ligne">' + sousLigneMeta + '</div>' +
                actionRapide +
              '</div>' +
            '</article>'
          );
        }

        sectionsHtml.push(
          '<section class="rayon-etagere">' +
            '<div class="entete-rayon-etagere">' +
              '<h2 class="titre-rayon-neon">📼 ' + App.echapperHtml(nomRayon) + '</h2>' +
              '<span class="compteur-retro">' + cassettes.length + (cassettes.length > 1 ? ' K7' : ' K7') + '</span>' +
            '</div>' +
            '<div class="rangee-cassettes">' +
              itemsHtml.join('') +
            '</div>' +
            '<div class="planche-etagere"></div>' +
          '</section>'
        );
      }

      return sectionsHtml.join('');
    },

    /**
     * Génère la vue Liste détaillée (cartes horizontales avec chemins de fichiers)
     */
    construireHtmlListe: function (resultats) {
      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      const morceauxHtml = [];

      for (let i = 0; i < resultats.length; i++) {
        const v = resultats[i];
        const infos = VueCatalogue.obtenirInfosAffichage(v);
        const classeTranche = v.surTelephone ? 'sur-tel' : 'disque-seul';
        const classeCat = VueCatalogue.obtenirClasseBadgeCategorie(v.categorie);

        let badgesEmplacement = '';
        if (v.surTelephone && v.surDisque) {
          badgesEmplacement =
            '<span class="badge badge-tel">📱 Téléphone</span>' +
            '<span class="badge badge-disque">💾 + Disque</span>';
        } else if (v.surTelephone) {
          badgesEmplacement = '<span class="badge badge-tel">📱 Téléphone</span>';
        } else {
          badgesEmplacement = '<span class="badge badge-disque-seul">💾 Disque seul</span>';
        }

        const badgeTaille = v.tailleLisible
          ? '<span class="badge badge-taille">' + App.echapperHtml(v.tailleLisible) + '</span>'
          : '';

        const metaInfos = [];
        if (infos.annee) metaInfos.push(infos.annee);
        if (infos.realisateur) metaInfos.push(infos.realisateur);
        const ligneAnneeReal = metaInfos.length > 0
          ? '<div style="font-size: 0.82rem; color: var(--neon-cyan); font-weight: 700; margin-top: 2px;">' + App.echapperHtml(metaInfos.join(' • ')) + '</div>'
          : '';

        const sousTitreChemin = v.sousDossier
          ? '📂 ' + App.echapperHtml(v.sousDossier) + ' • ' + App.echapperHtml(v.nomFichier)
          : App.echapperHtml(v.nomFichier);

        let boutonsGestion = '';
        if (v.surDisque && !v.surTelephone) {
          boutonsGestion +=
            '<button type="button" class="btn btn-cyan btn-petit" data-action-k7="COPIER_TEL" data-id-video="' + App.echapperHtml(v.idVideo) + '">' +
              '📥 Copier sur tel' +
            '</button>';
        }
        if (v.surTelephone) {
          boutonsGestion +=
            '<button type="button" class="btn btn-danger btn-petit" data-action-k7="SUPPRIMER_TEL" data-id-video="' + App.echapperHtml(v.idVideo) + '">' +
              '🗑️ Retirer du tel' +
            '</button>';
        }

        const miniature = infos.afficheUrl
          ? '<img src="' + App.echapperHtml(infos.afficheUrl) + '" alt="" style="width: 68px; object-fit: cover; flex-shrink: 0; border-right: 1px solid rgba(0,229,255,0.3);" loading="lazy" />'
          : '';

        morceauxHtml.push(
          '<article class="carte-video">' +
            '<div class="tranche-k7 ' + classeTranche + '"></div>' +
            miniature +
            '<div class="corps-carte-video">' +
              '<div>' +
                '<div class="ligne-badges" style="margin-bottom: 8px;">' +
                  '<span class="badge ' + classeCat + '">' + App.echapperHtml(v.categorie || 'Collection') + '</span>' +
                  badgesEmplacement +
                  badgeTaille +
                '</div>' +
                '<h3 class="titre-video">' + App.echapperHtml(infos.titre) + '</h3>' +
                ligneAnneeReal +
                '<div class="chemin-video">' + sousTitreChemin + '</div>' +
              '</div>' +
              '<div class="actions-carte">' +
                '<button type="button" class="btn btn-primaire btn-petit" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(v.idVideo) + '">' +
                  '▶ Lire (' + nomLecteur + ')' +
                '</button>' +
                boutonsGestion +
              '</div>' +
            '</div>' +
          '</article>'
        );
      }

      return morceauxHtml.join('');
    },

    /**
     * Ouvre la modale Fiche K7 (affiche grand format, liste des épisodes/fichiers, correction TMDB)
     */
    ouvrirModaleFicheK7: function (cleGroupe) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      const modale = document.getElementById('modale-detail-k7');
      const contenu = document.getElementById('detail-k7-contenu');
      const badge = document.getElementById('detail-k7-badge');
      if (!groupe || !modale || !contenu) return;

      VueCatalogue.groupeModaleActif = cleGroupe;
      if (badge) {
        badge.textContent = '📼 ' + (groupe.categorie || 'FICHE K7').toUpperCase();
      }

      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      const metaParties = [];
      if (groupe.annee) metaParties.push(App.echapperHtml(groupe.annee));
      if (groupe.realisateur) metaParties.push(App.echapperHtml(groupe.realisateur));
      if (groupe.typeMedia) metaParties.push(App.echapperHtml(groupe.typeMedia));

      const blocAffiche = groupe.afficheUrl
        ? '<img src="' + App.echapperHtml(groupe.afficheUrl) + '" alt="' + App.echapperHtml(groupe.titre) + '" style="width: 110px; border-radius: 6px; border: 1.5px solid var(--neon-cyan); flex-shrink: 0; object-fit: cover;" />'
        : '';

      // Tri chronologique des fichiers/épisodes à l'intérieur du boîtier
      const fichiersTries = groupe.videos.slice().sort(function (a, b) {
        const compDossier = (a.sousDossier || '').localeCompare(b.sousDossier || '', 'fr', { numeric: true });
        if (compDossier !== 0) return compDossier;
        return (a.nomFichier || '').localeCompare(b.nomFichier || '', 'fr', { numeric: true });
      });

      const lignesFichiers = [];
      for (let i = 0; i < fichiersTries.length; i++) {
        const f = fichiersTries[i];
        const etiquetteDossier = f.sousDossier ? ('📂 ' + App.echapperHtml(f.sousDossier) + ' — ') : '';
        const badgeTel = f.surTelephone
          ? '<span class="badge badge-tel">📱 Tel</span>'
          : '<span class="badge badge-disque-seul">💾 Disque</span>';

        let btnTransfert = '';
        if (f.surDisque && !f.surTelephone) {
          btnTransfert =
            '<button type="button" class="btn btn-cyan btn-petit" data-action-k7="COPIER_TEL" data-id-video="' + App.echapperHtml(f.idVideo) + '">📥 Tel</button>';
        } else if (f.surTelephone) {
          btnTransfert =
            '<button type="button" class="btn btn-danger btn-petit" data-action-k7="SUPPRIMER_TEL" data-id-video="' + App.echapperHtml(f.idVideo) + '">🗑️</button>';
        }

        lignesFichiers.push(
          '<div class="ligne-episode-k7">' +
            '<div style="min-width: 0; flex: 1;">' +
              '<div style="font-weight: 700; font-size: 0.86rem; word-break: break-word;">' +
                etiquetteDossier + App.echapperHtml(f.nomFichier) +
              '</div>' +
              '<div style="display: flex; gap: 6px; align-items: center; margin-top: 4px;">' +
                badgeTel +
                (f.tailleLisible ? '<span class="badge badge-taille">' + App.echapperHtml(f.tailleLisible) + '</span>' : '') +
              '</div>' +
            '</div>' +
            '<div style="display: flex; gap: 6px; flex-shrink: 0;">' +
              '<button type="button" class="btn btn-primaire btn-petit" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(f.idVideo) + '">▶ ' + nomLecteur + '</button>' +
              btnTransfert +
            '</div>' +
          '</div>'
        );
      }

      contenu.innerHTML =
        '<div style="display: flex; gap: 14px; align-items: flex-start; margin-bottom: 14px;">' +
          blocAffiche +
          '<div style="min-width: 0; flex: 1;">' +
            '<h3 style="font-family: \'Arial Black\', sans-serif; font-size: 1.15rem; color: #fff; line-height: 1.25;">' +
              App.echapperHtml(groupe.titre) +
            '</h3>' +
            '<div style="color: var(--neon-cyan); font-size: 0.84rem; font-weight: 700; margin-top: 5px;">' +
              (metaParties.join(' • ') || 'Non enrichi') +
            '</div>' +
            '<div style="margin-top: 10px; display: flex; gap: 6px; flex-wrap: wrap;">' +
              '<input type="text" id="champ-correction-tmdb" class="champ-saisie" style="padding: 6px 10px; font-size: 0.8rem; flex: 1 1 150px;" value="' + App.echapperHtml(groupe.titre) + '" placeholder="Titre exact pour TMDB…" />' +
              '<button type="button" class="btn btn-secondaire btn-petit" data-action-k7="RECHERCHER_TMDB_MANUEL" data-cle-groupe="' + App.echapperHtml(groupe.cleGroupe) + '">🔄 Affiche TMDB</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="liste-episodes-modale">' +
          lignesFichiers.join('') +
        '</div>';

      modale.classList.remove('masque');
    },

    rafraichirModaleSiOuverte: function () {
      const modale = document.getElementById('modale-detail-k7');
      if (!modale || modale.classList.contains('masque') || !VueCatalogue.groupeModaleActif) {
        return;
      }
      if (VueCatalogue.groupesCourants[VueCatalogue.groupeModaleActif]) {
        VueCatalogue.ouvrirModaleFicheK7(VueCatalogue.groupeModaleActif);
      } else {
        VueCatalogue.fermerModaleFicheK7();
      }
    },

    fermerModaleFicheK7: function () {
      const modale = document.getElementById('modale-detail-k7');
      if (modale) {
        modale.classList.add('masque');
      }
      VueCatalogue.groupeModaleActif = null;
    },

    /**
     * Permet de corriger manuellement l'affiche et les infos TMDB d'une K7 (ou de toute une série)
     */
    rechercherTmdbManuelPourGroupe: async function (cleGroupe, bouton) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      if (!groupe || !window.MoteurTmdb) return;

      const cleApi = App.obtenirCleTmdb();
      if (!cleApi) {
        App.notifier('Renseigne d’abord ta Clé API TMDB dans les réglages (⚙).', 'alerte');
        App.ouvrirModaleReglages();
        return;
      }

      const champ = document.getElementById('champ-correction-tmdb');
      const titreSaisi = champ ? champ.value.trim() : '';
      if (!titreSaisi) {
        App.notifier('Saisis un titre à rechercher sur TMDB.', 'alerte');
        return;
      }

      App.definirChargementBouton(bouton, true, 'TMDB…');
      try {
        delete MoteurTmdb.cacheRecherche;
        MoteurTmdb.cacheRecherche = {};

        const reference = await MoteurTmdb.rechercherMedia(cleApi, groupe.videos[0], titreSaisi);
        if (!reference || !reference.tmdbId) {
          App.notifier('Aucun résultat trouvé sur TMDB pour « ' + titreSaisi + ' ».', 'alerte');
          return;
        }

        const misesAJour = groupe.videos.map(function (v) {
          return {
            idVideo: v.idVideo,
            cleFichier: v.cleFichier,
            titreNormalise: reference.titreNormalise,
            annee: reference.annee,
            realisateur: reference.realisateur,
            afficheUrl: reference.afficheUrl,
            typeMedia: reference.typeMedia,
            tmdbId: reference.tmdbId
          };
        });

        await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
        App.notifier('Affiche et infos mises à jour pour « ' + reference.titreNormalise + ' » !', 'succes');
      } catch (err) {
        App.notifier('Erreur TMDB : ' + err.message, 'erreur');
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Recherche une fiche vidéo par son identifiant dans le catalogue en mémoire
     */
    trouverVideoParId: function (idVideo) {
      const catalogue = App.etat.catalogue || [];
      for (let i = 0; i < catalogue.length; i++) {
        if (catalogue[i].idVideo === idVideo) {
          return catalogue[i];
        }
      }
      return null;
    },

    /**
     * Copie un texte dans le presse-papiers du téléphone sans bloquer en cas de refus navigateur
     */
    copierDansPressePapiers: async function (texte) {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(texte);
          return true;
        }
      } catch (e) {
        // Repli silencieux ci-dessous
      }
      return false;
    },

    /**
     * Encode proprement un chemin Android segment par segment pour VLC
     */
    encoderCheminAndroid: function (cheminComplet) {
      return String(cheminComplet || '')
        .split('/')
        .map(function (segment) {
          return encodeURIComponent(segment);
        })
        .join('/');
    },

    /**
     * Prépare et lance l'ouverture de la vidéo dans VLC (ou XPlayer)
     */
    lancerVideo: async function (idVideo) {
      const video = VueCatalogue.trouverVideoParId(idVideo);
      if (!video) {
        App.notifier('Vidéo introuvable dans le catalogue.', 'erreur');
        return;
      }

      const infos = VueCatalogue.obtenirInfosAffichage(video);
      const lecteurChoisi = (App.etat.config.Lecteur_Prefere || 'VLC').toUpperCase();
      const nomLecteur = lecteurChoisi === 'XPLAYER' ? 'XPlayer' : 'VLC';

      if (!video.surTelephone) {
        const continuer = await App.demanderConfirmation({
          titre: '💾 K7 SUR DISQUE DUR UNIQUEMENT',
          texte:
            '« ' + infos.titre + ' » n’est pas sur ton Honor 200. ' +
            'Vérifie que ton disque dur externe est bien branché en USB avant d’ouvrir ' + nomLecteur + ' ' +
            '(le nom du fichier va être copié pour le retrouver rapidement).',
          libelleConfirmer: 'Ouvrir ' + nomLecteur,
          classeBouton: 'btn-primaire'
        });

        if (!continuer) return;

        await VueCatalogue.copierDansPressePapiers(video.nomFichier || infos.titre);
        App.notifier('Nom copié ! Ouverture de ' + nomLecteur + '…', 'info');

        if (lecteurChoisi === 'XPLAYER') {
          window.location.href =
            'intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=video.player.videoplayer;end';
        } else {
          window.location.href =
            'intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=org.videolan.vlc;end';
        }
        return;
      }

      const baseTel = String(App.etat.config.Chemin_Base_Telephone || '/storage/emulated/0/Movies/Videotheque')
        .replace(/\/+$/, '');
      const relatifTel = String(video.cheminRelatifTel || video.nomFichier || '')
        .replace(/^\/+/, '');
      const cheminCompletTel = baseTel + '/' + relatifTel;

      await VueCatalogue.copierDansPressePapiers(video.nomFichier || infos.titre);

      if (lecteurChoisi === 'XPLAYER') {
        App.notifier('Titre copié ! Ouverture de XPlayer…', 'info');
        window.location.href =
          'intent://' + VueCatalogue.encoderCheminAndroid(cheminCompletTel).replace(/^\/+/, '') +
          '#Intent;scheme=file;package=video.player.videoplayer;type=video/*;end';
      } else {
        App.notifier('Ouverture dans VLC (titre aussi copié en secours)…', 'succes');
        window.location.href = 'vlc://file://' + VueCatalogue.encoderCheminAndroid(cheminCompletTel);
      }
    }
  };

  window.VueCatalogue = VueCatalogue;
})();
