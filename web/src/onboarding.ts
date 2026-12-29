// Chegga Web — the first screen: connect a chess account
//
// One question only: which account is yours? Sample games and Skip are the two
// ways past it. Coaching is not asked about here; it is a switch under the
// connected account (coachMode.ts). The start-up screen before this one says
// that the app is free and that games stay on the device (index.html).

import { getLastSite, setLastSite, syncRecentGames, usernameProblem, SITE_NAMES, type Site } from "./siteSync";
import { markTutorial } from "./firstRun";
import { openDb } from "./db";

export type OnboardingResult =
  | { action: "connected"; site: Site; username: string; sync: { gamesAdded: number; fullyCaughtUp: boolean } }
  | { action: "demo" }
  | { action: "skip" };

const SYNC_TARGET = 30;
const SUBMIT = "Get my games";

function onboardingHtml(defaultSite: Site, note: string): string {
  const site = (value: Site) =>
    `<label class="onb-site"><input type="radio" name="onb-site" value="${value}"${defaultSite === value ? " checked" : ""} /><span>${SITE_NAMES[value]}</span></label>`;
  return `
  <div class="onb-panel">
    <div class="onb-brand"><img src="/logo.svg" width="28" height="28" alt="" draggable="false" /><span>Chegga</span></div>
    <form id="onb-form" class="onb-form" novalidate>
      <h2 id="onb-title" tabindex="-1">Connect your chess account</h2>
      ${note ? `<p class="onb-note">${note}</p>` : ""}
      <fieldset class="onb-sites">
        <legend class="sr-only">Chess site</legend>
        ${site("chesscom")}${site("lichess")}
      </fieldset>
      <div class="onb-field">
        <label for="onb-user">Username</label>
        <input id="onb-user" class="onb-input" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="30" aria-describedby="onb-err" />
        <p class="onb-error" id="onb-err" role="alert"></p>
      </div>
      <button type="submit" class="onb-primary" id="onb-submit">${SUBMIT}</button>
    </form>
    <div class="onb-more">
      <button type="button" class="btn-quiet" id="onb-demo">Use sample games</button>
      <button type="button" class="btn-quiet" id="onb-skip">Skip</button>
    </div>
  </div>`;
}

/** `note` is one plain line for someone who came from an invite link. */
export function startOnboarding(onDone: (result: OnboardingResult) => void, note = ""): void {
  const app = document.getElementById("app");
  const previousFocus = document.activeElement as HTMLElement | null;
  const root = document.createElement("div");
  root.id = "onboarding";
  root.className = "onb-overlay";
  root.setAttribute("role", "dialog");
  root.setAttribute("aria-modal", "true");
  root.setAttribute("aria-labelledby", "onb-title");
  root.innerHTML = onboardingHtml(getLastSite(), note);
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

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (busy) return;
    const site = form.querySelector<HTMLInputElement>('input[name="onb-site"]:checked')!.value as Site;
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
        sync = await syncRecentGames(db, site, username, SYNC_TARGET);
      } finally {
        db.close();
      }
      setLastSite(site);
      close({ action: "connected", site, username, sync }, "done");
    } catch (err: any) {
      errEl.textContent = err?.message ? String(err.message) : `Couldn't load ${SITE_NAMES[site]} games right now.`;
      busy = false;
      submitBtn.disabled = false;
      submitBtn.textContent = SUBMIT;
    }
  });

  root.querySelector("#onb-skip")!.addEventListener("click", () => close({ action: "skip" }, "skipped"));
  root.querySelector("#onb-demo")!.addEventListener("click", () => close({ action: "demo" }, "done"));
  root.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !busy) close({ action: "skip" }, "skipped");
  });
}
