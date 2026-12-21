import { defineStore } from 'pinia';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  type DocumentReference,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { computeStats } from '../lib/stats';
import { STORAGE_KEYS } from '../lib/storage';

const STORAGE_KEY = STORAGE_KEYS.visited;
const ACTIVE_LIST_KEY = STORAGE_KEYS.activeList;

/**
 * The user's original/default list. It lives at `visited/{uid}` (and is shared
 * at `shares/{uid}`) exactly as before multi-list support, so existing data and
 * share links keep working. Extra lists live at `visited/{uid}/lists/{id}` and
 * are shared at `shares/{uid}/lists/{id}`.
 */
export const MAIN_LIST_ID = 'main';
const DEFAULT_MAIN_NAME = 'My countries';

interface VisitedEntry {
  code: string;
  addedAt: string;
}

export interface VisitedList {
  id: string;
  name: string;
  entries: VisitedEntry[];
  createdAt: string;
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

function saveMainToStorage(entries: VisitedEntry[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // storage unavailable; cloud sync (if signed in) still holds the data
  }
}

function loadActiveListId(): string {
  try {
    return localStorage.getItem(ACTIVE_LIST_KEY) || MAIN_LIST_ID;
  } catch {
    return MAIN_LIST_ID;
  }
}

function saveActiveListId(id: string) {
  try {
    localStorage.setItem(ACTIVE_LIST_KEY, id);
  } catch {
    // ignore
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

function listRef(uid: string, listId: string): DocumentReference {
  return listId === MAIN_LIST_ID
    ? doc(db, 'visited', uid)
    : doc(db, 'visited', uid, 'lists', listId);
}

function shareRef(uid: string, listId: string): DocumentReference {
  return listId === MAIN_LIST_ID
    ? doc(db, 'shares', uid)
    : doc(db, 'shares', uid, 'lists', listId);
}

function mainList(entries: VisitedEntry[], name = DEFAULT_MAIN_NAME): VisitedList {
  return { id: MAIN_LIST_ID, name, entries, createdAt: '' };
}

let unsubscribeMain: Unsubscribe | null = null;
let unsubscribeLists: Unsubscribe | null = null;
// Last JSON we wrote per list, so we can ignore our own echoes from onSnapshot.
const lastPushedJson = new Map<string, string>();

export const useVisitedStore = defineStore('visited', {
  state: () => ({
    lists: { [MAIN_LIST_ID]: mainList(loadFromStorage()) } as Record<string, VisitedList>,
    activeListId: MAIN_LIST_ID,
    syncedUid: null as string | null,
    sharedListIds: [] as string[],
    /** Last cloud-sync failure, shown in the UI so failed writes aren't silent. */
    syncError: null as string | null,
  }),

  getters: {
    activeList: (state): VisitedList =>
      state.lists[state.activeListId] ?? state.lists[MAIN_LIST_ID],

    entries(): VisitedEntry[] {
      return this.activeList.entries;
    },

    /** All lists, main first, then the rest oldest-first. */
    orderedLists: (state): VisitedList[] => {
      const rest = Object.values(state.lists)
        .filter((l) => l.id !== MAIN_LIST_ID)
        .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
      return [state.lists[MAIN_LIST_ID], ...rest];
    },

    visitedCodes(): Set<string> {
      return new Set(this.entries.map((e) => e.code));
    },

    isVisited(): (code: string) => boolean {
      const codes = this.visitedCodes;
      return (code: string) => codes.has(code);
    },

    stats(): ReturnType<typeof computeStats> {
      return computeStats(this.entries.map((e) => e.code));
    },

    shareEnabled: (state) => state.sharedListIds.includes(state.activeListId),
  },

  actions: {
    add(code: string) {
      const list = this.activeList;
      if (list.entries.some((e) => e.code === code)) return;
      list.entries = [...list.entries, { code, addedAt: new Date().toISOString() }];
      this.persist(list.id);
    },

    remove(code: string) {
      const list = this.activeList;
      list.entries = list.entries.filter((e) => e.code !== code);
      this.persist(list.id);
    },

    toggle(code: string) {
      if (this.activeList.entries.some((e) => e.code === code)) {
        this.remove(code);
      } else {
        this.add(code);
      }
    },

    persist(listId: string) {
      if (listId === MAIN_LIST_ID) saveMainToStorage(this.lists[MAIN_LIST_ID].entries);
      this.pushToRemote(listId);
    },

    listPayload(list: VisitedList) {
      return list.id === MAIN_LIST_ID
        ? { entries: list.entries, name: list.name }
        : { entries: list.entries, name: list.name, createdAt: list.createdAt };
    },

    pushToRemote(listId: string, force = false) {
      const uid = this.syncedUid;
      const list = this.lists[listId];
      if (!uid || !list) return;
      const payload = this.listPayload(list);
      const json = JSON.stringify(payload);
      if (!force && json === lastPushedJson.get(listId)) return;
      lastPushedJson.set(listId, json);
      setDoc(listRef(uid, listId), payload).catch((err) => {
        console.error('Failed to sync visited list to Firestore', err);
        this.reportSyncError(err);
      });
      if (this.sharedListIds.includes(listId)) {
        setDoc(
          shareRef(uid, listId),
          { entries: list.entries, listName: list.name },
          { merge: true },
        ).catch((err) => {
          console.error('Failed to sync shared list to Firestore', err);
        this.reportSyncError(err);
        });
      }
    },

    reportSyncError(err: unknown) {
      const code = (err as { code?: string } | null)?.code;
      this.syncError =
        code === 'permission-denied'
          ? "Couldn't save to the cloud: permission denied. The Firestore security rules may need deploying."
          : "Couldn't save to the cloud. Your latest change may not have been saved.";
    },

    clearSyncError() {
      this.syncError = null;
    },

    async bindToUser(uid: string) {
      if (this.syncedUid === uid) return;
      this.unbindFromUser();
      this.syncedUid = uid;

      // Main list: merge anything collected while signed out into the cloud copy.
      const snap = await getDoc(listRef(uid, MAIN_LIST_ID));
      if (this.syncedUid !== uid) return;
      const remoteMain = snap.data();
      const mergedMain = mergeEntries(
        this.lists[MAIN_LIST_ID].entries,
        (remoteMain?.entries as VisitedEntry[] | undefined) ?? [],
      );
      this.lists[MAIN_LIST_ID] = mainList(
        mergedMain,
        (remoteMain?.name as string | undefined) || DEFAULT_MAIN_NAME,
      );
      saveMainToStorage(mergedMain);

      // Which lists are currently shared publicly.
      const [mainShare, otherShares] = await Promise.all([
        getDoc(shareRef(uid, MAIN_LIST_ID)),
        getDocs(collection(db, 'shares', uid, 'lists')),
      ]);
      if (this.syncedUid !== uid) return;
      this.sharedListIds = [
        ...(mainShare.exists() ? [MAIN_LIST_ID] : []),
        ...otherShares.docs.map((d) => d.id),
      ];

      this.pushToRemote(MAIN_LIST_ID);

      unsubscribeMain = onSnapshot(listRef(uid, MAIN_LIST_ID), (docSnap) => {
        const data = docSnap.data();
        const incoming = mainList(
          (data?.entries as VisitedEntry[] | undefined) ?? [],
          (data?.name as string | undefined) || DEFAULT_MAIN_NAME,
        );
        const json = JSON.stringify(this.listPayload(incoming));
        if (json === lastPushedJson.get(MAIN_LIST_ID)) return;
        lastPushedJson.set(MAIN_LIST_ID, json);
        this.lists[MAIN_LIST_ID] = incoming;
        saveMainToStorage(incoming.entries);
      });

      // Restore the last-used list once the extra lists have loaded.
      const wantedActive = loadActiveListId();
      let firstListsSnapshot = true;

      unsubscribeLists = onSnapshot(collection(db, 'visited', uid, 'lists'), (querySnap) => {
        const seen = new Set<string>([MAIN_LIST_ID]);
        for (const d of querySnap.docs) {
          seen.add(d.id);
          const data = d.data();
          const incoming: VisitedList = {
            id: d.id,
            name: (data.name as string | undefined) || 'Untitled list',
            entries: (data.entries as VisitedEntry[] | undefined) ?? [],
            createdAt: (data.createdAt as string | undefined) ?? '',
          };
          const json = JSON.stringify(this.listPayload(incoming));
          if (json === lastPushedJson.get(d.id) && this.lists[d.id]) continue;
          lastPushedJson.set(d.id, json);
          this.lists[d.id] = incoming;
        }
        // Drop lists deleted elsewhere (e.g. on another device).
        for (const id of Object.keys(this.lists)) {
          if (!seen.has(id)) {
            delete this.lists[id];
            lastPushedJson.delete(id);
          }
        }

        if (firstListsSnapshot) {
          firstListsSnapshot = false;
          if (this.lists[wantedActive]) this.activeListId = wantedActive;
        }
        if (!this.lists[this.activeListId]) this.setActiveList(MAIN_LIST_ID);
      });
    },

    unbindFromUser() {
      unsubscribeMain?.();
      unsubscribeLists?.();
      unsubscribeMain = null;
      unsubscribeLists = null;
      lastPushedJson.clear();
      this.syncedUid = null;
      this.sharedListIds = [];
      this.syncError = null;
      // Signed out: only the locally cached main list is available.
      this.lists = { [MAIN_LIST_ID]: mainList(loadFromStorage(), this.lists[MAIN_LIST_ID]?.name) };
      this.activeListId = MAIN_LIST_ID;
    },

    setActiveList(id: string) {
      if (!this.lists[id]) return;
      this.activeListId = id;
      saveActiveListId(id);
    },

    createList(name: string): string | null {
      const uid = this.syncedUid;
      if (!uid) return null;
      const id = doc(collection(db, 'visited', uid, 'lists')).id;
      this.lists[id] = {
        id,
        name: name.trim() || 'Untitled list',
        entries: [],
        createdAt: new Date().toISOString(),
      };
      this.pushToRemote(id);
      this.setActiveList(id);
      return id;
    },

    renameList(id: string, name: string) {
      const list = this.lists[id];
      const trimmed = name.trim();
      if (!list || !trimmed || trimmed === list.name) return;
      list.name = trimmed;
      this.pushToRemote(id);
    },

    async deleteList(id: string) {
      const uid = this.syncedUid;
      if (!uid || id === MAIN_LIST_ID || !this.lists[id]) return;
      if (this.activeListId === id) this.setActiveList(MAIN_LIST_ID);
      const wasShared = this.sharedListIds.includes(id);
      delete this.lists[id];
      lastPushedJson.delete(id);
      this.sharedListIds = this.sharedListIds.filter((s) => s !== id);
      await Promise.all([
        deleteDoc(listRef(uid, id)),
        wasShared ? deleteDoc(shareRef(uid, id)) : Promise.resolve(),
      ]).catch((err) => {
        console.error('Failed to delete list from Firestore', err);
        this.reportSyncError(err);
      });
    },

    /**
     * Deletes all of the signed-in person's Firestore documents (every list and share) and
     * the copy in this browser, leaving an empty main list. Throws if a delete fails.
     */
    async deleteAllData() {
      const uid = this.syncedUid;
      if (!uid) return;
      // Stop listening first, so the deletes don't echo back into the UI mid-way.
      unsubscribeMain?.();
      unsubscribeLists?.();
      unsubscribeMain = null;
      unsubscribeLists = null;

      const [lists, shares] = await Promise.all([
        getDocs(collection(db, 'visited', uid, 'lists')),
        getDocs(collection(db, 'shares', uid, 'lists')),
      ]);
      await Promise.all([
        ...lists.docs.map((d) => deleteDoc(d.ref)),
        ...shares.docs.map((d) => deleteDoc(d.ref)),
        deleteDoc(shareRef(uid, MAIN_LIST_ID)),
        deleteDoc(listRef(uid, MAIN_LIST_ID)),
      ]);

      // Clear the local copy too, or it would be merged back in at the next sign-in.
      saveMainToStorage([]);
      saveActiveListId(MAIN_LIST_ID);
      // syncedUid stays set until sign-out, so a retry can still reach the account.
      lastPushedJson.clear();
      this.sharedListIds = [];
      this.syncError = null;
      this.lists = { [MAIN_LIST_ID]: mainList([]) };
      this.activeListId = MAIN_LIST_ID;
    },

    async setSharing(enabled: boolean, displayName: string | null) {
      const uid = this.syncedUid;
      if (!uid) return;
      const list = this.activeList;
      const ref = shareRef(uid, list.id);
      try {
        if (enabled) {
          await setDoc(ref, { entries: list.entries, displayName, listName: list.name });
          if (!this.sharedListIds.includes(list.id)) this.sharedListIds.push(list.id);
        } else {
          await deleteDoc(ref);
          this.sharedListIds = this.sharedListIds.filter((s) => s !== list.id);
        }
      } catch (err) {
        console.error('Failed to update sharing in Firestore', err);
        this.reportSyncError(err);
      }
    },
  },
});
