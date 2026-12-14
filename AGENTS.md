# Budji : guide pour les agents

Outil perso de freelance, 100 % navigateur : budget (carnets de revenus et dépenses), CRA (jours travaillés et congés) et crédits (échéancier, remboursement anticipé). Réunit trois anciennes apps : Budji, cranr et Amorti (`credit-app`). Pas de serveur ni de base : tout est dans le localStorage.

## Carte

| Dossier | Rôle |
|---|---|
| `src/app/` | Routeur (`App.tsx`, un chunk chargé à la demande par module) et cadre (`Layout.tsx`) : à partir de 900 px, barre latérale (`Sidebar.tsx` : nom de l'entité en tête, vues, crédits de l'entité avec le chemin de leur dossier (`LoanNav`, absents s'il n'y en a pas), dossiers, thème) ; sinon onglets en bas (Aperçu, Calendrier, Prélèvements, Entités). Le Calendrier n'est proposé que si l'entité a une ligne au TJM. Le logo ramène à `/` = choix de l'entité (`EntityPicker`, icône à la couleur de l'entité ; une nouvelle entité ne demande pas où la ranger ; export et import d'entités : `model/exchange.ts`, `ExchangeSheets.tsx`, un JSON lisible par un agent IA et réimportable, une entité de même id est remplacée) ; `/e/:entité/...` = écrans de l'entité ouverte, crédits compris, gardés par `EntityGate.tsx` (entité inconnue → `/`). `LoanPages.tsx`, `LoanNewPage.tsx` : les crédits de l'entité, reliés au budget |
| `src/shared/` | Transverse : `theme/` (tokens noir/blanc de bigbody, styles communs), `storage/` (`createPersistedStore`), `ui/` (Screen, Sheet, ConfirmDialog, Collapse, Segmented, icônes), `lib/` (formats, ids) |
| `src/modules/budget/` | Ex-Budji. Tout est mensuel, sans catégories (l'ancien champ `category` est gardé, plus affiché ; les anciennes lignes trimestrielles ou annuelles sont relues au tiers ou au douzième). Dossiers imbriqués (`parentId`) : total = lignes + sous-dossiers comptés (`model/tree.ts`). Entité = dossier racine (`parentId` absent, `color` facultative : `model/colors.ts`) : `model/useEntity.ts` ne donne à chaque écran que sa racine et ses descendants (`entityOf`). Aperçu du mois d'un dossier (`ApercuScreen`, `model/overview.ts`) : `/e/:entité?dossier=…`, la racine par défaut, sur mobile comme en large ; bénéfice, jauge « Charges » (en % ou en €), puis un seul tableau : les lignes du dossier, puis un groupe par sous-dossier, teinté et replié de base, où ses propres sous-dossiers sont des lignes ; un clic sur le groupe le déplie, un second ouvre son aperçu ; ses lignes s'ouvrent comme celles du dossier (un sous-sous-dossier ouvre son aperçu). « Gérer », au bout de la jauge, fait apparaître des cases : supprimer la sélection ou lui donner un jour de prélèvement commun. Le crayon devant le titre modifie le dossier. Le « + » à droite de l'en-tête du tableau (ou d'un sous-dossier) ouvre en première ligne la saisie (`QuickAdd` : Dépense, Revenu ou « Spécial » → `SpecialSheet` : TJM, crédit, sous-dossier) ; bouton « Ajouter un dossier » dessous. Le type donne le signe, le montant se saisit positif. Une ligne ajoutée va en tête ; on change l'ordre en glissant une ligne sur une autre (`reorderLine`). Un dossier se glisse aussi (aperçu ou arborescence) sur un autre dossier pour y être rangé. Supprimer un dossier efface toute sa descendance (`removeFolders`). Pas de choix du mois sur l'aperçu : il suit celui du calendrier (seuls les TJM et les crédits en dépendent). Jour du mois : 1 à 31, sinon on ne valide pas (`shared/lib/day.ts`). Barre latérale à la couleur de l'entité. Une ligne s'édite seule, dans un panneau à droite en large (`LineSheet`, `Sheet side`, `model/lines.ts` : désignée par dossier et position) et se glisse sur un bloc ou un dossier de l'arborescence (`components/drag.ts`) . Le formulaire ne change pas de dossier : une ligne reste là où on l'a ouverte. Un crédit est rangé dans un dossier comme un sous-dossier (tag « Crédit », dans l'arborescence `FolderNav` aussi) : sa mensualité est une dépense (`period: 'loan'`), un clic mène à son détail. Le dossier ouvert compte toujours ; l'interrupteur « Compté » éteint le retire du total de son parent, où sa ligne est grisée. Écran `/e/:entité/cra` (`FreelanceScreen`) : calendrier (tous les jours ouvrés travaillés de base, un clic raye un jour) et, à droite, les lignes au TJM de l'entité avec leur chemin ; `?ligne=` (calendrier) choisit celle dont on change le TJM. Ouvrir une ligne au TJM depuis l'aperçu mène ici (`state.back` : la flèche y ramène) ; la ligne s'y supprime. Cotisations : plus saisies ni déduites (champ `charges` gardé pour plus tard). Prélèvements (`day`, `model/debits.ts`). Lignes au TJM (`period: 'day'`, calendriers du CRA) et lignes liées à un crédit chiffrées par mois (`model/resolve.ts`). Clé localStorage `tables` |
| `src/modules/cra/` | Ex-cranr. Clé `cranr` : calendrier principal à la racine, ceux des autres lignes freelance sous `others` |
| `src/modules/loans/` | Ex-Amorti. Propres à une entité (`entity` ; un crédit plus ancien suit le dossier qui porte sa mensualité, sinon la première entité : `budget/model/entityLoans.ts`), sous `/e/:entité/credits` (`useCreditsPath`). Assurance et jour de prélèvement facultatifs ; à la création, `app/LoanNewPage.tsx` ajoute la ligne liée au dossier d'où l'on vient ; supprimer le crédit retire cette ligne. Clé `credits` (+ anciennes clés à plat `credit`, `taux`… relues en secours) |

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
- Couleurs uniquement via les variables de `src/shared/theme/tokens.css` (noir, blanc, gris ; thème clair et sombre). Seule exception : les fonds d'icône d'entité `--entity-*`, choisis par l'utilisateur.
- Les clés et formats localStorage restent ceux des apps d'origine : toute évolution de format passe par la fonction `read…` du store, qui doit continuer à relire l'ancien.
