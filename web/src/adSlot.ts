/* The ad space (REQUIREMENTS item 6). Three slots:
 *  - "rail": the left menu, under Get connected (wider than 1040 px). It takes the
 *    room left over and hides itself when that room is too short (ads.css).
 *  - "dock": the foot of the right panel, pinned under its scrolling area so it is
 *    always on screen, on every tab (wider than 1040 px). Hidden on a window shorter
 *    than 720 px, where it would crowd the panel, and when the panel is collapsed.
 *  - "panel": the end of the review in the Analysis tab (1040 px and narrower,
 *    where the menu is a closed drawer).
 * Either can be folded. A folded slot holds nothing, so a future ad script is
 * never loaded into a hidden box (Google's ad rules count that as invalid).
 *
 * With no SPONSOR there is no slot at all: no box, no label, no reserved room.
 * No third-party script is loaded: the sponsor's picture must be a file under
 * web/public/sponsors/. */

import { esc } from "./labFormat";
import { iconChevron } from "./icons";

export interface Sponsor {
  /** Who it is, shown under the picture. */
  name: string;
  /** Where a click goes. Must be https. */
  href: string;
  /** A self-hosted picture, e.g. "/sponsors/acme.png". Optional. */
  image?: string;
  /** One short line about the offer. Optional. */
  line?: string;
}

/** Fill in the last value to show a sponsor; null renders no slot.
 * VITE_TEST_SPONSOR is set only by the browser tests (playwright.config.ts). */
export const SPONSOR: Sponsor | null = import.meta.env.VITE_TEST_SPONSOR
  ? { name: "Test sponsor", href: "https://example.com/", line: "Shown only in the test build" }
  : null;

export type AdPlacement = "rail" | "dock" | "panel";

export const AD_FOLD_KEY = "chegga-web:ad-folded";

/** A sponsor is shown only with an https link and, if any, a picture from this site. */
export function isUsableSponsor(s: Sponsor | null | undefined): s is Sponsor {
  if (!s || !s.name.trim()) return false;
  if (!/^https:\/\/[^\s"'<>]+$/.test(s.href)) return false;
  if (s.image !== undefined && !/^\/[\w./-]+$/.test(s.image)) return false;
  return true;
}

/** What goes inside an open slot. */
export function adBodyMarkup(sponsor: Sponsor | null): string {
  if (!isUsableSponsor(sponsor)) return "";
  const img = sponsor.image
    ? `<img class="ad-slot-img" src="${esc(sponsor.image)}" alt="${esc(sponsor.name)}" loading="lazy" decoding="async">`
    : "";
  const line = sponsor.line ? `<span class="ad-slot-line">${esc(sponsor.line)}</span>` : "";
  return `<a class="ad-slot-link" href="${esc(sponsor.href)}" target="_blank" rel="sponsored noopener noreferrer">${img}<span class="ad-slot-name">${esc(sponsor.name)}</span>${line}</a>`;
}

/** The slot's frame: a label, a fold button and the body. Nothing without a sponsor. */
export function adSlotMarkup(placement: AdPlacement, sponsor: Sponsor | null = SPONSOR): string {
  if (!isUsableSponsor(sponsor)) return "";
  const bodyId = `ad-slot-${placement}-body`;
  return `<aside class="ad-slot ad-slot-${placement}" data-ad-slot="${placement}" aria-label="Sponsored">
  <div class="ad-slot-head">
    <span class="ad-slot-label">Sponsored</span>
    <button type="button" class="ad-slot-fold" aria-expanded="true" aria-controls="${bodyId}" aria-label="Hide the ad space">${iconChevron}</button>
  </div>
  <div class="ad-slot-body" id="${bodyId}"></div>
</aside>`;
}

function readFolded(): boolean {
  try {
    return localStorage.getItem(AD_FOLD_KEY) === "1";
  } catch {
    return false;
  }
}

function writeFolded(folded: boolean) {
  try {
    if (folded) localStorage.setItem(AD_FOLD_KEY, "1");
    else localStorage.removeItem(AD_FOLD_KEY);
  } catch {
    /* private mode: the fold lasts for this visit only */
  }
}

/** Open or fold one slot. Folding empties the body. */
export function setAdSlotFolded(slot: HTMLElement, folded: boolean, sponsor: Sponsor | null = SPONSOR) {
  const body = slot.querySelector<HTMLElement>(".ad-slot-body");
  const btn = slot.querySelector<HTMLButtonElement>(".ad-slot-fold");
  slot.toggleAttribute("data-folded", folded);
  if (body) body.innerHTML = folded ? "" : adBodyMarkup(sponsor);
  if (btn) {
    btn.setAttribute("aria-expanded", String(!folded));
    btn.setAttribute("aria-label", folded ? "Show the ad space" : "Hide the ad space");
  }
}

/** Fill every slot on the page and wire its fold button. One choice covers both slots. */
export function setupAdSlots(root: ParentNode = document) {
  const slots = [...root.querySelectorAll<HTMLElement>("[data-ad-slot]")];
  const folded = readFolded();
  slots.forEach((slot) => {
    setAdSlotFolded(slot, folded);
    slot.querySelector<HTMLButtonElement>(".ad-slot-fold")?.addEventListener("click", () => {
      const next = !slot.hasAttribute("data-folded");
      writeFolded(next);
      slots.forEach((s) => setAdSlotFolded(s, next));
    });
  });
}
