/**
 * MODULE VUE CATALOGUE : BOÎTIERS VHS 3D PAR PAIRES (SCROLL STRICT 2 PAR 2, FLÈCHES x20), TRI 24H & FILTRES REPLIABLES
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

  /**
   * Retourne la clé de journée locale (change toutes les 24h)
   */
  function obtenirCleJour24h() {
    const d = new Date();
    return (
      d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0')
    );
  }

  /**
   * Génère un score pseudo-aléatoire stable pendant 24h pour un rayon et une K7
   */
  function calculerScore24h(contexte, identifiant) {
    const texte = obtenirCleJour24h() + '::' + contexte + '::' + String(identifiant || '');
    let h = 2166136261;
    for (let i = 0; i < texte.length; i++) {
      h ^= texte.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    h ^= h >>> 16;
    h = Math.imul(h, 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    h ^= h >>> 16;
    return h >>> 0;
  }

  const VueCatalogue = {
    groupesCourants: {},
    groupeModaleActif: null,
    candidatsManuelsCourants: [],
    triInitialise24h: false,

    /**
     * Branche l'accordéon de recherche, les listes déroulantes, les étagères et la modale K7
     */
    initialiser: function () {
      if (!App.etat.filtresCatalogue.modeAffichage) {
        App.etat.filtresCatalogue.modeAffichage = 'RAYONS';
      }
      if (!Array.isArray(App.etat.filtresCatalogue.tags)) {
        App.etat.filtresCatalogue.tags = [];
      }

      // Par défaut à l'ouverture : ordre aléatoire fixe sur 24h dans chaque rayon
      if (!VueCatalogue.triInitialise24h) {
        App.etat.filtresCatalogue.tri = 'ALEATOIRE_24H';
        VueCatalogue.triInitialise24h = true;
      }

      // Accordéon : replier / déplier le panneau de recherche et tags
      const btnToggleFiltres = document.getElementById('btn-toggle-filtres');
      const panneauFiltres = document.getElementById('panneau-filtres-catalogue');
      if (btnToggleFiltres && panneauFiltres) {
        btnToggleFiltres.addEventListener('click', function () {
          const estMasque = panneauFiltres.classList.toggle('masque');
          btnToggleFiltres.setAttribute('aria-expanded', estMasque ? 'false' : 'true');
          btnToggleFiltres.classList.toggle('ouvert', !estMasque);
        });
      }

      const champRecherche = document.getElementById('champ-recherche-catalogue');
      if (champRecherche) {
        champRecherche.addEventListener('input', function () {
          App.etat.filtresCatalogue.recherche = champRecherche.value.trim();
          VueCatalogue.mettreAJourResumeFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      const selectTri = document.getElementById('select-tri-catalogue');
      if (selectTri) {
        selectTri.addEventListener('change', function () {
          App.etat.filtresCatalogue.tri = selectTri.value;
          VueCatalogue.mettreAJourResumeFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      const selectCategorie = document.getElementById('select-categorie-catalogue');
      if (selectCategorie) {
        selectCategorie.addEventListener('change', function () {
          App.etat.filtresCatalogue.categorie = selectCategorie.value || 'TOUTES';
          VueCatalogue.mettreAJourResumeFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      const selectSupport = document.getElementById('select-support-catalogue');
      if (selectSupport) {
        selectSupport.addEventListener('change', function () {
          App.etat.filtresCatalogue.support = selectSupport.value || 'TOUS';
          VueCatalogue.mettreAJourResumeFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      // Menu déroulant multi-sélection pour les #Tags
      const conteneurTags = document.getElementById('conteneur-dropdown-tags');
      const btnDropdownTags = document.getElementById('btn-dropdown-tags');
      const panneauDropdownTags = document.getElementById('panneau-dropdown-tags');
      const btnEffacerTags = document.getElementById('btn-effacer-tags');
      const listeOptionsTags = document.getElementById('liste-options-tags');

      if (btnDropdownTags && panneauDropdownTags) {
        btnDropdownTags.addEventListener('click', function (e) {
          e.stopPropagation();
          const estMasque = panneauDropdownTags.classList.toggle('masque');
          btnDropdownTags.setAttribute('aria-expanded', estMasque ? 'false' : 'true');
        });
      }

      if (btnEffacerTags) {
        btnEffacerTags.addEventListener('click', function (e) {
          e.stopPropagation();
          App.etat.filtresCatalogue.tags = [];
          VueCatalogue.rendrePucesCategories();
          VueCatalogue.mettreAJourResumeFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      if (listeOptionsTags) {
        listeOptionsTags.addEventListener('change', function (e) {
          const caseTag = e.target.closest('input[type="checkbox"][data-tag-option]');
          if (!caseTag) return;

          const valeurTag = caseTag.dataset.tagOption;
          const actuels = Array.isArray(App.etat.filtresCatalogue.tags)
            ? App.etat.filtresCatalogue.tags.slice()
            : [];
          const idx = actuels.indexOf(valeurTag);

          if (caseTag.checked && idx === -1) {
            actuels.push(valeurTag);
          } else if (!caseTag.checked && idx !== -1) {
            actuels.splice(idx, 1);
          }

          App.etat.filtresCatalogue.tags = actuels;
          VueCatalogue.mettreAJourLibelleBoutonTags();
          VueCatalogue.mettreAJourResumeFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      // Fermeture automatique du menu déroulant des tags au clic à l'extérieur
      document.addEventListener('click', function (e) {
        if (!panneauDropdownTags || panneauDropdownTags.classList.contains('masque')) return;
        if (conteneurTags && !conteneurTags.contains(e.target)) {
          panneauDropdownTags.classList.add('masque');
          if (btnDropdownTags) btnDropdownTags.setAttribute('aria-expanded', 'false');
        }
      });

      const btnMode = document.getElementById('btn-mode-affichage');
      if (btnMode) {
        btnMode.addEventListener('click', function () {
          const actuel = App.etat.filtresCatalogue.modeAffichage || 'RAYONS';
          App.etat.filtresCatalogue.modeAffichage = actuel === 'RAYONS' ? 'LISTE' : 'RAYONS';
          VueCatalogue.synchroniserControlesFiltres();
          VueCatalogue.rendreListeUniquement();
        });
      }

      // Délégation des clics et gestion tactile stricte 2 par 2 sur les étagères
      const listeCatalogue = document.getElementById('liste-catalogue');
      if (listeCatalogue) {
        let gesteTactile = null;

        listeCatalogue.addEventListener('touchstart', function (e) {
          if (!e.touches || e.touches.length !== 1) return;
          const rangee = e.target.closest('.rangee-cassettes');
          if (!rangee) return;

          const paires = rangee.querySelectorAll('.paire-vhs');
          if (paires.length <= 1) return;

          const origineLeft = paires[0].offsetLeft;
          const pas = paires[1].offsetLeft - origineLeft;
          if (pas <= 0) return;

          gesteTactile = {
            rangee: rangee,
            paires: paires,
            origineLeft: origineLeft,
            pas: pas,
            indexDepart: Math.round(rangee.scrollLeft / pas),
            scrollDepart: rangee.scrollLeft,
            startX: e.touches[0].clientX,
            startY: e.touches[0].clientY,
            lastX: e.touches[0].clientX,
            directionHorizontale: null
          };
        }, { passive: true });

        listeCatalogue.addEventListener('touchmove', function (e) {
          if (!gesteTactile || !e.touches || e.touches.length !== 1) return;

          const x = e.touches[0].clientX;
          const y = e.touches[0].clientY;
          const dx = x - gesteTactile.startX;
          const dy = y - gesteTactile.startY;
          gesteTactile.lastX = x;

          if (gesteTactile.directionHorizontale === null) {
            if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
            gesteTactile.directionHorizontale = Math.abs(dx) > Math.abs(dy);
            if (gesteTactile.directionHorizontale) {
              if (gesteTactile.rangee._snapTimer) {
                clearTimeout(gesteTactile.rangee._snapTimer);
              }
              gesteTactile.rangee.style.scrollSnapType = 'none';
            }
          }

          if (gesteTactile.directionHorizontale) {
            e.preventDefault();
            // Empêche de glisser de plus d'une paire (2 affiches) pendant le mouvement
            const deltaLimite = Math.max(-gesteTactile.pas, Math.min(gesteTactile.pas, -dx));
            gesteTactile.rangee.scrollLeft = gesteTactile.scrollDepart + deltaLimite;
          }
        }, { passive: false });

        const terminerGesteTactile = function () {
          if (!gesteTactile) return;
          const g = gesteTactile;
          gesteTactile = null;

          if (!g.directionHorizontale) return;

          const dx = g.lastX - g.startX;
          let indexCible = g.indexDepart;
          if (Math.abs(dx) >= 35) {
            indexCible = dx < 0 ? g.indexDepart + 1 : g.indexDepart - 1;
          }
          indexCible = Math.max(0, Math.min(g.paires.length - 1, indexCible));

          // Soustrait origineLeft pour caler exactement sur le bord interne de l'étagère
          const cibleLeft = g.paires[indexCible].offsetLeft - g.origineLeft;
          g.rangee.scrollTo({ left: cibleLeft, behavior: 'smooth' });

          g.rangee._snapTimer = setTimeout(function () {
            g.rangee.style.scrollSnapType = '';
          }, 420);
        };

        listeCatalogue.addEventListener('touchend', terminerGesteTactile, { passive: true });
        listeCatalogue.addEventListener('touchcancel', terminerGesteTactile, { passive: true });

        listeCatalogue.addEventListener('click', function (e) {
          const btnDefile = e.target.closest('[data-defile-rayon]');
          if (btnDefile) {
            e.stopPropagation();
            const direction = Number(btnDefile.dataset.defileRayon) || 1;
            const sectionRayon = btnDefile.closest('.rayon-etagere');
            const rangee = sectionRayon ? sectionRayon.querySelector('.rangee-cassettes') : null;
            if (rangee) {
              VueCatalogue.defilerDe20Elements(rangee, direction);
            }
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

      // Délégation des clics, dossiers de saisons et import d'image locale dans la modale Fiche K7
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

          // Ouverture / fermeture d'un sous-dossier (Saison, Partie...)
          const enteteSaison = e.target.closest('[data-basculer-saison]');
          if (enteteSaison) {
            const idCible = enteteSaison.dataset.basculerSaison;
            const zoneContenu = modaleDetail.querySelector('[data-contenu-saison="' + idCible + '"]');
            if (zoneContenu) {
              const estMasque = zoneContenu.classList.toggle('masque');
              enteteSaison.classList.toggle('ouvert', !estMasque);
              const chevron = enteteSaison.querySelector('.icone-chevron-saison');
              if (chevron) {
                chevron.textContent = estMasque ? '+' : '−';
              }
            }
            return;
          }

          const carteCandidat = e.target.closest('[data-choisir-candidat]');
          if (carteCandidat && VueCatalogue.groupeModaleActif) {
            const idx = Number(carteCandidat.dataset.choisirCandidat);
            VueCatalogue.appliquerCandidatTmdbChoisi(VueCatalogue.groupeModaleActif, idx, carteCandidat);
            return;
          }

          const boutonAction = e.target.closest('[data-action-k7]');
          if (boutonAction) {
            VueCatalogue.executerActionBouton(boutonAction);
          }
        });

        modaleDetail.addEventListener('change', function (e) {
          if (e.target && e.target.id === 'input-fichier-pochette') {
            const fichier = e.target.files && e.target.files[0];
            if (fichier && VueCatalogue.groupeModaleActif) {
              VueCatalogue.importerPochetteLocaleDisque(VueCatalogue.groupeModaleActif, fichier);
            }
            e.target.value = '';
          }
        });

        modaleDetail.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && e.target && e.target.id === 'champ-correction-tmdb') {
            e.preventDefault();
            const btnChercher = modaleDetail.querySelector('[data-action-k7="RECHERCHER_TMDB_MANUEL"]');
            if (btnChercher && VueCatalogue.groupeModaleActif) {
              VueCatalogue.rechercherTmdbManuelPourGroupe(VueCatalogue.groupeModaleActif, btnChercher);
            }
          }
        });
      }

      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && VueCatalogue.groupeModaleActif) {
          VueCatalogue.fermerModaleFicheK7();
        }
      });
    },

    /**
     * Fait défiler une étagère de exactement 20 cassettes (soit 10 paires) bien alignées
     */
    defilerDe20Elements: function (rangee, direction) {
      const paires = rangee.querySelectorAll('.paire-vhs');
      if (paires.length <= 1) return;

      const origineLeft = paires[0].offsetLeft;
      const pasUnePaire = paires[1].offsetLeft - origineLeft;
      if (pasUnePaire <= 0) return;

      const indexActuel = Math.round(rangee.scrollLeft / pasUnePaire);
      const indexCible = Math.max(0, Math.min(paires.length - 1, indexActuel + direction * 10));
      const positionCible = paires[indexCible].offsetLeft - origineLeft;

      if (rangee._snapTimer) {
        clearTimeout(rangee._snapTimer);
      }
      rangee.style.scrollSnapType = 'none';
      rangee.scrollTo({ left: positionCible, behavior: 'smooth' });

      rangee._snapTimer = setTimeout(function () {
        rangee.style.scrollSnapType = '';
      }, 650);
    },

    /**
     * Verrouille ou déverrouille le défilement de la page d'arrière-plan quand une modale est ouverte
     */
    verrouillerScrollPage: function (verrouiller) {
      document.body.classList.toggle('modale-ouverte', Boolean(verrouiller));
      document.documentElement.classList.toggle('modale-ouverte', Boolean(verrouiller));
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

      if (action === 'BASCULER_EDITEUR_POCHETTE') {
        const panneau = document.getElementById('panneau-editeur-pochette');
        if (panneau) {
          panneau.classList.toggle('masque');
        }
        return;
      }

      if (action === 'CHOISIR_FICHIER_POCHETTE') {
        const inputFichier = document.getElementById('input-fichier-pochette');
        if (inputFichier) {
          inputFichier.click();
        }
        return;
      }

      if (action === 'RECHERCHER_TMDB_MANUEL' && cleGroupe) {
        VueCatalogue.rechercherTmdbManuelPourGroupe(cleGroupe, boutonAction);
        return;
      }

      if (action === 'APPLIQUER_URL_AFFICHE' && cleGroupe) {
        VueCatalogue.appliquerUrlAfficheManuelle(cleGroupe, boutonAction);
        return;
      }

      if (action === 'RETIRER_AFFICHE' && cleGroupe) {
        VueCatalogue.retirerAfficheGroupe(cleGroupe, boutonAction);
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
     * Synchronise l'état visuel des champs, listes déroulantes, résumé d'accordéon et bouton de vue
     */
    synchroniserControlesFiltres: function () {
      const filtres = App.etat.filtresCatalogue;

      const champRecherche = document.getElementById('champ-recherche-catalogue');
      if (champRecherche && champRecherche.value !== filtres.recherche) {
        champRecherche.value = filtres.recherche;
      }

      const selectTri = document.getElementById('select-tri-catalogue');
      if (selectTri) {
        const triCible = filtres.tri || 'ALEATOIRE_24H';
        if (selectTri.value !== triCible) {
          selectTri.value = triCible;
        }
      }

      const selectSupport = document.getElementById('select-support-catalogue');
      if (selectSupport && selectSupport.value !== (filtres.support || 'TOUS')) {
        selectSupport.value = filtres.support || 'TOUS';
      }

      const selectCategorie = document.getElementById('select-categorie-catalogue');
      if (selectCategorie && selectCategorie.value !== (filtres.categorie || 'TOUTES')) {
        selectCategorie.value = filtres.categorie || 'TOUTES';
      }

      const btnMode = document.getElementById('btn-mode-affichage');
      if (btnMode) {
        const estRayons = (filtres.modeAffichage || 'RAYONS') === 'RAYONS';
        btnMode.textContent = estRayons ? 'Vue Liste' : 'Étagères VHS';
      }

      VueCatalogue.mettreAJourLibelleBoutonTags();
      VueCatalogue.mettreAJourResumeFiltres();
    },

    /**
     * Affiche un indicateur discret sur la barre repliée lorsqu'un filtre est actif
     */
    mettreAJourResumeFiltres: function () {
      const elResume = document.getElementById('resume-filtres-actifs');
      if (!elResume) return;

      const f = App.etat.filtresCatalogue;
      const morceaux = [];

      if (f.recherche) morceaux.push('« ' + f.recherche + ' »');
      if (f.categorie && f.categorie !== 'TOUTES') morceaux.push(f.categorie);
      if (f.support === 'TEL') morceaux.push('Téléphone');
      if (f.support === 'DISQUE_SEUL') morceaux.push('Disque seul');
      if (Array.isArray(f.tags) && f.tags.length > 0) {
        morceaux.push(f.tags.length === 1 ? f.tags[0] : (f.tags.length + ' tags'));
      }

      elResume.textContent = morceaux.join(' • ');
    },

    mettreAJourLibelleBoutonTags: function () {
      const tagsActifs = Array.isArray(App.etat.filtresCatalogue.tags)
        ? App.etat.filtresCatalogue.tags
        : [];
      const btnDropdown = document.getElementById('btn-dropdown-tags');
      const elResume = document.getElementById('resume-dropdown-tags');

      if (btnDropdown) {
        if (tagsActifs.length === 0) {
          btnDropdown.textContent = 'Tags : Tous';
        } else if (tagsActifs.length === 1) {
          btnDropdown.textContent = 'Tag : ' + tagsActifs[0];
        } else {
          btnDropdown.textContent = 'Tags (' + tagsActifs.length + ')';
        }
      }

      if (elResume) {
        elResume.textContent = tagsActifs.length === 0
          ? 'Aucun filtre de tag actif'
          : tagsActifs.length + (tagsActifs.length > 1 ? ' tags cochés' : ' tag coché');
      }
    },

    /**
     * Associe la couleur d'étiquette selon le rayon
     */
    obtenirClasseBadgeCategorie: function (categorie) {
      const nom = String(categorie || '').toLowerCase();
      if (nom.indexOf('film') !== -1 || nom.indexOf('disney') !== -1) return 'badge-cat-films';
      if (nom.indexOf('série') !== -1 || nom.indexOf('serie') !== -1 || nom.indexOf('manga') !== -1 || nom.indexOf('anim') !== -1 || nom.indexOf('dessin') !== -1) {
        return 'badge-cat-series';
      }
      return 'badge-cat-tv';
    },

    /**
     * Trie les noms de rayons exactement selon l'ordre choisi par l'utilisateur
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
     * Harmonise et nettoie le titre d'un épisode
     */
    harmoniserNomEpisode: function (nomFichier, titreSerie) {
      let nom = String(nomFichier || '')
        .split(/[\\/]+/)
        .pop()
        .replace(/\.[a-zA-Z0-9]{2,4}$/, '');

      nom = nom
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\((?:1080p|720p|480p|2160p|4k|vf|vff|vfq|vostfr|vost|multi|truefrench|french|x264|x265|hevc|bluray|bdrip|dvdrip|webrip|web-dl|tvrip|aac|ac3)[^)]*\)/gi, ' ')
        .replace(/[._]+/g, ' ')
        .replace(/\b(1080p|720p|480p|2160p|4k|uhd|bluray|brrip|bdrip|dvdrip|tvrip|webrip|web-dl|webdl|hdrip|hdtv|x264|x265|h264|h265|hevc|xvid|divx|aac|ac3|dts|mp3|multi|truefrench|french|vff|vfq|vf2|vf|vostfr|vost|subfrench|remux|proper|repack|custom|uncut|remastered)\b/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim();

      if (titreSerie) {
        const serieEchappee = String(titreSerie)
          .trim()
          .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
          .replace(/\s+/g, '[\\s._-]*');
        if (serieEchappee.length >= 2) {
          const regSerie = new RegExp('^' + serieEchappee + '\\s*[-–—:|]?\\s*', 'i');
          const allegement = nom.replace(regSerie, '').trim();
          if (allegement.length > 0) {
            nom = allegement;
          }
        }
      }

      const matchSE = nom.match(/^(?:.+?\s*[-–—:]\s*)?(?:s(\d{1,2})[\s._-]*e(\d{1,3})|(\d{1,2})x(\d{1,3}))(?:\s*[-–—.:]\s*|\s+)?(.*)$/i);
      if (matchSE) {
        const numEp = String(matchSE[2] || matchSE[4]).padStart(2, '0');
        const resteTitre = (matchSE[5] || '').replace(/^[-–—.:\s]+|[-–—.\s]+$/g, '').trim();
        return resteTitre ? ('Épisode ' + numEp + ' — ' + resteTitre) : ('Épisode ' + numEp);
      }

      const matchEpMot = nom.match(/^(?:.+?\s*[-–—:]\s*)?(?:ep(?:isode)?|ép(?:isode)?)\.?\s*(\d{1,3})(?:\s*[-–—.:]\s*|\s+)?(.*)$/i);
      if (matchEpMot) {
        const num = String(matchEpMot[1]).padStart(2, '0');
        const reste = (matchEpMot[2] || '').replace(/^[-–—.:\s]+|[-–—.\s]+$/g, '').trim();
        return reste ? ('Épisode ' + num + ' — ' + reste) : ('Épisode ' + num);
      }

      const matchNumDebut = nom.match(/^(\d{1,3})(?:\s*[-–—.:]\s*|\s+)(.+)$/);
      if (matchNumDebut && !/^(?:19|20)\d{2}$/.test(matchNumDebut[1])) {
        const numD = String(matchNumDebut[1]).padStart(2, '0');
        const resteD = matchNumDebut[2].replace(/^[-–—.:\s]+|[-–—.\s]+$/g, '').trim();
        return resteD ? ('Épisode ' + numD + ' — ' + resteD) : ('Épisode ' + numD);
      }

      const matchPrefTiretNum = nom.match(/^[^-–—]{1,35}\s*[-–—]\s*(\d{1,3})(?:\s*[-–—.:]\s*|\s+)(.+)$/);
      if (matchPrefTiretNum && !/^(?:19|20)\d{2}$/.test(matchPrefTiretNum[1])) {
        const numP = String(matchPrefTiretNum[1]).padStart(2, '0');
        const resteP = matchPrefTiretNum[2].replace(/^[-–—.:\s]+|[-–—.\s]+$/g, '').trim();
        return resteP ? ('Épisode ' + numP + ' — ' + resteP) : ('Épisode ' + numP);
      }

      if (/^\d{1,3}$/.test(nom)) {
        return 'Épisode ' + nom.padStart(2, '0');
      }

      return nom.replace(/^[-–—.:\s]+|[-–—.\s]+$/g, '').trim() || String(nomFichier || 'Épisode');
    },

    /**
     * Retourne les infos normalisées, le rayon exact (Niveau 1) et les #Tags TMDB
     */
    obtenirInfosAffichage: function (video) {
      const aMoteur = Boolean(window.MoteurTmdb && typeof MoteurTmdb.analyserMedia === 'function');
      const analyse = aMoteur ? MoteurTmdb.analyserMedia(video) : null;
      const decodage = (aMoteur && typeof MoteurTmdb.decoderTypeEtTags === 'function')
        ? MoteurTmdb.decoderTypeEtTags(video)
        : { rayon: video.categorie || 'Films', tags: [] };

      const rayonExact = String(video.categorie || decodage.rayon || 'Films').trim();
      const titre = video.titreNormalise || (analyse && analyse.titreRequete) || video.titreAffiche || video.nomFichier || 'Sans titre';
      const annee = video.annee || (analyse && analyse.annee) || '';
      const realisateur = video.realisateur || (analyse && analyse.realisateur) || '';
      const afficheUrl = video.afficheUrl || '';
      const estDossier = Boolean(String(video.sousDossier || '').trim());
      const estVerrouille = Boolean(aMoteur && typeof MoteurTmdb.estVerrouilleManuel === 'function' && MoteurTmdb.estVerrouilleManuel(video));

      return {
        titre: titre,
        annee: annee,
        realisateur: realisateur,
        afficheUrl: afficheUrl,
        rayon: rayonExact,
        tags: decodage.tags || [],
        estDossier: estDossier,
        estVerrouille: estVerrouille,
        cleRegroupement: (analyse && analyse.cleRegroupement) || (estDossier ? ('DOSSIER__' + rayonExact + '__' + String(video.sousDossier).split(/[\\/]+/)[0].trim()) : ('FICHIER__' + video.idVideo))
      };
    },

    /**
     * Redessine les listes déroulantes de Rayons + #Tags et les étagères de cassettes
     */
    rendre: function () {
      VueCatalogue.rendrePucesCategories();
      VueCatalogue.synchroniserControlesFiltres();
      VueCatalogue.rendreListeUniquement();
      if (VueCatalogue.groupeModaleActif) {
        VueCatalogue.rafraichirModaleSiOuverte();
      }
    },

    /**
     * Alimente la liste déroulante des Rayons et le menu déroulant à choix multiples des #Tags
     */
    rendrePucesCategories: function () {
      const selectCategorie = document.getElementById('select-categorie-catalogue');
      const listeOptionsTags = document.getElementById('liste-options-tags');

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

      if (App.etat.filtresCatalogue.categorie !== 'TOUTES' && !compteurRayons[App.etat.filtresCatalogue.categorie]) {
        App.etat.filtresCatalogue.categorie = 'TOUTES';
      }

      const tagsCourants = Array.isArray(App.etat.filtresCatalogue.tags)
        ? App.etat.filtresCatalogue.tags.filter(function (t) { return Boolean(compteurTags[t]); })
        : [];
      App.etat.filtresCatalogue.tags = tagsCourants;

      if (selectCategorie) {
        const nomsRayons = VueCatalogue.trierNomsRayons(Object.keys(compteurRayons));
        const catActive = App.etat.filtresCatalogue.categorie || 'TOUTES';

        let optionsHtml =
          '<option value="TOUTES"' + (catActive === 'TOUTES' ? ' selected' : '') + '>' +
            'Tous les rayons (' + tousGroupes.length + ')' +
          '</option>';

        nomsRayons.forEach(function (rayon) {
          const sel = catActive === rayon ? ' selected' : '';
          optionsHtml +=
            '<option value="' + App.echapperHtml(rayon) + '"' + sel + '>' +
              App.echapperHtml(rayon) + ' (' + compteurRayons[rayon] + ')' +
            '</option>';
        });

        selectCategorie.innerHTML = optionsHtml;
      }

      if (listeOptionsTags) {
        const tagsTries = Object.keys(compteurTags).sort(function (a, b) {
          return compteurTags[b] - compteurTags[a] || a.localeCompare(b, 'fr');
        });

        if (tagsTries.length === 0) {
          listeOptionsTags.innerHTML =
            '<div class="aide-champ" style="padding: 8px 4px;">Aucun tag disponible pour le moment.</div>';
        } else {
          let htmlChecks = '';
          tagsTries.forEach(function (tag) {
            const coche = tagsCourants.indexOf(tag) !== -1 ? ' checked' : '';
            htmlChecks +=
              '<label class="option-tag-check">' +
                '<input type="checkbox" data-tag-option="' + App.echapperHtml(tag) + '"' + coche + ' />' +
                '<span class="option-tag-nom">' + App.echapperHtml(tag) + '</span>' +
                '<span class="option-tag-compte">' + compteurTags[tag] + '</span>' +
              '</label>';
          });
          listeOptionsTags.innerHTML = htmlChecks;
        }
      }

      VueCatalogue.mettreAJourLibelleBoutonTags();
    },

    /**
     * Regroupement STRICT selon ton arborescence
     */
    construireGroupesK7: function (videosFiltrees) {
      const mapGroupes = {};
      const listeGroupes = [];

      for (let i = 0; i < videosFiltrees.length; i++) {
        const v = videosFiltrees[i];
        const inf = VueCatalogue.obtenirInfosAffichage(v);
        const cleG = inf.cleRegroupement;

        if (!mapGroupes[cleG]) {
          const groupe = {
            cleGroupe: cleG,
            rayon: inf.rayon,
            categorie: inf.rayon,
            estDossier: inf.estDossier,
            estVerrouille: inf.estVerrouille,
            titre: inf.titre,
            annee: inf.annee,
            realisateur: inf.realisateur,
            afficheUrl: inf.afficheUrl,
            tags: (inf.tags || []).slice(),
            surTelephone: Boolean(v.surTelephone),
            surDisque: Boolean(v.surDisque),
            videos: [v]
          };
          mapGroupes[cleG] = groupe;
          listeGroupes.push(groupe);
        } else {
          const g = mapGroupes[cleG];
          g.videos.push(v);
          if (v.surTelephone) g.surTelephone = true;
          if (v.surDisque) g.surDisque = true;
          if (inf.estVerrouille) g.estVerrouille = true;

          if (!g.afficheUrl && inf.afficheUrl) g.afficheUrl = inf.afficheUrl;
          if (!g.annee && inf.annee) g.annee = inf.annee;
          if (!g.realisateur && inf.realisateur) g.realisateur = inf.realisateur;
          if (v.titreNormalise && (v.afficheUrl || inf.estVerrouille)) g.titre = v.titreNormalise;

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
     * Trie une liste de boîtiers K7 ou de fichiers (inclut l'ordre aléatoire fixe sur 24h par rayon)
     */
    trierElements: function (elements, modeTri, estGroupe, contexteRayon) {
      const triEffectif = modeTri || 'ALEATOIRE_24H';

      if (triEffectif === 'ALEATOIRE_24H') {
        const prefixe = 'RAYON_24H_' + String(contexteRayon || 'LISTE');
        elements.sort(function (a, b) {
          const idA = estGroupe ? a.cleGroupe : (a.idVideo || a.cleFichier || a.nomFichier);
          const idB = estGroupe ? b.cleGroupe : (b.idVideo || b.cleFichier || b.nomFichier);
          const sa = calculerScore24h(prefixe, idA);
          const sb = calculerScore24h(prefixe, idB);
          if (sa !== sb) return sa - sb;
          return String(idA).localeCompare(String(idB));
        });
        return;
      }

      elements.sort(function (a, b) {
        const infosA = estGroupe ? a : VueCatalogue.obtenirInfosAffichage(a);
        const infosB = estGroupe ? b : VueCatalogue.obtenirInfosAffichage(b);

        const titreA = infosA.titre || '';
        const titreB = infosB.titre || '';
        const anneeA = parseInt(infosA.annee, 10) || 0;
        const anneeB = parseInt(infosB.annee, 10) || 0;

        switch (triEffectif) {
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
     * Filtre les boîtiers K7 et dessine les étagères défilables
     */
    rendreListeUniquement: function () {
      const conteneur = document.getElementById('liste-catalogue');
      if (!conteneur) return;

      const catalogue = App.etat.catalogue || [];
      const filtres = App.etat.filtresCatalogue;
      const terme = (filtres.recherche || '').toLowerCase();
      const modeRayons = (filtres.modeAffichage || 'RAYONS') === 'RAYONS';
      const tagsSelectionnes = Array.isArray(filtres.tags) ? filtres.tags : [];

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

      const regroupement = VueCatalogue.construireGroupesK7(videosEligibles);
      const groupesFiltres = regroupement.liste.filter(function (g) {
        if (filtres.categorie !== 'TOUTES' && g.rayon !== filtres.categorie) {
          return false;
        }
        if (tagsSelectionnes.length > 0) {
          let correspond = false;
          for (let t = 0; t < tagsSelectionnes.length; t++) {
            if (g.tags.indexOf(tagsSelectionnes[t]) !== -1) {
              correspond = true;
              break;
            }
          }
          if (!correspond) return false;
        }
        return true;
      });

      VueCatalogue.groupesCourants = {};
      const fichiersPlats = [];

      for (let i = 0; i < groupesFiltres.length; i++) {
        const grp = groupesFiltres[i];
        VueCatalogue.groupesCourants[grp.cleGroupe] = grp;
        for (let f = 0; f < grp.videos.length; f++) {
          fichiersPlats.push(grp.videos[f]);
        }
      }

      if (groupesFiltres.length === 0) {
        conteneur.className = 'grille-catalogue';
        if (catalogue.length === 0) {
          conteneur.innerHTML =
            '<div class="etat-vide" style="grid-column: 1 / -1;">' +
              '<div style="font-weight: 900; font-size: 1.1rem;">Aucune cassette enregistrée</div>' +
              '<p class="aide-champ">Rends-toi dans l’onglet « Options » puis « Mise à jour » pour scanner ton disque dur ou ton téléphone.</p>' +
            '</div>';
        } else {
          conteneur.innerHTML =
            '<div class="etat-vide" style="grid-column: 1 / -1;">' +
              '<div style="font-weight: 900;">Aucune K7 ne correspond à tes filtres actuels</div>' +
              '<button type="button" id="btn-reinitialiser-filtres" class="btn btn-secondaire btn-petit">Réinitialiser les filtres</button>' +
            '</div>';

          const btnReset = document.getElementById('btn-reinitialiser-filtres');
          if (btnReset) {
            btnReset.addEventListener('click', function () {
              App.etat.filtresCatalogue.recherche = '';
              App.etat.filtresCatalogue.support = 'TOUS';
              App.etat.filtresCatalogue.categorie = 'TOUTES';
              App.etat.filtresCatalogue.tags = [];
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
        VueCatalogue.trierElements(fichiersPlats, filtres.tri, false, 'VUE_LISTE');
        conteneur.innerHTML = VueCatalogue.construireHtmlListe(fichiersPlats);
      }
    },

    /**
     * Construit le HTML d'un boîtier VHS individuel (sans tags sous l'affiche, tuile allégée)
     */
    construireCarteBoitierHtml: function (k7) {
      const nbVideos = k7.videos.length;

      // 1. Meta compacte (Année • Réalisateur) uniquement si présente
      const metaParties = [];
      if (k7.annee) metaParties.push(App.echapperHtml(k7.annee));
      if (k7.realisateur) metaParties.push(App.echapperHtml(k7.realisateur));
      const htmlMetaLigne = metaParties.length > 0
        ? '<div class="vhs-meta-ligne">' + metaParties.join(' • ') + '</div>'
        : '';

      // 2. Support (Disque / Téléphone) + nombre d'épisodes
      let badgeSupportLegende = '';
      if (k7.surTelephone && k7.surDisque) {
        badgeSupportLegende = '<span class="vhs-info-puce sur-tel">Tel + Disque</span>';
      } else if (k7.surTelephone) {
        badgeSupportLegende = '<span class="vhs-info-puce sur-tel">Téléphone</span>';
      } else {
        badgeSupportLegende = '<span class="vhs-info-puce sur-disque">Disque</span>';
      }

      const badgeEpisodesLegende = (k7.estDossier || nbVideos > 1)
        ? '<span class="vhs-info-puce nb-episodes">' + nbVideos + ' ép.</span>'
        : '';

      const ligneInfosEncart =
        '<div class="vhs-infos-encart">' +
          badgeSupportLegende +
          badgeEpisodesLegende +
        '</div>';

      // 3. Visuel du boîtier VHS
      let contenuJaquette = '';
      if (k7.afficheUrl) {
        contenuJaquette =
          '<img class="vhs-image-affiche" src="' + App.echapperHtml(k7.afficheUrl) + '" alt="' + App.echapperHtml(k7.titre) + '" loading="lazy" />';
      } else {
        contenuJaquette =
          '<div class="vhs-boitier-noir-nu">' +
            '<div class="vhs-etiquette-sobre">' +
              '<div class="vhs-etiquette-sobre-liseret"></div>' +
              '<div class="vhs-etiquette-sobre-titre">' + App.echapperHtml(k7.titre) + '</div>' +
              (k7.annee ? '<div class="vhs-etiquette-sobre-annee">' + App.echapperHtml(k7.annee) + '</div>' : '') +
            '</div>' +
          '</div>';
      }

      // 4. Boutons d'action : Lire + Copier côte à côte quand le titre n'est pas sur le téléphone
      let actionsHtml = '';
      const estFichierUnique = (nbVideos === 1 && !k7.estDossier);

      if (estFichierUnique) {
        const vid = k7.videos[0];
        if (!vid.surTelephone) {
          actionsHtml =
            '<div class="vhs-actions-rapides">' +
              '<button type="button" class="btn btn-primaire btn-petit vhs-btn-rapide" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(vid.idVideo) + '">Lire</button>' +
              '<button type="button" class="btn btn-cyan btn-petit vhs-btn-rapide" data-action-k7="COPIER_TEL" data-id-video="' + App.echapperHtml(vid.idVideo) + '">Copier</button>' +
            '</div>';
        } else {
          actionsHtml =
            '<div class="vhs-actions-rapides">' +
              '<button type="button" class="btn btn-primaire btn-petit vhs-btn-rapide" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(vid.idVideo) + '">Lire</button>' +
            '</div>';
        }
      } else {
        if (!k7.surTelephone) {
          actionsHtml =
            '<div class="vhs-actions-rapides">' +
              '<button type="button" class="btn btn-primaire btn-petit vhs-btn-rapide" data-action-k7="OUVRIR_FICHE" data-cle-groupe="' + App.echapperHtml(k7.cleGroupe) + '">Lire</button>' +
              '<button type="button" class="btn btn-cyan btn-petit vhs-btn-rapide" data-action-k7="OUVRIR_FICHE" data-cle-groupe="' + App.echapperHtml(k7.cleGroupe) + '">Copier</button>' +
            '</div>';
        } else {
          actionsHtml =
            '<div class="vhs-actions-rapides">' +
              '<button type="button" class="btn btn-cyan btn-petit vhs-btn-rapide" data-action-k7="OUVRIR_FICHE" data-cle-groupe="' + App.echapperHtml(k7.cleGroupe) + '">Ouvrir K7</button>' +
            '</div>';
        }
      }

      return (
        '<article class="boitier-vhs" data-ouvrir-groupe="' + App.echapperHtml(k7.cleGroupe) + '" title="' + App.echapperHtml(k7.titre) + '">' +
          '<div class="vhs-scene-3d">' +
            '<div class="vhs-boite-3d">' +
              '<div class="vhs-tranche-haut"></div>' +
              '<div class="vhs-tranche-droite"></div>' +
              '<div class="vhs-face-avant">' +
                '<div class="vhs-charniere-gauche"></div>' +
                '<div class="vhs-pochette-interieure">' +
                  contenuJaquette +
                '</div>' +
                '<div class="vhs-film-plastique"></div>' +
              '</div>' +
            '</div>' +
            '<div class="vhs-ombre-portee"></div>' +
          '</div>' +
          '<div class="vhs-legende">' +
            '<div class="vhs-legende-scroll">' +
              htmlMetaLigne +
              ligneInfosEncart +
            '</div>' +
            actionsHtml +
          '</div>' +
        '</article>'
      );
    },

    /**
     * Construit les étagères horizontales défilables (groupées 2 par 2)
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

      const nomsRayons = VueCatalogue.trierNomsRayons(Object.keys(parRayon));
      const sectionsHtml = [];

      for (let r = 0; r < nomsRayons.length; r++) {
        const nomRayon = nomsRayons[r];
        const cassettes = parRayon[nomRayon];
        VueCatalogue.trierElements(cassettes, modeTri, true, nomRayon);

        // Regroupement par paires pour un défilement strict 2 par 2 sur téléphone
        const pairesHtml = [];
        for (let c = 0; c < cassettes.length; c += 2) {
          let contenuPaire = VueCatalogue.construireCarteBoitierHtml(cassettes[c]);
          if (c + 1 < cassettes.length) {
            contenuPaire += VueCatalogue.construireCarteBoitierHtml(cassettes[c + 1]);
          }
          pairesHtml.push('<div class="paire-vhs">' + contenuPaire + '</div>');
        }

        sectionsHtml.push(
          '<section class="rayon-etagere">' +
            '<div class="entete-rayon-etagere">' +
              '<div style="display: flex; align-items: baseline; gap: 8px; flex-wrap: wrap;">' +
                '<h2 class="titre-rayon-neon">' + App.echapperHtml(nomRayon) + '</h2>' +
                '<span class="compteur-rayon-sobre">' + cassettes.length + ' K7</span>' +
              '</div>' +
              '<div class="controles-etagere">' +
                '<button type="button" class="btn btn-secondaire btn-petit" data-defile-rayon="-1" title="Reculer de 20 K7">&lt;</button>' +
                '<button type="button" class="btn btn-secondaire btn-petit" data-defile-rayon="1" title="Avancer de 20 K7">&gt;</button>' +
              '</div>' +
            '</div>' +
            '<div class="rangee-cassettes">' +
              pairesHtml.join('') +
            '</div>' +
            '<div class="planche-etagere"></div>' +
          '</section>'
        );
      }

      return sectionsHtml.join('');
    },

    /**
     * Génère la vue Liste détaillée
     */
    construireHtmlListe: function (resultats) {
      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      const morceauxHtml = [];

      for (let i = 0; i < resultats.length; i++) {
        const v = resultats[i];
        const infos = VueCatalogue.obtenirInfosAffichage(v);
        const groupeParent = VueCatalogue.groupesCourants[infos.cleRegroupement];
        const afficheEffective = infos.afficheUrl || (groupeParent && groupeParent.afficheUrl) || '';
        const classeCat = VueCatalogue.obtenirClasseBadgeCategorie(infos.rayon);

        let badgesEmplacement = '';
        if (v.surTelephone && v.surDisque) {
          badgesEmplacement =
            '<span class="badge badge-tel">Téléphone</span>' +
            '<span class="badge badge-disque">+ Disque</span>';
        } else if (v.surTelephone) {
          badgesEmplacement = '<span class="badge badge-tel">Téléphone</span>';
        } else {
          badgesEmplacement = '<span class="badge badge-disque-seul">Disque seul</span>';
        }

        const badgesTags = infos.tags.slice(0, 3).map(function (t) {
          return '<span class="badge badge-taille">' + App.echapperHtml(t) + '</span>';
        }).join('');

        const metaInfos = [];
        if (infos.annee) metaInfos.push(infos.annee);
        if (infos.realisateur) metaInfos.push(infos.realisateur);
        const ligneAnneeReal = metaInfos.length > 0
          ? '<div style="font-size: 0.82rem; color: var(--neon-cyan); font-weight: 700; margin-top: 2px;">' + App.echapperHtml(metaInfos.join(' • ')) + '</div>'
          : '';

        const nomEpisodePropre = infos.estDossier
          ? '<div class="chemin-video">' + App.echapperHtml(VueCatalogue.harmoniserNomEpisode(v.nomFichier, infos.titre)) + '</div>'
          : '';

        let boutonsGestion = '';
        if (v.surDisque && !v.surTelephone) {
          boutonsGestion +=
            '<button type="button" class="btn btn-cyan btn-petit" data-action-k7="COPIER_TEL" data-id-video="' + App.echapperHtml(v.idVideo) + '">' +
              'Copier' +
            '</button>';
        }
        if (v.surTelephone) {
          boutonsGestion +=
            '<button type="button" class="btn btn-danger btn-petit" data-action-k7="SUPPRIMER_TEL" data-id-video="' + App.echapperHtml(v.idVideo) + '">' +
              'Retirer du tel' +
            '</button>';
        }

        const miniature = afficheEffective
          ? '<img src="' + App.echapperHtml(afficheEffective) + '" alt="" style="width: 68px; object-fit: cover; flex-shrink: 0; border-right: 1px solid rgba(0,229,255,0.3);" loading="lazy" />'
          : '';

        morceauxHtml.push(
          '<article class="carte-video">' +
            miniature +
            '<div class="corps-carte-video">' +
              '<div>' +
                '<div class="ligne-badges" style="margin-bottom: 8px;">' +
                  '<span class="badge ' + classeCat + '">' + App.echapperHtml(infos.rayon) + '</span>' +
                  badgesTags +
                  badgesEmplacement +
                '</div>' +
                '<h3 class="titre-video">' + App.echapperHtml(infos.titre) + '</h3>' +
                ligneAnneeReal +
                nomEpisodePropre +
              '</div>' +
              '<div class="actions-carte">' +
                '<button type="button" class="btn btn-primaire btn-petit" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(v.idVideo) + '">' +
                  'Lire (' + nomLecteur + ')' +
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
     * Génère le HTML d'une ligne d'épisode harmonisée
     */
    construireLigneEpisodeHtml: function (f, nomLecteur, titreSerie) {
      const titrePropre = VueCatalogue.harmoniserNomEpisode(f.nomFichier, titreSerie);
      const badgeTel = f.surTelephone
        ? '<span class="badge badge-tel">Téléphone</span>'
        : '<span class="badge badge-disque-seul">Disque</span>';

      let btnTransfert = '';
      if (f.surDisque && !f.surTelephone) {
        btnTransfert =
          '<button type="button" class="btn btn-cyan btn-petit" data-action-k7="COPIER_TEL" data-id-video="' + App.echapperHtml(f.idVideo) + '">Copier</button>';
      } else if (f.surTelephone) {
        btnTransfert =
          '<button type="button" class="btn btn-danger btn-petit" data-action-k7="SUPPRIMER_TEL" data-id-video="' + App.echapperHtml(f.idVideo) + '">Retirer tel</button>';
      }

      return (
        '<div class="ligne-episode-k7">' +
          '<div style="min-width: 0; flex: 1;">' +
            '<div style="font-weight: 700; font-size: 0.86rem; word-break: break-word;">' +
              App.echapperHtml(titrePropre) +
            '</div>' +
            '<div style="display: flex; gap: 6px; align-items: center; margin-top: 4px;">' +
              badgeTel +
            '</div>' +
          '</div>' +
          '<div style="display: flex; gap: 6px; flex-shrink: 0;">' +
            '<button type="button" class="btn btn-primaire btn-petit" data-action-k7="LIRE" data-id-video="' + App.echapperHtml(f.idVideo) + '">Lire (' + nomLecteur + ')</button>' +
            btnTransfert +
          '</div>' +
        '</div>'
      );
    },

    /**
     * Organise le contenu de la modale K7 en respectant les sous-dossiers Niveau 3+ (Saisons, Parties...)
     */
    construireArborescenceModaleHtml: function (groupe, nomLecteur) {
      const parSousDossier = {};
      const fichiersDirects = [];

      for (let i = 0; i < groupe.videos.length; i++) {
        const f = groupe.videos[i];
        const segments = String(f.sousDossier || '')
          .split(/[\\/]+/)
          .map(function (s) { return s.trim(); })
          .filter(Boolean);

        const sousChemin = segments.length > 1 ? segments.slice(1).join(' — ') : '';

        if (sousChemin) {
          if (!parSousDossier[sousChemin]) {
            parSousDossier[sousChemin] = [];
          }
          parSousDossier[sousChemin].push(f);
        } else {
          fichiersDirects.push(f);
        }
      }

      const nomsSousDossiers = Object.keys(parSousDossier).sort(function (a, b) {
        return a.localeCompare(b, 'fr', { numeric: true });
      });

      fichiersDirects.sort(function (a, b) {
        return (a.nomFichier || '').localeCompare(b.nomFichier || '', 'fr', { numeric: true });
      });

      if (nomsSousDossiers.length === 0) {
        return fichiersDirects.map(function (f) {
          return VueCatalogue.construireLigneEpisodeHtml(f, nomLecteur, groupe.titre);
        }).join('');
      }

      const blocsHtml = [];
      const ouvrirParDefaut = (nomsSousDossiers.length === 1 && fichiersDirects.length === 0);

      for (let s = 0; s < nomsSousDossiers.length; s++) {
        const nomSaison = nomsSousDossiers[s];
        const listeEps = parSousDossier[nomSaison].slice().sort(function (a, b) {
          return (a.nomFichier || '').localeCompare(b.nomFichier || '', 'fr', { numeric: true });
        });

        const idSaison = 'saison_' + s;
        const classeOuvert = ouvrirParDefaut ? 'ouvert' : '';
        const classeContenu = ouvrirParDefaut ? '' : 'masque';
        const iconeChevron = ouvrirParDefaut ? '−' : '+';

        const lignesHtml = listeEps.map(function (ep) {
          return VueCatalogue.construireLigneEpisodeHtml(ep, nomLecteur, groupe.titre);
        }).join('');

        blocsHtml.push(
          '<div class="bloc-saison-k7">' +
            '<button type="button" class="entete-saison-k7 ' + classeOuvert + '" data-basculer-saison="' + idSaison + '">' +
              '<span class="saison-nom">' + App.echapperHtml(nomSaison) + '</span>' +
              '<span class="saison-compteur">' + listeEps.length + (listeEps.length > 1 ? ' épisodes ' : ' épisode ') +
                '<span class="icone-chevron-saison">' + iconeChevron + '</span>' +
              '</span>' +
            '</button>' +
            '<div class="corps-saison-k7 ' + classeContenu + '" data-contenu-saison="' + idSaison + '">' +
              lignesHtml +
            '</div>' +
          '</div>'
        );
      }

      if (fichiersDirects.length > 0) {
        const lignesDirectes = fichiersDirects.map(function (f) {
          return VueCatalogue.construireLigneEpisodeHtml(f, nomLecteur, groupe.titre);
        }).join('');

        blocsHtml.push(
          '<div class="bloc-saison-k7">' +
            '<button type="button" class="entete-saison-k7" data-basculer-saison="saison_racine">' +
              '<span class="saison-nom">Épisodes hors saison</span>' +
              '<span class="saison-compteur">' + fichiersDirects.length + (fichiersDirects.length > 1 ? ' épisodes ' : ' épisode ') +
                '<span class="icone-chevron-saison">+</span>' +
              '</span>' +
            '</button>' +
            '<div class="corps-saison-k7 masque" data-contenu-saison="saison_racine">' +
              lignesDirectes +
            '</div>' +
          '</div>'
        );
      }

      return blocsHtml.join('');
    },

    /**
     * Ouvre la modale Fiche K7
     */
    ouvrirModaleFicheK7: function (cleGroupe) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      const modale = document.getElementById('modale-detail-k7');
      const contenu = document.getElementById('detail-k7-contenu');
      const badge = document.getElementById('detail-k7-badge');
      if (!groupe || !modale || !contenu) return;

      VueCatalogue.groupeModaleActif = cleGroupe;
      VueCatalogue.candidatsManuelsCourants = [];

      if (badge) {
        badge.textContent = (groupe.rayon || 'FICHE K7').toUpperCase() +
          (groupe.estVerrouille ? ' • MANUEL' : '');
      }

      const nomLecteur = (App.etat.config.Lecteur_Prefere || 'VLC') === 'XPLAYER' ? 'XPlayer' : 'VLC';
      const metaParties = [];
      if (groupe.annee) metaParties.push(App.echapperHtml(groupe.annee));
      if (groupe.realisateur) metaParties.push(App.echapperHtml(groupe.realisateur));

      const blocAffiche = groupe.afficheUrl
        ? '<img src="' + App.echapperHtml(groupe.afficheUrl) + '" alt="' + App.echapperHtml(groupe.titre) + '" class="modale-apercu-pochette" />'
        : '<div class="modale-apercu-vide">Aucune<br/>pochette</div>';

      const valeurTags = (groupe.tags || []).join(', ');
      const editeurOuvertParDefaut = !groupe.afficheUrl ? '' : 'masque';
      const estDataUrlLocale = String(groupe.afficheUrl || '').indexOf('data:image/') === 0;
      const valeurChampUrl = estDataUrlLocale ? '' : (groupe.afficheUrl || '');

      const arborescenceHtml = VueCatalogue.construireArborescenceModaleHtml(groupe, nomLecteur);

      contenu.innerHTML =
        '<div class="resume-haut-modale-k7">' +
          blocAffiche +
          '<div style="min-width: 0; flex: 1; display: flex; flex-direction: column; gap: 8px;">' +
            '<div>' +
              '<h3 style="font-family: \'Arial Black\', sans-serif; font-size: 1.12rem; color: #fff; line-height: 1.25;">' +
                App.echapperHtml(groupe.titre) +
              '</h3>' +
              '<div style="color: var(--neon-cyan); font-size: 0.83rem; font-weight: 700; margin-top: 3px;">' +
                (metaParties.join(' • ') || App.echapperHtml(groupe.rayon)) +
              '</div>' +
            '</div>' +
            '<div style="display: flex; gap: 6px; flex-wrap: wrap;">' +
              '<button type="button" class="btn btn-primaire btn-petit" data-action-k7="BASCULER_EDITEUR_POCHETTE">' +
                'Modifier pochette / infos' +
              '</button>' +
              (groupe.afficheUrl
                ? '<button type="button" class="btn btn-danger btn-petit" data-action-k7="RETIRER_AFFICHE" data-cle-groupe="' + App.echapperHtml(groupe.cleGroupe) + '">Sans pochette</button>'
                : '') +
            '</div>' +
          '</div>' +
        '</div>' +

        '<div id="panneau-editeur-pochette" class="panneau-editeur-pochette ' + editeurOuvertParDefaut + '">' +
          '<div class="aide-champ" style="color: var(--neon-cyan); font-weight: 700;">1. Importer une image présente sur ton disque (PC / Téléphone) :</div>' +
          '<div style="display: flex; gap: 8px; align-items: center; flex-wrap: wrap;">' +
            '<button type="button" id="btn-importer-pochette-disque" class="btn btn-cyan btn-petit" data-action-k7="CHOISIR_FICHIER_POCHETTE">' +
              'Choisir une image sur mon disque…' +
            '</button>' +
            '<input type="file" id="input-fichier-pochette" accept="image/*" class="masque" />' +
            (estDataUrlLocale ? '<span class="aide-champ" style="color: var(--neon-vert);">Image locale enregistrée</span>' : '') +
          '</div>' +

          '<div class="aide-champ" style="color: var(--neon-cyan); font-weight: 700; margin-top: 4px;">2. Ou chercher visuellement sur TMDB :</div>' +
          '<div style="display: flex; gap: 6px; flex-wrap: wrap;">' +
            '<input type="text" id="champ-correction-tmdb" class="champ-saisie" style="padding: 7px 10px; font-size: 0.82rem; flex: 1 1 170px;" value="' + App.echapperHtml(groupe.titre) + '" placeholder="Titre à chercher sur TMDB…" />' +
            '<button type="button" class="btn btn-primaire btn-petit" data-action-k7="RECHERCHER_TMDB_MANUEL" data-cle-groupe="' + App.echapperHtml(groupe.cleGroupe) + '">Chercher</button>' +
          '</div>' +
          '<div id="resultats-candidats-tmdb" class="grille-candidats-tmdb masque"></div>' +

          '<div class="aide-champ" style="color: var(--neon-cyan); font-weight: 700; margin-top: 4px;">3. Ou coller l’URL d’une image sur le web :</div>' +
          '<div style="display: flex; gap: 6px; flex-wrap: wrap;">' +
            '<input type="url" id="champ-url-affiche-manuelle" class="champ-saisie" style="padding: 7px 10px; font-size: 0.8rem; flex: 1 1 180px;" value="' + App.echapperHtml(valeurChampUrl) + '" placeholder="https://.../jaquette.jpg" />' +
            '<button type="button" class="btn btn-secondaire btn-petit" data-action-k7="APPLIQUER_URL_AFFICHE" data-cle-groupe="' + App.echapperHtml(groupe.cleGroupe) + '">Appliquer URL</button>' +
          '</div>' +

          '<div class="aide-champ" style="color: var(--neon-cyan); font-weight: 700; margin-top: 4px;">4. Ajuster le titre, l’année, le réalisateur ou les #Tags :</div>' +
          '<div style="display: flex; gap: 6px; flex-wrap: wrap;">' +
            '<input type="text" id="champ-titre-manuel" class="champ-saisie" style="padding: 6px 9px; font-size: 0.8rem; flex: 2 1 150px;" value="' + App.echapperHtml(groupe.titre) + '" placeholder="Titre affiché" />' +
            '<input type="text" id="champ-annee-manuelle" class="champ-saisie" style="padding: 6px 9px; font-size: 0.8rem; width: 78px;" value="' + App.echapperHtml(groupe.annee) + '" placeholder="Année" />' +
            '<input type="text" id="champ-real-manuel" class="champ-saisie" style="padding: 6px 9px; font-size: 0.8rem; flex: 1 1 130px;" value="' + App.echapperHtml(groupe.realisateur) + '" placeholder="Réalisateur" />' +
          '</div>' +
          '<div style="display: flex; gap: 6px; flex-wrap: wrap; align-items: center;">' +
            '<input type="text" id="champ-tags-manuels" class="champ-saisie" style="padding: 6px 10px; font-size: 0.78rem; flex: 1 1 170px;" value="' + App.echapperHtml(valeurTags) + '" placeholder="#Star Wars, #90s, #SF…" />' +
            '<button type="button" class="btn btn-jaune btn-petit" data-action-k7="SAUVER_CLASSEMENT_MANUEL" data-cle-groupe="' + App.echapperHtml(groupe.cleGroupe) + '">Enregistrer infos</button>' +
          '</div>' +
        '</div>' +

        '<div class="liste-episodes-modale">' +
          arborescenceHtml +
        '</div>';

      modale.classList.remove('masque');
      VueCatalogue.verrouillerScrollPage(true);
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
      VueCatalogue.candidatsManuelsCourants = [];
      VueCatalogue.verrouillerScrollPage(false);
    },

    /**
     * Compresse proprement une image locale du disque pour qu'elle soit synchronisable via Google Sheets
     */
    compresserImageLocale: function (fichier) {
      return new Promise(function (resoudre, rejeter) {
        if (!fichier || String(fichier.type || '').indexOf('image/') !== 0) {
          rejeter(new Error('Sélectionne un fichier image (.jpg, .png, .webp…).'));
          return;
        }

        const lecteur = new FileReader();
        lecteur.onerror = function () {
          rejeter(new Error('Impossible de lire ce fichier image sur le disque.'));
        };
        lecteur.onload = function (ev) {
          const img = new Image();
          img.onerror = function () {
            rejeter(new Error('Format d’image non pris en charge par le navigateur.'));
          };
          img.onload = function () {
            const maxL = 240;
            const maxH = 360;
            let largeur = img.naturalWidth || img.width || maxL;
            let hauteur = img.naturalHeight || img.height || maxH;

            const ratio = Math.min(maxL / largeur, maxH / hauteur, 1);
            largeur = Math.max(1, Math.round(largeur * ratio));
            hauteur = Math.max(1, Math.round(hauteur * ratio));

            const canvas = document.createElement('canvas');
            canvas.width = largeur;
            canvas.height = hauteur;
            const ctx = canvas.getContext('2d');
            ctx.fillStyle = '#090b12';
            ctx.fillRect(0, 0, largeur, hauteur);
            ctx.drawImage(img, 0, 0, largeur, hauteur);

            let dataUrl = canvas.toDataURL('image/jpeg', 0.78);
            if (dataUrl.length > 42000) {
              dataUrl = canvas.toDataURL('image/jpeg', 0.62);
            }
            if (dataUrl.length > 46000) {
              rejeter(new Error('Image encore trop lourde après compression. Choisis une image plus simple.'));
              return;
            }
            resoudre(dataUrl);
          };
          img.src = ev.target.result;
        };
        lecteur.readAsDataURL(fichier);
      });
    },

    /**
     * Importe une pochette depuis le disque de l'utilisateur et l'enregistre dans Google Sheets
     */
    importerPochetteLocaleDisque: async function (cleGroupe, fichier) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      if (!groupe) return;

      const btnDisque = document.getElementById('btn-importer-pochette-disque');
      App.definirChargementBouton(btnDisque, true, 'Import…');

      try {
        const imageOptimisee = await VueCatalogue.compresserImageLocale(fichier);

        const misesAJour = groupe.videos.map(function (v, idx) {
          return {
            idVideo: v.idVideo,
            cleFichier: v.cleFichier,
            afficheUrl: idx === 0 ? imageOptimisee : '',
            tmdbId: 'MANUEL_DISQUE'
          };
        });

        await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
        App.notifier('Pochette importée depuis ton disque et synchronisée !', 'succes');
      } catch (err) {
        App.notifier(err.message || 'Erreur lors de l’import de l’image.', 'erreur');
      } finally {
        App.definirChargementBouton(btnDisque, false);
      }
    },

    /**
     * Recherche jusqu'à 12 pochettes candidates sur TMDB
     */
    rechercherTmdbManuelPourGroupe: async function (cleGroupe, bouton) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      if (!groupe || !window.MoteurTmdb) return;

      const cleApi = App.obtenirCleTmdb();
      if (!cleApi) {
        App.notifier('Renseigne d’abord ta Clé API TMDB dans les réglages.', 'alerte');
        App.ouvrirModaleReglages();
        return;
      }

      const champ = document.getElementById('champ-correction-tmdb');
      const titreSaisi = champ ? champ.value.trim() : '';
      if (!titreSaisi) {
        App.notifier('Saisis un titre à rechercher sur TMDB.', 'alerte');
        return;
      }

      const zoneResultats = document.getElementById('resultats-candidats-tmdb');
      App.definirChargementBouton(bouton, true, 'Recherche…');

      try {
        const candidats = await MoteurTmdb.rechercherCandidatsManuels(cleApi, titreSaisi);
        VueCatalogue.candidatsManuelsCourants = candidats;

        if (!zoneResultats) return;

        if (candidats.length === 0) {
          zoneResultats.innerHTML =
            '<div class="aide-champ" style="grid-column: 1 / -1; padding: 8px; text-align: center;">' +
              'Aucun résultat sur TMDB pour « ' + App.echapperHtml(titreSaisi) + ' ». Utilise le bouton « Choisir une image sur mon disque » ci-dessus.' +
            '</div>';
          zoneResultats.classList.remove('masque');
          return;
        }

        const cartesHtml = candidats.map(function (cand, idx) {
          const img = cand.afficheUrl
            ? '<img src="' + App.echapperHtml(cand.afficheUrl) + '" alt="' + App.echapperHtml(cand.titre) + '" loading="lazy" />'
            : '<div class="candidat-sans-img">Sans image</div>';

          return (
            '<button type="button" class="carte-candidat-tmdb" data-choisir-candidat="' + idx + '">' +
              img +
              '<span class="candidat-titre">' + App.echapperHtml(cand.titre) + '</span>' +
              '<span class="candidat-meta">' + App.echapperHtml((cand.annee ? cand.annee + ' • ' : '') + cand.libelleType) + '</span>' +
            '</button>'
          );
        });

        zoneResultats.innerHTML = cartesHtml.join('');
        zoneResultats.classList.remove('masque');
      } catch (err) {
        App.notifier('Erreur TMDB : ' + err.message, 'erreur');
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Applique la pochette TMDB cliquée par l'utilisateur et verrouille la boîte (MANUEL_)
     */
    appliquerCandidatTmdbChoisi: async function (cleGroupe, indexCandidat, elementClique) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      const candidat = VueCatalogue.candidatsManuelsCourants[indexCandidat];
      if (!groupe || !candidat || !window.MoteurTmdb) return;

      const cleApi = App.obtenirCleTmdb();
      if (elementClique) elementClique.disabled = true;
      App.notifier('Application de la pochette « ' + candidat.titre + ' »…', 'info', 2200);

      try {
        const fiche = await MoteurTmdb.construireFicheManuelleTmdb(cleApi, groupe.rayon, candidat);
        const misesAJour = groupe.videos.map(function (v) {
          return {
            idVideo: v.idVideo,
            cleFichier: v.cleFichier,
            titreNormalise: fiche.titreNormalise,
            annee: fiche.annee,
            realisateur: fiche.realisateur,
            afficheUrl: fiche.afficheUrl,
            typeMedia: fiche.typeMedia,
            tmdbId: fiche.tmdbId
          };
        });

        await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
        App.notifier('Pochette verrouillée sur « ' + fiche.titreNormalise + ' » !', 'succes');
      } catch (err) {
        App.notifier('Erreur lors de la sauvegarde : ' + err.message, 'erreur');
        if (elementClique) elementClique.disabled = false;
      }
    },

    /**
     * Applique une URL d'image personnalisée collée par l'utilisateur et verrouille la boîte
     */
    appliquerUrlAfficheManuelle: async function (cleGroupe, bouton) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      if (!groupe) return;

      const champUrl = document.getElementById('champ-url-affiche-manuelle');
      const urlSaisie = champUrl ? champUrl.value.trim() : '';

      if (!urlSaisie || !/^https?:\/\/.+/i.test(urlSaisie)) {
        App.notifier('Colle une adresse d’image valide commençant par https://', 'alerte');
        return;
      }

      App.definirChargementBouton(bouton, true, 'Sauvegarde…');
      try {
        const misesAJour = groupe.videos.map(function (v) {
          return {
            idVideo: v.idVideo,
            cleFichier: v.cleFichier,
            afficheUrl: urlSaisie,
            tmdbId: 'MANUEL_URL'
          };
        });

        await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
        App.notifier('Pochette personnalisée enregistrée et verrouillée !', 'succes');
      } catch (err) {
        App.notifier('Erreur de sauvegarde : ' + err.message, 'erreur');
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Retire une pochette erronée et verrouille la boîte sans pochette
     */
    retirerAfficheGroupe: async function (cleGroupe, bouton) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      if (!groupe) return;

      App.definirChargementBouton(bouton, true, 'Retrait…');
      try {
        const misesAJour = groupe.videos.map(function (v) {
          return {
            idVideo: v.idVideo,
            cleFichier: v.cleFichier,
            afficheUrl: '',
            tmdbId: 'MANUEL_SANS_POCHETTE'
          };
        });

        await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
        App.notifier('Pochette retirée pour « ' + groupe.titre + ' ».', 'succes');
      } catch (err) {
        App.notifier('Erreur : ' + err.message, 'erreur');
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Enregistre manuellement le titre, l'année, le réalisateur et les #Tags d'un boîtier K7
     */
    sauvegarderClassementManuelGroupe: async function (cleGroupe, bouton) {
      const groupe = VueCatalogue.groupesCourants[cleGroupe];
      if (!groupe || !window.MoteurTmdb) return;

      const champTitre = document.getElementById('champ-titre-manuel');
      const champAnnee = document.getElementById('champ-annee-manuelle');
      const champReal = document.getElementById('champ-real-manuel');
      const champTags = document.getElementById('champ-tags-manuels');

      const titreChoisi = (champTitre && champTitre.value.trim()) || groupe.titre;
      const anneeChoisie = champAnnee ? champAnnee.value.trim() : groupe.annee;
      const realChoisi = champReal ? champReal.value.trim() : groupe.realisateur;
      const tagsSaisis = ((champTags && champTags.value) || '')
        .split(',')
        .map(function (t) {
          const net = t.trim();
          if (!net) return '';
          return net.charAt(0) === '#' ? net : ('#' + net);
        })
        .filter(Boolean);

      const typeEncode = MoteurTmdb.encoderTypeEtTags(groupe.rayon, tagsSaisis);

      App.definirChargementBouton(bouton, true, 'MAJ…');
      try {
        const misesAJour = groupe.videos.map(function (v) {
          const idActuel = String(v.tmdbId || '');
          const idVerrou = idActuel.indexOf('MANUEL_') === 0 ? idActuel : ('MANUEL_' + (idActuel || 'PERSO'));
          return {
            idVideo: v.idVideo,
            cleFichier: v.cleFichier,
            titreNormalise: titreChoisi,
            annee: anneeChoisie,
            realisateur: realChoisi,
            typeMedia: typeEncode,
            tmdbId: idVerrou
          };
        });
        await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
        App.notifier('Infos et #Tags enregistrés pour « ' + titreChoisi + ' » !', 'succes');
      } catch (err) {
        App.notifier('Erreur de sauvegarde : ' + err.message, 'erreur');
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    trouverVideoParId: function (idVideo) {
      const catalogue = App.etat.catalogue || [];
      for (let i = 0; i < catalogue.length; i++) {
        if (catalogue[i].idVideo === idVideo) {
          return catalogue[i];
        }
      }
      return null;
    },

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

    encoderCheminAndroid: function (cheminComplet) {
      return String(cheminComplet || '')
        .split('/')
        .map(function (segment) {
          return encodeURIComponent(segment);
        })
        .join('/');
    },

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
          titre: 'K7 SUR DISQUE DUR UNIQUEMENT',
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
