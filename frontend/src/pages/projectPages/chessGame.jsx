import { useCallback, useEffect, useState } from "react";
import "./chessGame.css";

const pieceSymbols = {
  wk: "♔", wq: "♕", wr: "♖", wb: "♗", wn: "♘", wp: "♙",
  bk: "♚", bq: "♛", br: "♜", bb: "♝", bn: "♞", bp: "♟",
};
const pieceNames = { k: "king", q: "queen", r: "rook", b: "bishop", n: "knight", p: "pawn" };
const files = "abcdefgh";

async function request(path, options) {
  const response = await fetch(`/api/chess/${path}`, {
    headers: { "Content-Type": "application/json" },
    ...options,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Chess service is unavailable");
  return data;
}

function parseBoard(fen) {
  const rows = fen.split(" ")[0].split("/");
  return rows.map((row) => {
    const squares = [];
    for (const cell of row) {
      if (/\d/.test(cell)) {
        for (let count = 0; count < Number(cell); count += 1) squares.push(null);
      } else {
        squares.push({ color: cell === cell.toUpperCase() ? "w" : "b", type: cell.toLowerCase() });
      }
    }
    return squares;
  });
}

export default function ChessGame() {
  const [game, setGame] = useState(null);
  const [selected, setSelected] = useState(null);
  const [legalMoves, setLegalMoves] = useState([]);
  const [lastMove, setLastMove] = useState(null);
  const [difficulty, setDifficulty] = useState(2);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [promotionMove, setPromotionMove] = useState(null);

  const startNewGame = useCallback(async () => {
    setBusy(true);
    setError("");
    setSelected(null);
    setLegalMoves([]);
    setLastMove(null);
    setPromotionMove(null);
    try {
      setGame(await request("new"));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    startNewGame();
  }, [startNewGame]);

  const selectSquare = async (square, piece) => {
    if (busy || !game || game.status.state === "checkmate" || game.status.state === "draw") return;

    if (selected && legalMoves.some((move) => move.to === square)) {
      const move = legalMoves.find((candidate) => candidate.to === square);
      if (move.promotion) {
        setPromotionMove(move);
        return;
      }
      await playMove(move);
      return;
    }

    if (piece?.color === "w") {
      setSelected(square);
      setLegalMoves([]);
      setBusy(true);
      try {
        const result = await request("legal-moves", {
          method: "POST",
          body: JSON.stringify({ history: game.history, square }),
        });
        setLegalMoves(result.moves);
      } catch (requestError) {
        setError(requestError.message);
      } finally {
        setBusy(false);
      }
    } else {
      setSelected(null);
      setLegalMoves([]);
    }
  };

  const playMove = async (move, promotion) => {
    setBusy(true);
    setError("");
    setPromotionMove(null);
    try {
      const result = await request("move", {
        method: "POST",
        body: JSON.stringify({
          history: game.history,
          from: move.from,
          to: move.to,
          promotion,
          difficulty,
        }),
      });
      setGame(result);
      setLastMove(result.lastMove);
      setSelected(null);
      setLegalMoves([]);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  const board = game ? parseBoard(game.fen) : [];
  const finished = game && ["checkmate", "draw"].includes(game.status.state);

  return (
    <main className="chess-page">
      <div className="chess-shell">
        <header className="chess-header">
          <div>
            <p className="chess-eyebrow">PLAYER VS COMPUTER</p>
            <h1>Chess <span>Game</span></h1>
            <p className="chess-intro">A little strategy goes a long way. You play White.</p>
          </div>
          <button className="chess-new-game" onClick={startNewGame} disabled={busy}>
            New game
          </button>
        </header>

        <div className="chess-layout">
          <section className="chess-board-wrap" aria-label="Chess board">
            <div className="chess-player chess-opponent">
              <span className="chess-avatar">♚</span>
              <span><strong>Computer</strong><small>Black pieces</small></span>
              <label className="chess-difficulty">
                <span className="sr-only">Computer strength</span>
                <select
                  aria-label="Computer strength"
                  value={difficulty}
                  onChange={(event) => setDifficulty(Number(event.target.value))}
                  disabled={busy}
                >
                  <option value="1">Easy</option>
                  <option value="2">Standard</option>
                  <option value="3">Challenging</option>
                </select>
              </label>
            </div>

            <div className="chess-board">
              {board.map((row, rowIndex) => row.map((piece, columnIndex) => {
                const square = `${files[columnIndex]}${8 - rowIndex}`;
                const isLight = (rowIndex + columnIndex) % 2 === 0;
                const isLegal = legalMoves.some((move) => move.to === square);
                const isLastMove = lastMove?.from === square || lastMove?.to === square;
                const isCheck = game?.status.state === "check" && piece?.type === "k" &&
                  piece.color === (game.fen.split(" ")[1] === "w" ? "w" : "b");
                const classes = [
                  "chess-square",
                  isLight ? "square-light" : "square-dark",
                  selected === square ? "square-selected" : "",
                  isLastMove ? "square-last-move" : "",
                  isCheck ? "square-check" : "",
                  isLegal ? "square-legal" : "",
                ].filter(Boolean).join(" ");

                return (
                  <button
                    className={classes}
                    key={square}
                    onClick={() => selectSquare(square, piece)}
                    disabled={busy || finished}
                    aria-label={`${square}${piece ? ` ${piece.color === "w" ? "white" : "black"} ${pieceNames[piece.type]}` : ""}${isLegal ? ", legal move" : ""}`}
                  >
                    {columnIndex === 0 && <span className="chess-rank">{8 - rowIndex}</span>}
                    {rowIndex === 7 && <span className="chess-file">{files[columnIndex]}</span>}
                    {piece && <span className={`chess-piece ${piece.color === "w" ? "piece-white" : "piece-black"}`}>{pieceSymbols[`${piece.color}${piece.type}`]}</span>}
                    {isLegal && <span className={piece ? "chess-capture-ring" : "chess-legal-dot"} />}
                  </button>
                );
              }))}
            </div>

            <div className="chess-player chess-you">
              <span className="chess-avatar">♔</span>
              <span><strong>You</strong><small>White pieces</small></span>
              <span className="chess-turn-label">{game?.status.state === "playing" || game?.status.state === "check" ? "Your turn" : ""}</span>
            </div>
          </section>

          <aside className="chess-sidebar">
            <div className={`chess-status ${game?.status.state === "check" ? "status-check" : ""}`}>
              <span className={`chess-status-dot ${busy ? "thinking" : ""}`} />
              <div>
                <strong>{busy ? "Thinking…" : game?.status.message || "Starting game…"}</strong>
                <small>{game?.status.state === "check" ? "Find a safe square for your king" : finished ? "Start a new game to play again" : "Make a move on the board"}</small>
              </div>
            </div>

            <div className="chess-captured">
              <h2>Captured pieces</h2>
              <p><span>You</span><span className="captured-pieces">{game?.captures.white.length ? game.captures.white.map((piece, index) => <span key={`${piece}-${index}`}>{pieceSymbols[`w${piece}`]}</span>) : "—"}</span></p>
              <p><span>Computer</span><span className="captured-pieces">{game?.captures.black.length ? game.captures.black.map((piece, index) => <span key={`${piece}-${index}`}>{pieceSymbols[`b${piece}`]}</span>) : "—"}</span></p>
            </div>

            <div className="chess-move-history">
              <h2>Move history</h2>
              {game?.history.length ? (
                <ol>
                  {Array.from({ length: Math.ceil(game.history.length / 2) }, (_, index) => (
                    <li key={index}>
                      <span>{index + 1}.</span>
                      <strong>{game.history[index * 2]}</strong>
                      <strong>{game.history[index * 2 + 1] || ""}</strong>
                    </li>
                  ))}
                </ol>
              ) : <p className="chess-empty-history">Your moves will show up here.</p>}
            </div>

            {error && <p className="chess-error" role="alert">{error}</p>}
            <button className="chess-resign" onClick={startNewGame} disabled={busy}>
              Resign &amp; start over
            </button>
          </aside>
        </div>
      </div>

      {promotionMove && (
        <div className="chess-modal-backdrop" role="presentation">
          <div className="chess-promotion-modal" role="dialog" aria-modal="true" aria-labelledby="promotion-title">
            <h2 id="promotion-title">Promote your pawn</h2>
            <p>Choose a piece for your pawn.</p>
            <div>
              {["q", "r", "b", "n"].map((type) => (
                <button key={type} onClick={() => playMove(promotionMove, type)} aria-label={`Promote to ${pieceNames[type]}`}>
                  {pieceSymbols[`w${type}`]}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
