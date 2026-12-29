// The one-screen shell: the menu on the left, the board in the middle, the
// tabbed side panel on the right, and the other screens (Daily Training, the
// Studio Lab) that the menu opens in their place. Both side panels slide open
// and closed.

const NAV_KEY = "chegga-web:studio-menu";
const SIDE_KEY = "chegga-web:side-panel";
const NARROW_QUERY = "(max-width: 1040px)";
const SLIDE_OUT_MS = 110; // a fold is out + in, together under 300ms
const SLIDE_MS = 180;
const EASE = "cubic-bezier(0.22, 0.8, 0.24, 1)";

export type PanelTab = "games" | "analysis";

const byId = (id: string) => document.getElementById(id);
const shell = () => byId("studio-grid");

function remember(key: string, collapsed: boolean): void {
  try {
    localStorage.setItem(key, collapsed ? "collapsed" : "open");
  } catch {
    // blocked storage: the fold still works, it just isn't remembered
  }
}

function remembered(key: string): boolean {
  try {
    return localStorage.getItem(key) === "collapsed";
  } catch {
    return false;
  }
}

// --- Sliding ---------------------------------------------------------------
// Only transform and opacity move. The layout changes once, and each column is
// then carried from where it was to where it now is.

let running: Animation[] = [];
let pending: (() => void) | null = null;

const stillPlease = () =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches || window.matchMedia(NARROW_QUERY).matches;

function settle(): void {
  const finish = pending;
  pending = null;
  finish?.();
  running.forEach((a) => a.cancel());
  running = [];
}

function carry(change: () => void): void {
  const movers = [...(shell()?.children ?? [])] as HTMLElement[];
  const before = movers.map((el) => el.getBoundingClientRect().x);
  change();
  movers.forEach((el, i) => {
    const dx = before[i] - el.getBoundingClientRect().x;
    if (dx) running.push(el.animate([{ transform: `translateX(${dx}px)` }, { transform: "none" }], { duration: SLIDE_MS, easing: EASE }));
  });
}

/** Slides `contents` off toward `side` ("left" or "right") before folding, or
 * back in after unfolding. */
function slide(contents: () => HTMLElement[], side: "left" | "right", collapse: boolean, change: () => void): void {
  settle();
  if (stillPlease() || typeof document.body.animate !== "function") return change();
  const away = { transform: `translateX(${side === "left" ? "-100%" : "100%"})`, opacity: 0 };
  const home = { transform: "none", opacity: 1 };
  if (!collapse) {
    carry(change);
    for (const el of contents()) running.push(el.animate([away, home], { duration: SLIDE_MS, easing: EASE }));
    return;
  }
  const leaving = contents().map((el) => el.animate([home, away], { duration: SLIDE_OUT_MS, easing: "ease-in", fill: "forwards" }));
  running.push(...leaving);
  pending = () => change();
  void Promise.all(leaving.map((a) => a.finished)).then(
    () => {
      if (!pending) return;
      pending = null;
      carry(change);
      leaving.forEach((a) => a.cancel());
    },
    () => undefined, // cancelled by a newer click, which has already settled it
  );
}

const parts = (selector: string) => () => [...document.querySelectorAll<HTMLElement>(selector)];

// --- The two side panels -----------------------------------------------------

export function isStudioMenuCollapsed(): boolean {
  return byId("studio-nav-toggle")?.getAttribute("aria-expanded") === "false";
}

export function setStudioMenuCollapsed(collapsed: boolean, save = true, animate = false): void {
  const grid = shell();
  const toggle = byId("studio-nav-toggle");
  if (!grid || !toggle) return;
  toggle.setAttribute("aria-expanded", String(!collapsed));
  toggle.title = collapsed ? "Open the menu" : "Close the menu";
  const change = () => grid.classList.toggle("menu-collapsed", collapsed);
  if (animate) slide(parts("#studio-nav-list, .shell-nav .brand, .shell-nav #sync-section, .shell-nav .header-actions"), "left", collapsed, change);
  else change();
  if (save && !window.matchMedia(NARROW_QUERY).matches) remember(NAV_KEY, collapsed);
}

