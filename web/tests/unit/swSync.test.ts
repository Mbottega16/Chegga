import { readFileSync } from "node:fs";
import { describe, it, expect } from "vitest";

// public/sw.js is a plain script, so it is run here against a stand-in
// IndexedDB that enforces the two rules it used to break: opening an older
// version throws, and syncState rows need both halves of their key.
const DB_VERSION_ON_DISK = 5;

function fakeIndexedDb() {
  const rows = new Map<string, any>();
  const store = {
    get(key: unknown) {
      if (!Array.isArray(key)) throw new Error("DataError: key does not match keyPath");
      const request: any = {};
      queueMicrotask(() => { request.result = rows.get(JSON.stringify(key)); request.onsuccess?.(); });
      return request;
    },
    put(value: any) {
      if (value.username === undefined || value.yearMonth === undefined) throw new Error("DataError: missing key");
      rows.set(JSON.stringify([value.username, value.yearMonth]), value);
    },
  };
  const db = {
    transaction() {
      const tx: any = { objectStore: () => store };
      setTimeout(() => tx.oncomplete?.(), 0);
      return tx;
    },
    close() {},
  };
  const indexedDB = {
    open(_name: string, version?: number) {
      const request: any = {};
      queueMicrotask(() => {
        if (version !== undefined && version < DB_VERSION_ON_DISK) {
          request.error = new Error("VersionError");
          request.onerror?.();
        } else {
          request.result = db;
          request.onsuccess?.();
        }
      });
      return request;
    },
  };
  return indexedDB;
}

describe("sw.js — closed-app sync reads its saved account", () => {
  it("opens the current database and reads back what it saved", async () => {
    const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
    const api = new Function(
      "self",
      "indexedDB",
      `${source}\nreturn { openCheggaDb, saveSyncConfigToDb, readSyncConfigFromDb };`,
    )({ addEventListener() {} }, fakeIndexedDb());

    const db = await api.openCheggaDb();
    await api.saveSyncConfigToDb(db, "SomePlayer", "lichess");
    expect(await api.readSyncConfigFromDb(db)).toEqual({ username: "SomePlayer", site: "lichess" });
  });
});
