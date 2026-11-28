export const copy = (v) => structuredClone(v);
export const uid = () =>
  globalThis.crypto?.randomUUID?.() ||
  Date.now().toString(36) + Math.random().toString(36).slice(2);
export function newRecipe() {
  return {
    version: 1,
    bread: 'shokupan',
    level: 3,
    baked: 0,
    loaded: false,
    strokes: [],
    toppings: [],
    sprinkles: [],
    plate: 'cream',
    cloth: 'linen',
    drink: null,
    props: [],
    toastPose: { x: 384, y: 335, angle: -8, scale: 1 },
    drinkPose: { x: 658, y: 155 },
    bites: [],
    sips: 0,
  };
}
export class History {
  constructor(recipe = newRecipe()) {
    this.reset(recipe);
  }
  reset(recipe) {
    this.r = copy(recipe);
    this.past = [];
    this.future = [];
    this.before = null;
  }
  begin() {
    if (!this.before) this.before = copy(this.r);
  }
  commit() {
    if (!this.before) return false;
    const changed = JSON.stringify(this.before) !== JSON.stringify(this.r);
    if (changed) {
      this.past.push(this.before);
      if (this.past.length > 60) this.past.shift();
      this.future = [];
    }
    this.before = null;
    return changed;
  }
  change(fn) {
    this.begin();
    fn(this.r);
    return this.commit();
  }
  undo() {
    this.commit();
    if (!this.past.length) return false;
    this.future.push(this.r);
    this.r = this.past.pop();
    return true;
  }
  redo() {
    if (!this.future.length) return false;
    this.past.push(this.r);
    this.r = this.future.pop();
    return true;
  }
}
let opening;
function database() {
  if (!opening)
    opening = new Promise((resolve, reject) => {
      const req = indexedDB.open('toast-and-sunshine', 1);
      req.onupgradeneeded = () => {
        req.result.createObjectStore('progress');
        req.result.createObjectStore('diary', { keyPath: 'id' });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        opening = null;
        reject(req.error);
      };
    });
  return opening;
}
async function transaction(table, mode, operation) {
  const db = await database();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(table, mode);
    const req = operation(tx.objectStore(table));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = tx.onerror = () =>
      reject(tx.error || req.error || new Error('Storage unavailable'));
  });
}
export const saveProgress = (data) =>
  transaction('progress', 'readwrite', (s) => s.put(copy(data), 'current'));
export const loadProgress = () => transaction('progress', 'readonly', (s) => s.get('current'));
export const saveEntry = (entry) => transaction('diary', 'readwrite', (s) => s.put(entry));
export const listEntries = async () =>
  (await transaction('diary', 'readonly', (s) => s.getAll())).sort((a, b) => b.updated - a.updated);