function setSideCollapsed(collapsed: boolean, save = true, animate = false): void {
  const grid = shell();
  const button = byId("side-panel-toggle");
  if (!grid || !button) return;
  button.setAttribute("aria-expanded", String(!collapsed));
  button.title = collapsed ? "Open the side panel" : "Collapse the side panel";
  const change = () => grid.classList.toggle("side-collapsed", collapsed);
  if (animate) slide(parts(".side-panel-body, .panel-tabs"), "right", collapsed, change);
  else change();
  if (save) remember(SIDE_KEY, collapsed);
}

// --- Drawers -----------------------------------------------------------------
// "Review any game", "Previously Played Games" and the vault each slide in from
// the right: over the side panel on a wide screen, over the page on a phone.

const leavingDrawers = new Map<HTMLDialogElement, Animation>();

function slideDrawer(drawer: HTMLDialogElement, open: boolean): Animation | null {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || typeof drawer.animate !== "function") return null;
  const off = { transform: "translateX(100%)" };
  const on = { transform: "none" };
  return open
    ? drawer.animate([off, on], { duration: SLIDE_MS, easing: EASE })
    : drawer.animate([on, off], { duration: SLIDE_OUT_MS, easing: "ease-in", fill: "forwards" });
}

function openDrawer(drawer: HTMLDialogElement): void {
  const leaving = leavingDrawers.get(drawer);
  leavingDrawers.delete(drawer);
  leaving?.cancel();
  for (const other of document.querySelectorAll<HTMLDialogElement>(".side-drawer[open]")) {
    if (other !== drawer) other.close();
  }
  if (drawer.open) return;
  if (window.matchMedia(NARROW_QUERY).matches) drawer.showModal();
  else drawer.show();
  slideDrawer(drawer, true);
}

function closeDrawer(drawer: HTMLDialogElement): void {
  if (!drawer.open || leavingDrawers.has(drawer)) return;
  const finish = () => {
    drawer.close();
    // Safari does not focus a tapped button, so closing has nothing to go back to there.
    document.querySelector<HTMLElement>(`[data-drawer="${drawer.id}"]`)?.focus({ preventScroll: true });
  };
  const leaving = slideDrawer(drawer, false);
  if (!leaving) return finish();
  leavingDrawers.set(drawer, leaving);
  leaving.finished.then(
    () => {
      leavingDrawers.delete(drawer);
      finish();
      leaving.cancel();
    },
    () => undefined, // opened again before it had left
  );
}

export function closeDrawers(): void {
  document.querySelectorAll<HTMLDialogElement>(".side-drawer[open]").forEach((d) => d.close());
}

function setupDrawers(): void {
  for (const drawer of document.querySelectorAll<HTMLDialogElement>(".side-drawer")) {
    document.querySelector(`[data-drawer="${drawer.id}"]`)?.addEventListener("click", () => openDrawer(drawer));
    drawer.querySelector(".side-drawer-close")?.addEventListener("click", () => closeDrawer(drawer));
    drawer.addEventListener("click", (e) => {
      if (e.target === drawer) closeDrawer(drawer); // the dimmed page beside it
    });
    drawer.addEventListener("cancel", (e) => {
      e.preventDefault(); // Escape slides it away too
      closeDrawer(drawer);
    });
    drawer.addEventListener("keydown", (e) => {
      if (e.key !== "Escape" || drawer.matches(":modal")) return;
      e.stopPropagation();
      closeDrawer(drawer);
    });
  }
  window.matchMedia(NARROW_QUERY).addEventListener("change", closeDrawers);
}

// --- Screens and tabs --------------------------------------------------------

export function selectPanelTab(tab: PanelTab): void {
  // Both tabs share one scroll box: a new tab opens at its top, not at the
  // other tab's scroll position (a review opened from far down the game
  // list used to open with its heading scrolled out of sight).
  const body = document.querySelector<HTMLElement>(".side-panel-body");
  const current = document.querySelector<HTMLElement>('.panel-tabs [role="tab"][aria-selected="true"]');
  if (body && current && current.id !== `tab-${tab}`) body.scrollTop = 0;
  if (tab !== "games") closeDrawers(); // a review or a drill is starting
  for (const button of document.querySelectorAll<HTMLButtonElement>('.panel-tabs [role="tab"]')) {
    const on = button.id === `tab-${tab}`;
    button.setAttribute("aria-selected", String(on));
    button.tabIndex = on ? 0 : -1;
    const page = byId(button.getAttribute("aria-controls")!);
    if (page) page.hidden = !on;
  }
}

