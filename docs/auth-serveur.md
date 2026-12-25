# Comptes et données côté serveur

Comment Budji, une app 100 % navigateur à l'origine, a gagné des comptes et des données hébergées tout en gardant un mode invité. Écrit pour servir de **recette** à d'autres projets : ce qui est propre à Budji est signalé, le reste se reprend tel quel.

## En bref

- **Mode invité** : l'app marche comme avant, tout reste dans le navigateur, aucun appel au serveur.
- **Compte** : e-mail + mot de passe. Les données sont sur le serveur et sur chaque appareil connecté, synchronisées ; l'app continue de marcher hors connexion.
- **Inscription sur validation** : une inscription crée une demande ; le super-admin l'accepte ou la refuse dans l'app.
- **Aucun tiers, aucune dépendance** côté serveur : Bun fournit HTTP (`Bun.serve`), SQLite (`bun:sqlite`) et argon2id (`Bun.password`). Le code d'auth tient en quelques centaines de lignes lisibles.

## Fichiers

| Fichier | Rôle | Réutilisable |
|---|---|---|
| `server/db.ts` | Schéma SQLite, migrations idempotentes | oui (retirer `documents` si autre modèle) |
| `server/auth.ts` | Utilisateurs, mots de passe, sessions | oui, tel quel |
| `server/rateLimit.ts` | Limitation des essais (fenêtre glissante en base) | oui, tel quel |
| `server/http.ts` | JSON borné, cookie, contrôle d'origine (CSRF), IP derrière proxy | oui, tel quel |
| `server/app.ts` | Routeur, routes auth/compte/admin/synchro, fichiers du front, en-têtes de sécurité | oui ; nom du cookie à changer |
| `server/sync.ts` | Documents par utilisateur avec révision | le principe ; les clés sont propres à Budji |
| `server/cli.ts` | Création du super-admin, liste des comptes | oui |
| `server/index.ts` | Démarrage, variables d'environnement | oui |
| `server/app.test.ts` | Tests de bout en bout de l'API (`bun test`) | oui |
| `src/shared/storage/space.ts` | Espace invité ou compte, préfixe des clés localStorage | oui |
| `src/shared/auth/` | Appels à l'API, état de session | oui |
| `src/shared/sync/` | Moteur de synchro, fusion à trois voies (`merge.ts`, testé) | oui |
| `src/app/auth/` | Écrans : bienvenue, connexion, demande de compte, compte, administration, import invité | à adapter au style du projet |

## Serveur

### Base

```
users      id, email (unique, minuscules), password_hash (argon2id, format PHC), role ('admin'|'user'),
           status ('pending'|'active'|'rejected'|'disabled'), must_change_password, created_at, approved_at
sessions   token_hash (SHA-256 du jeton), user_id → users (ON DELETE CASCADE), created_at, last_seen, expires_at, user_agent
documents  (user_id, key) → data JSON, rev, updated_at             -- propre à Budji
attempts   scope ('login-ip:…', 'login-email:…', 'signup:…'), at   -- limitation de débit
```

Une seule base `budji.sqlite` (mode WAL) dans `DATA_DIR`. Supprimer un utilisateur supprime ses sessions et ses documents.

### Routes

