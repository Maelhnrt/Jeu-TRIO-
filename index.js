"use strict";

const express = require('express');
const app = express();
const server = app.listen(8080, function () {
    console.log("C'est parti ! En attente de connexion sur le port 8080...");
});

const { Server } = require("socket.io");
const io = new Server(server);

app.use(express.static('public'));
app.get('/', function (req, res) {
    res.sendFile(__dirname + '/public/trio.html');
});



let parties = {};
let compteur = 0;

const NB_JOUEURS = 3;
const CARTES_PAR_JOUEUR = 9;
const VALEUR_MIN = 1;
const VALEUR_MAX = 12;
const NB_COPIES_PAR_VALEUR = 3;

function creerPaquet() {
    let deck = [];
    for (let v = VALEUR_MIN; v <= VALEUR_MAX; v++) {
        for (let i = 0; i < NB_COPIES_PAR_VALEUR; i++) {
            deck.push(v);
        }
    }
    return deck;
}


function melanger(tab) {
    for (let i = tab.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [tab[i], tab[j]] = [tab[j], tab[i]];
    }
    return tab;
}

function initialiserPartie(partie) {
    console.log("Initialisation de la partie " + partie);
    let deck = creerPaquet();
    melanger(deck);

    for (let j of parties[partie].joueurs) {
        j.main = deck.splice(0, CARTES_PAR_JOUEUR).sort((a, b) => a - b);
        j.trios = [];
    }

    parties[partie].centre = deck.splice(0, 9);
    parties[partie].courant = Math.floor(Math.random() * NB_JOUEURS);
    parties[partie].revele = null;
}

function supprimerPartie(partie) {
    console.log("Suppression de la partie " + partie);
    delete parties[partie];
}

function envoyerEtat(partie) {
    if (!parties[partie]) return;
    let p = parties[partie];

    for (let i = 0; i < p.joueurs.length; i++) {
        let j = p.joueurs[i];
        if (!j || !j.socket) continue;

        let centreVue = p.centre.map(c => (c === null ? null : "?"));
        let autres = [];
       for (let k = 0; k < p.joueurs.length; k++) {
            if (!p.joueurs[k]) continue;
            autres.push({
                index: k,
                pseudo: p.joueurs[k].pseudo, 
                mainSize: p.joueurs[k].main.length,
                trios: p.joueurs[k].trios.length
            });
        }

        j.socket.emit("etat", {
            partie: partie,
            moi: i,
            courant: p.courant,
            main: j.main,
            centre: centreVue,
            trios: j.trios,
            joueurs: autres
        });
    }
}



function checkVictoire(joueur) {
    let trios = joueur.trios;
        if (trios.length >= 3) return true;
        if (trios.some(t => t[0] === 7)) return true;
        return false;
}

function resetRevelation(partie) {
    if (!parties[partie]) return;
    parties[partie].revele = {
        joueur: parties[partie].courant,
        valeurCourante: null,
        cartes: []
    };
}

//sockets

