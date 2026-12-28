/**
 * MODULE VUE FICHIERS : SCAN MANUEL, COPIE USB -> TÉLÉPHONE & SUPPRESSION LOCALE
 */
(function () {
  const EXTENSIONS_VIDEO = [
    '.mp4', '.mkv', '.avi', '.mov', '.wmv', '.flv',
    '.webm', '.m4v', '.mpg', '.mpeg', '.ts', '.3gp', '.vob', '.divx'
  ];

  const VueFichiers = {
    operationEnCours: false,

    /**
     * Branche tous les boutons de l'onglet Scan & USB
     */
    initialiser: function () {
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
          VueFichiers.connecterDossierDisque(btnConnecterDisque);
        });
      }

      const btnScannerDisque = document.getElementById('btn-scanner-disque');
      if (btnScannerDisque) {
        btnScannerDisque.addEventListener('click', function () {
          VueFichiers.lancerScanHandle('DISQUE', btnScannerDisque);
        });
      }

      const btnSecoursDisque = document.getElementById('btn-secours-disque');
      const inputSecoursDisque = document.getElementById('input-secours-disque');
      if (btnSecoursDisque && inputSecoursDisque) {
        btnSecoursDisque.addEventListener('click', function () {
          inputSecoursDisque.value = '';
          inputSecoursDisque.click();
        });
        inputSecoursDisque.addEventListener('change', function () {
          if (inputSecoursDisque.files && inputSecoursDisque.files.length > 0) {
            VueFichiers.lancerScanSecours('DISQUE', inputSecoursDisque.files, btnSecoursDisque);
          }
        });
      }

      // Boutons Dossier Téléphone
      const btnConnecterTel = document.getElementById('btn-connecter-tel');
      if (btnConnecterTel) {
        btnConnecterTel.addEventListener('click', function () {
          VueFichiers.connecterDossierTelephone(btnConnecterTel);
        });
      }

      const btnScannerTel = document.getElementById('btn-scanner-tel');
      if (btnScannerTel) {
        btnScannerTel.addEventListener('click', function () {
          VueFichiers.lancerScanHandle('TELEPHONE', btnScannerTel);
        });
      }

      const btnSecoursTel = document.getElementById('btn-secours-tel');
      const inputSecoursTel = document.getElementById('input-secours-tel');
      if (btnSecoursTel && inputSecoursTel) {
        btnSecoursTel.addEventListener('click', function () {
          inputSecoursTel.value = '';
          inputSecoursTel.click();
        });
        inputSecoursTel.addEventListener('change', function () {
          if (inputSecoursTel.files && inputSecoursTel.files.length > 0) {
            VueFichiers.lancerScanSecours('TELEPHONE', inputSecoursTel.files, btnSecoursTel);
          }
        });
      }

      VueFichiers.mettreAJourAffichageDossiers();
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
     * Formate une taille en octets en Mo ou Go
     */
    formaterTaille: function (octets) {
      const val = Number(octets) || 0;
      if (val <= 0) return '0 Mo';
      const unGo = 1024 * 1024 * 1024;
      const unMo = 1024 * 1024;
      if (val >= unGo) {
        return (val / unGo).toFixed(2).replace('.', ',') + ' Go';
      }
      return Math.max(1, Math.round(val / unMo)) + ' Mo';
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
     * Met à jour les encarts d'état des dossiers Disque et Téléphone
     */
    mettreAJourAffichageDossiers: function () {
      const blocDisque = document.getElementById('etat-dossier-disque');
      if (blocDisque) {
        const nomDisque = App.etat.dossierDisqueHandle
          ? 'Connecté (« ' + App.echapperHtml(App.etat.dossierDisqueHandle.name) + ' »)'
          : 'Non sélectionné dans cette session';
        const dernierDisque = App.echapperHtml(App.etat.config.Dernier_Scan_Disque || 'Aucun');
        blocDisque.innerHTML =
          'Statut session : <strong>' + nomDisque + '</strong><br />' +
          'Dernier scan : <span id="date-scan-disque">' + dernierDisque + '</span>';
      }

      const blocTel = document.getElementById('etat-dossier-tel');
      if (blocTel) {
        const nomTel = App.etat.dossierTelHandle
          ? 'Connecté (« ' + App.echapperHtml(App.etat.dossierTelHandle.name) + ' »)'
          : 'Non connecté dans cette session';
        const dernierTel = App.echapperHtml(App.etat.config.Dernier_Scan_Telephone || 'Aucun');
        blocTel.innerHTML =
          'Statut session : <strong>' + nomTel + '</strong><br />' +
          'Dernier scan : <span id="date-scan-tel">' + dernierTel + '</span>';
      }
    },

    /**
     * Ouvre le sélecteur de dossier Android/Chrome pour le disque dur USB (lecture)
     */
    connecterDossierDisque: async function (bouton) {
      if (typeof window.showDirectoryPicker !== 'function') {
        App.notifier(
          'Ton navigateur ne prend pas en charge l’accès direct aux dossiers : utilise Chrome à jour ou le bouton « Mode scan alternatif ».',
          'alerte',
          6000
        );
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
     * Ouvre le sélecteur de dossier pour le téléphone avec permission lecture + écriture
     */
    connecterDossierTelephone: async function (bouton) {
      if (typeof window.showDirectoryPicker !== 'function') {
        App.notifier(
          'Ouvre l’application dans Chrome sur ton Honor 200 pour autoriser la gestion directe du dossier Téléphone.',
          'alerte',
          6000
        );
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
        App.notifier('Dossier Téléphone « ' + handle.name + ' » prêt (lecture, copie et suppression) !', 'succes');
        return true;
      } catch (err) {
        if (err && err.name !== 'AbortError') {
          App.notifier(
            'Accès refusé à ce dossier. Choisis un sous-dossier dédié (ex : Movies/Videotheque) plutôt que la racine d’Android.',
            'erreur',
            6000
          );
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
      // segmentsChemin contient [dossier1, dossier2, ..., nomFichier]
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
     * Parcourt récursivement un dossier sélectionné pour lister les vidéos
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
            tailleLisible: VueFichiers.formaterTaille(fichier.size),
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
     * Lance un scan manuel complet depuis le dossier connecté (Disque ou Téléphone)
     */
    lancerScanHandle: async function (source, bouton) {
      if (VueFichiers.operationEnCours) {
        App.notifier('Une opération est déjà en cours, patiente quelques secondes.', 'alerte');
        return;
      }

      // Si le dossier n'est pas encore sélectionné dans cette session, on ouvre le sélecteur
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
     * Mode de scan alternatif (via input webkitdirectory) si un support USB n'apparaît pas dans le sélecteur principal
     */
    lancerScanSecours: async function (source, fileList, bouton) {
      if (VueFichiers.operationEnCours) return;

      VueFichiers.operationEnCours = true;
      App.definirChargementBouton(bouton, true, 'Lecture…');
      VueFichiers.afficherProgression(true, 'Analyse des fichiers sélectionnés…', 30, 'Filtrage des vidéos…');

      try {
        const fichiersTrouves = [];

        for (let i = 0; i < fileList.length; i++) {
          const f = fileList[i];
          if (!VueFichiers.estFichierVideo(f.name)) {
            continue;
          }

          const cheminBrut = String(f.webkitRelativePath || f.name);
          const morceaux = cheminBrut.split('/').filter(Boolean);
          // Le premier segment de webkitRelativePath est le dossier choisi lui-même : on le retire
          const segmentsRelatifs = morceaux.length > 1 ? morceaux.slice(1) : morceaux;
          const classement = VueFichiers.deduireClassement(source, segmentsRelatifs);

          fichiersTrouves.push({
            nomFichier: f.name,
            titreAffiche: VueFichiers.nettoyerTitre(f.name),
            categorie: classement.categorie,
            sousDossier: classement.sousDossier,
            cheminRelatif: segmentsRelatifs.join('/'),
            tailleOctets: f.size,
            tailleLisible: VueFichiers.formaterTaille(f.size),
            dateFichier: VueFichiers.formaterDateFichier(f.lastModified)
          });
        }

        await VueFichiers.envoyerResultatsScan(source, fichiersTrouves);
      } catch (err) {
        App.notifier('Erreur lors du scan alternatif : ' + err.message, 'erreur');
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
        App.notifier('Aucune vidéo reconnue (.mp4, .mkv, .avi…) dans ce dossier.', 'alerte');
        return;
      }

      if (fichiersTrouves.length === 0 && synchroniserAbsents) {
        const confirmerVide = await App.demanderConfirmation({
          titre: 'DOSSIER VIDE DÉTECTÉ',
          texte:
            'Aucune vidéo n’a été trouvée dans ce dossier. Veux-tu vraiment retirer les badges « ' +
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
     * Retrouve un FileHandle précis dans un dossier connecté (par chemin relatif, puis par nom + taille en secours)
     */
    trouverFichierDansHandle: async function (racineHandle, cheminRelatif, nomFichierCible, tailleAttendue) {
      // 1. Recherche directe via le chemin relatif enregistré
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
          // Si le dossier choisi par l'utilisateur est un sous-dossier différent de celui du scan, on passe à la recherche récursive
        }
      }

      // 2. Recherche récursive de secours par nom exact (et taille si fournie)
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

    /**
     * Nettoie un nom de sous-dossier pour éviter les caractères refusés par Android
     */
    nettoyerNomDossier: function (nom) {
      return String(nom || 'Videos')
        .replace(/[<>:"/\\|?*]+/g, '-')
        .trim() || 'Videos';
    },

    /**
     * Copie un fichier vidéo du Disque USB vers le dossier du Téléphone par flux (compatible gros fichiers)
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

      if (typeof window.showDirectoryPicker !== 'function') {
        App.notifier('Ouvre l’application dans Chrome sur Android pour copier directement des fichiers.', 'alerte');
        return;
      }

      // Vérifie que les deux dossiers (Disque USB source et Téléphone destination) sont connectés
      if (!App.etat.dossierDisqueHandle || !App.etat.dossierTelHandle) {
        const pret = await App.demanderConfirmation({
          titre: '🔌 PRÉPARATION DU TRANSFERT USB -> TEL',
          texte:
            'Pour copier « ' + (video.titreAffiche || video.nomFichier) + ' » (' + (video.tailleLisible || '') + '), ' +
            'assure-toi que ton disque dur est branché. Chrome va te demander de pointer le dossier du disque USB et/ou le dossier vidéo de ton Honor 200.',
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
      App.naviguerVers('fichiers');
      VueFichiers.afficherProgression(
        true,
        'Copie vers le Honor 200 : ' + (video.titreAffiche || video.nomFichier),
        2,
        'Recherche du fichier sur le disque USB…'
      );

      let fluxEcriture = null;

      try {
        // 1. Localisation du fichier sur le disque USB
        const cibleSource = await VueFichiers.trouverFichierDansHandle(
          App.etat.dossierDisqueHandle,
          video.cheminRelatifDisque,
          video.nomFichier,
          Number(video.tailleOctets) || 0
        );

        if (!cibleSource || !cibleSource.fileHandle) {
          throw new Error(
            'Fichier introuvable dans le dossier USB sélectionné. Vérifie que le disque est branché et que tu as sélectionné le bon dossier.'
          );
        }

        const fichierSource = await cibleSource.fileHandle.getFile();
        const tailleTotale = fichierSource.size || 1;

        // 2. Préparation du sous-dossier de catégorie sur le téléphone (ex : Films/MonFilm.mkv)
        let dossierDestination = App.etat.dossierTelHandle;
        let cheminRelatifTelFinal = fichierSource.name;

        if (video.categorie) {
          const sousDossierTel = VueFichiers.nettoyerNomDossier(video.categorie);
          dossierDestination = await App.etat.dossierTelHandle.getDirectoryHandle(sousDossierTel, { create: true });
          cheminRelatifTelFinal = sousDossierTel + '/' + fichierSource.name;
        }

        // 3. Copie par morceaux (streaming) pour préserver la mémoire RAM du téléphone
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
              VueFichiers.formaterTaille(octetsCopies) + ' sur ' + VueFichiers.formaterTaille(tailleTotale)
            );
            dernierRafraichissement = maintenant;
          }
        }

        await fluxEcriture.close();
        fluxEcriture = null;

        // 4. Mise à jour immédiate du badge dans Google Sheets
        VueFichiers.afficherProgression(true, 'Finalisation…', 100, 'Mise à jour de ta fiche dans Google Sheets…');
        await App.appelerApi('MAJ_PRESENCE_TEL', {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          surTelephone: true,
          cheminRelatifTel: cheminRelatifTelFinal
        });

        App.notifier('« ' + (video.titreAffiche || video.nomFichier) + ' » est maintenant sur ton Honor 200 !', 'succes');
      } catch (err) {
        if (fluxEcriture) {
          try {
            await fluxEcriture.abort();
          } catch (eAbort) {
            // Nettoyage silencieux du fichier incomplet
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
     * Supprime physiquement la copie présente sur le téléphone et met à jour le badge Google Sheets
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

      if (typeof window.showDirectoryPicker !== 'function') {
        App.notifier('Ouvre l’application dans Chrome sur Android pour supprimer un fichier local.', 'alerte');
        return;
      }

      const avertissementSecurite = video.surDisque
        ? 'Seule la copie stockée sur ton Honor 200 sera supprimée pour libérer de la place. Ta fiche restera visible dans le catalogue avec le badge « Disque dur uniquement ».'
        : 'ATTENTION : cette vidéo n’est PAS marquée comme présente sur ton disque dur externe ! Si tu la supprimes du téléphone, tu risques de ne plus en avoir de copie.';

      const confirmer = await App.demanderConfirmation({
        titre: '🗑️ RETIRER DU TÉLÉPHONE',
        texte: 'Supprimer « ' + (video.titreAffiche || video.nomFichier) + ' » de ton téléphone ? ' + avertissementSecurite,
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
            titre: 'FICHIER DÉJÀ ABSENT DU DOSSIER',
            texte:
              'Le fichier n’a pas été trouvé dans le dossier Téléphone connecté (il a peut-être déjà été effacé manuellement). Veux-tu mettre à jour son badge dans le catalogue ?',
            libelleConfirmer: 'Mettre à jour le badge',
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

        App.notifier('Vidéo supprimée du Honor 200 et badge mis à jour !', 'succes');
      } catch (err) {
        App.notifier('Impossible de supprimer ce fichier : ' + err.message, 'erreur', 6000);
      } finally {
        VueFichiers.operationEnCours = false;
        App.definirChargementBouton(boutonDeclencheur, false);
      }
    }
  };

  window.VueFichiers = VueFichiers;
})();