
const socket = io();

const $ = id => document.getElementById(id);
const lobby = $("lobby");
const game = $("game");
const boardEl = $("board");

let myPlayer = 0;
let currentState = null;
let previousBoard = null;
let previousWinner = 0;

function showLobby(message = "") {
  lobby.classList.remove("hidden");
  game.classList.add("hidden");
  $("lobbyMessage").textContent = message;
  myPlayer = 0;
  currentState = null;
  previousBoard = null;
  previousWinner = 0;
}

function enterGame(result) {
  myPlayer = result.playerNumber;
  lobby.classList.add("hidden");
  game.classList.remove("hidden");
  $("roomLabel").textContent = result.code;
}

function nameValue() {
  return $("playerName").value.trim() || "Joueur";
}

function createRoom() {
  $("lobbyMessage").textContent = "";

  socket.emit("create-room", { name: nameValue() }, result => {
    if (!result.ok) {
      $("lobbyMessage").textContent = result.error || "Erreur.";
      return;
    }
    enterGame(result);
  });
}

function joinRoom() {
  $("lobbyMessage").textContent = "";

  socket.emit("join-room", {
    code: $("roomCode").value,
    name: nameValue()
  }, result => {
    if (!result.ok) {
      $("lobbyMessage").textContent = result.error;
      return;
    }
    enterGame(result);
  });
}

$("createBtn").addEventListener("click", createRoom);
$("joinBtn").addEventListener("click", joinRoom);

$("roomCode").addEventListener("input", e => {
  e.target.value = e.target.value.toUpperCase()
    .replace(/[^A-Z0-9]/g, "").slice(0, 6);
});

$("roomCode").addEventListener("keydown", e => {
  if (e.key === "Enter") joinRoom();
});

$("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("roomLabel").textContent);
    $("copyBtn").textContent = "Code copié !";
    setTimeout(() => $("copyBtn").textContent = "Copier le code", 1500);
  } catch {
    $("copyBtn").textContent = "Code : " + $("roomLabel").textContent;
  }
});

$("restartBtn").addEventListener("click", () => socket.emit("restart"));

$("leaveBtn").addEventListener("click", () => {
  socket.emit("leave-room");
  showLobby();
});

function getWinningCells(board, player) {
  const directions = [[0, 1], [1, 0], [1, 1], [1, -1]];

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      if (board[row * 7 + col] !== player) continue;

      for (const [dr, dc] of directions) {
        const cells = [];

        for (let k = 0; k < 4; k++) {
          const r = row + dr * k;
          const c = col + dc * k;

          if (r < 0 || r >= 6 || c < 0 || c >= 7 ||
              board[r * 7 + c] !== player) break;

          cells.push(r * 7 + c);
        }

        if (cells.length === 4) return cells;
      }
    }
  }

  return [];
}

function launchConfetti() {
  const layer = document.createElement("div");
  layer.className = "confetti-layer";
  layer.setAttribute("aria-hidden", "true");

  const colors = ["#ffd447", "#ff4d59", "#8db4ff", "#ffffff", "#7ee6b1"];

  for (let i = 0; i < 55; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti";
    piece.style.left = Math.random() * 100 + "%";
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = Math.random() * 0.7 + "s";
    piece.style.animationDuration = (1.8 + Math.random() * 1.4) + "s";
    piece.style.setProperty("--drift", (Math.random() * 150 - 75) + "px");
    layer.append(piece);
  }

  game.append(layer);
  setTimeout(() => layer.remove(), 3800);
}

function render(state) {
  const oldBoard = previousBoard;

  currentState = state;

  $("roomLabel").textContent = state.code;

  const p1 = state.players.find(p => p.number === 1);
  const p2 = state.players.find(p => p.number === 2);

  $("playerOne").querySelector("b").textContent =
    p1 ? p1.name : "En attente…";

  $("playerTwo").querySelector("b").textContent =
    p2 ? p2.name : "En attente…";

  $("playerOne").classList.toggle("active", state.turn === 1 && !state.winner);
  $("playerTwo").classList.toggle("active", state.turn === 2 && !state.winner);

  if (state.winner === 1) {
    $("status").textContent = "🔴 " + (p1?.name || "Joueur 1") + " gagne !";
  } else if (state.winner === 2) {
    $("status").textContent = "🟡 " + (p2?.name || "Joueur 2") + " gagne !";
  } else if (state.winner === 3) {
    $("status").textContent = "Match nul !";
  } else if (state.players.length < 2) {
    $("status").textContent = "En attente du deuxième joueur…";
  } else {
    $("status").textContent = state.turn === myPlayer
      ? "À toi de jouer !"
      : "Au tour de " + (state.turn === 1 ? p1?.name : p2?.name);
  }

  const winningCells = state.winner === 1 || state.winner === 2
    ? getWinningCells(state.board, state.winner)
    : [];

  boardEl.classList.toggle("board-won", winningCells.length > 0);
  boardEl.replaceChildren();

  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const index = row * 7 + col;
      const value = state.board[index];

      const button = document.createElement("button");
      button.className = "slot";
      button.type = "button";
      button.disabled = !!state.winner ||
        state.players.length !== 2 ||
        state.turn !== myPlayer;

      button.setAttribute("aria-label", `Ligne ${row + 1}, colonne ${col + 1}`);

      const token = document.createElement("span");

      token.className = "token" +
        (value === 1 ? " red-token" :
        value === 2 ? " yellow-token" : "");

      if (value && oldBoard && oldBoard[index] === 0) {
        token.classList.add("token-drop");
        token.style.setProperty("--fall-distance", `${(row + 1) * 65}px`);
      }

      if (winningCells.includes(index)) {
        token.classList.add("winning-token");
      }

      button.append(token);

      if (row === 0) {
        button.disabled = button.disabled || state.board[col] !== 0;

        button.addEventListener("click", () => {
          socket.emit("play", { column: col });
        });
      } else {
        button.disabled = true;
      }

      boardEl.append(button);
    }
  }

  if (state.winner && !previousWinner && state.winner !== 3) {
    launchConfetti();
  }

  previousWinner = state.winner;
  previousBoard = [...state.board];
}

socket.on("game-state", state => {
  if (!myPlayer) return;
  render(state);
});

socket.on("opponent-left", () => {
  $("status").textContent = "L'autre joueur a quitté le salon.";
});

socket.on("disconnect", () => {
  if (myPlayer) {
    $("status").textContent =
      "Connexion perdue. Recharge la page pour revenir.";
  }
});
