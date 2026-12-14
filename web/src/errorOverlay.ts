// Chegga Web — unhandled errors.
//
// In production a visitor gets one calm line with no internals (errorLog.ts
// keeps the detail). On the dev server, and in the VS Code Simple Browser
// build, which has no dev tools at all (by design), the full error text is
// drawn on the page instead. Imported early in main.ts so it is listening
// before the app's own code runs.

import { CALM_MESSAGE, SHOW_ERROR_DETAILS, recordError } from "./errorLog";

let overlayEl: HTMLDivElement | null = null;

function ensureOverlay(): HTMLDivElement {
  if (overlayEl) return overlayEl;
  overlayEl = document.createElement("div");
  overlayEl.id = "chegga-error-overlay";
  overlayEl.style.cssText = [
    "position:fixed",
    "top:0",
    "left:0",
    "right:0",
    "z-index:99999",
    "background:#3a0d0d",
    "color:#ffd7d7",
    "font-family:'IBM Plex Mono',monospace",
    "font-size:12px",
    "white-space:pre-wrap",
    "word-break:break-word",
    "padding:10px 14px",
    "max-height:40vh",
    "overflow-y:auto",
    "border-bottom:2px solid #f2555a",
  ].join(";");
  // Appended even before <body> may fully exist yet in edge cases --
  // documentElement always exists by the time any script runs.
  (document.body ?? document.documentElement).appendChild(overlayEl);
  return overlayEl;
}

function reportError(label: string, detail: string): void {
  const el = ensureOverlay();
  const line = document.createElement("div");
  line.style.marginBottom = "8px";
  line.style.paddingBottom = "8px";
  line.style.borderBottom = "1px solid #5a2020";
  line.textContent = `[${new Date().toLocaleTimeString()}] ${label}: ${detail}`;
  el.appendChild(line);
}

/** Browser noise that breaks nothing a visitor can see: logged, not announced. */
const BENIGN = /^ResizeObserver loop|^Script error\.?$/;

function noteButton(label: string, onClick: () => void): HTMLButtonElement {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

/** One line, once, however many errors follow (style.css, .app-error-note). */
function showCalmNote(): void {
  if (document.getElementById("chegga-error-note")) return;
  const note = document.createElement("div");
  note.id = "chegga-error-note";
  note.className = "app-error-note";
  note.setAttribute("role", "alert");
  const text = document.createElement("span");
  text.textContent = CALM_MESSAGE;
  const dismiss = noteButton("Dismiss", () => note.remove());
  dismiss.className = "btn-quiet";
  note.append(text, noteButton("Reload", () => location.reload()), dismiss);
  (document.body ?? document.documentElement).appendChild(note);
}

function handle(kind: string, label: string, summary: string, stack: string | undefined): void {
  recordError(kind, stack ? `${summary}\n${stack}` : summary);
  if (SHOW_ERROR_DETAILS) reportError(label, summary.includes("\n") || !stack ? summary : `${summary}\n${stack}`);
  else if (!BENIGN.test(summary.split(" (")[0])) showCalmNote();
}

export function installErrorOverlay(): void {
  window.addEventListener("error", (e) => {
    handle("error", "Error", `${e.message} (${e.filename || "?"}:${e.lineno ?? "?"}:${e.colno ?? "?"})`, e.error?.stack);
  });
  window.addEventListener("unhandledrejection", (e) => {
    const reason = e.reason;
    const isError = reason instanceof Error;
    handle("rejection", "Unhandled promise rejection", isError ? reason.message : String(reason), isError ? reason.stack : undefined);
  });
}
