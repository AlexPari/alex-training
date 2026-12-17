# Alex Training — version indépendante

Application web mobile-first, HTML/CSS/JavaScript sans dépendances ni service tiers.
Tableau de bord, check-in, planning modifiable, journal, séries, charges, RPE,
chronos EMOM/AMRAP/TRISET/1:1, graphiques et suivi des douleurs.

## Exécuter
Dans ce dossier, lancer `python3 -m http.server 8000`, puis ouvrir
http://localhost:8000. Les données restent dans le stockage local du navigateur.

## GitHub
Créer un dépôt **privé** nommé `alex-training`, puis importer les fichiers de
cette archive à la racine du dépôt. La branche principale peut être `main`.

Ne pas publier le JSON des données personnelles, même dans un dépôt privé.
Le JSON de références livré séparément doit être importé via les paramètres de
l'application, côté navigateur uniquement. Garder une sauvegarde hors du dépôt.

## Hébergement
Cette application est statique : aucun build nécessaire. Un hébergeur statique
connecté à GitHub peut servir la racine. Avant de mettre en ligne, vérifier les
conditions du prestataire et l'accès privé. Un dépôt GitHub privé ne garantit pas
qu'une page GitHub Pages soit privée : ne pas publier de données personnelles.

Sur ChatGPT Sites, exporter le journal via Paramètres > Exporter JSON.
Sur la nouvelle version, importer d'abord le JSON de références privé, puis
la sauvegarde V1 si elle contient de nouvelles saisies ; une sauvegarde V1
ne possède pas les nouveaux champs de références et de préférences, qui restent
conservés. Un import remplace les séances, douleurs, plans et check-ins existants.

## État
Fonctionnel : stockage local, export/import, chronos, planning, saisie et graphiques.
Non implémenté : compte utilisateur, synchronisation cloud, Garmin et MCP.
Le navigateur ne synchronise pas ses données avec un autre domaine ou appareil.
Les notes médicales ne doivent pas être déposées dans GitHub. Les restrictions
saisies ne constituent pas une autorisation médicale de reprendre une activité.
