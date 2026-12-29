import { describe, expect, it } from "vitest";
import { addClient, parseCoachState, removeClient, renderClientList, type CoachState } from "../../src/coachMode";

const ann = { username: "Ann_1", site: "chesscom" } as const;
const bo = { username: "bo-2", site: "lichess" } as const;
const empty: CoachState = { on: true, clients: [] };

describe("coaching mode", () => {
  it("starts off and empty when nothing, or nonsense, is saved", () => {
    for (const raw of [null, "", "{", "[]", "3", '{"clients":"x"}']) {
      expect(parseCoachState(raw)).toEqual({ on: false, clients: [] });
    }
  });

  it("keeps good clients and drops ones no site could have", () => {
    const raw = JSON.stringify({ on: true, clients: [ann, { username: "<img>", site: "lichess" }, { username: "bo", site: "toString" }, null, bo] });
    expect(parseCoachState(raw)).toEqual({ on: true, clients: [ann, bo] });
  });

  it("adds a client once, whatever the letter case, but per site", () => {
    const one = addClient(empty, ann);
    expect(addClient(one, { ...ann, username: "ann_1" })).toBe(one);
    expect(addClient(one, { ...ann, site: "lichess" }).clients).toHaveLength(2);
  });

  it("removes only the client named", () => {
    expect(removeClient({ on: true, clients: [ann, bo] }, { ...ann, username: "ANN_1" }).clients).toEqual([bo]);
  });

  it("marks the open client in the list", () => {
    const html = renderClientList([ann, bo], bo);
    expect(html.match(/aria-current/g)).toHaveLength(1);
    expect(html).toContain("Lichess, open now");
    expect(renderClientList([], null)).toContain("No clients yet");
  });
});
