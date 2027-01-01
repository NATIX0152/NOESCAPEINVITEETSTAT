# NOESCAPEINVITEETSTAT

Bot Discord en français.

| Commande | Effet |
| --- | --- |
| `-vc` | Statistiques du serveur : membres, en ligne, en vocal, en stream |
| `-perms` | Tous les rôles, du plus bas au plus haut |
| `-invite <id>` | Nombre d'invitations de la personne (une mention marche aussi) |

## Installation

1. Sur le [portail développeur Discord](https://discord.com/developers/applications), crée une application, puis dans **Bot** :
   - copie le token (ne le partage jamais) ;
   - active **Server Members Intent** et **Message Content Intent**.
2. Dans **OAuth2 > URL Generator**, coche `bot`, puis les permissions **Voir les salons**, **Envoyer des messages**, **Intégrer des liens** et **Gérer le serveur** (nécessaire pour lire les invitations). Ouvre le lien généré pour ajouter le bot.
3. Avec [Node.js](https://nodejs.org) 20.12 ou plus récent :

```bash
npm install
cp .env.example .env   # puis colle le token dans .env
npm start
```

## Hébergement sur Render

**New > Web Service**, choisis ce dépôt, puis :

- **Build Command** : `npm install`
- **Start Command** : `npm start`
- **Instance Type** : Free
- **Environment Variables** : `DISCORD_TOKEN` = le token du bot

Le disque gratuit est effacé à chaque redémarrage ou déploiement : `data/invites.json` repart alors de zéro et seules les invitations encore actives sont comptées.

## À savoir sur `-invite`

- Le bot compte les personnes arrivées via les liens de l'utilisateur. Quelqu'un qui part, ou revient, n'est pas déduit.
- Discord efface les invitations expirées ou supprimées : celles d'avant l'ajout du bot sont perdues. Ensuite, le bot les conserve dans `data/invites.json`. Garde ce fichier si tu changes d'hébergeur.
- Les arrivées pendant que le bot est éteint peuvent manquer si le lien expire entre-temps.
