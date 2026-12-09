// Chegga Web — "juice": the visual feedback that makes finishing a thing
// feel like finishing a thing. A short confetti pop, a "Copied" label, and an
// achievement banner. Everything finishes under 300ms. Nothing here runs on
// move entry, board taps or review stepping (web/DESIGN.md).
//
// No dependencies, no assets — a single reused <canvas> overlay for
// confetti, everything else is CSS-class toggles. Every effect
// checks the "effects enabled" preference and prefers-reduced-motion,
// and degrades to something quiet (or nothing) rather than being
// skipped in a way that breaks the calling code.

import { iconAward } from "./icons";

const EFFECTS_KEY = "chegga-web:effects-enabled";

export function effectsEnabled(): boolean {
  try {
    if (localStorage.getItem(EFFECTS_KEY) === "0") return false;
  } catch {
    /* ignore */
  }
  return true;
}

export function setEffectsEnabled(on: boolean): void {
  try {
    localStorage.setItem(EFFECTS_KEY, on ? "1" : "0");
  } catch {
    /* ignore */
  }
}

/** `behavior` for scrollIntoView: instant when less motion is asked for. */
export function scrollMotion(): ScrollBehavior {
  return reducedMotion() ? "auto" : "smooth";
}

function reducedMotion(): boolean {
  try {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

function on(): boolean {
  return effectsEnabled();
}

// --- element micro-effects ---------------------------------------------

/** Re-triggerable: removes the class, forces reflow, re-adds it, then
 * cleans up after `ms`. */
function pulseClass(el: HTMLElement | null | undefined, cls: string, ms: number): void {
  if (!el || !on()) return;
  el.classList.remove(cls);
  void el.offsetWidth; // reflow so the animation restarts
  el.classList.add(cls);
  window.setTimeout(() => el.classList.remove(cls), ms);
}

/** Brief outline ring. `tone` picks the colour: good / bad / gold / brilliant. */
export function flash(el: HTMLElement | null | undefined, tone: "good" | "bad" | "gold" | "brilliant" = "good"): void {
  pulseClass(el, `juice-flash-${tone}`, 280);
}

// --- floating text ----------------------------------------------------

/** A small label just above `anchor`, e.g. "Copied" over the button pressed.
 * It arrives in 200ms, then holds long enough to read. */
export function floatText(anchor: HTMLElement | null | undefined, text: string, tone: "good" | "bad" | "gold" = "good"): void {
  if (!anchor || !on() || reducedMotion()) return;
  let box: HTMLElement | null = anchor;
  while (box && box.getClientRects().length === 0) box = box.parentElement;
  const rect = (box ?? anchor).getBoundingClientRect();
  const el = document.createElement("div");
  el.className = `juice-float juice-float-${tone}`;
  el.textContent = text;
  el.style.left = `${rect.left + rect.width / 2}px`;
  el.style.top = `${rect.top}px`;
  document.body.appendChild(el);
  window.setTimeout(() => el.remove(), 1100);
}

// --- confetti -------------------------------------------------------

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vr: number;
  size: number;
  color: string;
}

export const CONFETTI_MS = 280;

let canvas: HTMLCanvasElement | null = null;
let particles: Particle[] = [];
let startedAt = 0;
let rafId = 0;

const CONFETTI_COLORS = ["#e3a857", "#ededed", "#a3a3a8"];

function ensureCanvas(): HTMLCanvasElement {
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.id = "juice-confetti";
    Object.assign(canvas.style, {
      position: "fixed",
      inset: "0",
      width: "100%",
      height: "100%",
      pointerEvents: "none",
      zIndex: "1200",
    } as CSSStyleDeclaration);
    document.body.appendChild(canvas);
    // Interruptible: the next tap or key clears it at once.
    window.addEventListener("pointerdown", stopConfetti, true);
    window.addEventListener("keydown", stopConfetti, true);
  }
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  return canvas;
}

export function stopConfetti(): void {
  cancelAnimationFrame(rafId);
  rafId = 0;
  particles = [];
  canvas?.remove();
  canvas = null;
  window.removeEventListener("pointerdown", stopConfetti, true);
  window.removeEventListener("keydown", stopConfetti, true);
}

