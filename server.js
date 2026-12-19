const express = require("express");
const http = require("http");
const { Server } = require("socket.io");
const path = require("path");

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, "public")));
app.get("/health", (_req, res) => res.status(200).send("OK"));

const rooms = new Map();
const ROWS = 6;
const COLS = 7;

function newGame(code) {
  return {
    code,
    board: Array(ROWS * COLS).fill(0),
    players: [],
    turn: 1,
    winner: 0,
    moves: 0
  };
}

function publicState(room) {
  return {
    code: room.code,
    board: room.board,
    players: room.players.map(p => ({ name: p.name, number: p.number })),
    turn: room.turn,
    winner: room.winner,
    moves: room.moves
  };
}

function winningMove(board, player) {
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (board[r * COLS + c] !== player) continue;
      for (const [dr, dc] of [[0,1],[1,0],[1,1],[1,-1]]) {
        let good = true;
        for (let k = 1; k < 4; k++) {
          const rr = r + dr * k, cc = c + dc * k;
          if (rr < 0 || rr >= ROWS || cc < 0 || cc >= COLS ||
              board[rr * COLS + cc] !== player) {
            good = false;
            break;
          }
        }
        if (good) return true;
      }
    }
  }
  return false;
}

function emitRoom(room) {
  io.to(room.code).emit("game-state", publicState(room));
}

function cleanName(value) {
  return String(value || "Joueur").trim().slice(0, 18) || "Joueur";
}

function cleanCode(value) {
  return String(value || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}

io.on("connection", socket => {
  socket.on("create-room", ({ name } = {}, callback = () => {}) => {
    let code;
    do {
      code = Math.random().toString(36).slice(2, 8).toUpperCase();
    } while (rooms.has(code));

    const room = newGame(code);
    room.players.push({ id: socket.id, name: cleanName(name), number: 1 });
    rooms.set(code, room);
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerNumber = 1;
    callback({ ok: true, code, playerNumber: 1 });
    emitRoom(room);
  });

  socket.on("join-room", ({ code, name } = {}, callback = () => {}) => {
    code = cleanCode(code);
    const room = rooms.get(code);
    if (!room) return callback({ ok: false, error: "Salon introuvable. Vérifie le code." });
    if (room.players.length >= 2) return callback({ ok: false, error: "Ce salon est déjà complet." });
    if (room.players.some(p => p.id === socket.id)) return callback({ ok: false, error: "Tu es déjà dans ce salon." });

    const number = 2;
    room.players.push({ id: socket.id, name: cleanName(name), number });
    socket.join(code);
    socket.data.roomCode = code;
    socket.data.playerNumber = number;
    callback({ ok: true, code, playerNumber: number });
    emitRoom(room);
  });

  socket.on("play", ({ column } = {}) => {
    const code = socket.data.roomCode;
    const room = rooms.get(code);
    const player = socket.data.playerNumber;
    if (!room || room.players.length !== 2 || room.winner || player !== room.turn) return;
    if (!Number.isInteger(column) || column < 0 || column >= COLS) return;

    let row = -1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (room.board[r * COLS + column] === 0) {
        row = r;
        break;
      }
    }
    if (row === -1) return;

    room.board[row * COLS + column] = player;
    room.moves++;
    if (winningMove(room.board, player)) room.winner = player;
    else if (room.moves === ROWS * COLS) room.winner = 3;
    else room.turn = player === 1 ? 2 : 1;
    emitRoom(room);
  });

  socket.on("restart", () => {
    const room = rooms.get(socket.data.roomCode);
    if (!room || !room.players.some(p => p.id === socket.id)) return;
    room.board = Array(ROWS * COLS).fill(0);
    room.turn = 1;
    room.winner = 0;
    room.moves = 0;
    emitRoom(room);
  });

  socket.on("leave-room", () => leaveRoom(socket));

  socket.on("disconnect", () => leaveRoom(socket));
});

function leaveRoom(socket) {
  const code = socket.data.roomCode;
  const room = rooms.get(code);
  if (!room) return;
  room.players = room.players.filter(p => p.id !== socket.id);
  socket.leave(code);
  socket.data.roomCode = null;
  socket.data.playerNumber = null;
  if (room.players.length === 0) rooms.delete(code);
  else {
    room.board = Array(ROWS * COLS).fill(0);
    room.turn = 1;
    room.winner = 0;
    room.moves = 0;
    io.to(code).emit("opponent-left");
    emitRoom(room);
  }
}

const PORT = process.env.PORT || 3000;
server.listen(PORT, "0.0.0.0", () => {
  console.log(`Puissance 4 lancé sur le port ${PORT}`);
});