/** Marks the menu entry for the screen on show. */
function markMenuLink(hash: string): void {
  for (const link of document.querySelectorAll<HTMLAnchorElement>("a.studio-nav-link")) {
    const active = link.hash === hash;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}

/** Opens whichever screen and panel tab hold the element with this id. */
export function showViewFor(id: string): HTMLElement | null {
  const grid = shell();
  const target = id ? byId(id) : null;
  if (!grid || !target || !grid.contains(target)) return target;
  if (target.closest(".shell-nav")) {
    grid.dataset.view = "board";
    setStudioMenuCollapsed(false, false);
    delete target.dataset.collapsed;
    return target;
  }
  const view = target.closest<HTMLElement>("[data-shell-view]");
  const before = `${grid.dataset.view}/${view?.dataset.tool ?? ""}`;
  grid.dataset.view = view?.dataset.shellView ?? "board";
  const tab = target.closest<HTMLElement>("[data-panel]")?.dataset.panel as PanelTab | undefined;
  if (tab) {
    selectPanelTab(tab);
    setSideCollapsed(false, false);
  }
  const drawer = target.closest<HTMLDialogElement>(".side-drawer");
  if (drawer) openDrawer(drawer);
  if (view?.dataset.shellView === "lab") markMenuLink("#lab-section");
  else if (view?.dataset.shellView === "training") markMenuLink("#today-section");
  showToolFor(target);
  if (view && `${grid.dataset.view}/${view.dataset.tool ?? ""}` !== before) staggerOnce(view);
  return target;
}

/** A screen that holds tools (the Studio Lab's `section.card[data-lab-tool]`)
 * shows one at a time: the tool that holds `target`, or the list of tools
 * when `target` is outside every tool. labView.ts follows the
 * "chegga:tool-change" event. */
function showToolFor(target: HTMLElement): void {
  const view = target.closest<HTMLElement>("[data-shell-view]");
  if (!view || !view.querySelector("section.card[data-lab-tool]")) return;
  const card = target.closest<HTMLElement>("section.card[data-lab-tool]");
  const next = card?.id ?? "";
  const changed = (view.dataset.tool ?? "") !== next;
  if (next) view.dataset.tool = next;
  else delete view.dataset.tool;
  view.dispatchEvent(new CustomEvent("chegga:tool-change", { detail: { cardId: next, changed } }));
}

export function revealSection(id: string): HTMLElement | null {
  return showViewFor(id);
}

/** Back to the board, for a game or review that is starting. */
export function showBoard(): void {
  const grid = shell();
  if (grid) grid.dataset.view = "board";
  // Wide screens show the whole board without scrolling; narrow ones scroll to it.
  if (window.matchMedia(NARROW_QUERY).matches) {
    byId("play-section")?.scrollIntoView({ behavior: stillPlease() ? "auto" : "smooth", block: "start" });
  } else {
    window.scrollTo({ top: 0 });
  }
}

let homeCallback: (() => void) | undefined;

/** Returns to the Home screen (main board + Games panel, no open Lab tool or
 * active review/drill) from any view or dialog. */
export function goHome(opts: { push?: boolean } = {}): void {
  const { push = true } = opts;
  const grid = shell();
  if (!grid) return;

  for (const d of document.querySelectorAll<HTMLDialogElement>("dialog[open]")) {
    d.close();
  }
  const lab = byId("lab-view");
  if (lab && lab.dataset.tool) {
    delete lab.dataset.tool;
    lab.dispatchEvent(new CustomEvent("chegga:tool-change", { detail: { cardId: "", changed: true } }));
  }

  homeCallback?.();
  grid.dataset.view = "board";
  selectPanelTab("games");
  setSideCollapsed(false, false);

  markMenuLink("#home");

  if (window.matchMedia(NARROW_QUERY).matches) {
    setStudioMenuCollapsed(true, false);
  }
  if (push && location.hash) {
    history.pushState(null, "", location.pathname + location.search);
  }
  window.scrollTo({ top: 0 });
}

/** Call once at startup, after the page's static template is in the DOM. */
export function setupStudioMenu(opts: { onHome?: () => void } = {}): void {
  homeCallback = opts.onHome;
  const toggle = byId("studio-nav-toggle");
  const sideToggle = byId("side-panel-toggle");
  if (!shell() || !toggle || !sideToggle) return;

  const narrow = window.matchMedia(NARROW_QUERY);
  const applyDefault = () => setStudioMenuCollapsed(narrow.matches || remembered(NAV_KEY), false);
  applyDefault();
  narrow.addEventListener("change", applyDefault);
  setSideCollapsed(remembered(SIDE_KEY), false);

  toggle.addEventListener("click", () => setStudioMenuCollapsed(!isStudioMenuCollapsed(), true, true));
  sideToggle.addEventListener("click", () =>
    setSideCollapsed(sideToggle.getAttribute("aria-expanded") === "true", true, true),
  );

  setupDrawers();

  const tabs = [...document.querySelectorAll<HTMLButtonElement>('.panel-tabs [role="tab"]')];
  tabs.forEach((tab, i) => {
    const name = () => tab.id.replace("tab-", "") as PanelTab;
    tab.addEventListener("click", () => selectPanelTab(name()));
    tab.addEventListener("keydown", (e) => {
      const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!step) return;
      e.preventDefault();
      const next = tabs[(i + step + tabs.length) % tabs.length];
      next.click();
      next.focus();
    });
  });

  // Customize and Feedback open on top of the page.
  document.querySelectorAll<HTMLButtonElement>("button.studio-nav-link[data-dialog]").forEach((button) => {
    const dialog = byId(button.dataset.dialog!) as HTMLDialogElement;
    button.addEventListener("click", () => {
      dialog.showModal();
      growFrom(dialog, button);
    });
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close(); // a click on the dimmed backdrop
    });
  });

  const brandHome = byId("brand-home-link");
  brandHome?.addEventListener("click", (e) => {
    e.preventDefault();
    goHome();
  });

  const links = document.querySelectorAll<HTMLAnchorElement>("a.studio-nav-link");
  links.forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const id = link.hash.slice(1);
      if (id === "home") {
        goHome();
        return;
      }
      history.pushState(null, "", link.hash);
      const target = revealSection(id);
      if (link.dataset.openTab) {
        selectPanelTab(link.dataset.openTab as PanelTab);
        setSideCollapsed(false, false);
      }
      markMenuLink(link.hash);
      if (narrow.matches && id !== "sync-section") setStudioMenuCollapsed(true, false);
      if (!target) return;
      if (target instanceof HTMLDetailsElement) target.open = true;
      if (narrow.matches || shell()!.dataset.view !== "board") target.scrollIntoView({ block: "start" });
      if (id === "sync-section") {
        // Bring the form back (main.ts showConnected), unless a client is on show.
        if (!target.hasAttribute("data-client")) target.removeAttribute("data-connected");
        byId("username")?.focus();
      }
      flashTarget(target);
    });
  });

  // Back, Forward and shared "#section" links land on the matching screen.
  const fromAddress = () => {
    const id = location.hash.slice(1);
    if (id === "home") {
      goHome({ push: false });
      return;
    }
    if (!id || id.includes("=")) {
      if (!id) showBoard();
      return;
    }
    showViewFor(id);
  };
  window.addEventListener("popstate", fromAddress);
  if (location.hash) fromAddress();
}

/** Points the opening animation's origin at the control that was tapped. Both
 * rects are read before the first frame, so there is no jump. */
function growFrom(popup: HTMLElement, trigger: HTMLElement): void {
  const from = trigger.getBoundingClientRect();
  // offsetLeft/Top ignore the scale the animation has already applied
  const x = from.left + from.width / 2 - popup.offsetLeft;
  const y = from.top + from.height / 2 - popup.offsetTop;
  popup.style.transformOrigin = `${Math.round(x)}px ${Math.round(y)}px`;
}

/** Marks a freshly opened screen so its lists arrive one after another, once.
 * Re-rendering the list later (typing, finishing a puzzle) doesn't replay it. */
function staggerOnce(view: HTMLElement): void {
  view.classList.add("stagger-once");
  window.setTimeout(() => view.classList.remove("stagger-once"), 320);
}

function flashTarget(el: HTMLElement): void {
  el.classList.remove("nav-target-flash");
  void el.offsetWidth; // restart the animation on a repeat click
  el.classList.add("nav-target-flash");
  window.setTimeout(() => el.classList.remove("nav-target-flash"), 280);
}
