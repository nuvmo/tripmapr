#!/usr/bin/env node
// Tripmapr admin report: every user's lists and public shares, read straight from Firestore.
//
// Local-only and read-only. It uses the Firebase Admin SDK, which bypasses the security
// rules, so it authenticates as *you* (a project owner) via Application Default
// Credentials. No key file needed. One-time setup:
//
//   gcloud auth application-default login
//   gcloud auth application-default set-quota-project tripmapr-98eb7
//
// Usage:
//   npm run admin                    # summary of every user and list
//   npm run admin -- --countries     # also list each list's countries
//   npm run admin -- --user <uid>    # just one user
//   npm run admin -- --json          # machine-readable output
//
// Against the local emulators instead of production, set FIRESTORE_EMULATOR_HOST and
// FIREBASE_AUTH_EMULATOR_HOST (e.g. 127.0.0.1:8080 / 127.0.0.1:9099).
//
// Never ship this or anything like it in the web app: see CLAUDE.md ("Admin report").

import { initializeApp, applicationDefault } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { getAuth } from 'firebase-admin/auth';
// Node 22.6+ runs .ts files with erasable types (interfaces only) directly.
import { countries } from '../src/data/countries.generated.ts';
import { CONTINENT_ORDER, continentName } from '../src/lib/continents.ts';

const PROJECT_ID = 'tripmapr-98eb7';
const SITE = 'https://nuvmo.github.io/tripmapr/';
const MAIN_LIST_ID = 'main';

// ---- Arguments ------------------------------------------------------------------

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
if (flag('--help') || flag('-h')) {
  console.log('Usage: npm run admin -- [--countries] [--user <uid>] [--json]');
  process.exit(0);
}
const showCountries = flag('--countries');
const asJson = flag('--json');
const onlyUid = option('--user');

// ---- Firebase -------------------------------------------------------------------

const usingEmulator = !!process.env.FIRESTORE_EMULATOR_HOST;
initializeApp(
  usingEmulator ? { projectId: PROJECT_ID } : { projectId: PROJECT_ID, credential: applicationDefault() },
);
const db = getFirestore();

const byCode = new Map(countries.map((c) => [c.code, c]));

function shareUrl(uid, listId) {
  const q = new URLSearchParams({ share: uid });
  if (listId !== MAIN_LIST_ID) q.set('list', listId);
  return `${SITE}?${q}`;
}

function summarise(entries) {
  const codes = (Array.isArray(entries) ? entries : []).map((e) => e?.code).filter(Boolean);
  const continents = new Set(codes.map((c) => byCode.get(c)?.continent).filter(Boolean));
  const lastAdded = (entries ?? [])
    .map((e) => e?.addedAt)
    .filter(Boolean)
    .sort()
    .at(-1);
  return { codes, continents: continents.size, lastAdded: lastAdded ?? null };
}

/** Everything in Firestore, grouped by user id. */
async function loadData() {
  const users = new Map();
  const user = (uid) => {
    if (!users.has(uid)) users.set(uid, { uid, lists: new Map(), shares: new Map() });
    return users.get(uid);
  };

  const [visitedTop, sharesTop, nested] = await Promise.all([
    db.collection('visited').get(),
    db.collection('shares').get(),
    // Both visited/{uid}/lists and shares/{uid}/lists; told apart by the path.
    db.collectionGroup('lists').get(),
  ]);

  for (const d of visitedTop.docs) user(d.id).lists.set(MAIN_LIST_ID, d.data());
  for (const d of sharesTop.docs) user(d.id).shares.set(MAIN_LIST_ID, d.data());
  for (const d of nested.docs) {
    const [root, uid, , listId] = d.ref.path.split('/');
    if (root === 'visited') user(uid).lists.set(listId, d.data());
    else if (root === 'shares') user(uid).shares.set(listId, d.data());
  }
  return users;
}

/** Name, email and sign-in dates for each uid (best effort: needs Auth access). */
async function loadAccounts(uids) {
  const accounts = new Map();
  if (!uids.length) return { accounts };
  try {
    const auth = getAuth();
    for (let i = 0; i < uids.length; i += 100) {
      const { users } = await auth.getUsers(uids.slice(i, i + 100).map((uid) => ({ uid })));
      for (const u of users) {
        accounts.set(u.uid, {
          name: u.displayName ?? null,
          email: u.email ?? null,
          created: u.metadata.creationTime ?? null,
          lastSignIn: u.metadata.lastSignInTime ?? null,
        });
      }
    }
    return { accounts };
  } catch (err) {
    return { accounts, error: err?.message ?? String(err) };
  }
}

// ---- Report ---------------------------------------------------------------------

