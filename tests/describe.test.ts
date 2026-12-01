// @vitest-environment node
import { describe, expect, it } from "vitest";
import { describeUpdate } from "@/lib/cast/describe";
import {
  ENERGY_TAGS,
  postgameUpdate,
  pregameUpdate,
  stateAt,
  summarizeSince,
} from "@/lib/cast/events";
import { sampleGameData } from "@/lib/cast/game";
import { fakeGame } from "./helpers/game";

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const opening = (s: string) =>
  s
    .replace(/^\[[^\]]*\]\s*/, "")
    .split(/\s+/)
    .slice(0, 3)
    .join(" ");

/** Red pulls away, then blue storms back: a comeback near the end. */
function comebackGame() {
  const scores: [number, number][] = [];
  for (let i = 0; i < 60; i++) scores.push([5 + i, 5]);
  for (let i = 0; i < 60; i++) scores.push([65, 5 + i * 2]);
  return fakeGame(scores, { winner: "blue" });
}

describe("describeUpdate", () => {
  it("starts with the energy tag, names both players and stays under 60 words on a real game", () => {
    const game = sampleGameData();
    const last = game.turns.length - 1;
    const stops = [0, 40, 120, 300, 600, 900, 1100, last];
    stops.forEach((to, k) => {
      const from = k === 0 ? 0 : stops[k - 1];
      const update = summarizeSince(game, from, to, k + 1);
      const state = stateAt(game, to);
      const text = describeUpdate(update, state);
      expect(text.startsWith(`${ENERGY_TAGS[update.energy]} `)).toBe(true);
      expect(words(text)).toBeLessThanOrEqual(60);
      expect(text).toContain(game.red);
      expect(text).toContain(game.blue);
      expect(text.replace(/^\[[^\]]*\]/, "")).not.toMatch(/[{}[\]]/);
    });
  });

  it("gives the score only when showScore is true, and the swing with its number", () => {
    const game = comebackGame();
    const update = summarizeSince(game, 59, 118, 3);
    const state = stateAt(game, 118);
    const text = describeUpdate(update, state);
    expect(update.showScore).toBe(true);
    expect(text).toContain(String(state.score.red));
    expect(text).toContain(String(state.score.blue));
    expect(update.swing).not.toBeNull();
    expect(text).toContain(String(update.swing!.amount));
    expect(text).toMatch(/behind/); // the comeback
  });

  it("gives the records and the stakes before the game, and no result", () => {
    const game = {
      ...comebackGame(),
      stakes: {
        red: { rank: 2, points: 40, w: 13, d: 1, l: 1 },
        blue: { rank: 5, points: 30, w: 9, d: 3, l: 3 },
      },
    };
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("13-1-1");
    expect(text).toContain("9-3-3");
    expect(text).toMatch(/rank 2/i);
    expect(text).not.toMatch(/\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i);
  });

  it("still works before the game when the records are not known", () => {
    const game = comebackGame();
    const text = describeUpdate(pregameUpdate(game), stateAt(game, 0));
    expect(text).toContain("Ada");
    expect(text).toContain("Bo");
  });

  it("never says who wins before the final", () => {
    const game = comebackGame();
    const last = game.turns.length - 1;
    for (let to = 0; to < last; to += 7) {
      const update = summarizeSince(game, Math.max(0, to - 7), to, to + 1);
      const text = describeUpdate(update, stateAt(game, to));
      expect(text).not.toMatch(/\bwins?\b|\bwon\b|\bfinal\b|\bbeats?\b/i);
    }
  });

  it("names the winner on the final and the wrap-up", () => {
    const game = comebackGame();
    const last = game.turns.length - 1;
    const state = stateAt(game, last);
    const final = describeUpdate(
      summarizeSince(game, last - 9, last, 8),
      state,
    );
    expect(final).toMatch(/Bo wins/);
    expect(final).toMatch(/over/);
    const wrap = describeUpdate(postgameUpdate(game, 9), state);
    expect(wrap).toMatch(/Bo wins/);
    expect(words(wrap)).toBeLessThanOrEqual(60);
  });

  it("says a draw when nobody won", () => {
    const game = fakeGame(
      Array.from({ length: 30 }, (_, i): [number, number] => [5 + i, 5 + i]),
      { winner: "draw" },
    );
    const last = game.turns.length - 1;
    const text = describeUpdate(
      summarizeSince(game, last - 5, last, 4),
      stateAt(game, last),
    );
    expect(text).toMatch(/draw/);
  });

  it("varies the opening on two lines in a row", () => {
    const game = sampleGameData();
    for (const [from, to] of [
      [600, 900],
      [40, 120],
      [300, 400],
    ]) {
      const state = stateAt(game, to);
      for (let line = 2; line < 12; line++) {
        const a = describeUpdate(summarizeSince(game, from, to, line), state);
        const b = describeUpdate(
          summarizeSince(game, from, to, line + 1),
          state,
        );
        expect(opening(a)).not.toBe(opening(b));
      }
    }
  });

  it("uses only the state it is given: the same input gives the same text", () => {
    const game = comebackGame();
    const update = summarizeSince(game, 59, 100, 5);
    const state = stateAt(game, 100);
    expect(describeUpdate(update, state)).toBe(describeUpdate(update, state));
  });
});
