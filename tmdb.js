/**
 * MOTEUR TMDB INTELLIGENT : REGROUPEMENT DE SÉRIES, RAYONS LOGIQUES & TAGS AUTOMATIQUES
 */
(function () {
  const BASE_URL = 'https://api.themoviedb.org/3';
  const IMAGE_BASE = 'https://image.tmdb.org/t/p/w342';

  // Abréviations et variantes fréquentes pour aider TMDB à trouver la bonne œuvre
  const ALIAS_CONNUS = {
    'dbz': 'Dragon Ball Z',
    'db': 'Dragon Ball',
    'dbgt': 'Dragon Ball GT',
    'dbs': 'Dragon Ball Super',
    'cdz': 'Les Chevaliers du Zodiaque',
    'saint seiya': 'Les Chevaliers du Zodiaque',
    'cats eyes': "Cat's Eye",
    "cat's eyes": "Cat's Eye",
    'cat s eyes': "Cat's Eye",
    'signe cats eyes': "Cat's Eye",
    "signé cat's eyes": "Cat's Eye",
    'gto': 'Great Teacher Onizuka',
    'hxh': 'Hunter x Hunter',
    'fma': 'Fullmetal Alchemist',
    'fmab': 'Fullmetal Alchemist: Brotherhood',
    'snk': "L'Attaque des Titans",
    'aot': "L'Attaque des Titans",
    'tmnt': 'Les Tortues Ninja',
    'lotr': 'Le Seigneur des anneaux',
    'got': 'Game of Thrones',
    'himym': 'How I Met Your Mother',
    'tbbt': 'The Big Bang Theory'
  };

  // Dossiers génériques qui représentent un type de rangement (et non le titre d'une série)
  const DOSSIERS_GENERIQUES = [
    'films', 'film', 'longs metrages', 'longs métrages', 'cinema', 'cinéma',
    'series', 'séries', 'serie', 'série', 'series tv', 'séries tv',
    'animes', 'animés', 'anime', 'animé', 'mangas', 'manga', 'japanime', 'japanimation',
    'oav', 'ova', 'oavs',
    'dessins animes', 'dessins animés', 'dessin anime', 'dessin animé', 'animation', 'cartoons', 'jeunesse',
    'journees tv', 'journées tv', 'emissions', 'émissions', 'tv', 'television', 'télévision',
    'documentaires', 'docs', 'spectacles', 'concerts', 'clips',
    'collection', 'collection 90s', 'non classe', 'non classé', 'sur telephone', 'sur téléphone',
    'videotheque', 'vidéothèque', 'movies', 'videos', 'vidéos', 'racine'
  ];

  // Dossiers d'univers / franchises pouvant mélanger des films et des séries (deviennent des #Tags)
  const DOSSIERS_FRANCHISES = [
    'star wars', 'marvel', 'mcu', 'dc', 'dc comics', 'batman', 'spider-man', 'spiderman', 'x-men',
    'star trek', 'stargate', 'jurassic park', 'jurassic world', 'harry potter',
    'seigneur des anneaux', 'le seigneur des anneaux', 'lord of the rings', 'tolkien',
    'matrix', 'alien', 'predator', 'terminator', 'indiana jones', 'james bond', '007',
    'mission impossible', 'fast and furious', 'retour vers le futur', 'back to the future',
    'disney', 'pixar', 'ghibli', 'studio ghibli', 'dreamworks', 'asterix', 'astérix', 'dragon ball'
  ];

  // Correspondance des identifiants de genres TMDB vers des #Tags courts en français
  const GENRES_TMDB = {
    28: '#Action',
    12: '#Aventure',
    16: '#Animation',
    35: '#Comédie',
    80: '#Policier',
    99: '#Docu',
    18: '#Drame',
    10751: '#Famille',
    14: '#Fantastique',
    36: '#Histoire',
    27: '#Horreur',
    10402: '#Musique',
    9648: '#Mystère',
    10749: '#Romance',
    878: '#SF',
    53: '#Thriller',
    10752: '#Guerre',
    37: '#Western',
    10759: '#Action',
    10765: '#SF & Fantastique',
    10762: '#Jeunesse'
  };

  const MoteurTmdb = {
    annulationDemandee: false,
    enCours: false,
    cacheRecherche: {},
    contexteCatalogue: null,
    tailleCatalogueIndexe: -1,

    initialiser: function () {
      const btnEnrichir = document.getElementById('btn-enrichir-tmdb');
      if (btnEnrichir) {
        btnEnrichir.addEventListener('click', function () {
          MoteurTmdb.enrichirCatalogue();
        });
      }

      const btnStop = document.getElementById('btn-stopper-tmdb');
      if (btnStop) {
        btnStop.addEventListener('click', function () {
          MoteurTmdb.annulationDemandee = true;
          App.notifier('Arrêt demandé, sauvegarde du lot en cours…', 'info');
        });
      }
    },

    /**
     * Normalise une chaîne en clé comparable (minuscules, sans accents ni ponctuation superflue)
     */
    normaliserCle: function (texte) {
      return String(texte || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/['’`]/g, ' ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    },

    estDossierGenerique: function (nom) {
      const cle = MoteurTmdb.normaliserCle(nom);
      if (!cle) return true;
      for (let i = 0; i < DOSSIERS_GENERIQUES.length; i++) {
        if (MoteurTmdb.normaliserCle(DOSSIERS_GENERIQUES[i]) === cle) {
          return true;
        }
      }
      return false;
    },

    estDossierFranchise: function (nom) {
      const cle = MoteurTmdb.normaliserCle(nom);
      if (!cle) return false;
      for (let i = 0; i < DOSSIERS_FRANCHISES.length; i++) {
        if (MoteurTmdb.normaliserCle(DOSSIERS_FRANCHISES[i]) === cle) {
          return true;
        }
      }
      return false;
    },

    /**
     * Détecte si un sous-dossier est une subdivision (Saison 1, 1ère Partie, VF, The Quest - 8_10…)
     */
    estSousDossierSubdivision: function (nom) {
      const texte = String(nom || '').trim();
      if (!texte) return true;
      if (/^(?:saison|season|s|livre|book|arc|saga|volume|vol|tome|chapitre)\s*\d+/i.test(texte)) return true;
      if (/^(?:\d+\s*(?:e|er|ere|ère|eme|ème)?\s*(?:partie|part|saison)|partie\s*\d+|part\s*\d+)$/i.test(texte)) return true;
      if (/^(?:intégrale|integrale|oav|ova|spéciaux|speciaux|bonus|vf|vostfr|vost|multi|hd|dvd\s*\d+|cd\s*\d+)$/i.test(texte)) return true;
      if (/[-_]\s*\d{1,2}[_/-]\d{1,2}\s*$/.test(texte)) return true;
      return false;
    },

    /**
     * Vérifie si un fichier suit la convention film de l'utilisateur : "année - titre (réalisateur)"
     */
    detecterSignatureFilm: function (nomSansExt) {
      const propre = String(nomSansExt || '').replace(/\[[^\]]*\]/g, ' ').trim();
      let reste = propre;
      let annee = '';
      let realisateur = '';
      let aParentheseReal = false;

      // Analyse d'une parenthèse finale éventuelle
      const matchPar = reste.match(/\(([^()]{2,70})\)\s*$/);
      if (matchPar) {
        const contenuPar = matchPar[1].trim();
        const matchAnneeDansPar = contenuPar.match(/\b((?:19|20)\d{2})\b/);
        const estInfoTechnique = /\b(vf|vff|vost|vostfr|multi|doublage|vieux|hd|1080p|720p|4k|bluray|dvd|rip|x264|x265|hevc|partie|part|episode|épisode|saison|integrale|intégrale|uncut|extended|version|longue|remaster|oav|ova)\b/i.test(contenuPar);

        if (matchAnneeDansPar) {
          annee = matchAnneeDansPar[1];
        } else if (!estInfoTechnique && !/\d/.test(contenuPar)) {
          realisateur = contenuPar;
          aParentheseReal = true;
        }
        reste = reste.slice(0, matchPar.index).trim();
      }

      // Analyse d'une année en tête : "1977 - Titre"
      const matchAnneeDebut = reste.match(/^\s*((?:19|20)\d{2})\s*[-–—._]\s*(.+)$/);
      if (matchAnneeDebut) {
        annee = matchAnneeDebut[1];
        reste = matchAnneeDebut[2].trim();
        return {
          estSignatureFilm: true,
          annee: annee,
          realisateur: realisateur,
          titreExtrait: reste,
          fort: aParentheseReal
        };
      }

      // Année en fin de titre : "Titre 1994"
      const matchAnneeFin = reste.match(/\s+((?:19|20)\d{2})\s*$/);
      if (matchAnneeFin) {
        annee = annee || matchAnneeFin[1];
        reste = reste.slice(0, matchAnneeFin.index).trim();
      }

      return {
        estSignatureFilm: Boolean(annee && aParentheseReal),
        annee: annee,
        realisateur: realisateur,
        titreExtrait: reste,
        fort: Boolean(annee && aParentheseReal)
      };
    },

    /**
     * Nettoie un titre brut des tags techniques, résolutions et ponctuations parasites
     */
    nettoyerTexteTitre: function (texte) {
      let t = String(texte || '')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/[._]+/g, ' ')
        .replace(/\b(1080p|720p|2160p|4k|uhd|bluray|brrip|bdrip|dvdrip|tvrip|webrip|web-dl|webdl|hdrip|hdtv|x264|x265|h264|h265|hevc|xvid|divx|aac|ac3|dts|mp3|multi|truefrench|french|vff|vfq|vf2|vf|vostfr|vost|subfrench|remux|proper|repack|custom|uncut|remastered)\b/gi, ' ')
        .replace(/\(\s*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '')
        .trim();

      const cleAlias = t.toLowerCase();
      if (ALIAS_CONNUS[cleAlias]) {
        return ALIAS_CONNUS[cleAlias];
      }
      const cleSansPonct = MoteurTmdb.normaliserCle(t);
      if (ALIAS_CONNUS[cleSansPonct]) {
        return ALIAS_CONNUS[cleSansPonct];
      }
      return t;
    },

    /**
     * Extrait un préfixe de série si le nom de fichier contient un marqueur d'épisode
     * (S01E02, 1x02, Episode 08, Ep 08, "DBZ - 022 Titre", "[AL] Série - 21 - Titre", "01 - Titre")
     */
    extraireMarqueurEpisode: function (texteSansTags) {
      const t = String(texteSansTags || '').trim();

      // 1. Numéro seul au début : "01 - Titre" ou "S01E02 - Titre" (le nom de la série vient alors du dossier)
      if (/^(?:s\d{1,2}\s*e\d{1,3}|\d{1,2}x\d{1,3}|(?:ep(?:isode)?|ép(?:isode)?)\.?\s*\d{1,3}|\d{1,3})\s*[-–—._:]\s*.+$/i.test(t)) {
        const prefixeAvant = t.split(/[-–—._:]/)[0].trim();
        if (!/^(?:19|20)\d{2}$/.test(prefixeAvant)) {
          return { estEpisode: true, titreSerie: '' };
        }
      }

      // 2. Classique : "Nom Serie S01E02...", "Nom Serie 1x02...", "Nom Serie - Episode 08..."
      const matchClassique = t.match(/^(.+?)(?:[\s._-]+|[\s._-]*[-–—][\s._-]*)(?:s\d{1,2}[\s._-]*e\d{1,3}|\d{1,2}x\d{1,3}|(?:ep(?:isode)?|ép(?:isode)?)\.?\s*\d{1,3})\b/i);
      if (matchClassique && matchClassique[1]) {
        const candidat = MoteurTmdb.nettoyerTexteTitre(matchClassique[1]);
        if (candidat.length >= 2) {
          return { estEpisode: true, titreSerie: candidat };
        }
      }

      // 3. Format animé / série numéroté : "DBZ - 022 Des Graines..." ou "Les animaux... - 21 - Tel père..."
      const matchTiretNum = t.match(/^(.+?)\s+[-–—]\s+(\d{1,3})(?:\s*[-–—.:]\s*|\s+)(.+)$/);
      if (matchTiretNum && matchTiretNum[1]) {
        const avant = matchTiretNum[1].trim();
        const num = matchTiretNum[2];
        if (!/^(?:19|20)\d{2}$/.test(avant) && !/^(?:19|20)\d{2}$/.test(num)) {
          const candidat = MoteurTmdb.nettoyerTexteTitre(avant);
          if (candidat.length >= 2) {
            return { estEpisode: true, titreSerie: candidat };
          }
        }
      }

      // 4. Format fin de chaîne avec zéro initial : "Cat's Eyes 05" ou "Serie - 05"
      const matchFinNum = t.match(/^(.+?)(?:\s+[-–—]\s+|\s+)(0\d{1,2}|\d{3})$/);
      if (matchFinNum && matchFinNum[1]) {
        const num = matchFinNum[2];
        if (num !== '300' && !/^(?:19|20)\d{2}$/.test(matchFinNum[1].trim())) {
          const candidat = MoteurTmdb.nettoyerTexteTitre(matchFinNum[1]);
          if (candidat.length >= 2) {
            return { estEpisode: true, titreSerie: candidat };
          }
        }
      }

      return { estEpisode: false, titreSerie: '' };
    },

    /**
     * Analyse globale du catalogue pour repérer automatiquement les dossiers de séries vs dossiers mixtes
     */
    obtenirContexteCatalogue: function () {
      const catalogue = (window.App && App.etat && App.etat.catalogue) || [];
      if (MoteurTmdb.contexteCatalogue && MoteurTmdb.tailleCatalogueIndexe === catalogue.length) {
        return MoteurTmdb.contexteCatalogue;
      }

      const statsDossiers = {};
      const statsPrefixes = {};

      for (let i = 0; i < catalogue.length; i++) {
        const v = catalogue[i];
        const nomBrut = String(v.nomFichier || '').replace(/\.[a-zA-Z0-9]{2,4}$/, '');
        const sigFilm = MoteurTmdb.detecterSignatureFilm(nomBrut);

        const segments = [v.categorie].concat(String(v.sousDossier || '').split('/'))
          .map(function (s) { return String(s || '').trim(); })
          .filter(Boolean);

        // Repère le premier dossier non générique et non subdivision
        for (let s = 0; s < segments.length; s++) {
          const seg = segments[s];
          if (MoteurTmdb.estDossierGenerique(seg) || MoteurTmdb.estSousDossierSubdivision(seg)) {
            continue;
          }
          const cleSeg = MoteurTmdb.normaliserCle(seg);
          if (!statsDossiers[cleSeg]) {
            statsDossiers[cleSeg] = { nomOriginal: seg, total: 0, nbSignaturesFilms: 0, sousDossiersDistincts: {} };
          }
          statsDossiers[cleSeg].total++;
          if (sigFilm.estSignatureFilm) {
            statsDossiers[cleSeg].nbSignaturesFilms++;
          }
          if (s + 1 < segments.length && !MoteurTmdb.estSousDossierSubdivision(segments[s + 1])) {
            statsDossiers[cleSeg].sousDossiersDistincts[MoteurTmdb.normaliserCle(segments[s + 1])] = true;
          }
          break;
        }

        // Compte aussi les préfixes avant " - " pour détecter les séries sans numéro standard
        const sansTags = nomBrut.replace(/\[[^\]]*\]/g, ' ').trim();
        if (!sigFilm.estSignatureFilm && sansTags.indexOf(' - ') !== -1) {
          const pref = MoteurTmdb.normaliserCle(sansTags.split(' - ')[0]);
          if (pref && pref.length >= 3 && !/^(?:19|20)\d{2}$/.test(pref)) {
            statsPrefixes[pref] = (statsPrefixes[pref] || 0) + 1;
          }
        }
      }

      MoteurTmdb.contexteCatalogue = {
        statsDossiers: statsDossiers,
        statsPrefixes: statsPrefixes
      };
      MoteurTmdb.tailleCatalogueIndexe = catalogue.length;
      return MoteurTmdb.contexteCatalogue;
    },

    /**
     * Analyse intelligente d'une vidéo : détermine le vrai titre, le type, le rayon logique par défaut et les #Tags
     */
    analyserMedia: function (video) {
      const ctx = MoteurTmdb.obtenirContexteCatalogue();
      const catBrute = String(video.categorie || '').trim();
      const catMin = MoteurTmdb.normaliserCle(catBrute);
      const sousDossier = String(video.sousDossier || '').trim();
      const nomBrut = String(video.nomFichier || '').replace(/\.[a-zA-Z0-9]{2,4}$/, '');
      const cheminComplet = catBrute + ' / ' + sousDossier + ' / ' + nomBrut;

      // Indices issus de l'emplacement sur le disque
      const indiceJourneeTv = /journees? tv|emissions? tv/i.test(MoteurTmdb.normaliserCle(catBrute));
      const indiceOav = /\b(oav|ova)\b/i.test(cheminComplet);
      const indiceAnimeJap = /\b(animes?|mangas?|japanim|oav|ova)\b/i.test(MoteurTmdb.normaliserCle(catBrute + ' ' + sousDossier)) &&
        !/dessins? animes?/i.test(MoteurTmdb.normaliserCle(catBrute + ' ' + sousDossier));
      const indiceDessinAnime = /dessins? animes?|cartoons?|jeunesse/i.test(MoteurTmdb.normaliserCle(catBrute + ' ' + sousDossier));
      const indiceAnimation = indiceAnimeJap || indiceDessinAnime || indiceOav;
      const indiceDossierSerie = /\b(series?|saison|season)\b/i.test(MoteurTmdb.normaliserCle(catBrute + ' ' + sousDossier));

      // Parcours des dossiers du chemin pour séparer Franchise (#Tag) vs Dossier de Série
      const segments = [catBrute].concat(sousDossier.split('/'))
        .map(function (s) { return String(s || '').trim(); })
        .filter(Boolean);

      const tagsDossiers = [];
      let dossierSerieCandidat = '';

      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (MoteurTmdb.estDossierGenerique(seg) || MoteurTmdb.estSousDossierSubdivision(seg)) {
          continue;
        }

        const cleSeg = MoteurTmdb.normaliserCle(seg);
        const infoDossier = ctx.statsDossiers[cleSeg];
        const nbSousOeuvres = infoDossier ? Object.keys(infoDossier.sousDossiersDistincts).length : 0;
        const contientFilms = infoDossier && infoDossier.nbSignaturesFilms >= 1;

        // Un dossier est une Franchise (#Tag, comme "Star Wars") s'il est connu comme franchise
        // ou s'il mélange des films datés et d'autres sous-dossiers d'œuvres
        if (MoteurTmdb.estDossierFranchise(seg) || (contientFilms && (nbSousOeuvres >= 1 || infoDossier.total > 1))) {
          tagsDossiers.push('#' + seg.trim());
          continue;
        }

        if (!dossierSerieCandidat) {
          dossierSerieCandidat = seg;
        }
      }

      // Analyse du nom de fichier
      const sigFilm = MoteurTmdb.detecterSignatureFilm(nomBrut);
      const texteBase = sigFilm.titreExtrait || nomBrut.replace(/\[[^\]]*\]/g, ' ').trim();
      const marqueurEp = MoteurTmdb.extraireMarqueurEpisode(texteBase);

      // Détection série par répétition de préfixe ("Serie - Titre ep") même sans numéro
      let prefixeRepete = '';
      if (!sigFilm.estSignatureFilm && !marqueurEp.estEpisode && texteBase.indexOf(' - ') !== -1) {
        const morceauGauche = texteBase.split(' - ')[0].trim();
        const cleGauche = MoteurTmdb.normaliserCle(morceauGauche);
        if (cleGauche && (ctx.statsPrefixes[cleGauche] || 0) >= 3) {
          prefixeRepete = MoteurTmdb.nettoyerTexteTitre(morceauGauche);
        }
      }

      // Est-ce une série (ou série d'animation) ?
      let estSerie = false;
      let titreRequete = '';

      if (marqueurEp.estEpisode && !sigFilm.fort) {
        estSerie = true;
        titreRequete = marqueurEp.titreSerie || MoteurTmdb.nettoyerTexteTitre(dossierSerieCandidat) || MoteurTmdb.nettoyerTexteTitre(texteBase);
      } else if (prefixeRepete && !sigFilm.fort) {
        estSerie = true;
        titreRequete = prefixeRepete;
      } else if (dossierSerieCandidat && !sigFilm.estSignatureFilm) {
        const cleCand = MoteurTmdb.normaliserCle(dossierSerieCandidat);
        const totalDansDossier = (ctx.statsDossiers[cleCand] && ctx.statsDossiers[cleCand].total) || 1;
        if (totalDansDossier >= 2 || indiceDossierSerie || indiceAnimation) {
          estSerie = true;
          titreRequete = MoteurTmdb.nettoyerTexteTitre(dossierSerieCandidat);
        }
      }

      if (!titreRequete) {
        titreRequete = MoteurTmdb.nettoyerTexteTitre(texteBase) || MoteurTmdb.nettoyerTexteTitre(dossierSerieCandidat) || video.titreAffiche || nomBrut;
      }

      // Si le nom du fichier contient "Star Wars" sans être dans le dossier Star Wars, on ajoute quand même le tag
      if (/star\s*wars/i.test(titreRequete + ' ' + cheminComplet) && tagsDossiers.indexOf('#Star Wars') === -1) {
        tagsDossiers.push('#Star Wars');
      }
      if (indiceOav && tagsDossiers.indexOf('#OAV') === -1) {
        tagsDossiers.push('#OAV');
      }

      // Rayon logique par défaut (avant confirmation TMDB)
      let rayonDefaut = 'Films';
      if (indiceJourneeTv) {
        rayonDefaut = 'Émissions & TV';
      } else if (indiceAnimeJap || indiceOav) {
        rayonDefaut = 'Animés & OAV';
      } else if (indiceDessinAnime) {
        rayonDefaut = 'Dessins Animés';
      } else if (estSerie || catMin.indexOf('serie') !== -1) {
        rayonDefaut = 'Séries';
      }

      const typeCourt = estSerie
        ? (indiceAnimation ? 'Série Animée' : 'Série')
        : (indiceOav ? 'OAV' : (indiceAnimation ? 'Film Animé' : 'Film'));

      const cleRegroupement = estSerie
        ? ('SERIE__' + MoteurTmdb.normaliserCle(titreRequete))
        : ('FILM__' + (video.idVideo || MoteurTmdb.normaliserCle(titreRequete + '_' + sigFilm.annee)));

      return {
        titreRequete: titreRequete,
        annee: estSerie ? '' : sigFilm.annee,
        realisateur: estSerie ? '' : sigFilm.realisateur,
        estSerie: estSerie,
        indiceAnimation: indiceAnimation,
        indiceAnimeJap: indiceAnimeJap,
        indiceDessinAnime: indiceDessinAnime,
        indiceOav: indiceOav,
        indiceJourneeTv: indiceJourneeTv,
        rayonLogique: rayonDefaut,
        tagsBase: tagsDossiers,
        typeMedia: typeCourt,
        cleRegroupement: cleRegroupement,
        ordreRecherche: estSerie ? ['tv', 'movie'] : ['movie', 'tv']
      };
    },

    /**
     * Encode le rayon logique et les #Tags dans le champ typeMedia stocké dans Google Sheets
     */
    encoderTypeEtTags: function (rayon, listeTags) {
      const uniques = [];
      (listeTags || []).forEach(function (t) {
        const propre = String(t || '').trim();
        if (propre && uniques.indexOf(propre) === -1) {
          uniques.push(propre);
        }
      });
      return String(rayon || 'Films').trim() + ' :: ' + uniques.join(', ');
    },

    /**
     * Décode le rayon logique et les #Tags d'une vidéo (depuis Google Sheets ou via l'analyse locale)
     */
    decoderTypeEtTags: function (video) {
      const brut = String((video && video.typeMedia) || '').trim();
      if (brut.indexOf('::') !== -1) {
        const parties = brut.split('::');
        const rayon = parties[0].trim() || 'Films';
        const tags = (parties[1] || '')
          .split(',')
          .map(function (t) { return t.trim(); })
          .filter(Boolean);
        return {
          rayon: rayon,
          tags: tags,
          typeCourt: tags[0] ? tags[0].replace(/^#/, '') : rayon
        };
      }

      const analyse = MoteurTmdb.analyserMedia(video);
      const tagFormat = '#' + analyse.typeMedia.replace(/\s+/g, ' ');
      const tags = [tagFormat].concat(analyse.tagsBase || []);
      if (video.annee || analyse.annee) {
        const dec = MoteurTmdb.calculerTagDecennie(video.annee || analyse.annee);
        if (dec) tags.push(dec);
      }
      return {
        rayon: analyse.rayonLogique,
        tags: tags,
        typeCourt: analyse.typeMedia
      };
    },

    calculerTagDecennie: function (anneeStr) {
      const an = parseInt(anneeStr, 10);
      if (!an || an < 1920 || an > 2035) return '';
      if (an < 2000) {
        return '#' + String(Math.floor((an - 1900) / 10) * 10) + 's';
      }
      return '#' + String(Math.floor(an / 10) * 10) + 's';
    },

    /**
     * Détermine le Rayon logique définitif et les #Tags à partir de la réponse officielle TMDB
     */
    construireClassementFinal: function (analyse, hit, mediaTypeRetenu, anneeFinale) {
      const genres = Array.isArray(hit && hit.genre_ids) ? hit.genre_ids : [];
      const estAnimTmdb = genres.indexOf(16) !== -1;
      const langueOrig = String((hit && hit.original_language) || '').toLowerCase();
      const paysOrig = Array.isArray(hit && hit.origin_country) ? hit.origin_country : [];
      const estJaponais = langueOrig === 'ja' || paysOrig.indexOf('JP') !== -1;

      let rayon = analyse.rayonLogique;
      let tagFormat = analyse.estSerie ? '#Série' : '#Film';

      if (analyse.indiceJourneeTv) {
        rayon = 'Émissions & TV';
        tagFormat = '#TV';
      } else if (estAnimTmdb || analyse.indiceAnimation) {
        if (estJaponais || analyse.indiceAnimeJap || analyse.indiceOav) {
          rayon = 'Animés & OAV';
          tagFormat = analyse.indiceOav ? '#OAV' : '#Animé';
        } else {
          rayon = 'Dessins Animés';
          tagFormat = '#Dessin Animé';
        }
      } else if (mediaTypeRetenu === 'tv' || analyse.estSerie) {
        rayon = 'Séries';
        tagFormat = '#Série';
      } else {
        rayon = 'Films';
        tagFormat = '#Film';
      }

      const tags = [tagFormat];
      (analyse.tagsBase || []).forEach(function (t) {
        if (tags.indexOf(t) === -1) tags.push(t);
      });

      // Ajout de 2 genres majeurs hors Animation (déjà exprimée par le format)
      let nbGenresAjoutes = 0;
      for (let i = 0; i < genres.length && nbGenresAjoutes < 2; i++) {
        if (genres[i] === 16) continue;
        const nomTagGenre = GENRES_TMDB[genres[i]];
        if (nomTagGenre && tags.indexOf(nomTagGenre) === -1) {
          tags.push(nomTagGenre);
          nbGenresAjoutes++;
        }
      }

      const tagDec = MoteurTmdb.calculerTagDecennie(anneeFinale);
      if (tagDec && tags.indexOf(tagDec) === -1) {
        tags.push(tagDec);
      }

      return MoteurTmdb.encoderTypeEtTags(rayon, tags);
    },

    attendre: function (ms) {
      return new Promise(function (resoudre) {
        setTimeout(resoudre, ms);
      });
    },

    /**
     * Appel HTTP TMDB résilient avec réessai automatique en cas de limite de débit (429)
     */
    requeteTmdb: async function (cleApi, chemin, params, tentative) {
      const essai = tentative || 1;
      const url = new URL(BASE_URL + chemin);
      url.searchParams.set('api_key', cleApi);
      url.searchParams.set('language', 'fr-FR');
      if (params) {
        Object.keys(params).forEach(function (k) {
          if (params[k] !== undefined && params[k] !== '') {
            url.searchParams.set(k, params[k]);
          }
        });
      }

      const res = await fetch(url.toString());
      if ((res.status === 429 || res.status >= 500) && essai <= 3) {
        await MoteurTmdb.attendre(1400 * essai);
        return await MoteurTmdb.requeteTmdb(cleApi, chemin, params, essai + 1);
      }
      if (!res.ok) {
        throw new Error('TMDB ' + res.status);
      }
      return await res.json();
    },

    /**
     * Génère plusieurs variantes de recherche si le titre du fichier n'est pas exactement l'orthographe TMDB
     */
    genererVariantesRequete: function (requeteInitiale) {
      const variantes = [];
      function ajouter(val) {
        const p = String(val || '').replace(/\s+/g, ' ').trim();
        if (p.length >= 2 && variantes.indexOf(p) === -1) {
          variantes.push(p);
        }
      }

      const base = MoteurTmdb.nettoyerTexteTitre(requeteInitiale);
      ajouter(base);

      // Variante singulier pour les titres en "'s ...s" (ex: Cat's Eyes -> Cat's Eye)
      if (/['’]s\s+\w+s$/i.test(base)) {
        ajouter(base.replace(/s$/i, ''));
      }

      // Variante sans sous-titre après " - " ou " : "
      if (base.indexOf(' : ') !== -1) {
        ajouter(base.split(' : ')[0]);
      }
      if (base.indexOf(' - ') !== -1) {
        ajouter(base.split(' - ')[0]);
      }

      // Variante avec apostrophes remplacées par espace
      if (/['’]/.test(base)) {
        ajouter(base.replace(/['’]+/g, ' '));
      }

      return variantes;
    },

    /**
     * Choisit le résultat TMDB le plus pertinent (évite de confondre un animé 80s avec une série live récente)
     */
    choisirMeilleurResultat: function (listeResultats, analyse, requeteCible, mediaTypeDefaut) {
      if (!Array.isArray(listeResultats) || listeResultats.length === 0) return null;

      const cleCible = MoteurTmdb.normaliserCle(requeteCible);
      const motsCibles = cleCible.split(' ').filter(function (m) { return m.length >= 2; });
      const anneeCible = parseInt(analyse.annee, 10) || 0;

      let meilleur = null;
      let meilleurScore = -9999;

      const limite = Math.min(10, listeResultats.length);
      for (let i = 0; i < limite; i++) {
        const r = listeResultats[i];
        const mType = r.media_type || mediaTypeDefaut;
        if (mType !== 'movie' && mType !== 'tv') continue;

        let score = (10 - i) * 2;
        const genres = Array.isArray(r.genre_ids) ? r.genre_ids : [];
        const aGenreAnim = genres.indexOf(16) !== -1;

        if (analyse.indiceAnimation) {
          score += aGenreAnim ? 55 : -25;
        }
        if (analyse.estSerie && mType === 'tv') score += 20;
        if (!analyse.estSerie && mType === 'movie') score += 15;

        const titresCandidats = [r.title, r.name, r.original_title, r.original_name]
          .map(MoteurTmdb.normaliserCle)
          .filter(Boolean);

        let bonusTitre = 0;
        for (let t = 0; t < titresCandidats.length; t++) {
          const tc = titresCandidats[t];
          if (tc === cleCible) {
            bonusTitre = Math.max(bonusTitre, 40);
          } else if (tc.indexOf(cleCible) !== -1 || cleCible.indexOf(tc) !== -1) {
            bonusTitre = Math.max(bonusTitre, 22);
          } else if (motsCibles.length > 0) {
            let communs = 0;
            for (let m = 0; m < motsCibles.length; m++) {
              if (tc.indexOf(motsCibles[m]) !== -1) communs++;
            }
            bonusTitre = Math.max(bonusTitre, Math.round((communs / motsCibles.length) * 18));
          }
        }
        score += bonusTitre;

        const dateStr = r.release_date || r.first_air_date || '';
        const anRes = parseInt(dateStr.slice(0, 4), 10) || 0;
        if (anneeCible && anRes) {
          const ecart = Math.abs(anneeCible - anRes);
          if (ecart === 0) score += 45;
          else if (ecart === 1) score += 30;
          else if (ecart > 5) score -= 20;
        }

        if (r.poster_path) score += 12;
        score += Math.min(10, Math.log10((Number(r.popularity) || 1) + 1) * 3);

        if (score > meilleurScore) {
          meilleurScore = score;
          meilleur = { hit: r, mediaType: mType };
        }
      }

      return meilleur;
    },

    recupererRealisateur: async function (cleApi, mediaType, tmdbId) {
      try {
        if (mediaType === 'movie') {
          const credits = await MoteurTmdb.requeteTmdb(cleApi, '/movie/' + tmdbId + '/credits');
          if (Array.isArray(credits.crew)) {
            const dir = credits.crew.find(function (p) { return p.job === 'Director'; });
            if (dir && dir.name) return dir.name;
          }
        } else if (mediaType === 'tv') {
          const details = await MoteurTmdb.requeteTmdb(cleApi, '/tv/' + tmdbId);
          if (Array.isArray(details.created_by) && details.created_by.length > 0) {
            return details.created_by.map(function (c) { return c.name; }).slice(0, 2).join(', ');
          }
        }
      } catch (e) {
        // Repli silencieux
      }
      return '';
    },

    /**
     * Recherche un média sur TMDB avec variantes orthographiques et scoring intelligent
     */
    rechercherMedia: async function (cleApi, video, forcerTitre) {
      const analyse = MoteurTmdb.analyserMedia(video);
      const requeteDepart = (forcerTitre || analyse.titreRequete || '').trim();
      if (!requeteDepart) return null;

      const cleCache = (forcerTitre ? 'MANUEL|' : '') +
        analyse.ordreRecherche.join(',') + '|' +
        MoteurTmdb.normaliserCle(requeteDepart) + '|' +
        analyse.annee + '|' +
        (analyse.indiceAnimation ? 'ANIM' : 'STD');

      if (MoteurTmdb.cacheRecherche[cleCache] !== undefined) {
        const modeleCache = MoteurTmdb.cacheRecherche[cleCache];
        return Object.assign({}, modeleCache, {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier
        });
      }

      const variantes = MoteurTmdb.genererVariantesRequete(requeteDepart);
      let candidatRetenu = null;

      // 1. Recherche ciblée selon l'ordre probable (TV ou Film) sur chaque variante
      for (let v = 0; v < variantes.length && !candidatRetenu; v++) {
        const q = variantes[v];
        const tousResultatsVariante = [];

        for (let i = 0; i < analyse.ordreRecherche.length; i++) {
          const mType = analyse.ordreRecherche[i];
          const params = { query: q };
          if (!forcerTitre && mType === 'movie' && analyse.annee) {
            params.primary_release_year = analyse.annee;
          }

          let data = await MoteurTmdb.requeteTmdb(cleApi, '/search/' + mType, params);
          if ((!data.results || data.results.length === 0) && params.primary_release_year) {
            delete params.primary_release_year;
            data = await MoteurTmdb.requeteTmdb(cleApi, '/search/' + mType, params);
          }

          if (Array.isArray(data.results)) {
            data.results.forEach(function (item) {
              tousResultatsVariante.push(Object.assign({}, item, { media_type: mType }));
            });
          }

          // Si le premier type donne déjà un résultat solide (avec Animation si attendue), inutile d'appeler le second
          const testRapide = MoteurTmdb.choisirMeilleurResultat(tousResultatsVariante, analyse, q, mType);
          if (testRapide && (!analyse.indiceAnimation || (testRapide.hit.genre_ids || []).indexOf(16) !== -1)) {
            candidatRetenu = testRapide;
            break;
          }
        }

        if (!candidatRetenu && tousResultatsVariante.length > 0) {
          candidatRetenu = MoteurTmdb.choisirMeilleurResultat(tousResultatsVariante, analyse, q, analyse.ordreRecherche[0]);
        }
      }

      // 2. Repli /search/multi si aucune variante directe n'a abouti
      if (!candidatRetenu) {
        const dataMulti = await MoteurTmdb.requeteTmdb(cleApi, '/search/multi', { query: variantes[0] });
        if (dataMulti && Array.isArray(dataMulti.results)) {
          candidatRetenu = MoteurTmdb.choisirMeilleurResultat(dataMulti.results, analyse, variantes[0], analyse.ordreRecherche[0]);
        }
      }

      let resultat;
      if (candidatRetenu && candidatRetenu.hit) {
        const hit = candidatRetenu.hit;
        const mType = candidatRetenu.mediaType;
        const titreOfficiel = hit.title || hit.name || analyse.titreRequete;
        const dateSortie = hit.release_date || hit.first_air_date || '';
        const anneeOfficielle = dateSortie ? dateSortie.slice(0, 4) : analyse.annee;
        const afficheUrl = hit.poster_path ? (IMAGE_BASE + hit.poster_path) : '';

        let realisateur = analyse.realisateur;
        if (!realisateur) {
          realisateur = await MoteurTmdb.recupererRealisateur(cleApi, mType, hit.id);
        }

        const typeEtTags = MoteurTmdb.construireClassementFinal(analyse, hit, mType, anneeOfficielle);

        resultat = {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          titreNormalise: titreOfficiel,
          annee: anneeOfficielle,
          realisateur: realisateur,
          afficheUrl: afficheUrl,
          typeMedia: typeEtTags,
          tmdbId: String(hit.id)
        };
      } else {
        const typeSecours = MoteurTmdb.encoderTypeEtTags(
          analyse.rayonLogique,
          ['#' + analyse.typeMedia].concat(analyse.tagsBase || [])
        );
        resultat = {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          titreNormalise: analyse.titreRequete || video.titreAffiche || video.nomFichier,
          annee: analyse.annee,
          realisateur: analyse.realisateur,
          afficheUrl: '',
          typeMedia: typeSecours,
          tmdbId: ''
        };
      }

      MoteurTmdb.cacheRecherche[cleCache] = resultat;
      return resultat;
    },

    afficherProgression: function (visible, titre, pct, detail) {
      const bloc = document.getElementById('bloc-progression-tmdb');
      const elTitre = document.getElementById('titre-progression-tmdb');
      const barre = document.getElementById('barre-progression-tmdb');
      const elDetail = document.getElementById('detail-progression-tmdb');
      if (!bloc) return;
      if (!visible) {
        bloc.classList.add('masque');
        return;
      }
      bloc.classList.remove('masque');
      if (elTitre && titre !== undefined) elTitre.textContent = titre;
      if (barre && pct !== undefined) barre.style.width = Math.max(0, Math.min(100, pct)) + '%';
      if (elDetail && detail !== undefined) elDetail.textContent = detail;
    },

    /**
     * Enrichit le catalogue par GROUPES D'ŒUVRES (1 seule requête TMDB pour les 64 épisodes d'une série !)
     */
    enrichirCatalogue: async function () {
      if (MoteurTmdb.enCours) {
        App.notifier('Récupération TMDB déjà en cours.', 'info');
        return;
      }

      const cleApi = App.obtenirCleTmdb();
      if (!cleApi) {
        App.notifier('Ajoute d’abord ta Clé API TMDB dans les réglages (⚙).', 'alerte');
        App.ouvrirModaleReglages();
        return;
      }

      // On réinitialise l'index contextuel pour analyser la collection fraîche
      MoteurTmdb.contexteCatalogue = null;
      MoteurTmdb.cacheRecherche = {};

      const catalogueComplet = App.etat.catalogue || [];
      if (catalogueComplet.length === 0) {
        App.notifier('Ton catalogue est vide. Lance d’abord un scan.', 'alerte');
        return;
      }

      // On cible toute fiche sans affiche OU qui n'a pas encore reçu le nouveau classement intelligent ("::")
      let cibles = catalogueComplet.filter(function (v) {
        return !v.afficheUrl || String(v.typeMedia || '').indexOf('::') === -1;
      });

      if (cibles.length === 0) {
        const relancerTout = await App.demanderConfirmation({
          titre: '🎬 RECALCULER LE CLASSEMENT TMDB ?',
          texte: 'Toutes tes K7 ont déjà leurs tags et pochettes. Veux-tu relancer une analyse complète de toute la collection ?',
          libelleConfirmer: 'Oui, tout ré-analyser',
          classeBouton: 'btn-primaire'
        });
        if (!relancerTout) return;
        cibles = catalogueComplet.slice();
      }

      // Regroupement préalable : tous les épisodes d'une même série partagent la même recherche TMDB
      const mapGroupes = {};
      const listeGroupes = [];

      for (let i = 0; i < catalogueComplet.length; i++) {
        const v = catalogueComplet[i];
        const analyse = MoteurTmdb.analyserMedia(v);
        const cleG = analyse.cleRegroupement;

        if (!mapGroupes[cleG]) {
          mapGroupes[cleG] = {
            cle: cleG,
            titreApercu: analyse.titreRequete,
            representant: v,
            videos: [],
            doitTraiter: false
          };
          listeGroupes.push(mapGroupes[cleG]);
        }
        mapGroupes[cleG].videos.push(v);
        if (!v.afficheUrl || String(v.typeMedia || '').indexOf('::') === -1 || cibles.length === catalogueComplet.length) {
          mapGroupes[cleG].doitTraiter = true;
        }
      }

      const groupesATraiter = listeGroupes.filter(function (g) { return g.doitTraiter; });
      if (groupesATraiter.length === 0) {
        App.notifier('Catalogue déjà à jour !', 'succes');
        return;
      }

      MoteurTmdb.enCours = true;
      MoteurTmdb.annulationDemandee = false;

      let fileMisesAJour = [];
      let totalFichiersMaj = 0;

      try {
        for (let g = 0; g < groupesATraiter.length; g++) {
          if (MoteurTmdb.annulationDemandee) break;

          const groupe = groupesATraiter[g];
          const pct = Math.round((g / groupesATraiter.length) * 100);
          MoteurTmdb.afficherProgression(
            true,
            'Classement TMDB — Œuvre ' + (g + 1) + ' / ' + groupesATraiter.length,
            pct,
            groupe.titreApercu + (groupe.videos.length > 1 ? ' (' + groupe.videos.length + ' fichiers)' : '')
          );

          try {
            const ref = await MoteurTmdb.rechercherMedia(cleApi, groupe.representant);
            if (ref) {
              for (let k = 0; k < groupe.videos.length; k++) {
                const vid = groupe.videos[k];
                fileMisesAJour.push({
                  idVideo: vid.idVideo,
                  cleFichier: vid.cleFichier,
                  titreNormalise: ref.titreNormalise,
                  annee: ref.annee,
                  realisateur: ref.realisateur,
                  afficheUrl: ref.afficheUrl,
                  typeMedia: ref.typeMedia,
                  tmdbId: ref.tmdbId
                });
              }
            }
          } catch (e) {
            // On poursuit sur l'œuvre suivante en cas d'aléa réseau isolé
          }

          await MoteurTmdb.attendre(90);

          // Sauvegarde groupée dans Google Sheets dès qu'on atteint 120 fichiers prêts (ou en fin de parcours)
          const estDernier = (g === groupesATraiter.length - 1) || MoteurTmdb.annulationDemandee;
          if (fileMisesAJour.length >= 120 || (estDernier && fileMisesAJour.length > 0)) {
            MoteurTmdb.afficherProgression(
              true,
              'Sauvegarde dans Google Sheets…',
              Math.round(((g + 1) / groupesATraiter.length) * 100),
              fileMisesAJour.length + ' fichier(s) enregistrés…'
            );
            await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: fileMisesAJour });
            totalFichiersMaj += fileMisesAJour.length;
            fileMisesAJour = [];
          }
        }

        if (fileMisesAJour.length > 0) {
          await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: fileMisesAJour });
          totalFichiersMaj += fileMisesAJour.length;
        }

        App.notifier('Classement terminé : ' + totalFichiersMaj + ' fichier(s) rangés et illustrés !', 'succes');
      } catch (err) {
        App.notifier('Erreur TMDB : ' + err.message, 'erreur');
      } finally {
        MoteurTmdb.enCours = false;
        MoteurTmdb.afficherProgression(false);
      }
    }
  };

  window.MoteurTmdb = MoteurTmdb;
})();
