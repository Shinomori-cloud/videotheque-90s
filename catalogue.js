/**
 * MODULE VUE CATALOGUE : GALERIE VHS, RECHERCHE INSTANTANÉE & LANCEMENT VLC
 */
(function () {
  const VueCatalogue = {
    /**
     * Branche les filtres, la recherche instantanée et les clics sur les cartes K7
     */
    initialiser: function () {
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

      // Délégation des clics sur les boutons d'action de toutes les cartes K7
      const listeCatalogue = document.getElementById('liste-catalogue');
      if (listeCatalogue) {
        listeCatalogue.addEventListener('click', function (e) {
          const boutonAction = e.target.closest('[data-action-k7]');
          if (!boutonAction) return;

          const action = boutonAction.dataset.actionK7;
          const idVideo = boutonAction.dataset.idVideo;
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
        });
      }
    },

    /**
     * Synchronise l'état visuel des champs et puces avec les filtres actifs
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
      if (nom.indexOf('série') !== -1 || nom.indexOf('serie') !== -1) return 'badge-cat-series';
      return 'badge-cat-tv';
    },

    /**
     * Redessine les puces de catégories et la galerie de cartes
     */
    rendre: function () {
      VueCatalogue.synchroniserControlesFiltres();
      VueCatalogue.rendrePucesCategories();
      VueCatalogue.rendreListeUniquement();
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

      // Si la catégorie filtrée n'existe plus, on revient sur TOUTES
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
     * Filtre, trie et affiche les cartes K7 du catalogue
     */
    rendreListeUniquement: function () {
      const conteneur = document.getElementById('liste-catalogue');
      const elCompteur = document.getElementById('compteur-catalogue');
      if (!conteneur) return;

      const catalogue = App.etat.catalogue || [];
      const filtres = App.etat.filtresCatalogue;
      const terme = (filtres.recherche || '').toLowerCase();

      // 1. Filtrage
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
          const blocRecherche = (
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

      // 2. Tri
      resultats.sort(function (a, b) {
        const titreA = a.titreAffiche || a.nomFichier || '';
        const titreB = b.titreAffiche || b.nomFichier || '';

        switch (filtres.tri) {
          case 'TITRE_DESC':
            return titreB.localeCompare(titreA, 'fr', { numeric: true });
          case 'TAILLE_DESC':
            return (Number(b.tailleOctets) || 0) - (Number(a.tailleOctets) || 0);
          case 'TAILLE_ASC':
            return (Number(a.tailleOctets) || 0) - (Number(b.tailleOctets) || 0);
          case 'DOSSIER_ASC': {
            const compDossier = (a.sousDossier || '').localeCompare(b.sousDossier || '', 'fr', { numeric: true });
            return compDossier !== 0 ? compDossier : titreA.localeCompare(titreB, 'fr', { numeric: true });
          }
          case 'TITRE_ASC':
          default:
            return titreA.localeCompare(titreB, 'fr', { numeric: true });
        }
      });

      // 3. Mise à jour du compteur rétro
      if (elCompteur) {
        elCompteur.textContent = resultats.length + (resultats.length > 1 ? ' vidéos' : ' vidéo');
      }

      // 4. Affichage si aucun résultat
      if (resultats.length === 0) {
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

      // 5. Construction HTML des cartes façon boîtier VHS
      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      const morceauxHtml = [];

      for (let i = 0; i < resultats.length; i++) {
        const v = resultats[i];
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

        morceauxHtml.push(
          '<article class="carte-video">' +
            '<div class="tranche-k7 ' + classeTranche + '"></div>' +
            '<div class="corps-carte-video">' +
              '<div>' +
                '<div class="ligne-badges" style="margin-bottom: 8px;">' +
                  '<span class="badge ' + classeCat + '">' + App.echapperHtml(v.categorie || 'Collection') + '</span>' +
                  badgesEmplacement +
                  badgeTaille +
                '</div>' +
                '<h3 class="titre-video">' + App.echapperHtml(v.titreAffiche || v.nomFichier) + '</h3>' +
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

      conteneur.innerHTML = morceauxHtml.join('');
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

      const lecteurChoisi = (App.etat.config.Lecteur_Prefere || 'VLC').toUpperCase();
      const nomLecteur = lecteurChoisi === 'XPLAYER' ? 'XPlayer' : 'VLC';

      // Cas 1 : La vidéo n'est PAS sur le téléphone -> on prévient qu'il faut le disque dur branché
      if (!video.surTelephone) {
        const continuer = await App.demanderConfirmation({
          titre: '💾 K7 SUR DISQUE DUR UNIQUEMENT',
          texte:
            '« ' + (video.titreAffiche || video.nomFichier) + ' » n’est pas sur ton Honor 200. ' +
            'Vérifie que ton disque dur externe est bien branché en USB avant d’ouvrir ' + nomLecteur + ' ' +
            '(le nom du fichier va être copié pour le retrouver rapidement).',
          libelleConfirmer: 'Ouvrir ' + nomLecteur,
          classeBouton: 'btn-primaire'
        });

        if (!continuer) return;

        await VueCatalogue.copierDansPressePapiers(video.titreAffiche || video.nomFichier);
        App.notifier('Titre copié ! Ouverture de ' + nomLecteur + '…', 'info');

        if (lecteurChoisi === 'XPLAYER') {
          window.location.href =
            'intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=video.player.videoplayer;end';
        } else {
          window.location.href =
            'intent://#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=org.videolan.vlc;end';
        }
        return;
      }

      // Cas 2 : La vidéo est présente sur le téléphone -> appel direct du chemin local
      const baseTel = String(App.etat.config.Chemin_Base_Telephone || '/storage/emulated/0/Movies/Videotheque')
        .replace(/\/+$/, '');
      const relatifTel = String(video.cheminRelatifTel || video.nomFichier || '')
        .replace(/^\/+/, '');
      const cheminCompletTel = baseTel + '/' + relatifTel;

      await VueCatalogue.copierDansPressePapiers(video.titreAffiche || video.nomFichier);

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