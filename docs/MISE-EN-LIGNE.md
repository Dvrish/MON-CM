# Mise en ligne

## 1. Supabase (comptes et données)

1. Créer un projet sur supabase.com.
2. Dans **SQL Editor**, exécuter les fichiers de `supabase/migrations/`, dans l'ordre de leur nom.
3. Dans **Authentication**, garder la connexion par e-mail et régler l'adresse du site (Site URL) sur celle de l'étape 3.
4. Relever l'adresse du projet, la clé publique (`anon`) et la clé secrète (`service_role`).

Avant d'ouvrir au public, brancher un vrai service d'envoi d'e-mails (SMTP) : celui fourni par défaut est réservé aux essais.

## 2. Claude (IA)

1. Créer une clé sur platform.claude.com, dans un espace réservé à MON-CM.
2. **Fixer une limite de dépense mensuelle** dans la console. Le quota de l'application limite chaque compte, pas le nombre de comptes créés.

Le modèle par défaut, `claude-opus-5-6`, implique une conservation des échanges pendant 30 jours chez Anthropic : à mentionner dans la politique de confidentialité. `CLAUDE_MODEL` permet d'en choisir un autre, par exemple `claude-sonnet-5-6`, moins cher.

## 3. Vercel (site et serveur)

1. Importer ce dépôt.
2. Saisir les variables de `.env.example` dans **Settings > Environment Variables**. Jamais dans un fichier du dépôt.
3. Déployer, puis reporter l'adresse obtenue dans Supabase (étape 1.3).

## 4. Vérifier

- Se connecter avec deux adresses différentes : aucune donnée de l'une n'apparaît chez l'autre.
- Répondre à une question, créer des posts, en approuver un.
- Dans Réglages, le compteur d'appels augmente.
- Supprimer un compte de test.

## Avant d'encaisser

- Contrôle de sécurité par une personne extérieure.
- Conditions d'utilisation et politique de confidentialité.
- Passer un compte en Pro se fait pour l'instant à la main, dans la table `subscriptions`.
