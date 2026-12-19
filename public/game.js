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
}

function nameValue() {
  return $("playerName").value.trim() || "Joueur";
}

function createRoom() {
  $("lobbyMessage").textContent = "";
  socket.emit("create-room", { name: nameValue() }, result => {
    if (!result.ok) return $("lobbyMessage").textContent = result.error || "Erreur.";
    enterGame(result);
  });
}

function joinRoom() {
  $("lobbyMessage").textContent = "";
  socket.emit("join-room", { code: $("roomCode").value, name: nameValue() }, result => {
    if (!result.ok) return $("lobbyMessage").textContent = result.error;
    enterGame(result);
  });
}

$("createBtn").addEventListener("click", createRoom);
$("joinBtn").addEventListener("click", joinRoom);
$("roomCode").addEventListener("input", e => e.target.value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6));
$("roomCode").addEventListener("keydown", e => { if (e.key === "Enter") joinRoom(); });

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

function render(state) {
  currentState = state;
  $("roomLabel").textContent = state.code;
  const p1 = state.players.find(p => p.number === 1);
  const p2 = state.players.find(p => p.number === 2);
  $("playerOne").querySelector("b").textContent = p1 ? p1.name : "En attente…";
  $("playerTwo").querySelector("b").textContent = p2 ? p2.name : "En attente…";
  $("playerOne").classList.toggle("active", state.turn === 1 && !state.winner);
  $("playerTwo").classList.toggle("active", state.turn === 2 && !state.winner);

  if (state.winner === 1) $("status").textContent = "🔴 " + (p1?.name || "Joueur 1") + " gagne !";
  else if (state.winner === 2) $("status").textContent = "🟡 " + (p2?.name || "Joueur 2") + " gagne !";
  else if (state.winner === 3) $("status").textContent = "Match nul !";
  else if (state.players.length < 2) $("status").textContent = "En attente du deuxième joueur…";
  else $("status").textContent = state.turn === myPlayer ? "À toi de jouer !" : "Au tour de " + (state.turn === 1 ? p1?.name : p2?.name);

  boardEl.replaceChildren();
  for (let col = 0; col < 7; col++) {
    for (let row = 0; row < 6; row++) {
      const value = state.board[row * 7 + col];
      if (row === 0) {
        const button = document.createElement("button");
        button.className = "slot";
        button.type = "button";
        button.setAttribute("aria-label", "Jouer dans la colonne " + (col + 1));
        button.disabled = !!state.winner || state.players.length !== 2 || state.turn !== myPlayer;
        button.addEventListener("click", () => socket.emit("play", { column: col }));
        const token = document.createElement("span");
        token.className = "token";
        button.append(token);
        boardEl.append(button);
      }
    }
  }
  // Fill the 42 visible positions in row-major order.
  const buttons = [...boardEl.children];
  boardEl.replaceChildren();
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 7; col++) {
      const value = state.board[row * 7 + col];
      const button = document.createElement("button");
      button.className = "slot";
      button.type = "button";
      button.disabled = !!state.winner || state.players.length !== 2 || state.turn !== myPlayer;
      button.setAttribute("aria-label", `Ligne ${row + 1}, colonne ${col + 1}`);
      const token = document.createElement("span");
      token.className = "token" + (value === 1 ? " red-token" : value === 2 ? " yellow-token" : "");
      button.append(token);
      if (row === 0) button.addEventListener("click", () => socket.emit("play", { column: col }));
      else button.disabled = true;
      boardEl.append(button);
    }
  }
}

socket.on("game-state", state => {
  if (!myPlayer) return;
  render(state);
});
socket.on("opponent-left", () => {
  $("status").textContent = "L'autre joueur a quitté le salon.";
});

socket.on("connect", () => {});
socket.on("disconnect", () => {
  if (myPlayer) $("status").textContent = "Connexion perdue. Recharge la page pour revenir.";
});
