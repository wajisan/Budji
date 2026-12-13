# Budji

Outil de gestion perso pour freelance, entièrement dans le navigateur. Trois modules réunis dans une même app :

- **Budget** : dossiers imbriqués (famille, perso, pro, véhicule…) de revenus et de dépenses par catégorie, au mois, au trimestre ou à l'année. Un écran Prélèvements montre ce qui sort jour par jour et ce qu'il reste après. Le reste de chaque sous-dossier compté remonte dans son parent. L'aperçu du mois donne le reste à vivre et la répartition des dépenses par dossier ; sur grand écran, les dossiers et leur reste du mois sont dans la barre latérale. Une ligne freelance se calcule au TJM × jours travaillés de son calendrier, cotisations déduites. Une dépense peut reprendre la mensualité d'un crédit enregistré ; un nouveau crédit l'ajoute de lui-même au dossier choisi.
- **CRA** : jours travaillés et congés du mois, jours fériés français exclus, avec à côté le calcul du revenu (TJM, cotisations, net).
- **Crédits** : échéancier d'un prêt, progression, simulation de remboursement anticipé, export CSV.

Les données restent dans le navigateur (localStorage), sous les mêmes clés que les apps d'origine (Budji, cranr, Amorti).

## Développement

```bash
cp .env.example .env   # facultatif : PORT, 9012 par défaut
bun install
bun run dev
```

Puis http://localhost:9012.

```bash
bun run test    # tests des modèles
bun run build   # vérification des types et build de production
```

## Docker

L'image construit le site avec Bun puis le sert avec nginx (routes de l'app renvoyées vers `index.html`).

```bash
docker compose up -d --build
```

Le site est publié sur le port `PORT` de `.env` (9012 par défaut).

Organisation du code : voir [AGENTS.md](AGENTS.md).
