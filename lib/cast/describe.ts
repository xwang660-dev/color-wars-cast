// Module 6, Step 2: what the live commentator is told. Each time it finishes
// a line, the app sums up what happened since (lib/cast/events.ts) and sends
// the text below to the commentator, who answers it out loud in its own words.
//
// Plain rules, no AI. It reads only `update` and `state` (turns 0..now), so it
// cannot spoil the game: only the "final" and "postgame" updates name a winner.
import {
  ENERGY_TAGS,
  type Energy,
  type LiveState,
  type LiveUpdate,
} from "@/lib/cast/events";
import type { Side, Standing } from "@/lib/cast/types";

/** The tag counts as words too, so the body gets a little less than 60. */
const MAX_WORDS = 60;

/**
 * Short openers, by energy. `update.line` picks one, so two lines in a row
 * never start the same way. Each starts with different first words.
 * (None says "win", "won" or "final": a spoiler before the end.)
 */
const OPENERS: Record<Energy, string[]> = {
  HUGE: [
    "Oh my!",
    "Unbelievable!",
    "Wow, look at this!",
    "Hold on!",
    "Are you seeing this?",
  ],
  EXCITED: ["Okay,", "Here we go:", "Now then,", "Check it out:", "Ooh,"],
  CALM: [
    "Quiet stretch.",
    "Easy now.",
    "Things settle.",
    "Breathing room.",
    "Slow burn.",
  ],
};

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;
const squares = (n: number) => `${n} square${n === 1 ? "" : "s"}`;
const other = (side: Side): Side => (side === "red" ? "blue" : "red");

const record = (s: Standing | null) =>
  s ? `rank ${s.rank}, ${s.w}-${s.d}-${s.l}, ${s.points} points` : null;

/** The facts since the last update, best first. Each names both players. */
function playFacts(update: LiveUpdate, state: LiveState): string[] {
  const name = (side: Side) => (side === "red" ? state.red : state.blue);
  const facts: string[] = [];

  if (update.comeback) {
    const { side, behind } = update.comeback;
    facts.push(
      `${name(side)} was ${squares(behind)} behind and now leads ${name(other(side))}!`,
    );
  }
  if (update.swing) {
    const { side, amount } = update.swing;
    facts.push(
      `${name(side)} moved the gap by ${amount} squares in a few turns on ${name(other(side))}.`,
    );
  }
  const takes = update.leadChanges[update.leadChanges.length - 1];
  if (takes && !update.comeback) {
    facts.push(
      update.leadChanges.length > 1
        ? `The lead changed hands ${update.leadChanges.length} times, and ${name(takes.side)} has it over ${name(other(takes.side))}.`
        : `${name(takes.side)} takes the lead from ${name(other(takes.side))}.`,
    );
  }
  if (update.flipped > 0 || update.bombs > 0) {
    const parts = [
      update.flipped > 0 ? `${squares(update.flipped)} changed color` : "",
      update.bombs > 0
        ? `${update.bombs} bomb${update.bombs === 1 ? "" : "s"} went off`
        : "",
    ].filter(Boolean);
    facts.push(
      `${parts.join(" and ")} between ${state.red} and ${state.blue}.`,
    );
  }
  return facts;
}

/** A story from the running stats, for when nothing new happened. */
function quietStory(update: LiveUpdate, state: LiveState): string {
  const name = (side: Side) => (side === "red" ? state.red : state.blue);
  const stories: string[] = [];
  if (state.stalled) {
    const { side, turns } = state.stalled;
    stories.push(
      `${name(side)} has not added a square in ${turns} turns while ${name(other(side))} keeps painting.`,
    );
  }
  const { red, blue } = state.momentum;
  if (red !== blue) {
    const ahead: Side = red > blue ? "red" : "blue";
    stories.push(
      `${name(ahead)} has the momentum lately, ${squares(Math.max(red, blue))} against ${Math.min(red, blue)} for ${name(other(ahead))}.`,
    );
  }
  if (state.longestLead && state.longestLead.turns > 0) {
    stories.push(
      `${name(state.longestLead.side)} has held the longest lead so far, ${state.longestLead.turns} turns, in this one between ${state.red} and ${state.blue}.`,
    );
  }
  if (state.biggestSwing) {
    stories.push(
      `The biggest swing so far was ${state.biggestSwing.amount} squares for ${name(state.biggestSwing.side)}, and ${name(other(state.biggestSwing.side))} remembers it.`,
    );
  }
  stories.push(
    `${state.painted} percent of the board is painted, ${Math.max(0, state.lastTurn - state.turn)} turns to go for ${state.red} and ${state.blue}.`,
  );
  return stories[update.line % stories.length];
}