| Méthode | Route | Rôle |
|---|---|---|
| GET | `/api/health` | Sonde |
| GET | `/api/auth/me` | Utilisateur de la session (+ `pendingCount` pour l'admin) ; 401 sinon |
| POST | `/api/auth/signup` | `{email, password}` → 202 « demande envoyée », toujours la même réponse |
| POST | `/api/auth/login` | `{email, password}` → cookie de session ; 403 `pending` / `disabled` |
| POST | `/api/auth/logout` | Révoque la session, efface le cookie |
| POST | `/api/account/password` | `{current, next}` ; ferme les autres sessions |
| GET / DELETE | `/api/account/sessions[/:id]` | Mes appareils ; déconnexion à distance |
| DELETE | `/api/account` | `{password}` ; supprime le compte (refusé à l'admin) |
| GET | `/api/admin/users` | Liste (demandes en attente d'abord) |
| POST | `/api/admin/users/:id/{approve,reject,enable,disable,reset-password}` | `reset-password` renvoie un mot de passe temporaire, affiché une fois |
| DELETE | `/api/admin/users/:id` | Supprime un compte et ses données |
| GET | `/api/sync` | `{docs: {clé: {rev, data}}}` |
| PUT | `/api/sync/:key` | `{baseRev, data}` → `{rev}`, ou 409 `{rev, data}` si `baseRev` n'est plus la révision du serveur |

Toute autre route sert le front (`dist/`), `index.html` pour les routes de l'app.

### Sécurité

- **Mots de passe** : argon2id (`Bun.password`, paramètres par défaut). 12 caractères minimum, 256 maximum, aucune règle de composition (NIST 800-63B). Un e-mail inconnu est vérifié contre un hash jetable : même temps de réponse, on ne révèle pas qui a un compte. L'inscription répond pareil que l'adresse soit prise ou non.
- **Sessions** : jeton aléatoire de 32 octets dans un cookie `__Host-budji_session; HttpOnly; Secure; SameSite=Lax; Path=/`. La base ne garde que son SHA-256 : une copie de la base n'ouvre aucune session. 30 jours, prolongés à l'usage ; un compte désactivé perd ses sessions ; changer son mot de passe ferme les autres.
- **Limitation** : 5 échecs de connexion par e-mail et 20 par IP sur 15 minutes, 5 inscriptions par IP par heure → 429.
- **CSRF** : toute requête qui modifie doit porter un en-tête `Origin` égal à `APP_ORIGIN` (ou, sans cette variable, de même hôte que la requête) et un corps JSON. Avec `SameSite=Lax`, un autre site ne peut ni lire ni écrire.
- **IP** : derrière Traefik (`TRUST_PROXY=true`), le dernier élément de `X-Forwarded-For`, le seul que le client ne peut pas falsifier.
- **En-têtes** : CSP stricte (`default-src 'self'`, le script en ligne d'`index.html` autorisé par son empreinte, calculée au démarrage), `nosniff`, `frame-ancestors 'none'`, `Referrer-Policy: same-origin`. HSTS par Traefik.
- **Isolation** : l'utilisateur vient toujours de la session, jamais du client. Les routes `/api/admin/*` vérifient le rôle côté serveur ; l'admin ne peut ni se désactiver ni se supprimer.
- **Entrées** : corps bornés (4 Ko pour l'auth, 1 Mo par document), validés à la main.
- **Pas fait, volontairement** : envoi d'e-mails (il faudrait un SMTP), 2FA ou passkeys (ajoutables : TOTP, ou SimpleWebAuthn), chiffrement de bout en bout (le serveur doit pouvoir fusionner).

### Doorman

[Doorman](https://doorman.wajitech.fr) gère les comptes de toutes les apps de waji. Il appelle `/api/doorman/v1/users` (liste, accepter, refuser, désactiver, réactiver, mot de passe temporaire) avec `Authorization: Bearer <DOORMAN_TOKEN>`. Sans cette variable, ces routes répondent 404. Budji ne connaît pas Doorman : s'il est arrêté, rien ne change ici.

`server/doorman.ts` et `server/doorman.test.ts` sont les mêmes fichiers que dans bigbody : une modification se recopie. Contrat : `docs/api.md` du dépôt doorman.

### Super-admin

Jamais créé par l'inscription publique (quelqu'un pourrait réserver l'adresse avant). Dans le conteneur :

```bash
bun server/cli.ts admin dev@wajitech.fr   # crée l'admin, ou réinitialise son mot de passe ; saisie sans écho
bun server/cli.ts approve ami@exemple.fr  # accepte une demande, si Doorman est arrêté
bun server/cli.ts users                   # liste les comptes
```

Mot de passe oublié d'un utilisateur : l'admin génère un mot de passe temporaire (Administration) ; l'utilisateur doit le changer à la connexion suivante, la synchro est bloquée d'ici là (403 `must_change_password`).

### Variables

| Variable | Défaut | Rôle |
|---|---|---|
| `API_PORT` | 8080 | Port d'écoute |
| `DATA_DIR` | `./data` | Dossier de la base (volume en production) |
| `DIST_DIR` | `./dist` | Front construit ; vide en dev (Vite le sert) |
| `APP_ORIGIN` | vide | Origines admises, séparées par des virgules (ex. `https://budji.wajitech.fr`) |
| `COOKIE_SECURE` | `true` | `false` seulement en dev sur http://localhost |
| `TRUST_PROXY` | `false` | `true` derrière Traefik (l'image le met) |

## Navigateur

### Espaces de stockage

`src/shared/storage/space.ts` choisit l'espace au chargement, d'après `budji:space` dans le localStorage :

- **invité** (ou rien de choisi) : les clés d'origine (`tables`, `cranr`, `credits`), jamais envoyées ;
- **compte** : les mêmes données sous `budji:u:<id>:<clé>`, plus `budji:u:<id>:sync:<clé>` (dernière version synchronisée et sa révision).

`createPersistedStore` préfixe sa clé selon l'espace, sauf les réglages propres à l'appareil (`device: true`, le thème). Changer d'espace recharge la page : les stores sont des singletons. La déconnexion efface la copie du compte (appareil partagé) ; les données invitées ne sont jamais touchées. Un compte commence vide ; l'exemple de départ est réservé à l'invité.

### Synchro

`src/shared/sync/engine.ts`, démarré par `src/app/sync.ts` qui liste les stores (propre à Budji : `tables`, `credits`, `cranr`).

- Pour chaque store, on garde la **base** (dernière version échangée avec le serveur) et sa révision.
- Modification locale → envoi après 1 s de calme (`PUT` avec la révision connue).
- Au démarrage, au retour sur l'onglet, au retour du réseau et toutes les 5 minutes → récupération (`GET`).
- Premier passage d'un store sur un appareil : si le serveur a déjà un document, il fait foi.
- **Conflit** (409, ou le serveur a avancé alors qu'on a modifié) : fusion à trois voies par élément (`merge3`), puis renvoi.

| Store | Élément |
|---|---|
| `tables` | un dossier (`id`) |
| `credits` | un crédit (`id`) |
| `cranr` | un calendrier (le principal, ou une entrée de `others`) |

Règles de `merge3` : changé d'un seul côté → ce côté ; changé des deux → l'appareil l'emporte ; supprimé d'un côté et modifié de l'autre → la version modifiée est gardée. Ordre : celui de l'appareil, puis les ajouts du serveur.

Hors connexion, l'app travaille sur la copie locale (« Hors ligne · modifications en attente ») et renvoie au retour du réseau. Session expirée (401) : écran de reconnexion, la copie locale est gardée et repart ensuite.

### Invité → compte

À la première connexion d'un compte sur un appareil qui a des données invitées (autres que l'exemple de départ), et **après la première synchro** (sinon la copie du serveur écraserait l'import), l'app propose de les copier dans le compte. Même règle que l'import d'un fichier : une entité de même identifiant est remplacée. Proposé une fois par compte et par appareil (`budji:guest-import-asked:<id>`).

## Développement

```bash
bun run dev                                          # Vite (PORT, 9012) + API (API_PORT, 9013) ; Vite relaie /api
printf 'mot-de-passe-dev\nmot-de-passe-dev\n' | bun run admin admin moi@exemple.fr
bun run test                                         # vitest (front) puis bun test server
```

En dev le cookie n'a pas `Secure` (`COOKIE_SECURE=false`) et s'appelle `budji_session`. Le relais de Vite garde l'en-tête `Host` (pas de `changeOrigin`) : le contrôle d'origine passe.

## Déploiement (VPS wajitech, Coolify)

- Image : build du front avec Bun, puis `bun server/index.ts` en utilisateur `bun`, port 8080, volume `/data`, sonde `/api/health`.
- Coolify : « Ports Exposes » 8080, volume persistant sur `/data`, variable `APP_ORIGIN=https://budji.wajitech.fr`.
- Après le premier déploiement : `docker exec -it <conteneur> bun server/cli.ts admin dev@wajitech.fr`.
- Sauvegarde : `budji.sqlite` par l'API backup de SQLite, comme les autres apps (`scripts/backup.sh` du dépôt infra).
- Mise en public : retirer la garde Tailscale **après** la création de l'admin et un essai.

## Reprendre pour un autre projet

1. Copier `server/` (sans `sync.ts` si le modèle de données diffère), adapter `db.ts`, le nom du cookie et les routes métier.
2. Copier `src/shared/storage/space.ts`, `src/shared/auth/`, `src/shared/sync/` ; faire préfixer les clés du stockage par `spaceKey`.
3. Lister les stores à synchroniser et leur découpage en éléments (`byId` pour un tableau d'objets à `id`, sinon un `ItemSpec` maison).
4. Écrans : partir de `src/app/auth/`.
5. Dockerfile (deux étapes, utilisateur non privilégié, volume), variables, sauvegarde, garde.
