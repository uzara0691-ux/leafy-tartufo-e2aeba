const DB_NAME = "gameshelf-pro";
const DB_VERSION = 1;
const STORES = ["games", "wishlist", "sessions", "reviews", "backups"];

let databasePromise;
export function openDatabase() {
  if (!("indexedDB" in window)) return Promise.reject(new Error("IndexedDB is unavailable in this browser."));
  if (!databasePromise) databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of STORES) {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error("Could not open the local database."));
    request.onblocked = () => reject(new Error("Database upgrade is blocked by another open GameShelf Pro tab."));
  });
  return databasePromise;
}

export async function all(storeName) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
    request.onsuccess = () => resolve(request.result || []);
    request.onerror = () => reject(request.error);
  });
}

export async function get(storeName, id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName, "readonly").objectStore(storeName).get(id);
    request.onsuccess = () => resolve(request.result || null);
    request.onerror = () => reject(request.error);
  });
}

export async function put(storeName, value) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).put(value);
    transaction.oncomplete = () => resolve(value);
    transaction.onerror = () => reject(transaction.error || new Error("Could not save this item."));
  });
}

export async function remove(storeName, id) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    transaction.objectStore(storeName).delete(id);
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not delete this item."));
  });
}

export async function replaceAll(storeName, values) {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const transaction = db.transaction(storeName, "readwrite");
    const store = transaction.objectStore(storeName);
    store.clear();
    values.forEach(value => store.put(value));
    transaction.oncomplete = resolve;
    transaction.onerror = () => reject(transaction.error || new Error("Could not restore the collection."));
  });
}

export const makeId = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
export const esc = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
export const dateLabel = value => value ? new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "—";
export const hoursLabel = milliseconds => `${(Math.max(0, milliseconds || 0) / 3600000).toFixed(1)}h`;
export const today = () => new Date().toISOString().slice(0, 10);
export const preferences = {
  read() {
    try { return JSON.parse(localStorage.getItem("gameshelf-preferences") || "{}"); }
    catch { return {}; }
  },
  write(value) {
    localStorage.setItem("gameshelf-preferences", JSON.stringify(value));
  }
};

export async function getSessionData() {
  const [games, wishlist, sessions, reviews] = await Promise.all(["games", "wishlist", "sessions", "reviews"].map(all));
  return { schemaVersion: 1, appName: "GameShelf Pro", exportedAt: new Date().toISOString(), games, wishlist, sessions, reviews };
}

export function validateBackup(payload) {
  if (!payload || payload.appName !== "GameShelf Pro" || ![payload.games, payload.wishlist, payload.sessions, payload.reviews].every(Array.isArray)) {
    throw new Error("This file is not a valid GameShelf Pro collection backup.");
  }
  const validIds = values => values.every(row => row && typeof row === "object" && typeof row.id === "string" && row.id.length > 0);
  if (!validIds(payload.games) || !payload.games.every(row => typeof row.title === "string" && row.title.length <= 100)) throw new Error("The backup contains invalid games records.");
  if (!validIds(payload.wishlist) || !payload.wishlist.every(row => typeof row.title === "string" && row.title.length <= 100)) throw new Error("The backup contains invalid wishlist records.");
  if (!validIds(payload.sessions) || !payload.sessions.every(row => typeof row.gameId === "string" && Number.isFinite(row.startedAt) && Number.isFinite(row.durationMs) && row.durationMs >= 0 && ["running", "paused", "stopped"].includes(row.state))) throw new Error("The backup contains invalid play sessions.");
  if (!validIds(payload.reviews) || !payload.reviews.every(row => typeof row.gameId === "string" && typeof (row.body || "") === "string" && (row.body || "").length <= 5000)) throw new Error("The backup contains invalid reviews.");
  return payload;
}
