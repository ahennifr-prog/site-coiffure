# Carte de fidélité ALIA coiffure

## Ce que ça fait
- **Cliente** : elle scanne le QR code « fidélité » (onglet **QR code** de la gestion) et arrive sur `/fidelite`.
  Elle donne son prénom et son téléphone et coche le consentement : sa carte s'ouvre (`/carte/…`) avec ses tampons et son QR code.
  - **Android** : bouton **Ajouter à Google Wallet** (une fois Google Wallet activé, voir plus bas). La carte se met à jour
    toute seule à chaque tampon, avec une notification quand la récompense est prête.
  - **iPhone** : bouton **Garder ma carte sur l'iPhone**, qui explique comment l'ajouter à l'écran d'accueil (Partager, puis
    Sur l'écran d'accueil). L'icône ALIA ouvre directement sa carte, toujours à jour. (Une vraie carte Apple Wallet demande un
    compte Apple Developer payant : non fait.)
  - Une carte par numéro. Si la cliente se réinscrit avec le même prénom et le même numéro, elle retrouve sa carte
    (un numéro seul ne suffit pas : personne ne peut ouvrir la carte d'une autre cliente en tapant son numéro).
- **Salon** (onglet **Fidélité** de `/gestion`) :
  - **Scanner la carte** : ouvre la caméra et lit le QR code de la carte (Wallet ou écran du téléphone). On peut aussi taper le code `FID-XXXXXX`.
  - **Ajouter un tampon**, ou **Offrir la récompense** quand la carte est complète (elle repart alors de zéro), ou **Retirer le dernier tampon** en cas d'erreur.
  - Un tampon par jour maximum, avec la possibilité d'en ajouter un second après confirmation (réglable).
  - Statistiques (cartes, clientes revenues, tampons, récompenses), liste des clientes, export Excel.
  - Réglages : nombre de tampons (3 à 20), récompense, précision, inscriptions ouvertes ou en pause.
- Le jeu propose aussi « Créer ma carte fidélité » sous le code cadeau.
- **Données** : prénom, téléphone, historique des tampons. Elles sont supprimées automatiquement après 2 ans sans visite.
  Le texte figure sur `/reglement#fidelite`. Aucun lien avec les avis Google.

## Activer Google Wallet (gratuit, environ 20 minutes et quelques jours de validation Google)
1. **Compte émetteur** : https://pay.google.com/business/console, puis **Google Wallet API**, puis **Commencer**.
   Nom de l'entreprise : ALIA coiffure. Notez l'**Issuer ID** (une longue suite de chiffres).
2. **Compte de service** : https://console.cloud.google.com
   1. Créez un projet (par exemple `alia-wallet`).
   2. **API et services**, puis **Bibliothèque** : activez **Google Wallet API**.
   3. **IAM et administration**, puis **Comptes de service**, puis **Créer un compte de service** (nom `alia-wallet`, aucun rôle à ajouter).
   4. Ouvrez le compte créé, onglet **Clés**, **Ajouter une clé**, **Créer une clé**, **JSON** : un fichier se télécharge. Gardez-le secret.
3. **Autoriser ce compte** : retournez dans la Google Pay & Wallet Console, **Google Wallet API**, onglet **Utilisateurs**,
   puis **Inviter un utilisateur**. Collez l'adresse du compte de service (`…@….iam.gserviceaccount.com`), rôle **Développeur**.
4. **Netlify** (site `jeu-aliacoiffure`, **Project configuration**, puis **Environment variables**) :
   | Key | Value |
   | --- | --- |
   | `GOOGLE_WALLET_ISSUER_ID` | l'Issuer ID de l'étape 1 |
   | `GOOGLE_WALLET_SERVICE_ACCOUNT` | tout le contenu du fichier JSON de l'étape 2 (copier-coller) |

   Puis **Deploys**, **Trigger deploy**. L'onglet Fidélité affiche alors « Google Wallet : Activé ».
5. **Mode test, puis publication** : au début, Google n'accepte la carte que pour les comptes de test. Ajoutez votre adresse
   Gmail dans la console (**Google Wallet API**, **Utilisateurs de test**), testez sur votre Android, puis cliquez sur
   **Demander l'accès en production**. Google valide en général en quelques jours. Ensuite, toutes les clientes peuvent ajouter la carte.

## Technique
- Code : `lib/fidelite.ts` (cartes, tampons, récompense), `lib/wallet.ts` (lien signé « Ajouter à Google Wallet » et mise à jour
  par l'API Google, sans dépendance), pages `app/fidelite`, `app/carte/[token]`, onglet `components/admin/Fidelite.tsx`.
- Images Wallet : `public/wallet/logo.png` (660 × 660) et `public/wallet/banniere.png` (1032 × 336).
- Tests : `tests/fidelite.test.ts` (dont la vérification de la signature RS256 du lien Wallet).
