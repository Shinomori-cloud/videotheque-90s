/**
 * MODULE VUE ACCUEIL : VITRINE "NOUVEAUTÉS" (3 AFFICHES CHIFFONNÉES) & SÉLECTION TEXTE PAR RAYON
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
    clesNouveautes: [],
    selectionParRayon: {},
    groupesIndex: {},

    /**
     * Branche les clics de la page d'accueil au démarrage
     */
    initialiser: function () {
      const btnRelancer = document.getElementById('btn-relancer-vitrine');
      if (btnRelancer) {
        btnRelancer.addEventListener('click', function () {
          VueAccueil.tirerNouvelleVitrine(true);
        });
      }

      const murNouveautes = document.getElementById('mur-nouveautes');
      if (murNouveautes) {
        murNouveautes.addEventListener('click', function (e) {
          const affiche = e.target.closest('[data-ouvrir-k7-accueil]');
          if (affiche && affiche.dataset.ouvrirK7Accueil) {
            VueAccueil.ouvrirFicheDepuisAccueil(affiche.dataset.ouvrirK7Accueil);
          }
        });
      }

      const listeCategories = document.getElementById('liste-aleatoire-categories');
      if (listeCategories) {
        listeCategories.addEventListener('click', function (e) {
          const btnRayon = e.target.closest('[data-aller-rayon]');
          if (btnRayon && btnRayon.dataset.allerRayon) {
            if (App.etat && App.etat.filtresCatalogue) {
              App.etat.filtresCatalogue.tags = [];
            }
            App.ouvrirCatalogueFiltre({
              categorie: btnRayon.dataset.allerRayon,
              support: 'TOUS'
            });
            return;
          }

          const btnTitre = e.target.closest('[data-ouvrir-k7-accueil]');
          if (btnTitre && btnTitre.dataset.ouvrirK7Accueil) {
            VueAccueil.ouvrirFicheDepuisAccueil(btnTitre.dataset.ouvrirK7Accueil);
          }
        });
      }
    },

    /**
     * Ouvre la fiche détaillée d'une K7 depuis l'Accueil même si le Catalogue est filtré
     */
    ouvrirFicheDepuisAccueil: function (cleGroupe) {
      const groupe = VueAccueil.groupesIndex[cleGroupe];
      if (!groupe || !window.VueCatalogue) return;

      if (!VueCatalogue.groupesCourants) {
        VueCatalogue.groupesCourants = {};
      }
      if (!VueCatalogue.groupesCourants[cleGroupe]) {
        VueCatalogue.groupesCourants[cleGroupe] = groupe;
      }
      VueCatalogue.ouvrirModaleFicheK7(cleGroupe);
    },

    /**
     * Trie les noms de rayons selon l'ordre défini pour le Memory Club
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
     * Construit la liste complète des boîtiers K7 à partir du catalogue
     */
    obtenirTousLesGroupes: function () {
      const catalogue = (window.App && App.etat && App.etat.catalogue) || [];
      if (catalogue.length === 0) {
        VueAccueil.groupesIndex = {};
        return [];
      }

      if (window.VueCatalogue && typeof VueCatalogue.construireGroupesK7 === 'function') {
        const res = VueCatalogue.construireGroupesK7(catalogue);
        VueAccueil.groupesIndex = res.map || {};
        return res.liste || [];
      }

      const index = {};
      const liste = catalogue.map(function (v) {
        const g = {
          cleGroupe: 'FICHIER__' + v.idVideo,
          rayon: v.categorie || 'Films',
          titre: v.titreNormalise || v.titreAffiche || v.nomFichier || 'Sans titre',
          annee: v.annee || '',
          afficheUrl: v.afficheUrl || '',
          videos: [v]
        };
        index[g.cleGroupe] = g;
        return g;
      });
      VueAccueil.groupesIndex = index;
      return liste;
    },

    /**
     * Mélange une copie de tableau (Fisher-Yates)
     */
    melangerTableau: function (tableau) {
      const copie = tableau.slice();
      for (let i = copie.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = copie[i];
        copie[i] = copie[j];
        copie[j] = tmp;
      }
      return copie;
    },

    /**
     * Force un nouveau tirage aléatoire des 3 affiches et de la liste par rayon
     */
    tirerNouvelleVitrine: function (forcer) {
      const groupes = VueAccueil.obtenirTousLesGroupes();
      if (groupes.length === 0) {
        VueAccueil.clesNouveautes = [];
        VueAccueil.selectionParRayon = {};
        VueAccueil.rendreAffichage();
        return;
      }

      // 1. Tirage des 3 affiches Nouveautés (priorité aux K7 qui ont une pochette)
      const avecAffiche = groupes.filter(function (g) {
        return Boolean(g.afficheUrl);
      });
      let bassinAffiches = avecAffiche.length >= 3 ? avecAffiche : groupes;

      if (forcer && bassinAffiches.length > 3 && VueAccueil.clesNouveautes.length > 0) {
        const autres = bassinAffiches.filter(function (g) {
          return VueAccueil.clesNouveautes.indexOf(g.cleGroupe) === -1;
        });
        if (autres.length >= 3) {
          bassinAffiches = autres;
        }
      }

      const melange = VueAccueil.melangerTableau(bassinAffiches);
      VueAccueil.clesNouveautes = melange.slice(0, 3).map(function (g) {
        return g.cleGroupe;
      });

      // 2. Tirage d'un titre au hasard par catégorie
      const parRayon = {};
      for (let i = 0; i < groupes.length; i++) {
        const g = groupes[i];
        const r = g.rayon || 'Collection';
        if (!parRayon[r]) parRayon[r] = [];
        parRayon[r].push(g);
      }

      const nouvelleSelection = {};
      Object.keys(parRayon).forEach(function (rayon) {
        const candidats = parRayon[rayon];
        let bassin = candidats;
        const precedent = VueAccueil.selectionParRayon[rayon];
        if (forcer && candidats.length > 1 && precedent) {
          bassin = candidats.filter(function (g) {
            return g.cleGroupe !== precedent;
          });
        }
        const choisi = bassin[Math.floor(Math.random() * bassin.length)];
        if (choisi) {
          nouvelleSelection[rayon] = choisi.cleGroupe;
        }
      });

      VueAccueil.selectionParRayon = nouvelleSelection;
      VueAccueil.rendreAffichage();
    },

    /**
     * Point d'entrée appelé par api.js à chaque synchronisation ou chargement
     */
    rendre: function () {
      const groupes = VueAccueil.obtenirTousLesGroupes();
      if (groupes.length === 0) {
        VueAccueil.clesNouveautes = [];
        VueAccueil.selectionParRayon = {};
        VueAccueil.rendreAffichage();
        return;
      }

      // Conserve le tirage en cours s'il est toujours valide, sinon effectue le premier tirage
      const nouveautesValides = VueAccueil.clesNouveautes.filter(function (cle) {
        return Boolean(VueAccueil.groupesIndex[cle]);
      });

      if (nouveautesValides.length === 0 || Object.keys(VueAccueil.selectionParRayon).length === 0) {
        VueAccueil.tirerNouvelleVitrine(false);
      } else {
        VueAccueil.clesNouveautes = nouveautesValides;
        VueAccueil.rendreAffichage();
      }
    },

    /**
     * Dessine le mur des 3 affiches chiffonnées et la liste texte par rayon
     */
    rendreAffichage: function () {
      VueAccueil.rendreMurNouveautes();
      VueAccueil.rendreListeParRayon();
    },

    rendreMurNouveautes: function () {
      const mur = document.getElementById('mur-nouveautes');
      if (!mur) return;

      if (VueAccueil.clesNouveautes.length === 0) {
        mur.innerHTML =
          '<div class="etat-vide" style="width: 100%;">' +
            '<div style="font-weight: 900;">Aucune affiche à exposer pour le moment</div>' +
            '<p class="aide-champ">Ouvre « Options » puis « Mise à jour » pour scanner ta collection.</p>' +
          '</div>';
        return;
      }

      const cartesHtml = VueAccueil.clesNouveautes.map(function (cle, index) {
        const k7 = VueAccueil.groupesIndex[cle];
        if (!k7) return '';

        const visuel = k7.afficheUrl
          ? '<img src="' + App.echapperHtml(k7.afficheUrl) + '" alt="' + App.echapperHtml(k7.titre) + '" loading="lazy" />'
          : '<div class="affiche-sans-img"><span>' + App.echapperHtml(k7.titre) + '</span></div>';

        const sousInfo = k7.annee
          ? App.echapperHtml(k7.rayon + ' • ' + k7.annee)
          : App.echapperHtml(k7.rayon);

        return (
          '<button type="button" class="affiche-nouveaute affiche-pos-' + (index + 1) + '" data-ouvrir-k7-accueil="' + App.echapperHtml(k7.cleGroupe) + '">' +
            '<span class="scotch-affiche" aria-hidden="true"></span>' +
            '<div class="affiche-papier">' +
              visuel +
              '<div class="effet-chiffonne" aria-hidden="true"></div>' +
            '</div>' +
            '<div class="legende-affiche-nouveaute">' +
              '<span class="titre-affiche-nouveaute">' + App.echapperHtml(k7.titre) + '</span>' +
              '<span class="meta-affiche-nouveaute">' + sousInfo + '</span>' +
            '</div>' +
          '</button>'
        );
      });

      mur.innerHTML = cartesHtml.join('');
    },

    rendreListeParRayon: function () {
      const liste = document.getElementById('liste-aleatoire-categories');
      if (!liste) return;

      const rayons = VueAccueil.trierNomsRayons(Object.keys(VueAccueil.selectionParRayon));
      if (rayons.length === 0) {
        liste.innerHTML =
          '<li class="aide-champ">Ta sélection par rayon apparaîtra ici dès ton premier scan.</li>';
        return;
      }

      const lignesHtml = rayons.map(function (rayon) {
        const cle = VueAccueil.selectionParRayon[rayon];
        const k7 = VueAccueil.groupesIndex[cle];
        if (!k7) return '';

        const anneeTxt = k7.annee
          ? '<span class="annee-ligne-rayon">(' + App.echapperHtml(k7.annee) + ')</span>'
          : '';

        return (
          '<li class="ligne-rayon-aleatoire">' +
            '<button type="button" class="nom-categorie-liste" data-aller-rayon="' + App.echapperHtml(rayon) + '">' +
              App.echapperHtml(rayon) +
            '</button>' +
            '<span class="separateur-ligne-rayon" aria-hidden="true"></span>' +
            '<button type="button" class="titre-aleatoire-liste" data-ouvrir-k7-accueil="' + App.echapperHtml(k7.cleGroupe) + '">' +
              App.echapperHtml(k7.titre) + ' ' + anneeTxt +
            '</button>' +
          '</li>'
        );
      });

      liste.innerHTML = lignesHtml.join('');
    }
  };

  window.VueAccueil = VueAccueil;
})();
