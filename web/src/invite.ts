// Chegga Web — "find me" links between a player and a coach
//
// There is no server, so two people find each other through a link they send.
// It holds one public username and its site, after the "#", which browsers
// never send to the web host. A coach's link asks a player for theirs; a
// player's link fills in the coach's "add a client" form.

import { SITE_NAMES, usernameProblem, type Site } from "./siteSync";

export interface Invite {
  from: "coach" | "player";
  username: string;
  site: Site;
}

export function inviteLink(invite: Invite, base: string): string {
  return `${base}#${invite.from}=${invite.site}:${invite.username}`;
}

export function parseInvite(hash: string): Invite | null {
  const m = /^#(coach|player)=([a-z]+):([\w-]+)$/.exec(hash);
  if (!m || !Object.hasOwn(SITE_NAMES, m[2]) || usernameProblem(m[3])) return null;
  return { from: m[1] as Invite["from"], site: m[2] as Site, username: m[3] };
}