function buildReport(users, accounts) {
  return [...users.values()]
    .map((u) => {
      const account = accounts.get(u.uid) ?? null;
      const listIds = new Set([...u.lists.keys(), ...u.shares.keys()]);
      const lists = [...listIds]
        .map((id) => {
          const list = u.lists.get(id);
          const share = u.shares.get(id);
          const s = summarise(list?.entries ?? share?.entries);
          return {
            id,
            name: list?.name || share?.listName || (id === MAIN_LIST_ID ? 'My countries' : 'Untitled list'),
            createdAt: list?.createdAt ?? null,
            countries: s.codes.length,
            continents: s.continents,
            lastAdded: s.lastAdded,
            codes: s.codes,
            shared: !!share,
            // A share whose private list no longer exists (shouldn't happen; worth knowing).
            orphanShare: !!share && !list,
            shareUrl: share ? shareUrl(u.uid, id) : null,
            shareDisplayName: share?.displayName ?? null,
          };
        })
        .sort((a, b) =>
          a.id === MAIN_LIST_ID ? -1 : b.id === MAIN_LIST_ID ? 1 : (a.createdAt ?? '').localeCompare(b.createdAt ?? ''),
        );
      const name = account?.name ?? lists.find((l) => l.shareDisplayName)?.shareDisplayName ?? null;
      return { uid: u.uid, name, email: account?.email ?? null, created: account?.created ?? null, lastSignIn: account?.lastSignIn ?? null, lists };
    })
    .sort((a, b) => (a.name ?? a.uid).localeCompare(b.name ?? b.uid));
}

const fmtDate = (s) => (s ? new Date(s).toISOString().slice(0, 10) : '—');

function printReport(report, accountsError) {
  const lists = report.flatMap((u) => u.lists);
  const nonEmpty = lists.filter((l) => l.countries > 0);
  console.log(`Tripmapr — ${usingEmulator ? 'EMULATOR' : PROJECT_ID}`);
  console.log(
    `${report.length} users · ${lists.length} lists (${nonEmpty.length} non-empty) · ` +
      `${lists.filter((l) => l.shared).length} shared`,
  );
  if (accountsError) {
    console.log(`\n(!) Couldn't read sign-in accounts, so names/emails may be missing: ${accountsError}`);
  }

  for (const u of report) {
    console.log(`\n${u.name ?? '(no name)'}${u.email ? ` <${u.email}>` : ''}`);
    console.log(`  uid ${u.uid} · joined ${fmtDate(u.created)} · last sign-in ${fmtDate(u.lastSignIn)}`);
    for (const l of u.lists) {
      const tags = [l.shared && 'SHARED', l.orphanShare && 'ORPHAN SHARE'].filter(Boolean).join(' ');
      console.log(
        `  • ${l.name} — ${l.countries} ${l.countries === 1 ? 'country' : 'countries'}, ` +
          `${l.continents}/7 continents` +
          ` · last added ${fmtDate(l.lastAdded)}${tags ? ` · ${tags}` : ''}`,
      );
      if (l.shareUrl) console.log(`      ${l.shareUrl}`);
      if (showCountries && l.codes.length) {
        const grouped = CONTINENT_ORDER.map((c) => {
          const names = l.codes.filter((code) => byCode.get(code)?.continent === c).map((code) => byCode.get(code).name);
          return names.length ? `${continentName(c)}: ${names.sort().join(', ')}` : null;
        }).filter(Boolean);
        for (const line of grouped) console.log(`      ${line}`);
      }
    }
  }

  // Which countries the most people have on any of their lists.
  const counts = new Map();
  for (const u of report) {
    for (const c of new Set(u.lists.flatMap((l) => l.codes))) counts.set(c, (counts.get(c) ?? 0) + 1);
  }
  const top = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 10);
  if (top.length) {
    console.log('\nMost-listed countries (number of people):');
    for (const [code, n] of top) console.log(`  ${String(n).padStart(3)}  ${byCode.get(code)?.name ?? code}`);
  }
}

// ---- Main -----------------------------------------------------------------------

try {
  const users = await loadData();
  if (onlyUid) for (const uid of [...users.keys()]) if (uid !== onlyUid) users.delete(uid);
  const { accounts, error } = await loadAccounts([...users.keys()]);
  const report = buildReport(users, accounts);
  if (asJson) {
    console.log(JSON.stringify({ project: PROJECT_ID, emulator: usingEmulator, accountsError: error ?? null, users: report }, null, 2));
  } else {
    printReport(report, error);
  }
  process.exit(0);
} catch (err) {
  console.error('Admin report failed:', err?.message ?? err);
  if (!usingEmulator && /credential|invalid_grant|reauth|quota project|PERMISSION_DENIED|metadata/i.test(String(err?.message))) {
    console.error(
      '\nSet up credentials once with:\n' +
        '  gcloud auth application-default login\n' +
        `  gcloud auth application-default set-quota-project ${PROJECT_ID}`,
    );
  }
  process.exit(1);
}
