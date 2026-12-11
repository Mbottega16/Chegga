import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

// Closed-app sync starts in public/sw.js, which has to open the same IndexedDB
// the app made and keep its saved account in a row that fits `syncState`'s
// two-part key. The unit test (tests/unit/swSync.test.ts) checks that against a
// stand-in database; this one runs the real worker against the real database in
// the real engines (Chromium and WebKit). It does not fire the operating
// system's sync event, which only a real phone can do.
test.use({ serviceWorkers: "allow" });

const DB_VERSION = Number(/const DB_VERSION = (\d+)/.exec(readFileSync(new URL("../../src/db.ts", import.meta.url), "utf8"))![1]);

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("chegga-web:tutorial", "done");
    } catch {
      // blocked storage: the tutorial does not show then either
    }
  });
});

/** Open whatever the app created and read one syncState row, the way sw.js does. */
async function readConfigRow(page: import("@playwright/test").Page) {
  return page.evaluate(
    () =>
      new Promise<{ version: number; row: { account?: string; site?: string } | null }>((resolve, reject) => {
        const open = indexedDB.open("chegga-web");
        open.onerror = () => reject(open.error);
        open.onsuccess = () => {
          const db = open.result;
          const version = db.version;
          const get = db.transaction("syncState", "readonly").objectStore("syncState").get(["__bg_sync_config__", "config"]);
          get.onsuccess = () => {
            db.close();
            resolve({ version, row: get.result ?? null });
          };
          get.onerror = () => {
            db.close();
            reject(get.error);
          };
        };
      }),
  );
}

test("closed-app sync: the real sw.js saves its account in the app's own database", async ({ page }) => {
  await page.goto("/");
  await page.locator("#splash").waitFor({ state: "detached", timeout: 30_000 });

  // The app has made its database, and a worker is active.
  await expect.poll(async () => (await readConfigRow(page).catch(() => null))?.version).toBe(DB_VERSION);
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    if (!reg.active) throw new Error("service worker is not active");
  });

  expect((await readConfigRow(page)).row).toBeNull();

  // What the app sends the worker when someone connects an account.
  await page.evaluate(async () => {
    const reg = await navigator.serviceWorker.ready;
    reg.active!.postMessage({ type: "CHEGGA_BG_SYNC_CONFIG", username: "SwTestPlayer", site: "lichess" });
  });

  await expect
    .poll(async () => (await readConfigRow(page)).row, { message: "sw.js never saved its account row" })
    .toMatchObject({ account: "SwTestPlayer", site: "lichess" });
});
