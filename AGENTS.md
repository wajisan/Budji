# Budji : guide pour les agents

Outil perso de freelance, 100 % navigateur : budget (carnets de revenus et dépenses), CRA (jours travaillés et congés) et crédits (échéancier, remboursement anticipé). Réunit trois anciennes apps : Budji, cranr et Amorti (`credit-app`). Pas de serveur ni de base : tout est dans le localStorage.

## Carte

| Dossier | Rôle |
|---|---|
| `src/app/` | Routeur (`App.tsx`, un chunk chargé à la demande par module) et cadre (`Layout.tsx`) : à partir de 900 px, barre latérale (`Sidebar.tsx` : vues, dossiers, thème) ; sinon onglets en bas (Budgets, Calendrier, Prélèvements) |
| `src/shared/` | Transverse : `theme/` (tokens noir/blanc de bigbody, styles communs), `storage/` (`createPersistedStore`), `ui/` (Screen, Sheet, ConfirmDialog, Collapse, Segmented, icônes), `lib/` (formats, ids) |
| `src/modules/budget/` | Ex-Budji. Dossiers imbriqués (`parentId`) : total = lignes + sous-dossiers comptés (`model/tree.ts`). Liste sur mobile ; à partir de 900 px, arborescence dans la barre latérale (`FolderNav`) et blocs par catégorie du dossier choisi. Aperçu du mois (`model/overview.ts`) : écran d'accueil `/` en large, haut de l'écran Budgets sur mobile (d'où s'ouvrent aussi les crédits). Écran `/cra` (`FreelanceScreen`) : calendrier et calcul du revenu au TJM. Prélèvements (`day`, `model/debits.ts`) ; échéances trimestrielles ou annuelles (`due` : entières le mois dû, sinon réparties). Lignes au TJM (`period: 'day'`, calendriers du CRA) et lignes liées à un crédit (`period: 'loan'`) chiffrées par mois (`model/resolve.ts`). Clé localStorage `tables` |
| `src/modules/cra/` | Ex-cranr. Clé `cranr` : calendrier principal à la racine, ceux des autres lignes freelance sous `others` |
| `src/modules/loans/` | Ex-Amorti. Assurance et jour de prélèvement facultatifs ; à la création, `app/LoanNewPage.tsx` ajoute la ligne liée dans un dossier du budget. Clé `credits` (+ anciennes clés à plat `credit`, `taux`… relues en secours) |

Chaque module suit le même découpage :
- `model/` : types, fonctions pures, store persistant, hooks de données. Pas de JSX. Tests `*.test.ts` à côté.
- `components/` : écrans et composants React, qui lisent les stores et appellent les actions du modèle.
- `<module>.css` : styles propres au module, importés par son écran.
- `index.ts` : seule porte d'entrée publique du module. Un module n'importe jamais dans les dossiers d'un autre, seulement son `index.ts`.

## Commandes

```bash
bun run dev       # http://localhost:9012 (PORT dans .env)
bun run test      # vitest, modèles des modules
bun run build     # tsc -b + vite build : la vérification
```

## Règles

- Dépendances runtime : `react`, `react-dom`, `react-router`, `@fontsource-variable/inter`. Rien de plus sans raison (pas de lib de graphiques : SVG maison).
- Couleurs uniquement via les variables de `src/shared/theme/tokens.css` (noir, blanc, gris ; thème clair et sombre).
- Les clés et formats localStorage restent ceux des apps d'origine : toute évolution de format passe par la fonction `read…` du store, qui doit continuer à relire l'ancien.
