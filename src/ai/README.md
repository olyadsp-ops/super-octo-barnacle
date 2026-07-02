# src/ai/README.md
Local AI modules (battleship, checkers, chess)

Goals and constraints
- Local-only: no external hosts or calls. All code runs locally in browser/Node.
- Non-invasive: do NOT change repository structure or core game engines. These modules are pluggable AIs that accept a game state object (or chess.js-like instance) and return a move/shot.
- Optional engine: you can add a local Stockfish build to vendor/stockfish and pass a wrapper via options.engine to chessAI; the modules will otherwise fall back to JS implementations.

Files added
- src/ai/battleshipAI.js
  - module.exports.chooseShot(boardState, difficulty)
  - boardState.grid is required (2D array with 'unknown'|'miss'|'hit'|'sunk')
  - difficulty: 'easy'|'medium'|'hard'

- src/ai/checkersAI.js
  - module.exports.chooseMove(gameState, difficulty, timeLimitMs)
  - gameState must expose legalMoves(), clone(), applyMove(move), currentPlayer(), and optionally evaluate(), pieceCounts()

- src/ai/chessAI.js
  - module.exports.chooseMove(chessInstanceOrFen, difficulty, timeLimitMs, options)
  - Expects a chessInstance similar to chess.js (moves(), move(), undo(), fen(), turn())
  - Options.engine can be provided. Example engine API: { run(fen, difficulty, timeMs) => Promise<bestMove> }
  - If caller passes a FEN string instead of an instance, they MUST provide options.createFromFen(fen) to produce an instance.

- src/ai/opening_book.json
  - small local opening book used by chessAI; you can expand it locally.

How to integrate with existing game code (minimal example)
- Battleship (example):
  const bbAI = require('./ai/battleshipAI');
  // when it's AI's turn
  const shot = bbAI.chooseShot(boardState, 'medium');
  game.applyShot(shot.row, shot.col);

- Chess (example using chess.js):
  const chessAI = require('./ai/chessAI');
  // pass chess.js instance directly
  const best = await chessAI.chooseMove(chessJsInstance, 'medium', 800);
  chessJsInstance.move(best);

- Checkers (example):
  const ckAI = require('./ai/checkersAI');
  const move = ckAI.chooseMove(checkersGameState, 'hard', 1500);
  checkersGameState.applyMove(move);

Including a local Stockfish (optional)
- If you want to use Stockfish (fully local):
  - Place a stockfish.js/wasm build under vendor/stockfish/ and expose a thin wrapper with run(fen,difficulty,timeMs) => Promise(bestmove).
  - Pass that wrapper as options.engine to chessAI.chooseMove.

Notes
- These modules are intentionally conservative: they do not assume or modify your game's internals. They expect a thin adapter layer in your game code to adapt your game state to the small interface above. This keeps the repo structure unchanged.
- If you want, I can add small adapter helper functions in a separate file to adapt your current game classes to the AI APIs — tell me which files/components manage game state and I will add adapters instead of changing core files.
