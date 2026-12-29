// Chegga Web — Two-path first-run onboarding (replaces the 7-step tutorial)
//
// Gives a new visitor two honest, fast doors instead of a forced lecture:
//   1. Train yourself: sync Chess.com / Lichess games (or try sample games)
//      and go straight into Game Review + 14-day focus tracking.
//   2. Work with a coach: generate a 1-page Coach Dossier for your own games
//      or load a student's handle as a coach, plus an honest feedback hook for
//      joining or requesting a coach match (no fake coach directory).

import { getLastSite, setLastSite, syncRecentGames, usernameProblem, SITE_NAMES, type Site } from "./siteSync";
import { markTutorial } from "./firstRun";
import { openDb } from "./db";
import { renderMiniBoardSvg } from "./miniBoardSvg";

export type OnboardingAction = "review" | "dossier" | "demo" | "coach_request" | "coach_apply" | "skip";

export interface OnboardingResult {
  action: OnboardingAction;
  site?: Site;
  username?: string;
  sync?: { gamesAdded: number; fullyCaughtUp: boolean };
}

const SYNC_TARGET = 30;
const BRAND_MARK = `<img class="onb-brand-mark" src="/logo.svg" width="28" height="28" alt="" draggable="false" />`;

// A real moment from the sample games (demo-game-05, move 25): White played
// Qh3 with Qg8 mate on the board. The marked squares are the mate.
const EXAMPLE_FEN = "1r3k2/pp2rp1p/5N2/8/6Q1/8/1q3PKP/7R w - - 7 25";

const GOALS = {
  review: { user: "Your username", submit: "Review my games" },
  dossier: { user: "Player's username", submit: "Build the report" },
} as const;
type Goal = keyof typeof GOALS;

function onboardingHtml(defaultSite: Site): string {
  const site = (value: Site, label: string) =>
    `<label class="onb-site"><input type="radio" name="onb-site" value="${value}"${defaultSite === value ? " checked" : ""} /><span>${label}</span></label>`;
  return `
  <div class="onb-panel">
    <header class="onb-top">
      <div class="onb-brand">${BRAND_MARK}<span>Chegga</span></div>
      <button type="button" class="btn-quiet onb-skip" id="onb-skip">Skip</button>
    </header>

    <div class="onb-body">
      <form id="onb-form" class="onb-form" novalidate>
        <div class="onb-head">
          <h2 id="onb-title" tabindex="-1">Start with your last ${SYNC_TARGET} games</h2>
          <p class="onb-sub">Free, with no sign-up. Your games stay on this device.</p>
        </div>

        <fieldset class="onb-goals">
          <legend class="sr-only">What do you want to do?</legend>
          <label class="onb-goal">
            <input type="radio" name="onb-goal" value="review" checked />
            <span><strong>Train on my own</strong><span class="onb-goal-copy">See which moves cost you games, then practice them.</span></span>
          </label>
          <label class="onb-goal">
            <input type="radio" name="onb-goal" value="dossier" />
            <span><strong>Work with a coach</strong><span class="onb-goal-copy">Print a one-page report on any player before a lesson.</span></span>
          </label>
        </fieldset>

        <fieldset class="onb-sites">
          <legend class="sr-only">Chess site</legend>
          ${site("chesscom", "Chess.com")}${site("lichess", "Lichess")}
        </fieldset>

        <div class="onb-field">
          <label for="onb-user" id="onb-user-label">${GOALS.review.user}</label>
          <input id="onb-user" class="onb-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" aria-describedby="onb-err" />
          <p class="onb-error" id="onb-err" role="alert"></p>
        </div>

        <button type="submit" class="onb-primary" id="onb-submit">${GOALS.review.submit}</button>
        <div class="onb-links">
          <button type="button" class="onb-link" id="onb-demo">Try it with sample games</button>
          <button type="button" class="onb-link" id="onb-find-coach" data-goal="dossier" hidden>Find me a coach</button>
          <button type="button" class="onb-link" id="onb-join-coach" data-goal="dossier" hidden>I'm a coach, contact me</button>
        </div>
      </form>

      <figure class="onb-figure">
        ${renderMiniBoardSvg(EXAMPLE_FEN, "white", ["g4", "g8"])}
        <figcaption><strong>White played Qh3. Qg8 was checkmate.</strong> Chegga finds the moments like this one in your games.</figcaption>
      </figure>
    </div>
  </div>`;
}

export function startOnboarding(onDone: (result: OnboardingResult) => void): void {
  const app = document.getElementById("app");
  const previousFocus = document.activeElement as HTMLElement | null;
  const root = document.createElement("div");
  root.id = "onboarding";
  root.className = "onb-overlay";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "onb-title");
  root.innerHTML = onboardingHtml(getLastSite());
  document.body.appendChild(root);
  app?.setAttribute("inert", "");
  root.querySelector<HTMLElement>("#onb-title")?.focus();

  let busy = false;

  const close = (result: OnboardingResult, mark: "done" | "skipped") => {
    markTutorial(mark);
    root.remove();
    app?.removeAttribute("inert");
    previousFocus?.focus?.();
    onDone(result);
  };

  const form = root.querySelector<HTMLFormElement>("#onb-form")!;
  const input = root.querySelector<HTMLInputElement>("#onb-user")!;
  const errEl = root.querySelector<HTMLElement>("#onb-err")!;
  const submitBtn = root.querySelector<HTMLButtonElement>("#onb-submit")!;
  const picked = (name: string) => form.querySelector<HTMLInputElement>(`input[name="${name}"]:checked`)!.value;

  form.addEventListener("change", (e) => {
    if ((e.target as HTMLInputElement).name !== "onb-goal") return;
    const goal = picked("onb-goal") as Goal;
    root.querySelector("#onb-user-label")!.textContent = GOALS[goal].user;
    if (!busy) submitBtn.textContent = GOALS[goal].submit;
    for (const el of root.querySelectorAll<HTMLElement>("[data-goal]")) el.hidden = el.dataset.goal !== goal;
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const action = picked("onb-goal") as Goal;
    const site = picked("onb-site") as Site;
    const username = input.value.trim();
    const problem = usernameProblem(username);
    errEl.textContent = problem ?? "";
    if (problem) {
      input.focus();
      return;
    }
    busy = true;
    submitBtn.disabled = true;
    submitBtn.textContent = `Loading games from ${SITE_NAMES[site]}…`;
    try {
      const db = await openDb();
      let sync: { gamesAdded: number; fullyCaughtUp: boolean };
      try {
        const res = await syncRecentGames(db, site, username, SYNC_TARGET);
        sync = { gamesAdded: res.gamesAdded, fullyCaughtUp: res.fullyCaughtUp };
      } finally {
        db.close();
      }
      setLastSite(site);
      close({ action, site, username, sync }, "done");
    } catch (err: any) {
      errEl.textContent = err?.message ? String(err.message) : `Couldn't load ${SITE_NAMES[site]} games right now.`;
      busy = false;
      submitBtn.disabled = false;
      submitBtn.textContent = GOALS[picked("onb-goal") as Goal].submit;
    }
  });

  root.querySelector("#onb-skip")?.addEventListener("click", () => close({ action: "skip" }, "skipped"));
  root.querySelector("#onb-demo")?.addEventListener("click", () => close({ action: "demo" }, "done"));
  root.querySelector("#onb-find-coach")?.addEventListener("click", () => close({ action: "coach_request" }, "done"));
  root.querySelector("#onb-join-coach")?.addEventListener("click", () => close({ action: "coach_apply" }, "done"));
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !busy) close({ action: "skip" }, "skipped");
  });
}
