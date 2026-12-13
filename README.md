# Budji

Outil de gestion perso pour freelance, entièrement dans le navigateur. Trois modules réunis dans une même app :

- **Budget** : carnets de revenus et de dépenses, comptés ou non dans le total.
- **CRA** : jours travaillés et congés du mois, jours fériés français exclus.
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
