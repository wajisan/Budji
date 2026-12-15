# Comparer un export Linxo et une entité

**Statut : en attente** (décidé le 15 décembre 2026). Rien n'est codé. Ne pas commencer sans demande de waji.

## Ce que ça fait

Budji contient ce qui est *prévu* chaque mois ; Linxo, ce qui est *réellement passé* sur les comptes. On donne un export Linxo et une entité, une IA rapproche les deux et liste les écarts, pour remettre l'entité à jour :

| Écart | Exemple |
|---|---|
| Absent de Budji | un abonnement prélevé chaque mois, sans ligne dans l'entité |
| Absent de la banque | une ligne de l'entité qui n'est plus prélevée (résiliée, oubliée) |
| Montant différent | une assurance prévue à 40 €, prélevée à 43 € |
| Jour différent | prévu le 5, prélevé le 10 |

L'IA sert à rapprocher les libellés : celui de la banque ressemble rarement au nom choisi dans Budji.

## Entrées

- **Linxo** : l'export CSV des opérations. Format à relever sur un vrai fichier (colonnes, séparateur, encodage, signe des montants) : aucun n'a encore été vu. Prévoir plusieurs mois, pour distinguer un prélèvement récurrent d'un achat ponctuel.
- **Budji** : l'export JSON d'une entité (`src/modules/budget/model/exchange.ts`), déjà pensé pour être lu par une IA (`lisezMoi`).

## À prendre en compte

- Un jour chômé repousse un prélèvement au jour ouvré suivant, parfois au mois d'après (`model/debits.ts`) : ce n'est pas un écart de jour.
- Une opération peut couvrir plusieurs lignes d'un dossier, et inversement.
- Un virement entre entités (`virement`) n'est ni un vrai revenu ni une vraie dépense.
- Les lignes sans jour sont des budgets (courses, sorties) : à comparer à un total mensuel, pas à une opération.
- Un export Linxo peut réunir plusieurs comptes, donc plusieurs entités : ne garder que ceux de l'entité comparée.

## Deux façons de le faire

1. **À la main, avec un agent (conseillé pour commencer)** : donner les deux fichiers à Claude, qui rend la liste des écarts. Aucun code, et de quoi vérifier que le résultat est utile. Le contenu des fichiers passe par Claude.
2. **Dans l'app** : importer le CSV depuis l'entité, voir les écarts, les appliquer un par un après validation, jamais d'office. Il faut un appel à une API d'IA depuis le serveur (clé payante, jamais côté page), et les opérations bancaires partent chez le fournisseur à chaque comparaison.

## À décider à la reprise

- À la main ou dans l'app ; dans l'app, quel fournisseur, et quelles données retirer avant l'envoi.
- En mode invité, l'app n'appelle pas le serveur : réserver la fonction aux comptes ?
- Conserver ou non l'export Linxo après la comparaison (par défaut : non).