function tick(now: number): void {
  const ctx = canvas?.getContext("2d");
  const t = Math.max(0, (now - startedAt) / CONFETTI_MS);
  if (!canvas || !ctx || t >= 1) return stopConfetti();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (const p of particles) {
    p.vy += 0.5; // gravity: each piece leaves on an arc
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.vr;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.globalAlpha = 1 - t * t;
    ctx.fillStyle = p.color;
    ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
    ctx.restore();
  }
  rafId = requestAnimationFrame(tick);
}

/** A confetti pop. Origin defaults to screen centre; pass an element
 * to burst from its middle. `power` scales particle count + spread. */
export function confetti(origin?: HTMLElement | null, power = 1): void {
  if (!on() || reducedMotion()) {
    // reduced-motion still gets a small acknowledgement
    if (origin) flash(origin, "gold");
    return;
  }
  const c = ensureCanvas();
  let cx = c.width / 2;
  let cy = c.height / 3;
  if (origin) {
    const r = origin.getBoundingClientRect();
    cx = r.left + r.width / 2;
    cy = r.top + r.height / 2;
  }
  const count = Math.round(50 * power);
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = (6 + Math.random() * 10) * power;
    particles.push({
      x: cx,
      y: cy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 6,
      rot: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.4,
      size: 5 + Math.random() * 7,
      color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0]!,
    });
  }
  startedAt = performance.now();
  if (!rafId) rafId = requestAnimationFrame(tick);
}

/** The bigger pop, for the end of something: Today's set, a redemption,
 * beating the bot. */
export function celebrate(origin?: HTMLElement | null): void {
  confetti(origin, 1.6);
}

// --- achievement banner --------------------------------------------

const bannerQueue: Array<[string, string]> = [];
let bannerShowing = false;

/** A slide-in banner, distinct from the plain status toast — for
 * achievement unlocks. One at a time, placed clear of the controls
 * (polish.css); several unlocks at once wait their turn. On a phone it sits
 * at the top and the page makes room for it (see reserveRoom). */
export function achievementBanner(title: string, subtitle: string): void {
  bannerQueue.push([title, subtitle]);
  if (!bannerShowing) showNextBanner();
}

/** On a phone the banner pushes the page down instead of covering it: the
 * page gets as much top padding as the banner is tall (`--banner-h`, read by
 * polish.css), so nothing the visitor is reading sits underneath it. */
const PHONE = "(max-width: 600px)";

function reserveRoom(host: HTMLElement): void {
  if (!window.matchMedia(PHONE).matches) return;
  const root = document.documentElement;
  root.classList.add("has-banner");
  root.style.setProperty("--banner-h", `${Math.ceil(host.getBoundingClientRect().bottom + 8)}px`);
}

function releaseRoom(): void {
  const root = document.documentElement;
  root.classList.remove("has-banner");
  root.style.removeProperty("--banner-h");
}

function showNextBanner(): void {
  const next = bannerQueue.shift();
  if (!next) {
    bannerShowing = false;
    releaseRoom();
    return;
  }
  bannerShowing = true;
  const [title, subtitle] = next;
  let host = document.getElementById("juice-banner-host");
  if (!host) {
    host = document.createElement("div");
    host.id = "juice-banner-host";
    // Announced to screen readers, and inside <main> so it sits in a landmark
    // (it is position: fixed, so where it lives in the DOM doesn't move it).
    host.setAttribute("role", "status");
    (document.querySelector("main") ?? document.body).appendChild(host);
  }
  const el = document.createElement("div");
  el.className = "juice-banner";
  el.innerHTML = `<span class="juice-banner-medal">${iconAward}</span><span class="juice-banner-text"><strong>${escapeHtml(
    title,
  )}</strong><span>${escapeHtml(subtitle)}</span></span>`;
  host.appendChild(el);
  reserveRoom(host);
  requestAnimationFrame(() => el.classList.add("juice-banner-in"));
  window.setTimeout(() => {
    el.classList.remove("juice-banner-in");
    window.setTimeout(() => {
      el.remove();
      showNextBanner();
    }, 280);
  }, 4200);
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}
