import { defineStore } from 'pinia';
import { deleteDoc, doc, getDoc, onSnapshot, setDoc, type Unsubscribe } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { computeStats } from '../lib/stats';

const STORAGE_KEY = 'wyb:visited';

interface VisitedEntry {
  code: string;
  addedAt: string;
}

function loadFromStorage(): VisitedEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => e && typeof e.code === 'string');
  } catch {
    return [];
  }
}

function mergeEntries(a: VisitedEntry[], b: VisitedEntry[]): VisitedEntry[] {
  const byCode = new Map<string, VisitedEntry>();
  for (const entry of [...a, ...b]) {
    const existing = byCode.get(entry.code);
    if (!existing || entry.addedAt < existing.addedAt) byCode.set(entry.code, entry);
  }
  return Array.from(byCode.values());
}

let unsubscribeRemote: Unsubscribe | null = null;
let lastPushedJson: string | null = null;

export const useVisitedStore = defineStore('visited', {
  state: () => ({
    entries: loadFromStorage() as VisitedEntry[],
    syncedUid: null as string | null,
    shareEnabled: false,
  }),

  getters: {
    visitedCodes: (state) => new Set(state.entries.map((e) => e.code)),

    isVisited: (state) => {
      const codes = new Set(state.entries.map((e) => e.code));
      return (code: string) => codes.has(code);
    },

    stats: (state) => computeStats(state.entries.map((e) => e.code)),
  },

  actions: {
    add(code: string) {
      if (this.entries.some((e) => e.code === code)) return;
      this.entries.push({ code, addedAt: new Date().toISOString() });
      this.persist();
    },

    remove(code: string) {
      this.entries = this.entries.filter((e) => e.code !== code);
      this.persist();
    },

    toggle(code: string) {
      if (this.entries.some((e) => e.code === code)) {
        this.remove(code);
      } else {
        this.add(code);
      }
    },

    persist() {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries));
      this.pushToRemote();
    },

    pushToRemote() {
      if (!this.syncedUid) return;
      const json = JSON.stringify(this.entries);
      if (json === lastPushedJson) return;
      lastPushedJson = json;
      setDoc(doc(db, 'visited', this.syncedUid), { entries: this.entries }).catch((err) => {
        console.error('Failed to sync visited list to Firestore', err);
      });
      if (this.shareEnabled) {
        setDoc(doc(db, 'shares', this.syncedUid), { entries: this.entries }, { merge: true }).catch(
          (err) => {
            console.error('Failed to sync shared list to Firestore', err);
          },
        );
      }
    },

    async bindToUser(uid: string) {
      if (this.syncedUid === uid) return;
      this.unbindFromUser();
      this.syncedUid = uid;

      const snap = await getDoc(doc(db, 'visited', uid));
      const remoteEntries = (snap.data()?.entries as VisitedEntry[] | undefined) ?? [];
      this.entries = mergeEntries(this.entries, remoteEntries);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries));

      const shareSnap = await getDoc(doc(db, 'shares', uid));
      this.shareEnabled = shareSnap.exists();

      this.pushToRemote();

      unsubscribeRemote = onSnapshot(doc(db, 'visited', uid), (docSnap) => {
        const incoming = (docSnap.data()?.entries as VisitedEntry[] | undefined) ?? [];
        const incomingJson = JSON.stringify(incoming);
        if (incomingJson === lastPushedJson) return;
        lastPushedJson = incomingJson;
        this.entries = incoming;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.entries));
      });
    },

    unbindFromUser() {
      if (unsubscribeRemote) {
        unsubscribeRemote();
        unsubscribeRemote = null;
      }
      lastPushedJson = null;
      this.syncedUid = null;
      this.shareEnabled = false;
    },

    async setSharing(enabled: boolean, displayName: string | null) {
      if (!this.syncedUid) return;
      const ref = doc(db, 'shares', this.syncedUid);
      if (enabled) {
        await setDoc(ref, { entries: this.entries, displayName });
      } else {
        await deleteDoc(ref);
      }
      this.shareEnabled = enabled;
    },
  },
});
