
const socket = io();

const $ = id => document.getElementById(id);

const lobby = $("lobby");
const game = $("game");
const boardEl = $("board");

let myPlayer = 0;
let currentState = null;

function showLobby(message = "") {
  lobby.classList.remove("hidden");
  game.classList.add("hidden");

  $("lobbyMessage").textContent = message;

  myPlayer = 0;
  currentState = null;
}

function enterGame(result) {
  myPlayer = result.playerNumber;

  lobby.classList.add("hidden");
  game.classList.remove("hidden");

  $("roomLabel").textContent = result.code;

  if (currentState) {
    render(currentState);
  }
}

function nameValue() {
  return $("playerName").value.trim() || "Joueur";
}

function createRoom() {
  $("lobbyMessage").textContent = "Création du salon...";

  socket.emit("create-room", { name: nameValue() }, result => {
    if (!result || !result.ok) {
      $("lobbyMessage").textContent =
        result?.error || "Impossible de créer le salon.";
      return;
    }

    enterGame(result);
  });
}

function joinRoom() {
  const code = $("roomCode").value.trim().toUpperCase();

  if (!code) {
    $("lobbyMessage").textContent = "Entre le code du salon.";
    return;
  }

  $("lobbyMessage").textContent = "Connexion au salon...";

  socket.emit("join-room", {
    code,
    name: nameValue()
  }, result => {
    if (!result || !result.ok) {
      $("lobbyMessage").textContent =
        result?.error || "Impossible de rejoindre le salon.";
      return;
    }

    enterGame(result);
  });
}

$("createBtn").addEventListener("click", createRoom);
$("joinBtn").addEventListener("click", joinRoom);

$("roomCode").addEventListener("input", event => {
  event.target.value = event.target.value
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 6);
});

$("roomCode").addEventListener("keydown", event => {
  if (event.key === "Enter") joinRoom();
});

$("playerName").addEventListener("keydown", event => {
  if (event.key === "Enter") createRoom();
});

$("copyBtn").addEventListener("click", async () => {
  const code = $("roomLabel").textContent;

  try {
    await navigator.clipboard.writeText(code);
    $("copyBtn").textContent = "Code copié !";

    setTimeout(() => {
      $("copyBtn").textContent = "COPIER";
    }, 1500);
  } catch {
    $("copyBtn").textContent = code;
  }
});

$("restartBtn").addEventListener("click", () => {
  socket.emit("restart");
});

$("leaveBtn").addEventListener("click", () => {
  socket.emit("leave-room");
  showLobby();
});

function render(state) {
  if (!state) return;

  currentState = state;

  $("roomLabel").textContent = state.code;

  const p1 = state.players.find(player => player.number === 1);
  const p2 = state.players.find(player => player.number === 2);

  // CORRECTION : les joueurs utilisent des balises strong dans le HTML.
  $("playerOne").querySelector("strong").textContent =
    p1 ? p1.name : "En attente...";

  $("playerTwo").querySelector("strong").textContent =
    p2 ? p2.name : "En attente...";

  $("playerOne").classList.toggle(
    "active",
    state.turn === 1 && !state.winner
  );

  $("playerTwo").classList.toggle(
    "active",
    state.turn === 2 && !state.winner
  );

  if (state.winner === 1) {
    $("status").textContent = "🔴 " + (p1?.name || "Joueur 1") + " gagne !";
  } else if (state.winner === 2) {
    $("status").textContent = "🟡 " + (p2?.name || "Joueur 2") + " gagne !";
  } else if (state.winner === 3) {
    $("status").textContent = "Match nul !";
  } else if (state.players.length < 2) {
    $("status").textContent = "En attente du deuxième joueur...";
  } else if (state.turn === myPlayer) {
    $("status").textContent = "À toi de jouer !";
  } else {
    const nextPlayer = state.turn === 1 ? p1 : p2;
    $("status").textContent =
      "Au tour de " + (nextPlayer?.name || "l'autre joueur");
  }

  boardEl.replaceChildren();

  // Affichage des 42 cases du plateau.
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const value = state.board[row * 7 + col];

      const button = document.createElement("button");
      button.className = "slot";
      button.type = "button";

      button.setAttribute(
        "aria-label",
        `Ligne ${row + 1}, colonne ${col + 1}`
      );

      const canPlay =
        !state.winner &&
        state.players.length === 2 &&
        state.turn === myPlayer;

      // On clique sur la première rangée pour choisir une colonne.
      button.disabled = !canPlay || row !== 0;

      const token = document.createElement("span");

      token.className =
        "token" +
        (value === 1
          ? " red-token"
          : value === 2
            ? " yellow-token"
            : "");

      button.appendChild(token);

      if (row === 0) {
        button.addEventListener("click", () => {
          if (!currentState) return;

          socket.emit("play", { column: col });
        });
      }

      boardEl.appendChild(button);
    }
  }
}

socket.on("game-state", state => {
  currentState = state;

  if (myPlayer) {
    render(state);
  }
});

socket.on("opponent-left", () => {
  $("status").textContent =
    "L'autre joueur a quitté le salon.";
});

socket.on("connect", () => {
  if (myPlayer) {
    $("status").textContent = "Connexion rétablie.";
  }
});

socket.on("disconnect", () => {
  if (myPlayer) {
    $("status").textContent =
      "Connexion perdue. Recharge la page pour revenir.";
  }
});

socket.on("connect_error", () => {
  $("lobbyMessage").textContent =
    "Impossible de se connecter au serveur. Réessaie.";
});
