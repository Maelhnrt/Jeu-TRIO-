document.addEventListener("DOMContentLoaded", function () {

    var etat = 0;
    var myIndex = null;
    var currentTurn = null;
    var state = {}; 
    var sock = io.connect();

    // Couleurs
    function getCouleur(val) {
        if (val <= 3) return "#9b59b6"; 
        if (val <= 6) return "#27ae60"; 
        if (val == 7) return "#f1c40f"; 
        if (val <= 9) return "#e67e22"; 
        return "#3498db";              
    }

    function majTour() {
        var txt = document.getElementById("info-tour");
        if (etat === 0) txt.textContent = "En attente de 3 joueurs..."; 
        else if (etat === 1) {
            
            var nomJoueur = "Joueur " + currentTurn;
            
            if (state.joueurs) {
                var j = state.joueurs.find(function(p) { return p.index === currentTurn; });
                if (j) {
                    nomJoueur = j.pseudo;
                }
            }
            txt.textContent = "Tour de " + nomJoueur;
        }
        else if (etat === 2) txt.textContent = "C'EST À TOI !";
        else if (etat === 3) txt.textContent = "Partie Terminée";
    }

    function majMain() {
        var cont = document.getElementById("ma-main");
        cont.innerHTML = ""; 
        
        if (!state.main || state.main.length === 0) {
            console.log("majMain: Aucune carte à afficher");
            return;
        }

        state.main.forEach(function (val, idx) {
            var div = document.createElement("div");
            div.className = "carte"; 
            div.textContent = val;
            div.dataset.index = idx; 
            div.style.color = getCouleur(val);
            div.style.borderColor = getCouleur(val);
            cont.appendChild(div);
        });
    }

    function majCentre() {
        var c = document.getElementById("centre");
        c.innerHTML = "";
        if (!state.centre) return;

        state.centre.forEach(function (v, i) {
            if (v === null) {
                var div = document.createElement("div");
                div.className = "caseCentre case-vide";
                div.id = "centre-" + i;
                c.appendChild(div);
            } else {
                var scene = document.createElement("div");
                scene.className = "scene-carte";
                scene.id = "centre-" + i;
                scene.dataset.index = i;
                scene.addEventListener("click", clickCentre);

                var objet = document.createElement("div");
                objet.className = "objet-carte";
                
                var faceAvant = document.createElement("div");
                faceAvant.className = "face-carte face-avant";

                var faceArriere = document.createElement("div");
                faceArriere.className = "face-carte face-arriere";

                if (v !== "?") {
                    objet.classList.add("retourne");
                    faceArriere.textContent = v;
                    faceArriere.style.color = getCouleur(v);
                    faceArriere.style.borderColor = getCouleur(v)
                }

                objet.appendChild(faceAvant);
                objet.appendChild(faceArriere);
                scene.appendChild(objet);
                c.appendChild(scene);
            }
        });
    }

    function majJoueurs() {
        var zoneG = document.getElementById("zone-gauche");
        var zoneD = document.getElementById("zone-droite");
        zoneG.innerHTML = "";
        zoneD.innerHTML = "";

        if (!state.joueurs || myIndex === null) return;

        var idxGauche = (myIndex + 1) % 3;
        var idxDroite = (myIndex + 2) % 3;

        state.joueurs.forEach(function (info) {
            if (info.index === myIndex) {
                document.getElementById("mes-stats").textContent = info.pseudo + " (MOI) - Trios : " + info.trios;
                return;
            }

            var wrapper = document.createElement("div");
            wrapper.className = "joueur-wrapper";
            
            var nom = document.createElement("div");
            nom.className = "nom-joueur";
            if (info.index === currentTurn) nom.style.color = "#f1c40f";
            nom.innerHTML = info.pseudo + "<br>Trios: " + info.trios;
            wrapper.appendChild(nom);

            var handDiv = document.createElement("div");
            handDiv.className = "main-verticale";
            handDiv.id = "main-J-" + info.index;

            for (let k = 0; k < info.mainSize; k++) {
                let card = document.createElement("div");
                card.className = "carte-dos"; 
                card.dataset.idx = k;
                handDiv.appendChild(card);
            }
            wrapper.appendChild(handDiv);

            var btns = document.createElement("div");
            btns.className = "boutons-adversaire";

            var bMin = document.createElement("button");
            bMin.textContent = "Min";
            bMin.className = "btn-adv";
            bMin.dataset.j = info.index;
            bMin.dataset.c = "min";
            bMin.onclick = clickAdversaire; 

            var bMax = document.createElement("button");
            bMax.textContent = "Max";
            bMax.className = "btn-adv";
            bMax.dataset.j = info.index;
            bMax.dataset.c = "max";
            bMax.onclick = clickAdversaire;

            btns.appendChild(bMin);
            btns.appendChild(bMax);
            wrapper.appendChild(btns);

            if (info.index === idxGauche) zoneG.appendChild(wrapper);
            else if (info.index === idxDroite) zoneD.appendChild(wrapper);
        });
    }

    function majAffichage() {
        console.log("Mise à jour affichage...");
        majTour();
        majMain();
        majCentre();
        majJoueurs();
    }


    function demarrer() {
        var input = document.getElementById("inputPseudo");
        var errorDiv = document.getElementById("error-msg");
        var pseudo = input.value.trim();

        if (pseudo.length < 3) {
            errorDiv.textContent = "Le pseudo doit faire au moins 3 caractères.";
            errorDiv.classList.remove("hidden");
            return;
        }
        if (pseudo.length > 12) {
            errorDiv.textContent = "Le pseudo est trop long (max 12).";
            errorDiv.classList.remove("hidden");
            return;
        }

        errorDiv.classList.add("hidden");
        sock.emit("demarrer", pseudo);
        document.getElementById("overlay-demarrage").classList.add("anim-sortie");
    }

   function clickCentre(e) {
        if (etat !== 2) return;
        var element = e.target.closest(".scene-carte");
        if (!element) return;
        var idx = element.dataset.index;
        sock.emit("reveler", { type: "centre", index: idx });
    }
    function clickAdversaire(e) {
        if (etat !== 2) return;
        var j = e.target.dataset.j;
        var c = e.target.dataset.c;
        sock.emit("reveler", { type: "main", cible: j, choix: c });
    }

    function clickMonMin() {
        if (etat !== 2) return;
        sock.emit("reveler", { type: "main", cible: myIndex, choix: "min" });
    }
    function clickMonMax() {
        if (etat !== 2) return;
        sock.emit("reveler", { type: "main", cible: myIndex, choix: "max" });
    }

    var notificationTimer = null;

    function log(html) {
        var zone = document.getElementById("notification-zone");
        zone.innerHTML = html;
        zone.classList.remove("hidden");
        if (notificationTimer) clearTimeout(notificationTimer);
        notificationTimer = setTimeout(function() {
            zone.classList.add("hidden");
        }, 2700);
    }

    // Sockets  

    sock.on("en_attente", function (msg) {
        console.log("En attente: " + msg);
        var ecran = document.getElementById("ecran-attente");
        var txt = document.getElementById("msg-attente");
        ecran.classList.remove("hidden"); 
        txt.textContent = msg; 
    });

    sock.on("demarre", function (data) {
        console.log(" LE JEU DÉMARRE !");
        
        document.getElementById("ecran-attente").classList.add("hidden");
        document.getElementById("table-jeu").classList.remove("hidden");

        myIndex = data.index;
        currentTurn = data.courant;
        etat = (myIndex === currentTurn ? 2 : 1);
        majAffichage();
    });

    sock.on("etat", function (s) {
        console.log("ETAT REÇU");
        
        document.getElementById("ecran-attente").classList.add("hidden");
        document.getElementById("table-jeu").classList.remove("hidden");

        state = s;
        currentTurn = s.courant;
        etat = (myIndex === currentTurn ? 2 : 1);
        majAffichage();
    });

sock.on("revelation", function (d) {
    var nomAffiche = "Centre";

if (d.source !== "centre" && d.joueur !== null) {
        nomAffiche = "J" + d.joueur; 
        
        if (state.joueurs) {
            var joueurTrouve = state.joueurs.find(function(j) { 
                return j.index === d.joueur; 
            });
            if (joueurTrouve) {
                nomAffiche = joueurTrouve.pseudo;
            }
        }
    }
    log(nomAffiche + " : <b>" + d.valeur + "</b>");
        var couleur = getCouleur(d.valeur);

        if (d.source === "centre") {
            var scene = document.getElementById("centre-" + d.index);
            if (scene) {
                var objet = scene.querySelector(".objet-carte");
                var arriere = scene.querySelector(".face-arriere");
                if (objet && arriere) {
                    arriere.textContent = d.valeur;
                    arriere.style.color = couleur;
                    arriere.style.borderColor = couleur;
                    objet.classList.add("retourne");
                }
            }
        } else if (d.source === "main") {
            if (d.joueur === myIndex) {
                var containerMoi = document.getElementById("ma-main");
                if (containerMoi && containerMoi.children[d.index]) {
                    var maCarte = containerMoi.children[d.index];
                    maCarte.classList.add("revelee-moi");
                }
            } else {
                var containerAdv = document.getElementById("main-J-" + d.joueur);
                if (containerAdv && containerAdv.children[d.index]) {
                    var targetDiv = containerAdv.children[d.index];
                    
                    targetDiv.classList.add("revelee-adv-simple");
                    targetDiv.textContent = d.valeur;
                    targetDiv.style.color = couleur;
                    targetDiv.style.borderColor = couleur;
                    targetDiv.style.backgroundColor = "white";
                   
                    var decalage = (d.index % 2 === 0) ? "50px" : "-50px";
                    targetDiv.style.transform = "scale(1.1) translateX(" + decalage + ")";
                }
            }
        }
    });
    sock.on("echec", function (d) {
        log("<span style='color:#e74c3c'>RATÉ : " + d.message + "</span>");
        var t = document.getElementById("info-tour");
        t.textContent = "Pas pareil !";
        t.style.color = "#e74c3c";
    });

    sock.on("trio", function (d) {
        log("<span style='color:#2ecc71'>TRIO ! (" + d.valeur + ")</span>");
    });

   sock.on("victoire", function (d) {
    alert("VICTOIRE DE " + d.nomGagnant.toUpperCase() + ", BRAVO !!! ");
    location.reload();
});


    sock.on("deconnexion", function(msg) { 
        alert(msg); 
        location.reload(); 
    });

    // listenners
    document.getElementById("btnDemarrer").addEventListener("click", demarrer);
    document.getElementById("btn-mon-min").addEventListener("click", clickMonMin);
    document.getElementById("btn-mon-max").addEventListener("click", clickMonMax);

     document.addEventListener("keydown", function(e) {
        if (e.key.toLowerCase() === 'd') {
            document.body.classList.toggle('dark-mode');
            console.log("Changement de thème !");
        }
    });

});