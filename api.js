/**
 * MODULE API, MÉMOIRE HORS-LIGNE, NAVIGATION GÉNÉRALE & SOUS-ONGLETS OPTIONS
 * Permet de consulter tout le catalogue même hors-ligne ou disque débranché.
 */
(function () {
  const CLES_STOCKAGE = {
    URL_API: 'vhs90_url_api',
    CODE_SECRET: 'vhs90_code_secret',
    CLE_TMDB: 'vhs90_cle_tmdb',
    CACHE_CATALOGUE: 'vhs90_cache_catalogue',
    CACHE_CONFIG: 'vhs90_cache_config',
    DATE_SYNCHRO: 'vhs90_date_synchro'
  };

  const App = {
    etat: {
      catalogue: [],
      config: {
        Lecteur_Prefere: 'VLC',
        Chemin_Base_Telephone: '/storage/emulated/0/Movies/Videotheque',
        Dernier_Scan_Disque: 'Aucun scan effectué',
        Dernier_Scan_Telephone: 'Aucun scan effectué',
        Cle_API_TMDB: ''
      },
      filtresCatalogue: {
        recherche: '',
        support: 'TOUS',
        categorie: 'TOUTES',
        tags: [],
        tri: 'TITRE_ASC',
        modeAffichage: 'RAYONS'
      },
      vueActive: 'accueil',
      ongletOptionActif: 'maj',
      dossierDisqueHandle: null,
      dossierTelHandle: null,
      connecteServeur: false
    },

    /**
     * Sécurise l'affichage des textes dans le HTML
     */
    echapperHtml: function (texte) {
      return String(texte === null || texte === undefined ? '' : texte)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
    },

    /**
     * Verrouille le scroll de la page arrière-plan tant qu'au moins une modale est ouverte
     */
    mettreAJourVerrouScroll: function () {
      const aModaleOuverte = Boolean(document.querySelector('.modale-fond:not(.masque)'));
      document.body.classList.toggle('modale-ouverte', aModaleOuverte);
      document.documentElement.classList.toggle('modale-ouverte', aModaleOuverte);
    },

    /**
     * Affiche une bannière de notification temporaire style 90's
     */
    notifier: function (message, type, dureeMs) {
      const zone = document.getElementById('zone-notifications');
      if (!zone) return;

      const variantes = {
        succes: 'notif-succes',
        alerte: 'notif-alerte',
        erreur: 'notif-erreur',
        info: 'notif-info'
      };
      const classeType = variantes[type] || 'notif-info';

      const banniere = document.createElement('div');
      banniere.className = 'banniere-notif ' + classeType;
      banniere.textContent = message;
      zone.appendChild(banniere);

      const delai = Number(dureeMs) || 4200;
      setTimeout(function () {
        if (banniere.parentNode) {
          banniere.parentNode.removeChild(banniere);
        }
      }, delai);
    },

    /**
     * Active ou désactive l'état de chargement visible (spinner + bouton grisé)
     */
    definirChargementBouton: function (bouton, enChargement, textePendantChargement) {
      if (!bouton) return;

      if (enChargement) {
        if (!bouton.dataset.htmlInitial) {
          bouton.dataset.htmlInitial = bouton.innerHTML;
        }
        bouton.disabled = true;
        const libelle = textePendantChargement
          ? '<span>' + App.echapperHtml(textePendantChargement) + '</span>'
          : '';
        bouton.innerHTML = '<span class="spinner"></span>' + libelle;
      } else {
        bouton.disabled = false;
        if (bouton.dataset.htmlInitial) {
          bouton.innerHTML = bouton.dataset.htmlInitial;
          delete bouton.dataset.htmlInitial;
        }
      }
    },

    /**
     * Ouvre une modale de confirmation claire et renvoie une promesse (true / false)
     */
    demanderConfirmation: function (options) {
      return new Promise(function (resoudre) {
        const modale = document.getElementById('modale-confirmation');
        const elTitre = document.getElementById('confirmation-titre');
        const elTexte = document.getElementById('confirmation-texte');
        const btnAnnuler = document.getElementById('btn-confirmer-annuler');
        const btnOui = document.getElementById('btn-confirmer-oui');

        if (!modale || !btnAnnuler || !btnOui) {
          resoudre(false);
          return;
        }

        elTitre.textContent = (options && options.titre) || 'CONFIRMATION';
        elTexte.textContent = (options && options.texte) || 'Confirmer cette opération ?';
        btnOui.textContent = (options && options.libelleConfirmer) || 'Confirmer';
        btnOui.className = 'btn ' + ((options && options.classeBouton) || 'btn-danger');

        if (options && options.masquerAnnuler) {
          btnAnnuler.classList.add('masque');
        } else {
          btnAnnuler.classList.remove('masque');
        }

        modale.classList.remove('masque');
        App.mettreAJourVerrouScroll();

        function nettoyer(resultat) {
          modale.classList.add('masque');
          App.mettreAJourVerrouScroll();
          btnAnnuler.removeEventListener('click', surAnnuler);
          btnOui.removeEventListener('click', surConfirmer);
          resoudre(resultat);
        }

        function surAnnuler() {
          nettoyer(false);
        }

        function surConfirmer() {
          nettoyer(true);
        }

        btnAnnuler.addEventListener('click', surAnnuler);
        btnOui.addEventListener('click', surConfirmer);
      });
    },

    /**
     * Récupère les identifiants de connexion enregistrés sur l'appareil
     */
    obtenirIdentifiantsApi: function () {
      return {
        urlApi: (localStorage.getItem(CLES_STOCKAGE.URL_API) || '').trim(),
        codeSecret: (localStorage.getItem(CLES_STOCKAGE.CODE_SECRET) || '').trim()
      };
    },

    /**
     * Récupère la clé API TMDB (priorité au stockage local, repli sur la config Google Sheets)
     */
    obtenirCleTmdb: function () {
      const locale = (localStorage.getItem(CLES_STOCKAGE.CLE_TMDB) || '').trim();
      if (locale) return locale;
      return String((App.etat.config && App.etat.config.Cle_API_TMDB) || '').trim();
    },

    /**
     * Charge immédiatement le dernier catalogue connu en mémoire locale
     */
    chargerCacheLocal: function () {
      try {
        const brutCatalogue = localStorage.getItem(CLES_STOCKAGE.CACHE_CATALOGUE);
        if (brutCatalogue) {
          const parsedCat = JSON.parse(brutCatalogue);
          if (Array.isArray(parsedCat)) {
            App.etat.catalogue = parsedCat;
          }
        }

        const brutConfig = localStorage.getItem(CLES_STOCKAGE.CACHE_CONFIG);
        if (brutConfig) {
          const parsedConf = JSON.parse(brutConfig);
          if (parsedConf && typeof parsedConf === 'object') {
            App.etat.config = Object.assign({}, App.etat.config, parsedConf);
          }
        }
      } catch (e) {
        // Si le cache local est illisible, on repart proprement à la prochaine synchro
      }

      App.mettreAJourBandeauEtat();
    },

    /**
     * Sauvegarde le catalogue et les réglages sur l'appareil pour l'accès hors-ligne
     */
    sauvegarderCacheLocal: function () {
      try {
        localStorage.setItem(CLES_STOCKAGE.CACHE_CATALOGUE, JSON.stringify(App.etat.catalogue));
        localStorage.setItem(CLES_STOCKAGE.CACHE_CONFIG, JSON.stringify(App.etat.config));

        const maintenant = new Date();
        const heure = maintenant.toLocaleDateString('fr-FR') + ' à ' +
          maintenant.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
        localStorage.setItem(CLES_STOCKAGE.DATE_SYNCHRO, heure);
      } catch (e) {
        App.notifier('Mémoire navigateur saturée : le cache hors-ligne n’a pas pu être mis à jour.', 'alerte');
      }
    },

    /**
     * Met à jour la micro-LED d'état en bas à droite de l'en-tête et les dates de dernier scan
     */
    mettreAJourBandeauEtat: function () {
      const pastille = document.getElementById('pastille-connexion');
      const sousTitre = document.getElementById('sous-titre-synchro');
      const ids = App.obtenirIdentifiantsApi();
      const derniereSynchro = localStorage.getItem(CLES_STOCKAGE.DATE_SYNCHRO);

      if (pastille) {
        if (!ids.urlApi || !ids.codeSecret) {
          pastille.textContent = 'À configurer';
          pastille.title = 'Connexion à configurer dans Options';
          pastille.className = 'pastille-etat hors-ligne';
        } else if (App.etat.connecteServeur) {
          pastille.textContent = 'Synchronisé';
          pastille.title = derniereSynchro ? ('Synchronisé — ' + derniereSynchro) : 'Synchronisé avec Google Sheets';
          pastille.className = 'pastille-etat en-ligne';
        } else {
          pastille.textContent = 'Mode Hors-ligne';
          pastille.title = derniereSynchro ? ('Mode Hors-ligne — MAJ : ' + derniereSynchro) : 'Mode Hors-ligne';
          pastille.className = 'pastille-etat hors-ligne';
        }
      }

      if (sousTitre) {
        sousTitre.textContent = derniereSynchro
          ? 'MAJ : ' + derniereSynchro
          : 'Memory Club';
      }

      const elDateDisque = document.getElementById('date-scan-disque');
      if (elDateDisque) {
        elDateDisque.textContent = App.etat.config.Dernier_Scan_Disque || 'Aucun';
      }

      const elDateTel = document.getElementById('date-scan-tel');
      if (elDateTel) {
        elDateTel.textContent = App.etat.config.Dernier_Scan_Telephone || 'Aucun';
      }
    },

    /**
     * Envoie une requête sécurisée au moteur Google Apps Script (sans pré-requête CORS bloquante)
     */
    appelerApi: async function (action, charge) {
      const ids = App.obtenirIdentifiantsApi();

      if (!ids.urlApi || !ids.codeSecret) {
        App.ouvrirModaleReglages();
        throw new Error('Renseigne d’abord l’URL Apps Script et ton Code_Secret_API dans Options > Paramètres de connexion.');
      }

      if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(ids.urlApi)) {
        throw new Error('L’URL Apps Script doit commencer par https://script.google.com/macros/s/ et finir par /exec.');
      }

      let reponseHttp;
      try {
        reponseHttp = await fetch(ids.urlApi, {
          method: 'POST',
          headers: {
            'Content-Type': 'text/plain;charset=utf-8'
          },
          body: JSON.stringify({
            codeSecret: ids.codeSecret,
            action: action,
            charge: charge || {}
          }),
          redirect: 'follow'
        });
      } catch (errReseau) {
        App.etat.connecteServeur = false;
        App.mettreAJourBandeauEtat();
        throw new Error('Impossible de joindre Google Sheets (vérifie ta connexion Internet). Ton catalogue hors-ligne reste consultable.');
      }

      if (!reponseHttp.ok) {
        throw new Error('Le serveur Google Apps Script a répondu avec une erreur (' + reponseHttp.status + ').');
      }

      let donnees;
      try {
        donnees = await reponseHttp.json();
      } catch (errJson) {
        throw new Error('Réponse illisible du serveur. Vérifie que le déploiement Apps Script est bien accessible à « Tout le monde ».');
      }

      if (!donnees || !donnees.succes) {
        if (donnees && donnees.codeErreur === 'ACCES_REFUSE') {
          App.ouvrirModaleReglages();
        }
        throw new Error((donnees && donnees.message) || 'Opération refusée par le serveur.');
      }

      App.etat.connecteServeur = true;
      App.appliquerDonneesServeur(donnees);
      return donnees;
    },

    /**
     * Intègre les nouvelles données reçues du serveur et rafraîchit tous les écrans
     */
    appliquerDonneesServeur: function (donnees) {
      if (Array.isArray(donnees.catalogue)) {
        App.etat.catalogue = donnees.catalogue;
      }
      if (donnees.config && typeof donnees.config === 'object') {
        App.etat.config = Object.assign({}, App.etat.config, donnees.config);
      }
      App.sauvegarderCacheLocal();
      App.mettreAJourBandeauEtat();
      App.remplirFormulaireConnexion();
      App.rafraichirToutesLesVues();
    },

    /**
     * Télécharge la dernière version du catalogue depuis Google Sheets
     */
    synchroniserDepuisServeur: async function (silencieux) {
      const ids = App.obtenirIdentifiantsApi();
      if (!ids.urlApi || !ids.codeSecret) {
        if (!silencieux) {
          App.ouvrirModaleReglages();
        }
        return;
      }

      const btnRafraichir = document.getElementById('btn-rafraichir');
      App.definirChargementBouton(btnRafraichir, true, '');

      try {
        await App.appelerApi('CHARGER_CATALOGUE', {});
        if (!silencieux) {
          App.notifier('Catalogue synchronisé avec Google Sheets (' + App.etat.catalogue.length + ' vidéos).', 'succes');
        }
      } catch (erreur) {
        if (!silencieux) {
          App.notifier(erreur.message, 'erreur');
        }
      } finally {
        App.definirChargementBouton(btnRafraichir, false);
      }
    },

    /**
     * Change d'écran entre Accueil, Catalogue et Options (et adapte la taille du logo)
     */
    naviguerVers: function (nomVue) {
      const vuesDisponibles = ['accueil', 'catalogue', 'fichiers'];
      if (vuesDisponibles.indexOf(nomVue) === -1) return;

      App.etat.vueActive = nomVue;
      document.body.classList.toggle('vue-accueil-active', nomVue === 'accueil');

      vuesDisponibles.forEach(function (v) {
        const section = document.getElementById('vue-' + v);
        const boutonNav = document.getElementById('nav-' + v);
        if (section) {
          section.classList.toggle('masque', v !== nomVue);
        }
        if (boutonNav) {
          boutonNav.classList.toggle('actif', v === nomVue);
        }
      });

      if (nomVue === 'fichiers') {
        App.remplirFormulaireConnexion();
      }

      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    /**
     * Bascule entre les sous-onglets de l'écran Options ("maj" ou "connexion")
     */
    activerOngletOption: function (nomOnglet) {
      const cible = nomOnglet === 'connexion' ? 'connexion' : 'maj';
      App.etat.ongletOptionActif = cible;

      const panneauMaj = document.getElementById('panneau-options-maj');
      const panneauConnexion = document.getElementById('panneau-options-connexion');
      if (panneauMaj) panneauMaj.classList.toggle('masque', cible !== 'maj');
      if (panneauConnexion) panneauConnexion.classList.toggle('masque', cible !== 'connexion');

      document.querySelectorAll('.onglet-option').forEach(function (btn) {
        const estActif = btn.dataset.ongletOption === cible;
        btn.classList.toggle('actif', estActif);
        btn.setAttribute('aria-selected', estActif ? 'true' : 'false');
      });

      if (cible === 'connexion') {
        App.remplirFormulaireConnexion();
      }
    },

    /**
     * Pré-remplit les champs de l'onglet Options > Paramètres de connexion
     */
    remplirFormulaireConnexion: function () {
      const champUrl = document.getElementById('champ-url-api');
      const champCode = document.getElementById('champ-code-secret');
      const champTmdb = document.getElementById('champ-cle-tmdb');
      const champChemin = document.getElementById('champ-chemin-tel');
      const selectLecteur = document.getElementById('select-lecteur');

      const ids = App.obtenirIdentifiantsApi();
      if (champUrl) champUrl.value = ids.urlApi;
      if (champCode) champCode.value = ids.codeSecret;
      if (champTmdb) champTmdb.value = App.obtenirCleTmdb();
      if (champChemin) {
        champChemin.value = App.etat.config.Chemin_Base_Telephone || '/storage/emulated/0/Movies/Videotheque';
      }
      if (selectLecteur) {
        selectLecteur.value = App.etat.config.Lecteur_Prefere || 'VLC';
      }
    },

    /**
     * Ouvre directement le catalogue pré-filtré (depuis un rayon ou un compteur de l'accueil)
     */
    ouvrirCatalogueFiltre: function (options) {
      if (options && options.categorie !== undefined) {
        App.etat.filtresCatalogue.categorie = options.categorie;
      }
      if (options && options.support !== undefined) {
        App.etat.filtresCatalogue.support = options.support;
      }
      if (options && Array.isArray(options.tags)) {
        App.etat.filtresCatalogue.tags = options.tags.slice();
      }
      if (window.VueCatalogue && typeof window.VueCatalogue.synchroniserControlesFiltres === 'function') {
        window.VueCatalogue.synchroniserControlesFiltres();
      }
      App.rafraichirToutesLesVues();
      App.naviguerVers('catalogue');
    },

    /**
     * Demande à chaque module visuel de se redessiner
     */
    rafraichirToutesLesVues: function () {
      if (window.VueAccueil && typeof window.VueAccueil.rendre === 'function') {
        window.VueAccueil.rendre();
      }
      if (window.VueCatalogue && typeof window.VueCatalogue.rendre === 'function') {
        window.VueCatalogue.rendre();
      }
      if (window.VueFichiers && typeof window.VueFichiers.mettreAJourAffichageDossiers === 'function') {
        window.VueFichiers.mettreAJourAffichageDossiers();
      }
    },

    /**
     * Redirige directement vers Options > Paramètres de connexion (compatibilité avec les autres modules)
     */
    ouvrirModaleReglages: function () {
      App.remplirFormulaireConnexion();
      App.activerOngletOption('connexion');
      App.naviguerVers('fichiers');
    },

    fermerModaleReglages: function () {
      App.mettreAJourVerrouScroll();
    },

    /**
     * Valide et enregistre les réglages de connexion, TMDB et lecteur vidéo
     */
    enregistrerReglages: async function () {
      const urlApi = document.getElementById('champ-url-api').value.trim();
      const codeSecret = document.getElementById('champ-code-secret').value.trim();
      const champTmdb = document.getElementById('champ-cle-tmdb');
      const cleTmdb = champTmdb ? champTmdb.value.trim() : '';
      const cheminTel = document.getElementById('champ-chemin-tel').value.trim() || '/storage/emulated/0/Movies/Videotheque';
      const lecteur = document.getElementById('select-lecteur').value || 'VLC';

      if (!urlApi || !codeSecret) {
        App.notifier('Renseigne à la fois l’URL Apps Script (/exec) et ton Code_Secret_API.', 'alerte');
        return;
      }

      if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/i.test(urlApi)) {
        App.notifier('L’URL doit commencer par https://script.google.com/macros/s/ et se terminer par /exec.', 'alerte');
        return;
      }

      localStorage.setItem(CLES_STOCKAGE.URL_API, urlApi);
      localStorage.setItem(CLES_STOCKAGE.CODE_SECRET, codeSecret);
      if (cleTmdb) {
        localStorage.setItem(CLES_STOCKAGE.CLE_TMDB, cleTmdb);
      } else {
        localStorage.removeItem(CLES_STOCKAGE.CLE_TMDB);
      }

      const btnSave = document.getElementById('btn-enregistrer-reglages');
      App.definirChargementBouton(btnSave, true, 'Connexion…');

      try {
        await App.appelerApi('MAJ_CONFIG', {
          Lecteur_Prefere: lecteur,
          Chemin_Base_Telephone: cheminTel,
          Cle_API_TMDB: cleTmdb
        });
        await App.appelerApi('CHARGER_CATALOGUE', {});
        App.notifier('Connexion réussie avec ton Google Sheets !', 'succes');
      } catch (erreur) {
        App.notifier(erreur.message, 'erreur');
      } finally {
        App.definirChargementBouton(btnSave, false);
      }
    }
  };

  // Exposition globale pour les autres modules indépendants
  window.App = App;

  document.addEventListener('DOMContentLoaded', function () {
    // Active le mode vitrine (grand logo) dès l'ouverture sur l'Accueil
    document.body.classList.add('vue-accueil-active');

    // 1. Chargement immédiat du cache hors-ligne
    App.chargerCacheLocal();
    App.remplirFormulaireConnexion();

    // 2. Branchement de la barre de navigation basse
    document.querySelectorAll('.onglet-nav').forEach(function (bouton) {
      bouton.addEventListener('click', function () {
        App.naviguerVers(bouton.dataset.cible);
      });
    });

    // 3. Branchement des sous-onglets de l'écran Options
    document.querySelectorAll('.onglet-option').forEach(function (bouton) {
      bouton.addEventListener('click', function () {
        App.activerOngletOption(bouton.dataset.ongletOption);
      });
    });

    // 4. Branchement du bouton Synchro (en-tête) et Enregistrer (Options > Connexion)
    const btnRafraichir = document.getElementById('btn-rafraichir');
    if (btnRafraichir) {
      btnRafraichir.addEventListener('click', function () {
        App.synchroniserDepuisServeur(false);
      });
    }

    const btnEnregistrerReglages = document.getElementById('btn-enregistrer-reglages');
    if (btnEnregistrerReglages) {
      btnEnregistrerReglages.addEventListener('click', function () {
        App.enregistrerReglages();
      });
    }

    // 5. Initialisation des modules visuels dédiés
    if (window.MoteurTmdb && typeof window.MoteurTmdb.initialiser === 'function') {
      window.MoteurTmdb.initialiser();
    }
    if (window.VueAccueil && typeof window.VueAccueil.initialiser === 'function') {
      window.VueAccueil.initialiser();
    }
    if (window.VueCatalogue && typeof window.VueCatalogue.initialiser === 'function') {
      window.VueCatalogue.initialiser();
    }
    if (window.VueFichiers && typeof window.VueFichiers.initialiser === 'function') {
      window.VueFichiers.initialiser();
    }

    // 6. Premier affichage instantané à partir du cache
    App.rafraichirToutesLesVues();

    // 7. Synchronisation silencieuse ou ouverture guidée sur Options > Paramètres de connexion
    const ids = App.obtenirIdentifiantsApi();
    if (ids.urlApi && ids.codeSecret) {
      App.synchroniserDepuisServeur(true);
    } else {
      App.ouvrirModaleReglages();
    }
  });
})();
