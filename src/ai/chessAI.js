// src/ai/chessAI.js
// Local Chess AI module. Pluggable and local-only. Does NOT change existing game engine.
// It expects the caller to provide a chessInstance (like chess.js) with the following minimal API:
// - moves({verbose:false}) or moves() -> array of SAN strings (legal moves)
// - move(move) -> applies move (SAN or UCI)
// - undo() -> undoes last move
// - fen() -> current FEN string
// - clone() -> optional, returns deep copy
// If a local Stockfish engine is placed in vendor/stockfish and exposed as a function/Worker,
// caller may pass options.engine to use it. Otherwise this module uses a small JS minimax fallback.

const fs = (typeof window==='undefined') ? null : null;
const openingBook = require('./opening_book.json');

function randChoice(a){ return a[Math.floor(Math.random()*a.length)]; }

function simpleEvaluate(chessInstance, perspectiveColor) {
  // material-only evaluation. perspectiveColor: 'w' or 'b'
  // Try to use chessInstance.board() if available
  let board = null;
  if (typeof chessInstance.board === 'function') board = chessInstance.board();
  let score = 0;
  if (board){
    const value = {p:1,n:3,b:3,r:5,q:9,k:0};
    for (const row of board){
      for (const piece of row){
        if (!piece) continue;
        const v = value[piece.type] || 0;
        score += (piece.color==='w' ? 1 : -1) * v;
      }
    }
  }
  return (perspectiveColor==='w') ? score : -score;
}

function minimax(chessInstance, depth, maximizingColor, alpha, beta, perspectiveColor){
  const legal = chessInstance.moves();
  if (depth===0 || legal.length===0){
    return {score: simpleEvaluate(chessInstance, perspectiveColor)};
  }
  let bestMove = null;
  if (maximizingColor){
    let maxEval = -Infinity;
    for (const mv of legal){
      chessInstance.move(mv);
      const res = minimax(chessInstance, depth-1, false, alpha, beta, perspectiveColor);
      chessInstance.undo();
      if (res.score > maxEval){ maxEval = res.score; bestMove = mv; }
      alpha = Math.max(alpha, res.score);
      if (beta <= alpha) break;
    }
    return {score: maxEval, move: bestMove};
  } else {
    let minEval = Infinity;
    for (const mv of legal){
      chessInstance.move(mv);
      const res = minimax(chessInstance, depth-1, true, alpha, beta, perspectiveColor);
      chessInstance.undo();
      if (res.score < minEval){ minEval = res.score; bestMove = mv; }
      beta = Math.min(beta, res.score);
      if (beta <= alpha) break;
    }
    return {score: minEval, move: bestMove};
  }
}

module.exports = {
  // chooseMove accepts either a chessInstance (chess.js-like) OR a FEN plus a factory
  // preferred usage: chooseMove(chessInstance, difficulty, timeLimitMs, options)
  // difficulty: 'easy'|'medium'|'hard'
  chooseMove: async function(chessInstanceOrFen, difficulty='medium', timeLimitMs=1000, options={}){
    // If chessInstanceOrFen is a string, caller must provide options.createFromFen(fen)
    let chess = null;
    if (typeof chessInstanceOrFen === 'string'){
      if (typeof options.createFromFen !== 'function') throw new Error('When passing FEN, provide options.createFromFen to build a chess instance');
      chess = options.createFromFen(chessInstanceOrFen);
    } else {
      chess = chessInstanceOrFen;
    }

    const fen = (typeof chess.fen === 'function') ? chess.fen() : (typeof chessInstanceOrFen==='string'?chessInstanceOrFen:'start');

    // Opening book: simple local book. key 'start' for initial position.
    const bookMoves = openingBook[fen] || openingBook['start'] || [];

    if (difficulty==='easy'){
      // prefer a book move if available
      if (bookMoves.length>0){
        const mv = randChoice(bookMoves);
        return mv; // SAN expected
      }
      // otherwise random legal
      const legal = chess.moves();
      return randChoice(legal);
    }

    // medium/hard: try to use local engine if provided in options
    if (options.engine && typeof options.engine === 'object'){
      // caller-provided engine; expected to implement a simple run(fen, timeMs) -> bestmove (SAN/uci)
      try{
        const best = await options.engine.run(fen, difficulty, timeLimitMs);
        if (best) return best;
      }catch(e){ /* fallback to minimax */ }
    }

    // fallback JS minimax
    if (difficulty==='medium'){
      const depth = 3;
      const perspective = (chess.turn && typeof chess.turn === 'function') ? chess.turn() : 'w';
      const res = minimax(chess, depth, true, -Infinity, Infinity, perspective);
      return res.move || randChoice(chess.moves());
    }

    if (difficulty==='hard'){
      // iterative deepening with time limit
      const start = Date.now();
      const deadline = start + timeLimitMs;
      let best = null;
      const perspective = (chess.turn && typeof chess.turn === 'function') ? chess.turn() : 'w';
      for (let depth=2; depth<=6; depth++){
        if (Date.now() > deadline) break;
        const res = minimax(chess, depth, true, -Infinity, Infinity, perspective);
        if (res && res.move) best = res.move;
        if (Date.now() > deadline) break;
      }
      return best || randChoice(chess.moves());
    }

    // default
    const legal = chess.moves(); return randChoice(legal);
  }
};
