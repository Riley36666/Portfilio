// @ts-ignore
import { describe, expect, test } from "vitest";
// @ts-ignore: supertest may not have type declarations in this environment
import request from "supertest";
import app from "../server.js";

describe("Chess routes", () => {
  test("starts a game and returns legal moves for a selected square", async () => {
    const game = await request(app).get("/api/chess/new");
    expect(game.status).toBe(200);
    expect(game.body.history).toEqual([]);

    const moves = await request(app)
      .post("/api/chess/legal-moves")
      .send({ history: [], square: "e2" });
    expect(moves.status).toBe(200);
    expect(moves.body.moves.map((move: { to: string }) => move.to)).toEqual(["e3", "e4"]);
  });

  test("accepts a legal white move and returns a legal computer reply", async () => {
    const response = await request(app)
      .post("/api/chess/move")
      .send({ history: [], from: "e2", to: "e4", difficulty: 1 });

    expect(response.status).toBe(200);
    expect(response.body.history).toHaveLength(2);
    expect(response.body.history[0]).toBe("e4");
    expect(response.body.computerMove.from).toBeTruthy();
    expect(response.body.status.state).toBe("playing");
  });

  test("rejects illegal moves and attempts to move out of turn", async () => {
    const illegal = await request(app)
      .post("/api/chess/move")
      .send({ history: [], from: "e2", to: "e5" });
    expect(illegal.status).toBe(400);

    const outOfTurn = await request(app)
      .post("/api/chess/move")
      .send({ history: ["e4"], from: "e7", to: "e5" });
    expect(outOfTurn.status).toBe(400);
  });
});
