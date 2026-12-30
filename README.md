# MON-CM

Un carnet qui trouve tes posts. MON-CM pose une question sur ce que tu as vécu, surligne ce qui a de la valeur dans ta réponse, puis en tire un texte par réseau (LinkedIn, Instagram, TikTok, Facebook). Rien n'est publié sans validation.

## Essayer tout de suite

```bash
npm install
npm run dev
```

Sans configuration, l'application s'ouvre en **mode démo** : données dans le navigateur, textes produits par des modèles simples, sans IA.

## Ce que contient cette version

- Accueil adaptatif en 4 étapes : situation, objectif, temps, réseaux. Il règle les thèmes, le ton et le rythme.
- Page du jour : une question, avec une seule relance si la réponse est vague.
- Passages surlignés et note du CM dans la marge. Le carnet se feuillette page par page.
- Un texte par réseau. S'il manque de la matière, l'agent pose une question au lieu d'écrire.
- Approuver, corriger ou refuser. Un motif peut devenir une règle.
- Comptes par lien e-mail, export et suppression des données.

Pas encore : publication automatique, paiement, veille, statistiques, gestion de plusieurs clients.

## Organisation

| Dossier | Rôle |
|---|---|
| `src/` | Application React (écrans dans `ui/`, logique dans `lib/`) |
| `shared/` | Types, consignes de l'agent et formats de réponse |
| `server/`, `api/` | Serveur : session, quota, appel à Claude, suppression de compte |
| `supabase/migrations/` | Base de données et règles d'accès |
| `tests/` | Cloisonnement des comptes, serveur, parcours de l'agent |

```bash
npm test
```

## Sécurité

- Chaque ligne appartient à un utilisateur. PostgreSQL (RLS) refuse l'accès aux autres, et les tests le vérifient.
- Les clés secrètes restent sur le serveur. Ne jamais les préfixer par `VITE_`, ni les enregistrer dans ce dépôt.
- Le quota mensuel d'appels est tenu par la base : 20 en gratuit, 150 en Pro.
- Le serveur lit lui-même le dossier de l'utilisateur ; le navigateur n'envoie que des identifiants et sa réponse.

Mise en ligne : [docs/MISE-EN-LIGNE.md](docs/MISE-EN-LIGNE.md).