/** What the gains since the last update did to the gap, for a thin update. */
function gainStory(update: LiveUpdate, state: LiveState): string {
  const now = Math.abs(state.score.red - state.score.blue);
  const then = Math.abs(update.gapThen);
  return `${state.red} gained ${update.gained.red} and ${state.blue} gained ${update.gained.blue}, so the gap went from ${then} to ${now}.`;
}

/** The result, in words. Only for "final" and "postgame". */
function resultSentence(state: LiveState): string {
  const winner = state.result?.winner;
  const { red, blue } = state.score;
  if (winner === "red" || winner === "blue") {
    const loser = winner === "red" ? state.blue : state.red;
    const won = winner === "red" ? state.red : state.blue;
    return `${won} wins over ${loser}, ${red} to ${blue}.`;
  }
  if (winner === "draw") {
    return `${state.red} and ${state.blue} draw, ${red} to ${blue}.`;
  }
  return `${state.red} ${red}, ${state.blue} ${blue}.`;
}

function wrapFact(state: LiveState): string {
  const name = (side: Side) => (side === "red" ? state.red : state.blue);
  if (state.leadChanges > 1) {
    return `The lead changed hands ${state.leadChanges} times.`;
  }
  if (state.biggestSwing) {
    return `The wildest moment was a ${state.biggestSwing.amount}-square swing for ${name(state.biggestSwing.side)}.`;
  }
  if (state.longestLead) {
    return `${name(state.longestLead.side)} held the lead longest, ${state.longestLead.turns} turns.`;
  }
  return `${state.painted} percent of the board got painted.`;
}

/**
 * One short update about `update`, in plain English, starting with its
 * energy tag. Uses only `update` and `state` (what has happened so far).
 * At most 60 words, names both players, no spoilers before the final.
 */
export function describeUpdate(update: LiveUpdate, state: LiveState): string {
  const tag = ENERGY_TAGS[update.energy];
  const openers = OPENERS[update.energy];
  const opener = openers[update.line % openers.length];
  const score = `${state.red} ${state.score.red}, ${state.blue} ${state.score.blue}.`;

  // The body is a list of parts. If it runs long, the extras go first.
  let parts: string[][];
  if (update.kind === "pregame") {
    const red = record(state.stakes.red);
    const blue = record(state.stakes.blue);
    const stakes =
      state.stakes.red && state.stakes.blue
        ? `Rank ${state.stakes.red.rank} meets rank ${state.stakes.blue.rank} in the class tournament.`
        : "Both bots are new to the tournament, so anything goes.";
    parts = [
      [
        opener,
        `${state.red} takes red${red ? `, ${red}` : ""}. ${state.blue} takes blue${blue ? `, ${blue}` : ""}.`,
        stakes,
      ],
      [
        opener,
        `${state.red} takes red${red ? `, ${red}` : ""}. ${state.blue} takes blue${blue ? `, ${blue}` : ""}.`,
      ],
    ];
  } else if (update.kind === "start") {
    parts = [
      [
        opener,
        `The game is on, ${state.red} against ${state.blue}, and the first squares are going down.`,
        update.showScore ? score : "",
      ],
    ];
  } else if (update.kind === "final") {
    parts = [
      [opener, "The game is over.", resultSentence(state)],
      [resultSentence(state)],
    ];
  } else if (update.kind === "postgame") {
    parts = [
      [opener, "That's the wrap-up.", resultSentence(state), wrapFact(state)],
      [opener, resultSentence(state), wrapFact(state)],
      [resultSentence(state)],
    ];
  } else {
    const facts = playFacts(update, state);
    const scoreText = update.showScore ? score : "";
    if (facts.length === 0) {
      // Nothing new: tell a story from the running stats.
      const story = quietStory(update, state);
      parts = [
        [opener, story, scoreText],
        [story, scoreText],
      ];
    } else {
      // The swing (with its number) is always said: it is the key fact.
      const key = update.swing ? facts[update.comeback ? 1 : 0] : facts[0];
      const extra = facts.find((f) => f !== key) ?? gainStory(update, state);
      parts = [
        [opener, facts[0], facts[1] ?? "", scoreText],
        [opener, key, extra, scoreText],
        [opener, key, scoreText],
        [key, scoreText],
      ];
    }
  }

  const room = MAX_WORDS - wordCount(tag);
  const fits = (p: string[]) => wordCount(p.filter(Boolean).join(" ")) <= room;
  const body = (parts.find(fits) ?? parts[parts.length - 1])
    .filter(Boolean)
    .join(" ");

  // Both players are always named: add a short line if the body left one out.
  const named =
    body.includes(state.red) && body.includes(state.blue)
      ? body
      : `${body} ${state.red} against ${state.blue}.`;
  return `${tag} ${named}`;
}
