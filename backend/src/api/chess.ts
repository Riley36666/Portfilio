import express, { Request, Response } from "express";
import { Chess, type Move, type Square } from "chess.js";

const router = express.Router();
class InvalidChessRequest extends Error {}

const pieceValues: Record<string, number> = {
  p: 100,
  n: 320,
  b: 330,
  r: 500,
  q: 900,
  k: 0,
};

function createGame(history: unknown): Chess {
  if (!Array.isArray(history) || history.length > 500) {
    throw new Error("Invalid move history");
  }

  const game = new Chess();
  for (const san of history) {
    if (typeof san !== "string") throw new InvalidChessRequest("Invalid move history");
    try {
      game.move(san);
    } catch {
      throw new InvalidChessRequest("Invalid move history");
    }
  }
  return game;
}

function status(game: Chess) {
  if (game.isCheckmate()) {
    return {
      state: "checkmate",
      message: game.turn() === "w" ? "Checkmate — computer wins" : "Checkmate — you win!",
    };
  }
  if (game.isDraw()) {
    return { state: "draw", message: "Draw game" };
  }
  if (game.isCheck()) {
    return { state: "check", message: game.turn() === "w" ? "You are in check" : "Computer is in check" };
  }
  return { state: "playing", message: game.turn() === "w" ? "Your move" : "Computer is thinking" };
}

function evaluate(game: Chess): number {
  if (game.isCheckmate()) return game.turn() === "w" ? -100_000 : 100_000;
  if (game.isDraw()) return 0;

  return game.board().reduce((total, row) => total + row.reduce((sum, piece) => {
    if (!piece) return sum;
    const value = pieceValues[piece.type];
    return sum + (piece.color === "w" ? value : -value);
  }, 0), 0);
}

function search(game: Chess, depth: number, alpha: number, beta: number): number {
  if (depth === 0 || game.isGameOver()) return evaluate(game);

  const maximizing = game.turn() === "w";
  let best = maximizing ? -Infinity : Infinity;
  for (const move of game.moves({ verbose: true })) {
    game.move(move);
    const score = search(game, depth - 1, alpha, beta);
    game.undo();
    best = maximizing ? Math.max(best, score) : Math.min(best, score);
    if (maximizing) alpha = Math.max(alpha, best);
    else beta = Math.min(beta, best);
    if (beta <= alpha) break;
  }
  return best;
}

function chooseComputerMove(game: Chess, depth: number): Move {
  let bestScore = Infinity;
  let candidates: Move[] = [];

  for (const move of game.moves({ verbose: true })) {
    game.move(move);
    const score = search(game, depth, -Infinity, Infinity);
    game.undo();

    if (score < bestScore) {
      bestScore = score;
      candidates = [move];
    } else if (score <= bestScore + 80) {
      candidates.push(move);
    }
  }

  return candidates[Math.floor(Math.random() * candidates.length)];
}

function getCaptures(game: Chess) {
  const captures = { white: [] as string[], black: [] as string[] };
  for (const move of game.history({ verbose: true })) {
    if (move.captured) {
      captures[move.color === "w" ? "white" : "black"].push(move.captured);
    }
  }
  return captures;
}

router.get("/new", (_req: Request, res: Response) => {
  const game = new Chess();
  res.json({ fen: game.fen(), history: [], status: status(game), captures: getCaptures(game) });
});

router.post("/legal-moves", (req: Request, res: Response) => {
  try {
    const game = createGame(req.body?.history);
    const { square } = req.body ?? {};
    if (typeof square !== "string" || !/^[a-h][1-8]$/.test(square)) {
      return res.status(400).json({ error: "Invalid square" });
    }
    return res.json({
      moves: game.moves({ square: square as Square, verbose: true }).map((move) => ({
        from: move.from,
        to: move.to,
        promotion: move.promotion,
        capture: Boolean(move.captured),
      })),
    });
  } catch (error) {
    if (error instanceof InvalidChessRequest) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Chess legal-moves error", error);
    return res.status(500).json({ error: "Chess service error" });
  }
});

router.post("/move", (req: Request, res: Response) => {
  try {
    const game = createGame(req.body?.history);
    const { from, to, promotion, difficulty } = req.body ?? {};
    if (game.turn() !== "w" || game.isGameOver()) {
      return res.status(400).json({ error: "It is not your turn" });
    }
    if (
      typeof from !== "string" ||
      typeof to !== "string" ||
      !/^[a-h][1-8]$/.test(from) ||
      !/^[a-h][1-8]$/.test(to) ||
      (promotion !== undefined && !["q", "r", "b", "n"].includes(promotion))
    ) {
      return res.status(400).json({ error: "Invalid move" });
    }

    const legalMove = game.moves({ verbose: true }).find((move) =>
      move.from === from &&
      move.to === to &&
      move.promotion === promotion
    );
    if (!legalMove) return res.status(400).json({ error: "That move is not legal" });

    const playerMove = game.move(legalMove);
    let computerMove: Move | null = null;
    if (!game.isGameOver()) {
      const depth = difficulty === 1 || difficulty === 3 ? difficulty : 2;
      computerMove = chooseComputerMove(game, depth);
      game.move(computerMove);
    }

    const moves = game.history({ verbose: true });
    const lastMove = moves[moves.length - 1];
    return res.json({
      fen: game.fen(),
      history: game.history(),
      playerMove: { from: playerMove.from, to: playerMove.to, san: playerMove.san },
      computerMove: computerMove
        ? { from: computerMove.from, to: computerMove.to, san: computerMove.san }
        : null,
      lastMove: { from: lastMove.from, to: lastMove.to },
      status: status(game),
      captures: getCaptures(game),
    });
  } catch (error) {
    if (error instanceof InvalidChessRequest) {
      return res.status(400).json({ error: error.message });
    }
    console.error("Chess move error", error);
    return res.status(500).json({ error: "Chess service error" });
  }
});

export default router;
