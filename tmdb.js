/**
 * MOTEUR TMDB & NORMALISATION DES MÉDIAS (FILMS, SÉRIES, OAV, ANIMÉS, DOSSIERS MIXTES)
 */
(function () {
  const BASE_URL = 'https://api.themoviedb.org/3';
  const IMAGE_BASE = 'https://image.tmdb.org/t/p/w342';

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

    /**
     * Analyse un média pour en extraire titre nettoyé, année, réalisateur éventuel et type probable
     */
    analyserMedia: function (video) {
      const categorie = String(video.categorie || '').toLowerCase();
      const sousDossier = String(video.sousDossier || '');
      const chemin = String(video.cheminRelatifDisque || video.cheminRelatifTel || video.nomFichier || '');
      const nomBrut = String(video.nomFichier || '').replace(/\.[a-zA-Z0-9]{2,4}$/, '');

      // Détection de série / épisode
      const matchEpisode = nomBrut.match(/^(.*?)[.\s_-]*(?:s\d{1,2}\s*e\d{1,2}|\d{1,2}x\d{1,2}|ep\.?\s*\d{1,3})/i);
      const matchSaisonDossier = sousDossier.match(/(?:saison|season|s)\s*\d{1,2}/i);
      const estSerie = Boolean(
        matchEpisode ||
        matchSaisonDossier ||
        categorie.indexOf('serie') !== -1 ||
        categorie.indexOf('série') !== -1
      );

      // Détection animé / OAV / manga
      const estAnime = (
        categorie.indexOf('anim') !== -1 ||
        categorie.indexOf('oav') !== -1 ||
        categorie.indexOf('ova') !== -1 ||
        categorie.indexOf('manga') !== -1 ||
        /\b(oav|ova)\b/i.test(chemin)
      );

      // Format films : "année - titre (réalisateur)"
      let annee = '';
      let realisateur = '';
      let texteBase = nomBrut;

      const matchReal = texteBase.match(/\(([^()]{2,60})\)\s*$/);
      if (matchReal) {
        const candidat = matchReal[1].trim();
        if (!/^(19|20)\d{2}$/.test(candidat) && !/vf|vostfr|multi|hd|1080p|720p|bluray|dvdrip|x264|x265|proper|remux/i.test(candidat)) {
          realisateur = candidat;
        }
        texteBase = texteBase.slice(0, matchReal.index).trim();
      }

      const matchAnneeDebut = texteBase.match(/^\s*((?:19|20)\d{2})\s*[-–—._]\s*(.+)$/);
      if (matchAnneeDebut) {
        annee = matchAnneeDebut[1];
        texteBase = matchAnneeDebut[2].trim();
      } else {
        const matchAnneeFin = texteBase.match(/\b((?:19|20)\d{2})\s*$/);
        if (matchAnneeFin) {
          annee = matchAnneeFin[1];
          texteBase = texteBase.replace(matchAnneeFin[0], '').trim();
        }
      }

      let titreRequete = texteBase;
      if (estSerie) {
        if (matchEpisode && matchEpisode[1]) {
          titreRequete = matchEpisode[1];
        } else if (sousDossier) {
          const premierSegment = sousDossier.split('/')[0].replace(/(?:saison|season|s)\s*\d{1,2}/i, '').trim();
          if (premierSegment.length >= 2) {
            titreRequete = premierSegment;
          }
        }
      }

      titreRequete = titreRequete
        .replace(/[._]+/g, ' ')
        .replace(/\b(1080p|720p|2160p|4k|bluray|brrip|bdrip|dvdrip|webrip|web-dl|hdrip|x264|x265|hevc|aac|ac3|dts|multi|truefrench|vff|vf|vostfr|remux|proper|repack)\b/gi, ' ')
        .replace(/[-–—]+$/g, '')
        .replace(/\s+/g, ' ')
        .trim();

      const typeMedia = estAnime ? (estSerie ? 'Animé Série' : 'Animé / OAV') : (estSerie ? 'Série' : 'Film');
      const ordreRecherche = estSerie ? ['tv', 'movie'] : ['movie', 'tv'];

      return {
        titreRequete: titreRequete || video.titreAffiche || nomBrut,
        annee: annee,
        realisateur: realisateur,
        typeMedia: typeMedia,
        ordreRecherche: ordreRecherche
      };
    },

    requeteTmdb: async function (cleApi, chemin, params) {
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
      if (!res.ok) {
        throw new Error('TMDB ' + res.status);
      }
      return await res.json();
    },

    recupererRealisateur: async function (cleApi, mediaType, tmdbId) {
      try {
        const credits = await MoteurTmdb.requeteTmdb(cleApi, '/' + mediaType + '/' + tmdbId + '/credits');
        if (mediaType === 'movie' && Array.isArray(credits.crew)) {
          const dir = credits.crew.find(function (p) { return p.job === 'Director'; });
          if (dir && dir.name) return dir.name;
        }
        if (mediaType === 'tv') {
          const details = await MoteurTmdb.requeteTmdb(cleApi, '/tv/' + tmdbId);
          if (Array.isArray(details.created_by) && details.created_by.length > 0) {
            return details.created_by.map(function (c) { return c.name; }).slice(0, 2).join(', ');
          }
        }
      } catch (e) {
        // Repli silencieux si les crédits sont indisponibles
      }
      return '';
    },

    rechercherMedia: async function (cleApi, video, forcerTitre) {
      const analyse = MoteurTmdb.analyserMedia(video);
      const requete = (forcerTitre || analyse.titreRequete || '').trim();
      if (!requete) return null;

      const cleCache = analyse.ordreRecherche.join(',') + '|' + requete.toLowerCase() + '|' + analyse.annee;
      if (MoteurTmdb.cacheRecherche[cleCache] !== undefined) {
        return MoteurTmdb.cacheRecherche[cleCache];
      }

      let resultat = null;

      for (let i = 0; i < analyse.ordreRecherche.length; i++) {
        const mediaType = analyse.ordreRecherche[i];
        const params = { query: requete };
        if (mediaType === 'movie' && analyse.annee) {
          params.primary_release_year = analyse.annee;
        } else if (mediaType === 'tv' && analyse.annee) {
          params.first_air_date_year = analyse.annee;
        }

        let data = await MoteurTmdb.requeteTmdb(cleApi, '/search/' + mediaType, params);
        if ((!data.results || data.results.length === 0) && params.primary_release_year) {
          delete params.primary_release_year;
          data = await MoteurTmdb.requeteTmdb(cleApi, '/search/' + mediaType, params);
        }
        if ((!data.results || data.results.length === 0) && params.first_air_date_year) {
          delete params.first_air_date_year;
          data = await MoteurTmdb.requeteTmdb(cleApi, '/search/' + mediaType, params);
        }

        if (data.results && data.results.length > 0) {
          const hit = data.results[0];
          const titreOfficiel = hit.title || hit.name || requete;
          const dateSortie = hit.release_date || hit.first_air_date || '';
          const anneeOfficielle = dateSortie ? dateSortie.slice(0, 4) : analyse.annee;
          const afficheUrl = hit.poster_path ? (IMAGE_BASE + hit.poster_path) : '';

          let realisateur = analyse.realisateur;
          if (!realisateur) {
            realisateur = await MoteurTmdb.recupererRealisateur(cleApi, mediaType, hit.id);
          }

          resultat = {
            idVideo: video.idVideo,
            cleFichier: video.cleFichier,
            titreNormalise: titreOfficiel,
            annee: anneeOfficielle,
            realisateur: realisateur,
            afficheUrl: afficheUrl,
            typeMedia: analyse.typeMedia,
            tmdbId: String(hit.id)
          };
          break;
        }
      }

      if (!resultat) {
        resultat = {
          idVideo: video.idVideo,
          cleFichier: video.cleFichier,
          titreNormalise: analyse.titreRequete || video.titreAffiche || video.nomFichier,
          annee: analyse.annee,
          realisateur: analyse.realisateur,
          afficheUrl: '',
          typeMedia: analyse.typeMedia,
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

      const aEnrichir = (App.etat.catalogue || []).filter(function (v) {
        return !v.tmdbId && !v.afficheUrl;
      });

      if (aEnrichir.length === 0) {
        App.notifier('Toutes les fiches du catalogue ont déjà leurs infos TMDB !', 'succes');
        return;
      }

      MoteurTmdb.enCours = true;
      MoteurTmdb.annulationDemandee = false;
      const tailleLot = 25;
      let totalTraites = 0;

      try {
        for (let i = 0; i < aEnrichir.length; i += tailleLot) {
          if (MoteurTmdb.annulationDemandee) break;

          const lot = aEnrichir.slice(i, i + tailleLot);
          const misesAJour = [];

          for (let j = 0; j < lot.length; j++) {
            if (MoteurTmdb.annulationDemandee) break;
            const video = lot[j];
            const pct = Math.round(((i + j) / aEnrichir.length) * 100);
            MoteurTmdb.afficherProgression(
              true,
              'Recherche TMDB (' + (i + j + 1) + ' / ' + aEnrichir.length + ')',
              pct,
              video.titreAffiche || video.nomFichier
            );

            try {
              const res = await MoteurTmdb.rechercherMedia(cleApi, video);
              if (res) misesAJour.push(res);
            } catch (e) {
              // On continue sur les autres titres en cas d'erreur ponctuelle
            }
          }

          if (misesAJour.length > 0) {
            MoteurTmdb.afficherProgression(
              true,
              'Enregistrement dans Google Sheets…',
              Math.round(((i + lot.length) / aEnrichir.length) * 100),
              misesAJour.length + ' fiche(s) sauvegardée(s)'
            );
            await App.appelerApi('MAJ_TMDB_LOT', { misesAJour: misesAJour });
            totalTraites += misesAJour.length;
          }
        }

        App.notifier(totalTraites + ' fiche(s) enrichie(s) avec TMDB !', 'succes');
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
