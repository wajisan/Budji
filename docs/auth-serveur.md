# Comptes et données côté serveur

> **Statut : conception, à valider.** Ce document décrit ce qu'on ajoute à Budji (une app 100 % navigateur jusqu'ici) pour avoir des comptes et des données hébergées, tout en gardant un mode invité. Il est écrit pour servir de recette à d'autres projets : les parties propres à Budji sont signalées.

## Ce qu'on veut

- **Mode invité** : l'app marche comme avant, tout reste dans le navigateur, aucun appel au serveur.
- **Compte** : e-mail + mot de passe. Les données sont sur le serveur et sur chaque appareil connecté, synchronisées, et l'app continue de marcher hors connexion.
- **Inscription sur validation** : une inscription crée une *demande* ; le super-admin (`dev@wajitech.fr`) l'accepte ou la refuse depuis l'app. Pas de connexion tant qu'elle n'est pas acceptée.
- **Aucun tiers** : pas d'Auth0, Clerk, Firebase, ni de serveur d'identité séparé. Tout tient dans le serveur de l'app.
- **Public** : on retire la garde Tailscale de `budji.wajitech.fr` une fois l'auth en place.

## Choix techniques

| Sujet | Choix | Pourquoi |
|---|---|---|
| Serveur | Bun + Hono (+ zod pour valider les entrées), un seul conteneur qui sert le front et `/api` | Même pile que bigbody ; Hono est petit et sans dépendance |
| Base | SQLite (`bun:sqlite`, WAL) dans un volume `/data` | Rien à faire tourner à côté, sauvegarde par l'API backup comme les autres apps |
| Mot de passe | `Bun.password` (argon2id, paramètres par défaut) | Natif, aucune lib ; argon2id est l'algorithme recommandé (OWASP) |
| Session | Jeton aléatoire de 32 octets dans un cookie `HttpOnly; Secure; SameSite=Lax`, seul son **SHA-256** est stocké | Révocable côté serveur ; une fuite de la base ne donne pas de session valide ; pas de JWT (non révocable, inutile ici) |
| Lib d'auth | Aucune | Le besoin (mot de passe, sessions, validation admin) tient en ~300 lignes lisibles. Better Auth ferait le travail mais apporte bien plus que nécessaire |

## Modèle de données (serveur)

```sql
users (
  id TEXT PRIMARY KEY,              -- aléatoire
  email TEXT UNIQUE NOT NULL,       -- minuscules, sans espaces
  password_hash TEXT NOT NULL,      -- argon2id (format PHC)
  role TEXT NOT NULL,               -- 'admin' | 'user'
  status TEXT NOT NULL,             -- 'pending' | 'active' | 'rejected' | 'disabled'
  created_at INTEGER, approved_at INTEGER,
  must_change_password INTEGER DEFAULT 0
)
sessions (
  token_hash TEXT PRIMARY KEY,      -- sha256(jeton du cookie)
  user_id TEXT NOT NULL,
  created_at INTEGER, last_seen INTEGER, expires_at INTEGER,
  user_agent TEXT                   -- pour la liste « mes appareils »
)
documents (                         -- propre à Budji : un document par store
  user_id TEXT, key TEXT,           -- key : 'tables' | 'cranr' | 'credits'
  data TEXT NOT NULL,               -- JSON, même format que le localStorage
  rev INTEGER NOT NULL,             -- +1 à chaque écriture
  updated_at INTEGER,
  PRIMARY KEY (user_id, key)
)
attempts (                          -- limitation des essais
  scope TEXT, at INTEGER            -- scope : 'ip:<ip>' ou 'email:<email>'
)
```

## Parcours

### Inscription
1. `POST /api/auth/signup {email, password}` → crée l'utilisateur en `pending`.
2. La réponse est **la même que l'e-mail existe déjà ou non** (« demande envoyée ») : on ne révèle pas qui a un compte.
3. Le super-admin voit un compteur de demandes en attente dans l'app (écran Administration) et accepte ou refuse.
4. Pas d'e-mail envoyé (il faudrait un serveur SMTP, donc un tiers ou un serveur mail à maintenir) : le demandeur réessaie de se connecter ; tant que c'est en attente, la connexion répond « demande en attente de validation ».

