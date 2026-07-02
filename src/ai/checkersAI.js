// src/ai/checkersAI.js
// Local Checkers AI. Non-invasive: expects a gameState object exposing a minimal API.
// This module does NOT change existing game engine structure — it is a pluggable AI.

// Expected gameState interface (caller must provide):
// {
//   legalMoves(): array of move objects or strings,
//   clone(): returns a deep copy of the gameState,
//   applyMove(move): applies a move in-place,
//   undoMove(): undoes the last applied move (optional if using clone),
//   currentPlayer(): 1 (ai) or -1 (opponent) or similar,
//   evaluate ?(gameState, player): optional evaluation function (higher is better for player)
// }

function randChoice(a){ return a[Math.floor(Math.random()*a.length)]; }

function defaultEvaluate(state, player){
  // simple material + king weight + position
  // caller can provide their own evaluate(state, player) for better results
  // We'll try to derive a simple score from state.pieceCounts or state.board if available
  if (typeof state.evaluate === 'function') return state.evaluate(player);

  // fallback: try counts
  const pc = state.pieceCounts ? state.pieceCounts() : null; // if provided
  if (pc){
    const score = (pc.myMen||0) + (pc.myKings||0)*1.5 - ((pc.oppMen||0)+(pc.oppKings||0)*1.5);
    return (player===state.currentPlayer()?1:-1) * score;
  }
  // last resort: 0
  return 0;
}

function minimax(state, depth, alpha, beta, maximizingPlayer, player, evalFn) {
  const legal = state.legalMoves();
  if (depth===0 || legal.length===0){
    return {score: evalFn(state, player)};
  }
  let bestMove = null;
  if (maximizingPlayer){
    let maxEval = -Infinity;
    for (const mv of legal){
      const child = state.clone(); child.applyMove(mv);
      const res = minimax(child, depth-1, alpha, beta, false, player, evalFn);
      if (res.score > maxEval){ maxEval = res.score; bestMove = mv; }
      alpha = Math.max(alpha, res.score);
      if (beta <= alpha) break;
    }
    return {score: maxEval, move: bestMove};
  } else {
    let minEval = Infinity;
    for (const mv of legal){
      const child = state.clone(); child.applyMove(mv);
      const res = minimax(child, depth-1, alpha, beta, true, player, evalFn);
      if (res.score < minEval){ minEval = res.score; bestMove = mv; }
      beta = Math.min(beta, res.score);
      if (beta <= alpha) break;
    }
    return {score: minEval, move: bestMove};
  }
}

module.exports = {
  // difficulty: 'easy' | 'medium' | 'hard'
  // timeLimitMs optional for hard iterative deepening
  chooseMove: function(gameState, difficulty='medium', timeLimitMs=2000){
    const legal = gameState.legalMoves();
    if (!legal || legal.length===0) return null;

    if (difficulty==='easy'){
      return randChoice(legal);
    }

    if (difficulty==='medium'){
      const depth = 4; // modest
      const player = gameState.currentPlayer();
      const evalFn = (s,p)=> typeof gameState.evaluate === 'function' ? s.evaluate(p) : defaultEvaluate(s,p);
      const res = minimax(gameState, depth, -Infinity, Infinity, true, player, evalFn);
      return res.move || randChoice(legal);
    }

    if (difficulty==='hard'){
      const start = Date.now();
      const deadline = start + timeLimitMs;
      const player = gameState.currentPlayer();
      const evalFn = (s,p)=> typeof gameState.evaluate === 'function' ? s.evaluate(p) : defaultEvaluate(s,p);
      let best = null;
      // iterative deepening
      for (let depth=2; depth<=10; depth+=2){
        // check time
        if (Date.now() > deadline) break;
        const res = minimax(gameState, depth, -Infinity, Infinity, true, player, evalFn);
        if (res && res.move) best = res.move;
        // small time check
        if (Date.now() > deadline) break;
      }
      return best || randChoice(legal);
    }

    return randChoice(legal);
  }
};
