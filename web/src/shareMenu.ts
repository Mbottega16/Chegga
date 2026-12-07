// Chegga Web — the review's Share menu: one button that opens the five
// export actions (owner, 2026-12-07: fewer buttons on the review panel).
// The actions keep their own buttons and handlers; this only shows and
// hides them. Closes on Escape (focus back on Share), on a click outside,
// and after an action is chosen. Arrow keys move between the actions.

export function wireShareMenu(toggle: HTMLButtonElement, list: HTMLElement): void {
  const items = () => Array.from(list.querySelectorAll<HTMLButtonElement>("button"));
  const isOpen = () => !list.hidden;

  const open = () => {
    list.hidden = false;
    toggle.setAttribute("aria-expanded", "true");
    items()[0]?.focus();
  };
  const close = (refocus: boolean) => {
    if (!isOpen()) return;
    list.hidden = true;
    toggle.setAttribute("aria-expanded", "false");
    if (refocus) toggle.focus();
  };

  toggle.addEventListener("click", () => (isOpen() ? close(false) : open()));
  // After the action's own handler has run (it is registered first or on the same click).
  list.addEventListener("click", (e) => {
    if ((e.target as HTMLElement).closest("button")) window.setTimeout(() => close(true), 0);
  });
  list.addEventListener("keydown", (e) => {
    const all = items();
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      close(true);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      e.stopPropagation();
      const step = e.key === "ArrowDown" ? 1 : -1;
      all[(at + step + all.length) % all.length]?.focus();
    } else if (e.key === "Tab") {
      close(false);
    }
  });
  document.addEventListener("pointerdown", (e) => {
    const t = e.target as Node;
    if (isOpen() && !list.contains(t) && !toggle.contains(t)) close(false);
  });
}
