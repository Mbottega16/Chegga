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

export type OnboardingAction = "review" | "dossier" | "demo" | "coach_request" | "coach_apply" | "skip";

export interface OnboardingResult {
  action: OnboardingAction;
  site?: Site;
  username?: string;
  sync?: { gamesAdded: number; fullyCaughtUp: boolean };
}

const SYNC_TARGET = 30;
const BRAND_MARK = `<img class="onb-brand-mark" src="/logo.svg" width="28" height="28" alt="" draggable="false" />`;

function siteRadios(name: string, selected: Site): string {
  const opt = (value: Site, label: string) =>
    `<label class="onb-site"><input type="radio" name="${name}" value="${value}"${selected === value ? " checked" : ""} /><span>${label}</span></label>`;
  return `<div class="onb-sites" role="radiogroup" aria-label="Chess site">${opt("chesscom", "Chess.com")}${opt("lichess", "Lichess")}</div>`;
}

function onboardingHtml(defaultSite: Site): string {
  return `
  <div class="onb-panel">
    <header class="onb-top">
      <div class="onb-brand">${BRAND_MARK}<span>Chegga</span></div>
      <button type="button" class="btn-quiet onb-skip" id="onb-skip">Skip</button>
    </header>

    <div class="onb-head">
      <h2 id="onb-title" tabindex="-1">How do you want to use Chegga?</h2>
      <p class="onb-sub">Free, unlimited review in your browser. No password, no account required — your games stay on this device.</p>
    </div>

    <div class="onb-grid">
      <section class="onb-card" aria-labelledby="onb-self-h">
        <p class="onb-eyebrow">Path 1</p>
        <h3 id="onb-self-h">Train yourself</h3>
        <p class="onb-copy">Sync your recent games, spot the mistakes costing you the most pawns, and run a 14-day focus loop that checks whether the habit actually changed.</p>
        <form id="onb-self-form" class="onb-form" novalidate>
          ${siteRadios("onb-self-site", defaultSite)}
          <label for="onb-self-user" class="sr-only">Your username</label>
          <input id="onb-self-user" class="onb-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Your username" maxlength="30" />
          <p class="onb-error" id="onb-self-err" role="alert"></p>
          <button type="submit" class="onb-primary" id="onb-self-submit">Sync &amp; start reviewing</button>
          <button type="button" class="onb-link" id="onb-demo">No account handy? Try sample games</button>
        </form>
      </section>

      <section class="onb-card" aria-labelledby="onb-coach-h">
        <p class="onb-eyebrow">Path 2</p>
        <h3 id="onb-coach-h">Work with a coach</h3>
        <p class="onb-copy">Turn any player's last 30 games into a printable 1-page Coach Dossier: top 3 leaks ranked by pawn cost, prerequisite skills, control-group proof, and flagged heat map moments.</p>
        <form id="onb-coach-form" class="onb-form" novalidate>
          ${siteRadios("onb-coach-site", defaultSite)}
          <label for="onb-coach-user" class="sr-only">Student or player username</label>
          <input id="onb-coach-user" class="onb-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="Student username (or yours)" maxlength="30" />
          <p class="onb-error" id="onb-coach-err" role="alert"></p>
          <button type="submit" class="onb-primary" id="onb-coach-submit">Build Coach Dossier</button>
          <div class="onb-coach-links">
            <button type="button" class="onb-link" id="onb-find-coach">Need a coach? Request a match</button>
            <button type="button" class="onb-link" id="onb-join-coach">I am a coach — get early access</button>
          </div>
        </form>
      </section>
    </div>

    <ol class="onb-steps" aria-label="How it works">
      <li><strong>1. Sync</strong> — reads public games from Chess.com or Lichess right in your browser.</li>
      <li><strong>2. Diagnose</strong> — coach heat map hides/reveals answers; leaks are ranked by pawn cost.</li>
      <li><strong>3. Prove</strong> — compares your focus motif against untrained motifs across new games.</li>
    </ol>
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

  const handleSync = async (
    formId: string,
    siteName: string,
    inputId: string,
    errId: string,
    submitId: string,
    action: "review" | "dossier",
  ) => {
    if (busy) return;
    const form = root.querySelector<HTMLFormElement>(`#${formId}`)!;
    const site = (form.querySelector<HTMLInputElement>(`input[name="${siteName}"]:checked`)?.value ?? "chesscom") as Site;
    const raw = root.querySelector<HTMLInputElement>(`#${inputId}`)!.value.trim();
    const errEl = root.querySelector<HTMLElement>(`#${errId}`)!;
    const submitBtn = root.querySelector<HTMLButtonElement>(`#${submitId}`)!;
    const problem = usernameProblem(raw);
    if (problem) {
      errEl.textContent = problem;
      return;
    }
    errEl.textContent = "";
    busy = true;
    const originalLabel = submitBtn.textContent ?? "";
    submitBtn.disabled = true;
    submitBtn.textContent = `Syncing from ${SITE_NAMES[site]}…`;
    try {
      const db = await openDb();
      let sync: { gamesAdded: number; fullyCaughtUp: boolean };
      try {
        const res = await syncRecentGames(db, site, raw, SYNC_TARGET);
        sync = { gamesAdded: res.gamesAdded, fullyCaughtUp: res.fullyCaughtUp };
      } finally {
        db.close();
      }
      setLastSite(site);
      close({ action, site, username: raw, sync }, "done");
    } catch (err: any) {
      errEl.textContent = err?.message ? String(err.message) : `Couldn't sync ${SITE_NAMES[site]} games right now.`;
      submitBtn.disabled = false;
      submitBtn.textContent = originalLabel;
      busy = false;
    }
  };

  root.querySelector("#onb-skip")?.addEventListener("click", () => close({ action: "skip" }, "skipped"));
  root.querySelector("#onb-demo")?.addEventListener("click", () => close({ action: "demo" }, "done"));
  root.querySelector("#onb-find-coach")?.addEventListener("click", () => close({ action: "coach_request" }, "done"));
  root.querySelector("#onb-join-coach")?.addEventListener("click", () => close({ action: "coach_apply" }, "done"));
  root.querySelector("#onb-self-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    void handleSync("onb-self-form", "onb-self-site", "onb-self-user", "onb-self-err", "onb-self-submit", "review");
  });
  root.querySelector("#onb-coach-form")?.addEventListener("submit", (e) => {
    e.preventDefault();
    void handleSync("onb-coach-form", "onb-coach-site", "onb-coach-user", "onb-coach-err", "onb-coach-submit", "dossier");
  });
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !busy) close({ action: "skip" }, "skipped");
  });
}
