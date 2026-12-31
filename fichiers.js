/**
 * MODULE VUE FICHIERS : COMPTEURS DISQUE/TEL, SCAN MANUEL (PC & ANDROID), COPIE USB -> TEL & SUPPRESSION
 */
(function () {
  const EXTENSIONS_VIDEO = [
    '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv',
    '.webm', '.m4v', '.mpg', '.mpeg', '.ts', '.3gp', '.vob', '.divx'
  ];

  const ACCEPT_VIDEO_ANDROID = 'video/*,' + EXTENSIONS_VIDEO.join(',');

  const VueFichiers = {
    operationEnCours: false,
    inputAndroidDisque: null,
    inputAndroidTel: null,

    /**
     * Indique si le navigateur prend en charge l'accès natif aux dossiers (désactivé sur mobile Android/iOS où Chrome/MagicOS le bloque)
     */
    supporteAccesDossierNatif: function () {
      const estMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '');
      if (estMobile) {
        return false;
      }
      return typeof window.showDirectoryPicker === 'function';
    },

    /**
     * Crée les sélecteurs multi-fichiers compatibles Android (Chrome & Hermit)
     */
    creerSelecteursAndroid: function () {
      if (!VueFichiers.inputAndroidDisque) {
        const inpDisque = document.createElement('input');
        inpDisque.type = 'file';
        inpDisque.multiple = true;
        inpDisque.accept = ACCEPT_VIDEO_ANDROID;
        inpDisque.className = 'masque';
        document.body.appendChild(inpDisque);

        inpDisque.addEventListener('change', function () {
          if (inpDisque.files && inpDisque.files.length > 0) {
            const btnScan = document.getElementById('btn-scanner-disque');
            VueFichiers.lancerScanListeFichiers('DISQUE', inpDisque.files, btnScan);
          }
        });
        VueFichiers.inputAndroidDisque = inpDisque;
      }

      if (!VueFichiers.inputAndroidTel) {
        const inpTel = document.createElement('input');
        inpTel.type = 'file';
        inpTel.multiple = true;
        inpTel.accept = ACCEPT_VIDEO_ANDROID;
        inpTel.className = 'masque';
        document.body.appendChild(inpTel);

        inpTel.addEventListener('change', function () {
          if (inpTel.files && inpTel.files.length > 0) {
            const btnScan = document.getElementById('btn-scanner-tel');
            VueFichiers.lancerScanListeFichiers('TELEPHONE', inpTel.files, btnScan);
          }
        });
        VueFichiers.inputAndroidTel = inpTel;
      }
    },

    /**
     * Branche tous les boutons de l'onglet Options > Mise à jour
     */
    initialiser: function () {
      VueFichiers.creerSelecteursAndroid();

      const selectMode = document.getElementById('mode-scan-disque');
      const groupePerso = document.getElementById('groupe-categorie-perso');
      if (selectMode && groupePerso) {
        selectMode.addEventListener('change', function () {
          groupePerso.classList.toggle('masque', selectMode.value !== 'AUTRE');
        });
      }

      // Boutons Disque Dur USB
      const btnConnecterDisque = document.getElementById('btn-connecter-disque');
      if (btnConnecterDisque) {
        btnConnecterDisque.addEventListener('click', function () {
          if (VueFichiers.supporteAccesDossierNatif()) {
            VueFichiers.connecterDossierDisque(btnConnecterDisque);
          } else {
            VueFichiers.ouvrirSelecteurAndroid('DISQUE');
          }
        });
      }

      const btnScannerDisque = document.getElementById('btn-scanner-disque');
      if (btnScannerDisque) {
        btnScannerDisque.addEventListener('click', function () {
          if (VueFichiers.supporteAccesDossierNatif()) {
            VueFichiers.lancerScanHandle('DISQUE', btnScannerDisque);
          } else {
            VueFichiers.ouvrirSelecteurAndroid('DISQUE');
          }
        });
      }

      const btnSecoursDisque = document.getElementById('btn-secours-disque');
      const inputSecoursDisque = document.getElementById('input-secours-disque');
      if (btnSecoursDisque && inputSecoursDisque) {
        btnSecoursDisque.addEventListener('click', function () {
          if (!VueFichiers.supporteAccesDossierNatif()) {
            VueFichiers.ouvrirSelecteurAndroid('DISQUE');
            return;
          }
          inputSecoursDisque.value = '';
          inputSecoursDisque.click();
        });
        inputSecoursDisque.addEventListener('change', function () {
          if (inputSecoursDisque.files && inputSecoursDisque.files.length > 0) {
            VueFichiers.lancerScanListeFichiers('DISQUE', inputSecoursDisque.files, btnSecoursDisque);
          }
        });
      }

      // Boutons Dossier Téléphone
      const btnConnecterTel = document.getElementById('btn-connecter-tel');
      if (btnConnecterTel) {
        btnConnecterTel.addEventListener('click', function () {
          if (VueFichiers.supporteAccesDossierNatif()) {
            VueFichiers.connecterDossierTelephone(btnConnecterTel);
          } else {
            VueFichiers.ouvrirSelecteurAndroid('TELEPHONE');
          }
        });
      }

      const btnScannerTel = document.getElementById('btn-scanner-tel');
      if (btnScannerTel) {
        btnScannerTel.addEventListener('click', function () {
          if (VueFichiers.supporteAccesDossierNatif()) {
            VueFichiers.lancerScanHandle('TELEPHONE', btnScannerTel);
          } else {
            VueFichiers.ouvrirSelecteurAndroid('TELEPHONE');
          }
        });
      }

      const btnSecoursTel = document.getElementById('btn-secours-tel');
      const inputSecoursTel = document.getElementById('input-secours-tel');
      if (btnSecoursTel && inputSecoursTel) {
        btnSecoursTel.addEventListener('click', function () {
          if (!VueFichiers.supporteAccesDossierNatif()) {
            VueFichiers.ouvrirSelecteurAndroid('TELEPHONE');
            return;
          }
          inputSecoursTel.value = '';
          inputSecoursTel.click();
        });
        inputSecoursTel.addEventListener('change', function () {
          if (inputSecoursTel.files && inputSecoursTel.files.length > 0) {
            VueFichiers.lancerScanListeFichiers('TELEPHONE', inputSecoursTel.files, btnSecoursTel);
          }
        });
      }

      VueFichiers.mettreAJourAffichageDossiers();
    },

    /**
     * Ouvre directement le sélecteur de fichiers natif Android (sélection multiple)
     */
    ouvrirSelecteurAndroid: function (source) {
      if (VueFichiers.operationEnCours) {
        App.notifier('Un scan est déjà en cours, patiente quelques secondes.', 'alerte');
        return;
      }

      if (source === 'DISQUE' && VueFichiers.inputAndroidDisque) {
        App.notifier('Ouvre ton dossier USB, appui long sur une vidéo puis « Tout sélectionner ».', 'info', 4500);
        VueFichiers.inputAndroidDisque.value = '';
        VueFichiers.inputAndroidDisque.click();
      } else if (source === 'TELEPHONE' && VueFichiers.inputAndroidTel) {
        App.notifier('Ouvre Movies/Videotheque, appui long sur une vidéo puis « Tout sélectionner ».', 'info', 4500);
        VueFichiers.inputAndroidTel.value = '';
        VueFichiers.inputAndroidTel.click();
      }
    },

    /**
     * Vérifie si un nom de fichier correspond à une vidéo valide (ignore les fichiers cachés)
     */
    estFichierVideo: function (nomFichier) {
      const nom = String(nomFichier || '').trim();
      if (!nom || nom.charAt(0) === '.') {
        return false;
      }
      const nomMinuscule = nom.toLowerCase();
      for (let i = 0; i < EXTENSIONS_VIDEO.length; i++) {
        if (nomMinuscule.endsWith(EXTENSIONS_VIDEO[i])) {
          return true;
        }
      }
      return false;
    },

    /**
     * Nettoie le nom d'un fichier pour créer un titre de K7 lisible
     */
    nettoyerTitre: function (nomFichier) {
      return String(nomFichier || '')
        .replace(/\.[a-zA-Z0-9]{2,4}$/, '')
        .replace(/[._]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
    },

    /**
     * Désactive le formatage lisible des tailles de fichiers dans l'interface
     */
    formaterTaille: function () {
      return '';
    },

    /**
     * Formate un timestamp de fichier en date française jj/mm/aaaa
     */
    formaterDateFichier: function (timestampMs) {
      if (!timestampMs) return '';
      const d = new Date(timestampMs);
      if (isNaN(d.getTime())) return '';
      return d.toLocaleDateString('fr-FR');
    },

    /**
     * Affiche ou met à jour l'encart de progression (scan ou copie USB)
     */
    afficherProgression: function (visible, titre, pourcentage, detail) {
      const bloc = document.getElementById('bloc-progression-transfert');
      const elTitre = document.getElementById('titre-progression');
      const barre = document.getElementById('barre-progression');
      const elDetail = document.getElementById('detail-progression');

      if (!bloc) return;
      if (!visible) {
        bloc.classList.add('masque');
        return;
      }

      bloc.classList.remove('masque');
      if (elTitre && titre !== undefined) elTitre.textContent = titre;
      if (barre && pourcentage !== undefined) {
        const pct = Math.max(0, Math.min(100, Math.round(pourcentage)));
        barre.style.width = pct + '%';
      }
      if (elDetail && detail !== undefined) elDetail.textContent = detail;
    },

    /**
     * Met à jour les compteurs de fichiers Disque / Téléphone et les encarts LCD
     */
    mettreAJourAffichageDossiers: function () {
      // 1. Calcul en direct du nombre de fichiers Disque et Téléphone
      const catalogue = (window.App && App.etat && App.etat.catalogue) || [];
      let totalFichiersDisque = 0;
      let totalFichiersTel = 0;

      for (let i = 0; i < catalogue.length; i++) {
        const v = catalogue[i];
        if (v.surDisque) totalFichiersDisque++;
        if (v.surTelephone) totalFichiersTel++;
      }

      const elNbDisque = document.getElementById('nb-fichiers-disque');
      if (elNbDisque) {
        elNbDisque.textContent = String(totalFichiersDisque);
      }

      const elNbTel = document.getElementById('nb-fichiers-tel');
      if (elNbTel) {
        elNbTel.textContent = String(totalFichiersTel);
      }

      // 2. Mise à jour des encarts d'état LCD
      const modeNatif = VueFichiers.supporteAccesDossierNatif();

      const blocDisque = document.getElementById('etat-dossier-disque');
      if (blocDisque) {
        let statutDisque;
        if (!modeNatif) {
          statutDisque = 'Mode Android prêt (choisis la catégorie ci-dessous puis clique Scanner)';
        } else if (App.etat.dossierDisqueHandle) {
          statutDisque = 'Connecté (« ' + App.echapperHtml(App.etat.dossierDisqueHandle.name) + ' »)';
        } else {
          statutDisque = 'Non sélectionné dans cette session';
        }
        const dernierDisque = App.echapperHtml(App.etat.config.Dernier_Scan_Disque || 'Aucun');
        blocDisque.innerHTML =
          'Statut : <strong>' + statutDisque + '</strong><br />' +
          'Dernier scan : <span id="date-scan-disque">' + dernierDisque + '</span>';
      }

      const blocTel = document.getElementById('etat-dossier-tel');
      if (blocTel) {
        let statutTel;
        if (!modeNatif) {
          statutTel = 'Mode Android prêt (clique Scanner pour sélectionner tes vidéos)';
        } else if (App.etat.dossierTelHandle) {
          statutTel = 'Connecté (« ' + App.echapperHtml(App.etat.dossierTelHandle.name) + ' »)';
        } else {
          statutTel = 'Non connecté dans cette session';
        }
        const dernierTel = App.echapperHtml(App.etat.config.Dernier_Scan_Telephone || 'Aucun');
        blocTel.innerHTML =
          'Statut : <strong>' + statutTel + '</strong><br />' +
          'Dernier scan : <span id="date-scan-tel">' + dernierTel + '</span>';
      }
    },

    /**
     * Ouvre le sélecteur de dossier natif (PC) pour le disque dur USB
     */
    connecterDossierDisque: async function (bouton) {
      if (!VueFichiers.supporteAccesDossierNatif()) {
        VueFichiers.ouvrirSelecteurAndroid('DISQUE');
        return false;
      }

      App.definirChargementBouton(bouton, true, 'Ouverture…');
      try {
        const handle = await window.showDirectoryPicker({
          id: 'vhs90_disque_usb',
          mode: 'read'
        });
        App.etat.dossierDisqueHandle = handle;
        VueFichiers.mettreAJourAffichageDossiers();
        App.notifier('Dossier USB « ' + handle.name + ' » sélectionné !', 'succes');
        return true;
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          App.notifier('Impossible d’ouvrir ce dossier USB : ' + err.message, 'erreur');
        }
        return false;
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Ouvre le sélecteur de dossier natif (PC) pour le téléphone
     */
    connecterDossierTelephone: async function (bouton) {
      if (!VueFichiers.supporteAccesDossierNatif()) {
        VueFichiers.ouvrirSelecteurAndroid('TELEPHONE');
        return false;
      }

      App.definirChargementBouton(bouton, true, 'Ouverture…');
      try {
        const handle = await window.showDirectoryPicker({
          id: 'vhs90_telephone_videos',
          mode: 'readwrite'
        });
        App.etat.dossierTelHandle = handle;
        VueFichiers.mettreAJourAffichageDossiers();
        App.notifier('Dossier Téléphone « ' + handle.name + ' » prêt !', 'succes');
        return true;
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          App.notifier('Accès refusé à ce dossier : ' + err.message, 'erreur', 6000);
        }
        return false;
      } finally {
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Détermine la catégorie et le sous-dossier d'une vidéo selon le mode choisi
     */
    deduireClassement: function (source, segmentsChemin) {
      const dossiersParents = segmentsChemin.slice(0, -1);

      if (source === 'TELEPHONE') {
        if (dossiersParents.length >= 1) {
          return {
            categorie: dossiersParents[0],
            sousDossier: dossiersParents.slice(1).join(' / ')
          };
        }
        return {
          categorie: '',
          sousDossier: ''
        };
      }

      // Source DISQUE
      const selectMode = document.getElementById('mode-scan-disque');
      const mode = selectMode ? selectMode.value : 'RACINE';

      if (mode === 'RACINE') {
        if (dossiersParents.length >= 1) {
          return {
            categorie: dossiersParents[0],
            sousDossier: dossiersParents.slice(1).join(' / '),
            categorieFiltreSync: ''
          };
        }
        return {
          categorie: 'Films',
          sousDossier: '',
          categorieFiltreSync: ''
        };
      }

      let catChoisie = mode;
      if (mode === 'AUTRE') {
        const champPerso = document.getElementById('champ-categorie-perso');
        catChoisie = (champPerso && champPerso.value.trim()) || 'Collection 90s';
      }

      return {
        categorie: catChoisie,
        sousDossier: dossiersParents.join(' / '),
        categorieFiltreSync: catChoisie
      };
    },

    /**
     * Parcourt récursivement un dossier natif (PC) pour lister les vidéos
     */
    parcourirDossierRecursif: async function (dirHandle, segmentsParents, source, accumulateur) {
      for await (const entree of dirHandle.values()) {
        if (!entree || !entree.name || entree.name.charAt(0) === '.') {
          continue;
        }

        const nouveauxSegments = segmentsParents.concat([entree.name]);

        if (entree.kind === 'directory') {
          await VueFichiers.parcourirDossierRecursif(entree, nouveauxSegments, source, accumulateur);
        } else if (entree.kind === 'file' && VueFichiers.estFichierVideo(entree.name)) {
          const fichier = await entree.getFile();
          const classement = VueFichiers.deduireClassement(source, nouveauxSegments);

          accumulateur.push({
            nomFichier: fichier.name,
            titreAffiche: VueFichiers.nettoyerTitre(fichier.name),
            categorie: classement.categorie,
            sousDossier: classement.sousDossier,
            cheminRelatif: nouveauxSegments.join('/'),
            tailleOctets: fichier.size,
            tailleLisible: '',
            dateFichier: VueFichiers.formaterDateFichier(fichier.lastModified)
          });

          if (accumulateur.length % 15 === 0) {
            VueFichiers.afficherProgression(
              true,
              'Analyse des dossiers en cours…',
              45,
              accumulateur.length + ' vidéos détectées jusqu’ici…'
            );
          }
        }
      }
    },

    /**
     * Lance un scan complet depuis le dossier natif connecté (PC)
     */
    lancerScanHandle: async function (source, bouton) {
      if (VueFichiers.operationEnCours) {
        App.notifier('Une opération est déjà en cours, patiente quelques secondes.', 'alerte');
        return;
      }

      if (source === 'DISQUE' && !App.etat.dossierDisqueHandle) {
        const ok = await VueFichiers.connecterDossierDisque(bouton);
        if (!ok) return;
      }
      if (source === 'TELEPHONE' && !App.etat.dossierTelHandle) {
        const ok = await VueFichiers.connecterDossierTelephone(bouton);
        if (!ok) return;
      }

      const handleCible = source === 'DISQUE'
        ? App.etat.dossierDisqueHandle
        : App.etat.dossierTelHandle;

      if (!handleCible) return;

      VueFichiers.operationEnCours = true;
      App.definirChargementBouton(bouton, true, 'Scan en cours…');
      VueFichiers.afficherProgression(true, 'Lecture des K7 sur le support…', 15, 'Ouverture du dossier…');

      try {
        const fichiersTrouves = [];
        await VueFichiers.parcourirDossierRecursif(handleCible, [], source, fichiersTrouves);
        await VueFichiers.envoyerResultatsScan(source, fichiersTrouves);
      } catch (err) {
        App.notifier('Erreur pendant le scan : ' + err.message, 'erreur');
      } finally {
        VueFichiers.operationEnCours = false;
        VueFichiers.afficherProgression(false);
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Traite les fichiers choisis via le sélecteur Android (Chrome / Hermit) ou le mode secours
     */
    lancerScanListeFichiers: async function (source, fileList, bouton) {
      if (VueFichiers.operationEnCours) return;

      VueFichiers.operationEnCours = true;
      App.definirChargementBouton(bouton, true, 'Lecture…');
      VueFichiers.afficherProgression(true, 'Analyse des vidéos sélectionnées…', 30, 'Filtrage des fichiers…');

      try {
        const fichiersTrouves = [];

        for (let i = 0; i < fileList.length; i++) {
          const f = fileList[i];
          if (!VueFichiers.estFichierVideo(f.name)) {
            continue;
          }

          const cheminBrut = String(f.webkitRelativePath || f.name);
          const morceaux = cheminBrut.split('/').filter(Boolean);
          const segmentsRelatifs = morceaux.length > 1 ? morceaux.slice(1) : morceaux;
          const classement = VueFichiers.deduireClassement(source, segmentsRelatifs);

          fichiersTrouves.push({
            nomFichier: f.name,
            titreAffiche: VueFichiers.nettoyerTitre(f.name),
            categorie: classement.categorie,
            sousDossier: classement.sousDossier,
            cheminRelatif: segmentsRelatifs.join('/'),
            tailleOctets: f.size,
            tailleLisible: '',
            dateFichier: VueFichiers.formaterDateFichier(f.lastModified)
          });
        }

        await VueFichiers.envoyerResultatsScan(source, fichiersTrouves);
      } catch (err) {
        App.notifier('Erreur lors du scan : ' + err.message, 'erreur');
      } finally {
        VueFichiers.operationEnCours = false;
        VueFichiers.afficherProgression(false);
        App.definirChargementBouton(bouton, false);
      }
    },

    /**
     * Transmet la liste des métadonnées scannées au Google Sheets
     */
    envoyerResultatsScan: async function (source, fichiersTrouves) {
      const checkSyncId = source === 'DISQUE' ? 'check-sync-disque' : 'check-sync-tel';
      const elSync = document.getElementById(checkSyncId);
      const synchroniserAbsents = Boolean(elSync && elSync.checked);

      if (fichiersTrouves.length === 0 && !synchroniserAbsents) {
        App.notifier('Aucune vidéo reconnue (.mp4, .mkv, .avi…) dans ta sélection.', 'alerte');
        return;
      }

      if (fichiersTrouves.length === 0 && synchroniserAbsents) {
        const confirmerVide = await App.demanderConfirmation({
          titre: 'AUCUNE VIDÉO SÉLECTIONNÉE',
          texte:
            'Aucune vidéo n’a été trouvée. Veux-tu vraiment retirer les badges « ' +
            (source === 'DISQUE' ? 'Sur le disque' : 'Sur le téléphone') + ' » correspondants ?',
          libelleConfirmer: 'Oui, synchroniser',
          classeBouton: 'btn-primaire'
        });
        if (!confirmerVide) return;
      }

      let categorieCible = '';
      if (source === 'DISQUE') {
        const infoMode = VueFichiers.deduireClassement('DISQUE', ['exemple.mp4']);
        categorieCible = infoMode.categorieFiltreSync || '';
      }

      VueFichiers.afficherProgression(
        true,
        'Sauvegarde dans Google Sheets…',
        80,
        'Envoi de ' + fichiersTrouves.length + ' fiche(s) vidéo…'
      );

      const reponse = await App.appelerApi('SCANNER_LOT', {
        source: source,
        fichiers: fichiersTrouves,
        synchroniserAbsents: synchroniserAbsents,
        categorieCible: categorieCible
      });

      VueFichiers.afficherProgression(true, 'Terminé !', 100, reponse.message || 'Catalogue mis à jour.');
      App.notifier(reponse.message || 'Scan enregistré avec succès !', 'succes');
    },

    /**
     * Retrouve un FileHandle précis dans un dossier natif (PC)
     */
    trouverFichierDansHandle: async function (racineHandle, cheminRelatif, nomFichierCible, tailleAttendue) {
      if (cheminRelatif) {
        try {
          const segments = String(cheminRelatif).split('/').filter(Boolean);
          let dossierCourant = racineHandle;
          for (let i = 0; i < segments.length - 1; i++) {
            dossierCourant = await dossierCourant.getDirectoryHandle(segments[i], { create: false });
          }
          const nomFinal = segments[segments.length - 1];
          const fileHandle = await dossierCourant.getFileHandle(nomFinal, { create: false });
          return { dossierParent: dossierCourant, fileHandle: fileHandle, nomExact: nomFinal };
        } catch (e) {
          // Repli récursif ci-dessous
        }
      }

      async function chercherRecursif(dirHandle) {
        for await (const entree of dirHandle.values()) {
          if (!entree || !entree.name || entree.name.charAt(0) === '.') continue;

          if (entree.kind === 'file' && entree.name.toLowerCase() === String(nomFichierCible).toLowerCase()) {
            if (tailleAttendue > 0) {
              const f = await entree.getFile();
              if (f.size === tailleAttendue) {
                return { dossierParent: dirHandle, fileHandle: entree, nomExact: entree.name };
              }
            } else {
              return { dossierParent: dirHandle, fileHandle: entree, nomExact: entree.name };
            }
          } else if (entree.kind === 'directory') {
            const trouveSousDossier = await chercherRecursif(entree);
            if (trouveSousDossier) return trouveSousDossier;
          }
        }
        return null;
      }

      return await chercherRecursif(racineHandle);
    },

    nettoyerNomDossier: function (nom) {
      return String(nom || 'Videos')
        .replace(/[<>:"/\\|?*]+/g, '-')
        .trim() || 'Videos';
    },

    /**
     * Copie un fichier vidéo du Disque USB vers le Téléphone (direct sur PC, assisté sur Android)
     */
    copierVersTelephone: async function (idVideo, boutonDeclencheur) {
      if (VueFichiers.operationEnCours) {
        App.notifier('Un transfert ou un scan est déjà en cours.', 'alerte');
        return;
      }

      const video = window.VueCatalogue && VueCatalogue.trouverVideoParId(idVideo);
      if (!video) {
        App.notifier('Vidéo introuvable dans le catalogue.', 'erreur');
        return;
      }

      // Mode assisté Android (Chrome / Hermit bloque l'écriture directe sur la mémoire interne)
      if (!VueFichiers.supporteAccesDossierNatif()) {
        if (window.VueCatalogue && typeof VueCatalogue.copierDansPressePapiers === 'function') {
          await VueCatalogue.copierDansPressePapiers(video.nomFichier);
        }

        const dossierTel = App.etat.config.Chemin_Base_Telephone || '/storage/emulated/0/Movies/Videotheque';
        const valide = await App.demanderConfirmation({
          titre: 'COPIER SUR TON HONOR 200',
          texte:
            'Android empêche les pages web d’écrire directement un film sur le téléphone. ' +
            'Le nom du fichier (« ' + video.nomFichier + ' ») vient d’être copié. ' +
            'Copie-le depuis ton disque USB vers « ' + dossierTel + ' » avec l’appli Fichiers du téléphone, puis clique ci-dessous pour activer le badge Téléphone.',
          libelleConfirmer: 'C’est copié ! Activer le badge',
          classeBouton: 'btn-cyan'
        });

        if (!valide) return;

        App.definirChargementBouton(boutonDeclencheur, true, 'MAJ…');
        try {
          await App.appelerApi('MAJ_PRESENCE_TEL', {
            idVideo: video.idVideo,
            cleFichier: video.cleFichier,
            surTelephone: true,
            cheminRelatifTel: video.nomFichier
          });
          App.notifier('Badge mis à jour : disponible sur ton Honor 200 !', 'succes');
        } catch (err) {
          App.notifier('Erreur lors de la mise à jour : ' + err.message, 'erreur');
        } finally {
          App.definirChargementBouton(boutonDeclencheur, false);
        }
        return;
      }

      // Mode natif direct (PC / navigateurs compatibles showDirectoryPicker)
      if (!App.etat.dossierDisqueHandle || !App.etat.dossierTelHandle) {
        const pret = await App.demanderConfirmation({
          titre: 'PRÉPARATION DU TRANSFERT USB -> TEL',
          texte:
            'Pour copier « ' + (video.titreAffiche || video.nomFichier) + ' », ' +
            'sélectionne le dossier du disque USB et le dossier vidéo de destination.',
          libelleConfirmer: 'Choisir les dossiers',
          classeBouton: 'btn-primaire'
        });
        if (!pret) return;

        if (!App.etat.dossierDisqueHandle) {
          const okDisque = await VueFichiers.connecterDossierDisque(null);
          if (!okDisque) return;
        }
        if (!App.etat.dossierTelHandle) {
          const okTel = await VueFichiers.connecterDossierTelephone(null);
          if (!okTel) return;
        }
      }

      VueFichiers.operationEnCours = true;
      App.definirChargementBouton(boutonDeclencheur, true, 'Copie…');
      if (typeof App.activerOngletOption === 'function') {
        App.activerOngletOption('maj');
      }
      App.naviguerVers('fichiers');
      VueFichiers.afficherProgression(
        true,
        'Copie en cours : ' + (video.titreAffiche || video.nomFichier),
        2,
        'Recherche du fichier sur le disque USB…'
      );

      let fluxEcriture = null;

      try {
        const cibleSource = await VueFichiers.trouverFichierDansHandle(
          App.etat.dossierDisqueHandle,
          video.cheminRelatifDisque,
          video.nomFichier,
          Number(video.tailleOctets) || 0
        );

        if (!cibleSource || !cibleSource.fileHandle) {
          throw new Error('Fichier introuvable dans le dossier USB sélectionné.');
        }

        const fichierSource = await cibleSource.fileHandle.getFile();
        const tailleTotale = fichierSource.size || 1;

        let dossierDestination = App.etat.dossierTelHandle;
        let cheminRelatifTelFinal = fichierSource.name;

        if (video.categorie) {
          const sousDossierTel = VueFichiers.nettoyerNomDossier(video.categorie);
          dossierDestination = await App.etat.dossierTelHandle.getDirectoryHandle(sousDossierTel, { create: true });
          cheminRelatifTelFinal = sousDossierTel + '/' + fichierSource.name;
        }

        const fichierDestHandle = await dossierDestination.getFileHandle(fichierSource.name, { create: true });
        fluxEcriture = await fichierDestHandle.createWritable();
        const lecteurFlux = fichierSource.stream().getReader();

        let octetsCopies = 0;
        let dernierRafraichissement = 0;

        while (true) {
          const morceau = await lecteurFlux.read();
          if (morceau.done) break;

          await fluxEcriture.write(morceau.value);
          octetsCopies += morceau.value.byteLength;

          const maintenant = Date.now();
          if (maintenant - dernierRafraichissement > 200) {
            const pct = Math.min(99, Math.round((octetsCopies / tailleTotale) * 100));
            VueFichiers.afficherProgression(
              true,
              'Copie en cours (' + pct + ' %) — ' + (video.titreAffiche || video.nomFichier),
              pct,
              'Avancement du transfert : ' + pct + ' %'
            );
            dernierRafraichissement = maintenant;
          }
        }

        await fluxEcriture.close();
        fluxEcriture = null;

        VueFichiers.afficherProgression(true, 'Finalisation…', 100, 'Mise à jour dans Google Sheets…');
        await App.appelerApi('MAJ_PRESENCE_TEL', {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          surTelephone: true,
          cheminRelatifTel: cheminRelatifTelFinal
        });

        App.notifier('« ' + (video.titreAffiche || video.nomFichier) + ' » est maintenant disponible !', 'succes');
      } catch (err) {
        if (fluxEcriture) {
          try {
            await fluxEcriture.abort();
          } catch (eAbort) {
            // Nettoyage silencieux
          }
        }
        App.notifier('Échec de la copie : ' + err.message, 'erreur', 6000);
      } finally {
        VueFichiers.operationEnCours = false;
        VueFichiers.afficherProgression(false);
        App.definirChargementBouton(boutonDeclencheur, false);
      }
    },

    /**
     * Supprime la copie sur le téléphone (direct sur PC, assisté sur Android) et met à jour le badge
     */
    supprimerDuTelephone: async function (idVideo, boutonDeclencheur) {
      if (VueFichiers.operationEnCours) {
        App.notifier('Une opération est déjà en cours.', 'alerte');
        return;
      }

      const video = window.VueCatalogue && VueCatalogue.trouverVideoParId(idVideo);
      if (!video) {
        App.notifier('Vidéo introuvable dans le catalogue.', 'erreur');
        return;
      }

      // Mode assisté Android
      if (!VueFichiers.supporteAccesDossierNatif()) {
        if (window.VueCatalogue && typeof VueCatalogue.copierDansPressePapiers === 'function') {
          await VueCatalogue.copierDansPressePapiers(video.nomFichier);
        }

        const dossierTel = App.etat.config.Chemin_Base_Telephone || '/storage/emulated/0/Movies/Videotheque';
        const alerteDisque = video.surDisque
          ? 'Ta fiche restera dans le catalogue en « Disque dur uniquement ».'
          : 'ATTENTION : cette vidéo n’est PAS enregistrée sur ton disque dur !';

        const valide = await App.demanderConfirmation({
          titre: 'RETIRER DU HONOR 200',
          texte:
            'Android bloque la suppression directe depuis une page web. ' +
            'Supprime « ' + video.nomFichier + ' » (nom copié) dans « ' + dossierTel + ' » via l’appli Fichiers, puis confirme ici. ' +
            alerteDisque,
          libelleConfirmer: 'C’est supprimé ! Retirer le badge',
          classeBouton: 'btn-danger'
        });

        if (!valide) return;

        App.definirChargementBouton(boutonDeclencheur, true, 'MAJ…');
        try {
          await App.appelerApi('MAJ_PRESENCE_TEL', {
            idVideo: video.idVideo,
            cleFichier: video.cleFichier,
            surTelephone: false,
            cheminRelatifTel: ''
          });
          App.notifier('Badge retiré du téléphone !', 'succes');
        } catch (err) {
          App.notifier('Erreur lors de la mise à jour : ' + err.message, 'erreur');
        } finally {
          App.definirChargementBouton(boutonDeclencheur, false);
        }
        return;
      }

      // Mode natif direct (PC)
      const avertissementSecurite = video.surDisque
        ? 'Seule la copie locale sera supprimée. Ta fiche restera visible avec le badge « Disque dur uniquement ».'
        : 'ATTENTION : cette vidéo n’est PAS marquée comme présente sur ton disque dur externe !';

      const confirmer = await App.demanderConfirmation({
        titre: 'RETIRER DU TÉLÉPHONE',
        texte: 'Supprimer « ' + (video.titreAffiche || video.nomFichier) + ' » ? ' + avertissementSecurite,
        libelleConfirmer: 'Supprimer du téléphone',
        classeBouton: 'btn-danger'
      });

      if (!confirmer) return;

      if (!App.etat.dossierTelHandle) {
        const okTel = await VueFichiers.connecterDossierTelephone(null);
        if (!okTel) return;
      }

      VueFichiers.operationEnCours = true;
      App.definirChargementBouton(boutonDeclencheur, true, 'Suppression…');

      try {
        const cibleTel = await VueFichiers.trouverFichierDansHandle(
          App.etat.dossierTelHandle,
          video.cheminRelatifTel,
          video.nomFichier,
          0
        );

        if (!cibleTel || !cibleTel.dossierParent) {
          const forcerMaj = await App.demanderConfirmation({
            titre: 'FICHIER DÉJÀ ABSENT',
            texte: 'Le fichier n’a pas été trouvé dans ce dossier. Veux-tu quand même retirer son badge Téléphone ?',
            libelleConfirmer: 'Retirer le badge',
            classeBouton: 'btn-primaire'
          });
          if (!forcerMaj) return;
        } else {
          await cibleTel.dossierParent.removeEntry(cibleTel.nomExact);
        }

        await App.appelerApi('MAJ_PRESENCE_TEL', {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          surTelephone: false,
          cheminRelatifTel: ''
        });

        App.notifier('Vidéo supprimée et badge mis à jour !', 'succes');
      } catch (err) {
        App.notifier('Impossible de supprimer ce fichier : ' + err.message, 'erreur', 6000);
      } finally {
        VueFichiers.operationEnCours = false;
        VueFichiers.afficherProgression(false);
        App.definirChargementBouton(boutonDeclencheur, false);
      }
    }
  };

  window.VueFichiers = VueFichiers;
})();
