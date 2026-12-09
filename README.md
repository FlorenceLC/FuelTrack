# FuelTrack (PWA)
Comparateur personnel des prix **95 (SP95-E10), 98, Gazole** — installable sur Android depuis Chrome, hébergé gratuitement sur GitHub Pages, sans compte ni serveur.

## Fonctionnement
1. Un workflow GitHub Actions (`.github/workflows/deploy.yml`, au push, toutes les ~15 min et à la demande) télécharge le flux officiel `https://donnees.roulez-eco.fr/opendata/instantane`, ne garde que les 3 carburants autour de Bois-d'Arcy (rayon 12 km), génère `data/prices.json` et `data/history.json`, construit l'app et la publie.
2. En cas d'échec du flux, le dernier JSON publié est conservé. GitHub peut retarder les tâches planifiées (pas de garantie de 15 min). Dépôt public : GitHub désactive les tâches planifiées après 60 jours sans activité du dépôt, il faut alors les réactiver (onglet Actions).
3. L'historique (90 jours max) enregistre un point à chaque changement réel de prix ; il se construit au fil du temps, rien n'est inventé. L'app lit simplement les JSON.
4. Le bouton ⟳ relit le dernier JSON publié (il ne relance pas le flux officiel). La date « MAJ » est celle du relevé en station, distincte de la date de récupération.

## ⚠️ À faire une fois : identifier les 3 stations
Le flux officiel ne contient **ni nom ni enseigne**, seulement identifiant, adresse, ville, code postal et GPS. Les identifiants ne sont donc pas devinés : 
1. Déployez, puis ouvrez l'onglet **Stations** de l'app (recherche par ville/adresse ; l'ID officiel s'affiche sur chaque ligne), ou lisez les « Candidats » dans les logs du workflow.
2. Vérifiez adresse + GPS de E.Leclerc Bois-d'Arcy, Super U Fontenay-le-Fleury et Relais Épi d'Or, puis renseignez `id` dans `config/stations.json` (et `cp` pour Épi d'Or). Commit → redéploiement automatique.
Tant que l'ID est vide, la station affiche « À identifier » (jamais de prix inventé).

## Publier sur GitHub Pages
1. Créez un dépôt GitHub (ex. `fueltrack`), puis : `git init && git add . && git commit -m init && git branch -M main && git remote add origin https://github.com/UTILISATEUR/fueltrack.git && git push -u origin main`
2. Dépôt → **Settings → Pages → Source : GitHub Actions**.
3. Onglet **Actions** → « Prix + Déploiement » → *Run workflow*. L'app sera sur `https://UTILISATEUR.github.io/fueltrack/`.

## Local
`npm install` · `npm run dev` · `npm run build`. Pour tester les prix : `npm run prices` (nécessite `unzip` et accès au flux).

## Installer sur Android
Ouvrez l'URL dans Chrome → menu ⋮ → **Installer l'application** (ou *Ajouter à l'écran d'accueil*). Elle s'ouvre en plein écran ; hors connexion, les dernières données chargées restent consultables.

## Notes
- Sources : prix-carburants.gouv.fr. Le flux `instantane` est celui des prix ; `instantane_ruptures` (cité dans le cahier des charges) concerne les ruptures.
- Rien de secret dans le code client. Pas de déclenchement manuel du flux depuis l'app (il exigerait un jeton) : utilisez *Run workflow* sur GitHub.
- Fonctionnalités non incluses : carte Leaflet, « Mes trajets ».
