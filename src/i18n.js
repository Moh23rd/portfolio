// Site copy for English, French and Japanese.
// Every visible string and label lives here so each language stays in step.

export const LANG_STORAGE_KEY = 'moh23rd-lang';

export const LANGS = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'fr', label: 'FR', name: 'Français' },
  { code: 'ja', label: '日本語', name: 'Japanese' },
];

export const STRINGS = {
  en: {
    meta: {
      title: 'MOH23RD — I build pretty much anything fun',
      description:
        'The personal site of Moh23rd: I build pretty much anything fun with CSS, Flutter, JavaScript and Kotlin. Projects: Melo, Sixfold, EXIFolio and Phonokeep.',
      ogLocale: 'en_US',
      imageAlt:
        'MOH in big cream bubble letters on red, under the MOH23RD brand pill, with the tagline: I build pretty much anything fun, and a torn cream edge at the bottom.',
    },
    langLabel: 'Language',
    skip: 'Skip to content',
    update: {
      ready: "A new version is ready.",
      refresh: "Refresh",
    },
    nav: {
      sections: 'Sections',
      about: 'About',
      favourites: 'Favourites',
      work: 'Projects',
      contact: 'Contact',
    },
    hero: {
      brandAria: 'MOH23RD on GitHub (opens in a new tab)',
      portfolio: 'Portfolio',
      scrollAria: 'Scroll to about',
      kicker: 'Hey',
      kickerName: "I'm Moh23rd",
      taglineBefore: 'I build pretty much ',
      taglineHighlight: 'anything fun',
      taglineAfter: '',
      building: 'Currently building',
      seeProjects: 'See projects',
      sayHi: 'Say hi',
    },
    about: {
      kicker: 'About',
      poster: 'ABOUT',
      posterLabel: 'About',
      lead: "I'm Moh23rd. I build pretty much anything fun with {stack}. I care a lot about clean UI/UX, and right now I'm building {building}.",
      stack: 'CSS, Flutter, JavaScript and Kotlin',
      buildingLabel: 'Currently building',
      buildWithLabel: 'I build with',
      hobbiesLabel: 'Hobbies',
      hobbies: {
        photography: 'Photography',
        soccer: 'Soccer',
        reading: 'Reading',
        coding: 'Coding',
        music: 'Music',
        podcasts: 'Podcasts',
      },
    },
    ticker: {
      building: 'Currently building — {building}',
    },
    favourites: {
      kicker: 'Favourites',
      muted: 'Books, games & anime',
      poster: 'FAVS',
      posterLabel: 'Favourites',
      bookKicker: 'Book series',
      gameKicker: 'Game',
      animeKicker: 'Anime',
      bookTag: 'Favourite book series',
      bookBy: 'by Cassandra Clare',
      gameTag: 'Favourite game',
      animeTag: 'Favourite anime',
      external: ' (official website, opens in a new tab)',
    },
    work: {
      kicker: 'Projects',
      listName: 'Projects by Moh23rd',
      muted: 'Four builds',
      poster: 'WORK',
      posterLabel: 'Work',
      projectLabel: 'Project',
      openSource: 'Open source',
      buildingMark: 'Currently building',
      version: 'Version {version}',
      expandAria: 'Expand {name} screenshot',
      liveAria: 'Live demo: {name} (opens in a new tab)',
      builtWith: 'Built with',
      live: 'Live demo',
      getApp: 'Get the app',
      getAppAria: 'Get the app: {name} for Android (opens in a new tab)',
      play: 'Play in browser',
      playAria: 'Play in browser: {name} (opens in a new tab)',
      source: 'Source on GitHub',
      sourceAria: 'Source on GitHub: {name} (opens in a new tab)',
      screenshot: 'Screenshot',
      escHint: 'Esc to close',
      closeAria: 'Close screenshot',
      viewProject: 'View project',
      viewProjectAria: 'View project: {name}',
      updates: {
        kicker: 'Latest updates',
        label: 'Latest project updates',
        updated: 'Updated {date}',
        newTab: '(opens in a new tab)',
      },
      projects: {
        melo: {
          tech: 'HTML, CSS and JavaScript',
          desc: 'A local-first music player for files on your own device.',
          alt: 'Melo Home screen in a phone frame, with My Supermix, My Mix 1, For you picks and the Sprinter mini player.',
        },
        sixfold: {
          tech: 'JavaScript and CSS',
          desc: 'Six offline puzzle games in one pocket arcade.',
          alt: 'Sixfold home screen in a phone frame, with the title “Six games. No filler.”, six numbered game buttons in colour and the Daily Sixfold Minesweeper card.',
        },
        exifolio: {
          tech: 'Flutter',
          desc: 'An Android app that turns photos into paper frames and removes photo data from copies.',
          alt: 'EXIFolio Adaptive editor in a phone frame, with a bokeh bird photo as an Instax print, template choices and the bottom toolbar.',
        },
        phonokeep: {
          tech: 'Kotlin, Jetpack Compose and Media3',
          desc: 'A calm, local music player for the audio files on your Android phone.',
          alt: 'Phonokeep Home screen in a phone frame, with Top Picks, Recommended for You, Recently Played, a floating mini player and the Home, Explore and Library tabs.',
        },
      },
    },
    projectPage: {
      brandAria: 'MOH23RD — home',
      breadcrumbAria: 'Breadcrumb',
      back: 'All projects',
      projectLabel: 'Project {n}',
      overviewKicker: 'Overview',
      overviewTitle: 'About {name}',
      highlightsLabel: 'Highlights',
      factsKicker: 'Details',
      downloadTitle: 'Download',
      facts: {
        builtWith: 'Built with',
        platform: 'Platform',
        requires: 'Requires',
        type: 'Type',
        status: 'Status',
        license: 'License',
      },
      platforms: {
        'Web browser': 'Web browser',
        'Web browser and Android APK': 'Web browser and Android APK',
        Android: 'Android',
      },
      categories: {
        MultimediaApplication: 'Multimedia app',
        GameApplication: 'Game',
      },
      moreKicker: 'More projects',
      moreTitle: 'Keep exploring',
      projects: {
        melo: {
          title: 'Melo — local-first music player · MOH23RD',
          description:
            'Melo is a local-first music player for files on your own device. It runs in the browser and is built with HTML, CSS and JavaScript.',
          imageAlt:
            'Red preview card with the word Melo in cream, a short project line and a phone screenshot of the Melo music player.',
          outcome:
            "Plays your own music files in the browser and keeps your library on your device.",
          summary:
            'Melo is a local-first music player for files on your own device. It plays your music in the browser with HTML, CSS and JavaScript, installs like an app, and opens offline. There are no accounts, no uploads and no tracking; your songs and library data stay on your device.',
          highlights: [
            'Plays music files from your own device',
            'Installs like an app from the browser and opens offline',
            'No account, no uploads and no tracking',
            'Supermix, smart mixes, crossfade, lyrics, queue, sleep timer and listening stats',
            'Backup and restore your settings, playlists, favourites and history',
            'Open source code on GitHub',
          ],
        },
        sixfold: {
          title: 'Sixfold — six offline puzzle games · MOH23RD',
          description:
            'Sixfold packs six offline puzzle games into one pocket arcade. It runs in a web browser and as an Android APK, and is built with JavaScript and CSS.',
          imageAlt:
            'Green preview card with the word Sixfold in ink, a short project line and a phone screenshot of the Sixfold arcade.',
          outcome:
            "Gives you six quick puzzle games that work offline, at home or on the go.",
          summary:
            'Sixfold packs six offline puzzle games into one pocket arcade. It runs in a web browser and as an Android APK, and uses JavaScript and CSS. There are no accounts, no ads and no tracking, and the interface works in 12 languages.',
          highlights: [
            'Six offline puzzle games in one place',
            'Merge, Sudoku, Tic Tac Toe, Minesweeper, Water Sort and Fruit Merge',
            'Installable web app and Android APK, with local saves and offline play',
            'Daily challenge, Daily Gauntlet, streaks, badges and a local profile',
            'No accounts, no ads and no tracking, with 12 interface languages',
            'Open source code on GitHub',
          ],
        },
        exifolio: {
          title: 'EXIFolio — paper frames for your photos · MOH23RD',
          description:
            'EXIFolio turns photos into paper frames and removes photo data from copies. It is an Android app built with Flutter.',
          imageAlt:
            'Yellow preview card with the word EXIFolio in ink, a short project line and a phone screenshot of the EXIFolio photo editor.',
          outcome:
            "Turns photos into paper-style prints and removes photo data from shared copies.",
          summary:
            'EXIFolio turns photos into paper frames and removes photo data from copies. It is an Android app built with Flutter, with 17 frame designs and captions you can edit by hand. It has no account, no server, no ads and no analytics, and your photos never leave the phone.',
          highlights: [
            'Turns photos into paper frames in 17 designs',
            'Camera, lens, exposure, date and place set in type',
            'Remove photo data: a clean copy with pixels only',
            'Paper colours, blur, adaptive palettes, shapes and saved templates',
            'No account, no server, no ads and no analytics; photos never leave the phone',
            'Android app built with Flutter',
          ],
          download: {
            note: 'Requires Android 7.0+. EXIFolio.apk fits every phone. The smaller APKs match one processor type each.',
            labels: {
              universal: 'All phones',
              arm64: 'Most phones',
              arm32: 'Older 32-bit phones',
              x86_64: 'x86_64',
            },
          },
        },
        phonokeep: {
          title: 'Phonokeep — calm offline music player · MOH23RD',
          description:
            'Phonokeep is a calm, local music player for Android. It plays the audio files on your phone and keeps playlists, likes, lyrics and stats on the device.',
          imageAlt:
            'Red preview card with the word Phonokeep in cream, a short project line and a phone screenshot of the Phonokeep home screen.',
          outcome:
            'Turns the audio files on your Android phone into a calm, private music library that works offline.',
          summary:
            'Phonokeep is a calm, local music player for Android. It plays the audio files on your phone, keeps your library, lyrics and stats on the device, and works fully offline. There are no accounts, no ads and no tracking; the only network use is the app updater. It is built with Kotlin, Jetpack Compose and Media3.',
          highlights: [
            'Plays the music files on your phone, fully offline',
            'Smart playlists, equaliser, crossfade and synced lyrics',
            'Backup and restore your library, likes, lyrics and stats to a JSON file',
            'Home screen widget and Quick Settings tiles',
            '15 languages, with a language picker in the app',
            'Open source Android app built with Kotlin and Jetpack Compose',
          ],
          download: {
            note: 'Requires Android 13+. Use the standard APK on Android 14 and newer and the compat APK on Android 13. arm64-v8a is for most phones; armeabi-v7a is for older 32-bit phones.',
            labels: {
              android14Arm64: 'Android 14+ · arm64-v8a',
              android14Arm32: 'Android 14+ · armeabi-v7a (32-bit)',
              android13Arm64: 'Android 13 compat · arm64-v8a',
              android13Arm32: 'Android 13 compat · armeabi-v7a (32-bit)',
            },
          },
        },
      },
    },
    contact: {
      kicker: 'Contact',
      sayHello: 'Say hello',
      poster: 'SAY HI',
      posterLabel: 'Say hi',
      email: 'Email',
      copy: {
        idleAria: 'Copy email address',
        copiedAria: 'Email address copied',
        failedAria: 'Copy failed: could not copy the email address',
        idle: 'Copy email',
        copied: 'Copied',
        failed: 'Copy failed',
        copiedStatus: '{email} copied to the clipboard',
        failedStatus: 'Could not copy the email address',
      },
      share: {
        idleAria: 'Share this page',
        sharedAria: 'Page link shared',
        copiedAria: 'Page link copied',
        failedAria: 'Copy failed: could not copy the page link',
        idle: 'Share',
        shared: 'Shared',
        copied: 'Link copied',
        failed: 'Copy failed',
        sharedStatus: 'Page link shared',
        copiedStatus: 'Page link copied to the clipboard',
        failedStatus: 'Could not copy the page link',
        sheetTitle: 'MOH23RD — I build pretty much anything fun',
      },
      motion: {
        label: "Reduce motion",
        on: "On",
        off: "Off",
      },
      saveContact: 'Save contact',
      socialAria: '{name} {handle} (opens in a new tab)',
      footer: {
        portfolio: 'Portfolio',
        builtForFun: 'Built for fun',
        source: 'Source',
        updated: 'Updated {date}',
        backToTop: 'Back to top',
      },
    },
  },

  fr: {
    meta: {
      title: 'MOH23RD — Je crée à peu près tout ce qui est fun',
      description:
        'Le site personnel de Moh23rd : je crée à peu près tout ce qui est fun avec CSS, Flutter, JavaScript et Kotlin. Projets : Melo, Sixfold, EXIFolio et Phonokeep.',
      ogLocale: 'fr_FR',
      imageAlt:
        'MOH en grandes lettres crème sur fond rouge, sous la pastille MOH23RD, avec la phrase « Je crée à peu près tout ce qui est fun » et une bande crème déchirée en bas.',
    },
    langLabel: 'Langue',
    skip: 'Aller au contenu',
    update: {
      ready: "Une nouvelle version est prête.",
      refresh: "Actualiser",
    },
    nav: {
      sections: 'Sections',
      about: 'À propos',
      favourites: 'Favoris',
      work: 'Projets',
      contact: 'Contact',
    },
    hero: {
      brandAria: "MOH23RD sur GitHub (s'ouvre dans un nouvel onglet)",
      portfolio: 'Portfolio',
      scrollAria: 'Défiler vers À propos',
      kicker: 'Salut',
      kickerName: 'Je suis Moh23rd',
      taglineBefore: 'Je crée à peu près ',
      taglineHighlight: 'tout ce qui est fun',
      taglineAfter: '',
      building: 'En ce moment :',
      seeProjects: 'Voir les projets',
      sayHi: 'Dire bonjour',
    },
    about: {
      kicker: 'À propos',
      poster: 'À PROPOS',
      posterLabel: 'À propos',
      lead: "Je suis Moh23rd. Je crée à peu près tout ce qui est fun avec {stack}. J'accorde beaucoup d'importance à des interfaces claires et à une expérience utilisateur soignée, et en ce moment, je construis {building}.",
      stack: 'CSS, Flutter, JavaScript et Kotlin',
      buildingLabel: 'En cours de création',
      buildWithLabel: 'Je crée avec',
      hobbiesLabel: 'Loisirs',
      hobbies: {
        photography: 'Photographie',
        soccer: 'Football',
        reading: 'Lecture',
        coding: 'Code',
        music: 'Musique',
        podcasts: 'Podcasts',
      },
    },
    ticker: {
      building: 'En ce moment — {building}',
    },
    favourites: {
      kicker: 'Favoris',
      muted: 'Livres, jeux et animés',
      poster: 'FAVORIS',
      posterLabel: 'Favoris',
      bookKicker: 'Série de livres',
      gameKicker: 'Jeu',
      animeKicker: 'Animé',
      bookTag: 'Série de livres préférée',
      bookBy: 'de Cassandra Clare',
      gameTag: 'Jeu préféré',
      animeTag: 'Animé préféré',
      external: " (site officiel, s'ouvre dans un nouvel onglet)",
    },
    work: {
      kicker: 'Projets',
      listName: 'Projets de Moh23rd',
      muted: 'Quatre créations',
      poster: 'PROJETS',
      posterLabel: 'Projets',
      projectLabel: 'Projet',
      openSource: 'Open source',
      buildingMark: 'En cours de création',
      version: 'Version {version}',
      expandAria: 'Agrandir la capture de {name}',
      liveAria: "Démo en ligne : {name} (s'ouvre dans un nouvel onglet)",
      builtWith: 'Créé avec',
      live: 'Démo en ligne',
      getApp: "Obtenir l'appli",
      getAppAria: "Obtenir l'appli : {name} pour Android (s'ouvre dans un nouvel onglet)",
      play: 'Jouer dans le navigateur',
      playAria: "Jouer dans le navigateur : {name} (s'ouvre dans un nouvel onglet)",
      source: 'Code source sur GitHub',
      sourceAria: "Code source sur GitHub : {name} (s'ouvre dans un nouvel onglet)",
      screenshot: "Capture d'écran",
      escHint: 'Échap pour fermer',
      closeAria: "Fermer la capture d'écran",
      viewProject: 'Voir le projet',
      viewProjectAria: 'Voir le projet : {name}',
      updates: {
        kicker: 'Dernières nouvelles',
        label: 'Dernières mises à jour des projets',
        updated: 'Mis à jour : {date}',
        newTab: "(s'ouvre dans un nouvel onglet)",
      },
      projects: {
        melo: {
          tech: 'HTML, CSS et JavaScript',
          desc: "Un lecteur de musique qui fonctionne d'abord en local, pour les fichiers de votre appareil.",
          alt: "Écran d'accueil de Melo dans un cadre de téléphone, avec My Supermix, My Mix 1, la sélection For you et le mini-lecteur Sprinter.",
        },
        sixfold: {
          tech: 'JavaScript et CSS',
          desc: 'Six jeux de réflexion hors ligne dans une seule arcade de poche.',
          alt: "Écran d'accueil de Sixfold dans un cadre de téléphone, avec le titre « Six games. No filler. », six boutons de jeu numérotés en couleur et la carte Daily Sixfold Minesweeper.",
        },
        exifolio: {
          tech: 'Flutter',
          desc: 'Une application Android qui transforme les photos en cadres papier et retire les données des photos sur les copies.',
          alt: "Éditeur Adaptive d'EXIFolio dans un cadre de téléphone, avec une photo d'oiseau en bokeh en tirage Instax, des choix de modèles et la barre d'outils du bas.",
        },
        phonokeep: {
          tech: 'Kotlin, Jetpack Compose et Media3',
          desc: 'Un lecteur de musique local et serein pour les fichiers audio de votre téléphone Android.',
          alt: "Écran d'accueil de Phonokeep dans un cadre de téléphone, avec Top Picks, Recommended for You, Recently Played, un mini-lecteur flottant et les onglets Home, Explore et Library.",
        },
      },
    },
    projectPage: {
      brandAria: 'MOH23RD — accueil',
      breadcrumbAria: "Fil d'Ariane",
      back: 'Tous les projets',
      projectLabel: 'Projet {n}',
      overviewKicker: 'Aperçu',
      overviewTitle: 'À propos de {name}',
      highlightsLabel: 'À retenir',
      factsKicker: 'Détails',
      downloadTitle: 'Télécharger',
      facts: {
        builtWith: 'Créé avec',
        platform: 'Plateforme',
        requires: 'Nécessite',
        type: 'Type',
        status: 'Statut',
        license: 'Licence',
      },
      platforms: {
        'Web browser': 'Navigateur web',
        'Web browser and Android APK': 'Navigateur web et APK Android',
        Android: 'Android',
      },
      categories: {
        MultimediaApplication: 'Application multimédia',
        GameApplication: 'Jeu',
      },
      moreKicker: 'Autres projets',
      moreTitle: 'Continuer la visite',
      projects: {
        melo: {
          title: 'Melo — lecteur de musique local · MOH23RD',
          description:
            "Melo est un lecteur de musique qui fonctionne d'abord en local, pour les fichiers de votre appareil. Il tourne dans le navigateur et utilise HTML, CSS et JavaScript.",
          imageAlt:
            "Carte d'aperçu rouge avec le mot Melo en crème, une courte phrase sur le projet et une capture d'un téléphone avec le lecteur de musique Melo.",
          outcome:
            "Lit vos propres fichiers de musique dans le navigateur et garde votre bibliothèque sur votre appareil.",
          summary:
            "Melo est un lecteur de musique qui fonctionne d'abord en local, pour les fichiers de votre appareil. Il lit votre musique dans le navigateur avec HTML, CSS et JavaScript, s'installe comme une application et fonctionne hors ligne. Il n'y a ni compte, ni envoi de fichiers, ni suivi : vos morceaux restent sur votre appareil et les données de votre bibliothèque restent dans votre navigateur.",
          highlights: [
            'Lit les fichiers de votre appareil',
            "S'installe comme une application depuis le navigateur et fonctionne hors ligne",
            'Aucun compte, aucun envoi de fichiers, aucun suivi',
            "Supermix, mixes personnalisés, fondu enchaîné, paroles, file d'attente, minuteur de sommeil et statistiques d'écoute",
            'Sauvegarde et restauration de vos paramètres, listes de lecture, favoris et historique',
            'Code source sur GitHub',
          ],
        },
        sixfold: {
          title: 'Sixfold — six jeux de réflexion hors ligne · MOH23RD',
          description:
            "Sixfold réunit six jeux de réflexion hors ligne dans une seule arcade de poche. Il fonctionne dans un navigateur web et en APK sur Android. Il utilise JavaScript et CSS.",
          imageAlt:
            "Carte d'aperçu verte avec le mot Sixfold en encre, une courte phrase sur le projet et une capture d'un téléphone avec l'arcade Sixfold.",
          outcome:
            "Six jeux de réflexion rapides à jouer hors ligne, à la maison ou en déplacement.",
          summary:
            "Sixfold réunit six jeux de réflexion hors ligne dans une seule arcade de poche. Il fonctionne dans un navigateur web et en APK sur Android, et utilise JavaScript et CSS. Il n'y a ni compte, ni publicité, ni suivi, et l'interface est disponible en 12 langues.",
          highlights: [
            'Six jeux de réflexion hors ligne',
            'Merge, Sudoku, Tic Tac Toe, Minesweeper, Water Sort et Fruit Merge',
            "Application web installable et APK Android, avec sauvegardes locales et mode hors ligne",
            'Défi quotidien, Daily Gauntlet, séries, badges et profil local',
            'Aucun compte, aucune publicité, aucun suivi, et une interface en 12 langues',
            'Code source sur GitHub',
          ],
        },
        exifolio: {
          title: 'EXIFolio — des cadres papier pour vos photos · MOH23RD',
          description:
            "EXIFolio transforme les photos en cadres papier et retire les données des photos sur les copies. C'est une application Android créée avec Flutter.",
          imageAlt:
            "Carte d'aperçu jaune avec le mot EXIFolio en encre, une courte phrase sur le projet et une capture d'un téléphone avec l'éditeur photo EXIFolio.",
          outcome:
            "Transforme vos photos en tirages papier et retire les données photo des copies partagées.",
          summary:
            "EXIFolio transforme les photos en cadres papier et retire les données des photos sur les copies. C'est une application Android créée avec Flutter, avec 17 modèles de cadre et des textes que vous pouvez modifier à la main. Il n'y a ni compte, ni serveur, ni publicité, ni outil d'analyse : vos photos ne quittent jamais le téléphone.",
          highlights: [
            'Transforme les photos en cadres papier, avec 17 modèles',
            'Appareil, objectif, réglages, date et lieu mis en page',
            'Retire les données des photos : seuls les pixels restent',
            'Couleurs du papier, flou, palettes adaptatives, formes et modèles enregistrés',
            "Aucun compte, aucun serveur, aucune publicité, aucun outil d'analyse ; les photos restent sur le téléphone",
            'Application Android créée avec Flutter',
          ],
          download: {
            note: "Nécessite Android 7.0+. EXIFolio.apk convient à tous les téléphones. Les APK plus petits correspondent chacun à un type de processeur.",
            labels: {
              universal: 'Tous les téléphones',
              arm64: 'La plupart des téléphones',
              arm32: 'Téléphones 32 bits plus anciens',
              x86_64: 'x86_64',
            },
          },
        },
        phonokeep: {
          title: 'Phonokeep — lecteur de musique local et serein · MOH23RD',
          description:
            "Phonokeep est un lecteur de musique local et serein pour Android. Il lit les fichiers audio de votre téléphone. Listes de lecture, favoris, paroles et statistiques restent sur l'appareil.",
          imageAlt:
            "Carte d'aperçu rouge avec le mot Phonokeep en crème, une courte phrase sur le projet et une capture d'un téléphone avec l'écran d'accueil de Phonokeep.",
          outcome:
            "Transforme les fichiers audio de votre téléphone Android en une bibliothèque musicale sereine et privée, qui fonctionne hors ligne.",
          summary:
            "Phonokeep est un lecteur de musique local et serein pour Android. Il lit les fichiers audio de votre téléphone, garde votre bibliothèque, vos paroles et vos statistiques sur l'appareil et fonctionne entièrement hors ligne. Il n'y a ni compte, ni publicité, ni suivi : l'application n'utilise le réseau que pour sa mise à jour intégrée. Il est créé avec Kotlin, Jetpack Compose et Media3.",
          highlights: [
            'Lit les fichiers de musique de votre téléphone, entièrement hors ligne',
            'Listes de lecture intelligentes, égaliseur, fondu enchaîné et paroles synchronisées',
            'Sauvegarde et restauration de vos données dans un fichier JSON',
            "Widget d'écran d'accueil et tuiles Paramètres rapides",
            "15 langues, avec le choix de la langue dans l'application",
            'Application Android open source créée avec Kotlin et Jetpack Compose',
          ],
          download: {
            note: "Nécessite Android 13+. Utilisez l'APK standard sur Android 14 et plus récent, et l'APK compat sur Android 13. arm64-v8a convient à la plupart des téléphones ; armeabi-v7a est pour les téléphones 32 bits plus anciens.",
            labels: {
              android14Arm64: 'Android 14+ · arm64-v8a',
              android14Arm32: 'Android 14+ · armeabi-v7a (32 bits)',
              android13Arm64: 'Android 13 compat · arm64-v8a',
              android13Arm32: 'Android 13 compat · armeabi-v7a (32 bits)',
            },
          },
        },
      },
    },
    contact: {
      kicker: 'Contact',
      sayHello: 'Dites bonjour',
      poster: 'SALUT',
      posterLabel: 'Dire bonjour',
      email: 'E-mail',
      copy: {
        idleAria: "Copier l'e-mail",
        copiedAria: 'E-mail copié',
        failedAria: "Échec : impossible de copier l'adresse e-mail",
        idle: "Copier l'e-mail",
        copied: 'Copié',
        failed: 'Échec',
        copiedStatus: '{email} copié dans le presse-papiers',
        failedStatus: "Impossible de copier l'adresse e-mail",
      },
      share: {
        idleAria: 'Partager cette page',
        sharedAria: 'Lien de la page partagé',
        copiedAria: 'Lien copié',
        failedAria: 'Échec : impossible de copier le lien de la page',
        idle: 'Partager',
        shared: 'Partagé',
        copied: 'Lien copié',
        failed: 'Échec',
        sharedStatus: 'Lien de la page partagé',
        copiedStatus: 'Lien de la page copié dans le presse-papiers',
        failedStatus: 'Impossible de copier le lien de la page',
        sheetTitle: 'MOH23RD — Je crée à peu près tout ce qui est fun',
      },
      motion: {
        label: "Réduire les animations",
        on: "Oui",
        off: "Non",
      },
      saveContact: 'Enregistrer le contact',
      socialAria: "{name} {handle} (s'ouvre dans un nouvel onglet)",
      footer: {
        portfolio: 'Portfolio',
        builtForFun: 'Fait pour le fun',
        source: 'Code source',
        updated: 'Mis à jour : {date}',
        backToTop: 'Retour en haut',
      },
    },
  },

  ja: {
    meta: {
      title: 'MOH23RD — 楽しいものなら、だいたい作れます',
      description:
        'Moh23rdの個人サイト。CSS、Flutter、JavaScript、Kotlinで、楽しいものならだいたい作ります。プロジェクト：Melo、Sixfold、EXIFolio、Phonokeep。',
      ogLocale: 'ja_JP',
      imageAlt:
        '赤い背景に大きなクリーム色のMOH、上部にMOH23RDのブランド表示、キャッチコピー「楽しいものなら、だいたい作れます」、下部にちぎれたクリーム色の縁。',
    },
    langLabel: '言語',
    skip: '本文へスキップ',
    update: {
      ready: "新しいバージョンがあります。",
      refresh: "更新",
    },
    nav: {
      sections: 'セクション',
      about: '私について',
      favourites: 'お気に入り',
      work: 'プロジェクト',
      contact: 'お問い合わせ',
    },
    hero: {
      brandAria: 'GitHubのMOH23RD（新しいタブで開きます）',
      portfolio: 'ポートフォリオ',
      scrollAria: '私についてへスクロール',
      kicker: 'やあ',
      kickerName: 'Moh23rdです',
      taglineBefore: '楽しいものなら、',
      taglineHighlight: 'だいたい作れます',
      taglineAfter: '',
      building: '現在制作中：',
      seeProjects: 'プロジェクトを見る',
      sayHi: 'あいさつする',
    },
    about: {
      kicker: '私について',
      poster: '私について',
      posterLabel: '私について',
      lead: 'Moh23rdです。{stack}で、楽しいものならだいたい作れます。見やすく使いやすいUI/UXを大切にしていて、今は{building}を制作中です。',
      stack: 'CSS、Flutter、JavaScript、Kotlin',
      buildingLabel: '現在制作中',
      buildWithLabel: '開発に使う技術',
      hobbiesLabel: '趣味',
      hobbies: {
        photography: '写真',
        soccer: 'サッカー',
        reading: '読書',
        coding: 'プログラミング',
        music: '音楽',
        podcasts: 'ポッドキャスト',
      },
    },
    ticker: {
      building: '現在制作中 — {building}',
    },
    favourites: {
      kicker: 'お気に入り',
      muted: '本・ゲーム・アニメ',
      poster: 'お気に入り',
      posterLabel: 'お気に入り',
      bookKicker: '小説シリーズ',
      gameKicker: 'ゲーム',
      animeKicker: 'アニメ',
      bookTag: 'お気に入りの小説シリーズ',
      bookBy: 'カサンドラ・クレア 著',
      gameTag: 'お気に入りのゲーム',
      animeTag: 'お気に入りのアニメ',
      external: '（公式サイト、新しいタブで開きます）',
    },
    work: {
      kicker: 'プロジェクト',
      listName: 'Moh23rdのプロジェクト',
      muted: '4つの作品',
      poster: '作品',
      posterLabel: '作品',
      projectLabel: 'プロジェクト',
      openSource: 'オープンソース',
      buildingMark: '現在制作中',
      version: 'バージョン {version}',
      expandAria: '{name} のスクリーンショットを拡大',
      liveAria: 'ライブデモ：{name}（新しいタブで開きます）',
      builtWith: '使用技術',
      live: 'ライブデモ',
      getApp: 'アプリを入手',
      getAppAria: 'アプリを入手：{name} のAndroidアプリ（新しいタブで開きます）',
      play: 'ブラウザでプレイ',
      playAria: 'ブラウザでプレイ：{name}（新しいタブで開きます）',
      source: 'GitHubでソースを見る',
      sourceAria: 'GitHubでソースを見る：{name}（新しいタブで開きます）',
      screenshot: 'スクリーンショット',
      escHint: 'Escで閉じる',
      closeAria: 'スクリーンショットを閉じる',
      viewProject: 'プロジェクトを見る',
      viewProjectAria: 'プロジェクトを見る：{name}',
      updates: {
        kicker: 'アップデート',
        label: 'プロジェクトのアップデート',
        updated: '更新：{date}',
        newTab: '（新しいタブで開きます）',
      },
      projects: {
        melo: {
          tech: 'HTML、CSS、JavaScript',
          desc: '端末内の音楽ファイルを再生する、ローカルファーストの音楽プレーヤー。',
          alt: 'スマートフォンのフレームに入ったMeloのホーム画面。My Supermix、My Mix 1、For youのピック、Sprinterのミニプレーヤーを表示。',
        },
        sixfold: {
          tech: 'JavaScript、CSS',
          desc: '6つのオフラインパズルゲームを1つにまとめた、ポケットアーケード。',
          alt: 'スマートフォンのフレームに入ったSixfoldのホーム画面。「Six games. No filler.」のタイトル、色付きの6つの番号付きゲームボタン、Daily Sixfold Minesweeperのカードを表示。',
        },
        exifolio: {
          tech: 'Flutter',
          desc: '写真を紙のフレームに変え、コピーから写真データを取り除くAndroidアプリ。',
          alt: 'スマートフォンのフレームに入ったEXIFolioのAdaptiveエディター。ボケた鳥の写真をInstaxプリントとして表示し、テンプレートの選択肢と下部ツールバーを配置。',
        },
        phonokeep: {
          tech: 'Kotlin、Jetpack Compose、Media3',
          desc: 'Androidスマートフォンにある音楽ファイルを再生する、落ち着いたローカル音楽プレーヤー。',
          alt: 'スマートフォンのフレームに入ったPhonokeepのホーム画面。Top Picks、Recommended for You、Recently Played、フローティングのミニプレーヤー、Home・Explore・Libraryのタブを表示。',
        },
      },
    },
    projectPage: {
      brandAria: 'MOH23RD — ホーム',
      breadcrumbAria: 'パンくずリスト',
      back: 'プロジェクト一覧',
      projectLabel: 'プロジェクト {n}',
      overviewKicker: '概要',
      overviewTitle: '{name} について',
      highlightsLabel: 'ポイント',
      factsKicker: '詳細',
      downloadTitle: 'ダウンロード',
      facts: {
        builtWith: '使用技術',
        platform: 'プラットフォーム',
        requires: '動作環境',
        type: '種類',
        status: 'ステータス',
        license: 'ライセンス',
      },
      platforms: {
        'Web browser': 'ウェブブラウザ',
        'Web browser and Android APK': 'ウェブブラウザとAndroid APK',
        Android: 'Android',
      },
      categories: {
        MultimediaApplication: 'マルチメディアアプリ',
        GameApplication: 'ゲーム',
      },
      moreKicker: 'ほかのプロジェクト',
      moreTitle: 'もっと見る',
      projects: {
        melo: {
          title: 'Melo — ローカルファーストの音楽プレーヤー · MOH23RD',
          description:
            'Meloは、端末内の音楽ファイルを再生するローカルファーストの音楽プレーヤーです。ブラウザで動作し、HTML、CSS、JavaScriptで作られています。',
          imageAlt:
            '赤いプレビューカード。クリーム色のMeloの文字、プロジェクトの短い説明、Meloの音楽プレーヤーのスマートフォン画面。',
          outcome:
            "端末内の音楽ファイルをブラウザで再生し、ライブラリは端末に保存されます。",
          summary:
            'Meloは、端末内の音楽ファイルを再生するローカルファーストの音楽プレーヤーです。ブラウザで音楽を再生し、HTML、CSS、JavaScriptを使っています。アプリとしてインストールでき、オフラインでも開けます。アカウント、アップロード、トラッキングはありません。曲は端末から読み込み、ライブラリのデータはブラウザ内に保存されます。',
          highlights: [
            '端末内の音楽ファイルを再生',
            'ブラウザからアプリとしてインストールでき、オフラインでも開ける',
            'アカウント、アップロード、トラッキングなし',
            'Supermix、おすすめミックス、クロスフェード、歌詞、キュー、スリープタイマー、再生統計',
            '設定、プレイリスト、お気に入り、履歴をファイルにバックアップして復元',
            'GitHubでソースを公開',
          ],
        },
        sixfold: {
          title: 'Sixfold — 6つのオフラインパズルゲーム · MOH23RD',
          description:
            'Sixfoldは、6つのオフラインパズルゲームを1つにまとめたポケットアーケードです。ウェブブラウザとAndroid APKで動作し、JavaScriptとCSSで作られています。',
          imageAlt:
            '緑のプレビューカード。インク色のSixfoldの文字、プロジェクトの短い説明、Sixfoldのアーケードのスマートフォン画面。',
          outcome:
            "6つのオフラインパズルゲームを、いつでも楽しめます。",
          summary:
            'Sixfoldは、6つのオフラインパズルゲームを1つにまとめたポケットアーケードです。ウェブブラウザとAndroid APKで動作し、JavaScriptとCSSを使っています。アカウント、広告、トラッキングはありません。インターフェースは12言語に対応しています。',
          highlights: [
            '6つのオフラインパズルゲーム',
            'Merge、Sudoku、Tic Tac Toe、Minesweeper、Water Sort、Fruit Merge',
            'インストールできるウェブアプリとAndroid APK、ローカル保存、オフラインプレイ',
            'デイリーチャレンジ、Daily Gauntlet、連続記録、バッジ、ローカルプロフィール',
            'アカウント、広告、トラッキングはなく、12言語に対応',
            'GitHubでソースを公開',
          ],
        },
        exifolio: {
          title: 'EXIFolio — 写真を紙のフレームに · MOH23RD',
          description:
            'EXIFolioは、写真を紙のフレームに変え、コピーから写真データを取り除くAndroidアプリです。Flutterで作られています。',
          imageAlt:
            '黄色のプレビューカード。インク色のEXIFolioの文字、プロジェクトの短い説明、EXIFolioの写真エディターのスマートフォン画面。',
          outcome:
            "紙のフレームに変えた写真を共有しやすくし、コピーから写真データを取り除きます。",
          summary:
            'EXIFolioは、写真を紙のフレームに変え、コピーから写真データを取り除くAndroidアプリです。Flutterで作られています。17種類のフレームデザインがあり、キャプションは手で編集できます。アカウント、サーバー、広告、アクセス解析はありません。写真が端末の外に出ることはありません。',
          highlights: [
            '17種類のデザインで写真を紙のフレームに変換',
            'カメラ、レンズ、露出、日付、場所を文字でフレームに配置',
            '写真データを取り除き、ピクセルだけが残るコピーを保存',
            '紙の色、ぼかし、写真に合わせた配色、形、保存したテンプレート',
            'アカウント、サーバー、広告、アクセス解析はなく、写真は端末内で完結',
            'Flutterで作ったAndroidアプリ',
          ],
          download: {
            note: 'Android 7.0+が必要です。EXIFolio.apkはすべてのスマートフォンで使えます。小さなAPKはそれぞれのプロセッサ向けです。',
            labels: {
              universal: 'すべてのスマートフォン',
              arm64: 'ほとんどのスマートフォン',
              arm32: '古い32ビット端末',
              x86_64: 'x86_64',
            },
          },
        },
        phonokeep: {
          title: 'Phonokeep — Android向けのオフライン音楽プレーヤー · MOH23RD',
          description:
            'Phonokeepは、Android向けの落ち着いたローカル音楽プレーヤーです。スマートフォンにある音声ファイルを再生し、プレイリスト、お気に入り、歌詞、統計を端末内に保存します。',
          imageAlt:
            '赤いプレビューカード。クリーム色のPhonokeepの文字、プロジェクトの短い説明、Phonokeepのホーム画面のスマートフォン画面。',
          outcome:
            'スマートフォンにある音楽ファイルを、完全にオフラインで使える落ち着いたプライベートな音楽ライブラリにします。',
          summary:
            'Phonokeepは、Android向けの落ち着いたローカル音楽プレーヤーです。スマートフォンにある音声ファイルを再生し、ライブラリ、歌詞、統計を端末内に保存します。完全にオフラインで動作します。アカウント、広告、トラッキングはありません。ネットワークを使うのは、アプリ内のアップデーターだけです。Kotlin、Jetpack Compose、Media3で作られています。',
          highlights: [
            'スマートフォンにある音楽ファイルを完全オフラインで再生',
            'スマートプレイリスト、イコライザー、クロスフェード、同期歌詞',
            'JSONファイルへのバックアップと復元',
            'ホーム画面ウィジェットとクイック設定タイル',
            '15言語に対応し、アプリ内で言語を選べます',
            'KotlinとJetpack Composeで作ったオープンソースのAndroidアプリ',
          ],
          download: {
            note: 'Android 13+が必要です。Android 14以降は標準APK、Android 13は互換APKを使ってください。arm64-v8aはほとんどのスマートフォン向け、armeabi-v7aは古い32ビット端末向けです。',
            labels: {
              android14Arm64: 'Android 14+・arm64-v8a',
              android14Arm32: 'Android 14+・armeabi-v7a（32ビット）',
              android13Arm64: 'Android 13 互換版・arm64-v8a',
              android13Arm32: 'Android 13 互換版・armeabi-v7a（32ビット）',
            },
          },
        },
      },
    },
    contact: {
      kicker: 'お問い合わせ',
      sayHello: 'あいさつしよう',
      poster: 'あいさつ',
      posterLabel: 'あいさつ',
      email: 'メール',
      copy: {
        idleAria: 'メールをコピー',
        copiedAria: 'メールアドレスをコピー済み',
        failedAria: 'メールアドレス：コピー失敗',
        idle: 'メールをコピー',
        copied: 'コピー済み',
        failed: 'コピー失敗',
        copiedStatus: '{email} をクリップボードにコピーしました',
        failedStatus: 'メールアドレスをコピーできませんでした',
      },
      share: {
        idleAria: 'このページをシェア',
        sharedAria: 'ページのリンクを共有済み',
        copiedAria: 'ページのリンクをコピー済み',
        failedAria: 'ページのリンク：コピー失敗',
        idle: 'シェア',
        shared: '共有済み',
        copied: 'リンクをコピー済み',
        failed: 'コピー失敗',
        sharedStatus: 'ページのリンクを共有しました',
        copiedStatus: 'ページのリンクをクリップボードにコピーしました',
        failedStatus: 'ページのリンクをコピーできませんでした',
        sheetTitle: 'MOH23RD — 楽しいものなら、だいたい作れます',
      },
      motion: {
        label: "アニメーションをオフ",
        on: "オン",
        off: "オフ",
      },
      saveContact: '連絡先を保存',
      socialAria: '{name} {handle}（新しいタブで開きます）',
      footer: {
        portfolio: 'ポートフォリオ',
        builtForFun: '楽しく作っています',
        source: 'ソース',
        updated: '更新：{date}',
        backToTop: 'トップへ戻る',
      },
    },
  },
};

export function fill(template, vars = {}) {
  return template.replace(/\{(\w+)\}/g, (match, key) =>
    key in vars && vars[key] !== undefined ? String(vars[key]) : match
  );
}

// Read the language from the page folder: /portfolio/fr/ or /portfolio/ja/.
export function langFromPath(pathname, base = '/portfolio/') {
  if (!pathname.startsWith(base)) return null;
  const segment = pathname.slice(base.length).split('/')[0];
  return segment === 'fr' || segment === 'ja' ? segment : null;
}

// Pick the language: URL ?lang= first, then the page folder, then a saved
// choice, otherwise English. First-time visitors always start in English,
// whatever their browser language.
export function initialLang(base = '/portfolio/') {
  try {
    const query = new URLSearchParams(window.location.search).get('lang');
    if (query && STRINGS[query]) return query;
  } catch {
    // Ignore malformed URLs.
  }
  const fromPath = langFromPath(window.location.pathname, base);
  if (fromPath) return fromPath;
  try {
    const saved = window.localStorage.getItem(LANG_STORAGE_KEY);
    if (saved && STRINGS[saved]) return saved;
  } catch {
    // Storage can be blocked.
  }
  return 'en';
}
