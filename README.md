# 🤿 Dada sous l'eau

Mes statistiques de plongée sur téléphone : chiffres clés, carte des lieux, carnet et profil de chaque plongée.

👉 **https://dadada4444.github.io/dada-sous-l-eau/**

## Installer sur Android
1. Ouvrir le lien dans Chrome.
2. Menu ⋮ → **Ajouter à l'écran d'accueil** (ou « Installer l'application »).

## Importer ses plongées
1. Sur [divecloud.net](https://divecloud.net), exporter ses plongées (fichier `.zip` contenant des `.zxu`).
2. Dans l'appli, onglet **Données** → **Importer** → choisir le `.zip` (ou des fichiers `.zxu`).
3. On peut réimporter un export plus récent : les plongées déjà connues sont mises à jour, pas dupliquées.

## Confidentialité
- Les plongées restent **uniquement sur l'appareil** (stockage du navigateur). Rien n'est envoyé sur Internet, aucun mot de passe n'est demandé.
- Ce dépôt est public : il ne contient **que le code**, jamais de données de plongée (`.gitignore` bloque `*.zxu`, `*.zip` et les sauvegardes).
- Onglet **Données** → *Exporter une sauvegarde* pour garder une copie ou changer de téléphone.

## Ce que l'appli montre
- **Stats** : nombre de plongées, temps sous l'eau, profondeur max/moyenne, plus longue plongée, température de l'eau, part de nitrox, palier de sécurité, plongées avec déco, remontées rapides (> 10 m/min), record en une journée, pays et sites, plongées par mois, répartition par profondeur, séjours. Filtres par année et par pays.
- **Carte** : lieux enregistrés par l'ordinateur (souvent le point de départ, pas le site exact).
- **Carnet** : plongées groupées par séjour, recherche, correction du nom de site / pays (pour une plongée ou tout un séjour).
- **Détail** : profil interactif (profondeur et température), notes, palier, vitesse de remontée.

Limites des fichiers : pas de pression de bloc → pas de consommation d'air (SAC).

## Développement
Site statique (HTML/CSS/JS, sans compilation). Tests : `node tests/app.test.mjs` (données fictives).
