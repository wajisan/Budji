# Budji

Outil de gestion perso pour freelance. Trois modules réunis dans une même app :

- **Budget** : dossiers imbriqués (famille, perso, pro, véhicule…) de revenus et de dépenses par catégorie, au mois, au trimestre ou à l'année. Un écran Prélèvements montre ce qui sort jour par jour et ce qu'il reste après. Le reste de chaque sous-dossier compté remonte dans son parent. L'aperçu du mois donne le reste à vivre et la répartition des dépenses par dossier ; sur grand écran, les dossiers et leur reste du mois sont dans la barre latérale. Une ligne freelance se calcule au TJM × jours travaillés de son calendrier, cotisations déduites. Une dépense peut reprendre la mensualité d'un crédit enregistré ; un nouveau crédit l'ajoute de lui-même au dossier choisi.
- **CRA** : jours travaillés et congés du mois, jours fériés français exclus, avec à côté le calcul du revenu (TJM, cotisations, net).
- **Crédits** : échéancier d'un prêt, progression, simulation de remboursement anticipé, export CSV.

Deux modes :

- **Invité** : les données restent dans le navigateur (localStorage), sous les mêmes clés que les apps d'origine (Budji, cranr, Amorti). Rien n'est envoyé.
- **Compte** : e-mail et mot de passe, inscription validée dans [Doorman](https://doorman.wajitech.fr). Les données sont gardées sur le serveur (SQLite) et synchronisées entre appareils ; l'app marche hors connexion. À la première connexion, on peut importer les données invitées de l'appareil.

Détails, sécurité et recette pour d'autres projets : [docs/auth-serveur.md](docs/auth-serveur.md).

## Développement

```bash
cp .env.example .env   # facultatif : PORT, 9012 par défaut
bun install
bun run dev
```

Puis http://localhost:9012 (l'API tourne à côté sur `API_PORT`, 9013). Pour créer un compte en dev :

```bash
bun run comptes compte moi@exemple.fr
```

```bash
bun run test    # tests des modèles et de l'API
bun run build   # vérification des types et build de production
```

## Application Android

Une coque WebView en Java, sans dépendance (`android/`), qui ouvre https://budji.wajitech.fr : un changement du site ne demande aucun rebuild. L'APK se télécharge depuis l'onglet Compte (`/api/apk`) et figure dans Hub, le store perso.

```bash
bun scripts/build-android-apk.ts   # poste de dev (sur le VPS : wajitech-apk budji) ; incrémenter versionCode dans android/version.properties avant
```

Le script écrit `android/budji.apk` et `android/apk.json`, à commiter tous les deux. La clé de signature est dans `~/.config/budji/android/` (copie sur le VPS dans `/root/secrets/budji-android/`) : ne jamais la régénérer, une autre clé empêche la mise à jour par-dessus l'app installée.

## Docker

L'image construit le site avec Bun puis lance le serveur Bun (API et front) sur le port 8080, en utilisateur non privilégié, avec la base dans le volume `/data`.

```bash
docker compose up -d --build
docker compose exec budji bun server/cli.ts compte moi@exemple.fr
```

Le site est publié sur le port `PORT` de `.env` (9012 par défaut). En production : `APP_ORIGIN=https://<domaine>` et HTTPS (cookie `Secure`).

Organisation du code : voir [AGENTS.md](AGENTS.md).