io.on('connection', function (socket) {
    console.log("Un client s'est connecté");

    let index = -1;
    let partie = null;

    //Gestion du matchmaking
    socket.on("demarrer", function (pseudo) {
        if (index != -1) {
            socket.emit("erreur", "Joueur déjà connecté à une partie.");
            return;
        }
        let pseudoFinal = (pseudo || "Joueur " + index).trim();
        if (pseudoFinal.length > 12) pseudoFinal = pseudoFinal.substring(0, 12);

        if (parties[compteur] && parties[compteur].joueurs.length < NB_JOUEURS) {
            partie = compteur;
            index = parties[partie].joueurs.length;
        } else {
            compteur++;
            partie = compteur;
            parties[partie] = {
                joueurs: [],
                courant: -1,
                centre: [],
                revele: null,
                enPause: false
            };
            index = 0;
        }

        parties[partie].joueurs[index] = {
            socket: socket,
            main: [],
            trios: [],
            pseudo: pseudo || ("Joueur" + index)
        };

        if (parties[partie].joueurs.length < NB_JOUEURS) {
            let message = "En attente d'autres joueurs... (" + parties[partie].joueurs.length + "/" + NB_JOUEURS + ")";
    
             for (let j of parties[partie].joueurs) {
             j.socket.emit("en_attente", message);
    }
            socket.emit("en_attente", "En attente d'autres joueurs... (" + parties[partie].joueurs.length + "/" + NB_JOUEURS + ")");
        }

        if (parties[partie].joueurs.length === NB_JOUEURS) {
            console.log("Début de la partie " + partie);
            initialiserPartie(partie);
            resetRevelation(partie);

            for (let i = 0; i < NB_JOUEURS; i++) {
                let j = parties[partie].joueurs[i];
                j.socket.emit("demarre", {
                    message: "La partie démarre !",
                    index: i,
                    courant: parties[partie].courant
                });
            }
            envoyerEtat(partie);
        }
    });

    //reveler cartes
    socket.on("reveler", function (data) {
        if (index == -1 || !parties[partie] || parties[partie].joueurs.length < NB_JOUEURS) {
            socket.emit("erreur", "Pas de partie en cours.");
            return;
        }
        if (index != parties[partie].courant) {
            socket.emit("erreur", "Ce n'est pas à votre tour de jouer.");
            return;
        }

        let p = parties[partie];

        if (p.enPause) return;

        if (!p.revele) {
            resetRevelation(partie);
        }

        let valeur = null;
        let carteInfo = null;

        if (data.type === "centre") {
            let idx = Number(data.index);
            if (isNaN(idx) || idx < 0 || idx >= p.centre.length) return;
            if (p.centre[idx] === null) {
                socket.emit("erreur", "Plus de carte ici.");
                return;
            }
            valeur = p.centre[idx];
            carteInfo = {
                source: "centre",
                joueur: null,
                index: idx,
                valeur: valeur
            };
        } else if (data.type === "main") {
            let cible = Number(data.cible);
            let choix = data.choix;

            if (isNaN(cible) || !p.joueurs[cible] || p.joueurs[cible].main.length === 0) {
                socket.emit("erreur", "Cible invalide.");
                return;
            }

            let mainCible = p.joueurs[cible].main;
            let indicesDejaReveles = [];
            if (p.revele && p.revele.cartes) {
                indicesDejaReveles = p.revele.cartes
                    .filter(c => c.source === "main" && c.joueur == cible)
                    .map(c => c.index);
            }

            let indicesDisponibles = [];
            for (let i = 0; i < mainCible.length; i++) {
                if (!indicesDejaReveles.includes(i)) {
                    indicesDisponibles.push(i);
                }
            }

            if (indicesDisponibles.length === 0) {
                socket.emit("erreur", "Plus de cartes cachées dans cette main pour ce tour.");
                return;
            }

            let idxCarte;
            if (choix === "min") {
                idxCarte = indicesDisponibles[0];
            } else {
                idxCarte = indicesDisponibles[indicesDisponibles.length - 1];
            }

            console.log(`Joueur ${index} demande ${choix} sur ${cible}. Index choisis: ${indicesDisponibles}. Final: ${idxCarte}`);

            valeur = mainCible[idxCarte];
            carteInfo = {
                source: "main",
                joueur: cible,
                index: idxCarte,
                valeur: valeur
            };
        } else {
            return;
        }

        let rev = p.revele;

        //  Première carte
        if (rev.valeurCourante === null) {
            rev.valeurCourante = valeur;
            rev.cartes.push(carteInfo);
            for (let j of p.joueurs) {
                j.socket.emit("revelation", {
                    source: carteInfo.source,
                    joueur: carteInfo.joueur,
                    index: carteInfo.index,
                    valeur: valeur,
                    nb: 1
                });
            }
            return;
        }

        // Carte suivante différente (ECHEC)
        if (valeur !== rev.valeurCourante) {
            rev.cartes.push(carteInfo);
            for (let j of p.joueurs) {
                j.socket.emit("revelation", {
                    source: carteInfo.source,
                    joueur: carteInfo.joueur,
                    index: carteInfo.index,
                    valeur: valeur,
                    nb: rev.cartes.length
                });
                j.socket.emit("echec", {
                    message: "Numéros différents : (" + rev.valeurCourante + " ≠ " + valeur + ")"
                });
            }

            p.enPause = true;
            setTimeout(() => {
                p.courant = (p.courant + 1) % NB_JOUEURS;
                p.enPause = false;
                resetRevelation(partie);
                envoyerEtat(partie);
            }, 2500);
            return;
        }

        //  Carte suivante identique
        rev.cartes.push(carteInfo);
        for (let j of p.joueurs) {
            j.socket.emit("revelation", {
                source: carteInfo.source,
                joueur: carteInfo.joueur,
                index: carteInfo.index,
                valeur: valeur,
                nb: rev.cartes.length
            });
        }

        // TRIO REUSSI
        if (rev.cartes.length === 3) {
            console.log("Trio réussi ! Valeur " + valeur);

            let aRetirerParJoueur = {};
            for (let c of rev.cartes) {
                if (c.source === "centre") {
                    p.centre[c.index] = null;
                } else if (c.source === "main") {
                    if (!aRetirerParJoueur[c.joueur]) aRetirerParJoueur[c.joueur] = [];
                    aRetirerParJoueur[c.joueur].push(c.index);
                }
            }

            for (let jIndex in aRetirerParJoueur) {
                let indices = aRetirerParJoueur[jIndex].sort((a, b) => b - a);
                let mainJ = p.joueurs[jIndex].main;
                for (let idxCarte of indices) {
                    mainJ.splice(idxCarte, 1);
                }
            }

            p.joueurs[index].trios.push([rev.valeurCourante, rev.valeurCourante, rev.valeurCourante]);

            for (let j of p.joueurs) {
                j.socket.emit("trio", {
                    joueur: index,
                    valeur: rev.valeurCourante
                });
            }

            p.enPause = true;
            setTimeout(() => {
                if (checkVictoire(p.joueurs[index])) {
                    for (let j of p.joueurs) {
                        j.socket.emit("victoire", {
                            gagnant: index,
                            nomGagnant: p.joueurs[index].pseudo,
                            valeurTrio: rev.valeurCourante
                        });
                    }
                    supprimerPartie(partie);
                    return;
                }

                p.courant = (p.courant + 1) % NB_JOUEURS;
                p.enPause = false;
                resetRevelation(partie);
                envoyerEtat(partie);
            }, 3000);
        }
    });

    socket.on("disconnect", function () {
        if (index >= 0 && parties[partie]) {
            let p = parties[partie];
            for (let i = 0; i < p.joueurs.length; i++) {
                if (i !== index && p.joueurs[i] && p.joueurs[i].socket) {
                    p.joueurs[i].socket.emit("deconnexion", "Un joueur a quitté.");
                }
            }
            supprimerPartie(partie);
        }
    });
});