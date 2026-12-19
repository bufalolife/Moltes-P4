# Puissance 4 en ligne

Jeu multijoueur en temps réel, compatible téléphone et ordinateur.

## Fichiers
- `server.js` : serveur Node.js et règles du jeu
- `public/index.html` : page du jeu
- `public/style.css` : design responsive
- `public/game.js` : interface et communication temps réel
- `package.json` : dépendances et commande de démarrage
- `render.yaml` : configuration Render facultative

## Tester sur ton ordinateur
1. Installe Node.js (version 18 ou plus récente).
2. Ouvre un terminal dans le dossier du projet.
3. Lance `npm install`.
4. Lance `npm start`.
5. Ouvre http://localhost:3000 dans ton navigateur.

## Publier sur GitHub
1. Crée un dépôt GitHub, par exemple `puissance4-en-ligne`.
2. Envoie tous les fichiers de ce dossier dans le dépôt, en gardant le dossier `public`.
3. Vérifie que `package.json`, `server.js` et `render.yaml` sont à la racine du dépôt.

## Héberger sur Render
1. Connecte-toi à https://render.com.
2. Choisis **New +** puis **Web Service**.
3. Connecte ton compte GitHub et sélectionne le dépôt.
4. Render détecte normalement `render.yaml`. Sinon, indique :
   - Runtime : Node
   - Build Command : `npm install`
   - Start Command : `npm start`
5. Clique sur **Create Web Service**.
6. Attends la fin du déploiement puis ouvre l'adresse `https://...onrender.com`.

Partage cette adresse avec ton adversaire. Une personne crée un salon et envoie le code à la deuxième personne, qui le saisit sur la même adresse.

## À savoir
- Les salons sont conservés en mémoire : ils disparaissent si le serveur redémarre.
- Le serveur gratuit Render peut se mettre en veille après une période sans activité.
- Ce projet ne demande ni compte ni mot de passe.
