/**
 * MOTEUR TMDB STRICT : RESPECTE TON ARCHITECTURE (NIVEAU 1 = RAYON, NIVEAU 2 = BOÎTIER K7)
 * ET RÉCUPÈRE AUTOMATIQUEMENT LES #TAGS (DÉCENNIE, GENRES, SAGAS/COLLECTIONS, ORIGINE, CULTE)
 */
(function () {
  const BASE_URL = 'https://api.themoviedb.org/3';
  const IMAGE_BASE = 'https://image.tmdb.org/t/p/w342';

  // Abréviations fréquentes si le nom du dossier ou fichier utilise un diminutif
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

  const PAYS_TAGS = {
    'FR': '#France',
    'JP': '#Japon',
    'US': '#USA',
    'GB': '#UK'
  };

  const RAYONS_SERIES_PAR_DEFAUT = ['séries', 'series', 'mangas', 'dessins animés', 'dessins animes', 'animés us', 'animes us', 'télévision', 'television'];

  const MoteurTmdb = {
    annulationDemandee: false,
    enCours: false,
    cacheRecherche: {},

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

    normaliserCle: function (texte) {
      return String(texte || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/['’`]/g, ' ')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
    },

    /**
     * Extrait année et réalisateur d'un nom au format "année - titre (réalisateur)" ou proche
     */
    extraireInfosNom: function (nomBrut) {
      let reste = String(nomBrut || '').replace(/\[[^\]]*\]/g, ' ').trim();
      let annee = '';
      let realisateur = '';

      const matchPar = reste.match(/\(([^()]{2,70})\)\s*$/);
      if (matchPar) {
        const contenuPar = matchPar[1].trim();
        const matchAnneeDansPar = contenuPar.match(/\b((?:19|20)\d{2})\b/);
        const estTechnique = /\b(vf|vff|vost|vostfr|multi|doublage|hd|1080p|720p|4k|bluray|dvd|rip|x264|x265|hevc|partie|part|episode|épisode|saison|integrale|intégrale|oav|ova)\b/i.test(contenuPar);
        if (matchAnneeDansPar) {
          annee = matchAnneeDansPar[1];
        } else if (!estTechnique && !/\d/.test(contenuPar)) {
          realisateur = contenuPar;
        }
        reste = reste.slice(0, matchPar.index).trim();
      }

      const matchAnneeDebut = reste.match(/^\s*((?:19|20)\d{2})\s*[-–—._]\s*(.+)$/);
      if (matchAnneeDebut) {
        annee = matchAnneeDebut[1];
        reste = matchAnneeDebut[2].trim();
      } else {
        const matchAnneeFin = reste.match(/\s+((?:19|20)\d{2})\s*$/);
        if (matchAnneeFin) {
          annee = annee || matchAnneeFin[1];
          reste = reste.slice(0, matchAnneeFin.index).trim();
        }
      }

      return {
        titreExtrait: MoteurTmdb.nettoyerTexteTitre(reste),
        annee: annee,
        realisateur: realisateur
      };
    },

    nettoyerTexteTitre: function (texte) {
      const t = String(texte || '')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/[._]+/g, ' ')
        .replace(/\b(1080p|720p|2160p|4k|uhd|bluray|brrip|bdrip|dvdrip|tvrip|webrip|web-dl|webdl|hdrip|hdtv|x264|x265|h264|h265|hevc|xvid|divx|aac|ac3|dts|mp3|multi|truefrench|french|vff|vfq|vf2|vf|vostfr|vost|subfrench|remux|proper|repack|custom|uncut|remastered)\b/gi, ' ')
        .replace(/\(\s*\)/g, ' ')
        .replace(/\s+/g, ' ')
        .replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '')
        .trim();

      const cleAlias = t.toLowerCase();
      if (ALIAS_CONNUS[cleAlias]) return ALIAS_CONNUS[cleAlias];
      const cleNorm = MoteurTmdb.normaliserCle(t);
      if (ALIAS_CONNUS[cleNorm]) return ALIAS_CONNUS[cleNorm];
      return t;
    },

    /**
     * Analyse STRICTEMENT basée sur ton arborescence :
     * - Niveau 1 (categorie) = Rayon exact
     * - Niveau 2 (1er segment de sousDossier) = Dossier d'œuvre (1 seul boîtier K7)
     * - Aucun sousDossier = Fichier autonome au niveau 2 (1 boîtier K7)
     */
    analyserMedia: function (video) {
      const rayonExact = String(video.categorie || 'Films').trim();
      const rayonCle = rayonExact.toLowerCase();
      const sousDossier = String(video.sousDossier || '').trim();
      const segments = sousDossier.split('/').map(function (s) { return s.trim(); }).filter(Boolean);
      const nomFichierSansExt = String(video.nomFichier || '').replace(/\.[a-zA-Z0-9]{2,4}$/, '');

      const estDossierNiveau2 = segments.length > 0;
      const nomNiveau2 = estDossierNiveau2 ? segments[0] : nomFichierSansExt;
      const infosNom = MoteurTmdb.extraireInfosNom(nomNiveau2);

      const estRayonSerie = RAYONS_SERIES_PAR_DEFAUT.indexOf(rayonCle) !== -1;
      const estDossierSerie = estDossierNiveau2;

      const cleRegroupement = estDossierSerie
        ? ('DOSSIER__' + MoteurTmdb.normaliserCle(rayonExact) + '__' + MoteurTmdb.normaliserCle(nomNiveau2))
        : ('FICHIER__' + (video.idVideo || MoteurTmdb.normaliserCle(rayonExact + '_' + nomFichierSansExt)));

      // Ordre de recherche TMDB : un dossier dans un rayon série cherche TV en premier,
      // un fichier seul dans Films/Disney/VHS cherche Movie en premier
      const prefererTv = estDossierSerie && estRayonSerie;
      const ordreRecherche = prefererTv ? ['tv', 'movie'] : ['movie', 'tv'];

      return {
        titreRequete: infosNom.titreExtrait || nomNiveau2 || video.titreAffiche || nomFichierSansExt,
        annee: infosNom.annee,
        realisateur: infosNom.realisateur,
        estSerie: estDossierSerie,
        rayonLogique: rayonExact,
        nomDossierNiveau2: estDossierNiveau2 ? nomNiveau2 : '',
        cleRegroupement: cleRegroupement,
        ordreRecherche: ordreRecherche
      };
    },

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

    decoderTypeEtTags: function (video) {
      const rayonExact = String((video && video.categorie) || 'Films').trim();
      const brut = String((video && video.typeMedia) || '').trim();
      if (brut.indexOf('::') !== -1) {
        const parties = brut.split('::');
        const tags = (parties[1] || '')
          .split(',')
          .map(function (t) { return t.trim(); })
          .filter(Boolean);
        return {
          rayon: rayonExact,
          tags: tags
        };
      }
      const tags = [];
      const annee = String((video && video.annee) || '').trim();
      const dec = MoteurTmdb.calculerTagDecennie(annee);
      if (dec) tags.push(dec);
      return {
        rayon: rayonExact,
        tags: tags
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
     * Nettoie le nom officiel de collection TMDB en #Tag court (ex: "Star Wars - Saga" -> "#Star Wars")
     */
    formaterTagSaga: function (nomCollection) {
      if (!nomCollection) return '';
      let nom = String(nomCollection)
        .replace(/\s*[-–—:]\s*(saga|collection|trilogie|intégrale|integrale|la saga|films)\s*$/i, '')
        .replace(/\s+(saga|collection|trilogie)$/i, '')
        .trim();
      if (!nom) nom = String(nomCollection).trim();
      return '#' + nom;
    },

    /**
     * Construit les #Tags automatiques depuis la réponse TMDB + détails (saga/collection, genres, décennie, origine, note)
     */
    construireTagsDepuisTmdb: function (hit, details, anneeFinale) {
      const tags = [];
      function ajouter(t) {
        if (t && tags.indexOf(t) === -1) tags.push(t);
      }

      // 1. Saga / Collection officielle TMDB (pour les films)
      if (details && details.belongs_to_collection && details.belongs_to_collection.name) {
        ajouter(MoteurTmdb.formaterTagSaga(details.belongs_to_collection.name));
      }

      // 2. Décennie
      const tagDec = MoteurTmdb.calculerTagDecennie(anneeFinale);
      if (tagDec) ajouter(tagDec);

      // 3. Genres (jusqu'à 3)
      const genres = (details && Array.isArray(details.genres) && details.genres.length > 0)
        ? details.genres.map(function (g) { return g.id; })
        : (Array.isArray(hit && hit.genre_ids) ? hit.genre_ids : []);
      for (let i = 0; i < genres.length && i < 3; i++) {
        const tagGenre = GENRES_TMDB[genres[i]];
        if (tagGenre) ajouter(tagGenre);
      }

      // 4. Pays d'origine principal
      const pays = (details && Array.isArray(details.origin_country) && details.origin_country.length > 0)
        ? details.origin_country
        : (Array.isArray(hit && hit.origin_country) ? hit.origin_country : []);
      if (pays.length > 0 && PAYS_TAGS[pays[0]]) {
        ajouter(PAYS_TAGS[pays[0]]);
      } else if (details && Array.isArray(details.production_countries) && details.production_countries.length > 0) {
        const codeIso = details.production_countries[0].iso_3166_1;
        if (PAYS_TAGS[codeIso]) ajouter(PAYS_TAGS[codeIso]);
      }

      // 5. Tags pertinents selon la note et l'ancienneté
      const note = Number((details && details.vote_average) || (hit && hit.vote_average) || 0);
      const votes = Number((details && details.vote_count) || (hit && hit.vote_count) || 0);
      const anInt = parseInt(anneeFinale, 10) || 0;

      if (note >= 7.8 && votes >= 250) {
        ajouter('#Incontournable');
      }
      if (anInt > 0 && anInt < 1995 && note >= 7.0) {
        ajouter('#Culte');
      }

      return tags;
    },

    attendre: function (ms) {
      return new Promise(function (resoudre) {
        setTimeout(resoudre, ms);
      });
    },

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

    genererVariantesRequete: function (requeteInitiale) {
      const variantes = [];
      function ajouter(val) {
        const p = String(val || '').replace(/\s+/g, ' ').trim();
        if (p.length >= 2 && variantes.indexOf(p) === -1) variantes.push(p);
      }
      const base = MoteurTmdb.nettoyerTexteTitre(requeteInitiale);
      ajouter(base);
      if (/['’]s\s+\w+s$/i.test(base)) ajouter(base.replace(/s$/i, ''));
      if (base.indexOf(' : ') !== -1) ajouter(base.split(' : ')[0]);
      if (base.indexOf(' - ') !== -1) ajouter(base.split(' - ')[0]);
      if (/['’]/.test(base)) ajouter(base.replace(/['’]+/g, ' '));
      return variantes;
    },

    retirerArticleInitial: function (cle) {
      return String(cle || '').replace(/^(?:le|la|les|l|un|une|des|the|a|an)\s+/i, '').trim();
    },

    extraireMotsSignificatifs: function (cle) {
      return String(cle || '')
        .split(' ')
        .filter(function (m) { return m.length >= 2 || /^\d+$/.test(m); });
    },

    /**
     * Évalue STRICTEMENT un candidat TMDB : ne suppose jamais.
     * Retourne -1 si la correspondance n'est pas fiable (écart d'année > 1 an ou titre approximatif).
     */
    evaluerCandidatStrict: function (r, analyse, cleCible) {
      if (!cleCible) return -1;

      const anneeCible = parseInt(analyse.annee, 10) || 0;
      const dateStr = r.release_date || r.first_air_date || '';
      const anRes = parseInt(dateStr.slice(0, 4), 10) || 0;

      // 1. Si une année figure dans ton nom de fichier, TMDB DOIT correspondre à ±1 an près
      if (anneeCible > 0) {
        if (!anRes || Math.abs(anneeCible - anRes) > 1) {
          return -1;
        }
      }

      const rayonMin = MoteurTmdb.normaliserCle(analyse.rayonLogique);
      const estRayonPerso = (rayonMin === 'vhs' || rayonMin === 'television');

      // Dans VHS / Télévision, on refuse toute recherche automatique sur un mot trop court sans année
      if (estRayonPerso && !anneeCible && cleCible.length < 5) {
        return -1;
      }

      const cibleSansArt = MoteurTmdb.retirerArticleInitial(cleCible);
      const motsCibles = MoteurTmdb.extraireMotsSignificatifs(cleCible);
      const numsCibles = (cleCible.match(/\b\d+\b/g) || []).join(',');

      const titresCandidats = [r.title, r.name, r.original_title, r.original_name]
        .map(MoteurTmdb.normaliserCle)
        .filter(Boolean);

      let meilleurScoreTitre = -1;

      for (let t = 0; t < titresCandidats.length; t++) {
        const tc = titresCandidats[t];
        const tcSansArt = MoteurTmdb.retirerArticleInitial(tc);

        // Cas A : Correspondance exacte du titre (ou exacte hors article initial sur titre >= 4 lettres)
        if (tc === cleCible || (cibleSansArt.length >= 4 && tcSansArt === cibleSansArt)) {
          meilleurScoreTitre = Math.max(meilleurScoreTitre, 100);
          continue;
        }

        // Dans les rayons VHS et Télévision, on exige uniquement une correspondance exacte en automatique
        if (estRayonPerso) {
          continue;
        }

        // Cas B : Correspondance multi-mots encadrée (interdite sur un titre d'un seul mot)
        const motsTc = MoteurTmdb.extraireMotsSignificatifs(tc);
        if (motsCibles.length < 2 || motsTc.length < 2) {
          continue;
        }

        // Si un numéro de suite diffère (ex: Rocky 2 vs Rocky 3), rejet immédiat
        const numsTc = (tc.match(/\b\d+\b/g) || []).join(',');
        if (numsCibles !== numsTc) {
          continue;
        }

        let communs = 0;
        for (let m = 0; m < motsCibles.length; m++) {
          if (motsTc.indexOf(motsCibles[m]) !== -1) {
            communs++;
          }
        }

        const ratioCible = communs / motsCibles.length;
        const ratioTc = communs / motsTc.length;

        if (anneeCible > 0) {
          // Année déjà confirmée à ±1 an : au moins 80 % des mots du fichier + cohérence du titre TMDB
          if (ratioCible >= 0.85 && (ratioTc >= 0.55 || tc.indexOf(cleCible) === 0)) {
            meilleurScoreTitre = Math.max(meilleurScoreTitre, 78);
          }
        } else {
          // Sans année dans le fichier : quasi-identité exigée dans les DEUX sens (>= 85 %)
          if (ratioCible >= 0.85 && ratioTc >= 0.85) {
            meilleurScoreTitre = Math.max(meilleurScoreTitre, 82);
          }
        }
      }

      if (meilleurScoreTitre < 75) {
        return -1;
      }

      let scoreTotal = meilleurScoreTitre;
      if (anneeCible && anRes) {
        scoreTotal += (anneeCible === anRes) ? 25 : 15;
      }
      if (r.poster_path) scoreTotal += 10;
      scoreTotal += Math.min(8, Math.log10((Number(r.popularity) || 1) + 1) * 2.5);

      return scoreTotal;
    },

    choisirMeilleurResultat: function (listeResultats, analyse, requeteCible, mediaTypeDefaut) {
      if (!Array.isArray(listeResultats) || listeResultats.length === 0) return null;

      const cleCible = MoteurTmdb.normaliserCle(requeteCible);
      let meilleur = null;
      let meilleurScore = -1;

      for (let i = 0; i < Math.min(12, listeResultats.length); i++) {
        const r = listeResultats[i];
        const mType = r.media_type || mediaTypeDefaut;
        if (mType !== 'movie' && mType !== 'tv') continue;

        const score = MoteurTmdb.evaluerCandidatStrict(r, analyse, cleCible);
        if (score < 0) continue;

        const scoreAvecOrdre = score + (12 - i) * 0.5;
        if (scoreAvecOrdre > meilleurScore) {
          meilleurScore = scoreAvecOrdre;
          meilleur = { hit: r, mediaType: mType };
        }
      }
      return meilleur;
    },

    recupererDetailsEtRealisateur: async function (cleApi, mediaType, tmdbId) {
      let details = null;
      let realisateur = '';
      try {
        if (mediaType === 'movie') {
          details = await MoteurTmdb.requeteTmdb(cleApi, '/movie/' + tmdbId, { append_to_response: 'credits' });
          if (details && details.credits && Array.isArray(details.credits.crew)) {
            const dir = details.credits.crew.find(function (p) { return p.job === 'Director'; });
            if (dir && dir.name) realisateur = dir.name;
          }
        } else if (mediaType === 'tv') {
          details = await MoteurTmdb.requeteTmdb(cleApi, '/tv/' + tmdbId);
          if (details && Array.isArray(details.created_by) && details.created_by.length > 0) {
            realisateur = details.created_by.map(function (c) { return c.name; }).slice(0, 2).join(', ');
          }
        }
      } catch (e) {
        // Repli silencieux
      }
      return { details: details, realisateur: realisateur };
    },

    /**
     * Recherche automatique STRICTE : si TMDB n'a pas de correspondance sûre, garde le titre local sans pochette
     */
    rechercherMedia: async function (cleApi, video) {
      const analyse = MoteurTmdb.analyserMedia(video);
      const requeteDepart = (analyse.titreRequete || '').trim();
      if (!requeteDepart) return null;

      const cleCache =
        analyse.rayonLogique + '|' +
        analyse.ordreRecherche.join(',') + '|' +
        MoteurTmdb.normaliserCle(requeteDepart) + '|' +
        analyse.annee;

      if (MoteurTmdb.cacheRecherche[cleCache] !== undefined) {
        const modele = MoteurTmdb.cacheRecherche[cleCache];
        return Object.assign({}, modele, {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier
        });
      }

      const variantes = MoteurTmdb.genererVariantesRequete(requeteDepart);
      let candidatRetenu = null;

      for (let v = 0; v < variantes.length && !candidatRetenu; v++) {
        const q = variantes[v];
        const tousResultats = [];

        for (let i = 0; i < analyse.ordreRecherche.length; i++) {
          const mType = analyse.ordreRecherche[i];
          const data = await MoteurTmdb.requeteTmdb(cleApi, '/search/' + mType, { query: q });

          if (Array.isArray(data.results)) {
            data.results.forEach(function (item) {
              tousResultats.push(Object.assign({}, item, { media_type: mType }));
            });
          }

          const test = MoteurTmdb.choisirMeilleurResultat(tousResultats, analyse, q, mType);
          if (test && test.hit && test.hit.poster_path) {
            candidatRetenu = test;
            break;
          }
        }

        if (!candidatRetenu && tousResultats.length > 0) {
          candidatRetenu = MoteurTmdb.choisirMeilleurResultat(tousResultats, analyse, q, analyse.ordreRecherche[0]);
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

        const infosCompletes = await MoteurTmdb.recupererDetailsEtRealisateur(cleApi, mType, hit.id);
        const realisateur = analyse.realisateur || infosCompletes.realisateur;
        const tags = MoteurTmdb.construireTagsDepuisTmdb(hit, infosCompletes.details, anneeOfficielle);

        resultat = {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          titreNormalise: titreOfficiel,
          annee: anneeOfficielle,
          realisateur: realisateur,
          afficheUrl: afficheUrl,
          typeMedia: MoteurTmdb.encoderTypeEtTags(analyse.rayonLogique, tags),
          tmdbId: 'STRICT_' + mType + '_' + String(hit.id)
        };
      } else {
        // Aucune supposition : on conserve exactement les infos locales sans affiche erronée
        const tagsSecours = [];
        const decSecours = MoteurTmdb.calculerTagDecennie(analyse.annee);
        if (decSecours) tagsSecours.push(decSecours);
        resultat = {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          titreNormalise: analyse.titreRequete || video.titreAffiche || video.nomFichier,
          annee: analyse.annee,
          realisateur: analyse.realisateur,
          afficheUrl: '',
          typeMedia: MoteurTmdb.encoderTypeEtTags(analyse.rayonLogique, tagsSecours),
          tmdbId: 'STRICT_AUCUN'
        };
      }

      MoteurTmdb.cacheRecherche[cleCache] = resultat;
      return resultat;
    },

    /**
     * Recherche manuelle multi-résultats : renvoie jusqu'à 12 pochettes au choix sans filtrage bloquant
     */
    rechercherCandidatsManuels: async function (cleApi, requete) {
      const q = String(requete || '').trim();
      if (!q) return [];

      const data = await MoteurTmdb.requeteTmdb(cleApi, '/search/multi', { query: q });
      const bruts = Array.isArray(data && data.results) ? data.results : [];
      const candidats = [];

      for (let i = 0; i < bruts.length && candidats.length < 12; i++) {
        const r = bruts[i];
        if (r.media_type !== 'movie' && r.media_type !== 'tv') continue;
        const dateSortie = r.release_date || r.first_air_date || '';
        candidats.push({
          tmdbId: String(r.id),
          mediaType: r.media_type,
          libelleType: r.media_type === 'tv' ? 'Série / Animé' : 'Film',
          titre: r.title || r.name || q,
          annee: dateSortie ? dateSortie.slice(0, 4) : '',
          afficheUrl: r.poster_path ? (IMAGE_BASE + r.poster_path) : '',
          hitBrut: r
        });
      }
      return candidats;
    },

    /**
     * Construit une fiche verrouillée (MANUEL_) à partir d'une pochette choisie par l'utilisateur
     */
    construireFicheManuelleTmdb: async function (cleApi, rayonExact, candidat) {
      const infosCompletes = await MoteurTmdb.recupererDetailsEtRealisateur(cleApi, candidat.mediaType, candidat.tmdbId);
      const tags = MoteurTmdb.construireTagsDepuisTmdb(candidat.hitBrut || {}, infosCompletes.details, candidat.annee);
      return {
        titreNormalise: candidat.titre,
        annee: candidat.annee || '',
        realisateur: infosCompletes.realisateur || '',
        afficheUrl: candidat.afficheUrl || '',
        typeMedia: MoteurTmdb.encoderTypeEtTags(rayonExact, tags),
        tmdbId: 'MANUEL_' + candidat.mediaType + '_' + candidat.tmdbId
      };
    },

    estVerrouilleManuel: function (video) {
      return String((video && video.tmdbId) || '').indexOf('MANUEL_') === 0;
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

      MoteurTmdb.cacheRecherche = {};
      const catalogueComplet = App.etat.catalogue || [];
      if (catalogueComplet.length === 0) {
        App.notifier('Ton catalogue est vide. Lance d’abord un scan.', 'alerte');
        return;
      }

      // Regroupement strict par niveau 2 (les boîtiers modifiés manuellement sont protégés)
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
            verrouilleManuel: false,
            doitTraiter: false
          };
          listeGroupes.push(mapGroupes[cleG]);
        }

        mapGroupes[cleG].videos.push(v);
        if (MoteurTmdb.estVerrouilleManuel(v)) {
          mapGroupes[cleG].verrouilleManuel = true;
        }
        // Toute fiche qui n'est pas encore passée par le mode STRICT_ (dont les anciennes suppositions) sera nettoyée
        if (String(v.tmdbId || '').indexOf('STRICT_') !== 0 && !MoteurTmdb.estVerrouilleManuel(v)) {
          mapGroupes[cleG].doitTraiter = true;
        }
      }

      let groupesATraiter = listeGroupes.filter(function (g) {
        return !g.verrouilleManuel && g.doitTraiter;
      });

      if (groupesATraiter.length === 0) {
        const toutRefaire = await App.demanderConfirmation({
          titre: '🎬 RE-VÉRIFIER LE CATALOGUE EN MODE STRICT ?',
          texte: 'Toutes tes K7 ont déjà été vérifiées sans supposition. Veux-tu relancer la vérification TMDB ? (Tes pochettes modifiées manuellement resteront intactes).',
          libelleConfirmer: 'Oui, re-vérifier',
          classeBouton: 'btn-primaire'
        });
        if (!toutRefaire) return;
        groupesATraiter = listeGroupes.filter(function (g) { return !g.verrouilleManuel; });
      }

      if (groupesATraiter.length === 0) {
        App.notifier('Toutes tes fiches sont verrouillées manuellement.', 'info');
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
            'Vérification stricte — Boîtier ' + (g + 1) + ' / ' + groupesATraiter.length,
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
            // Poursuite sur le boîtier suivant en cas d'erreur ponctuelle
          }

          await MoteurTmdb.attendre(90);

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

        App.notifier('Vérification stricte terminée (' + totalFichiersMaj + ' fichiers mis à jour) !', 'succes');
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