### Connexion
- `POST /api/auth/login {email, password}` → vérifie le hash (on hache **même si l'e-mail est inconnu**, pour un temps de réponse identique), crée une session, pose le cookie.
- Session de 30 jours, prolongée à l'usage (`last_seen`), révoquée à la déconnexion.
- Changer son mot de passe révoque toutes les autres sessions.
- « Mes appareils » : liste des sessions, déconnexion à distance.

### Mot de passe oublié
Sans e-mail, c'est l'admin qui débloque : il génère un **mot de passe temporaire** pour l'utilisateur (affiché une fois), avec `must_change_password` → l'utilisateur doit le changer à la connexion suivante. Toutes ses sessions sont révoquées.

### Création du super-admin
Jamais par l'inscription publique (quelqu'un pourrait réserver l'e-mail avant toi). Une commande dans le conteneur :

```bash
docker exec -it <conteneur> bun server/cli.ts admin dev@wajitech.fr   # demande le mot de passe au clavier
```

Elle sert aussi à réinitialiser le mot de passe admin. Ordre de mise en ligne : déployer **avec** la garde Tailscale, créer l'admin, tester, puis retirer la garde.

## Sécurité

- **Mot de passe** : 12 caractères minimum, 256 maximum, aucune règle de composition (recommandation NIST 800-63B). Jamais journalisé.
- **Limitation des essais** : 5 échecs par e-mail et 20 par IP sur 15 minutes → 429. L'IP vient de `X-Forwarded-For` posé par Traefik (seul le dernier saut est pris en compte).
- **CSRF** : cookie `SameSite=Lax` + toute requête qui modifie (`POST`, `PUT`, `DELETE`) doit avoir un en-tête `Origin` égal à l'origine de l'app et un corps JSON.
- **En-têtes** : `Content-Security-Policy` stricte (`default-src 'self'`), `X-Content-Type-Options: nosniff`, `Referrer-Policy: same-origin`, `frame-ancestors 'none'`. HSTS par Traefik.
- **Isolation** : chaque requête de données filtre par `user_id` de la session ; jamais d'id d'utilisateur venant du client.
- **Tailles** : corps limité (1 Mo par document), validation zod de toutes les entrées.
- **Admin** : les routes `/api/admin/*` vérifient `role = 'admin'` côté serveur ; un admin ne peut ni se désactiver ni retirer son propre rôle.
- **Ce qu'on ne fait pas (et pourquoi)** : pas de chiffrement de bout en bout des données (le serveur doit pouvoir les fusionner ; à envisager si des tiers ont des comptes et que la confiance dans le VPS devient une question), pas de 2FA (ajoutable plus tard : TOTP ou passkey).

## Synchronisation (propre à Budji, mais le principe se réutilise)

### Côté navigateur
- **Invité** : les clés localStorage d'origine (`tables`, `cranr`, `credits`), inchangées.
- **Connecté** : les mêmes données sous un espace par utilisateur, `budji:u:<id>:tables`, etc. Les données invitées ne sont jamais touchées ni effacées par un compte.
- Changer de mode (connexion, déconnexion, invité) recharge la page : les stores sont des singletons, c'est le plus sûr.
- `createPersistedStore` reçoit le préfixe de l'espace actif ; rien ne change dans les modèles des modules.
- Le thème (`theme`) reste propre à l'appareil.

### Protocole
- `GET /api/sync` → `{ tables: {rev, data}, cranr: {…}, credits: {…} }`.
- `PUT /api/sync/:key {baseRev, data}` → `200 {rev}` si `baseRev` est la révision du serveur, sinon `409 {rev, data}`.
- Le navigateur garde pour chaque clé la **dernière version synchronisée** (la « base ») et sa `rev`.
- Après une modification locale : envoi après 1 s de calme. Au démarrage, au retour sur l'onglet, au retour du réseau et toutes les 5 minutes : récupération.

### Conflits (deux appareils ont modifié)
Sur un 409, fusion à trois voies **par élément**, entre la base, la version locale et celle du serveur :

| Store | Élément |
|---|---|
| `tables` | un dossier (`Notebook.id`) |
| `credits` | un crédit (`Loan.id`) |
| `cranr` | un calendrier (racine, ou une entrée de `others`) |

- Modifié d'un seul côté : on prend ce côté. Ajouté ou supprimé d'un seul côté : on l'applique.
- Modifié des deux côtés : la version **locale** gagne (c'est la dernière intention sur cet appareil), l'autre est perdue pour cet élément.
- Puis on renvoie le résultat avec la nouvelle `baseRev`.

Chaque module fournit sa fonction d'identification des éléments par son `index.ts` ; la fusion générique vit dans `src/shared/sync/`, testée.

### Hors connexion
L'app démarre sur la copie locale de l'utilisateur dont la session est mémorisée, avec un indicateur « hors ligne » / « modifications en attente ». Si le serveur répond 401 (session expirée ou révoquée) : retour à l'écran de connexion, les modifications non envoyées sont gardées et repartent après la reconnexion.

### Invité → compte
À la première connexion sur un appareil qui a des données invitées : « Importer vos données de cet appareil dans votre compte ? » avec la liste des entités. Même règle que l'import JSON existant (`model/exchange.ts`) : une entité de même id est remplacée. Les données invitées restent sur l'appareil.

## Écrans ajoutés (Budji)

- Accueil (`/`) : en tête, « Se connecter » / « Mode invité » si rien n'est choisi ; sinon l'e-mail et l'état de synchro.
- `/connexion`, `/inscription` (avec le message « demande envoyée »).
- `/compte` : changer le mot de passe, mes appareils, se déconnecter, supprimer mon compte (efface ses documents et sessions).
- `/admin` (admin seulement) : demandes en attente (accepter, refuser), utilisateurs (désactiver, mot de passe temporaire).

## Organisation du dépôt

```
server/
  index.ts        Hono : /api, fichiers de dist/, index.html pour les routes du front, en-têtes de sécurité
  db.ts           ouverture et migrations
  auth.ts         inscription, connexion, sessions, middleware requireUser / requireAdmin
  rateLimit.ts
  admin.ts
  sync.ts         documents et révisions
  cli.ts          création / réinitialisation de l'admin
  *.test.ts       bun test
src/shared/auth/  état de session côté front, appels /api/auth
src/shared/sync/  moteur de synchro et fusion à trois voies
```

## Déploiement (VPS wajitech)

- `Dockerfile` : build du front avec Bun, puis `bun server/index.ts` sur le port 8080 (nginx disparaît).
- Coolify : « Ports Exposes » 80 → 8080, volume persistant sur `/data`, variables `ADMIN_EMAIL`, `APP_ORIGIN=https://budji.wajitech.fr`.
- Sauvegarde : ajouter `budji.sqlite` à `scripts/backup.sh` du dépôt infra (copie SQLite par l'API backup).
- Garde Tailscale : supprimer `budji-tailscale-guard.yaml` (VPS et dépôt infra) **après** la création de l'admin et les tests.
- Inventaire `VPS.md` mis à jour, commit dans infra.

## Étapes de réalisation

1. Serveur : base, auth, limitation, admin, CLI, tests.
2. Sync serveur : documents, révisions, 409, tests.
3. Front : espace par utilisateur dans `createPersistedStore`, écrans connexion, inscription, compte, admin.
4. Moteur de synchro et fusion à trois voies, tests ; import invité → compte.
5. Dockerfile, dev local (`bun run dev` lance le front et l'API), doc (AGENTS.md, README, ce fichier passé de « conception » à « référence »).
6. Mise en ligne : merge sur `master`, Coolify (port, volume, variables), admin, tests, sauvegarde, retrait de la garde, infra.
