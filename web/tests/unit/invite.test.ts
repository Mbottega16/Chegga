import { describe, expect, it } from "vitest";
import { inviteLink, parseInvite } from "../../src/invite";

describe("invite links", () => {
  it("round-trips", () => {
    const invite = { from: "player", site: "lichess", username: "Ann_1-x" } as const;
    const link = inviteLink(invite, "https://example.org/");
    expect(link).toBe("https://example.org/#player=lichess:Ann_1-x");
    expect(parseInvite(new URL(link).hash)).toEqual(invite);
  });

  it("ignores anything else", () => {
    for (const hash of ["", "#coach=", "#coach=fide:ann", "#coach=lichess:a<b>", "#u=ann&s=lichess", "#coach=lichess:ann&open=x", "#friend=lichess:ann", "#coach=lichess:x"]) {
      expect(parseInvite(hash)).toBeNull();
    }
  });
});
