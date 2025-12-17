# TRIO Online - TP Web 4

**Auteur :** Mael Henriet
**Groupe :** TP1B

## Description
Adaptation du jeu de cartes **TRIO** en version web multijoueur temps réel.
Le projet utilise **Node.js** pour le serveur et **Socket.io** pour la communication entre les joueurs.

## Installation 
Le projet nécessite **Node.js** installé sur la machine.

1. Ouvrez un terminal à la racine du projet.
2. Installez automatiquement les dépendances requises (`express` et `socket.io`) grâce au fichier `package.json` :
   `npm install`

   
   
## Lancement du jeu
Une fois l'installation terminée, suivez ces étapes pour lancer le serveur :

Démarrez le serveur avec la commande :

`node index.js`
Ouvrez votre navigateur à l'adresse suivante : http://localhost:8080


##   Diversifiers 

Ce projet implémente les fonctionnalités de base ainsi que les **Diversifiers** suivants :

*** "Vous voulez un whisky ?" (Mobile/Responsive) :**
    Le jeu est entièrement jouable sur smartphone et tablette. L'interface s'adapte (passage de la grille au mode colonne, main fixée en bas d'écran, tactile optimisé).
    
*** "Ça va être tout noir" (Dark Mode) :**
    Appuyez sur la touche **"D"** de votre clavier pour basculer entre le thème Clair et le thème Sombre.

***"Boogie-woogie" (Animations) :**
    Animations CSS pour le retournement des cartes (3D flip), l'apparition des éléments et les interactions (survol) et aussi l'écran d'attente.
