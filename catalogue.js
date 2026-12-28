/**
 * MODULE VUE CATALOGUE : ÉTAGÈRES VHS DÉFILABLES, RAYONS LOGIQUES, #TAGS & FUSION DES SÉRIES
 */
(function () {
  const ORDRE_RAYONS = [
    'Films',
    'Séries',
    'Animés & OAV',
    'Dessins Animés',
    'Émissions & TV'
  ];

  const ICONES_RAYONS = {
    'Films': '🎬',
    'Séries': '📺',
    'Animés & OAV': '⛩️',
    'Dessins Animés': '🎨',
    'Émissions & TV': '📡'
  };

  const VueCatalogue = {
    groupesCourants: {},
    groupeModaleActif: null,

    /**
     * Branche les filtres, la recherche, les #Tags, le défilement des étagères et la modale K7
     */
    initialiser: function () {
      if (!App.etat.filtresCatalogue.modeAffichage) {
        App.etat.filtresCatalogue.modeAffichage = 'RAYONS';
      }
      if (!App.etat.filtresCatalogue.tag) {
        App.etat.filtresCatalogue.tag = 'TOUS';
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

      // Clics sur les puces de Rayons logiques et de #Tags
      const conteneurCategories = document.getElementById('puces-categories');
      if (conteneurCategories) {
        conteneurCategories.addEventListener('click', function (e) {
          const puceCat = e.target.closest('[data-categorie]');
          if (puceCat) {
            App.etat.filtresCatalogue.categorie = puceCat.dataset.categorie;
            VueCatalogue.rendrePucesCategories();
            VueCatalogue.rendreListeUniquement();
            return;
          }

          const puceTag = e.target.closest('[data-tag]');
          if (puceTag) {
            App.etat.filtresCatalogue.tag = puceTag.dataset.tag;
            VueCatalogue.rendrePucesCategories();
            VueCatalogue.rendreListeUniquement();
          }
        });
      }

      // Délégation des clics sur les étagères, flèches de défilement et boîtiers K7
      const listeCatalogue = document.getElementById('liste-catalogue');
      if (listeCatalogue) {
        listeCatalogue.addEventListener('click', function (e) {
          const btnDefile = e.target.closest('[data-defile-rayon]');
          if (btnDefile) {
            e.stopPropagation();
            const direction = Number(btnDefile.dataset.defileRayon) || 1;
            const sectionRayon = btnDefile.closest('.rayon-etagere');
            const rangee = sectionRayon ? sectionRayon.querySelector('.rangee-cassettes') : null;
            if (rangee) {
              const pas = Math.max(260, Math.round(rangee.clientWidth * 0.8));
              rangee.scrollBy({ left: direction * pas, behavior: 'smooth' });
            }
            return;
          }

          const puceTagCarte = e.target.closest('[data-filtrer-tag]');
          if (puceTagCarte) {
            e.stopPropagation();
            App.etat.filtresCatalogue.tag = puceTagCarte.dataset.filtrerTag;
            VueCatalogue.rendrePucesCategories();
            VueCatalogue.rendreListeUniquement();
            return;
          }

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
     * Exécute une action sur une vidéo ou un boîtier K7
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

      if (action === 'SAUVER_CLASSEMENT_MANUEL' && cleGroupe) {
        VueCatalogue.sauvegarderClassementManuelGroupe(cleGroupe, boutonAction);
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
        btnMode.textContent = estRayons ? '📋 Vue Liste' : '📼 Étagères VHS';
      }

      document.querySelectorAll('#puces-support .puce-filtre').forEach(function (puce) {
        puce.classList.toggle('actif', puce.dataset.support === filtres.support);
      });
    },

    /**
     * Associe la couleur d'étiquette 90's selon le rayon logique
     */
    obtenirClasseBadgeCategorie: function (categorie) {
      const nom = String(categorie || '').toLowerCase();
      if (nom.indexOf('film') !== -1) return 'badge-cat-films';
      if (nom.indexOf('série') !== -1 || nom.indexOf('serie') !== -1 || nom.indexOf('anim') !== -1 || nom.indexOf('oav') !== -1) {
        return 'badge-cat-series';
      }
      return 'badge-cat-tv';
    },

    normaliserCleLocale: function (texte) {
      if (window.MoteurTmdb && typeof MoteurTmdb.normaliserCle === 'function') {
        return MoteurTmdb.normaliserCle(texte);
      }
      return String(texte || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    },

    /**
     * Retourne les infos normalisées, le rayon logique et les #Tags d'un fichier vidéo
     */
    obtenirInfosAffichage: function (video) {
      const aMoteur = Boolean(window.MoteurTmdb && typeof MoteurTmdb.analyserMedia === 'function');
      const analyse = aMoteur ? MoteurTmdb.analyserMedia(video) : null;
      const decodage = (aMoteur && typeof MoteurTmdb.decoderTypeEtTags === 'function')
        ? MoteurTmdb.decoderTypeEtTags(video)
        : { rayon: video.categorie || 'Films', tags: [], typeCourt: video.typeMedia || 'Film' };

      const titre = video.titreNormalise || (analyse && analyse.titreRequete) || video.titreAffiche || video.nomFichier || 'Sans titre';
      const annee = video.annee || (analyse && analyse.annee) || '';
      const realisateur = video.realisateur || (analyse && analyse.realisateur) || '';
      const afficheUrl = video.afficheUrl || '';

      const estSerie = Boolean(
        (analyse && analyse.estSerie) ||
        decodage.rayon === 'Séries' ||
        decodage.tags.indexOf('#Série') !== -1 ||
        decodage.tags.indexOf('#Série Animée') !== -1
      );

      return {
        titre: titre,
        annee: annee,
        realisateur: realisateur,
        afficheUrl: afficheUrl,
        rayon: decodage.rayon || 'Films',
        tags: decodage.tags || [],
        typeMedia: decodage.typeCourt || 'Film',
        estSerie: estSerie,
        estSignatureFilmFort: Boolean(analyse && !analyse.estSerie && analyse.annee && analyse.realisateur),
        cleRegroupementAnalyse: (analyse && analyse.cleRegroupement) || ''
      };
    },

    /**
     * Redessine les puces de Rayons + #Tags et les étagères de cassettes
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
     * Génère les filtres par Rayons logiques ET par #Tags (franchises, genres, décennies)
     */
    rendrePucesCategories: function () {
      const conteneur = document.getElementById('puces-categories');
      if (!conteneur) return;

      const catalogue = App.etat.catalogue || [];
      const tousGroupes = VueCatalogue.construireGroupesK7(catalogue).liste;

      const compteurRayons = {};
      const compteurTags = {};

      for (let i = 0; i < tousGroupes.length; i++) {
        const g = tousGroupes[i];
        compteurRayons[g.rayon] = (compteurRayons[g.rayon] || 0) + 1;
        for (let t = 0; t < g.tags.length; t++) {
          const tag = g.tags[t];
          compteurTags[tag] = (compteurTags[tag] || 0) + 1;
        }
      }

      // Compatibilité si l'utilisateur arrive depuis l'Accueil en cliquant sur un dossier de franchise (ex: "Star Wars")
      const catDemandee = App.etat.filtresCatalogue.categorie || 'TOUTES';
      if (catDemandee !== 'TOUTES' && !compteurRayons[catDemandee]) {
        const tagEquivalent = '#' + catDemandee.replace(/^#+/, '').trim();
        const tagTrouve = Object.keys(compteurTags).find(function (k) {
          return k.toLowerCase() === tagEquivalent.toLowerCase();
        });
        if (tagTrouve) {
          App.etat.filtresCatalogue.tag = tagTrouve;
        }
        App.etat.filtresCatalogue.categorie = 'TOUTES';
      }

      if (App.etat.filtresCatalogue.tag !== 'TOUS' && !compteurTags[App.etat.filtresCatalogue.tag]) {
        App.etat.filtresCatalogue.tag = 'TOUS';
      }

      const nomsRayons = Object.keys(compteurRayons).sort(function (a, b) {
        const ia = ORDRE_RAYONS.indexOf(a);
        const ib = ORDRE_RAYONS.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b, 'fr');
      });

      const catActive = App.etat.filtresCatalogue.categorie;
      let htmlRayons =
        '<button type="button" class="puce-filtre ' + (catActive === 'TOUTES' ? 'actif' : '') + '" data-categorie="TOUTES">' +
          'Tous les rayons (' + tousGroupes.length + ')' +
        '</button>';

      nomsRayons.forEach(function (rayon) {
        const icone = ICONES_RAYONS[rayon] || '📼';
        const classeActive = catActive === rayon ? 'actif' : '';
        htmlRayons +=
          '<button type="button" class="puce-filtre ' + classeActive + '" data-categorie="' + App.echapperHtml(rayon) + '">' +
            icone + ' ' + App.echapperHtml(rayon) + ' (' + compteurRayons[rayon] + ')' +
          '</button>';
      });

      // Tri des #Tags par fréquence (franchises et tags les plus utiles en premier)
      const tagsTries = Object.keys(compteurTags)
        .filter(function (t) {
          return ['#Film', '#Série'].indexOf(t) === -1;
        })
        .sort(function (a, b) {
          return compteurTags[b] - compteurTags[a] || a.localeCompare(b, 'fr');
        })
        .slice(0, 18);

      let htmlTags = '';
      if (tagsTries.length > 0) {
        const tagActif = App.etat.filtresCatalogue.tag || 'TOUS';
        htmlTags =
          '<div class="barre-tags-catalogue">' +
            '<button type="button" class="puce-filtre puce-tag ' + (tagActif === 'TOUS' ? 'actif' : '') + '" data-tag="TOUS">' +
              '#Tous les tags' +
            '</button>';

        tagsTries.forEach(function (tag) {
          const actif = tagActif === tag ? 'actif' : '';
          htmlTags +=
            '<button type="button" class="puce-filtre puce-tag ' + actif + '" data-tag="' + App.echapperHtml(tag) + '">' +
              App.echapperHtml(tag) + ' (' + compteurTags[tag] + ')' +
            '</button>';
        });

        htmlTags += '</div>';
      }

      conteneur.innerHTML =
        '<div class="groupe-puces" style="width: 100%;">' + htmlRayons + '</div>' +
        htmlTags;
    },

    /**
     * Soude tous les épisodes d'une même série/animé dans un unique boîtier VHS
     * même si une partie seulement des fichiers a déjà reçu son affiche TMDB
     */
    construireGroupesK7: function (videosFiltrees) {
      const elements = videosFiltrees.map(function (v) {
        return {
          video: v,
          infos: VueCatalogue.obtenirInfosAffichage(v)
        };
      });

      // Union-Find pour relier les épisodes par dossier, par ID TMDB et par titre normalisé
      const parent = elements.map(function (_, idx) { return idx; });
      function trouverRacine(i) {
        while (parent[i] !== i) {
          parent[i] = parent[parent[i]];
          i = parent[i];
        }
        return i;
      }
      function unir(i, j) {
        const ri = trouverRacine(i);
        const rj = trouverRacine(j);
        if (ri !== rj) parent[rj] = ri;
      }

      const ancreParCle = {};
      const ancreSerieParTitre = {};

      // Passe 1 : regroupe toutes les vidéos identifiées comme séries / animés à épisodes
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        const v = el.video;
        const inf = el.infos;

        if (!inf.estSerie) continue;

        const cles = [];
        if (inf.cleRegroupementAnalyse && inf.cleRegroupementAnalyse.indexOf('SERIE__') === 0) {
          cles.push('ANA:' + inf.cleRegroupementAnalyse);
        }
        if (v.tmdbId) {
          cles.push('TMDB_SERIE:' + v.tmdbId);
        }
        const titreNorm = VueCatalogue.normaliserCleLocale(inf.titre);
        if (titreNorm && titreNorm.length >= 2) {
          cles.push('TITRE_SERIE:' + titreNorm);
          if (ancreSerieParTitre[titreNorm] === undefined) {
            ancreSerieParTitre[titreNorm] = i;
          }
        }

        for (let c = 0; c < cles.length; c++) {
          const cle = cles[c];
          if (ancreParCle[cle] !== undefined) {
            unir(ancreParCle[cle], i);
          } else {
            ancreParCle[cle] = i;
          }
        }
      }

      // Passe 2 : rattache un épisode isolé (non détecté en passe 1) si une série du même titre exact existe déjà
      for (let i = 0; i < elements.length; i++) {
        const el = elements[i];
        if (el.infos.estSerie || el.infos.estSignatureFilmFort) continue;

        const titreNorm = VueCatalogue.normaliserCleLocale(el.infos.titre);
        if (titreNorm && ancreSerieParTitre[titreNorm] !== undefined) {
          unir(ancreSerieParTitre[titreNorm], i);
        }
      }

      // Construction des boîtiers K7 consolidés
      const mapRacines = {};
      const mapGroupes = {};
      const listeGroupes = [];

      for (let i = 0; i < elements.length; i++) {
        const racine = trouverRacine(i);
        const v = elements[i].video;
        const inf = elements[i].infos;

        if (!mapRacines[racine]) {
          const cleStable = 'K7__' + (v.idVideo || racine);
          const groupe = {
            cleGroupe: cleStable,
            rayon: inf.rayon,
            categorie: inf.rayon,
            estSerie: inf.estSerie,
            titre: inf.titre,
            annee: inf.annee,
            realisateur: inf.realisateur,
            afficheUrl: inf.afficheUrl,
            typeMedia: inf.typeMedia,
            tags: (inf.tags || []).slice(),
            surTelephone: Boolean(v.surTelephone),
            surDisque: Boolean(v.surDisque),
            tailleTotale: Number(v.tailleOctets) || 0,
            videos: [v]
          };
          mapRacines[racine] = groupe;
          mapGroupes[cleStable] = groupe;
          listeGroupes.push(groupe);
        } else {
          const g = mapRacines[racine];
          g.videos.push(v);
          g.estSerie = true;
          g.tailleTotale += Number(v.tailleOctets) || 0;
          if (v.surTelephone) g.surTelephone = true;
          if (v.surDisque) g.surDisque = true;

          // On privilégie les métadonnées enrichies par TMDB lorsqu'une partie du groupe les possède
          if (!g.afficheUrl && inf.afficheUrl) g.afficheUrl = inf.afficheUrl;
          if (!g.annee && inf.annee) g.annee = inf.annee;
          if (!g.realisateur && inf.realisateur) g.realisateur = inf.realisateur;
          if (v.titreNormalise && v.afficheUrl) {
            g.titre = v.titreNormalise;
            g.rayon = inf.rayon;
          }
          for (let t = 0; t < inf.tags.length; t++) {
            if (g.tags.indexOf(inf.tags[t]) === -1) {
              g.tags.push(inf.tags[t]);
            }
          }
        }
      }

      return {
        map: mapGroupes,
        liste: listeGroupes
      };
    },

    /**
     * Trie une liste de boîtiers K7 ou de fichiers selon le critère actif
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
     * Filtre les boîtiers K7 (support, rayon logique, #Tag, recherche) et dessine les étagères
     */
    rendreListeUniquement: function () {
      const conteneur = document.getElementById('liste-catalogue');
      const elCompteur = document.getElementById('compteur-catalogue');
      if (!conteneur) return;

      const catalogue = App.etat.catalogue || [];
      const filtres = App.etat.filtresCatalogue;
      const terme = (filtres.recherche || '').toLowerCase();
      const modeRayons = (filtres.modeAffichage || 'RAYONS') === 'RAYONS';
      const tagActif = filtres.tag || 'TOUS';

      // 1. Filtrage initial sur le support et le texte
      const videosEligibles = catalogue.filter(function (video) {
        if (filtres.support === 'TEL' && !video.surTelephone) return false;
        if (filtres.support === 'DISQUE_SEUL' && (video.surTelephone || !video.surDisque)) return false;

        if (terme) {
          const infos = VueCatalogue.obtenirInfosAffichage(video);
          const blocRecherche = (
            infos.titre + ' ' +
            infos.annee + ' ' +
            infos.realisateur + ' ' +
            infos.rayon + ' ' +
            infos.tags.join(' ') + ' ' +
            (video.titreAffiche || '') + ' ' +
            (video.nomFichier || '') + ' ' +
            (video.categorie || '') + ' ' +
            (video.sousDossier || '')
          ).toLowerCase();

          if (blocRecherche.indexOf(terme) === -1) return false;
        }
        return true;
      });

      // 2. Regroupement en boîtiers K7 cohérents, puis filtrage par Rayon logique et #Tag
      const regroupement = VueCatalogue.construireGroupesK7(videosEligibles);
      const groupesFiltres = regroupement.liste.filter(function (g) {
        if (filtres.categorie !== 'TOUTES' && g.rayon !== filtres.categorie) {
          return false;
        }
        if (tagActif !== 'TOUS' && g.tags.indexOf(tagActif) === -1) {
          return false;
        }
        return true;
      });

      VueCatalogue.groupesCourants = {};
      let nbFichiersAffiches = 0;
      const fichiersPlats = [];

      for (let i = 0; i < groupesFiltres.length; i++) {
        const grp = groupesFiltres[i];
        VueCatalogue.groupesCourants[grp.cleGroupe] = grp;
        nbFichiersAffiches += grp.videos.length;
        for (let f = 0; f < grp.videos.length; f++) {
          fichiersPlats.push(grp.videos[f]);
        }
      }

      if (elCompteur) {
        elCompteur.textContent = groupesFiltres.length + ' K7 (' + nbFichiersAffiches + (nbFichiersAffiches > 1 ? ' fichiers)' : ' fichier)');
      }

      // 3. Affichage si aucun résultat
      if (groupesFiltres.length === 0) {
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
              App.etat.filtresCatalogue.tag = 'TOUS';
              VueCatalogue.rendre();
            });
          }
        }
        return;
      }

      if (modeRayons) {
        conteneur.className = 'conteneur-rayons-vhs';
        conteneur.innerHTML = VueCatalogue.construireHtmlRayons(groupesFiltres, filtres.tri);
      } else {
        conteneur.className = 'grille-catalogue';
        VueCatalogue.trierElements(fichiersPlats, filtres.tri, false);
        conteneur.innerHTML = VueCatalogue.construireHtmlListe(fichiersPlats);
      }
    },

    /**
     * Construit les étagères horizontales défilables avec de vraies boîtes de cassettes VHS
     */
    construireHtmlRayons: function (listeGroupes, modeTri) {
      const parRayon = {};
      for (let i = 0; i < listeGroupes.length; i++) {
        const g = listeGroupes[i];
        if (!parRayon[g.rayon]) {
          parRayon[g.rayon] = [];
        }
        parRayon[g.rayon].push(g);
      }

      const nomsRayons = Object.keys(parRayon).sort(function (a, b) {
        const ia = ORDRE_RAYONS.indexOf(a);
        const ib = ORDRE_RAYONS.indexOf(b);
        if (ia !== -1 && ib !== -1) return ia - ib;
        if (ia !== -1) return -1;
        if (ib !== -1) return 1;
        return a.localeCompare(b, 'fr');
      });

      const sectionsHtml = [];

      for (let r = 0; r < nomsRayons.length; r++) {
        const nomRayon = nomsRayons[r];
        const iconeRayon = ICONES_RAYONS[nomRayon] || '📼';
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
            : App.echapperHtml(k7.rayon);

          const badgeSerie = (k7.estSerie || nbVideos > 1)
            ? '<span class="vhs-badge-episodes">' + nbVideos + (nbVideos > 1 ? ' ép.' : ' fichier') + '</span>'
            : '';

          // Visuel de boîte K7 : jaquette illustrée avec reflet plastique OU vraie cassette VHS à bobines
          let visuelBoitier = '';
          if (k7.afficheUrl) {
            visuelBoitier =
              '<img class="vhs-image-affiche" src="' + App.echapperHtml(k7.afficheUrl) + '" alt="' + App.echapperHtml(k7.titre) + '" loading="lazy" />' +
              '<div class="vhs-reflet-plastique"></div>';
          } else {
            visuelBoitier =
              '<div class="vhs-cassette-nue">' +
                '<div class="vhs-etiquette-papier">' +
                  '<div class="vhs-etiquette-bandes"></div>' +
                  '<div class="vhs-etiquette-titre">' + App.echapperHtml(k7.titre) + '</div>' +
                  (k7.annee ? '<div class="vhs-etiquette-annee">' + App.echapperHtml(k7.annee) + '</div>' : '') +
                '</div>' +
                '<div class="vhs-fenetre-bobines">' +
                  '<span class="vhs-bobine"></span>' +
                  '<span class="vhs-bande-magnetique"></span>' +
                  '<span class="vhs-bobine"></span>' +
                '</div>' +
              '</div>';
          }

          // Affichage de 2 #Tags utiles sous l'année/réalisateur
          const tagsUtiles = k7.tags.filter(function (t) {
            return t !== '#Film' && t !== '#Série';
          }).slice(0, 2);
          let htmlMiniTags = '';
          if (tagsUtiles.length > 0) {
            htmlMiniTags = '<div class="vhs-ligne-tags">' +
              tagsUtiles.map(function (t) {
                return '<span class="vhs-mini-tag" data-filtrer-tag="' + App.echapperHtml(t) + '">' + App.echapperHtml(t) + '</span>';
              }).join('') +
            '</div>';
          }

          let actionRapide = '';
          if (nbVideos === 1 && !k7.estSerie) {
            actionRapide =
              '<button type="button" class="btn btn-primaire btn-petit vhs-btn-rapide" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(k7.videos[0].idVideo) + '">' +
                '▶ Lire' +
              '</button>';
          } else {
            actionRapide =
              '<button type="button" class="btn btn-cyan btn-petit vhs-btn-rapide" data-action-k7="OUVRIR_FICHE" data-cle-groupe="' + App.echapperHtml(k7.cleGroupe) + '">' +
                '📼 Ouvrir K7 (' + nbVideos + ')' +
              '</button>';
          }

          itemsHtml.push(
            '<article class="boitier-vhs ' + classeSupport + '" data-ouvrir-groupe="' + App.echapperHtml(k7.cleGroupe) + '">' +
              '<div class="vhs-coque-boitier">' +
                '<div class="vhs-tranche-gauche ' + classeSupport + '"></div>' +
                '<div class="vhs-cadre-affiche">' +
                  '<div class="vhs-rebord-plastique-haut"></div>' +
                  visuelBoitier +
                  '<span class="vhs-pastille-support" title="' + (k7.surTelephone ? 'Sur le téléphone' : 'Sur le disque dur') + '">' + pastilleSupport + '</span>' +
                  badgeSerie +
                  '<div class="vhs-rebord-plastique-bas"></div>' +
                '</div>' +
              '</div>' +
              '<div class="vhs-legende">' +
                '<div>' +
                  '<h3 class="vhs-titre-normalise">' + App.echapperHtml(k7.titre) + '</h3>' +
                  '<div class="vhs-meta-ligne">' + sousLigneMeta + '</div>' +
                  htmlMiniTags +
                '</div>' +
                actionRapide +
              '</div>' +
            '</article>'
          );
        }

        sectionsHtml.push(
          '<section class="rayon-etagere">' +
            '<div class="entete-rayon-etagere">' +
              '<div style="display: flex; align-items: center; gap: 10px; flex-wrap: wrap;">' +
                '<h2 class="titre-rayon-neon">' + iconeRayon + ' ' + App.echapperHtml(nomRayon) + '</h2>' +
                '<span class="compteur-retro">' + cassettes.length + ' K7</span>' +
              '</div>' +
              '<div class="controles-etagere">' +
                '<button type="button" class="btn btn-secondaire btn-petit" data-defile-rayon="-1" title="Faire défiler l’étagère vers la gauche">◀</button>' +
                '<button type="button" class="btn btn-secondaire btn-petit" data-defile-rayon="1" title="Faire défiler l’étagère vers la droite">▶</button>' +
              '</div>' +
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
     * Génère la vue Liste détaillée (avec rayon logique, tags et chemins physiques)
     */
    construireHtmlListe: function (resultats) {
      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      const morceauxHtml = [];

      for (let i = 0; i < resultats.length; i++) {
        const v = resultats[i];
        const infos = VueCatalogue.obtenirInfosAffichage(v);
        const classeTranche = v.surTelephone ? 'sur-tel' : 'disque-seul';
        const classeCat = VueCatalogue.obtenirClasseBadgeCategorie(infos.rayon);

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

        const badgesTags = infos.tags.slice(0, 3).map(function (t) {
          return '<span class="badge badge-taille">' + App.echapperHtml(t) + '</span>';
        }).join('');

        const metaInfos = [];
        if (infos.annee) metaInfos.push(infos.annee);
        if (infos.realisateur) metaInfos.push(infos.realisateur);
        const ligneAnneeReal = metaInfos.length > 0
          ? '<div style="font-size: 0.82rem; color: var(--neon-cyan); font-weight: 700; margin-top: 2px;">' + App.echapperHtml(metaInfos.join(' • ')) + '</div>'
          : '';

        const sousTitreChemin = v.sousDossier
          ? '📂 ' + App.echapperHtml(v.categorie + ' / ' + v.sousDossier) + ' • ' + App.echapperHtml(v.nomFichier)
          : '📂 ' + App.echapperHtml(v.categorie || '') + ' • ' + App.echapperHtml(v.nomFichier);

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
                  '<span class="badge ' + classeCat + '">' + App.echapperHtml(infos.rayon) + '</span>' +
                  badgesEmplacement +
                  badgeTaille +
                  badgesTags +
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
     * Ouvre la modale Fiche K7 (jaquette, édition du rayon / #Tags, correction TMDB et liste des épisodes)
     */
    ouvrirModaleFicheK7: function (cleGroupe) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      const modale = document.getElementById('modale-detail-k7');
      const contenu = document.getElementById('detail-k7-contenu');
      const badge = document.getElementById('detail-k7-badge');
      if (!groupe || !modale || !contenu) return;

      VueCatalogue.groupeModaleActif = cleGroupe;
      if (badge) {
        badge.textContent = '📼 ' + (groupe.rayon || 'FICHE K7').toUpperCase();
      }

      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      const metaParties = [];
      if (groupe.annee) metaParties.push(App.echapperHtml(groupe.annee));
      if (groupe.realisateur) metaParties.push(App.echapperHtml(groupe.realisateur));

      const blocAffiche = groupe.afficheUrl
        ? '<img src="' + App.echapperHtml(groupe.afficheUrl) + '" alt="' + App.echapperHtml(groupe.titre) + '" style="width: 112px; border-radius: 6px; border: 1.5px solid var(--neon-cyan); flex-shrink: 0; object-fit: cover;" />'
        : '';

      const optionsRayonHtml = ORDRE_RAYONS.map(function (r) {
        const sel = r === groupe.rayon ? ' selected' : '';
        return '<option value="' + App.echapperHtml(r) + '"' + sel + '>' + App.echapperHtml(r) + '</option>';
      }).join('');

      const valeurTags = (groupe.tags || []).join(', ');

      // Tri chronologique des épisodes / fichiers à l'intérieur du boîtier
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
              '<div style="font-weight: 700; font-size: 0.85rem; word-break: break-word;">' +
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
          '<div style="min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 8px;">' +
            '<div>' +
              '<h3 style="font-family: \'Arial Black\', sans-serif; font-size: 1.15rem; color: #fff; line-height: 1.25;">' +
                App.echapperHtml(groupe.titre) +
              '</h3>' +
              '<div style="color: var(--neon-cyan); font-size: 0.84rem; font-weight: 700; margin-top: 3px;">' +
                (metaParties.join(' • ') || App.echapperHtml(groupe.rayon)) +
              '</div>' +
            '</div>' +
            '<div style="display: flex; gap: 6px; flex-wrap: wrap;">' +
              '<input type="text" id="champ-correction-tmdb" class="champ-saisie" style="padding: 6px 10px; font-size: 0.8rem; flex: 1 1 150px;" value="' + App.echapperHtml(groupe.titre) + '" placeholder="Titre exact pour TMDB…" />' +
              '<button type="button" class="btn btn-primaire btn-petit" data-action-k7="RECHERCHER_TMDB_MANUEL" data-cle-groupe="' + App.echapperHtml(groupe.cleGroupe) + '">🎬 Pochette TMDB</button>' +
            '</div>' +
            '<div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">' +
              '<select id="select-rayon-manuel" class="select-retro" style="padding: 6px 8px; font-size: 0.78rem;">' +
                optionsRayonHtml +
              '</select>' +
              '<input type="text" id="champ-tags-manuels" class="champ-saisie" style="padding: 6px 10px; font-size: 0.78rem; flex: 1 1 140px;" value="' + App.echapperHtml(valeurTags) + '" placeholder="#Star Wars, #OAV, #90s…" />' +
              '<button type="button" class="btn btn-cyan btn-petit" data-action-k7="SAUVER_CLASSEMENT_MANUEL" data-cle-groupe="' + App.echapperHtml(groupe.cleGroupe) + '">💾 Classer</button>' +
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
     * Enregistre manuellement le Rayon logique et les #Tags choisis pour toute une K7 / série
     */
    sauvegarderClassementManuelGroupe: async function (cleGroupe, bouton) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      if (!groupe || !window.MoteurTmdb) return;

      const selectRayon = document.getElementById('select-rayon-manuel');
      const champTags = document.getElementById('champ-tags-manuels');
      const champTitre = document.getElementById('champ-correction-tmdb');

      const rayonChoisi = selectRayon ? selectRayon.value : groupe.rayon;
      const titreChoisi = (champTitre && champTitre.value.trim()) || groupe.titre;
      const tagsSaisis = ((champTags && champTags.value) || '')
        .split(',')
        .map(function (t) {
          const net = t.trim();
          if (!net) return '';
          return net.charAt(0) === '#' ? net : ('#' + net);
        })
        .filter(Boolean);

      const typeEncode = MoteurTmdb.encoderTypeEtTags(rayonChoisi, tagsSaisis);

      App.definirChargementBouton(bouton, true, 'MAJ…');
      try {
        const misesAJour = groupe.videos.map(function (v) {
          return {
            idVideo: v.idVideo,
            cleFichier: v.cleFichier,
            titreNormalise: titreChoisi,
            typeMedia: typeEncode
          };
        });
        await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
        App.notifier('Rayon et #Tags enregistrés pour « ' + titreChoisi + ' » !', 'succes');
      } catch (err) {
        App.notifier('Erreur de sauvegarde : ' + err.message, 'erreur');
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Permet de corriger manuellement la pochette et les infos TMDB d'une K7 (ou de toute une série)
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
        App.notifier('Pochette et infos mises à jour pour « ' + reference.titreNormalise + ' » !', 'succes');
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
     * Copie un texte dans le presse-papiers sans bloquer en cas de refus navigateur
     */
    copierDansPressePapiers: async function (texte) {
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
          await navigator.clipboard.writeText(texte);
          return true;
        }
      } catch (e) {
        // Repli silencieux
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
