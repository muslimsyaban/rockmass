// Autosave so an Android tab kill never loses field data. Cleared only by "Sesi baru".
const DB = 'rockmass', VER = 1;
let dbp;

function db() {
  dbp ??= new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => { r.result.createObjectStore('session'); r.result.createObjectStore('photos'); };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}

async function tx(store, mode, fn) {
  const d = await db();
  return new Promise((res, rej) => {
    const t = d.transaction(store, mode);
    const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
    t.onabort = () => rej(t.error || new Error('transaksi dibatalkan')); // quota full aborts, not errors
  });
}

export const loadSession = () => tx('session', 'readonly', (s) => s.get('current')).then((v) => v ?? null);
export const saveSession = (session) => tx('session', 'readwrite', (s) => s.put(session, 'current'));
export async function putPhoto(blob) {
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  await tx('photos', 'readwrite', (s) => s.put(blob, key));
  return key;
}
export const getPhoto = (key) => tx('photos', 'readonly', (s) => s.get(key));
export const deletePhoto = (key) => tx('photos', 'readwrite', (s) => s.delete(key));
export async function clearAll() {
  await tx('session', 'readwrite', (s) => s.clear());
  await tx('photos', 'readwrite', (s) => s.clear());
}
export async function requestPersist() {
  try { await navigator.storage?.persist?.(); } catch { /* not critical */ }
}
