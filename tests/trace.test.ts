// @vitest-environment node
// traceLine() with a fake Langfuse: no keys, no network.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { TracedLine } from "@/lib/live/report";

type Call = {
  name: string;
  attrs: Record<string, unknown>;
  opts: Record<string, unknown>;
  ended?: Date;
  trace: Record<string, unknown>;
};
const calls: Call[] = [];
let currentTrace: Record<string, unknown> = {};

vi.mock("@langfuse/tracing", () => ({
  propagateAttributes: <T>(params: Record<string, unknown>, fn: () => T): T => {
    currentTrace = params;
    return fn();
  },
  startObservation: (
    name: string,
    attrs: Record<string, unknown>,
    opts: Record<string, unknown>,
  ) => {
    const call: Call = { name, attrs, opts, trace: currentTrace };
    calls.push(call);
    return { end: (at: Date) => void (call.ended = at) };
  },
  createTraceId: async (seed: string) => seed.padEnd(32, "0").slice(0, 32),
}));

import { traceLine } from "@/lib/cast/trace";

const line = (over: Partial<TracedLine> = {}): TracedLine => ({
  broadcastId: "b-1",
  gameId: "g1",
  line: 2,
  kind: "play",
  energy: "HUGE",
  update: "[HUGE MOMENT, go wild] Ada and Bo.",
  transcript: "What a swing!",
  usage: { promptTokenCount: 10, responseTokenCount: 5 },
  sentAt: "2026-12-01T10:00:00.000Z",
  firstAudioAt: "2026-12-01T10:00:00.850Z",
  endedAt: "2026-12-01T10:00:06.000Z",
  latencyMs: 850,
  audioSeconds: 6,
  model: "gemini-test-live",
  voice: "Fenrir",
  persona: "Blitz",
  tokens: {
    input: 10,
    output: 5,
    total: 15,
    input_text: 6,
    input_audio: 4,
    output_text: 0,
    output_audio: 5,
    thoughts: 0,
  },
  cost: { input: 0.001, output: 0.002, total: 0.003 },
  ...over,
});

beforeEach(() => {
  calls.length = 0;
  currentTrace = {};
  vi.unstubAllEnvs();
});

describe("traceLine", () => {
  it("sends nothing without Langfuse keys", async () => {
    vi.stubEnv("LANGFUSE_PUBLIC_KEY", "");
    vi.stubEnv("LANGFUSE_SECRET_KEY", "");
    await traceLine(line());
    expect(calls).toHaveLength(0);
  });

  describe("with keys", () => {
    beforeEach(() => {
      vi.stubEnv("LANGFUSE_PUBLIC_KEY", "pk-lf-test");
      vi.stubEnv("LANGFUSE_SECRET_KEY", "sk-lf-test");
    });

    it("sends one commentary-line generation with its model, tokens, cost and metadata", async () => {
      await traceLine(line());
      expect(calls).toHaveLength(1);
      const [call] = calls;
      expect(call.name).toBe("commentary-line");
      expect(call.opts).toMatchObject({ asType: "generation" });
      expect(call.attrs).toMatchObject({
        model: "gemini-test-live",
        input: "[HUGE MOMENT, go wild] Ada and Bo.",
        output: "What a swing!",
        usageDetails: { input: 10, output: 5, total: 15 },
        costDetails: { total: 0.003 },
        metadata: {
          gameId: "g1",
          line: 2,
          energy: "HUGE",
          persona: "Blitz",
          voice: "Fenrir",
          latencyMs: 850,
          audioSeconds: 6,
        },
      });
    });

    it("uses the times: start when sent, first audio for latency, end when done", async () => {
      await traceLine(line());
      const [call] = calls;
      expect(call.opts.startTime).toEqual(new Date("2026-12-01T10:00:00.000Z"));
      expect(call.attrs.completionStartTime).toEqual(
        new Date("2026-12-01T10:00:00.850Z"),
      );
      expect(call.ended).toEqual(new Date("2026-12-01T10:00:06.000Z"));
    });

    it("leaves out the first-audio time when no audio came", async () => {
      await traceLine(line({ firstAudioAt: null, latencyMs: null }));
      expect(calls[0].attrs).not.toHaveProperty("completionStartTime");
    });

    it("puts the broadcast in one session and one trace, named broadcast", async () => {
      await traceLine(line({ line: 1 }));
      await traceLine(line({ line: 2 }));
      await traceLine(line({ broadcastId: "b-2" }));
      expect(calls[0].trace).toEqual({
        sessionId: "b-1",
        traceName: "broadcast",
      });
      expect(calls[2].trace).toMatchObject({ sessionId: "b-2" });
      const trace = (i: number) =>
        (calls[i].opts.parentSpanContext as { traceId: string }).traceId;
      expect(trace(1)).toBe(trace(0));
      expect(trace(2)).not.toBe(trace(0));
    });
  });
});
