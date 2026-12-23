import { expect, type Page } from "@playwright/test";

/** Opens one of the panels that slide in from the right (studioMenu.ts). */
export async function openDrawer(page: Page, name: "review" | "games" | "saved"): Promise<void> {
  const drawer = page.locator(`#drawer-${name}`);
  const isOpen = () => drawer.evaluate((d) => (d as HTMLDialogElement).open);
  // The sample-data notice pushes the rows down when it arrives, so a tap aimed just before can miss.
  await expect(async () => {
    if (!(await isOpen())) await page.locator(`[data-drawer="drawer-${name}"]`).click({ timeout: 5_000 });
    expect(await isOpen()).toBe(true);
  }).toPass({ timeout: 30_000 });
}

/** Puts the open panel away. On a phone it covers the page until then. */
export async function closeDrawer(page: Page): Promise<void> {
  await page.locator(".side-drawer[open] .side-drawer-close").click();
  await page.locator(".side-drawer[open]").waitFor({ state: "detached" });
}
