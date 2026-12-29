// Chegga Web — Coaching mode: the coach's list of clients
//
// A visitor connects their own account first. Coaching mode then lets them add
// clients by username and look at one client at a time. The list lives in this
// browser (localStorage), like every other setting: there is no server, so
// nobody else can put a client on it. main.ts switches the account on show.

import { SITE_NAMES, usernameProblem, type Site } from "./siteSync";

export interface Client {
  username: string;
  site: Site;
}

export interface CoachState {
  on: boolean;
  clients: Client[];
}

const KEY = "chegga-web:coach";

const same = (a: Client, b: Client) => a.site === b.site && a.username.toLowerCase() === b.username.toLowerCase();

/** Reads a saved state. Anything malformed is dropped, never thrown. */
export function parseCoachState(raw: string | null): CoachState {
  try {
    const data = JSON.parse(raw ?? "null");
    const clients: Client[] = (Array.isArray(data?.clients) ? data.clients : []).filter(
      (c: any) => typeof c?.username === "string" && !usernameProblem(c.username) && Object.hasOwn(SITE_NAMES, c.site),
    );
    return { on: data?.on === true, clients: clients.map(({ username, site }) => ({ username, site })) };
  } catch {
    return { on: false, clients: [] };
  }
}

export function loadCoachState(): CoachState {
  try {
    return parseCoachState(localStorage.getItem(KEY));
  } catch {
    return { on: false, clients: [] };
  }
}

export function saveCoachState(state: CoachState): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // blocked storage: the list lasts until the page closes
  }
}

/** Adds a client at the end. A client already on the list stays where it is. */
export function addClient(state: CoachState, client: Client): CoachState {
  if (state.clients.some((c) => same(c, client))) return state;
  return { ...state, clients: [...state.clients, client] };
}

export function removeClient(state: CoachState, client: Client): CoachState {
  return { ...state, clients: state.clients.filter((c) => !same(c, client)) };
}

/** The client list. Usernames hold only letters, digits, "-" and "_"
 * (parseCoachState and the add form both check), so they need no escaping. */
export function renderClientList(clients: Client[], active: Client | null, search = ""): string {
  if (!clients.length) return `<p class="clients-empty">No clients yet. Add the first one above, or send an invite.</p>`;
  const wanted = search.trim().toLowerCase();
  const found = clients.map((c, i) => ({ c, i })).filter(({ c }) => c.username.toLowerCase().includes(wanted));
  if (!found.length) return `<p class="clients-empty">No client has that name.</p>`;
  const rows = found.map(({ c, i }) => {
    const open = !!active && same(active, c);
    return `<li class="client-row">
      <button type="button" class="client-open" data-client-open="${i}"${open ? ' aria-current="true"' : ""}>
        <strong>${c.username}</strong><span>${SITE_NAMES[c.site]}${open ? ", open now" : ""}</span>
      </button>
      <button type="button" class="btn-quiet" data-client-remove="${i}" aria-label="Remove ${c.username}">Remove</button>
    </li>`;
  });
  return `<ul class="client-list">${rows.join("")}</ul>`;
}
