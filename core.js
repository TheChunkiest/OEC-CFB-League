// Shared data layer + league math for the OEC CFB League Hub.
import { firebaseConfig } from './firebase-config.js';
import { lookupColor, lookupColor2 } from './programs.js?v=5';
import { lookupProgram, lookupAbbr, PROGRAMS } from './programs.js?v=5';

export const $ = s => document.querySelector(s);
export const $$ = s => [...document.querySelectorAll(s)];
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const START_CREDITS = 1000;
export const PHASES = { PRE: 'Offseason', REG: 'Regular Season', CCG: 'Conference Championship', POST: 'Postseason' };
// What each phase is called on the site. The stored values above stay as they are (the rules and notifications use them):
// after the regular season comes League Title, then Bowl Season, then Postseason (season finalized, offseason work) until
// the next season is published.
export const PHASE_NAME = { [PHASES.PRE]: 'Postseason', [PHASES.REG]: 'Regular Season', [PHASES.CCG]: 'League Title', [PHASES.POST]: 'Bowl Season' };
// Preseason is cosmetic: the same stored phase as Postseason, flagged by league.pre once the commissioner moves the league on.
// Tiered seasons: conference title games replace the League Title week, then the playoff and bowls.
export const PHASE_NAME_TIERED = { [PHASES.CCG]: 'Conference Titles', [PHASES.POST]: 'Playoff & Bowls' };
export const phaseName = (L = D.league) => L.phase === PHASES.PRE && L.pre ? 'Preseason' : (tiered(L.season) && PHASE_NAME_TIERED[L.phase]) || PHASE_NAME[L.phase] || L.phase;

export const DEMO = !firebaseConfig || !firebaseConfig.apiKey || /PASTE|YOUR/i.test(firebaseConfig.apiKey);
const FBV = '10.12.2';
let fb = null;

export const D = { league: {}, recruiting: { class: '', rows: [] }, teams: [], games: [], users: [], wagers: [], gotw: [], history: [], ballots: [], invites: [], picks: [], challenges: [], draft: [] };
const COLS = ['teams', 'games', 'users', 'wagers', 'gotw', 'history', 'invites'];

export function defaultLeague() {
  return {
    name: 'OEC CFB League Hub', conference: 'MAC', season: 2026, week: 0, phase: PHASES.PRE, finalWeek: 14,
    bettingOpen: false, desk: { show: false, text: '' }, awards: { open: false, season: 2026, categories: [] },
    rules: [], links: [], firstSeason: 2026
  };
}

/* ---------------- Store ---------------- */
async function fbInit() {
  if (fb) return fb;
  const base = `https://www.gstatic.com/firebasejs/${FBV}/`;
  DIAG.step = 'firebase';
  // After a load that stalled while fetching this code, the next try skips the phone's kept copy (?fresh).
  let fresh = ''; try { if (sessionStorage.getItem('oecFresh')) { fresh = '?fresh=' + Date.now(); sessionStorage.removeItem('oecFresh'); } } catch (e) { }
  const [app, au, fs] = await Promise.all([import(base + 'firebase-app.js' + fresh), import(base + 'firebase-auth.js' + fresh), import(base + 'firebase-firestore.js' + fresh)]);
  const a = app.initializeApp(firebaseConfig);
  // In-memory cache only. The on-device (IndexedDB) cache could get stuck missing a document (a new game never
  // showed up after a reload), and season.json already keeps page loads cheap: each visit reads only what
  // changed since that file was built. Old on-device caches are cleared once.
  // iPhone Home Screen apps can leave indexedDB.databases() hanging forever, so the cleanup gets half a second at most.
  try { if (indexedDB.databases) { const list = await Promise.race([indexedDB.databases(), new Promise(r => setTimeout(() => r([]), 500))]); list.forEach(d => { if (d.name && d.name.startsWith('firestore/')) indexedDB.deleteDatabase(d.name); }); } } catch (e) { }
  let db;
  // Some phones (mostly iPhone Home Screen apps coming back from the background) get a database connection that
  // never answers. When a load stalls waiting on the database, this device switches to the plain long-polling
  // connection, which doesn't have that problem, for the next two weeks.
  let lp = false; try { lp = Date.now() - (+localStorage.getItem('oecLP') || 0) < 14 * 864e5; } catch (e) { }
  try { db = fs.initializeFirestore(a, { localCache: fs.memoryLocalCache(), ...(lp ? { experimentalForceLongPolling: true } : { experimentalAutoDetectLongPolling: true }) }); DIAG.cache = 'memory' + (lp ? ' · long polling' : ''); }
  catch (e) { db = fs.getFirestore(a); DIAG.cache = 'default (' + (e.message || e) + ')'; }
  fb = { au, fs, auth: au.getAuth(a), db, app: a, base };
  return fb;
}

let demoLoaded = false;
export async function loadAll() {
  clearCache();
  if (DEMO) {
    if (!demoLoaded) {
      // Demo data sets: the default (demo.json) or another one picked with ?demo=<name> (demo-<name>.json).
      const want = new URLSearchParams(location.search).get('demo');
      if (want != null && want !== (sessionStorage.getItem('oecDemoSet') || '')) { sessionStorage.removeItem('oecDemo'); sessionStorage.setItem('oecDemoSet', want); }
      const set = sessionStorage.getItem('oecDemoSet') || '', saved = sessionStorage.getItem('oecDemo');
      Object.assign(D, saved ? JSON.parse(saved) : await (await fetch((set ? 'demo-' + set.replace(/[^a-z0-9-]/gi, '') : 'demo') + '.json?v=' + Date.now())).json());
      if (!D.draft) D.draft = [];
      // Demo data can give draft times relative to now (minutes), so a preview always shows a live clock.
      const now = Date.now();
      if (D.league && D.league.draft && D.league.draft.startRel != null) { D.league.draft.start = now + D.league.draft.startRel * 60e3; delete D.league.draft.startRel; }
      D.draft.forEach(p => { if (p.atRel != null) { p.at = now + p.atRel * 60e3; delete p.atRel; } });
      if (!D.invites) D.invites = [];
      demoLoaded = true;
    }
    return D;
  }
  if (live) { await live; return D; }   // listeners keep D current; nothing to re-download
  live = startListeners().catch(e => { live = null; throw e; });
  await live; return D;
}
// Live listeners: each visit reads every document once, then Firebase only sends documents that change.
// (The old approach re-downloaded whole collections on every refresh and on timers, which burned through
// the free daily read allowance.) onLiveChange(fn) lets the page react to changes, e.g. new bets.
let live = null;
const liveSubs = new Set();
export const onLiveChange = fn => liveSubs.add(fn);
// Current season comes from live listeners; past seasons (which don't change) come from archive.json,
// a file the GitHub workflow writes once a day, so they cost no database reads. Any past season missing
// from the archive (e.g. the day a new season starts) is read once from the database instead.
const SEASONAL = ['games', 'wagers', 'gotw', 'invites', 'challenges'], PAST = ['games', 'wagers', 'challenges'];
// Collections in season.json: a copy of the current season (plus teams, users, history) that the GitHub workflow
// refreshes whenever enough has changed. Visitors load that file for free and only read documents changed since.
const SNAP = ['games', 'wagers', 'gotw', 'invites', 'teams', 'users', 'history', 'challenges'];
const live1 = d => !d.deleted;
// This visitor's own recent saves, laid over whatever the live listeners report until the server catches up
// (a just-saved doc briefly drops out of "changed since" listeners while its server timestamp is pending).
const mine = {};   // col -> Map(id -> { doc, exp })
const withMine = (c, list) => {
  const m = mine[c]; if (!m || !m.size) return list;
  const now = Date.now(), byId = new Map(list.map(d => [d.id, d]));
  m.forEach((v, id) => { if (v.exp < now) m.delete(id); else byId.set(id, v.doc); });
  return [...byId.values()].filter(live1);
};
let unsubs = [], liveSeason = null, liveDraft = null;
// Load diagnostics, shown on the hidden #debug page.
export const DIAG = { step: 'start', cache: '', snapT: 0, snapSeason: 0, snapCounts: {}, live: {}, errors: [] };
async function startListeners() {
  const { fs, db } = await fbInit();
  unsubs.forEach(u => u()); unsubs = [];
  const past = { games: [], wagers: [], challenges: [] }, cur = {}, pastLive = { games: new Map(), wagers: new Map(), challenges: new Map() };
  // Past seasons come from archive.json (rebuilt weekly); edits to them made since arrive through the
  // "changed since" listeners and are laid on top, so a fix to an old game doesn't snap back.
  const merge = c => {
    if (!PAST.includes(c)) { D[c] = withMine(c, cur[c] || []); return; }
    const pl = pastLive[c], old = pl.size ? past[c].filter(d => !pl.has(d.id)).concat([...pl.values()].filter(live1)) : past[c];
    const now = cur[c] || [], ids = new Set(now.map(d => d.id)), next = c === 'games' && cur.next ? cur.next.filter(d => !ids.has(d.id)) : [];
    D[c] = withMine(c, [...old, ...now, ...next]);
  };
  const first = [];
  const watch = (ref, apply, name) => first.push(new Promise((res, rej) => {
    let initial = true;
    unsubs.push(fs.onSnapshot(ref, snap => {
      if (snap.docs) DIAG.live[name] = { n: snap.docs.length, ids: snap.docs.map(d => d.id).slice(-12), cache: snap.metadata.fromCache, at: Date.now() };
      apply(snap); clearCache();
      if (initial) { initial = false; res(); } else liveSubs.forEach(f => { try { f(name); } catch (e) { console.error(e); } });
    }, err => { DIAG.errors.push(name + ': ' + (err.message || err)); if (initial) rej(err); else console.error(err); }));
  }));
  // League doc first: it says which season is current.
  DIAG.step = 'league';
  watch(fs.doc(db, 'meta', 'league'), s => {
    D.league = Object.assign(defaultLeague(), s.exists() ? s.data() : {});
    if (liveSeason != null && D.league.season !== liveSeason) { live = startListeners(); }   // new season published: re-subscribe
    else if (liveSeason != null && (D.league.draft?.season ?? null) !== liveDraft) { live = startListeners(); }   // team draft set up
  }, 'league');
  await first[0];
  const season = liveSeason = D.league.season;
  liveDraft = D.league.draft?.season ?? null;
  // Team draft picks (restart only): read only while a draft is running or its season isn't published yet. A finished
  // draft's board is read once, on demand, when someone opens it (loadDraftOnce).
  const draftLive = liveDraft != null && (D.league.draft.status !== 'done' || season < liveDraft);
  if (draftLive) watch(fs.query(fs.collection(db, 'draft'), fs.where('season', '==', liveDraft)), s => { D.draft = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(live1); }, 'draft');
  else D.draft = [];
  D.draftLoaded = draftLive;
  watch(fs.doc(db, 'meta', 'recruiting'), s => { D.recruiting = s.exists() ? s.data() : { class: '', rows: [] }; }, 'recruiting');
  let snap = null;
  DIAG.step = 'season.json';
  try {   // gives up after 8 seconds (then the database fills in everything instead)
    const ac = new AbortController(), tm = setTimeout(() => ac.abort(), 8000);
    const r = await fetch('season.json?t=' + Math.floor(Date.now() / 60000), { cache: 'no-cache', signal: ac.signal }); if (r.ok) snap = await r.json(); clearTimeout(tm);
  } catch (e) { /* not built yet, or too slow */ }
  DIAG.snapT = snap ? snap.T : 0; DIAG.snapSeason = snap ? snap.season : 0; DIAG.snapCounts = snap ? Object.fromEntries(SNAP.map(c => [c, (snap[c] || []).length])) : {};
  if (snap && snap.season === season && snap.T) {
    const since = fs.Timestamp.fromMillis(snap.T);
    SNAP.forEach(c => {
      // Every version we've been sent is kept: a doc can drop out of a "changed since" result for a moment (our
      // own save with its server time still pending), and that must not make it vanish. Deletes arrive as a
      // `deleted` flag, so removing something still works.
      const m = new Map((snap[c] || []).map(d => [d.id, d]));
      watch(fs.query(fs.collection(db, c), fs.where('upd', '>', since)), s => {
        s.docs.forEach(d => m.set(d.id, { ...d.data(), id: d.id }));
        const all = [...m.values()].filter(live1);
        if (PAST.includes(c)) s.docs.forEach(d => { const x = { ...d.data(), id: d.id }; if (x.season < season) pastLive[c].set(d.id, x); });
        // Next season's schedule (entered before it's published) rides along with this one, so it doesn't vanish.
        if (SEASONAL.includes(c)) { cur[c] = all.filter(d => c === 'games' ? d.season >= season : d.season === season); merge(c); } else D[c] = withMine(c, all);
      }, c);
    });
  } else {   // no usable snapshot yet: read the current season directly
    ['teams', 'users', 'history'].forEach(c => watch(fs.collection(db, c), s => { D[c] = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(live1); }, c));
    SEASONAL.forEach(c => watch(fs.query(fs.collection(db, c), fs.where('season', '==', season)), s => { cur[c] = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(live1); merge(c); }, c));
    watch(fs.query(fs.collection(db, 'games'), fs.where('season', '>', season)), s => { cur.next = s.docs.map(d => ({ ...d.data(), id: d.id })).filter(live1); merge('games'); }, 'nextGames');
  }
  // Past seasons: archive file first, then the database for anything it doesn't cover.
  first.push((async () => {
    let arch = null;
    try { const r = await fetch('archive.json?t=' + Math.floor(Date.now() / 600000), { cache: 'no-cache' }); if (r.ok) arch = await r.json(); } catch (e) { /* no archive yet */ }
    const have = new Set((arch && arch.seasons) || []);
    PAST.forEach(c => { past[c] = ((arch && arch[c]) || []).filter(x => x.season < season && live1(x)); });
    const firstS = D.league.firstSeason || 2026, missing = [];
    for (let y = firstS; y < season; y++) if (!have.has(y)) missing.push(y);
    if (missing.length) await Promise.all(PAST.map(async c => {
      const s = await fs.getDocs(fs.query(fs.collection(db, c), fs.where('season', 'in', missing.slice(-10))));
      past[c] = past[c].concat(s.docs.map(d => ({ ...d.data(), id: d.id })).filter(live1));
    }));
    PAST.forEach(merge);
  })());
  DIAG.step = 'listeners';
  await Promise.all(first);
  DIAG.step = 'done';
  PAST.forEach(merge); clearCache();
}

function demoSave() { try { sessionStorage.setItem('oecDemo', JSON.stringify(D)); } catch (e) { /* ignore */ } }
function demoApply(op) {
  if (op.col === 'meta') {
    if (op.op === 'del') { D[op.id] = {}; return; }
    if (op.merge === false) { D[op.id] = op.data; return; }
    // Mirror Firestore's merge: nested maps (e.g. polls) are merged, not replaced.
    const cur = { ...(D[op.id] || {}) };
    for (const [k, v] of Object.entries(op.data)) {
      const isMap = x => x && typeof x === 'object' && !Array.isArray(x);
      cur[k] = isMap(v) && isMap(cur[k]) ? { ...cur[k], ...v } : v;
    }
    D[op.id] = cur; return;
  }
  const arr = D[op.col] || (D[op.col] = []);
  const i = arr.findIndex(x => x.id === op.id);
  if (op.op === 'del') { if (i >= 0) arr.splice(i, 1); return; }
  if (op.op === 'update') { if (i >= 0) arr[i] = { ...arr[i], ...op.data, id: op.id }; return; }
  const v = op.merge === false || i < 0 ? { ...op.data, id: op.id } : { ...arr[i], ...op.data, id: op.id };
  if (i >= 0) arr[i] = v; else arr.push(v);
}
const strip = o => { const c = { ...o }; delete c.id; return c; };

export async function put(col, id, data, merge = true) { return batch([{ op: 'set', col, id, data, merge }]); }
export async function del(col, id) { return batch([{ op: 'del', col, id }]); }
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

export async function batch(ops) {
  if (!ops.length) return;
  // The season's first score closes preseason picks.
  const pp = D.league.prePicks;
  if (pp && pp.open && ops.some(o => o.col === 'games' && o.op !== 'del' && o.data && o.data.homeScore != null) && !ops.some(o => o.col === 'meta' && o.data && o.data.prePicks))
    ops = [...ops, { op: 'set', col: 'meta', id: 'league', data: { prePicks: await closedPicks() } }];
  if (DEMO) { ops.forEach(demoApply); demoSave(); clearCache(); return; }
  const { fs, db } = await fbInit();
  for (let i = 0; i < ops.length; i += 400) {
    const b = fs.writeBatch(db);
    ops.slice(i, i + 400).forEach(o => {
      const ref = fs.doc(db, o.col, o.id), snap = SNAP.includes(o.col);
      // Snapshot collections get a server "last changed" stamp, and deletes become a `deleted` flag, so
      // visitors only have to read what changed since the last season.json snapshot.
      if (o.op === 'del') { if (snap) b.set(ref, { deleted: true, upd: fs.serverTimestamp() }, { merge: true }); else b.delete(ref); }
      // update: each field given replaces its whole value (a map isn't merged into the old one), on an existing doc
      else if (o.op === 'update') b.update(ref, snap ? { ...strip(o.data), upd: fs.serverTimestamp() } : strip(o.data));
      else {
        const merge = o.merge !== false, data = strip(o.data);
        // Saving a doc again clears any old `deleted` flag (merge saves only; a full overwrite replaces it anyway).
        b.set(ref, snap ? { ...data, upd: fs.serverTimestamp(), ...(merge && !data.deleted ? { deleted: fs.deleteField() } : {}) } : data, { merge });
      }
    });
    await b.commit();
  }
  ops.forEach(demoApply); clearCache();
  ops.forEach(o => {   // remember our own saves for a couple of minutes (see withMine)
    if (!SNAP.includes(o.col)) return;
    const doc = o.op === 'del' ? { id: o.id, deleted: true } : (D[o.col] || []).find(d => d.id === o.id);
    if (doc) (mine[o.col] = mine[o.col] || new Map()).set(o.id, { doc: { ...doc }, exp: Date.now() + 120000 });
  });
}

export async function refreshLive() {
  if (DEMO) return D.league.live;
  return D.league.live;   // kept current by the live listener
}
export async function refreshWagers() {
  if (DEMO) return D.wagers;
  return D.wagers;   // kept current by the live listener
}
// Identity of a selection, ignoring line movement (same side of the same market).
// Everyone with an account bets: coaches (linked to a team) and spectators (no team). The betting boards list
// coaches plus any spectator who has bet this season.
export const isSpectator = u => !!u && !u.teamId;
export const bettors = (season = D.league.season) => D.users.filter(u => u.teamId || D.wagers.some(w => w.uid === u.id && w.season === season && !w.deleted));
export const selKey = l => l.market === 'future' ? 'future|' + l.pick : l.market === 'wins' ? `wins|${l.team}|${l.pick}` : `${l.market}|${l.gameId}|${l.pick}${isAlt(l) ? '|' + l.line : ''}`;
// Preseason picks (doc id season_uid). While they're open each coach only sees their own; once the season's first
// game is in they're public, so everyone can see who picked what.
export async function loadPicks() {
  if (DEMO) { D.picksLoaded = true; return D.picks; }
  const { fs, db } = await fbInit();
  try {
    if (picksOpen()) {
      if (!auth.user) return D.picks;
      // One quick retry: right after the app wakes up, the first read can fail before the connection is back.
      let s; try { s = await fs.getDoc(fs.doc(db, 'picks', D.league.season + '_' + auth.user.uid)); } catch (e) { await new Promise(r => setTimeout(r, 1500)); s = await fs.getDoc(fs.doc(db, 'picks', D.league.season + '_' + auth.user.uid)); }
      D.picks = s.exists() ? [{ ...s.data(), id: s.id }] : [];
      D.picksFor = auth.user.uid + '|' + D.league.season;   // this coach's picks are known (made or not) for this season
    } else { D.picksLoaded = true; const s = await fs.getDocs(fs.collection(db, 'picks')); D.picks = s.docs.map(d => ({ ...d.data(), id: d.id })); }
  } catch (e) { console.warn('picks', e); }
  return D.picks;
}
// Everyone's picks for the season, counted: { n, champ: { teamId: [coach, ...] }, offense: {...}, ..., coty: { coach: [...] } }.
export async function pickTally(season = D.league.season) {
  let all = D.picks.filter(p => p.season === season);
  if (!DEMO) { const { fs, db } = await fbInit(); const q = await fs.getDocs(fs.query(fs.collection(db, 'picks'), fs.where('season', '==', season))); all = q.docs.map(d => d.data()); }
  const t = { n: all.length };
  PICK_DEFS.forEach(d => { t[d.key] = {}; all.forEach(p => { const v = p.picks && p.picks[d.key]; if (v) (t[d.key][v] = t[d.key][v] || []).push(p.coach || ''); }); });
  return t;
}
export async function closedPicks() {
  const pp = D.league.prePicks || { season: D.league.season };
  let tally = pp.tally || null; try { tally = await pickTally(pp.season); } catch (e) { console.warn('pick tally', e); }
  return { ...pp, open: false, closedAt: pp.closedAt || Date.now(), ...(tally ? { tally } : {}) };
}
// Little preseason-pick facts about a team (and its coach) for storylines and game pages, once picks are closed.
export function pickFacts(id, season = D.league.season) {
  const pp = D.league.prePicks, T = pp && pp.season === season && !pp.open && pp.tally; if (!T || !T.n) return [];
  const t = team(id), N = T.n, out = [], cnt = (k, v) => ((T[k] || {})[v] || []).length;
  const share = k => { const c = cnt(k, id); return c === N ? `all ${N} coaches` : c * 2 > N ? `${Math.round(100 * c / N)}% of coaches` : `${c} of ${N} coaches`; };
  const R = records(season), gp = Object.values(R).filter(r => r.w + r.l), me = R[id], g = me ? me.w + me.l : 0;
  const rankBy = f => g ? 1 + gp.filter(r => f(r) > f(me)).length : 0;
  if (cnt('champ', id)) out.push(`In the preseason, ${share('champ')} picked ${t.name} to win the league${g ? `. They're ${me.w}-${me.l} so far` : ''}.`);
  else if (g >= 3 && me.l === 0) out.push(`Nobody picked ${t.name} to win the league in the preseason, and they're still unbeaten at ${me.w}-0.`);
  if (cnt('offense', id)) out.push(`${share('offense')[0].toUpperCase() + share('offense').slice(1)} picked ${t.name} for Best Offense before the season${g ? `. They're ${ordinal(rankBy(r => r.pf / (r.w + r.l)))} in scoring at ${(me.pf / g).toFixed(1)} a game` : ''}.`);
  if (cnt('defense', id)) out.push(`${share('defense')[0].toUpperCase() + share('defense').slice(1)} picked ${t.name} for Best Defense before the season${g ? `. They're ${ordinal(rankBy(r => -r.pa / (r.w + r.l)))} in points allowed (${(me.pa / g).toFixed(1)} a game)` : ''}.`);
  if (cnt('special', id) * 2 > N) out.push(`${share('special')[0].toUpperCase() + share('special').slice(1)} picked ${t.name} for Best Special Teams in the preseason.`);
  const c = (t.coach || '').trim();
  if (c && isUserTeam(t)) {
    const k = Object.keys(T.coty || {}).find(x => x.toLowerCase() === c.toLowerCase()), n = k ? T.coty[k].length : 0;
    if (n) out.push(`${n === 1 ? 'One coach' : `${n} coaches`} picked ${c} for Coach of the Year in the preseason${g ? ` (${me.w}-${me.l} so far)` : ''}.`);
    if (Object.entries(T.champ || {}).some(([tid, cs]) => tid === id && cs.some(x => x.toLowerCase() === c.toLowerCase()))) out.push(`${c} picked ${t.name} to win the league. Confidence, at least.`);
  }
  return out;
}
// Screenshot imports (Commissioner Tools): the commissioner's uploaded pictures and what the bot read from them.
// Only he can read them (firestore.rules); they never go into season.json. Calls back with the list on every change.
let _impUnsub = null;
export async function loadDraftOnce() {
  if (DEMO || D.draftLoaded || !D.league.draft) { D.draftLoaded = true; return D.draft || []; }
  D.draftLoaded = true; const { fs, db } = await fbInit();
  const q = await fs.getDocs(fs.query(fs.collection(db, 'draft'), fs.where('season', '==', D.league.draft.season)));
  D.draft = q.docs.map(d => ({ ...d.data(), id: d.id })).filter(live1); clearCache(); return D.draft;
}
export async function watchImports(cb) {
  if (DEMO) { D.imports = D.imports || []; cb(D.imports); return () => {}; }
  const { fs, db } = await fbInit();
  if (_impUnsub) _impUnsub();
  _impUnsub = fs.onSnapshot(fs.query(fs.collection(db, 'imports'), fs.where('season', '==', D.league.season)), snap => { D.imports = snap.docs.map(d => ({ ...d.data(), id: d.id })); cb(D.imports); }, err => console.error('imports', err));
  return _impUnsub;
}
export async function loadBallots(all) {
  if (DEMO) return D.ballots;
  const { fs, db } = await fbInit();
  if (all) { const s = await fs.getDocs(fs.collection(db, 'ballots')); D.ballots = s.docs.map(d => ({ ...d.data(), id: d.id })); return D.ballots; }
  if (!auth.user) return [];
  try {
    const s = await fs.getDoc(fs.doc(db, 'ballots', D.league.season + '_' + auth.user.uid));
    D.ballots = s.exists() ? [{ ...s.data(), id: s.id }] : [];
  } catch (e) { D.ballots = []; }
  return D.ballots;
}

/* ---------------- Auth ---------------- */
export const auth = { user: null, profile: null, ready: false };
export const isCommish = () => auth.profile?.role === 'commish';
export const myTeam = () => auth.profile?.teamId ? team(auth.profile.teamId) : null;
// League rule (Season 3 vote): coaches can't bet on their own games or on lines tied to their own team
// (their win total or their title odds). Bets placed before the rule stay. The Firestore rules enforce it too.
export const ownGame = g => { const t = auth.profile?.teamId; return !!t && !!g && (g.home === t || g.away === t); };
export const ownLeg = l => {
  const t = auth.profile?.teamId; if (!t || !l) return false;
  if (l.market === 'future') return l.pick === t;
  if (l.market === 'wins') return l.team === t;
  return ownGame(D.games.find(x => x.id === l.gameId));
};
export const OWN_BET_MSG = "League rule: you can't bet on your own games, your team's win total or your team's title odds.";

function setProfile() { auth.profile = auth.user ? (D.users.find(u => u.id === auth.user.uid) || null) : null; }
export async function watchAuth(cb) {
  if (DEMO) {
    const uid = localStorage.getItem('oecDemoUid');
    auth.user = uid ? { uid, email: 'demo@example.com' } : null; setProfile(); auth.ready = true; cb(auth); return;
  }
  const { au, auth: A } = await fbInit();
  au.onAuthStateChanged(A, async u => { auth.user = u; if (u && !D.users.find(x => x.id === u.uid)) await loadAll(); setProfile(); auth.ready = true; cb(auth); });
}
export async function login(email, pw) {
  if (DEMO) { localStorage.setItem('oecDemoUid', pw === 'coach' ? 'u_coach2' : 'u_commish'); location.reload(); return; }
  const { au, auth: A } = await fbInit(); await au.signInWithEmailAndPassword(A, email, pw);
}
export async function signup(name, email, pw) {
  if (DEMO) return login(email, pw);
  const { au, auth: A } = await fbInit();
  const cred = await au.createUserWithEmailAndPassword(A, email, pw);
  await put('users', cred.user.uid, { name: name.trim(), teamId: '', role: 'coach' }, false);
  await loadAll(); auth.user = cred.user; setProfile();
}
export async function logout() {
  if (DEMO) { localStorage.removeItem('oecDemoUid'); location.reload(); return; }
  const { au, auth: A } = await fbInit(); await au.signOut(A);
}
export async function resetPassword(email) {
  if (DEMO) return;
  const { au, auth: A } = await fbInit(); await au.sendPasswordResetEmail(A, email);
}
export function refreshProfile() { setProfile(); }

/* ---------------- Helpers ---------------- */
// FCS opponents: the game's non-FBS teams (league.fcs, names; league.fcsOvr their overall). Always the road team,
// never in a conference, low ratings. Ids are "fcs-" + the slug of the name.
// CFB 27's five FCS teams (from the game, Dec 15, 2026): name, nickname, home, colors, OVR/OFF/DEF.
export const FCS_TEAMS = [
  { name: 'FCS East', mascot: 'Sentinels', city: 'Orangeburg, South Carolina', abbr: 'FCSE', color: '#B8963E', ovr: 66, off: 66, def: 65 },
  { name: 'FCS Midwest', mascot: 'Thunderbirds', city: 'Springfield, Missouri', abbr: 'FMW', color: '#7A2433', ovr: 66, off: 68, def: 65 },
  { name: 'FCS Northwest', mascot: 'Kodiaks', city: 'Portland, Oregon', abbr: 'FNW', color: '#1E2B3A', ovr: 66, off: 66, def: 65 },
  { name: 'FCS Southeast', mascot: 'Condors', city: 'Statesboro, Georgia', abbr: 'FSE', color: '#D2642B', ovr: 66, off: 67, def: 65 },
  { name: 'FCS West', mascot: 'Rivertoads', city: 'Carson, California', abbr: 'FCSW', color: '#C8489A', ovr: 66, off: 68, def: 63 }];
export const FCS_DEFAULT = FCS_TEAMS.map(t => t.name);
export const fcsList = () => (D.league && Array.isArray(D.league.fcs) && D.league.fcs.length ? D.league.fcs : FCS_DEFAULT);
export const fcsId = name => 'fcs-' + String(name || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const isFcs = id => String(id || '').startsWith('fcs-');
export const team = id => {
  if (isFcs(id)) { const n = fcsList().find(x => fcsId(x) === id) || String(id).slice(4).replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()), b = FCS_TEAMS.find(x => fcsId(x.name) === id) || {}, o = +(D.league && D.league.fcsOvr) || 0;
    return { id, name: n, mascot: b.mascot || '', city: b.city || '', abbr: b.abbr || n.replace(/^FCS\s+/i, '').slice(0, 4).toUpperCase() || 'FCS', conf: 'FCS', div: '', coach: '', color: b.color || '#6b6f78', cpu: true, fcs: true, ovr: o || b.ovr || 66, off: o || b.off || 66, def: o || b.def || 65 }; }
  const t = D.teams.find(x => x.id === id);
  if (t) { if (!t.abbr) t.abbr = lookupAbbr(t.name) || t.name; return t; }   // missing abbreviation: use the common one
  const p = progById(id);
  if (p) return { id, name: p.name, abbr: p.abbr || p.name, conf: fbsConf(id), div: '', coach: '', color: p.color || '', cpu: true };
  return { id, name: id || '?', abbr: id, conf: '', div: '', coach: '', color: '' };
};
// CPU opponents don't need a team doc: a game can name any FBS program by its id (the slug of its name).
let _progIds = null;
export const progById = id => { if (!id) return null; if (!_progIds) { _progIds = {}; Object.values(PROGRAMS).forEach(p => { if (!p.alias) _progIds[String(p.name).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')] = p; }); } return _progIds[id] || null; };
// Broadcast crew (the Booth): game.crew = { pbp, color, side } names, set by a commissioner on the site or from the
// Discord Booth thread. crewText → "Chunky (PBP) · Kahuna (color) · Clay (sideline)".
export const CREW_ROLES = [['pbp', 'PBP'], ['color', 'color'], ['side', 'sideline']];
export const crewOf = g => { const c = g && g.crew; return c && typeof c === 'object' && CREW_ROLES.some(([k]) => String(c[k] || '').trim()) ? c : null; };
export const crewText = g => { const c = crewOf(g); return c ? CREW_ROLES.filter(([k]) => String(c[k] || '').trim()).map(([k, l]) => `${String(c[k]).trim()} (${l})`).join(' · ') : ''; };
export const mascotOf = t => (t && (t.mascot || lookupProgram(t.name)?.mascot)) || '';
// Variety for generated text: after a team's first mention, some later mentions become its mascot
// ("beat Purdue" → "beat the Boilermakers", "Purdue's defense" → "the Boilermakers' defense").
// Only object/possessive spots are swapped, so sentences stay grammatical with plural mascots.
export function vary(text, state) {
  if (!text) return text;
  if (!state || typeof state !== 'object') state = {};
  const keep = [], prot = s => { keep.push(s); return '\u0001' + (keep.length - 1) + '\u0002'; };
  const ts = D.teams.filter(t => t.name && mascotOf(t)).sort((a, b) => b.name.length - a.name.length);
  ts.forEach(t => {
    const m = mascotOf(t), nm = t.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    if (!new RegExp('\\b' + nm + '\\b').test(text)) return;
    const S0 = state[t.id] || (state[t.id] = { seen: 0, n: 0 });
    text = text.replace(new RegExp('(\\b(?:to|against|over|beat|beats|beating|beaten|with|at|by|from|of|vs\\.?|past|into|on|visits|hosts)\\s+)?([A-Z][A-Za-z0-9]*\'s?\\s+)?\\b' + nm + "\\b(?!\\s+(?:Stadium|Field|Memorial|Coliseum|Bowl|Dome|Arena|State))('s)?", 'g'), (all, prep, coach, poss, off, str) => {
      S0.seen++;
      // Swap only after a preposition/object verb, or for a possessive; a coach's name ("Boss' ") may sit in between.
      if (S0.seen === 1 || (!prep && !poss) || (coach && !prep) || (S0.n++ % 2 === 1)) return prot(all);
      const before = str.slice(0, off), start = !prep && !coach && /(^|[.!?:]\s+)$/.test(before);
      return prot((prep || '') + (coach || '') + (coach ? '' : start ? 'The ' : 'the ') + m + (poss ? (/s$/.test(m) ? "'" : "'s") : ''));
    });
  });
  return text.replace(/\u0001(\d+)\u0002/g, (_, i) => keep[+i]);
}
// Black or white lettering, whichever reads better on a team color.
export function plateInk(hex) { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '')); if (!m) return '#fff'; const n = parseInt(m[1], 16), r = n >> 16 & 255, g = n >> 8 & 255, b = n & 255; return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '#000' : '#fff'; }
export const teamColor = t => (t && (t.color || lookupColor(t.name))) || '#6b6b6b';
// Two-tone plates: the second school color letters the plate and runs a stripe along its bottom. The lettering falls
// back to plain black or white when the two colors are too close to read (e.g. two dark blues).
export const teamColor2 = t => (t && (t.color2 || lookupColor2(t.name))) || plateInk(teamColor(t));
const lum = hex => { const m = /^#?([0-9a-f]{6})$/i.exec(String(hex || '').replace(/^#?([0-9a-f])([0-9a-f])([0-9a-f])$/i, '#$1$1$2$2$3$3')); if (!m) return 0; const n = parseInt(m[1], 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); };
export const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
// Lettering is the second color when it reads clearly (4:1), else white, else whichever of black or white reads better.
export function plateColors(t) { const c = teamColor(t), c2 = teamColor2(t); return { bg: c, ink: contrast(c, c2) >= 4 ? c2 : contrast(c, '#ffffff') >= 4 || contrast(c, '#ffffff') > contrast(c, '#000000') ? '#ffffff' : '#000000', stripe: c2 }; }
export function plateCss(t) { const p = plateColors(t); return `background-color:${esc(p.bg)};color:${esc(p.ink)};--p2:${esc(p.stripe)}`; }
export const isUserTeam = t => !!(t && t.coach && t.coach.trim() && t.coach.trim().toUpperCase() !== 'CPU');
/* ---------- Tiered conferences (Season 5 restart) ----------
   league.tiers = { from: <season key>, list: [{ t: 1, conf: 'ACC' }, …] } in tier order. From that season on the league is
   four conferences of four coaches, one per tier (promotion and relegation between them each season). Earlier seasons
   stay one conference (league.conference). Only coaches' teams are listed in standings; their CPU games still count
   toward records. */
export const TIER_DEFAULT = [{ t: 1, conf: 'ACC' }, { t: 2, conf: 'Big 12' }, { t: 3, conf: 'SEC' }, { t: 4, conf: 'Big Ten' }];
export const tiered = (s = D.league.season) => !!(D.league.tiers && D.league.tiers.from != null && +s >= +D.league.tiers.from);
export const tierList = () => (D.league.tiers && Array.isArray(D.league.tiers.list) && D.league.tiers.list.length ? D.league.tiers.list : TIER_DEFAULT);
export const tierOfConf = c => tierList().find(x => x.conf === c) || null;
// team.outside: a coach playing this season outside the tiers (a mid-season joiner); he joins the bottom tier next season.
export const tierOfTeam = t => (t && isUserTeam(t) && !t.outside ? tierOfConf(t.conf) : null);
// A finalized tiered season keeps its own lineup (History confs: team id → tier conference), because promotion,
// relegation and job changes move teams between conferences afterwards.
export const pastConfs = s => s !== D.league.season ? (D.history.find(h => h.season === s)?.confs || null) : null;
// Who coached each team in a season, from the coach saved on that season's played games (team id → coach).
let _scKey = null, _scGames = null; const _sc = new Map();
export const seasonCoaches = s => {
  const k = D.games.length; if (_scGames !== D.games || _scKey !== k) { _sc.clear(); _scGames = D.games; _scKey = k; }
  if (!_sc.has(s)) { const m = {}; D.games.forEach(g => { if (g.season !== s || !played(g)) return; ['home', 'away'].forEach(sd => { const c = g[sd + 'Coach']; if (c && String(c).toUpperCase() !== 'CPU') m[g[sd]] = canonCoach(c); }); }); _sc.set(s, m); }
  return _sc.get(s);
};
// A season before the Season 5 restart (or any finished season): coaches and conferences come from that season, not
// from today's teams, because the draft moved coaches to new schools (Clay's Michigan is Chunky's Michigan now).
export const pastSeason = s => s != null && (s < D.league.season || (D.league.tiers && D.league.tiers.from != null && s < +D.league.tiers.from));
// A team as it was in season s: its coach that season (from the games) and its conference then.
export const teamIn = (id, s) => {
  const t = team(id); if (!pastSeason(s)) return t;
  const sc = seasonCoaches(s), pc = tiered(s) ? pastConfs(s) : null;
  return { ...t, id, coach: sc[id] || (pc && pc[id] && t.coach) || '', conf: pc ? (pc[id] || t.conf) : sc[id] || t.conf === D.league.conference ? D.league.conference : t.conf };
};
// leagueTeams(): today's lineup. leagueTeams(season): that season's lineup, so a finished season's standings stay put in
// the offseason while promotion and job changes already set up the next one.
export const leagueTeams = s0 => {
  const s = s0 ?? D.league.season;
  if (s0 != null && +s === +D.league.season && tiered(s) && D.league.phase === PHASES.PRE) {
    const pc = D.history.find(h => h.season === s)?.confs;
    if (pc && Object.keys(pc).length) { const sc = seasonCoaches(s); return Object.entries(pc).map(([id, conf]) => ({ ...team(id), id, conf, outside: false, coach: sc[id] || team(id).coach || '' })); }
  }
  if (!tiered(s)) {
    const cur = D.teams.filter(t => t.conf === D.league.conference);
    if (!(D.league.tiers && D.league.tiers.from != null && s < +D.league.tiers.from)) return cur;
    // Before the restart: that season's lineup (today's league-conference teams plus every team a coach had that
    // season), each with the coach who had it then.
    const ids = new Set([...cur.map(t => t.id), ...Object.keys(seasonCoaches(s))]);
    return [...ids].map(id => teamIn(id, s)).map(t => ({ ...t, conf: D.league.conference }));
  }
  const pc = pastConfs(s); if (pc) return Object.entries(pc).map(([id, conf]) => ({ ...teamIn(id, s), id, conf }));
  return D.teams.filter(t => isUserTeam(t) && !t.outside && tierOfConf(t.conf));
};
export const userTeams = () => leagueTeams().filter(isUserTeam);
export const played = g => g.homeScore != null && g.awayScore != null && g.homeScore !== '' && g.awayScore !== '';
export const seasonGames = (s = D.league.season) => D.games.filter(g => g.season === s);
// Every FBS team's conference from the in-game realignment: league.fbs = { season, confs: { ACC: [ids], ... } }.
// It holds from that season on, until the next one is saved. s = null: the latest lineup.
export const fbsConf = (id, s = null) => {
  const F = D.league && D.league.fbs; if (!F || !F.confs || !id || (s != null && F.season != null && s < F.season)) return '';
  for (const c in F.confs) if ((F.confs[c] || []).includes(id)) return c; return '';
};
export const isConfGame = g => {
  if (tiered(g.season)) { if (g.cg != null) return !!g.cg; const h = team(g.home).conf; if (h && tierOfConf(h) && h === team(g.away).conf) return true; const f = fbsConf(g.home, g.season); return !!f && f === fbsConf(g.away, g.season); }
  return teamIn(g.home, g.season).conf === D.league.conference && teamIn(g.away, g.season).conf === D.league.conference;
};
// One spelling per coach: "chunky", "Chunky " and "Chunky" are the same person everywhere (records, head-to-head,
// pages). The account name wins, then the name on a team.
let _cKey = '', _cMap = {};
export const canonCoach = n => {
  const raw = String(n || '').trim(); if (!raw || raw.toUpperCase() === 'CPU') return raw ? 'CPU' : raw;
  const sig = (D.users || []).length + '|' + (D.teams || []).length + '|' + (D.users || []).map(u => u.name).join(',');
  if (sig !== _cKey) { _cKey = sig; _cMap = {}; (D.teams || []).forEach(t => { const c = String(t.coach || '').trim(); if (c && c.toUpperCase() !== 'CPU') _cMap[c.toLowerCase()] = c; }); (D.users || []).forEach(u => { const c = String(u.name || '').trim(); if (c) _cMap[c.toLowerCase()] = c; }); }
  return _cMap[raw.toLowerCase()] || raw;
};
// Rivalries. Classic FBS rivalries by name (either order), and any game the commissioner marks as a protected rival
// (g.rv, with an optional g.rvName). Only regular-season games count.
export const RIVALRIES = [["michigan", "ohio-state", "The Game"], ["alabama", "auburn", "Iron Bowl"], ["army", "navy", "Army–Navy Game"], ["oklahoma", "texas", "Red River Rivalry"], ["florida", "georgia", "Florida–Georgia"], ["usc", "ucla", "Victory Bell"], ["notre-dame", "usc", "Jeweled Shillelagh"], ["michigan", "michigan-state", "Paul Bunyan Trophy"], ["michigan", "notre-dame", "Notre Dame–Michigan"], ["clemson", "south-carolina", "Palmetto Bowl"], ["florida", "florida-state", "Sunshine Showdown"], ["florida-state", "miami", "FSU–Miami"], ["georgia", "georgia-tech", "Clean, Old-Fashioned Hate"], ["auburn", "georgia", "Deep South's Oldest Rivalry"], ["alabama", "tennessee", "Third Saturday in October"], ["alabama", "lsu", "Alabama–LSU"], ["texas", "texas-a-m", "Lone Star Showdown"], ["ole-miss", "mississippi-state", "Egg Bowl"], ["lsu", "ole-miss", "Magnolia Bowl"], ["kentucky", "tennessee", "Battle for the Barrel"], ["kentucky", "louisville", "Governor's Cup"], ["arkansas", "lsu", "Battle for the Golden Boot"], ["arkansas", "texas-a-m", "Southwest Classic"], ["arkansas", "missouri", "Battle Line Rivalry"], ["kansas", "missouri", "Border Showdown"], ["florida", "tennessee", "Florida–Tennessee"], ["tennessee", "vanderbilt", "Tennessee–Vanderbilt"], ["oregon", "oregon-state", "Oregon–Oregon State"], ["washington", "washington-state", "Apple Cup"], ["oregon", "washington", "Oregon–Washington"], ["california", "stanford", "Big Game"], ["arizona", "arizona-state", "Territorial Cup"], ["byu", "utah", "Holy War"], ["colorado", "utah", "Rumble in the Rockies"], ["colorado", "nebraska", "Colorado–Nebraska"], ["nebraska", "oklahoma", "Nebraska–Oklahoma"], ["iowa", "nebraska", "Heroes Game"], ["iowa", "iowa-state", "Cy-Hawk Trophy"], ["iowa", "minnesota", "Floyd of Rosedale"], ["iowa", "wisconsin", "Heartland Trophy"], ["minnesota", "wisconsin", "Paul Bunyan's Axe"], ["michigan", "minnesota", "Little Brown Jug"], ["nebraska", "wisconsin", "Freedom Trophy"], ["illinois", "northwestern", "Land of Lincoln Trophy"], ["indiana", "purdue", "Old Oaken Bucket"], ["penn-state", "pitt", "Penn State–Pitt"], ["pitt", "west-virginia", "Backyard Brawl"], ["virginia", "virginia-tech", "Commonwealth Clash"], ["nc-state", "north-carolina", "NC State–North Carolina"], ["duke", "north-carolina", "Victory Bell"], ["north-carolina", "virginia", "South's Oldest Rivalry"], ["kansas", "kansas-state", "Sunflower Showdown"], ["oklahoma", "oklahoma-state", "Bedlam"], ["smu", "tcu", "Battle for the Iron Skillet"], ["baylor", "tcu", "Revivalry"], ["boise-state", "fresno-state", "Milk Can"], ["nevada", "unlv", "Fremont Cannon"], ["air-force", "army", "Commander-in-Chief's Trophy"], ["air-force", "navy", "Commander-in-Chief's Trophy"], ["navy", "notre-dame", "Notre Dame–Navy"], ["cincinnati", "miami-oh", "Victory Bell"], ["cincinnati", "louisville", "Keg of Nails"], ["houston", "rice", "Bayou Bucket"], ["new-mexico-state", "utep", "Battle of I-10"], ["new-mexico", "new-mexico-state", "Rio Grande Rivalry"], ["ucf", "usf", "War on I-4"], ["bowling-green", "toledo", "Battle of I-75"], ["michigan-state", "notre-dame", "Megaphone Trophy"], ["notre-dame", "purdue", "Shillelagh Trophy"], ["notre-dame", "stanford", "Legends Trophy"], ["michigan-state", "penn-state", "Land Grant Trophy"], ["maryland", "penn-state", "Maryland–Penn State"], ["ohio-state", "penn-state", "Ohio State–Penn State"], ["georgia", "tennessee", "Georgia–Tennessee"], ["miami", "florida", "Miami–Florida"], ["clemson", "georgia-tech", "Clemson–Georgia Tech"], ["texas", "tcu", "Texas–TCU"], ["texas-tech", "tcu", "West Texas Championship"], ["baylor", "texas", "Baylor–Texas"], ["texas", "texas-tech", "Chancellor's Spurs"], ["byu", "utah-state", "Old Wagon Wheel"], ["hawaii", "wyoming", "Paniolo Trophy"], ["central-michigan", "western-michigan", "Michigan MAC Trophy"], ["eastern-michigan", "central-michigan", "Michigan MAC Trophy"], ["marshall", "ohio", "Battle for the Bell"], ["memphis", "ole-miss", "Memphis–Ole Miss"], ["southern-miss", "louisiana-tech", "Rivalry in Dixie"], ["app-state", "georgia-southern", "Deeper Than Hate"], ["louisiana", "ul-monroe", "Battle on the Bayou"], ["rutgers", "maryland", "Rutgers–Maryland"], ["syracuse", "boston-college", "Ben Schwartzwalder Trophy"], ["wake-forest", "nc-state", "Wake Forest–NC State"], ["duke", "wake-forest", "Duke–Wake Forest"]];
const _RV = {}; RIVALRIES.forEach(([a, b, n]) => { _RV[a + '|' + b] = _RV[b + '|' + a] = n; });
export const rivalryName = (a, b) => _RV[a + '|' + b] || '';
// Rivalries the commissioner marked by hand, remembered by school pair (league.rvPairs = { 'a|b': name }), so the
// next game between those schools is marked as it's added. '' = unmarked.
export const rvKey = (a, b) => [a, b].sort().join('|');
export const savedRival = (a, b) => { const v = ((D.league && D.league.rvPairs) || {})[rvKey(a, b)]; return v ? { rv: true, rvName: v === 'Rivalry' ? '' : v } : {}; };
export const rivalryOf = g => !g || (g.type || 'reg') !== 'reg' ? '' : (g.rvName || rivalryName(g.home, g.away) || (g.rv ? 'Rivalry' : ''));
// Rivalry results across every season: by coach (who coached each side that day) and by series (the two programs).
// coach: lowercased name → { name, w, l, by: { '<rivalry>|<opponent team>': { name, opp, w, l, last } } }
// series: '<team a>|<team b>' (sorted) → { name, a, b, wins: { team: n }, games: [newest first] }
let _rrKey = null; let _rr = null;
export const rivalryRecords = () => {
  const k = D.games.length + ':' + D.games.filter(played).length; if (_rr && _rrKey === k) return _rr;
  const coach = {}, series = {};
  D.games.filter(g => played(g) && rivalryOf(g)).sort((x, y) => x.season - y.season || x.week - y.week).forEach(g => {
    const n = rivalryOf(g), hw = +g.homeScore > +g.awayScore, pk = [g.home, g.away].sort().join('|');
    const S = series[pk] || (series[pk] = { name: n, a: pk.split('|')[0], b: pk.split('|')[1], wins: {}, games: [] });
    S.name = n; S.wins[hw ? g.home : g.away] = (S.wins[hw ? g.home : g.away] || 0) + 1; S.games.unshift(g);
    [['home', hw], ['away', !hw]].forEach(([side, won]) => { const c = coachOf(g, side); if (!c || c === 'CPU') return;
      const C = coach[c.toLowerCase()] || (coach[c.toLowerCase()] = { name: c, w: 0, l: 0, by: {} }), opp = side === 'home' ? g.away : g.home;
      won ? C.w++ : C.l++; const B = C.by[n + '|' + opp] || (C.by[n + '|' + opp] = { name: n, opp, w: 0, l: 0, last: null }); won ? B.w++ : B.l++; B.last = g; }); });
  _rrKey = k; _rr = { coach, series }; return _rr;
};
// "Michigan leads 3-2", "Series tied 1-1" or "" (never met), for the two programs of a game, from finals before it.
export const rivalrySeries = g => {
  const pk = [g.home, g.away].sort().join('|'), S = rivalryRecords().series[pk]; if (!S) return '';
  const prior = S.games.filter(x => x.id !== g.id && (x.season < g.season || (x.season === g.season && x.week < g.week) || !played(g)));
  if (!prior.length) return '';
  const w = t => prior.filter(x => (+x.homeScore > +x.awayScore ? x.home : x.away) === t).length, wa = w(g.home), wb = w(g.away);
  return wa === wb ? `Series tied ${wa}-${wb}` : `${team(wa > wb ? g.home : g.away).name} leads ${Math.max(wa, wb)}-${Math.min(wa, wb)}`;
};
export const coachOf = (g, side) => canonCoach(g[side + 'Coach'] || (pastSeason(g.season) ? seasonCoaches(g.season)[g[side]] : team(g[side]).coach) || 'CPU');
// A game between two coaches (no CPU team on either side). Only these get betting lines and accolades.
export const isUU = g => !!g && coachOf(g, 'home') !== 'CPU' && coachOf(g, 'away') !== 'CPU';
// Postseason game types in tiered seasons: 'cct' conference title game, 'cfp' playoff game (round 1-4), 'bowl'.
export const CFP_ROUNDS = ['', 'CFP First Round', 'CFP Quarterfinal', 'CFP Semifinal', 'National Championship'];
export const isPost = g => !!g && (g.type || 'reg') !== 'reg';
export const postName = g => g.type === 'cct' ? 'Conference Title' : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'College Football Playoff') : g.type === 'bowl' ? (g.note || 'Bowl Game') : g.type === 'ccg' ? 'League Title' : '';
/* ---------- Playbooks ---------- */
// team.pb = { "<season>": { off, def, coach } }. A playbook carries into later seasons until it's changed,
// as long as the same coach still runs the team. Changes are only allowed in the Postseason or Offseason
// (or in-season to fill in a team that has nothing on record yet).
// Starting playbooks (Season 3, by coach). Built in, so they show without a database write; anything saved in
// Commissioner Tools takes over from these.
const PB_SEED = { season: 2028, by: {
  boss: ['Spread Option', 'Multiple'], chunky: ['Multiple', '4-2-5'], kahuna: ['Spread', '4-3 Multiple'], nut: ['Air Raid', 'Base 4-3'],
  beech: ['Spread Option', '3-4 Multiple'], angel: ['Power Spread', '3-3-5 Tite'], skippa: ['Multiple', '4-2-5'], ethan: ['Multiple', '4-2-5'],
  dayce: ['Spread Option', '4-2-5'], clay: ['Spread', '4-2-5'], winders: ['Pro Style', '4-2-5'], matt: ['Spread Option', '4-2-5'] } };
export function playbookOf(t, season = pbSeason(), coach) {
  if (!t) return null;
  const who = String(coach || t.coach || '').trim(), pb = t.pb || {};
  const ks = Object.keys(pb).map(Number).filter(s => s <= season).sort((a, b) => b - a);
  for (const s of ks) {
    const p = pb[s]; if (!p || (!p.off && !p.def)) continue;
    if (s >= PB_SEED.season || !PB_SEED.by[who.toLowerCase()] || season < PB_SEED.season)
      return who && p.coach && who !== 'CPU' && p.coach.toLowerCase() !== who.toLowerCase() ? null : p;
    break;   // an older saved entry is outranked by the Season 3 starting playbooks
  }
  const sd = season >= PB_SEED.season && PB_SEED.by[who.toLowerCase()];
  return sd ? { off: sd[0], def: sd[1], coach: who } : null;
}
// Season a playbook edit is saved under: next season once this one is in the books, otherwise this one.
export function pbSeason(L = D.league) {
  return L.phase === PHASES.PRE && D.history.some(h => h.season === L.season) ? L.season + 1 : L.season;
}
export const pbOpen = (L = D.league) => L.phase === PHASES.PRE || L.phase === PHASES.POST;
export const pbLocked = (t, L = D.league) => !pbOpen(L) && !!playbookOf(t, pbSeason(L), t.coach);
export const pbText = (p, sep = ' · ') => p ? [p.off, p.def].filter(Boolean).join(sep) : '';
export const slug = s => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export const fmtOdds = o => o == null ? '–' : (o > 0 ? '+' + o : String(o));
export const fmtLine = l => l == null ? '–' : (l === 0 ? 'PK' : (l > 0 ? '+' + l : String(l)));
export const pctStr = p => p >= 0.995 ? '>99%' : p > 0 && p < 0.005 ? '<1%' : Math.round(p * 100) + '%';
export const seasonNum = (y = D.league.season) => y - (D.league.firstSeason || 2026) + 1;
// Name of a week: the title-game week is "League Title", an all-bowl week is "Bowls", anything else "Week N".
// The week after the regular season is "League Title" and anything after it is "Bowl Season": never "Week 14/15".
export function wkName(w, season = D.league.season) {
  w = +w; const gs = D.games.filter(g => g.season === season && g.week === w);
  if (tiered(season)) {
    if (gs.some(g => g.type === 'cct')) return 'Conference Titles';
    const cfp = gs.filter(g => g.type === 'cfp');
    if (cfp.length && gs.every(g => g.type === 'cfp' || g.type === 'bowl')) return CFP_ROUNDS[Math.max(...cfp.map(g => +g.round || 1))] || 'Playoff';
    if (gs.length && gs.every(g => g.type === 'bowl')) return 'Bowl Season';
    const ct = D.games.find(g => g.season === season && g.type === 'cct'), tw = ct ? ct.week : season === D.league.season && D.league.finalWeek ? D.league.finalWeek + 1 : null;
    if (tw != null && w === tw) return 'Conference Titles';
    if (tw != null && w > tw) return 'Playoff & Bowls';
    return 'Week ' + w;
  }
  if (gs.some(g => g.type === 'ccg')) return 'League Title';
  if (gs.length && gs.every(g => g.type === 'bowl')) return 'Bowl Season';
  const c = D.games.find(g => g.season === season && g.type === 'ccg');
  const tw = c ? c.week : season === D.league.season && D.league.finalWeek ? D.league.finalWeek + 1 : null;
  if (tw != null && w === tw) return 'League Title';
  if (tw != null && w > tw) return 'Bowl Season';
  return 'Week ' + w;
}
// Short form for tight spots: "Wk 6", but still "League Title" / "Bowl Season".
export const wkShort = (w, season) => { const n = wkName(w, season); return n.startsWith('Week ') ? 'Wk ' + w : n; };
// A game's week: by its type first, so a title game or bowl reads right even in an odd week slot.
export const wkOf = g => tiered(g.season) && isPost(g) ? postName(g) : g.type === 'ccg' ? 'League Title' : g.type === 'bowl' ? 'Bowl Season' : wkName(g.week, g.season);
// The week the league is in. In the postseason that's bowl season, the week after the title game, even before the
// commissioner's next load has moved league.week on.
export function curWeek(L = D.league) {
  if (L.phase !== PHASES.POST) return L.week;
  const c = D.games.find(g => g.season === L.season && (g.type === 'ccg' || g.type === 'cct'));
  return c ? Math.max(L.week, c.week + 1) : L.week;
}
export const gWeek = g => tiered(g.season) && isPost(g) ? postName(g) : g.type === 'ccg' ? 'League Title' : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkName(g.week, g.season);
export const weekLabel = (L = D.league) => tiered(L.season) && PHASE_NAME_TIERED[L.phase] ? PHASE_NAME_TIERED[L.phase] : L.phase === PHASES.CCG ? 'League Title' : L.phase === PHASES.POST ? 'Bowl Season' : L.phase === PHASES.PRE ? (L.pre ? 'Preseason' : 'Postseason') : wkName(L.week, L.season);
/* ---- Top 25: league.polls = { "2028_10": [{ id, r }, ...] } — the poll in effect entering that week ---- */
export function pollFor(season = D.league.season, week = curWeek()) {
  const P = D.league.polls || {}; let best = null, bw = -Infinity;
  for (const k in P) { const [s, w] = k.split('_').map(Number); if (s === season && w <= week && w > bw && P[k]) { bw = w; best = P[k]; } }
  const out = {}; (best || []).forEach(x => { if (x && x.id && x.r) out[x.id] = x.r; }); return out;
}
export const rankOf = (id, season, week) => pollFor(season ?? D.league.season, week ?? curWeek())[id] || null;
export const rankName = (id, season, week) => { const r = rankOf(id, season, week); return (r ? '#' + r + ' ' : '') + team(id).name; };
export function chip(id, opts = {}) {
  const t = team(id), r = opts.rank === false ? null : rankOf(id, opts.season, opts.week);
  // A past-season context links to that season's version of the team page (#team/<id>/<season>).
  const hs = opts.season != null && +opts.season !== +D.league.season ? '/' + opts.season : '';
  // Jersey plate: the team's color with its abbreviation; in abbreviation mode the plate is the label.
  const ab = t.abbr || (t.name || '').slice(0, 4).toUpperCase();
  const plate = `<i class="plate" style="${plateCss(t)}">${esc(ab)}</i>`;
  return `<a class="chip${opts.abbr ? ' abbr' : ''}" href="${esc(opts.href || '#team/' + t.id + hs)}" ${opts.abbr ? `aria-label="${esc(t.name)}"` : ''}>${plate}${r ? `<span class="rk">#${r}</span>` : ''}${opts.abbr ? '' : esc(t.name)}</a>`;
}

/* ---------------- Ratings & lines ---------------- */
// Tuned Nov 2026 against the 2028 season (52 coach-vs-coach games): scoring runs ~29 a team, home field is worth
// almost nothing, ratings and results both deserved more weight, and margins swing wider than 13.5 points.
// Dec 22, 2026: team overall counts half as much (SCALE 0.6 -> 0.3). Replaying Seasons 3-5 week by week (86 games between
// coaches), the lighter weight predicted results better overall (Brier 0.217 vs 0.227): better in Seasons 3 and 5, a touch
// worse in Season 4. At 0.6, Season 5 favorites had gone 2-11-1 against the spread.
const AVG = 29.5, HFA = 0.5, SIG = 19, BASE = 75, SCALE = 0.3, K = 0.25;
const memo = new Map();
export function clearCache() { memo.clear(); }
const cached = (key, fn) => { if (!memo.has(key)) memo.set(key, fn()); return memo.get(key); };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const half = x => { const v = Math.round(x * 2) / 2; return v === 0 ? 0 : v; };
const round5 = x => Math.round(x / 5) * 5;
export function Phi(z) { // normal CDF
  const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}
function american(p) {
  const q = clamp(p + 0.0225, 0.015, 0.985);
  return q >= 0.5 ? -Math.max(100, round5(100 * q / (1 - q))) : Math.max(100, round5(100 * (1 - q) / q));
}
// Strength of a CPU opponent in a tiered season (team overall).
export const CPU_OVR = 78;
function baseRating(t, season) {
  const ovr = +t.ovr || 72, ce = coachEdge(seasonCoach(t, season), season) / 2;
  return { o: ((+t.off || ovr) - BASE) * SCALE + ce, d: ((+t.def || ovr) - BASE) * SCALE + ce, perf: [], perfT: [] };
}
// Who ran a team in a season: its coach now for this season on, otherwise whoever the season's games were played by.
function seasonCoach(t, season) {
  if (season >= D.league.season) return t.coach || '';
  const g = D.games.find(x => x.season === season && played(x) && (x.home === t.id || x.away === t.id) && x[(x.home === t.id ? 'home' : 'away') + 'Coach']);
  return g ? g[(g.home === t.id ? 'home' : 'away') + 'Coach'] : (t.coach || '');
}
// Coach factor, in points of margin: how a coach has done head-to-head against other league coaches in earlier
// seasons (average margin, pulled toward even until there's a real sample: 8 imaginary even games are mixed in),
// weighted 0.8 and capped at ±12. Ratings already cover the roster; this covers who's holding the controller.
// Opponent-adjusted (Dec 18, 2026): each coach's number is solved together with everyone else's (a ridge-regularized
// least squares on margins, like a Massey rating), so beating a strong coach counts for more than beating a weak one.
// Same shrink (8 imaginary even games), weight and cap as before. Backtested on Seasons 3-4 it predicted results
// better than the plain average margin (Brier 0.180 vs 0.190 and 0.145 vs 0.161).
export function coachEdge(name, season = D.league.season) {
  const key = canonCoach(name || '').toLowerCase(); if (!key || key === 'cpu') return 0;
  const r = cached(`ceAll|${season}`, () => {
    const G = [];
    D.games.forEach(g => {
      if (g.season >= season || !played(g) || g.forfeit) return;
      const hc = canonCoach(coachOf(g, 'home') || '').toLowerCase(), ac = canonCoach(coachOf(g, 'away') || '').toLowerCase();
      if (!hc || !ac || hc === 'cpu' || ac === 'cpu' || hc === ac) return;
      G.push([hc, ac, +g.homeScore - +g.awayScore]);
    });
    const R = {}, by = {}; G.forEach(([h, a], i) => { R[h] = 0; R[a] = 0; (by[h] ||= []).push(i); (by[a] ||= []).push(i); });
    for (let it = 0; it < 60; it++) Object.keys(R).forEach(c => { let num = 0, den = 8;
      by[c].forEach(i => { const [h, a, m] = G[i]; if (h === c) num += m + R[a]; else num += -m + R[h]; den++; }); R[c] = num / den; });
    return R;
  });
  return clamp(0.8 * (r[key] || 0), -12, 12);
}
// A CPU team's strength in tiered seasons: its ratings when the site has them (a team ratings screenshot, the FCS
// teams), else its preseason Top 25 rank (#1 about 91 overall down to about 84 at #25), else CPU_OVR. The Season 5
// realignment put strong programs (Clemson, Penn State, Florida...) in G5 conferences, so one number for every CPU
// opponent misread blowouts and upsets alike.
export function cpuStrength(id, season = D.league.season) {
  const t = team(id), ovr = +t.ovr;
  if (ovr) return { ovr, off: +t.off || ovr, def: +t.def || ovr };
  const rk = pollFor(season, 0)[id]; const o = rk ? 91 - 0.3 * (rk - 1) : CPU_OVR;
  return { ovr: o, off: o, def: o };
}
function expect(H, A, neutral) {
  const hf = neutral ? 0 : HFA;
  return { h: Math.max(3, AVG + H.o - A.d + hf / 2), a: Math.max(3, AVG + A.o - H.d - hf / 2) };
}

// Team strength after replaying every result in `season` with week < upto.
export function ratings(season, upto) {
  return cached(`r|${season}|${upto}`, () => {
    const R = {}, tr = tiered(season);
    D.teams.forEach(t => R[t.id] = baseRating(t, season));
    // Tiered seasons: coaches' teams also learn from their CPU games. Every CPU opponent counts as a fixed-strength
    // team (CPU_OVR, the weakest teams left in the tier conferences) and is never updated itself.
    const cpuR = id => { const c = cpuStrength(id, season); return { o: (c.off - BASE) * SCALE, d: (c.def - BASE) * SCALE, perf: [], perfT: [], cpu: true }; };
    const rOf = id => { if (!tr) return R[id]; const t = D.teams.find(x => x.id === id); return t && tierOfTeam(t) ? R[id] : (R['cpu:' + id] || (R['cpu:' + id] = cpuR(id))); };
    D.games.filter(g => g.season === season && played(g) && !g.forfeit && g.week < upto).sort((a, b) => a.week - b.week).forEach(g => {
      const H = rOf(g.home), A = rOf(g.away); if (!H || !A) return;
      const e = expect(H, A, g.neutral);
      // Scores as the game was actually played: if the broadcast showed the margin was flattered (garbage time,
      // a fluky return TD...), half of that is taken back. The total stays the same.
      const lk = aiLuck(g) / 2, hs = +g.homeScore - lk, as = +g.awayScore + lk;
      const eh = clamp(hs - e.h, -17, 17), ea = clamp(as - e.a, -17, 17);
      const mv = (hs - as) - (e.h - e.a);
      H.perf.push({ week: g.week, v: mv }); A.perf.push({ week: g.week, v: -mv });
      const tv = (+g.homeScore + +g.awayScore) - (e.h + e.a); H.perfT.push({ week: g.week, v: tv }); A.perfT.push({ week: g.week, v: tv });
      if (!H.cpu) { H.o += K * eh; H.d -= K * ea; } if (!A.cpu) { A.d -= K * eh; A.o += K * ea; }
    });
    return R;
  });
}
// Spread/total payouts ("juice") move off -110 based on the model:
//  1) how far the posted line sits from the model's projected margin/total,
//  2) key numbers (3, 7, 10, 14) where games land more often, so pushes are likelier,
//  3) recent form — teams beating expectations draw "public" money, so their side costs more.
const KEYS = { 3: 0.09, 7: 0.06, 10: 0.04, 14: 0.035 }, SIG_T = 15.5;
export const SIG_TT = 10.5;
const avgLast = (arr, n = 3) => { const a = arr.slice(-n); return a.length ? a.reduce((s, x) => s + x.v, 0) / a.length : 0; };
function juicePair(q) {
  const one = x => { const v = clamp(x + 0.0238, 0.43, 0.6); return v >= 0.5 ? -Math.max(100, round5(100 * v / (1 - v))) : Math.max(100, round5(100 * (1 - v) / v)); };
  return [one(q), one(1 - q)];
}
export function lineFrom(R, g) {
  const H = R[g.home], A = R[g.away]; if (!H || !A) return null;
  const e0 = expect(H, A, g.neutral), C = calib(), mr = e0.h - e0.a, tr = e0.h + e0.a;
  const m = mr * C.b + (g.neutral ? 0 : C.h), T = tr + C.t, e = { h: Math.max(3, (T + m) / 2), a: Math.max(3, (T - m) / 2) }, p = Phi(m / C.sig);
  let spread = half(-m);
  for (const k of [3, 7, 10, 14]) if (Math.abs(Math.abs(m) - k) <= 0.6) { spread = m > 0 ? -k : k; break; }
  if (spread === 0) spread = 0;
  const qh = clamp(coverAt(m, spread, C.sig) + clamp(0.004 * (avgLast(H.perf) - avgLast(A.perf)), -0.03, 0.03), 0.3, 0.7);
  const total = half(T);
  const qo = clamp(1 - Phi((total - T) / C.sigT) + clamp(0.004 * (avgLast(H.perfT) + avgLast(A.perfT)) / 2, -0.03, 0.03), 0.3, 0.7);
  const [spreadOddsHome, spreadOddsAway] = juicePair(qh), [overOdds, underOdds] = juicePair(qo);
  // Team totals: each team's own points, on a half-point line so they never push.
  const tt = x => Math.max(3.5, Math.floor(x) + 0.5), ttHome = tt(e.h), ttAway = tt(e.a);
  const qt = (line, exp) => clamp(1 - Phi((line - exp) / SIG_TT), 0.3, 0.7);
  const [ttHomeOver, ttHomeUnder] = juicePair(qt(ttHome, e.h)), [ttAwayOver, ttAwayUnder] = juicePair(qt(ttAway, e.a));
  const r1 = x => Math.round(x * 10) / 10;
  return { spread, total, mlHome: american(p), mlAway: american(1 - p), pHome: p, spreadOddsHome, spreadOddsAway, overOdds, underOdds,
    ttHome, ttAway, ttHomeOver, ttHomeUnder, ttAwayOver, ttAwayUnder, mr: r1(mr), tr: r1(tr), sg: C.sig };
}
/* ---- Alternate spreads ----
   Every half point up to 10 points either side of the posted spread, priced from the same projection as the main
   line (team ratings updated by every result, coach history, broadcast luck, recent form), so they move whenever the
   main line moves. Two things differ from the main spread:
   - How widely margins swing is measured from finished games against their posted lines (the Books Report's data),
     pulled toward the model's 19 until there's a real sample. Far-off alt lines depend on that width the most.
   - Prices aren't held near -110: they run from -1000 to +600; anything longer isn't offered.
   The ladder is saved with the posted line (so the database can check a bet's price) only on games that can be bet
   this week, and dropped from the snapshots once a game is final. */
export const ALT_STEPS = 20, ALT_FAV = -1000, ALT_DOG = 600;
function PhiInv(p) { let lo = -8, hi = 8; for (let i = 0; i < 60; i++) { const mid = (lo + hi) / 2; if (Phi(mid) < p) lo = mid; else hi = mid; } return (lo + hi) / 2; }
// Projected home margin as of posting, recovered from the posted win chance (pHome = Phi(m / SIG)).
const marginOf = l => (l.sg || SIG) * PhiInv(clamp(+l.pHome, 0.0005, 0.9995));
// Self-tuning from results (the Books Report's data, no extra reads: every finished game with the line it was
// posted with). Each posted line now also saves the model's raw numbers (mr = margin, tr = total, sg = margin swing
// used), so the fit compares results with the raw model, not with lines it already adjusted. Four corrections, each
// pulled toward "no change" until there's a real sample (40 imaginary games that match the model exactly):
//   b   spreads too small/big: actual margin vs raw margin (x1 = no change, kept within 0.85-1.3)
//   h   home field beyond what the model gives (points, within ±4)
//   t   totals too low/high (points, within ±6)
//   sig, sigT  how widely margins and totals land around the line (prices, win chances, alt spreads)
const PRIOR = 40;
export function calib() {
  return cached('calib', () => {
    const G = D.games.filter(g => played(g) && !g.forfeit && g.lines && g.lines.spread != null && g.lines.pHome != null);
    const X = G.map(g => { const l = g.lines; return { am: +g.homeScore - +g.awayScore, at: +g.homeScore + +g.awayScore,
      mr: l.mr ?? marginOf(l), tr: l.tr ?? (l.total != null ? +l.total : null), hn: g.neutral ? 0 : 1 }; });
    const n0 = X.length; if (!n0) return { b: 1, h: 0, t: 0, sig: SIG, sigT: SIG_T, n: 0, measured: null };
    // Games since the tiered restart count 3 times: same game and sliders as before, but new teams and coaches.
    G.forEach((g, i) => { X[i].wt = tiered(g.season) ? 3 : 1; });
    const n = X.reduce((a, x) => a + x.wt, 0);
    // Least squares am = b*mr + h*hn, then shrink.
    let sxx = 0, sxh = 0, shh = 0, sxy = 0, shy = 0;
    X.forEach(x => { const w0 = x.wt; sxx += w0 * x.mr * x.mr; sxh += w0 * x.mr * x.hn; shh += w0 * x.hn; sxy += w0 * x.mr * x.am; shy += w0 * x.hn * x.am; });
    const det = sxx * shh - sxh * sxh;
    let b = 1, h = 0;
    if (det > 1e-6) { b = (sxy * shh - shy * sxh) / det; h = (sxx * shy - sxh * sxy) / det; } else if (sxx > 0) b = sxy / sxx;
    const w = n / (n + PRIOR), nh = X.reduce((a, x) => a + (x.hn ? x.wt : 0), 0);
    b = clamp(1 + (b - 1) * w, 0.85, 1.3); h = clamp(h * nh / (nh + PRIOR), -4, 4);
    const XT = X.filter(x => x.tr != null), nt = XT.reduce((a, x) => a + x.wt, 0);
    const t = nt ? clamp(XT.reduce((a, x) => a + x.wt * (x.at - x.tr), 0) / nt * nt / (nt + PRIOR), -6, 6) : 0;
    const v = X.reduce((a, x) => a + x.wt * (x.am - b * x.mr - h * x.hn) ** 2, 0) / n;
    const sig = clamp(Math.sqrt((n * v + PRIOR * SIG * SIG) / (n + PRIOR)), 14, 26);
    const vT = nt ? XT.reduce((a, x) => a + x.wt * (x.at - x.tr - t) ** 2, 0) / nt : SIG_T * SIG_T;
    const sigT = clamp(Math.sqrt((nt * vT + PRIOR * SIG_T * SIG_T) / (nt + PRIOR)), 11, 22);
    const r1 = x => Math.round(x * 100) / 100;
    return { b: r1(b), h: r1(h), t: r1(t), sig: r1(sig), sigT: r1(sigT), n, measured: Math.round(Math.sqrt(X.reduce((a, x) => a + (x.am - x.mr) ** 2, 0) / n0) * 10) / 10, n: n0 };
  });
}
export const marginSwing = () => { const c = calib(); return { sig: Math.round(c.sig * 10) / 10, measured: c.measured, n: c.n }; };
function coverAt(m, L, sig) {
  const t = -L;
  if (Number.isInteger(t)) {
    let home = 1 - Phi((t + 0.5 - m) / sig), away = Phi((t - 0.5 - m) / sig);
    const push = Math.max(1 - home - away, KEYS[Math.abs(t)] || 0), k = (1 - push) / (home + away);
    home *= k; away *= k; return home / (home + away);
  }
  return 1 - Phi((t - m) / sig);
}
const altPrice = q => { const v = clamp(q + 0.0238, 0.005, 0.995); return v >= 0.5 ? -Math.max(100, round5(100 * v / (1 - v))) : Math.max(100, round5(100 * (1 - v) / v)); };
const fromAmer = o => o < 0 ? -o / (100 - o) : 100 / (o + 100);
// The ladder for a posted line: home and away prices by step (index 20 = the main spread, left empty).
export function altLadder(l) {
  if (!l || l.spread == null || l.pHome == null) return null;
  const m = marginOf(l), sig = l.sg || calib().sig;
  // Recent-form lean carried by the main spread's price, so the alt lines next to it line up with it.
  const fa = l.spreadOddsHome != null ? clamp(fromAmer(l.spreadOddsHome) - 0.0238 - coverAt(m, l.spread, l.sg || SIG), -0.03, 0.03) : 0;
  const home = [], away = [];
  for (let k = -ALT_STEPS; k <= ALT_STEPS; k++) {
    if (!k) { home.push(null); away.push(null); continue; }
    const q = clamp(coverAt(m, l.spread + k / 2, sig) + fa, 0.002, 0.998), oh = altPrice(q), oa = altPrice(1 - q);
    home.push(oh); away.push(oa);
  }
  // Keep the ladder consistent with the main line: every half point toward a team costs that team at least 5 cents
  // more than the step before (and pays the other side at least 5 more), starting from the posted spread prices.
  // On a scale where bigger is a worse price for the bettor: -150 -> 150, -100/+100 -> 100, +150 -> 50.
  const sc = o => o < 0 ? -o : 200 - o, un = v => v === 100 ? 100 : v > 100 ? -v : 200 - v, C = ALT_STEPS;
  home[C] = l.spreadOddsHome ?? -110; away[C] = l.spreadOddsAway ?? -110;
  for (let k = 1; k <= C; k++) {
    if (sc(home[C + k]) < sc(home[C + k - 1]) + 5) home[C + k] = un(sc(home[C + k - 1]) + 5);
    if (sc(away[C + k]) > sc(away[C + k - 1]) - 5) away[C + k] = un(sc(away[C + k - 1]) - 5);
    if (sc(home[C - k]) > sc(home[C - k + 1]) - 5) home[C - k] = un(sc(home[C - k + 1]) - 5);
    if (sc(away[C - k]) < sc(away[C - k + 1]) + 5) away[C - k] = un(sc(away[C - k + 1]) + 5);
  }
  const ok = o => o >= ALT_FAV && o <= ALT_DOG ? o : null;
  home[C] = away[C] = null;
  return { home: home.map(ok), away: away.map(ok) };
}
// Price of one alt line (home-side spread `line`) for `pick`, or null when it isn't offered.
export function altOdds(l, pick, line) {
  if (!l || !l.alt || line == null || l.spread == null) return null;
  const k = (line - l.spread) * 2; if (!Number.isInteger(k) || !k || Math.abs(k) > ALT_STEPS) return null;
  const v = (l.alt[pick] || [])[k + ALT_STEPS]; return v == null ? null : v;
}
// A spread bet on a line other than the game's posted one.
// Alt spread bets carry alt: true (saved on the bet or parlay leg). Not inferred from the posted line: main lines
// move during the week, and an older main-line bet must not turn into an "alt" one.
export const isAlt = x => !!(x && x.market === 'spread' && x.alt === true);
const altWanted = (g, week) => g.type === 'ccg' || g.type === 'bowl' || g.week === week;
// Payout for a spread/total pick (older posted lines without juice fields pay -110).
export function juiceOf(l, market, pick) {
  const k = market === 'spread' ? (pick === 'home' ? 'spreadOddsHome' : 'spreadOddsAway')
    : market === 'tth' ? (pick === 'over' ? 'ttHomeOver' : 'ttHomeUnder')
    : market === 'tta' ? (pick === 'over' ? 'ttAwayOver' : 'ttAwayUnder')
    : (pick === 'over' ? 'overOdds' : 'underOdds');
  return l && l[k] != null ? l[k] : -110;
}
// Markets on one game: moneyline, spread, game total, and each team's own total (tth = home, tta = away).
export const GAME_MARKETS = ['ml', 'spread', 'total', 'tth', 'tta'];
export const lineVal = (l, market) => !l ? null : market === 'spread' ? l.spread : market === 'total' ? l.total
  : market === 'tth' ? (l.ttHome ?? null) : market === 'tta' ? (l.ttAway ?? null) : null;
// Line shown for a game: frozen line if posted, else projection from the latest results.
// "Now" for the model: every result entered so far this season, including games already finished this week.
export const nowUpto = () => D.league.phase === PHASES.REG ? D.league.week + 1 : 999;
// Ratings used to price a game: for unplayed games in the current season, every result entered so far.
const priceUpto = g => g.season === D.league.season && !played(g) ? Math.max(g.week, nowUpto() === 999 ? g.week : nowUpto()) : g.week;
export function lineOf(g) {
  if (tiered(g.season) && !isUU(g)) return null;   // betting is only on games between two coaches
  if (g.lines && g.lines.spread != null) return { ...g.lines, pHome: g.lines.pHome ?? Phi(-g.lines.spread / SIG), ...(DEMO && !g.lines.alt && !played(g) && altWanted(g, D.league.week) ? { alt: altLadder({ pHome: Phi(-g.lines.spread / SIG), ...g.lines }) } : {}) };
  return lineFrom(ratings(g.season, priceUpto(g)), g);
}
export function freshLine(g) { const l = lineFrom(ratings(g.season, priceUpto(g)), g); if (l) l.pHome = Math.round(l.pHome * 1000) / 1000; return l; }

/* ---------------- Records & standings ---------------- */
export function records(season, upto = Infinity) {
  return cached(`rec|${season}|${upto}`, () => {
    const rows = {}, row = id => rows[id] || (rows[id] = { id, w: 0, l: 0, cw: 0, cl: 0, uw: 0, ul: 0, pf: 0, pa: 0, upf: 0, upa: 0, last: [] });
    D.teams.forEach(t => row(t.id));
    // Tiered seasons also count games against CPU opponents that have no team doc. uw/ul = record against coaches.
    const tr = tiered(season);
    D.games.filter(g => g.season === season && played(g) && g.week < upto).sort((a, b) => a.week - b.week).forEach(g => {
      if (!tr && (!rows[g.home] || !rows[g.away])) return;
      const h = row(g.home), a = row(g.away);
      if (!g.forfeit) { h.pf += +g.homeScore; h.pa += +g.awayScore; a.pf += +g.awayScore; a.pa += +g.homeScore; }
      const hw = +g.homeScore > +g.awayScore, win = hw ? h : a, lose = hw ? a : h;
      win.w++; lose.l++; win.last.push('W'); lose.last.push('L');
      if ((g.type || 'reg') === 'reg' && isConfGame(g)) { win.cw++; lose.cl++; }
      if (isUU(g)) { win.uw++; lose.ul++; if (!g.forfeit) { h.upf += +g.homeScore; h.upa += +g.awayScore; a.upf += +g.awayScore; a.upa += +g.homeScore; } }
    });
    return rows;
  });
}
export const streak = r => { if (!r || !r.last.length) return '–'; const c = r.last[r.last.length - 1]; let n = 0; for (let i = r.last.length - 1; i >= 0 && r.last[i] === c; i--) n++; return c + n; };
export const rec = r => r ? `${r.w}-${r.l}` : '0-0';
const pctOf = (w, l) => (w + l ? w / (w + l) : 0);

// Order a group of team ids by conference record, head-to-head, overall, point diff.
export function orderGroup(ids, season) {
  const R = records(season), h2h = {};
  D.games.filter(g => g.season === season && played(g) && (g.type || 'reg') === 'reg').forEach(g => {
    const w = +g.homeScore > +g.awayScore ? g.home : g.away, l = w === g.home ? g.away : g.home;
    h2h[w + '|' + l] = (h2h[w + '|' + l] || 0) + 1;
  });
  return ids.slice().sort((a, b) => {
    const A = R[a], B = R[b];
    return pctOf(B.cw, B.cl) - pctOf(A.cw, A.cl) || (B.cw - A.cw) || ((h2h[b + '|' + a] || 0) - (h2h[a + '|' + b] || 0)) ||
      pctOf(B.w, B.l) - pctOf(A.w, A.l) || ((B.pf - B.pa) - (A.pf - A.pa));
  });
}
// Conference alignment is kept per season (league.align = { "<season>": { teamId: "Division" } }; an empty map
// = one big conference with no divisions). A season with nothing saved uses the teams' current Div fields.
export function divOf(t, season = D.league.season) {
  if (!t) return '';
  if (tiered(season)) return tierOfConf(t.conf) && !t.outside ? t.conf : '';
  const a = (D.league.align || {})[season];
  if (!a) return t.div || '';
  if (a._one) return '';                          // that season was one big conference
  return t.id in a ? (a[t.id] || '') : (t.div || '');   // a team added after the season started uses its Div
}
export function divisions(season = D.league.season) {
  if (tiered(season)) return tierList().map(x => x.conf);
  const divs = [...new Set(leagueTeams().map(t => divOf(t, season)))];
  return divs.length > 1 && divs.every(Boolean) ? divs.sort() : [''];
}
export const oneConference = (season = D.league.season) => divisions(season).length < 2;

/* ---------------- Division race simulator ----------------
   What-if engine for the Standings page. `picks` = { gameId: 'home' | 'away' } chosen by the viewer; every other
   remaining regular-season game that involves the division is enumerated (up to 2^18 outcomes). Tiebreakers match
   orderGroup: conference %, conference wins, head-to-head, overall %; point differential can't be predicted for
   future games, so a tie that reaches it counts as "could go either way". */
export function raceSim(d, picks = {}, season = D.league.season) {
  const L = D.league;
  if (L.phase !== PHASES.REG || season !== L.season || tiered(season)) return null;
  const divs = divisions(season), K = divs.length > 1 ? 1 : 2, reg = g => g.season === season && (g.type || 'reg') === 'reg';
  const ids = leagueTeams().filter(t => !d || divOf(t, season) === d).map(t => t.id), m = ids.length, ix = {};
  ids.forEach((id, i) => ix[id] = i);
  const left = D.games.filter(g => reg(g) && !played(g) && (g.home in ix || g.away in ix)).sort((a, b) => a.week - b.week || String(a.id).localeCompare(String(b.id)));
  const pick = g => picks[g.id] === 'home' ? true : picks[g.id] === 'away' ? false : null;
  const open = left.filter(g => pick(g) === null), n = open.length;
  const cw = new Array(m).fill(0), cl = new Array(m).fill(0), w = new Array(m).fill(0), l = new Array(m).fill(0);
  const h2h = Array.from({ length: m }, () => new Array(m).fill(0)), h2hG = {};
  const add = (g, homeWon, C, CL, W, Lo, Hh, note) => {
    const win = homeWon ? g.home : g.away, lose = homeWon ? g.away : g.home, a = ix[win], b = ix[lose];
    if (a != null) W[a]++; if (b != null) Lo[b]++;
    if (isConfGame(g)) { if (a != null) C[a]++; if (b != null) CL[b]++; }
    if (a != null && b != null) { Hh[a][b]++; if (note) (h2hG[a + '|' + b] = h2hG[a + '|' + b] || []).push({ g, picked: note === 'pick', fav: note === 'fav' }); }
  };
  D.games.filter(g => reg(g) && played(g)).forEach(g => add(g, +g.homeScore > +g.awayScore, cw, cl, w, l, h2h, 'played'));
  left.forEach(g => { const r = pick(g); if (r !== null) add(g, r, cw, cl, w, l, h2h, 'pick'); });
  const R = records(season), pd = ids.map(id => R[id].pf - R[id].pa);
  const res = { div: d, K, ids, left, open, picks };

  // Projected order: picks, then the favorite in every open game. Each neighbor pair gets the reason it's ordered that way.
  {
    const C = cw.slice(), CL = cl.slice(), W = w.slice(), Lo = l.slice(), Hh = h2h.map(r => r.slice());
    open.forEach(g => { const lnx = lineOf(g); add(g, !lnx || lnx.pHome >= 0.5, C, CL, W, Lo, Hh, 'fav'); });
    const why = (a, b) => {   // a finishes ahead of b: which rule decided it?
      if (pctOf(C[a], CL[a]) !== pctOf(C[b], CL[b])) return { k: 'conf', t: 'better conference record' };
      if (C[a] !== C[b]) return { k: 'confw', t: 'more conference wins' };
      if (Hh[a][b] !== Hh[b][a]) {
        const gs = (h2hG[a + '|' + b] || []), g = gs[gs.length - 1];
        return { k: 'h2h', t: g ? `head-to-head (${g.picked ? 'your pick, ' : g.fav ? 'favored, ' : 'won '}Week ${g.g.week})` : 'head-to-head' };
      }
      if (pctOf(W[a], Lo[a]) !== pctOf(W[b], Lo[b])) return { k: 'ovr', t: 'better overall record' };
      return { k: 'pd', t: pd[a] !== pd[b] ? 'point differential (can still change)' : 'too close to call' };
    };
    const order = [...ids.keys()].sort((a, b) => pctOf(C[b], CL[b]) - pctOf(C[a], CL[a]) || (C[b] - C[a]) || (Hh[b][a] - Hh[a][b]) || pctOf(W[b], Lo[b]) - pctOf(W[a], Lo[a]) || (pd[b] - pd[a]));
    res.projected = order.map((t, i) => ({ id: ids[t], cw: C[t], cl: CL[t], w: W[t], l: Lo[t], over: i < order.length - 1 ? why(t, order[i + 1]) : null }));
    res.favFilled = open.length;
  }
  if (n > 18) { res.tooMany = true; return res; }

  // Enumerate every outcome of the open games.
  const N = 1 << n, FULL = (1 << m) - 1;
  const own = ids.map(id => { let mask = 0, want = 0; open.forEach((g, i) => { if (g.home === id || g.away === id) { mask |= 1 << i; if (g.home === id) want |= 1 << i; } }); return { mask, want }; });
  let certAll = FULL, possAny = 0;
  const certI = open.map(() => [FULL, FULL]), possI = open.map(() => [0, 0]);
  const best = new Array(m).fill(99), worst = new Array(m).fill(0);
  const wo = ids.map(() => ({ any: false, cert: FULL, poss: 0, certJ: open.map(() => [FULL, FULL]), possJ: open.map(() => [0, 0]) }));
  const pairOK = n <= 16;
  const pairs = []; if (pairOK) for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) pairs.push([i, j]);
  const woPair = ids.map(() => pairOK ? pairs.map(() => [FULL, FULL, FULL, FULL]) : null);
  const C = new Array(m), CL = new Array(m), W = new Array(m), Lo = new Array(m), Hh = Array.from({ length: m }, () => new Array(m));
  for (let o = 0; o < N; o++) {
    for (let t = 0; t < m; t++) { C[t] = cw[t]; CL[t] = cl[t]; W[t] = w[t]; Lo[t] = l[t]; for (let u = 0; u < m; u++) Hh[t][u] = h2h[t][u]; }
    for (let i = 0; i < n; i++) add(open[i], !!(o >> i & 1), C, CL, W, Lo, Hh, null);
    const cmp = (a, b) => pctOf(C[b], CL[b]) - pctOf(C[a], CL[a]) || (C[b] - C[a]) || (Hh[b][a] - Hh[a][b]) || pctOf(W[b], Lo[b]) - pctOf(W[a], Lo[a]);
    let cert = 0, poss = 0;
    for (let t = 0; t < m; t++) {
      let def = 0, may = 0;
      for (let u = 0; u < m; u++) if (u !== t) { const c = cmp(u, t); if (c < 0) def++; if (c <= 0) may++; }
      if (may < K) cert |= 1 << t;
      if (def < K) poss |= 1 << t;
      if (def + 1 < best[t]) best[t] = def + 1;
      if (may + 1 > worst[t]) worst[t] = may + 1;
    }
    certAll &= cert; possAny |= poss;
    for (let i = 0; i < n; i++) { const r = o >> i & 1; certI[i][r] &= cert; possI[i][r] |= poss; }
    for (let t = 0; t < m; t++) {
      if ((o & own[t].mask) !== own[t].want) continue;
      const x = wo[t]; x.any = true; x.cert &= cert; x.poss |= poss;
      for (let i = 0; i < n; i++) { const r = o >> i & 1; x.certJ[i][r] &= cert; x.possJ[i][r] |= poss; }
      if (pairOK) { const P = woPair[t]; for (let q = 0; q < pairs.length; q++) { const [i, j] = pairs[q]; P[q][(o >> i & 1) * 2 + (o >> j & 1)] &= cert; } }
    }
  }
  const R1 = (g, homeWon) => ({ g, winner: homeWon ? g.home : g.away, loser: homeWon ? g.away : g.home });
  res.teams = ids.map((id, t) => {
    const bit = 1 << t, clinched = !!(certAll & bit), out = !(possAny & bit), x = wo[t];
    const mine = (g) => g.home === id || g.away === id;
    const T = { id, status: clinched ? 'clinched' : out ? 'eliminated' : 'alive', best: best[t], worst: worst[t] };
    if (clinched || out) return T;
    T.mustWin = open.filter((g, i) => mine(g) && !(possI[i][g.home === id ? 0 : 1] & bit));
    T.canLose = open.filter((g, i) => mine(g) && (possI[i][g.home === id ? 0 : 1] & bit));
    T.needs = open.map((g, i) => !mine(g) && [0, 1].map(r => !(possI[i][r] & bit) ? R1(g, !r) : null).find(Boolean)).filter(Boolean);
    T.winsOutIn = x.any && !!(x.cert & bit);           // controls own destiny
    T.winsOutAlive = x.any && !!(x.poss & bit);
    T.clinch1 = open.map((g, i) => [0, 1].map(r => (certI[i][r] & bit) ? R1(g, !!r) : null).find(Boolean)).filter(Boolean);
    if (!T.winsOutIn && T.winsOutAlive) {
      // Wins out + one result elsewhere, else wins out + two results.
      T.help1 = []; T.help2 = [];
      open.forEach((g, i) => { if (mine(g)) return; [0, 1].forEach(r => { if (x.certJ[i][r] & bit) T.help1.push(R1(g, !!r)); }); });
      if (!T.help1.length && pairOK) {
        pairs.forEach(([i, j], q) => {
          if (mine(open[i]) || mine(open[j])) return;
          for (let c = 0; c < 4; c++) if (woPair[t][q][c] & bit) T.help2.push([R1(open[i], !!(c >> 1)), R1(open[j], !!(c & 1))]);
        });
        T.help2 = T.help2.slice(0, 4);
      }
      T.pdOnly = !T.help1.length && !T.help2.length;   // even the best case may come down to point differential / 3+ results
    }
    return T;
  });
  return res;
}

/* ---------------- Clinching scenarios ---------------- */
// Exact enumeration of every remaining regular-season outcome for each division (when there are
// 16 or fewer games left that involve its teams). Tiebreakers follow orderGroup: conference %,
// conference wins, head-to-head, overall %. Point differential can't be predicted, so a tie that
// reaches it counts as "could go either way": not clinched, not eliminated.
// Result per division: { div, k (berths), now: [games this week], teams: [{ id, status, destiny, clinch, elim }] }
// clinch/elim are lists of scenarios; each scenario is a list of { g, homeWon } results this week.
export function clinchScenarios(season = D.league.season) {
  const L = D.league;
  return cached(`clinch|${season}|${L.week}|${L.phase}`, () => {
    if (L.phase !== PHASES.REG || season !== L.season || tiered(season)) return [];
    const lt = leagueTeams(), divs = divisions(season), K = divs.length > 1 ? 1 : 2;
    const reg = g => g.season === season && (g.type || 'reg') === 'reg';
    return divs.map(d => {
      const ids = lt.filter(t => !d || divOf(t, season) === d).map(t => t.id), m = ids.length, ix = {};
      ids.forEach((id, i) => ix[id] = i);
      const games = D.games.filter(g => reg(g) && !played(g) && (g.home in ix || g.away in ix)).sort((a, b) => a.week - b.week);
      const now = games.filter(g => g.week <= L.week), later = games.filter(g => g.week > L.week);
      const G = [...now, ...later], n = G.length, k = now.length;
      if (!n || n > 16 || k > 8) return { div: d, k: K, skip: n ? 'early' : 'done', ids };
      // Base records from played regular-season games.
      const cw = new Array(m).fill(0), cl = new Array(m).fill(0), w = new Array(m).fill(0), l = new Array(m).fill(0);
      const h2h = Array.from({ length: m }, () => new Array(m).fill(0));
      const add = (g, homeWon, C, CL, W, Lo, Hh) => {
        const win = homeWon ? g.home : g.away, lose = homeWon ? g.away : g.home, a = ix[win], b = ix[lose];
        if (a != null) W[a]++; if (b != null) Lo[b]++;
        if (isConfGame(g)) { if (a != null) C[a]++; if (b != null) CL[b]++; }
        if (a != null && b != null) Hh[a][b]++;
      };
      D.games.filter(g => reg(g) && played(g)).forEach(g => add(g, +g.homeScore > +g.awayScore, cw, cl, w, l, h2h));
      const N = 1 << n, certain = new Uint32Array(N), possible = new Uint32Array(N);
      for (let o = 0; o < N; o++) {
        const C = cw.slice(), CL = cl.slice(), W = w.slice(), Lo = l.slice(), Hh = h2h.map(r => r.slice());
        for (let i = 0; i < n; i++) add(G[i], !!(o >> i & 1), C, CL, W, Lo, Hh);
        const cmp = (a, b) => pctOf(C[b], CL[b]) - pctOf(C[a], CL[a]) || (C[b] - C[a]) || (Hh[b][a] - Hh[a][b]) || pctOf(W[b], Lo[b]) - pctOf(W[a], Lo[a]);
        let cert = 0, poss = 0;
        for (let t = 0; t < m; t++) {
          let def = 0, may = 0;
          for (let u = 0; u < m; u++) if (u !== t) { const c = cmp(u, t); if (c < 0) def++; if (c <= 0) may++; }
          if (may < K) cert |= 1 << t;
          if (def < K) poss |= 1 << t;
        }
        certain[o] = cert; possible[o] = poss;
      }
      // Fold the later weeks into each full assignment of this week's games.
      const A = 1 << k, certAnd = new Uint32Array(A).fill(0xFFFFFFFF), possOr = new Uint32Array(A);
      for (let o = 0; o < N; o++) { const a = o & (A - 1); certAnd[a] &= certain[o]; possOr[a] |= possible[o]; }
      // All partial assignments of this week's games: digit 0 = open, 1 = home wins, 2 = away wins.
      const P = 3 ** k, pc = new Uint32Array(P), pp = new Uint32Array(P), digits = p => { const r = []; for (let i = 0; i < k; i++) { r.push(p % 3); p = Math.floor(p / 3); } return r; };
      for (let p = 0; p < P; p++) {
        const dg = digits(p); let c = 0xFFFFFFFF, q = 0;
        for (let a = 0; a < A; a++) { if (dg.every((v, i) => !v || (v === 1) === !!(a >> i & 1))) { c &= certAnd[a]; q |= possOr[a]; } }
        pc[p] = c; pp[p] = q;
      }
      const pow3 = i => 3 ** i;
      const minimal = test => {
        const out = [];
        for (let p = 1; p < P; p++) {
          if (!test(p)) continue;
          const dg = digits(p);
          if (dg.some((v, i) => v && test(p - v * pow3(i)))) continue; // a smaller set already does it
          out.push(dg.map((v, i) => v ? { g: now[i], homeWon: v === 1 } : null).filter(Boolean));
        }
        return out.sort((x, y) => x.length - y.length);
      };
      const teams = ids.map((id, t) => {
        const bit = 1 << t, clinched = !!(pc[0] & bit), elim = !(pp[0] & bit);
        // Controls its own destiny: winning every remaining game guarantees the berth.
        let destiny = !clinched && !elim;
        if (destiny) for (let o = 0; o < N && destiny; o++) {
          const winsOut = G.every((g, i) => (g.home !== id && g.away !== id) || (!!(o >> i & 1)) === (g.home === id));
          if (winsOut && !(certain[o] & bit)) destiny = false;
        }
        return {
          id, status: clinched ? 'clinched' : elim ? 'eliminated' : 'alive', destiny,
          clinch: clinched || elim ? [] : minimal(p => !!(pc[p] & bit)),
          elim: clinched || elim ? [] : minimal(p => !(pp[p] & bit)),
        };
      });
      return { div: d, k: K, now, teams };
    });
  });
}

/* ---------------- Season simulation ---------------- */
function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// force: { gameId: true (home wins) | false (away wins) } to ask "what if" for one game.
/* ---------- Tiered seasons: odds, champions, tier zones, seeding and the team draft ---------- */
// Chance a coach's team beats a CPU team. The CPU teams left in the tier conferences are their weakest ones, so a
// coach is usually favored; a better team and a coach with a better career record against users push it up.
function cpuWinP(t, g) {
  const ovr = +t.ovr || 80, cp = coachPct(t.coach), opp = g ? cpuStrength(g.home === t.id ? g.away : g.home, g.season).ovr : CPU_OVR;
  return clamp(0.66 + (ovr - 80) * 0.02 - (opp - CPU_OVR) * 0.02 + (cp - 0.5) * 0.4 + (g && !g.neutral ? (g.home === t.id ? 0.03 : -0.03) : 0), 0.3, 0.95);
}
// A coach's career win % in user vs user games, pulled toward .500 by 3 imaginary wins and 3 losses so a short record
// doesn't swing it (the odds models' measure of coach skill; coach ratings were retired with the Season 5 restart).
const coachPctMap = () => cached('cpct|' + D.games.length + '|' + D.games.filter(played).length, () => { const m = {};
  D.games.filter(g => played(g) && !g.forfeit && isUU(g)).forEach(g => { const hw = +g.homeScore > +g.awayScore;
    [[coachOf(g, 'home'), hw], [coachOf(g, 'away'), !hw]].forEach(([c, w]) => { const k = String(c).toLowerCase(), r = m[k] || (m[k] = { w: 0, l: 0 }); w ? r.w++ : r.l++; }); });
  return m; });
export const coachPct = name => { const r = coachPctMap()[String(name || '').toLowerCase()]; return r ? (r.w + 3) / (r.w + r.l + 6) : 0.5; };
const cfpRoundP = t => clamp(0.48 + (coachPct(t.coach) - 0.5) * 0.6 + ((+t.ovr || 80) - 84) * 0.015, 0.25, 0.75);
// Same shape as simulate(): expW, likely record, divPct = reaches its conference title game, ccgPct = Tier Champion
// (wins the conference title game), cfpPct = makes the playoff, titlePct = league champion (goes furthest).
function simTiered(season, upto, n, force) {
  const R = ratings(season, upto), lt = leagueTeams(season), ids = lt.map(t => t.id), set = new Set(ids);
  const games = D.games.filter(g => g.season === season && (g.type || 'reg') === 'reg' && (set.has(g.home) || set.has(g.away)));
  const fixed = [], sims = [];
  games.forEach(g => {
    if (played(g) && g.week < upto) { fixed.push(g); return; }
    const uu = set.has(g.home) && set.has(g.away);
    sims.push({ g, p: uu ? (lineFrom(R, g)?.pHome ?? 0.5) : set.has(g.home) ? cpuWinP(team(g.home), g) : 1 - cpuWinP(team(g.away), g) });
  });
  const gp = {}; ids.forEach(id => gp[id] = 0); games.forEach(g => { if (g.home in gp) gp[g.home]++; if (g.away in gp) gp[g.away]++; });
  const out = {}; ids.forEach(id => out[id] = { w: 0, div: 0, ccg: 0, cfp: 0, title: 0, tier: 0, dist: new Array(30).fill(0) });
  // Everything a run needs is looked up once here and kept in plain number arrays (teams by position in `ids`), because
  // the loop below runs hundreds of times per week of the odds chart. Same draws in the same order as the longhand version.
  const rand = rng(season * 1009 + upto * 7 + 29), N = ids.length, at = {}; ids.forEach((id, i) => at[id] = i);
  const byConf = tierList().map(x => lt.map((t, i) => t.conf === x.conf ? i : -1).filter(i => i >= 0)).filter(g => g.length);
  const cpuLossDist = [0.12, 0.33, 0.33, 0.22], inP = [0.95, 0.8, 0.4, 0.1], CPU = -1;
  const roundP = lt.map(t => cfpRoundP(team(t.id))), titleP = lt.map(t => cpuWinP(team(t.id)) - 0.1), ccg = new Map();
  const ccgP = (a, b) => { const k = a * N + b; if (!ccg.has(k)) ccg.set(k, lineFrom(R, { home: ids[a], away: ids[b], neutral: true })?.pHome ?? 0.5); return ccg.get(k); };
  const row = (g, homeWon) => { const w = at[homeWon ? g.home : g.away] ?? -1, l = at[homeWon ? g.away : g.home] ?? -1; return { w, l, cg: isConfGame(g) ? 1 : 0 }; };
  const S = sims.map(x => ({ p: x.p, f: force && x.g.id in force ? force[x.g.id] : null, yes: row(x.g, true), no: row(x.g, false) }));
  const zero = () => new Int32Array(N), W0 = zero(), L0 = zero(), CW0 = zero(), CL0 = zero(), H0 = new Int32Array(N * N);
  const W = zero(), Lo = zero(), CW = zero(), CL = zero(), H = new Int32Array(N * N), tie = new Float64Array(N), lvl = new Int32Array(N), champ = new Uint8Array(N);
  const add = (r, W, Lo, CW, CL, H) => { if (r.w >= 0) { W[r.w]++; CW[r.w] += r.cg; } if (r.l >= 0) { Lo[r.l]++; CL[r.l] += r.cg; } if (r.w >= 0 && r.l >= 0) H[r.w * N + r.l]++; };
  fixed.forEach(g => add(row(g, +g.homeScore > +g.awayScore), W0, L0, CW0, CL0, H0));
  const O = lt.map(t => out[t.id]);
  for (let s = 0; s < n; s++) {
    W.set(W0); Lo.set(L0); CW.set(CW0); CL.set(CL0); H.set(H0); champ.fill(0);
    for (const x of S) add((x.f != null ? x.f : rand() < x.p) ? x.yes : x.no, W, Lo, CW, CL, H);
    for (let i = 0; i < N; i++) tie[i] = rand();
    for (const grp of byConf) {
      const o = grp.slice().sort((a, b) => pctOf(CW[b], CL[b]) - pctOf(CW[a], CL[a]) || H[b * N + a] - H[a * N + b] || W[b] - W[a] || tie[b] - tie[a]);
      // The best CPU team in the conference, as conference losses.
      let r = rand(), cl = 0; while (cl < cpuLossDist.length - 1 && r > cpuLossDist[cl]) { r -= cpuLossDist[cl]; cl++; }
      const cpuFirst = rand() < 0.5 ? -1 : 1, lossOf = i => i === CPU ? cl : CL[i];
      const cand = (o.length > 1 ? [o[0], o[1], CPU] : [o[0], CPU]).sort((a, b) => lossOf(a) - lossOf(b) || (a === CPU ? cpuFirst : b === CPU ? -cpuFirst : 0)).slice(0, 2);
      cand.forEach(i => { if (i !== CPU) O[i].div++; });
      const u = cand.find(i => i !== CPU);
      let ch = CPU;
      if (cand.length === 2 && cand[0] !== CPU && cand[1] !== CPU) ch = rand() < ccgP(cand[0], cand[1]) ? cand[0] : cand[1];
      else if (u != null && rand() < titleP[u]) ch = u;
      if (ch !== CPU) { O[ch].ccg++; champ[ch] = 1; }
      // Tier Champion: the conference champion, else the coach who lost the title game, else the best record.
      O[ch !== CPU ? ch : u ?? o[0]].tier++;
    }
    // Playoff: conference champions are in; other coaches need an at-large spot (fewer losses, better odds).
    let best = 0;
    for (let i = 0; i < N; i++) {
      if (champ[i] || rand() < (inP[Lo[i]] || 0)) { O[i].cfp++; let won = 0; while (won < 4 && rand() < roundP[i]) won++; lvl[i] = won === 4 ? 100 : 10 + won * 10; }
      else lvl[i] = rand() < 0.55 ? 2 : 1;
      if (i && (lvl[i] - lvl[best] || pctOf(W[i], Lo[i]) - pctOf(W[best], Lo[best]) || tie[i] - tie[best]) > 0) best = i;
    }
    if (N) O[best].title++;
    for (let i = 0; i < N; i++) { O[i].w += W[i]; O[i].dist[W[i]]++; }
  }
  const oc = seasonOutcome(season);
  ids.forEach(id => {
    const o = out[id], mode = o.dist.indexOf(Math.max(...o.dist));
    o.expW = o.w / n; o.gp = gp[id]; o.likely = `${mode}-${gp[id] - mode}`;
    o.divPct = o.div / n; o.ccgPct = o.ccg / n; o.cfpPct = o.cfp / n; o.titlePct = o.title / n; o.tierPct = o.tier / n;
    const tc = oc.tiers.find(x => x.final && leagueTeams(season).some(t => t.id === id && t.conf === x.conf)); if (tc) o.tierPct = tc.teamId === id ? 1 : 0;
    if (oc.champ && oc.champ.final) o.titlePct = oc.champ.teamId === id ? 1 : 0;
  });
  return out;
}
// How far a coach's team went in the postseason: lost/won in each playoff round, or a bowl.
// 10 lost first round · 15 won it · 20 lost quarterfinal · … · 40 lost the title game · 60 national champion · 2 bowl win · 1 bowl loss.
const postLevel = (g, id) => {
  const won = (+g.homeScore > +g.awayScore ? g.home : g.away) === id;
  if (g.type === 'cfp') { const r = +g.round || 1; return won ? (r === 4 ? 60 : r * 10 + 5) : r * 10; }
  if (g.type === 'bowl') return won ? 2 : 1;
  return 0;
};
export const LEVEL_NAME = l => l >= 60 ? 'National champion' : l >= 40 ? 'Lost the national title game' : l >= 35 ? 'Won a semifinal' : l >= 30 ? 'Lost in the semifinals' : l >= 25 ? 'Won a quarterfinal' : l >= 20 ? 'Lost in the quarterfinals' : l >= 15 ? 'Won a first-round game' : l >= 10 ? 'Lost in the first round' : l === 2 ? 'Won a bowl' : l === 1 ? 'Lost a bowl' : 'No postseason game yet';
// Tier Champions and the league champion of a tiered season.
//  - Tier Champion: the coach who wins his conference title game. If a CPU team wins it (or no coach is in it), the
//    best-finishing coach in that conference: the one who lost the title game, else conference record, overall
//    record, then margin of victory in user games.
//  - League champion: the coach who wins the national title; otherwise the coach who went furthest, then better
//    record, then bigger margin of victory in user games.
// `final` says the result can't change any more.
export function seasonOutcome(season = D.league.season) {
  const key = `outcome|${season}|${D.league.phase}|${D.league.season}|` + D.games.filter(g => g.season === season && played(g) && isPost(g)).map(g => g.id + g.homeScore + g.awayScore).join(',');
  return cached(key, () => {
    if (!tiered(season)) return { tiers: [], champ: null, level: {} };
    const lt = leagueTeams(season), set = new Set(lt.map(t => t.id)), R = records(season);
    const over = season < D.league.season || (D.league.phase === PHASES.PRE && D.history.some(h => h.season === season));
    const post = D.games.filter(g => g.season === season && isPost(g));
    const level = {}; lt.forEach(t => level[t.id] = 0);
    post.filter(played).forEach(g => [g.home, g.away].forEach(id => { if (set.has(id)) level[id] = Math.max(level[id], postLevel(g, id)); }));
    const pct = r => r && r.w + r.l ? r.w / (r.w + r.l) : 0, cpct = r => r && r.cw + r.cl ? r.cw / (r.cw + r.cl) : 0, mov = r => r ? r.upf - r.upa : 0;
    const tiers = tierList().map(x => {
      const ids = lt.filter(t => t.conf === x.conf).map(t => t.id);
      const ct = post.find(g => g.type === 'cct' && (g.conf === x.conf || ids.includes(g.home) || ids.includes(g.away)));
      let teamId = null, how = '', final = false, confWon = false;
      if (ct && played(ct)) {
        const w = +ct.homeScore > +ct.awayScore ? ct.home : ct.away;
        if (ids.includes(w)) { teamId = w; confWon = true; how = 'Won the conference title game'; }
        else { const l = w === ct.home ? ct.away : ct.home; if (ids.includes(l)) { teamId = l; how = 'Lost the title game to a CPU team'; } }
        final = true;
      }
      if (!teamId && ids.length) {
        teamId = ids.slice().sort((a, b) => cpct(R[b]) - cpct(R[a]) || pct(R[b]) - pct(R[a]) || mov(R[b]) - mov(R[a]))[0];
        how = ct && played(ct) ? 'Best finish (two CPU teams played the title game)' : 'Best conference record so far';
        final = final || over;
      }
      return { ...x, teamId, coach: teamId ? coachOfTeam(teamId, season) : '', how, final, confWon };
    });
    const order = lt.map(t => t.id).sort((a, b) => level[b] - level[a] || pct(R[b]) - pct(R[a]) || mov(R[b]) - mov(R[a]));
    const top = order[0], nat = post.find(g => g.type === 'cfp' && +g.round === 4 && played(g));
    const champ = top ? { teamId: top, coach: coachOfTeam(top, season), level: level[top], how: level[top] >= 60 ? 'Won the national title' : LEVEL_NAME(level[top]) + (level[top] ? ', the furthest of any coach' : ''), final: !!nat || over } : null;
    return { tiers, champ, level, order };
  });
}
// The coach a team had in a season (from its games), else its current coach.
function coachOfTeam(id, season) { const g = D.games.find(x => x.season === season && (x.home === id || x.away === id) && x[(x.home === id ? 'home' : 'away') + 'Coach']); return g ? canonCoach(g[(g.home === id ? 'home' : 'away') + 'Coach']) : team(id).coach || ''; }
// Promotion and relegation spots (decided Dec 12, 2026): by where each coach finishes in his tier. The top finisher
// (the Tier Champion once the tier is decided, else the standings leader) moves up a tier, and the last-place coach in
// the tier's standings moves down. Tier 1 has no promotion spot and the bottom tier no relegation spot. Only those two
// move. Coach ratings play no part (they only broke ties in the Season 5 seeding).
export function tierZones(season = D.league.season) {
  const L = tierList(), oc = seasonOutcome(season);
  return L.map((x, i) => {
    const ord = orderGroup(leagueTeams(season).filter(t => t.conf === x.conf).map(t => t.id), season), tc = oc.tiers.find(q => q.conf === x.conf);
    const top = tc && tc.final && tc.teamId && ord.includes(tc.teamId) ? tc.teamId : ord[0] || null;
    const rest = ord.filter(id => id !== top), bottom = rest.length ? rest[rest.length - 1] : null;
    return { ...x, ids: ord, up: i > 0 ? top : null, down: i < L.length - 1 ? bottom : null };
  });
}
// Restart seeding (Season 5): career win % in games against coaches before the restart, ties by more wins; brand-new
// coaches go last, in the order they joined. league.restart = { coaches: [names], newOrder: [names], order: [names] }.
export function restartSeeds() {
  const Rs = D.league.restart || {}, from = D.league.tiers?.from ?? D.league.season + 1;
  const rec = {};
  D.games.filter(g => played(g) && g.season < from && isUU(g)).forEach(g => {
    const hw = +g.homeScore > +g.awayScore;
    [[coachOf(g, 'home'), hw], [coachOf(g, 'away'), !hw]].forEach(([c, w]) => { const k = c.toLowerCase(), r = rec[k] || (rec[k] = { w: 0, l: 0 }); w ? r.w++ : r.l++; });
  });
  const names = (Rs.coaches && Rs.coaches.length ? Rs.coaches : D.users.filter(u => u.teamId || (Rs.newOrder || []).includes(u.name)).map(u => u.name)).map(canonCoach);
  const newOrder = (Rs.newOrder || []).map(canonCoach);
  const rows = [...new Set(names)].map(n => { const r = rec[n.toLowerCase()] || { w: 0, l: 0 }; return { coach: n, w: r.w, l: r.l, pct: r.w + r.l ? r.w / (r.w + r.l) : 0, isNew: !(r.w + r.l) || newOrder.includes(n) }; });
  const old = rows.filter(x => !x.isNew).sort((a, b) => b.pct - a.pct || b.w - a.w || a.coach.localeCompare(b.coach));
  const fresh = rows.filter(x => x.isNew).sort((a, b) => (newOrder.indexOf(a.coach) + 1 || 99) - (newOrder.indexOf(b.coach) + 1 || 99) || a.coach.localeCompare(b.coach));
  let out = old.concat(fresh);
  // A saved order (the commissioner can drag coaches around) wins, as long as it names the same coaches.
  if (Rs.order && Rs.order.length === out.length && Rs.order.every(n => out.some(x => x.coach.toLowerCase() === String(n).toLowerCase())))
    out = Rs.order.map(n => out.find(x => x.coach.toLowerCase() === String(n).toLowerCase()));
  return out.map((x, i) => ({ ...x, seed: i + 1, tier: tierList()[tierIndexOfSeed(i, out.length)] }));
}
// Tier sizes stay as even as possible: past an even split, the extra spots go to the lowest tiers first
// (17 coaches: Tier 4 has 5; 18: Tiers 3 and 4 have 5), so the top of a full tier moves up.
export function tierSizes(n, k = tierList().length) { const base = Math.floor(n / k), extra = n % k; return Array.from({ length: k }, (_, i) => base + (i >= k - extra ? 1 : 0)); }
function tierIndexOfSeed(i, n) { const s = tierSizes(n); let acc = 0; for (let t = 0; t < s.length; t++) { acc += s[t]; if (i < acc) return t; } return s.length - 1; }
// Draft order: the full inverse of the seeding. The lowest seed (the newest coach) picks first, the top seed last.
export const draftOrderFromSeeds = () => restartSeeds().map(x => x.coach).reverse();
/* Team draft (restart only). league.draft = { season, start (ms), clock (ms per pick, 1 hour), order: [coach names],
   status: 'setup' | 'live' | 'done' }. Picks are docs in D.draft: { id: '<season>_<uid>', season, coach, uid, team, at,
   by } (one per coach; Discord picks are written by the bot). Whose turn it is comes from the picks and the clock:
   a coach who hasn't picked within the hour is skipped and moved to the end of the order (skipped coaches pick in the
   order they were skipped); a coach who misses that turn too drops out and must join through an admin. */
export const DRAFT_CLOCK = 3600e3;
// ---- Draft pauses: the clock stops overnight (Central time) and whenever an admin pauses it ----
// league.draft.night = { on, from: 'HH:MM', to: 'HH:MM' } in Central time (e.g. 00:00 → 09:00; a window past midnight
// is fine); league.draft.pauses = [{ from, to }] in ms, to = null while a commissioner's pause is still on. Coaches can still
// pick while it's paused; the clock just doesn't run. The bot (league-notifications.yml) works it out the same way.
const CT_TZ = 'America/Chicago';
let _ctFmt = null;
const ctOffset = ms => { _ctFmt = _ctFmt || new Intl.DateTimeFormat('en-US', { timeZone: CT_TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const p = Object.fromEntries(_ctFmt.formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000; };
const ctToMs = (y, m, d, hh, mm) => { let g = Date.UTC(y, m, d, hh, mm); for (let i = 0; i < 3; i++) g = Date.UTC(y, m, d, hh, mm) - ctOffset(g); return g; };
export function draftPauses(Dr, t, until) {
  const out = (Dr.pauses || []).filter(p => p && +p.from).map(p => [+p.from, p.to == null ? Infinity : +p.to]).filter(([a, b]) => b > a);
  const n = Dr.night;
  if (n && n.on !== false && /^\d\d?:\d\d$/.test(n.from || '') && /^\d\d?:\d\d$/.test(n.to || '') && n.from !== n.to) {
    const [fh, fm] = n.from.split(':').map(Number), [th, tm] = n.to.split(':').map(Number), wrap = th * 60 + tm <= fh * 60 + fm;
    const L = new Date(t + ctOffset(t)), days = Math.min(60, Math.ceil((Math.min(until, t + 60 * 864e5) - t) / 864e5) + 1);
    for (let k = -1; k <= days; k++) { const y = L.getUTCFullYear(), mo = L.getUTCMonth(), d = L.getUTCDate() + k;
      out.push([ctToMs(y, mo, d, fh, fm), ctToMs(y, mo, d + (wrap ? 1 : 0), th, tm)]); }
  }
  return out.sort((a, b) => a[0] - b[0]);
}
// t plus ms of running clock (time inside a pause doesn't count).
export function draftAdd(Dr, t, ms) {
  let cur = t, left = ms;
  for (const [a, b] of draftPauses(Dr, t, t + ms + 7 * 864e5)) {
    if (b <= cur) continue;
    if (a > cur) { if (cur + left <= a) return cur + left; left -= a - cur; }
    cur = Math.max(cur, b); if (cur === Infinity) return Infinity;
  }
  return cur + left;
}
// Running-clock time between two moments.
const activeBetween = (Dr, a, b) => { let run = 0; let cur = a; for (const [x, y] of draftPauses(Dr, a, b)) { if (y <= cur) continue; if (x >= b) break; if (x > cur) run += x - cur; cur = Math.max(cur, y); if (cur >= b) return run; } return run + Math.max(0, b - cur); };
// The pause going on at `now` ([from, to]), if any.
export const draftPausedAt = (Dr, now = Date.now()) => draftPauses(Dr, now - 864e5, now + 2 * 864e5).find(([a, b]) => a <= now && now < b) || null;
export function draftState(now = Date.now()) {
  const Dr = D.league.draft; if (!Dr || !Array.isArray(Dr.order) || !Dr.order.length) return null;
  const clock = +Dr.clock || DRAFT_CLOCK, picks = (D.draft || []).filter(p => p.season === Dr.season && p.team && !p.deleted);
  const byCoach = {}; picks.forEach(p => { const k = canonCoach(p.coach).toLowerCase(); if (!byCoach[k] || p.at < byCoach[k].at) byCoach[k] = p; });
  const taken = new Set(), made = [], skipped = [], needsAdmin = [];
  const queue = Dr.order.map(c => ({ coach: canonCoach(c), turn: 1 }));
  let t = +Dr.start || 0, clockOn = null;
  // A closed draft ('done') keeps every pick it had; nobody is on the clock any more.
  const closed = Dr.status === 'done', live = (Dr.status === 'live' || closed) && t && now >= t;
  for (let i = 0; i < queue.length; i++) {
    const q = queue[i], p = byCoach[q.coach.toLowerCase()];
    if (!live) { clockOn = clockOn || null; break; }
    const dl = draftAdd(Dr, t, clock);   // the deadline: the pick clock only runs outside pauses
    if (p && p.at <= dl) { made.push({ ...p, n: made.length + 1, coach: q.coach }); taken.add(p.team); t = Math.max(t, p.at); continue; }
    if (now < dl && !closed) { clockOn = { coach: q.coach, turn: q.turn, since: t, deadline: dl, n: made.length + 1, left: Math.max(0, clock - activeBetween(Dr, t, now)) }; break; }   // left = running-clock time left
    t = dl;
    if (q.turn === 1) { skipped.push(q.coach); queue.push({ coach: q.coach, turn: 2 }); } else needsAdmin.push(q.coach);
  }
  // A team the commissioner assigned counts right away (so nobody else can take it), even before or after that
  // coach's turn; the clock above still runs on the real picks, so earlier skips stay as they happened.
  picks.filter(p => p.by === 'admin' && !made.some(m => m.coach.toLowerCase() === canonCoach(p.coach).toLowerCase())).forEach(p => { made.push({ ...p, n: made.length + 1, coach: canonCoach(p.coach) }); taken.add(p.team); });
  const pickedSet = new Set(made.map(m => m.coach.toLowerCase()));
  const done = Dr.status === 'done' || (live && !clockOn);
  const pz = live && !done ? draftPausedAt(Dr, now) : null;
  return { season: Dr.season, start: +Dr.start || 0, clock, status: Dr.status || 'setup', live, paused: !!pz, resumeAt: pz ? pz[1] : null, order: Dr.order.map(canonCoach), made, taken, skipped, needsAdmin: needsAdmin.filter(c => !pickedSet.has(c.toLowerCase())), onClock: clockOn, done };
}
export function simulate(season, upto, n = 1500, force = null) {
  return cached(`sim|${season}|${upto}|${n}|${force ? JSON.stringify(force) : ''}`, () => {
    if (tiered(season)) return simTiered(season, upto, n, force);
    const R = ratings(season, upto), lt = leagueTeams(), ids = lt.map(t => t.id), conf = new Set(ids);
    const divs = divisions(season), byDiv = divs.map(d => lt.filter(t => !d || divOf(t, season) === d).map(t => t.id));
    const games = D.games.filter(g => g.season === season && (g.type || 'reg') === 'reg' && R[g.home] && R[g.away]);
    const fixed = [], sims = [];
    games.forEach(g => { if (played(g) && g.week < upto) fixed.push(g); else sims.push({ g, p: lineFrom(R, g).pHome }); });
    const gp = {}; ids.forEach(id => gp[id] = 0);
    games.forEach(g => { if (g.home in gp) gp[g.home]++; if (g.away in gp) gp[g.away]++; });
    const out = {}; ids.forEach(id => out[id] = { w: 0, div: 0, ccg: 0, title: 0, dist: new Array(30).fill(0) });
    const rand = rng(season * 1009 + upto * 7 + 13);
    const ccgP = {};
    for (let s = 0; s < n; s++) {
      const W = {}, CW = {}, CL = {}, H = {};
      ids.forEach(id => { W[id] = 0; CW[id] = 0; CL[id] = 0; });
      const apply = (g, homeWon) => {
        const w = homeWon ? g.home : g.away, l = homeWon ? g.away : g.home;
        if (w in W) W[w]++;
        if (conf.has(w) && conf.has(l)) { CW[w]++; CL[l]++; H[w + '|' + l] = (H[w + '|' + l] || 0) + 1; }
      };
      fixed.forEach(g => apply(g, +g.homeScore > +g.awayScore));
      sims.forEach(x => { const r = rand(); apply(x.g, force && x.g.id in force ? force[x.g.id] : r < x.p); });
      const tie = ids.reduce((o, id) => (o[id] = rand(), o), {});
      const order = grp => grp.slice().sort((a, b) => pctOf(CW[b], CL[b]) - pctOf(CW[a], CL[a]) || CW[b] - CW[a] ||
        ((H[b + '|' + a] || 0) - (H[a + '|' + b] || 0)) || W[b] - W[a] || tie[b] - tie[a]);
      let finalists;
      if (byDiv.length > 1) { finalists = byDiv.map(g => order(g)[0]).slice(0, 2); finalists.forEach(id => out[id].div++); }
      else { const o = order(byDiv[0]); out[o[0]].div++; finalists = o.slice(0, 2); }
      if (finalists.length === 2 && finalists[0] && finalists[1]) {
        const k = finalists.join('|');
        if (!(k in ccgP)) ccgP[k] = lineFrom(R, { home: finalists[0], away: finalists[1], neutral: true }).pHome;
        finalists.forEach(id => out[id].ccg++);
        out[rand() < ccgP[k] ? finalists[0] : finalists[1]].title++;
      }
      ids.forEach(id => { out[id].w += W[id]; out[id].dist[W[id]]++; });
    }
    // Override with real CCG result once it's been played.
    const ccg = D.games.find(g => g.season === season && g.type === 'ccg' && played(g) && g.week < upto);
    ids.forEach(id => {
      const o = out[id], mode = o.dist.indexOf(Math.max(...o.dist));
      o.expW = o.w / n; o.gp = gp[id]; o.likely = `${mode}-${gp[id] - mode}`;
      o.divPct = o.div / n; o.ccgPct = o.ccg / n; o.titlePct = o.title / n;
      if (ccg) { const champ = +ccg.homeScore > +ccg.awayScore ? ccg.home : ccg.away; o.titlePct = id === champ ? 1 : 0; }
    });
    return out;
  });
}

// One odds snapshot per week of the current season, for the trend chart.
export function oddsHistory(season = D.league.season) {
  const L = D.league, wk = seasonGames(season).filter(g => (g.type || 'reg') === 'reg').map(g => g.week);
  if (!wk.length) return [];
  const first = Math.min(...wk), last = Math.max(...wk);
  const cur = season === L.season && L.phase === PHASES.REG ? Math.min(L.week, last + 1) : last + 1;
  const pts = [];
  for (let u = first; u <= cur; u++) pts.push({ upto: u, label: u === first ? 'Pre' : u > last ? 'Final' : wkShort(u, season), sim: simulate(season, u, 800) });
  return pts;
}

/* ---------------- Power rankings ---------------- */
export function lastPlayedWeek(season, before = Infinity) {
  const w = D.games.filter(g => g.season === season && played(g) && g.week < before).map(g => g.week);
  return w.length ? Math.max(...w) : null;
}
export function powerRankings(season, upto) {
  return cached(`pr|${season}|${upto}`, () => {
    const R = ratings(season, upto), recs = records(season, upto), tr = tiered(season);
    return leagueTeams(season).map(t => {
      const r = R[t.id], last = r.perf.slice(-3), hot = last.length ? last.reduce((s, x) => s + x.v, 0) / last.length : 0;
      // Tiered seasons: the record that counts is the one against coaches, plus a small nudge for a tougher tier.
      const c = recs[t.id], w = tr ? c.uw : c.w, l = tr ? c.ul : c.l, wp = w + l ? w / (w + l) : 0.5, ti = tr ? (tierOfTeam(t)?.t ?? 4) : 0;
      return { id: t.id, net: r.o + r.d, hot, rec: c, score: (r.o + r.d) + 0.3 * hot + 10 * (wp - 0.5) + (tr ? (2.5 - ti) * 1.5 : 0) };
    }).sort((a, b) => b.score - a.score).map((x, i) => ({ ...x, rank: i + 1 }));
  });
}
export function currentPower(season = D.league.season) {
  const lw = lastPlayedWeek(season);
  const now = powerRankings(season, lw == null ? -1 : lw + 1);
  const prev = lw == null ? null : powerRankings(season, lw);
  return now.map(x => { const p = prev && prev.find(y => y.id === x.id); return { ...x, move: p ? p.rank - x.rank : 0 }; });
}

/* ---------------- Betting ---------------- */
/* ---- Game of the Week profit boost: +15% profit on single bets on the GOTW and parlays made only of its lines ---- */
export const GOTW_BOOST = 1.15;
// Cracker Clash Series (cross-tier games between coaches): +10% on the same terms.
export const CCS_BOOST = 1.1;
// Rivalry games between coaches: +10% on the same terms (decided Dec 15, 2026).
export const RV_BOOST = 1.1;
const boosted = (p, w) => Math.round(p * (w && w.boost ? w.boost : 1));
// The decided GOTW for the current week (frozen into the league doc at advance; demo falls back to the vote tally).
export function gotwGameId() {
  const L = D.league, G = L.gotw;
  if (G && G.season === L.season && G.week === L.week) return G.gameId || null;
  return DEMO ? (gotwTally(L.season, L.week).game?.id || null) : null;
}
// League Championship Game: +25% profit on the same terms (single bets on it, or parlays made only of its lines).
export const CCG_BOOST = 1.25;
// Boosts never stack: the highest one that applies is used (a running promo such as the 50% holiday bonus, then title/playoff 25% > Game of the Week 15% > Cracker Clash or rivalry 10%).
export function boostRate(gameId) {
  const g = gameId && D.games.find(x => x.id === gameId);
  if (g && !played(g) && (g.type === 'ccg' || ((g.type === 'cct' || g.type === 'cfp') && isUU(g)))) return CCG_BOOST;
  if (gameId && gameId === gotwGameId()) return GOTW_BOOST;
  if (g && g.ccs && !played(g) && isUU(g)) return CCS_BOOST;
  if (g && !played(g) && isUU(g) && rivalryOf(g)) return RV_BOOST;
  return null;
}
// What a boost was for. The game tells Game of the Week from a Week 0 moneyline (both +15%).
export const boostName = (b, gameId, promo) => {
  if (promo) return promo;
  const g = gameId && D.games.find(x => x.id === gameId);
  if (b === CCG_BOOST) return g && g.type === 'cfp' ? 'Playoff' : g && g.type === 'cct' ? 'Conference Title' : 'Championship';
  if (b === CCS_BOOST || b === RV_BOOST) return g && !g.ccs && rivalryOf(g) ? 'Rivalry' : 'Cracker Clash';
  if (b === OPENER_BOOST && g && isOpener(g) && gameId !== gotwGameId()) return 'Week 0';
  return 'Game of the Week';
};
// Week 0: +15% profit on moneyline bets (either team) on every Week 0 game (replaced the single Season Opener, Dec 15, 2026).
export const OPENER_BOOST = 1.15;
export function openerId(season = D.league.season) {
  const O = D.league.opener; if (O && O.season === season && O.gameId) return O.gameId;
  return null;
}
// The game that should be the opener: the earliest game of the season (by week, then kickoff time).
export function firstGameOf(season = D.league.season) {
  const gs = D.games.filter(g => g.season === season && (g.type || 'reg') === 'reg'); if (!gs.length) return null;
  const w = Math.min(...gs.map(g => g.week)), wk = gs.filter(g => g.week === w);
  const ko = g => { const k = kickoffOf(g); return k ? +new Date(k) || 9e15 : 9e15; };
  return wk.sort((a, b) => ko(a) - ko(b) || String(a.id).localeCompare(String(b.id)))[0];
}
export const isOpener = g => !!g && (g.type || 'reg') === 'reg' && +g.week === 0 && !played(g) && (!tiered(g.season) || isUU(g));   // only games that take bets
// A limited-time boost the commissioner starts and stops (Commissioner Tools > Sportsbook), e.g. the Holiday Bet Bonus:
// league.promo = { name, mult: 1.5, from, to } (ms). It covers every bet on a game (singles, and parlays made only of game
// lines, on any number of games), never season-long bets. firestore.rules checks the same window and rate from the league doc.
export const promoOn = (now = Date.now()) => { const p = D.league.promo; return p && +p.mult > 1 && now >= +p.from && now < +p.to ? p : null; };
const gameLegs = legs => legs.length > 0 && legs.every(l => l.gameId && GAME_MARKETS.includes(l.market));
// The rate a game bet gets once a running promo is counted (boosts never stack: the higher one applies).
export const withPromo = (rate = 1) => Math.max(rate || 1, promoOn()?.mult || 1);
export const boostPct = rate => Math.round(((rate || 1) - 1) * 100);
export function boostFor(legs) {
  const P = promoOn(), own = gameBoost(legs);
  return P && gameLegs(legs) && P.mult > (own || 1) ? P.mult : own;
}
function gameBoost(legs) {
  const id = legs.length && legs[0].gameId; if (!id) return null;
  if (!legs.every(l => l.gameId === id && GAME_MARKETS.includes(l.market))) return null;
  if (legs.every(l => l.market === 'ml') && isOpener(D.games.find(g => g.id === id))) return OPENER_BOOST;
  return boostRate(id);
}
// Midnight Central at the start of a moment's day, and the end of a YYYY-MM-DD day (for promo dates).
export const ctDayStart = ms => { const d = new Date(ms + ctOffset(ms)); return ctToMs(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 0, 0); };
export const ctDayEnd = ymd => { const [y, m, d] = String(ymd).split('-').map(Number); return y && m && d ? ctToMs(y, m - 1, d + 1, 0, 0) : 0; };
export const promoLast = p => new Date(+p.to - 1).toLocaleDateString('en-US', { timeZone: CT_TZ, month: 'short', day: 'numeric' });
// Game bets placed earlier on the day a promo started, before it was switched on: they can be brought up to its rate.
// A won bet's payout is refigured; anything already boosted higher, canceled, voided or cashed out is left alone.
export function promoBackOps(p = D.league.promo) {
  if (!p) return [];
  const a = ctDayStart(+p.from);
  return D.wagers.filter(w => w.season === D.league.season && !w.deleted && ['open', 'won', 'lost', 'push'].includes(w.status) && (w.ts || 0) >= a && w.ts < +p.from
      && (w.boost || 1) < p.mult && gameLegs(w.market === 'parlay' ? w.legs || [] : [w]))
    .map(w => ({ op: 'set', col: 'wagers', id: w.id, data: { boost: p.mult, promo: p.name, ...(w.status === 'won' ? { payout: winProfit({ ...w, boost: p.mult, legs: (w.legs || []).filter(l => l.result !== 'push' && l.result !== 'void') }) } : {}) } }));
}
// Profit a bet pays if it wins, including any boost.
export function winProfit(w) { return boosted(w.market === 'parlay' ? parlayProfit(w.stake, w.legs || []) : profit(w.stake, w.odds), w); }
export const profit = (stake, odds) => Math.round(odds > 0 ? stake * odds / 100 : stake * 100 / Math.abs(odds));
export function grade(w, g) {
  const hs = +g.homeScore, as = +g.awayScore;
  let edge;
  if (w.market === 'ml') edge = w.pick === 'home' ? hs - as : as - hs;
  else if (w.market === 'spread') { const m = hs - as + w.line; edge = w.pick === 'home' ? m : -m; }
  else { const pts = w.market === 'tth' ? hs : w.market === 'tta' ? as : hs + as, t = pts - w.line; edge = w.pick === 'over' ? t : -t; }
  return edge > 0 ? 'won' : edge < 0 ? 'lost' : 'push';
}
export function settleOps(gameIds) {
  const ids = new Set(gameIds), ops = [];
  D.wagers.filter(w => w.status === 'open' && ids.has(w.gameId)).forEach(w => {
    const g = D.games.find(x => x.id === w.gameId); if (!g || !played(g)) return;
    const st = g.forfeit ? 'void' : grade(w, g), payout = st === 'won' ? boosted(profit(w.stake, w.odds), w) : st === 'lost' ? -w.stake : 0;
    ops.push({ op: 'set', col: 'wagers', id: w.id, data: { status: st, payout, settledAt: Date.now() } });
  });
  D.wagers.filter(w => w.status === 'open' && w.market === 'wins').forEach(w => {
    const st = winsResult(w, w.season); if (st === 'open') return;
    ops.push({ op: 'set', col: 'wagers', id: w.id, data: { status: st, payout: st === 'won' ? profit(w.stake, w.odds) : -w.stake, settledAt: Date.now() } });
  });
  return ops.concat(titleOutOps(), parlayOps());
}
/* ---- Teams that can no longer win the League Champion title: everyone outside a scheduled title game, or a team
   mathematically eliminated from its title-game race (exact clinching math, so "very unlikely" never counts). ---- */
export function titleOut(season = D.league.season) {
  const out = new Set(), ids = leagueTeams().map(t => t.id);
  if (tiered(season)) return out;   // League Champion bets close when the postseason starts
  const ccg = D.games.find(g => g.season === season && g.type === 'ccg' && g.home && g.away);
  if (ccg) { ids.forEach(id => { if (id !== ccg.home && id !== ccg.away) out.add(id); }); return out; }
  clinchScenarios(season).forEach(d => (d.teams || []).forEach(t => { if (t.status === 'eliminated') out.add(t.id); }));
  // Every regular-season game is in and no title game yet: only teams the clinch math still has alive remain.
  return out;
}
// Open title bets on those teams close as losses right away.
export function titleOutOps() {
  const memo = {}, outOf = s => memo[s] || (memo[s] = titleOut(s));
  return D.wagers.filter(w => w.market === 'future' && w.status === 'open' && !w.deleted && outOf(w.season).has(w.pick))
    .map(w => ({ op: 'set', col: 'wagers', id: w.id, data: { status: 'lost', payout: -w.stake, settledAt: Date.now() } }));
}
/* ---- Parlays: 2-6 legs, one per game. Any loss loses; pushes/voids drop out; pays when all legs are final. ---- */
export const MAX_LEGS = 6;
export const decOf = o => o > 0 ? 1 + o / 100 : 1 + 100 / -o;
export const amerOf = d => d >= 2 ? Math.round((d - 1) * 100) : -Math.round(100 / (d - 1));
export const parlayOdds = legs => amerOf(legs.reduce((p, l) => p * decOf(l.odds), 1));
export const parlayProfit = (stake, legs) => Math.round(stake * (legs.reduce((p, l) => p * decOf(l.odds), 1) - 1));
function evalParlay(w) {
  const legs = (w.legs || []).map(l => {
    if (l.market === 'wins') return { ...l, result: winsResult(l, w.season) };
    if (l.market === 'future') {
      const ccg = D.games.find(g => g.season === w.season && g.type === 'ccg' && played(g));
      if (ccg) return { ...l, result: (+ccg.homeScore > +ccg.awayScore ? ccg.home : ccg.away) === l.pick ? 'won' : 'lost' };
      if (D.history.some(h => h.season === w.season)) return { ...l, result: 'void' };
      return { ...l, result: titleOut(w.season).has(l.pick) ? 'lost' : 'open' };
    }
    const g = D.games.find(x => x.id === l.gameId);
    return { ...l, result: !g ? 'void' : !played(g) ? 'open' : g.forfeit ? 'void' : grade(l, g) };
  });
  let status = 'open', payout = 0;
  if (legs.some(l => l.result === 'lost')) { status = 'lost'; payout = -w.stake; }
  else if (legs.every(l => l.result !== 'open')) {
    const won = legs.filter(l => l.result === 'won');
    if (won.length) { status = 'won'; payout = boosted(parlayProfit(w.stake, won), w); } else status = 'push';
  }
  return { legs, status, payout };
}
/* ---- Cash out: once more than half of a parlay's legs have won (and none lost), the bettor can take the stake back
   plus 75% of what the winning legs alone would have paid, at the odds locked in when the bet was placed.
   Current lines never enter into it, so there is no way to profit from line movement. ---- */
export const CASHOUT_SHARE = 0.75;
export function cashOutValue(w) {
  if (!w || w.market !== 'parlay' || w.status !== 'open' || !D.league.bettingOpen) return null;   // no cashing out while betting is locked
  const legs = w.legs || [], won = legs.filter(l => l.result === 'won');
  // No cashing out while a remaining leg's game is locked (in progress).
  if (legs.some(l => (!l.result || l.result === 'open') && l.gameId && (D.games.find(g => g.id === l.gameId) || {}).locked)) return null;
  if (legs.some(l => l.result === 'lost') || won.length * 2 <= legs.length || !legs.some(l => !l.result || l.result === 'open')) return null;
  const profit = Math.floor(w.stake * (won.reduce((p, l) => p * decOf(l.odds), 1) - 1) * CASHOUT_SHARE);
  return { profit, total: w.stake + profit, won: won.length, legs: legs.length };
}
export function parlayOps(regrade = false) {
  return D.wagers.filter(w => w.market === 'parlay' && (regrade ? w.status !== 'void' && w.status !== 'cashed' : w.status === 'open')).map(w => {
    const r = evalParlay(w);
    const same = r.status === w.status && r.payout === (w.payout || 0) && r.legs.every((l, i) => l.result === (w.legs[i] || {}).result);
    return same ? null : { op: 'set', col: 'wagers', id: w.id, data: { status: r.status, payout: r.payout, legs: r.legs, ...(r.status !== w.status && r.status !== 'open' ? { settledAt: Date.now() } : {}) } };
  }).filter(Boolean);
}
// Relief: a coach who is completely out (exactly 0 Crackers and nothing in play) gets RELIEF at each
// advance. It isn't winnings, so it adds to the balance but never to net / P&L. Resets with the season.
export const RELIEF = 25;
export const reliefOf = (uid, season = D.league.season) => { const R = D.league.relief; return R && R.season === season && R.u && R.u[uid] ? R.u[uid] : { amt: 0, n: 0 }; };
// ---------- Accolades and the Cracker Pass ----------
// Accolades are earned from games and bets. Each pays Crackers twice over: into the betting balance (spendable, can be
// lost) and onto the season's Cracker Pass (progress that only goes up). The pass unlocks the season's artifacts
// automatically at each level. Everything is worked out from scores, lines, polls, votes, bets, picks and awards the
// site already loads: nothing is stored, so it can't drift. The commissioner can change any value
// (league.accVals[key]) and names each season's artifacts (league.artifacts[season] = { title, list: [{ n, i }] }).
export const ACCOLADES = [
  { k: 'win', i: '🏈', n: 'League win', d: 'Beat another league coach', v: 100, who: 'coach' },
  { k: 'rivalry', i: '🔔', n: 'Rivalry win', d: 'Beat another coach in a rivalry game (on top of League win)', v: 150, who: 'coach' },
  { k: 'upset', i: '🐶', n: 'Upset', d: 'Won as the underdog on the line', v: 100, who: 'coach' },
  { k: 'ranked', i: '🎯', n: 'Giant slayer', d: "Beat a team in that week's Top 25", v: 100, who: 'coach' },
  { k: 'blowout', i: '💥', n: 'Blowout', d: 'Won by 28 or more', v: 50, who: 'coach' },
  { k: 'shutout', i: '🧱', n: 'Shutout', d: 'Held the opponent to 0', v: 150, who: 'coach' },
  { k: 'hang50', i: '🔥', n: 'Hang 50', d: 'Scored 50 or more', v: 50, who: 'coach' },
  { k: 'streak', i: '📈', n: 'Hot streak', d: 'Every 3 wins in a row', v: 150, who: 'coach' },
  { k: 'gotw', i: '⭐', n: 'Game of the Week win', d: 'Won the voted Game of the Week', v: 150, who: 'coach' },
  { k: 'potw', i: '⚡', n: 'Player of the Week', d: 'Your player was voted Player of the Week', v: 100, who: 'coach' },
  { k: 'bowl', i: '🥣', n: 'Bowl win', d: 'Won a bowl game', v: 250, who: 'coach' },
  { k: 'title', i: '🏟️', n: 'Title game', d: 'Played in a title game against another coach (league or conference title)', v: 400, who: 'coach' }, { k: 'cfpwin', i: '🎟️', n: 'Playoff win', d: 'Won a playoff game against another coach', v: 200, who: 'coach' },
  { k: 'tierchamp', i: '🥇', n: 'Tier Champion', d: 'Won your tier (conference)', v: 500, who: 'coach' },
  { k: 'champ', i: '🏆', n: 'League Champion', d: 'Won the league title', v: 1000, who: 'coach' },
  { k: 'coty', i: '🏅', n: 'Coach of the Year', d: 'Voted Coach of the Year', v: 500, who: 'coach' },
  { k: 'teamaward', i: '🎖️', n: 'Team award', d: 'Best offense, defense or special teams', v: 250, who: 'coach' },
  { k: 'mvp', i: '🌟', n: 'MVP', d: 'Your player was voted MVP', v: 400, who: 'coach' },
  { k: 'poy', i: '🦾', n: 'Player of the Year', d: 'Your player won Offensive or Defensive Player of the Year', v: 300, who: 'coach' },
  { k: 'bet', i: '✅', n: 'Winning bet', d: 'Won a single bet', v: 25, who: 'all' },
  { k: 'longshot', i: '🚀', n: 'Long shot', d: 'Won a single bet at +200 or longer', v: 75, who: 'all' },
  { k: 'parlay', i: '🧩', n: 'Parlay hit', d: 'Won a parlay', v: 100, who: 'all' },
  { k: 'bigparlay', i: '🎰', n: 'Big parlay', d: 'Won a parlay of 4+ legs (on top of Parlay hit)', v: 150, who: 'all' },
  { k: 'perfect', i: '💯', n: 'Perfect week', d: 'Won every bet in a week (3 or more)', v: 150, who: 'all' },
  { k: 'future', i: '🔮', n: 'Season bet cashed', d: 'Won a League Champion, Tier Champion or win total bet', v: 150, who: 'all' },
  { k: 'calledit', i: '📣', n: 'Called it', d: 'A preseason pick came true', v: 100, who: 'all' },
];
export const accVal = k => { const o = (D.league.accVals || {})[k], d = ACCOLADES.find(a => a.k === k); return o != null && o !== '' && !isNaN(+o) ? Math.max(0, Math.round(+o)) : d ? d.v : 0; };
let accCache = { key: '', out: {} };
// Every accolade one account earned in a season: { total, n, list: [{ k, i, n, v, at, ref, week }] }, oldest first.
// The pass began with this season: earlier seasons earn no accolades (and add nothing to old balances).
// Commissioner Tools saves the first season the pass was live; until then it's the current season.
export const passStart = () => +(D.league.passStart || D.league.season);
const NO_ACC = { total: 0, n: 0, list: [] };
export function accolades(uid, season = D.league.season) {
  if (+season < passStart()) return NO_ACC;
  const key = [D.games.length, D.wagers.length, D.history.length, D.picks.length, D.gotw.filter(v => !v.kind).length, D.users.length, JSON.stringify(D.league.accVals || {}), JSON.stringify(potwWins(season)), D.league.week, D.league.polls ? Object.keys(D.league.polls).length : 0,
    D.games.reduce((t, g) => t + (g.playedAt || 0), 0), D.wagers.reduce((t, w) => t + (w.settledAt || 0), 0)].join('|');
  if (accCache.key !== key) accCache = { key, out: {} };
  const ck = uid + '|' + season; if (accCache.out[ck]) return accCache.out[ck];
  const u = D.users.find(x => x.id === uid), list = [], add = (k, at, ref, week, note) => { const a = ACCOLADES.find(x => x.k === k), v = accVal(k); if (a && v) list.push({ k, i: a.i, n: a.n, v, at: at || 0, ref, week, note }); };
  const names = new Set([u && u.name, u && u.teamId && team(u.teamId).coach].filter(Boolean).map(x => canonCoach(x).toLowerCase()));
  const isMe = n => names.has(String(n || '').toLowerCase());
  // Games: only as a league coach
  if (u && u.teamId) {
    const order = g => g.week * 10 + (g.type === 'ccg' || g.type === 'cct' ? 8 : g.type === 'cfp' ? 8.5 + (+g.round || 0) * 0.1 : g.type === 'bowl' ? 9 : 0);
    let run = 0;
    // Only games against another coach earn game accolades.
    D.games.filter(g => g.season === season && played(g) && isUU(g) && (isMe(coachOf(g, 'home')) || isMe(coachOf(g, 'away')))).sort((a, b) => order(a) - order(b)).forEach(g => {
      const side = isMe(coachOf(g, 'home')) ? 'home' : 'away', op = side === 'home' ? 'away' : 'home', my = +g[side + 'Score'], th = +g[op + 'Score'], at = g.playedAt || 0, wk = g.week;
      if (g.type === 'ccg' || g.type === 'cct') add('title', at, g.id, wk);
      if (!(my > th)) { run = 0; return; }
      const oc = coachOf(g, op);
      if (oc && oc !== 'CPU') { add('win', at, g.id, wk); if (rivalryOf(g)) add('rivalry', at, g.id, wk, rivalryOf(g)); }
      if (!g.forfeit) {
        const l = g.lines; if (l && l.spread != null && (side === 'home' ? l.spread > 0 : l.spread < 0)) add('upset', at, g.id, wk);
        if (rankOf(g[op], season, g.week)) add('ranked', at, g.id, wk);
        if (my - th >= 28) add('blowout', at, g.id, wk);
        if (th === 0) add('shutout', at, g.id, wk);
        if (my >= 50) add('hang50', at, g.id, wk);
        const gt = (g.type || 'reg') === 'reg' ? gotwTally(season, g.week).game : null; if (gt && gt.id === g.id) add('gotw', at, g.id, wk);
      }
      if (g.type === 'bowl') add('bowl', at, g.id, wk);
      if (g.type === 'cfp') add('cfpwin', at, g.id, wk);
      if (g.type === 'ccg') add('champ', at, g.id, wk);
      run++; if (run % 3 === 0) add('streak', at, g.id, wk, `${run} straight`);
    });
    // Tiered seasons: Tier Champion and League Champion once they're settled (even when the deciding game was vs a CPU team).
    if (tiered(season)) { const oc = seasonOutcome(season); oc.tiers.forEach(x => { if (x.final && x.coach && isMe(x.coach)) add('tierchamp', 0, null, null, x.conf); }); if (oc.champ && oc.champ.final && isMe(oc.champ.coach)) add('champ', 0, null, null); }
    // Player of the Week: his team's player won the coaches' vote that week
    Object.entries(potwWins(season)).forEach(([wk, p]) => { if (p && p.team && D.games.some(g => g.season === season && g.week === +wk && ((g.home === p.team && isMe(coachOf(g, 'home'))) || (g.away === p.team && isMe(coachOf(g, 'away'))))))
      add('potw', (D.games.find(g => g.season === season && g.week === +wk && (g.home === p.team || g.away === p.team))?.playedAt) || 0, p.gameId || null, +wk, `${wkName(+wk, season)}: ${p.name}`); });
    const h = D.history.find(x => x.season === season);
    if (h) (h.awards || []).forEach(a => {
      const def = AWARD_DEFS.find(d => d.label === a.award); if (!def) return;
      if (def.type === 'coach' && isMe(canonCoach(a.winner))) add('coty', 0, null, null);
      const mineTeam = a.team && D.games.some(g => g.season === season && ((g.home === a.team && isMe(coachOf(g, 'home'))) || (g.away === a.team && isMe(coachOf(g, 'away')))));
      if (def.type === 'team' && mineTeam) add('teamaward', 0, null, null, a.award);
      if (def.type === 'player' && mineTeam) add(def.key === 'mvp' ? 'mvp' : 'poy', 0, null, null, `${a.award}: ${String(a.winner || '').replace(/,.*$/, '')}`);
    });
  }
  // Bets: anyone with an account
  const mine = D.wagers.filter(w => w.uid === uid && w.season === season && !w.deleted);
  mine.filter(w => w.status === 'won').forEach(w => {
    const at = w.settledAt || 0;
    if (w.market === 'parlay') { add('parlay', at, w.id, w.week); if ((w.legs || []).length >= 4) add('bigparlay', at, w.id, w.week); }
    else if (w.market === 'future' || w.market === 'wins' || w.market === 'tierfut') add('future', at, w.id, w.week);
    else { add('bet', at, w.id, w.week); if (+w.odds >= 200) add('longshot', at, w.id, w.week); }
  });
  const byWk = {}; mine.filter(w => ['won', 'lost', 'push', 'cashed'].includes(w.status) && w.market !== 'future' && w.market !== 'wins' && w.market !== 'tierfut').forEach(w => (byWk[w.week] = byWk[w.week] || []).push(w));
  Object.entries(byWk).forEach(([wk, ws]) => { if (ws.length >= 3 && ws.every(w => w.status === 'won')) add('perfect', Math.max(...ws.map(w => w.settledAt || 0)), null, +wk); });
  // Preseason picks that came true
  const ans = pickAnswers(season), pk = D.picks.find(p => p.season === season && p.uid === uid);
  if (ans && pk && pk.picks) PICK_DEFS.forEach(d => { const a = ans[d.key], m = pk.picks[d.key]; if (a && m && (d.type === 'coach' ? String(a).toLowerCase() === String(m).toLowerCase() : a === m)) add('calledit', 0, null, null, d.label); });
  list.sort((a, b) => (a.at || 9e15) - (b.at || 9e15));
  return (accCache.out[ck] = { total: list.reduce((t, x) => t + x.v, 0), n: list.length, list });
}
// Cracker Pass levels. A season with no names saved uses the default set.
// Spaced from real seasons: in 2028 most coaches finished between 700 and 2,000 accolade Crackers and the champion near
// 6,000. Early levels come quickly so everyone unlocks a few; the last ones take a title-level season.
export const ARTIFACT_TIERS = [300, 600, 1000, 1500, 2000, 2600, 3300, 4100, 5000, 6000];
// Tiered seasons (Season 5 on): coaches play about 7 games against other coaches instead of 9-11, so the early and
// middle levels sit closer together. The top level still takes a title-level season.
export const ARTIFACT_TIERS_TIERED = [250, 500, 800, 1200, 1700, 2300, 3000, 3800, 4800, 6000];
export const passTiers = (season = D.league.season) => tiered(season) ? ARTIFACT_TIERS_TIERED : ARTIFACT_TIERS;
export const DEFAULT_ARTIFACTS = { title: 'Relics of the Cracker Vault', tag: '', list: [
  { i: '🪙', n: 'The Saltine Token' }, { i: '⛓️', n: 'The First Down Chain' }, { i: '🎟️', n: 'The Golden Ticket' }, { i: '📒', n: "The Bookie's Ledger" },
  { i: '🏈', n: 'The Game Ball' }, { i: '💍', n: 'The Crackerjack Ring' }, { i: '🔥', n: 'The Bowl Season Torch' }, { i: '🛡️', n: 'The Conference Crest' },
  { i: '👑', n: 'The Saltine Crown' }, { i: '✨', n: 'The Original Cracker' }] };
// A season's pass: its theme (title + optional tagline) and its 10 artifacts (emoji, name, optional one-line story).
export function artifactSet(season = D.league.season) {
  const a = (D.league.artifacts || {})[season], d = DEFAULT_ARTIFACTS, li = k => (a && a.list && a.list[k]) || {};
  return { title: (a && a.title) || d.title, tag: (a && a.tag) || '', custom: !!a,
    list: passTiers(season).map((at, k) => ({ at, i: li(k).i || d.list[k].i, n: li(k).n || d.list[k].n, d: li(k).d || '' })) };
}
// { won: pass Crackers earned, acc: accolades, set, got: unlocked artifacts, next, toNext }
export function artifactPath(uid, season = D.league.season) {
  const acc = accolades(uid, season), won = acc.total, set = artifactSet(season), got = set.list.filter(x => won >= x.at), next = set.list.find(x => won < x.at) || null;
  return { won, acc, set, got, next, toNext: next ? next.at - won : 0 };
}
// Compact copy for the notification job: per account, accolade count, pass Crackers, level and that level's artifact.
export function accSnapshot(season = D.league.season) {
  const ids = new Set([...D.users.filter(u => u.teamId).map(u => u.id), ...D.wagers.filter(w => w.season === season).map(w => w.uid)]);
  const u = {}; ids.forEach(id => { const A = artifactPath(id, season); if (A.acc.n) u[id] = { n: A.acc.n, p: A.won, l: A.got.length, a: A.got.length ? A.got[A.got.length - 1].i + ' ' + A.got[A.got.length - 1].n : '' }; });
  return { season, u };
}
// One-time Cracker bonuses from the commissioners, each with its reason: league.bonuses = { [season]: [{ id, to: uid or
// 'all', amt, why, at }] }. They live on the league doc every page already reads, so they cost no extra reads.
export const bonusList = (season = D.league.season) => (((D.league.bonuses || {})[season]) || []).filter(b => b && b.id && +b.amt);
export const bonusesFor = (uid, season = D.league.season) => bonusList(season).filter(b => b.to === uid || b.to === 'all');
export function bankroll(uid, season = D.league.season) {
  const rl = reliefOf(uid, season), acc = accolades(uid, season).total;   // accolade Crackers are added to the balance, not to Net
  const bn = bonusesFor(uid, season), bonus = bn.reduce((t, x) => t + Math.round(+x.amt), 0);   // bonuses too
  const b = { balance: START_CREDITS + (rl.amt || 0) + acc + bonus, w: 0, l: 0, p: 0, net: 0, open: 0, risked: 0, n: 0, relief: rl.amt || 0, reliefN: rl.n || 0, acc, bonus, bonuses: bn };
  D.wagers.filter(x => x.uid === uid && x.season === season).forEach(x => {
    b.n++;
    if (x.status === 'open') { b.open += x.stake; b.balance -= x.stake; return; }
    if (x.status === 'void') return;
    b.risked += x.stake; b.net += x.payout || 0; b.balance += x.payout || 0;
    if (x.status === 'won' || x.status === 'cashed') b.w++; else if (x.status === 'lost') b.l++; else b.p++;
  });
  // Coach-vs-coach challenges: an accepted one holds its Crackers until the game is final, then the winner of the
  // game takes them. Nothing to settle by hand: it's worked out from the final score.
  b.held = 0; b.chW = 0; b.chL = 0; b.chNet = 0;
  // A challenge you sent holds its Crackers while it waits for an answer (until the game locks).
  (D.challenges || []).filter(c => !c.deleted && c.season === season && ((c.status === 'accepted' && (c.from === uid || c.to === uid))
    || (c.status === 'pending' && c.from === uid && canChallenge(D.games.find(g => g.id === c.gameId))))).forEach(c => {
    if (c.status === 'pending') { b.held += c.amount; b.open += c.amount; b.balance -= c.amount; return; }
    const r = challengeResult(c);
    if (!r) { b.held += c.amount; b.open += c.amount; b.balance -= c.amount; return; }
    if (r.winner === uid) { b.balance += c.amount; b.chNet += c.amount; b.chW++; } else { b.balance -= c.amount; b.chNet -= c.amount; b.chL++; }
  });
  return b;
}
/* ---- Coach-vs-coach challenges: one coach puts Crackers on their own game, the other accepts or declines ---- */
export const CHALLENGE_AMTS = [50, 100, 250, 500, 1000];
const liveCh = c => !c.deleted && (c.status === 'pending' || c.status === 'accepted');
// The challenge that counts for a game: an accepted one, or else the latest pending one.
export function challengeOf(gid) {
  const cs = (D.challenges || []).filter(c => c.gameId === gid && liveCh(c));
  return cs.find(c => c.status === 'accepted') || cs.sort((a, b) => (b.ts || 0) - (a.ts || 0))[0] || null;
}
export function challengeResult(c) {
  const g = c && D.games.find(x => x.id === c.gameId);
  if (!g || c.status !== 'accepted' || !played(g)) return null;
  const win = +g.homeScore > +g.awayScore ? g.home : g.away;
  return win === c.fromTeam ? { winner: c.from, loser: c.to } : { winner: c.to, loser: c.from };
}
// Can this game take a challenge right now? Both teams coached, not final, bets not locked, this season.
export function canChallenge(g) {
  return !!g && g.season === D.league.season && !played(g) && !g.locked && isUserTeam(team(g.home)) && isUserTeam(team(g.away)) && !!team(g.home).uid && !!team(g.away).uid;
}
export const challengesFor = uid => (D.challenges || []).filter(c => c.to === uid && c.status === 'pending' && !c.deleted && canChallenge(D.games.find(g => g.id === c.gameId)));
// League-champion futures: odds from the title simulation, with a bookmaker's margin.
export function futuresOdds(p) {
  if (!(p >= 0.004)) return null;
  const q = clamp(p * 1.15 + 0.01, 0.01, 0.97);
  if (q >= 0.5) return -Math.max(100, round5(100 * q / (1 - q)));
  const v = 100 * (1 - q) / q;
  return Math.max(100, v >= 1000 ? Math.round(v / 50) * 50 : v >= 300 ? Math.round(v / 10) * 10 : round5(v));
}
export function futuresPosted() { const L = D.league, F = L.futures; return DEMO || !!(F && F.season === L.season && F.open && F.odds); }
// Quick-check maps stored with every posted line, so the database rules can verify a bet in a couple of lookups:
// o = price by "market_pick", v = line by market. Only picks actually on the board get a key.
export function lineKeys(l) {
  if (!l) return {};
  const o = {}, v = {}, j = k => l[k] != null ? l[k] : -110;
  if (l.mlHome != null && l.mlAway != null) { o.ml_home = l.mlHome; o.ml_away = l.mlAway; }
  if (l.spread != null) { v.spread = l.spread; o.spread_home = j('spreadOddsHome'); o.spread_away = j('spreadOddsAway'); }
  if (l.total != null) { v.total = l.total; o.total_over = j('overOdds'); o.total_under = j('underOdds'); }
  if (l.ttHome != null) { v.tth = l.ttHome; o.tth_over = j('ttHomeOver'); o.tth_under = j('ttHomeUnder'); }
  if (l.ttAway != null) { v.tta = l.ttAway; o.tta_over = j('ttAwayOver'); o.tta_under = j('ttAwayUnder'); }
  return { o, v };
}
// Post lines for every unplayed game from `week` on (current + future weeks), plus League Champion futures.
// JSON with sorted keys: the database hands maps back in its own key order, so a plain compare always differs.
export const stableJSON = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(y => [y, x[y]])) : x);
export function boardOps(week, season = D.league.season) {
  const L = D.league;
  const ops = D.games.filter(g => g.season === season && g.week >= week && !played(g) && (!tiered(season) || isUU(g))).map(g => {
    const l = freshLine(g), data = { lines: l && { ...l, ...lineKeys(l), alt: altWanted(g, week) ? altLadder(l) : null } }, h = histPoint(g, l);
    if (h) data.hist = h;
    if (!h && stableJSON(data.lines) === stableJSON(g.lines)) return null;   // unchanged: no write, so no re-read on every open page
    return { op: 'set', col: 'games', id: g.id, data };
  }).filter(Boolean);
  if (season === L.season && week === L.week && L.phase === PHASES.REG) ops.push({ op: 'set', col: 'meta', id: 'league', data: { futures: futuresSnapshot(), winTotals: winTotalsSnapshot(), ...(tiered() ? { tierFutures: tierFuturesSnapshot() } : {}) } });
  return ops;
}
/* ---------- Kickoff times ---------- */
// Coaches in a user game propose up to 3 time slots; the other coach accepts one (or declines).
// Only this week's and next week's unplayed games can be scheduled. An accepted invite is the kickoff.
export const KICK_SLOTS = 3;
export function kickoffOf(g) {
  const a = (D.invites || []).filter(i => i.gameId === g.id && i.status === 'accepted').sort((x, y) => (y.respondedAt || 0) - (x.respondedAt || 0))[0];
  return a ? a.time : null;
}
export function kickoffInvite(g) { return (D.invites || []).filter(i => i.gameId === g.id && i.status === 'accepted').sort((x, y) => (y.respondedAt || 0) - (x.respondedAt || 0))[0] || null; }
export function canSchedule(g, L = D.league) {
  // Regular season: this week's and next week's games. Championship week: the title game.
  // Tiered seasons: conference title games in championship week, playoff and bowl games in the postseason (user vs user).
  const when = (L.phase === PHASES.REG && (g.type || 'reg') === 'reg' && (g.week === L.week || g.week === L.week + 1))
    || (L.phase === PHASES.CCG && (g.type === 'ccg' || g.type === 'cct') && (g.type === 'cct' || g.week === L.week))
    || (L.phase === PHASES.POST && (g.type === 'cfp' || g.type === 'bowl'));
  return !!g && when && g.season === L.season && !played(g) && isUserTeam(team(g.home)) && isUserTeam(team(g.away));
}
export const pendingInvites = g => (D.invites || []).filter(i => i.gameId === g.id && i.status === 'pending').sort((a, b) => b.ts - a.ts);
export function invitesFor(uid) {
  return (D.invites || []).filter(i => i.to === uid && i.status === 'pending' && (() => { const g = D.games.find(x => x.id === i.gameId); return g && canSchedule(g) && !kickoffOf(g); })());
}
// Kickoff windows: instead of an exact time, coaches can pick a day and part of the day ("Monday Night").
// A window is stored like any kickoff time (its start, so sorting and reminders still work), marked by its seconds:
// :11 Morning, :12 Afternoon, :13 Evening, :14 Night. Exact times picked on the site always have :00 seconds.
export const KICK_WINDOWS = [['morning', 'Morning', 9], ['afternoon', 'Afternoon', 13], ['evening', 'Evening', 17], ['night', 'Night', 20]];
export const kickWindow = ts => { const sec = Math.round((((+ts % 60000) + 60000) % 60000) / 1000); return KICK_WINDOWS[sec - 11] || null; };
export function windowTs(day, key) {   // day = 'YYYY-MM-DD' (local), key = 'night' etc.
  const k = KICK_WINDOWS.findIndex(w => w[0] === key); if (k < 0 || !day) return null;
  return new Date(`${day}T${String(KICK_WINDOWS[k][2]).padStart(2, '0')}:00:00`).getTime() + (11 + k) * 1000;
}
export function fmtKick(ts, short = false) {
  const w = kickWindow(ts);
  if (w) { const d = new Date(ts); return short ? `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${w[1]}` : `${d.toLocaleDateString('en-US', { weekday: 'long' })} ${w[1]} · ${fmtAdvance(ts).replace(/^\w+, /, '')}`; }
  const d = new Date(ts), t = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  if (short) return `${d.toLocaleDateString('en-US', { weekday: 'short' })} ${t}`;
  const tz = (d.toLocaleTimeString('en-US', { timeZoneName: 'short' }).split(' ').pop()) || '';
  return `${fmtAdvance(ts)} · ${t} ${tz}`;
}

/* ---------- Advance clock ----------
   Advances are a firm 3 days apart (a commissioner can extend one by up to 24 hours for extenuating circumstances). Each league holiday inside the window adds a day, and a day
   added that lands on another holiday adds one more (New Year's Eve and Day on a weekend: Friday night → Tuesday night). */
export const ADVANCE_DAYS = 3;
export const HOLIDAYS = ["Christmas Eve", "Christmas", "New Year's Eve", "New Year's Day", 'Easter', 'Thanksgiving', 'July 4th', 'Memorial Day', 'Labor Day', 'Super Bowl Sunday'];
const nthDow = (y, m, dow, n) => { const d = new Date(y, m, 1), off = (dow - d.getDay() + 7) % 7; return new Date(y, m, 1 + off + (n - 1) * 7); };
const lastDow = (y, m, dow) => { const d = new Date(y, m + 1, 0); d.setDate(d.getDate() - ((d.getDay() - dow + 7) % 7)); return d; };
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(y, mo - 1, da); }
// League holidays of a year as { 'YYYY-M-D': name } in local dates.
function holidaysOf(y) {
  const o = {}, put = (d, n) => { o[`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`] = n; };
  put(new Date(y, 11, 24), "Christmas Eve"); put(new Date(y, 11, 25), 'Christmas'); put(new Date(y, 11, 31), "New Year's Eve"); put(new Date(y, 0, 1), "New Year's Day");
  put(easter(y), 'Easter'); put(nthDow(y, 10, 4, 4), 'Thanksgiving'); put(new Date(y, 6, 4), 'July 4th'); put(lastDow(y, 4, 1), 'Memorial Day'); put(nthDow(y, 8, 1, 1), 'Labor Day');
  put(nthDow(y, 1, 0, 2), 'Super Bowl Sunday');   // the second Sunday of February since the 2022 season
  return o;
}
export const holidayOn = ts => { const d = new Date(ts); return holidaysOf(d.getFullYear())[`${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`] || null; };
// The advance due after `from`: 3 days, plus a day for every holiday day inside the window. Returns { at, holidays }.
export function advanceDue(from) {
  let at = from + ADVANCE_DAYS * 864e5; const hit = [];
  for (let day = new Date(from); ; ) {
    day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1);
    if (day.getTime() > at) break;
    const h = holidayOn(day.getTime()); if (h) { hit.push(h); at += 864e5; }
  }
  return { at, holidays: hit };
}
// Projected next advance (a date the commissioner set for this week wins; it's cleared by the next advance).
export function projectedAdvance(L = D.league) {
  if (!L || !L.advancedAt || (L.phase !== PHASES.REG && L.phase !== PHASES.CCG)) return null;
  if (L.advNext && L.advNext > L.advancedAt) return L.advNext;
  return advanceDue(L.advancedAt).at + (L.advExt || 0) * 36e5;
}
// e.g. "Mon, Nov. 14th" (date only; advances don't happen at a set time).
export function fmtAdvance(ts) {
  const d = new Date(ts), n = d.getDate(), mon = d.toLocaleDateString('en-US', { month: 'short' });
  const ord = n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
  return `${d.toLocaleDateString('en-US', { weekday: 'short' })}, ${mon}${mon === 'May' ? '' : '.'} ${n}${ord}`;
}

/* ---------- Win-chance history (for the game preview chart) ---------- */
// Every re-price appends a point when the home win chance moves; capped so the doc stays small.
function histPoint(g, l) {
  if (!l || l.pHome == null) return null;
  const old = Array.isArray(g.hist) ? g.hist : [], last = old[old.length - 1], p = Math.round(l.pHome * 1000) / 1000;
  if (last && Math.abs(last.p - p) < 0.0005 && last.s === l.spread) return null;
  return [...old, { t: Date.now(), p, s: l.spread, u: priceUpto(g) }].slice(-80);
}
// Points from matchup open to now (or kickoff). Weeks before the first saved point are rebuilt from the
// model as of each week, so every game has a chart even from before tracking started.
export function winHistory(g) {
  const s = g.season, saved = Array.isArray(g.hist) ? g.hist : [];
  const weeks = [...new Set(D.games.filter(x => x.season === s).map(x => x.week))].sort((a, b) => a - b);
  const endU = Math.min(priceUpto(g), saved.length ? saved[0].u : Infinity);
  const pts = [];
  const at = u => { const l = lineFrom(ratings(s, u), g); return l ? { p: l.pHome, s: l.spread } : null; };
  const open = at(weeks[0]);
  if (open) pts.push({ label: 'Open', sub: 'Matchup open (preseason)', ...open });
  weeks.filter(w => w < g.week && w + 1 < endU).forEach(w => { const v = at(w + 1); if (v) pts.push({ label: wkShort(w, s), sub: `After ${wkName(w, s)} results`, ...v }); });
  saved.forEach(h => pts.push({ label: fmtShort(h.t), sub: 'Re-priced ' + new Date(h.t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), p: h.p, s: h.s, t: h.t }));
  const cur = lineOf(g);
  if (cur && cur.pHome != null) {
    const last = pts[pts.length - 1], p = Math.round(cur.pHome * 1000) / 1000;
    if (!last || Math.abs(last.p - p) >= 0.0005) pts.push({ label: played(g) ? 'Kickoff' : 'Now', sub: played(g) ? 'Closing line' : 'Current line', p, s: cur.spread });
    else if (last) { last.label = played(g) ? 'Kickoff' : 'Now'; last.sub = (played(g) ? 'Closing line' : 'Current line') + (last.t ? ' · ' + last.sub : ''); }
  }
  return pts;
}
const fmtShort = ts => new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric' });

// Commissioner's browser fills in anything missing from the board (lines for upcoming games, futures odds).
// Bowl season is the week after the title game. Leagues that moved to the postseason before this existed stayed on the
// title-game week, so the commissioner's next load moves them on (and carries the postseason Top 25 with it).
export async function fixPostWeek() {
  const L = D.league; if (!isCommish() || L.phase !== PHASES.POST) return false;
  const c = D.games.find(g => g.season === L.season && g.type === 'ccg'); if (!c || L.week > c.week) return false;
  const P = L.polls || {}, from = `${L.season}_${c.week}`, to = `${L.season}_${c.week + 1}`;
  await put('meta', 'league', { week: c.week + 1, ...(P[from] && !P[to] ? { polls: { [to]: P[from] } } : {}) });
  return true;
}
export async function ensureFutures() {
  const L = D.league;
  try { await fixPostWeek(); } catch (e) { console.warn('postseason week', e); }
  // Close picks once the season has started, and keep a tally of them on the league doc (storylines and game pages
  // quote it, at no extra reads).
  if (isCommish() && L.prePicks && L.prePicks.season === L.season && ((L.prePicks.open && !picksOpen()) || (!L.prePicks.open && !L.prePicks.tally)))
    try { await put('meta', 'league', { prePicks: await closedPicks() }); } catch (e) { console.warn('picks close', e); }
  if (DEMO || !isCommish() || (L.phase !== PHASES.REG && L.phase !== PHASES.CCG)) return false;
  if (L.phase === PHASES.REG && !(L.gotw && L.gotw.season === L.season && L.gotw.week === L.week)) await put('meta', 'league', { gotw: { season: L.season, week: L.week, gameId: gotwTally(L.season, L.week).game?.id || '' } });
  // Title game first, on its own, so nothing below can hold it up.
  try { await postEarlyCcg(); } catch (e) { console.warn('early title game', e); }
  const missingLines = D.games.some(g => g.season === L.season && g.week >= L.week && !played(g) && (!tiered(L.season) || isUU(g)) && !(g.lines && g.lines.spread != null && g.lines.spreadOddsHome != null));
  const outOps = titleOutOps(); if (outOps.length) await batch(outOps.concat(parlayOps()));
  // Lines posted before the quick-check maps existed: add them (same prices and lines, nothing re-priced).
  const keyOps = D.games.filter(g => g.season === L.season && !played(g) && g.lines && g.lines.spread != null && !g.lines.o)
    .map(g => ({ op: 'set', col: 'games', id: g.id, data: { lines: lineKeys(g.lines) } }));
  if (keyOps.length) await batch(keyOps);
  // Title game already set (posted before this update): make sure League Champion bets are closed in the database too.
  if (titleSet(L.season) && L.futures && L.futures.open) await batch([{ op: 'set', col: 'meta', id: 'league', data: { futures: { ...L.futures, open: false } } }]);
  // Once the title game is set, League Champion futures stay closed on purpose: that's not "missing" odds, so don't
  // re-post every line on each visit.
  // This week's posted games that don't have alt spreads yet (posted before alt spreads existed): add the ladder for
  // the line already posted, leaving the main line alone.
  const altOps = D.games.filter(g => g.season === L.season && altWanted(g, L.week) && !played(g) && g.lines && g.lines.spread != null && g.lines.pHome != null && g.lines.o && !g.lines.alt)
    .map(g => ({ op: 'set', col: 'games', id: g.id, data: { lines: { alt: altLadder(g.lines) } } }));
  if (altOps.length && !missingLines) await batch(altOps);
  // A tiered season whose win totals were posted as the old empty board: post User Game Win Totals once (1 write).
  if (L.phase === PHASES.REG && tiered() && L.winTotals && L.winTotals.season === L.season && !L.winTotals.ut) { await put('meta', 'league', { winTotals: winTotalsSnapshot() }); if (!missingLines) return true; }
  if (!missingLines && (L.phase !== PHASES.REG || ((futuresPosted() || titleSet(L.season)) && winsPosted()))) return !!(outOps.length || altOps.length);
  await batch(boardOps(L.week)); return true;
}
export function friendlyError(e) {
  if (e && (e.code === 'permission-denied' || /permission/i.test(e.message || ''))) return 'The league database turned this bet down. Ask the commissioner to check the Firebase rules are up to date and to re-post lines on the Commissioner page (Betting tab).';
  return (e && e.message) || 'Something went wrong.';
}
export function futuresOpen() { const L = D.league; return L.phase === PHASES.REG && L.bettingOpen; }
// League Champion futures close for good once the title game matchup is set: from then on a moneyline on the title
// game is the same bet. (Win totals stay open until the regular season ends.)
export const titleSet = (s = D.league.season) => D.games.some(g => g.season === s && g.type === 'ccg');
export const champOpen = () => futuresOpen() && !titleSet();
export function futuresBoard() {
  const L = D.league; if (L.phase !== PHASES.REG) return [];
  const sim = simulate(L.season, nowUpto()), F = L.futures, posted = F && F.season === L.season && F.odds ? F.odds : null;
  const out = titleOut(L.season);
  return leagueTeams().map(t => ({ id: t.id, p: out.has(t.id) ? 0 : sim[t.id]?.titlePct || 0, odds: out.has(t.id) ? null : posted ? (posted[t.id] ?? null) : futuresOdds(sim[t.id]?.titlePct || 0), posted: !!posted, out: out.has(t.id) }))
    .sort((a, b) => b.p - a.p || a.id.localeCompare(b.id));
}
export function futuresSnapshot() {
  const L = D.league, sim = simulate(L.season, nowUpto()), odds = {};
  const out = titleOut(L.season);
  leagueTeams().forEach(t => odds[t.id] = out.has(t.id) ? null : futuresOdds(sim[t.id]?.titlePct || 0));
  return { season: L.season, week: L.week, open: !titleSet(L.season), odds };
}
/* ---- Season win totals (regular season wins). Line = the .5 mark closest to a 50/50 split in the simulation. ---- */
const winOdds = p => { const q = clamp(p + 0.0238, 0.03, 0.97); return q >= 0.5 ? -Math.max(100, round5(100 * q / (1 - q))) : Math.max(100, round5(100 * (1 - q) / q)); };
// Tiered seasons bet the "User Game Win Total": only regular-season games against other coaches count (conference,
// rivals and the Cracker Clash Series). Before the tiers, every regular-season game counted.
const wtGames = (season, tid) => D.games.filter(g => g.season === season && (g.type || 'reg') === 'reg' && (g.home === tid || g.away === tid) && (!tiered(season) || isUU(g)));
export const winsLabel = (season = D.league.season) => tiered(season) ? 'User Game Win Total' : 'Win Total';
// Chance of each number of MORE wins in the games left that count (exact, game by game, from the line model).
function wtDist(season, tid) {
  const R = ratings(season, nowUpto()); let dist = [1];
  wtGames(season, tid).filter(g => !played(g)).forEach(g => { const ph = R[g.home] && R[g.away] ? lineFrom(R, g).pHome : 0.5, p = g.home === tid ? ph : 1 - ph;
    const nd = new Array(dist.length + 1).fill(0); dist.forEach((v, k) => { nd[k] += v * (1 - p); nd[k + 1] += v * p; }); dist = nd; });
  return dist;
}
export function regWinsInfo(season, tid) {
  let w = 0, rem = 0;
  wtGames(season, tid).forEach(g => {
    if (!played(g)) { rem++; return; }
    if ((+g.homeScore > +g.awayScore ? g.home : g.away) === tid) w++;
  });
  return { w, rem };
}
// A team's win total comes off the board while one of its regular-season games is locked (being played).
export const winsLockedTeam = (id, s = D.league.season) => D.games.some(g => g.season === s && g.locked && !played(g) && (g.type || 'reg') === 'reg' && (g.home === id || g.away === id) && (!tiered(s) || isUU(g)));
export function winTotalsSnapshot() {
  if (tiered()) {   // User Game Win Totals: only games against other coaches
    const L = D.league, odds = {};
    leagueTeams().forEach(t => { const info = regWinsInfo(L.season, t.id);
      if (info.rem < 1 || winsLockedTeam(t.id)) { odds[t.id] = null; return; }
      const dist = wtDist(L.season, t.id); let best = null;
      for (let k = info.w; k < info.w + info.rem; k++) { const p = dist.slice(k + 1 - info.w).reduce((a, b) => a + b, 0); if (!best || Math.abs(p - 0.5) < Math.abs(best.p - 0.5)) best = { line: k + 0.5, p }; }
      odds[t.id] = best.p < 0.07 || best.p > 0.93 ? null : { line: best.line, over: winOdds(best.p), under: winOdds(1 - best.p) }; });
    return { season: L.season, week: L.week, odds, ut: true };
  }
  const L = D.league, sim = simulate(L.season, nowUpto()), odds = {};
  leagueTeams().forEach(t => {
    const o = sim[t.id], info = regWinsInfo(L.season, t.id);
    if (!o || info.rem < 1 || winsLockedTeam(t.id)) { odds[t.id] = null; return; }
    const n = o.dist.reduce((a, b) => a + b, 0) || 1;
    let best = null;
    for (let k = info.w; k < info.w + info.rem; k++) {
      const p = o.dist.slice(k + 1).reduce((a, b) => a + b, 0) / n;
      if (!best || Math.abs(p - 0.5) < Math.abs(best.p - 0.5)) best = { line: k + 0.5, p };
    }
    odds[t.id] = best.p < 0.07 || best.p > 0.93 ? null : { line: best.line, over: winOdds(best.p), under: winOdds(1 - best.p) };
  });
  return { season: L.season, week: L.week, odds };
}
// (A tiered season's lines carry ut: true. Ones posted before User Game Win Totals were an empty board.)
const wtPosted = W => !!(W && W.season === D.league.season && W.odds && (!tiered() || W.ut));
export function winsPosted() { return DEMO || wtPosted(D.league.winTotals); }
export function winsBoard() {
  const L = D.league; if (L.phase !== PHASES.REG) return [];
  const T = tiered(), sim = T ? null : simulate(L.season, nowUpto()), W = L.winTotals, posted = wtPosted(W) ? W.odds : null;
  const snap = posted ? null : winTotalsSnapshot().odds;
  const projOf = id => T ? regWinsInfo(L.season, id).w + wtDist(L.season, id).reduce((a, v, k) => a + v * k, 0) : sim[id]?.expW || 0;
  return leagueTeams().map(t => ({ id: t.id, proj: projOf(t.id), ...regWinsInfo(L.season, t.id), o: winsLockedTeam(t.id) ? null : posted ? (posted[t.id] || null) : snap[t.id] }))
    .sort((a, b) => b.proj - a.proj);
}
// Decided as soon as it's mathematically settled; otherwise at the end of the regular season.
export function winsResult(l, season) {
  const { w, rem } = regWinsInfo(season, l.team);
  const final = season < D.league.season || D.league.phase !== PHASES.REG;
  const over = w > l.line ? true : (w + rem < l.line ? false : (final ? w > l.line : null));
  if (over === null) return 'open';
  return (over === (l.pick === 'over')) ? 'won' : 'lost';
}
/* ---- Tier Champion futures (tiered seasons): one market per tier conference, won by the best-finishing coach in
   that tier (the Tier Champion rule), so a CPU team can never win it. league.tierFutures = { season, week, open,
   odds: { <conf>: { <teamId>: odds } } }; a bet is market 'tierfut' with conf + pick. */
export function tierFuturesSnapshot() {
  const L = D.league, sim = simulate(L.season, nowUpto()), odds = {};
  tierList().forEach(x => { const ids = leagueTeams().filter(t => t.conf === x.conf).map(t => t.id); odds[x.conf] = {}; const tot = ids.reduce((a, id) => a + (sim[id]?.tierPct || 0), 0) || 1; ids.forEach(id => { odds[x.conf][id] = futuresOdds((sim[id]?.tierPct || 0) / tot); }); });
  return { season: L.season, week: L.week, open: L.phase === PHASES.REG, odds };
}
export function tierFuturesBoard() {
  const L = D.league; if (L.phase !== PHASES.REG || !tiered()) return [];
  const sim = simulate(L.season, nowUpto()), F = L.tierFutures, posted = F && F.season === L.season && F.odds ? F.odds : null, snap = posted ? null : tierFuturesSnapshot().odds;
  return tierList().map(x => ({ ...x, rows: leagueTeams().filter(t => t.conf === x.conf).map(t => ({ id: t.id, p: sim[t.id]?.tierPct || 0, odds: (posted || snap)[x.conf]?.[t.id] ?? null, posted: !!posted })).sort((a, b) => b.p - a.p) }));
}
export function settleTierFuturesOps(season) {
  const oc = seasonOutcome(season);
  return D.wagers.filter(w => w.market === 'tierfut' && w.season === season && w.status === 'open').map(w => {
    const t = oc.tiers.find(x => x.conf === w.conf), st = !t || !t.teamId ? 'void' : w.pick === t.teamId ? 'won' : 'lost';
    return { op: 'set', col: 'wagers', id: w.id, data: { status: st, payout: st === 'won' ? profit(w.stake, w.odds) : st === 'lost' ? -w.stake : 0, settledAt: Date.now() } };
  });
}
export function settleFuturesOps(season, champId) {
  return D.wagers.filter(w => w.market === 'future' && w.season === season && w.status === 'open').map(w => {
    const st = !champId ? 'void' : w.pick === champId ? 'won' : 'lost';
    return { op: 'set', col: 'wagers', id: w.id, data: { status: st, payout: st === 'won' ? profit(w.stake, w.odds) : st === 'lost' ? -w.stake : 0, settledAt: Date.now() } };
  });
}
// When a bet was placed, in the viewer's own time zone (e.g. "Nov 12, 9:41 PM").
export const fmtTime = ts => ts ? new Date(ts).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '—';
// Short label for one parlay leg, using team abbreviations.
const ab = id => team(id).abbr || team(id).name;
export function legLabel(l) {
  if (l.market === 'wins') return `${ab(l.team)} ${l.pick === 'over' ? 'Over' : 'Under'} ${l.line} ${tiered(l.season || D.league.season) ? 'user ' : ''}wins`;
  if (l.market === 'future') return `${ab(l.pick)} to win title`;
  if (l.market === 'tierfut') return `${ab(l.pick)} ${l.conf} Tier Champion`;
  const g = D.games.find(x => x.id === l.gameId) || {}, side = l.pick === 'home' ? g.home : g.away;
  if (l.market === 'ml') return `${ab(side)} ML`;
  if (l.market === 'spread') return `${ab(side)} ${fmtLine(l.pick === 'home' ? l.line : -l.line)}${isAlt(l) ? ' (alt)' : ''}`;
  if (l.market === 'tth' || l.market === 'tta') return `${ab(l.market === 'tth' ? g.home : g.away)} ${l.pick === 'over' ? 'Over' : 'Under'} ${l.line} team total`;
  return `${l.pick === 'over' ? 'Over' : 'Under'} ${l.line} · ${ab(g.away)} @ ${ab(g.home)}`;
}
// Parlay legs as a tap-to-open dropdown. The closed row shows one status icon per leg.
// A parlay's legs with every finished one graded. A parlay stops being graded in the database once one leg loses, so its
// other legs would show as still waiting forever; here they're read from the final scores (display only, nothing is saved).
export const legResults = w => (w.legs || []).map(l => {
  if (l.result && l.result !== 'open') return l;
  if (l.market === 'wins') return { ...l, result: winsResult(l, w.season) };
  const g = l.gameId && D.games.find(x => x.id === l.gameId);
  return g && played(g) ? { ...l, result: g.forfeit ? 'void' : grade(l, g) } : l;
});
export function legsHtml(w) {
  if (w.market !== 'parlay') return '';
  const wk = l => { if (l.market === 'future') return 'Title'; if (l.market === 'wins') return 'Season'; const g = D.games.find(x => x.id === l.gameId); return !g ? 'Wk ?' : g.type === 'ccg' ? 'League Title' : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkShort(g.week, g.season); };
  const ic = r => r === 'won' ? '✅' : r === 'lost' ? '❌' : r === 'push' || r === 'void' ? '➖' : '⏳', legs = legResults(w);
  return `<details class="legs"><summary><span class="lgic">${legs.map(l => ic(l.result)).join('')}</span><span class="lgtx">${legs.length} legs</span></summary>
    <ul>${legs.map(l => `<li><span class="li">${ic(l.result)}</span><span class="lt">${esc(legLabel(l))} <span class="lw">${wk(l)}</span></span><span class="lo">${fmtOdds(l.odds)}</span></li>`).join('')}</ul></details>`;
}
export function wagerLabel(w) {
  if (w.market === 'wins') return `${team(w.team).name} ${w.pick === 'over' ? 'Over' : 'Under'} ${w.line} ${tiered(w.season) ? 'user game ' : ''}wins (${fmtOdds(w.odds)})`;
  if (w.market === 'parlay') return `${(w.legs || []).length}-leg parlay (${fmtOdds(w.odds)})`;
  if (w.market === 'future') return `${team(w.pick).name} to win Season ${seasonNum(w.season ?? D.league.season)} title (${fmtOdds(w.odds)})`;
  if (w.market === 'tierfut') return `${team(w.pick).name} to be ${w.conf} Tier Champion (${fmtOdds(w.odds)})`;
  const g = D.games.find(x => x.id === w.gameId) || {}, side = w.pick === 'home' ? g.home : g.away;
  if (w.market === 'ml') return `${team(side).name} ML ${fmtOdds(w.odds)}`;
  if (w.market === 'spread') return `${team(side).name} ${fmtLine(w.pick === 'home' ? w.line : -w.line)}${isAlt(w) ? ' alt' : ''} (${fmtOdds(w.odds)})`;
  if (w.market === 'tth' || w.market === 'tta') return `${team(w.market === 'tth' ? g.home : g.away).name} ${w.pick === 'over' ? 'Over' : 'Under'} ${w.line} team total (${fmtOdds(w.odds)})`;
  return `${w.pick === 'over' ? 'Over' : 'Under'} ${w.line} (${fmtOdds(w.odds)}) — ${team(g.away).abbr || team(g.away).name} @ ${team(g.home).abbr || team(g.home).name}`;
}

/* ---------------- Game of the Week ---------------- */
// The Game of the Week for a week is only decided once voting closes (when the league advances into that week).
export function gotwTally(season, week, { includeOpen = false } = {}) {
  const counts = {};
  if (!includeOpen && season === D.league.season && week > D.league.week) {
    D.gotw.filter(v => !v.kind && v.season === season && v.week === week).forEach(v => counts[v.gameId] = (counts[v.gameId] || 0) + 1);
    return { game: null, counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
  }
  D.gotw.filter(v => !v.kind && v.season === season && v.week === week).forEach(v => counts[v.gameId] = (counts[v.gameId] || 0) + 1);
  // Only regular-season user vs user games can be Game of the Week (never a CPU game; the title game is already the
  // featured game that week).
  const games = D.games.filter(g => g.season === season && g.week === week && counts[g.id] && (g.type || 'reg') === 'reg' && isUU(g));
  if (!games.length) return { game: null, counts, total: 0 };
  games.sort((a, b) => counts[b.id] - counts[a.id] || Math.abs(lineOf(a)?.spread ?? 99) - Math.abs(lineOf(b)?.spread ?? 99));
  return { game: games[0], counts, total: Object.values(counts).reduce((a, b) => a + b, 0) };
}

/* ---------------- Player of the Week ---------------- */
// Voted during week N for the best player of week N (as its games finish), in the same "gotw" collection with
// kind 'potw' (doc id p_season_week_uid), so it costs no extra reads. The ballot: the ONE top-rated player from each
// team that played that week, from the published player ratings (with the commissioner's fixes). A team shows up once
// its game's ratings are published; a tie on a team goes to the player listed first (the commissioner can re-rate).
export const potwKey = (tid, name) => tid + '|' + pkey(fixName(tid, name));
export function potwCandidates(season, week) {
  const out = [];
  // Only user vs user games count, and only once they're streamed and their player ratings are published.
  D.games.filter(g => g.season === season && g.week === week && ['reg', 'ccg', 'cct'].includes(g.type || 'reg') && isUU(g) && played(g) && !g.forfeit && !aiPending(g))
    .sort((a, b) => (a.playedAt || 0) - (b.playedAt || 0)).forEach(g => ['away', 'home'].forEach(side => {
      const p = ratedOf(g, side)[0], tid = g[side]; if (!p || !tid || !(+p.g > 0)) return;
      const name = fixName(tid, p.n), opp = side === 'home' ? g.away : g.home, won = (side === 'home') === (+g.homeScore > +g.awayScore);
      out.push({ key: tid + '|' + pkey(name), name, tid, pos: p.pos && p.pos !== '?' ? p.pos : '', unit: p.u || UNIT_OF[p.pos] || 'O', note: rateLine(p.g, opp, week, season), grade: +p.g || 0,
        gameId: g.id, opp, won, home: side === 'home', score: `${Math.max(+g.homeScore, +g.awayScore)}-${Math.min(+g.homeScore, +g.awayScore)}` });
    }));
  return out;
}
export function potwTally(season, week) {
  const votes = D.gotw.filter(v => v.kind === 'potw' && v.season === season && v.week === week), counts = {}, named = {};
  votes.forEach(v => { counts[v.pick] = (counts[v.pick] || 0) + 1; named[v.pick] = { name: v.name, tid: v.team }; });
  const cands = potwCandidates(season, week), grade = k => cands.find(c => c.key === k)?.grade || 0;
  // A write-in shows its latest spelling; a listed player shows the write-up's.
  Object.keys(named).forEach(k => { const c = cands.find(x => x.key === k); if (c) named[k] = { name: c.name, tid: c.tid }; });
  const keys = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || grade(b) - grade(a));
  const top = keys[0] ? { key: keys[0], ...named[keys[0]], ...(cands.find(c => c.key === keys[0]) || {}), votes: counts[keys[0]] } : null;
  return { counts, total: votes.length, top, named };
}

// The decided winner, frozen onto the league doc when voting closes (at the advance out of that week).
export function potwResult(season, week) {
  const t = potwTally(season, week).top; if (!t || !t.name) return null;
  return { season, week, key: t.key, name: t.name, team: t.tid || '', teamName: t.tid ? team(t.tid).name : '', pos: t.pos || '', line: t.note || '', grade: t.grade || 0, gameId: t.gameId || '', votes: t.votes || 0 };
}
// Every Player of the Week winner of a season: { week: result }, frozen at each advance (league.potwBy), plus the
// latest one if it was frozen before winners were kept by week.
export function potwWins(season) {
  const L = D.league, out = { ...((L.potwBy || {})[season] || {}) };
  if (L.potw && L.potw.season === season && L.potw.week != null && !out[L.potw.week]) out[L.potw.week] = L.potw;
  return out;
}
// Player of the Week voting (changed Dec 18, 2026): coaches vote on LAST week's players during the following week
// (Week 1's players during Week 2), so every broadcast is rated before the ballot closes. Voting closes when the
// league advances; the title-week players are voted on during the Postseason and close at Finalize.
// A week whose winner is already frozen isn't reopened: in the week this changed, last week's vote had already closed
// under the old schedule, so that week has no vote and the next one picks up the votes already cast.
export const potwWeek = () => { const L = D.league; if (!((L.phase === PHASES.REG || L.phase === PHASES.CCG || L.phase === PHASES.POST) && L.week >= 1)) return null;
  const w = L.week - 1; return ((L.potwBy || {})[L.season] || {})[w] ? null : w; };
// The latest decided winner: the frozen one, or (before the league doc has it) last week's closed tally.
export function potwLast() {
  const L = D.league, s = L.season, P = L.potw;
  if (P && P.season === s && P.name) return P;
  const w = potwWeek(); return w != null && w >= 1 ? potwResult(s, w - 1) : null;
}

/* ---------------- Coaches ---------------- */
export function coachStats() {
  const C = {};
  const get = n => C[n] || (C[n] = { name: n, w: 0, l: 0, pf: 0, pa: 0, titles: 0, seasons: new Set(), vs: {} });
  D.games.filter(g => played(g) && isUU(g)).forEach(g => {
    const hc = coachOf(g, 'home'), ac = coachOf(g, 'away');
    const hw = +g.homeScore > +g.awayScore;
    [[hc, ac, hw, +g.homeScore, +g.awayScore, g.home], [ac, hc, !hw, +g.awayScore, +g.homeScore, g.away]].forEach(([me, op, won, f, a]) => {
      if (!me || me.toUpperCase() === 'CPU') return;
      const c = get(me); c.seasons.add(g.season); if (!g.forfeit) { c.pf += f; c.pa += a; } won ? c.w++ : c.l++;
      if (op && op.toUpperCase() !== 'CPU') { const v = c.vs[op] || (c.vs[op] = { w: 0, l: 0 }); won ? v.w++ : v.l++; }
    });
  });
  D.history.forEach(h => { if (h.champCoach && h.champCoach.toUpperCase() !== 'CPU') { const c = get(h.champCoach); c.titles++; c.seasons.add(h.season); } if (h.runnerCoach && h.runnerCoach.toUpperCase() !== 'CPU') get(h.runnerCoach).seasons.add(h.season); });
  return C;
}

// One coach's career, season by season (from the coach recorded on each game, so team changes are tracked).
export function coachSeasons(name) {
  const key = String(name || '').toLowerCase(), by = {};
  D.games.filter(played).forEach(g => ['home', 'away'].forEach(side => {
    if (String(coachOf(g, side)).toLowerCase() !== key) return;
    const tid = g[side], op = side === 'home' ? 'away' : 'home', won = side === 'home' ? +g.homeScore > +g.awayScore : +g.awayScore > +g.homeScore;
    const s = by[g.season] || (by[g.season] = { season: g.season, teams: {}, w: 0, l: 0, pf: 0, pa: 0, gp: 0, uw: 0, ul: 0, ccg: null });
    s.teams[tid] = (s.teams[tid] || 0) + 1; won ? s.w++ : s.l++;
    if (!g.forfeit) { s.pf += +g[side + 'Score']; s.pa += +g[op + 'Score']; s.gp++; }
    const oc = coachOf(g, op); if (oc && oc.toUpperCase() !== 'CPU') won ? s.uw++ : s.ul++;
    if (g.type === 'ccg') s.ccg = { g, won };
  }));
  D.history.forEach(h => {
    const role = String(h.champCoach || '').toLowerCase() === key ? 'champ' : String(h.runnerCoach || '').toLowerCase() === key ? 'runner' : null;
    if (!role) return;
    const s = by[h.season] || (by[h.season] = { season: h.season, teams: {}, w: 0, l: 0, pf: 0, pa: 0, gp: 0, uw: 0, ul: 0, ccg: null });
    s.finish = role; const tid = role === 'champ' ? h.champTeam : h.runnerTeam; if (tid && !Object.keys(s.teams).length) s.teams[tid] = 1;
  });
  return Object.values(by).map(s => {
    const teams = Object.entries(s.teams).sort((a, b) => b[1] - a[1]).map(x => x[0]);
    const finish = s.finish || (s.ccg ? (s.ccg.won ? 'champ' : 'runner') : null);
    return { ...s, teams, team: teams[0] || '', finish };
  }).sort((a, b) => a.season - b.season);
}
// Final placement of every coach in a season: champion 1st, runner-up 2nd, then everyone else by regular-season
// win %, wins, head-to-head between the two coaches, then point differential. Works for the current season too (live order).
export function seasonPlaces(season) {
  return cached(`places|${season}|${D.games.filter(g => g.season === season && played(g)).length}|${D.history.length}`, () => {
    const by = {}, h2h = {}, h = D.history.find(x => x.season === season), ccg = D.games.find(g => g.season === season && g.type === 'ccg' && played(g));
    const key = n => String(n || '').toLowerCase(), cpu = n => !n || String(n).toUpperCase() === 'CPU';
    D.games.filter(g => g.season === season && played(g) && (g.type || 'reg') === 'reg').forEach(g => {
      const hc = coachOf(g, 'home'), ac = coachOf(g, 'away'), hw = +g.homeScore > +g.awayScore;
      [[hc, ac, hw, +g.homeScore - +g.awayScore], [ac, hc, !hw, +g.awayScore - +g.homeScore]].forEach(([me, op, won, diff]) => {
        if (cpu(me)) return;
        const r = by[key(me)] || (by[key(me)] = { name: me, w: 0, l: 0, pd: 0 }); won ? r.w++ : r.l++; if (!g.forfeit) r.pd += diff;
        if (!cpu(op) && won) h2h[key(me) + '|' + key(op)] = (h2h[key(me) + '|' + key(op)] || 0) + 1;
      });
    });
    let champ = h && h.champCoach, runner = h && h.runnerCoach;
    if (!champ && ccg) { const hw = +ccg.homeScore > +ccg.awayScore; champ = coachOf(ccg, hw ? 'home' : 'away'); runner = coachOf(ccg, hw ? 'away' : 'home'); }
    const pct = r => r.w + r.l ? r.w / (r.w + r.l) : 0, top = x => key(x.name) === key(champ) ? 0 : key(x.name) === key(runner) ? 1 : 2;
    const list = Object.values(by).sort((a, b) => top(a) - top(b) || pct(b) - pct(a) || b.w - a.w || ((h2h[key(b.name) + '|' + key(a.name)] || 0) - (h2h[key(a.name) + '|' + key(b.name)] || 0)) || b.pd - a.pd);
    const out = {}; list.forEach((r, i) => out[key(r.name)] = i + 1);
    return { places: out, n: list.length, final: !!(h || ccg) };
  });
}
export const ordinal = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
// Coaching stops: consecutive seasons at the same team merged, e.g. UAB 2026 → Purdue 2027–2028.
export function coachStops(seasons) {
  const out = [];
  seasons.forEach(s => s.teams.forEach(t => { const last = out[out.length - 1]; if (last && last.team === t && last.to === s.season - 1) last.to = s.season; else if (!(last && last.team === t && last.to === s.season)) out.push({ team: t, from: s.season, to: s.season }); }));
  return out;
}
// Link a Game of the Year award to the stored game: an explicit gameId wins; otherwise read the text
// ("2026 MAC Championship", "ECU @ APP", "Clay @ Chunky") and only link when exactly one game matches.
export function awardGame(h, a) {
  if (!a) return null;
  if (a.gameId) return D.games.find(g => g.id === a.gameId) || null;
  if (!/game of the year/i.test(a.award || '')) return null;
  const txt = String(a.winner || ''), sg = D.games.filter(g => g.season === h.season && played(g));
  if (/championship|title game|\bccg\b/i.test(txt)) return sg.find(g => g.type === 'ccg') || null;
  const m = txt.replace(/^\s*\d{4}\s+/, '').split(/\s+(?:@|at|vs\.?|v\.?)\s+/i); if (m.length !== 2) return null;
  const norm = x => x.trim().toLowerCase().replace(/[^a-z0-9 ]/g, '');
  const tm = x => { const n = norm(x); return D.teams.find(t => norm(t.abbr || '') === n || norm(t.name) === n || t.id === slug(x)); };
  const A = tm(m[0]), B = tm(m[1]);
  let hits = A && B ? sg.filter(g => g.away === A.id && g.home === B.id) : [];
  if (!hits.length && A && B) hits = sg.filter(g => (g.away === B.id && g.home === A.id));
  if (!hits.length) { const ca = norm(m[0]), cb = norm(m[1]); hits = sg.filter(g => norm(coachOf(g, 'away')) === ca && norm(coachOf(g, 'home')) === cb); }
  return hits.length === 1 ? hits[0] : null;
}

/* ---------------- Record Book ---------------- */
// All-time league records, worked out from games and bets already loaded (no extra reads).
// cut = { season, week } counts only what happened before that week (used to spot a record that was just broken).
// Every record keeps "higher is better" in v; a tie never takes a record away from whoever set it first.
export const RECORDS = [
  { k: 'pts', g: 'Games', i: '🔥', n: 'Most points in a game' },
  { k: 'margin', g: 'Games', i: '💥', n: 'Biggest win' },
  { k: 'combined', g: 'Games', i: '🎆', n: 'Highest-scoring game' },
  { k: 'title', g: 'Games', i: '🏆', n: 'Closest League Title game' },
  { k: 'streak', g: 'Coaches', i: '📈', n: 'Longest win streak' },
  { k: 'season', g: 'Coaches', i: '📅', n: 'Best season record' },
  { k: 'lwins', g: 'Coaches', i: '🏈', n: 'Most career wins' },
  { k: 'bank', g: 'Sportsbook', i: '💰', n: 'Best betting season' },
  { k: 'parlay', g: 'Sportsbook', i: '🧩', n: 'Biggest parlay hit' },
  { k: 'bigbet', g: 'Sportsbook', i: '💵', n: 'Biggest single-bet win' },
  { k: 'longshot', g: 'Sportsbook', i: '🚀', n: 'Longest odds to hit' },
];
let recCache = { key: '', out: {} };
const gOrder = g => g.season * 1000 + (g.type === 'ccg' ? 900 : g.type === 'bowl' ? 950 : +g.week || 0);
export function recordBook(cut) {
  const key = [D.games.length, D.wagers.length, D.history.length, D.users.length, D.games.reduce((t, g) => t + (g.playedAt || 0), 0), D.wagers.reduce((t, w) => t + (w.settledAt || 0), 0)].join('|');
  if (recCache.key !== key) recCache = { key, out: {} };
  const ck = cut ? cut.season + '-' + cut.week : 'all'; if (recCache.out[ck]) return recCache.out[ck];
  const before = (se, wk) => !cut || se < cut.season || (se === cut.season && (+wk || 0) < cut.week);
  // Only games between two coaches make the record book (CPU games count toward standings, not records).
  const games = D.games.filter(g => played(g) && isUU(g) && before(g.season, g.type === 'reg' ? g.week : 99)).sort((a, b) => gOrder(a) - gOrder(b));
  const R = {}, best = (k, v, rec) => { if (R[k] == null || v > R[k].v) R[k] = { k, v, ...rec }; };
  const when = g => `S${seasonNum(g.season)} · ${gWeek(g)}`, ab = id => team(id).abbr || team(id).name;
  const coachHref = c => c && c !== 'CPU' && D.users.some(u => u.name === c && u.teamId) ? '#coach/' + slug(c) : '';
  const who = (g, side) => { const c = coachOf(g, side); return c && c !== 'CPU' ? c : team(g[side]).name; };
  const score = g => { const hw = +g.homeScore > +g.awayScore, w = hw ? 'home' : 'away', l = hw ? 'away' : 'home'; return { w, l, ws: +g[w + 'Score'], ls: +g[l + 'Score'], txt: `${ab(g[w])} ${g[w + 'Score']}, ${ab(g[l])} ${g[l + 'Score']}` }; };
  games.filter(g => !g.forfeit).forEach(g => {
    const x = score(g), href = '#game/' + g.id;
    ['home', 'away'].forEach(side => best('pts', +g[side + 'Score'], { id: g.id + side, val: `${g[side + 'Score']}`, unit: 'points', who: who(g, side), team: g[side], sub: `${x.txt} · ${when(g)}`, href }));
    if (x.ws > x.ls) best('margin', x.ws - x.ls, { id: g.id, val: `+${x.ws - x.ls}`, unit: 'points', who: who(g, x.w), team: g[x.w], sub: `${x.txt} · ${when(g)}`, href });
    best('combined', x.ws + x.ls, { id: g.id, val: `${x.ws + x.ls}`, unit: 'total points', who: `${team(g.away).name} at ${team(g.home).name}`, sub: `${x.txt} · ${when(g)}`, href });
    if (g.type === 'ccg' && x.ws !== x.ls) best('title', -(x.ws - x.ls), { id: g.id, val: `${x.ws - x.ls}`, unit: x.ws - x.ls === 1 ? 'point' : 'points', who: `${who(g, x.w)} over ${who(g, x.l)}`, team: g[x.w], sub: `${x.txt} · ${when(g)}`, href });
  });
  // Seasons from History with no title game on file still count for the closest title game.
  D.history.filter(h => h.champScore != null && h.runnerScore != null && h.runnerTeam && before(h.season, 99) && !games.some(g => g.type === 'ccg' && g.season === h.season)).forEach(h => {
    const m = +h.champScore - +h.runnerScore; if (m > 0) best('title', -m, { id: 'h' + h.season, val: `${m}`, unit: m === 1 ? 'point' : 'points', who: `${h.champCoach || team(h.champTeam).name} over ${h.runnerCoach || team(h.runnerTeam).name}`, team: h.champTeam, sub: `${ab(h.champTeam)} ${h.champScore}, ${ab(h.runnerTeam)} ${h.runnerScore} · S${seasonNum(h.season)} · League Title`, href: '' });
  });
  // Coaches: streaks, seasons and career wins (league coaches only; forfeits count like the standings do).
  const by = {};
  games.forEach(g => ['home', 'away'].forEach(side => { const c = coachOf(g, side); if (!c || c === 'CPU') return; (by[c] = by[c] || []).push({ g, won: (+g[side + 'Score'] > +g[(side === 'home' ? 'away' : 'home') + 'Score']), t: g[side] }); }));
  Object.entries(by).forEach(([c, list]) => {
    let run = 0, start = null;
    list.forEach(x => { if (x.won) { if (!run) start = x.g; run++; best('streak', run, { id: c + start.id, val: `${run}`, unit: 'straight wins', who: c, team: x.t, sub: `${when(start)} → ${when(x.g)}`, href: coachHref(c), ends: x.g }); } else run = 0; });
    const seas = {}; list.forEach(x => { const o = seas[x.g.season] = seas[x.g.season] || { w: 0, l: 0, t: x.t, last: x.g }; x.won ? o.w++ : o.l++; o.last = x.g; });
    Object.entries(seas).forEach(([se, o]) => best('season', o.w * 100 - o.l, { id: c + se, val: `${o.w}-${o.l}`, unit: 'record', who: c, team: o.t, sub: `S${seasonNum(+se)} · ${team(o.t).name}`, href: coachHref(c) }));
    const w = list.filter(x => x.won).length, l = list.length - w;
    best('lwins', w * 1000 - l, { id: c, val: `${w}`, unit: 'wins', who: c, team: list[list.length - 1].t, sub: `${w}-${l} all-time`, href: coachHref(c) });
  });
  // Sportsbook: settled bets only.
  const nm = w => (D.users.find(u => u.id === w.uid) || {}).name || w.coach || '?';
  const bets = D.wagers.filter(w => w.status && w.status !== 'open' && w.status !== 'void' && before(w.season, w.week)).sort((a, b) => (a.settledAt || 0) - (b.settledAt || 0));
  const net = {}; bets.forEach(w => { const k = w.uid + '|' + w.season; net[k] = (net[k] || 0) + (w.payout || 0); });
  Object.entries(net).forEach(([k, v]) => { const [uid, se] = k.split('|'), u = D.users.find(x => x.id === uid) || {}; if (v > 0) best('bank', v, { id: k, val: `+${v.toLocaleString()}`, unit: 'Crackers', who: u.name || '?', sub: `Season ${seasonNum(+se)} net${+se === D.league.season ? ' so far' : ''}`, href: '' }); });
  bets.filter(w => w.status === 'won' || w.status === 'cashed').forEach(w => {
    const href = w.market === 'parlay' || !w.gameId ? '' : '#game/' + w.gameId, sub = `${wagerLabel(w)} · S${seasonNum(w.season)}${w.week != null && w.market !== 'parlay' ? ' · ' + wkName(w.week, w.season) : ''}`;
    if (w.market === 'parlay') best('parlay', w.payout || 0, { id: w.id, val: `+${(w.payout || 0).toLocaleString()}`, unit: 'Crackers', who: nm(w), sub, href });
    else best('bigbet', w.payout || 0, { id: w.id, val: `+${(w.payout || 0).toLocaleString()}`, unit: 'Crackers', who: nm(w), sub, href });
    if (w.status === 'won' && w.odds > 0) best('longshot', w.odds, { id: w.id, val: fmtOdds(w.odds), unit: 'odds', who: nm(w), sub: `${wagerLabel(w)} · won ${(w.payout || 0).toLocaleString()} · S${seasonNum(w.season)}`, href });
  });
  return (recCache.out[ck] = R);
}
// The most recent finished game between the same two teams before this one (either side at home).
export function lastMeeting(g) {
  const pair = [g.home, g.away].sort().join('|'), at = gOrder(g);
  return D.games.filter(x => x !== g && x.id !== g.id && played(x) && [x.home, x.away].sort().join('|') === pair && gOrder(x) < at).sort((a, b) => gOrder(b) - gOrder(a))[0] || null;
}
// Small copy of the records for the notification job: it announces a record when its value goes up.
export function recSnapshot() { const R = recordBook(), o = {}; RECORDS.forEach(r => { const x = R[r.k]; if (x) o[r.k] = { v: x.v, id: String(x.id), n: r.n, d: `${x.who} · ${x.val} ${x.unit}`, ...(x.sub ? { s: String(x.sub).replace(/\bS(\d+)\b/g, 'Season $1') } : {}) }; }); return o; }

/* ---------------- Storylines ---------------- */
/* ---------- AI game recaps (moments.json from the Game moments workflow; loaded by app.js) ---------- */
export const AI = { moms: null, loading: null };
// The Game moments bot (version 9, "ratings only"; this season's user-vs-user games). Its public results are in
// ai.json: a small static file from GitHub (no database reads), fetched once per visit and only re-downloaded when it
// changed. Loading it re-runs the model, because the broadcast scouting nudges team ratings a little (see ratings()).
export const AI_ON = true;
export function loadAI() {
  if (AI.moms) return Promise.resolve(AI.moms);
  return AI.loading ||= fetch('ai.json', { cache: 'no-cache' })
    .then(r => r.ok ? r.json() : null).catch(() => null).then(j => { AI.moms = j && j.games ? j : { games: {} }; clearCache(); return AI.moms; });
}
const aiHidden = (gid, k) => ((D.league.momHide || {})[gid] || []).includes(k);
// The commissioner's corrections for a game (saved on the game): any part he edited replaces the bot's. Only edits made
// for this version of the write-ups count (older ones had stat lines and timestamped plays, which are gone).
export const AI_VER = 9;
export const aiEditOf = g => (g && g.aiEdit && typeof g.aiEdit === 'object' && !Array.isArray(g.aiEdit) && g.aiEdit.v === AI_VER) ? g.aiEdit : null;
// The written recap for a final (the bot's, with the commissioner's edits on top), unless the commissioner hid it.
// Without text (no broadcast, or only players were entered) it can still carry the players.
// Nothing the bot writes is public until the commissioner publishes it (aiOk on the game), or, with automatic
// publishing on, until it passed every check (clean: at least two players rated per team and no name on both teams).
// The commissioner always sees it, so he can check it first.
// A publish only counts for the write-up he saw: once the bot redoes a game (new rec.at), it waits for him again.
// It also goes up once every league coach in the game has reviewed his players' names (see reviewSide), marked as not
// yet checked by the commissioner, unless he unpublished it (aiOk false).
export const aiByCommish = (g, rec) => !!g && !!rec && (g.aiOk === true && (g.aiPubAt == null || +g.aiPubAt >= (+rec.at || 0) * 1000 - 300000)
  || (!!D.league.momAuto && !!rec.clean && g.aiOk !== false));
export function coachesReviewed(g, rec) {
  if (!g || !rec) return false;
  const sides = [g.home, g.away].filter(tid => isUserTeam(team(tid)));
  return sides.length > 0 && sides.every(tid => { const T = D.teams.find(t => t.id === tid) || {}; return +((T.rosterRev || {})[g.id]) >= (+rec.at || 0) * 1000; });
}
export const aiPublished = (g, rec) => aiByCommish(g, rec) || (!!g && g.aiOk !== false && coachesReviewed(g, rec));
// Live because the coaches reviewed it, but the commissioner hasn't checked the ratings yet.
export const aiProvisional = g => { const rec = g && AI.moms?.games?.[g.id]; return !!rec && aiPublished(g, rec) && !aiByCommish(g, rec); };
export const aiLive = g => aiPublished(g, g && AI.moms?.games?.[g.id]);
export const aiPending = g => !!(g && AI.moms?.games?.[g.id]) && !aiLive(g);
const aiSeen = g => aiLive(g) || isCommish();
export const aiRecap = g => {
  if (!AI_ON || !g) return null;
  const rec = AI.moms?.games?.[g.id], e = aiEditOf(g);
  if (rec && !aiSeen(g)) return null;   // waiting for the commissioner (his edits go public with it)
  let r = (rec && !aiHidden(g.id, 'recap') && rec.r) || null;
  // Ratings only: the site shows nothing else the AI says about a game (no recap, notes or stats), just each player's rating.
  const pl = (e && Array.isArray(e.pl) ? e.pl : r?.pl || []).filter(p => p && p.n && (p.s === 'home' || p.s === 'away'));
  if (!r && !(e && Array.isArray(e.pl))) return null;
  // a position the team's coach confirmed on his roster wins over the AI's (and over older edits)
  return { pl: pl.map(p => { const n = fixName(g[p.s], p.n, g.season), rp = rosterPos(g[p.s], n, g.season), pos = rp || p.pos || '?';
    return { n, s: p.s, u: rp ? UNIT_OF[rp] || p.u || 'O' : p.u || UNIT_OF[p.pos] || 'O', pos, g: rateNum(p.g) }; }) };
};
// A rating as shown: one decimal, 1.0-10.0.
export const rateNum = v => { const x = +v; return x > 0 ? Math.round(Math.min(10, Math.max(1, x)) * 10) / 10 : 0; };
export const fmtRate = v => rateNum(v) ? rateNum(v).toFixed(1) : '–';
// "8.7 rating vs. UCF in Week 5": the only thing said about a player's game.
export const rateLine = (v, oppId, week, season = D.league.season) => `${fmtRate(v)} rating vs. ${team(oppId).abbr || team(oppId).name}${week != null ? ' in ' + wkName(week, season) : ''}`;
// A player's rating for one game (1-10) and its band: 8+ a standout, 5-7 solid, 4 or lower missed the mark.
export const rateBand = v => v >= 8 ? 'hi' : v > 0 && v <= 4.5 ? 'lo' : 'mid';
// One game's rated players for a side, best first.
export const ratedOf = (g, side) => (aiRecap(g)?.pl || []).filter(p => p.s === side).sort((a, b) => (+b.g || 0) - (+a.g || 0));
export const UNIT_OF = { QB: 'O', RB: 'O', FB: 'O', WR: 'O', TE: 'O', OL: 'O', DL: 'D', DE: 'D', DT: 'D', LB: 'D', CB: 'D', S: 'D', K: 'ST', P: 'ST' };
// How many points the final margin flattered the home team (garbage time, flukes), as judged from the broadcast.
const aiLuck = g => { const r = aiRecap(g), x = r && typeof r.lk === 'number' ? r.lk : 0; return clamp(x, -7, 7); };
// Players seen in a team's broadcasts this season (merged by first initial + last name), best first.
// "J.Smith Jr." -> ['j', 'smith']: the first initial and the last name, with Jr./Sr./II-V and periods set aside, so a
// suffix is never mistaken for a last name.
export const nameKey = n => { const w = String(n || '').toLowerCase().replace(/([a-z])\.(?=[a-z])/g, '$1. ').split(/\s+/).map(x => x.replace(/[.,]/g, '')).filter(Boolean);
  while (w.length > 1 && /^(jr|sr|ii|iii|iv|v)$/.test(w[w.length - 1])) w.pop(); return [w.length > 1 ? w[0][0] : '', w[w.length - 1] || '']; };
// A player's key: first initial + last name ("j smith"). Jr./Sr./II-V are left out, so "John Smith Jr." and
// "J.Smith Jr." are the same player and two different "... Jr." players never share a key.
const pkey = n => { const [fi, last] = nameKey(String(n).replace(/[^A-Za-z' .,-]/g, '')); return fi ? fi + ' ' + last : last; };
// Commissioner name fixes: league.pnames = { teamId: { "wrong full name (lowercase)": "Right Name" } }.
// A fix also covers the same player seen as "T. Coleman" or just "Coleman" (same last name and first initial).
// A coach's roster (team.roster, see rosterOf) works the same way and comes FIRST: a player his coach confirmed (as the
// AI wrote him, or corrected) keeps the coach's name, whatever the AI or an older fix says. Each season starts fresh:
// past seasons use the names saved for them (league.pnamesBy, team.rosterBy), archived when the next season is published.
export function fixName(tid, n, season = D.league.season) {
  n = String(n || '').trim(); if (!n) return n;
  const r = fixWith(rosterFixes(tid, season), n); if (r !== n) return r;
  if (rosterKnows(tid, n, season)) return n;   // confirmed as written
  const P = season === D.league.season ? D.league.pnames : (D.league.pnamesBy || {})[season];
  return fixWith((P || {})[tid], n);
}
function fixWith(F, n) {
  if (!F) return n;
  const lo = n.toLowerCase(); if (F[lo]) return F[lo];
  const [fi, last] = nameKey(n);
  for (const [orig, fixed] of Object.entries(F)) {
    if (!fixed) continue;
    const [ofi, olast] = nameKey(orig);
    if (olast === last && (!fi || ofi === fi)) return fixed;
  }
  return n;
}
// A team's roster for the AI, kept by its coach (and the commissioner): { key: { n, pos, num, x } }. key is the name
// as the AI first wrote it (lowercase) or "+<name>" for a player he added himself; x = "not on my team".
export const rosterOf = (tid, season = D.league.season) => { const T = D.teams.find(t => t.id === tid) || {}, r = season === D.league.season ? T.roster : (T.rosterBy || {})[season]; return r && typeof r === 'object' ? r : {}; };
const RFX = new Map();
function rosterFixes(tid, season = D.league.season) {
  const r = rosterOf(tid, season), k = JSON.stringify(r), ck = tid + '@' + season; if (RFX.get(ck)?.k === k) return RFX.get(ck).f;
  const f = {}; Object.entries(r).forEach(([key, v]) => { if (v && v.n && !v.x && !key.startsWith('+') && key !== v.n.toLowerCase()) f[key] = v.n; });
  RFX.set(ck, { k, f }); return f;
}
const rosterKnows = (tid, n, season) => { const k = pkey(n); return Object.values(rosterOf(tid, season)).some(v => v && v.n && !v.x && pkey(v.n) === k); };
// Injuries the coach marked on his roster: inj 'q' (questionable, for the week he set it), 'out' (until back, the week
// he's expected back, or until cleared) or 'season' (rest of this season). Old marks lapse on their own.
export const INJ_TXT = { q: 'Questionable', out: 'Out', season: 'Out for the season' };
export function injuryOf(v, week = D.league.week, season = D.league.season) {
  if (!v || !v.inj || v.x || !INJ_TXT[v.inj] || v.injS !== season) return null;
  if (v.inj === 'q' && v.injWk != null && week > v.injWk) return null;
  if (v.inj === 'out' && v.back != null && week >= v.back) return null;
  return v.inj;
}
export function injuries(tid, week = D.league.week, season = D.league.season) {
  const order = { season: 0, out: 1, q: 2 };
  return Object.values(rosterOf(tid)).map(v => ({ ...v, st: injuryOf(v, week, season) })).filter(v => v.st)
    .sort((a, b) => order[a.st] - order[b.st] || String(a.n).localeCompare(String(b.n)));
}
export const injText = v => v.st === 'out' && v.back ? `Out (back ${wkName(v.back)})` : INJ_TXT[v.st];
export const isOut = (tid, n) => { const k = pkey(n); return injuries(tid).some(v => (v.st === 'out' || v.st === 'season') && pkey(v.n) === k); };
export const rosterPos = (tid, n, season = D.league.season) => { const k = pkey(n); const v = Object.values(rosterOf(tid, season)).find(x => x && x.n && !x.x && pkey(x.n) === k); return v?.pos || ''; };
// A coach's per-game review: the AI's players for his side of each rated game (published or not; the names only, never
// the ratings), until he confirms them. team.rosterRev = { gameId: when he reviewed it }; a redo asks again.
export function reviewSide(g, tid) {
  const side = g.home === tid ? 'home' : g.away === tid ? 'away' : null, rec = AI.moms?.games?.[g.id], e = aiEditOf(g);
  if (!side || (!rec && !e)) return [];
  return ((e && Array.isArray(e.pl) ? e.pl : rec?.r?.pl) || []).filter(p => p && p.n && p.s === side).map(p => ({ raw: p.n, n: fixName(tid, p.n), pos: p.pos && p.pos !== '?' ? p.pos : '' }));
}
export function coachReviews(tid, season = D.league.season) {
  const T = D.teams.find(t => t.id === tid) || {}, rev = T.rosterRev && typeof T.rosterRev === 'object' ? T.rosterRev : {};
  return D.games.filter(g => g.season === season && (g.home === tid || g.away === tid) && played(g) && !g.forfeit && AI.moms?.games?.[g.id])
    .filter(g => !(+rev[g.id] >= (+AI.moms.games[g.id].at || 0) * 1000) && reviewSide(g, tid).length)
    .sort((a, b) => a.week - b.week || (a.playedAt || 0) - (b.playedAt || 0));
}
export const coachReviewed = (g, tid) => { const T = D.teams.find(t => t.id === tid) || {}, r = (T.rosterRev || {})[g.id], rec = AI.moms?.games?.[g.id]; return !!r && (!rec || +r >= (+rec.at || 0) * 1000); };
// Players the AI rated for a team (published ratings, with all name fixes) that its roster doesn't cover yet.
export function rosterNew(tid, season = D.league.season) {
  const r = rosterOf(tid), known = new Set();
  Object.entries(r).forEach(([key, v]) => { known.add(pkey(key.replace(/^\+/, ''))); if (v?.n) known.add(pkey(v.n)); });
  const out = {};
  D.games.filter(g => g.season === season && (g.home === tid || g.away === tid) && played(g) && !aiPending(g)).sort((a, b) => b.week - a.week).forEach(g =>
    (aiRecap(g)?.pl || []).filter(p => g[p.s] === tid).forEach(p => { const k = pkey(p.n); if (!known.has(k) && !out[k]) out[k] = { n: p.n, pos: p.pos && p.pos !== '?' ? p.pos : '', w: g.week, gid: g.id }; }));
  return Object.values(out);
}
// Swap any fixed names into a recap's text (full names as they were written).
export function fixText(t, tids) {
  let out = String(t || '');
  tids.forEach(tid => Object.entries((D.league.pnames || {})[tid] || {}).forEach(([orig, fixed]) => {
    if (!fixed || orig.split(/\s+/).length < 2) return;
    const rx = x => new RegExp('\\b' + x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'gi');
    out = out.replace(rx(orig), fixed);
    // a recap often uses the last name alone ("Shurk ran for one"): that follows the fix too
    const sfx = w => { while (w.length > 1 && /^(jr|sr|ii|iii|iv|v)\.?$/i.test(w[w.length - 1])) w.pop(); return w.pop(); };   // last name, not the suffix
    const lo = sfx(orig.split(/\s+/)), lf = sfx(String(fixed).trim().split(/\s+/));
    if (lo.length >= 4 && lo.toLowerCase() !== lf.toLowerCase()) out = out.replace(rx(lo), lf);
  }));
  return out;
}
export function teamPlayers(tid, season = D.league.season) {
  const by = {}, gs = D.games.filter(g => g.season === season && (g.home === tid || g.away === tid) && played(g)).sort((a, b) => b.week - a.week);
  gs.forEach(g => (aiRecap(g)?.pl || []).forEach(p0 => {
    if (g[p0.s] !== tid) return;
    const p = { ...p0, n: fixName(tid, p0.n, season) }, fixedName = p.n !== p0.n;
    const k = pkey(p.n), x = by[k] ||= { name: p.n, pos: {}, u: {}, games: 0, grades: [], lines: [] };
    const u = p.u || UNIT_OF[p.pos] || 'O'; x.u[u] = (x.u[u] || 0) + 1;
    if (fixedName) x.fixed = true;
    if (p.n.length > x.name.length && !x.fixed) x.name = p.n;
    if (fixedName) x.name = p.n;
    if (p.pos && p.pos !== '?') x.pos[p.pos] = (x.pos[p.pos] || 0) + 1;
    const opp = g[p0.s === 'home' ? 'away' : 'home'];
    x.games++; if (p.g) x.grades.push(+p.g); if (p.g && x.lines.length < 3) x.lines.push({ w: g.week, l: `${fmtRate(p.g)} rating vs. ${team(opp).abbr || team(opp).name}`, gid: g.id, g: +p.g, opp });
  }));
  // A player first seen by last name only ("Battles") joins the full-name entry ("Jim Battles") once one shows up,
  // as long as only one player on the team has that last name.
  const last = k => k.split(' ').pop();
  Object.keys(by).filter(k => !k.includes(' ')).forEach(k => {
    const full = Object.keys(by).filter(f => f.includes(' ') && last(f) === k);
    if (full.length !== 1) return;
    const x = by[k], y = by[full[0]];
    Object.entries(x.pos).forEach(([ps, n]) => y.pos[ps] = (y.pos[ps] || 0) + n);
    Object.entries(x.u).forEach(([u, n]) => y.u[u] = (y.u[u] || 0) + n);
    y.games += x.games; y.grades.push(...x.grades); y.lines = [...y.lines, ...x.lines].sort((a, b) => b.w - a.w).slice(0, 3);
    delete by[k];
  });
  return Object.values(by).map(x => ({ ...x, pos: Object.entries(x.pos).sort((a, b) => b[1] - a[1])[0]?.[0] || '', u: Object.entries(x.u).sort((a, b) => b[1] - a[1])[0]?.[0] || 'O', grade: x.grades.length ? x.grades.reduce((a, b) => a + b, 0) / x.grades.length : null }))
    .sort((a, b) => (b.grade ?? 0) * Math.min(b.games, 3) - (a.grade ?? 0) * Math.min(a.games, 3) || b.games - a.games);
}
// A team's best 3 offensive and 3 defensive players this season (from broadcasts and the commissioner's edits).
export function topPlayers(tid, season = D.league.season) {
  const ps = teamPlayers(tid, season);
  return { O: ps.filter(p => p.u === 'O').slice(0, 3), D: ps.filter(p => p.u === 'D').slice(0, 3) };
}
// The fullest name on record for a player on this team ("Battles" -> "Jim Battles"), for older recaps.
export function playerName(tid, season, n) {
  n = fixName(tid, n, season);
  const k = pkey(n), ps = teamPlayers(tid, season);
  const hit = ps.find(p => pkey(p.name) === k) || (!k.includes(' ') ? ps.find(p => pkey(p.name).split(' ').pop() === k) : null);
  return hit && hit.name.length > n.length ? hit.name : n;
}
// Scouting notes for a team from its most recent broadcasts: what's been working and where it struggles.
export function teamScouting(tid, season = D.league.season, n = 3) {
  return D.games.filter(g => g.season === season && (g.home === tid || g.away === tid) && played(g) && aiRecap(g)?.tn)
    .sort((a, b) => b.week - a.week).slice(0, n).map(g => ({ g, ...(aiRecap(g).tn[g.home === tid ? 'home' : 'away'] || {}) })).filter(x => x.good || x.bad);
}

export function storylines() {
  const L = D.league, s = L.season, out = [], pool = [];
  const lw = lastPlayedWeek(s);
  const poss = n => /s$/i.test(n) ? n + "'" : n + "'s";
  const name = id => { const t = team(id); return isUserTeam(t) ? `${poss(t.coach)} ${t.name}` : t.name; };
  // Wording picks: seeded by season and week, so the page reads the same all week and differently next week.
  const vr = rng(s * 131 + (L.week || 0) * 17 + 3), pk = a => a[Math.floor(vr() * a.length)];
  const nextOf = id => D.games.filter(g => g.season === s && !played(g) && (g.home === id || g.away === id)).sort((a, b) => a.week - b.week)[0];
  const nextTxt = id => { const n = nextOf(id); if (!n) return ''; const o = team(n.home === id ? n.away : n.home); return n.type === 'ccg' ? ' Next up: the title game.' : ` Next up: ${n.home === id ? o.name + ' at home' : 'a trip to ' + o.name} in ${wkOf(n)}.`; };
  const nextGames = D.games.filter(g => g.season === s && g.week === L.week && !played(g));
  const upNext = () => {
    const g = gotwTally(s, L.week).game || nextGames.filter(x => isUserTeam(team(x.home)) && isUserTeam(team(x.away))).sort((a, b) => Math.abs(lineOf(a)?.spread ?? 99) - Math.abs(lineOf(b)?.spread ?? 99))[0];
    if (!g) return null;
    const l = lineOf(g), fav = l.spread <= 0 ? g.home : g.away, isG = gotwTally(s, L.week).game === g;
    if (played(g)) {   // Game of the Week already played: tell how it went instead of previewing it
      const hs = +g.homeScore, as = +g.awayScore, hw = hs > as, w = hw ? g.home : g.away, lo = hw ? g.away : g.home;
      if (g.forfeit) return { href: '#game/' + g.id, tag: 'Game of the Week', title: `Week ${g.week}: ${team(w).name} wins by forfeit`, body: `${name(w)} took the forfeit win over ${name(lo)}.` };
      const ws = Math.max(hs, as), ls = Math.min(hs, as), m = hs - as + l.spread, tot = hs + as;
      const favCovered = l.spread <= 0 ? m > 0 : m < 0;
      const pts = Math.abs(l.spread), ptsTxt = `${pts}-point favorite`;
      const ats = l.spread === 0 ? '' : fav !== w ? ` ${team(fav).name} lost outright as a ${ptsTxt}.` : m === 0 ? ` ${team(fav).name} pushed at ${fmtLine(-pts)}.` : ` ${team(fav).name} ${favCovered ? 'covered' : "won but didn't cover"} ${fmtLine(-pts)}.`;
      const ou = tot === l.total ? ` The total pushed at ${l.total}.` : ` The ${tot > l.total ? 'over' : 'under'} (${l.total}) hit.`;
      const [now, past] = ws - ls <= 3 ? ['holds off', 'held off'] : ws - ls >= 21 ? ['rolls past', 'rolled past'] : ['beats', 'beat'];
      const ai = aiRecap(g);
      return { href: '#game/' + g.id, tag: 'Game of the Week', teams: [g.home, g.away], title: `Week ${g.week}: ${team(w).name} ${now} ${team(lo).name}, ${ws}-${ls}`, body: `${ai?.o || `${name(w)} ${past} ${name(lo)}.`}${ats}${ou}` };
    }
    const A = team(g.away).name, Hn = team(g.home).name, close = Math.abs(l.spread) <= 3;
    const title = pk(close ? [`Week ${L.week}: ${A} at ${Hn}`, `Coin flip: ${A} at ${Hn}`, `${A} vs. ${Hn} is too close to call`, `Circle this one: ${A} at ${Hn}`]
      : [`Week ${L.week}: ${A} at ${Hn}`, `Circle this one: ${A} at ${Hn}`, `Can ${team(l.spread <= 0 ? g.away : g.home).name} pull it off?`, `${A} heads into ${poss(Hn)} house`]);
    const hook = pk(close ? ['The model can barely separate them. See who it leans toward.', 'Matchups, trends and what\'s at stake are in the preview.', 'One of these teams leaves with a big win. The preview has the case for both.']
      : ['Matchups, trends and what\'s at stake are in the preview.', `Can ${team(l.spread <= 0 ? g.away : g.home).name} keep it close? The preview has the numbers.`, 'The full preview has the form, the trends and the history.']);
    return { href: '#game/' + g.id, tag: isG ? 'Game of the Week' : 'Up Next', title, body: `${name(g.away)} visits ${name(g.home)}. ${l.spread === 0 ? "Pick'em" : `${team(fav).name} ${fmtLine(-Math.abs(l.spread))}`}, total ${l.total}. ${hook}` };
  };
  // Preview until a week with a coach's game is in the books (Week 0 can be all CPU games).
  const userPlayed = D.games.some(g => g.season === s && (g.type || 'reg') === 'reg' && played(g) && (isUserTeam(team(g.home)) || isUserTeam(team(g.away))));
  if (lw == null || !userPlayed) {
    // Season preview (published, Week 1 not finished): who to watch, the best roster, who has to do a lot with a
    // little, the underdog, the hardest schedule.
    const sim = simulate(s, L.week), used = new Set();
    const byTitle = Object.entries(sim).sort((a, b) => b[1].titlePct - a[1].titlePct);
    const rated = leagueTeams().filter(t => sim[t.id] && +t.ovr > 0).sort((a, b) => b.ovr - a.ovr || (b.off + b.def) - (a.off + a.def));
    const rk = id => rated.findIndex(t => t.id === id) + 1, unit = t => +t.off > 0 && +t.def > 0 ? ` (${t.off} offense, ${t.def} defense)` : '';
    const topR = rated.length >= 4 ? rated[0] : null;
    byTitle.slice(0, 2).forEach(([id, o], i) => { used.add(id); out.push({ href: '#odds/' + id, tag: i ? 'Contender' : 'Title Favorite', title: `${team(id).name} ${i ? 'is right behind' : 'enters as the title favorite'}`, body: `The model gives ${name(id)} a ${pctStr(o.titlePct)} shot at the league title (most likely record ${o.likely})${topR && topR.id === id ? `, backed by the league's top-rated roster at ${topR.ovr} overall` : ''}.` }); });
    if (rated.length >= 4) {
      const best = rated[0], second = rated[1];
      if (!used.has(best.id)) out.push({ href: '#team/' + best.id, tag: 'Best Roster', title: `${best.name} has the league's most talented roster`, body: `${name(best.id)} is rated ${best.ovr} overall${unit(best)}${best.ovr > second.ovr ? `, ${best.ovr - second.ovr} ahead of ${second.name}` : `, tied with ${second.name}`}. The model still only has them at ${pctStr(sim[best.id].titlePct)} for the title.` });
      used.add(best.id);
      // A lot with a little: the coach with the thinnest roster.
      const thin = rated.filter(t => isUserTeam(t) && !used.has(t.id)).slice(-1)[0];
      if (thin) { used.add(thin.id); out.push({ href: '#team/' + thin.id, tag: 'Doing More With Less', title: `${poss(thin.coach)} ${thin.name} has work to do`, body: `At ${thin.ovr} overall${unit(thin)}, ${thin.name} has the ${rk(thin.id) === rated.length ? 'lowest-rated roster in the league' : `#${rk(thin.id)} roster of ${rated.length}`}. The model projects ${sim[thin.id].likely}, so beating that takes coaching.` }); }
      // Underdog: a bottom-half roster with the best shot at the title game.
      const dog = rated.filter(t => rk(t.id) > rated.length / 2 && !used.has(t.id)).sort((a, b) => sim[b.id].ccgPct - sim[a.id].ccgPct)[0];
      if (dog && sim[dog.id].ccgPct >= 0.03) { used.add(dog.id); out.push({ href: '#odds/' + dog.id, tag: 'Underdog to Watch', title: `Don't sleep on ${dog.name}`, body: `${name(dog.id)} has only the #${rk(dog.id)} roster (${dog.ovr} overall), but the schedule sets up well: the model gives them ${pctStr(sim[dog.id].ccgPct)} to reach the title game.` }); }
      // Toughest schedule: highest average opponent rating.
      const sos = rated.filter(t => !used.has(t.id)).map(t => { const opp = D.games.filter(g => g.season === s && (g.type || 'reg') === 'reg' && (g.home === t.id || g.away === t.id)).map(g => +team(g.home === t.id ? g.away : g.home).ovr).filter(x => x > 0); return { t, avg: opp.length ? opp.reduce((a, b) => a + b, 0) / opp.length : 0, n: opp.length }; }).filter(x => x.n >= 3).sort((a, b) => b.avg - a.avg)[0];
      if (sos) out.push({ href: '#team/' + sos.t.id, tag: 'Gauntlet', title: `${sos.t.name} faces the toughest road`, body: `${poss(sos.t.name)} opponents average ${sos.avg.toFixed(1)} overall, the hardest slate in the league.` });
    }
    const u = upNext(); if (u) out.push(u);
    return shuffle(out.slice(0, 7), rng(s * 97 + L.week * 13 + 7));
  }
  const wk = D.games.filter(g => g.season === s && g.week === lw && played(g));
  const real = wk.filter(g => !g.forfeit);
  const R = ratings(s, lw);
  const lineAt = g => (g.lines && g.lines.spread != null) ? lineOf(g) : lineFrom(R, g);
  const wkIds = new Set(wk.map(g => g.id));
  const u = upNext(), gotwHref = u && u.tag === 'Game of the Week' ? u.href : null;

  // 1) Bad Beat of the Week — the closest losing bet on last week's games.
  const miss = l => {
    const g = D.games.find(x => x.id === l.gameId); if (!g || !played(g) || g.forfeit) return null;
    const hs = +g.homeScore, as = +g.awayScore;
    if (l.market === 'spread') { const v = hs - as + l.line; return Math.abs(v); }
    if (l.market === 'total') return Math.abs(hs + as - l.line);
    if (l.market === 'tth' || l.market === 'tta') return Math.abs((l.market === 'tth' ? hs : as) - l.line);
    if (l.market === 'ml') return Math.abs(hs - as);
    return null;
  };
  const beats = [];
  D.wagers.filter(w => w.season === s && w.status === 'lost').forEach(w => {
    if (w.market === 'parlay') {
      const lost = (w.legs || []).filter(l => l.result === 'lost');
      if (lost.length !== 1 || !wkIds.has(lost[0].gameId) || (w.legs || []).length < 2) return;
      const m = miss(lost[0]); if (m == null) return;
      beats.push({ w, m, leg: lost[0], missed: boosted(parlayProfit(w.stake, (w.legs || []).filter(l => l.result !== 'push' && l.result !== 'void')), w) });
    } else if (wkIds.has(w.gameId)) {
      const m = miss(w); if (m == null) return;
      beats.push({ w, m, leg: w, missed: boosted(profit(w.stake, w.odds), w) });
    }
  });
  beats.sort((a, b) => a.m - b.m || b.missed - a.missed);
  if (beats.length) {
    const b = beats[0], g = D.games.find(x => x.id === b.leg.gameId), sc = `${team(g.away).abbr || team(g.away).name} ${g.awayScore}, ${team(g.home).abbr || team(g.home).name} ${g.homeScore}`;
    const by = b.leg.market === 'ml' ? `lost by ${b.m}` : `missed by ${b.m}`;
    out.push({ href: '#game/' + g.id, tag: 'Bad Beat of the Week', title: b.w.market === 'parlay' ? pk([`${poss(b.w.coach)} ${b.w.legs.length}-leg parlay dies on the last leg`, `So close: ${b.w.coach} misses a ${b.w.legs.length}-leg parlay by one leg`, `${b.w.coach} was one leg away from ${b.missed.toLocaleString()} Crackers`]) : pk([`${b.w.coach} gets burned by ${b.m} point${b.m === 1 ? '' : 's'}`, `Ouch: ${b.w.coach} loses by ${b.m}`, `${b.m} point${b.m === 1 ? '' : 's'} cost ${b.w.coach} ${b.missed.toLocaleString()} Crackers`]),
      body: b.w.market === 'parlay'
        ? `Every other leg hit, but ${wagerLabel(b.leg)} ${by} (${sc}). That ${fmtOdds(b.w.odds)} ticket would have paid ${b.missed.toLocaleString()} Crackers.`
        : `${wagerLabel(b.leg)} ${by} (${sc}). It would have paid ${b.missed.toLocaleString()} Crackers.` });
  }

  // 2) Worth Noting — something rare or happening for the first time.
  const notes = [];
  const prior = D.games.filter(g => played(g) && !g.forfeit && (g.season < s || (g.season === s && g.week < lw)));
  if (prior.length >= 10) {
    const maxTot = Math.max(...prior.map(g => +g.homeScore + +g.awayScore)), maxMar = Math.max(...prior.map(g => Math.abs(g.homeScore - g.awayScore)));
    const maxPts = Math.max(...prior.map(g => Math.max(+g.homeScore, +g.awayScore)));
    real.forEach(g => {
      const tot = +g.homeScore + +g.awayScore, mar = Math.abs(g.homeScore - g.awayScore), hw = +g.homeScore > +g.awayScore, w = hw ? g.home : g.away, top = Math.max(+g.homeScore, +g.awayScore);
      if (tot > maxTot) notes.push({ href: '#game/' + g.id, p: 100, title: 'Highest-scoring game in league history', body: `${team(g.away).name} ${g.awayScore}, ${team(g.home).name} ${g.homeScore}. Those ${tot} combined points top the old record of ${maxTot}.` });
      if (top > maxPts) notes.push({ href: '#game/' + g.id, p: 98, title: `${team(w).name} sets the league scoring record`, body: `${name(w)} hung ${top} points, the most by any team in league history (old mark: ${maxPts}).` });
      if (mar > maxMar) notes.push({ href: '#game/' + g.id, p: 96, title: 'Largest margin of victory in league history', body: `${name(w)} won by ${mar}, beating the old record of ${maxMar}.` });
      if (Math.min(+g.homeScore, +g.awayScore) === 0 && !prior.some(x => Math.min(+x.homeScore, +x.awayScore) === 0)) notes.push({ href: '#game/' + g.id, p: 94, title: 'First shutout in league history', body: `${name(w)} held ${team(hw ? g.away : g.home).name} scoreless, ${top}-0.` });
    });
  }
  // First-ever win for one coach over another.
  wk.forEach(g => {
    const hw = +g.homeScore > +g.awayScore, wc = coachOf(g, hw ? 'home' : 'away'), lc = coachOf(g, hw ? 'away' : 'home');
    if (!wc || !lc || wc === 'CPU' || lc === 'CPU') return;
    const meet = D.games.filter(x => played(x) && x !== g && (x.season < s || (x.season === s && x.week < lw)) && [coachOf(x, 'home'), coachOf(x, 'away')].sort().join('|') === [wc, lc].sort().join('|'));
    const wins = meet.filter(x => coachOf(x, +x.homeScore > +x.awayScore ? 'home' : 'away') === wc).length;
    if (meet.length >= 1 && wins === 0) notes.push({ href: '#game/' + g.id, p: 90 + Math.min(meet.length, 5), title: `${wc} finally beats ${lc}`, body: `${wc} had lost all ${meet.length} previous meeting${meet.length === 1 ? '' : 's'} with ${lc}, across every season. Not anymore.` });
  });
  // First win over a top-5 / ranked team this season, using the in-game Top 25 entered by the commissioner.
  real.forEach(g => {
    const hw = +g.homeScore > +g.awayScore, w = hw ? g.home : g.away, l = hw ? g.away : g.home;
    if (!isUserTeam(team(w))) return;
    const poll = pollFor(s, lw), lr = poll[l], wr = poll[w];
    if (!lr) return;
    const before = D.games.filter(x => x.season === s && played(x) && !x.forfeit && x.week < lw && (x.home === w || x.away === w));
    const vs = cut => before.filter(x => { const o = x.home === w ? x.away : x.home, r = pollFor(s, x.week)[o]; return r && r <= cut; });
    const won = list => list.filter(x => (+x.homeScore > +x.awayScore ? x.home : x.away) === w).length;
    if (lr <= 5 && !(wr && wr <= 5)) {
      const tries = vs(5);
      if (!won(tries)) notes.push({ href: '#game/' + g.id, p: tries.length ? 89 : 84, title: `${poss(team(w).name)} first win over a top-5 team`, body: `${wr ? '#' + wr + ' ' : ''}${name(w)} knocked off #${lr} ${team(l).name}${tries.length ? `, after going 0-${tries.length} against top-5 teams earlier this season` : ' for the first time this season'}.` });
    } else if (!wr) {
      const tries = vs(25);
      if (!won(tries)) notes.push({ href: '#game/' + g.id, p: tries.length ? 80 : 76, title: `${poss(team(w).name)} first win over a ranked team`, body: `Unranked ${name(w)} took down #${lr} ${team(l).name}${tries.length ? `, after going 0-${tries.length} against ranked teams this season` : ' for its first ranked win of the season'}.` });
    }
  });
  // Long streak snapped / first win of the season.
  const recBefore = records(s, lw), recNow = records(s, lw + 1);
  userTeams().forEach(t => {
    const b = recBefore[t.id], n = recNow[t.id]; if (!b || !n || n.w + n.l === b.w + b.l) return;
    const st = streak(b), justLost = n.l > b.l, justWon = n.w > b.w;
    if (justLost && /^W\d+$/.test(st) && +st.slice(1) >= 4) notes.push({ href: '#team/' + t.id, p: 70 + +st.slice(1), title: pk([`${poss(t.name)} ${st.slice(1)}-game win streak is over`, `The streak is dead: ${t.name} finally loses`, `${t.name} comes back to earth`]), body: `${t.coach} had won ${st.slice(1)} straight before last week's loss. Now ${rec(n)}.${nextTxt(t.id) || ''} ${pk(['Is it a blip or a slide?', 'Bounce-back week ahead?', ''])}`.trim() });
    if (justWon && b.w === 0 && b.l >= 3) notes.push({ href: '#team/' + t.id, p: 72, title: `${t.name} is in the win column`, body: `${t.coach} snaps an 0-${b.l} start with the first win of the season.` });
  });
  // Record Book: a coach or betting record that fell last week (the game records above have their own stories).
  if (prior.length >= 10) {
    const rb0 = recordBook({ season: s, week: lw }), rb1 = recordBook({ season: s, week: lw + 1 });
    RECORDS.filter(r => !['pts', 'margin', 'combined', 'lwins'].includes(r.k)).forEach(r => {
      const o = rb0[r.k], n = rb1[r.k]; if (!o || !n || n.v <= o.v || n.id === o.id) return;
      notes.push({ href: n.href || '#history', p: 93, title: `Record broken: ${r.n.toLowerCase().replace('league title', 'League Title')}`, body: `${n.who} set the new mark: ${n.val} ${n.unit} (${n.sub}). The old record was ${o.val} by ${o.who}.` });
    });
  }
  // Season-high score.
  const seasonPrior = prior.filter(g => g.season === s);
  if (seasonPrior.length >= 4) {
    const hi = Math.max(...seasonPrior.map(g => Math.max(+g.homeScore, +g.awayScore)));
    real.forEach(g => { const top = Math.max(+g.homeScore, +g.awayScore), w = +g.homeScore > +g.awayScore ? g.home : g.away; if (top > hi) notes.push({ href: '#game/' + g.id, p: 60, title: `Season high: ${top} points`, body: `${name(w)} posted the most points by any team this season (previous high: ${hi}).` }); });
  }
  notes.sort((a, b) => b.p - a.p);
  // Don't repeat the Game of the Week: its story already covers that game.
  const gotwTeamHrefs = gotwHref && u.teams ? u.teams.map(id => '#team/' + id) : [];
  for (let i = notes.length - 1; i >= 0; i--) if (notes[i].href === gotwHref || gotwTeamHrefs.includes(notes[i].href)) notes.splice(i, 1);
  if (notes.length) out.push({ href: notes[0].href, tag: 'Worth Noting', title: notes[0].title, body: notes[0].body });

  // 3) Upset of the Week.
  const info = real.map(g => { const l = lineAt(g), hw = +g.homeScore > +g.awayScore; return { g, l, w: hw ? g.home : g.away, lo: hw ? g.away : g.home, ws: Math.max(+g.homeScore, +g.awayScore), ls: Math.min(+g.homeScore, +g.awayScore), pw: l ? (hw ? l.pHome : 1 - l.pHome) : 0.5 }; });
  const upset = info.filter(x => x.pw < 0.45 && '#game/' + x.g.id !== gotwHref).sort((a, b) => a.pw - b.pw)[0];
  // Player of the Week: the latest winner of the coaches' vote (the top-rated player from each team was on the ballot).
  const pw = potwLast();
  if (pw && pw.name) { const t = pw.team ? team(pw.team) : null;
    out.push({ href: pw.gameId ? '#game/' + pw.gameId : '#vote/potw', tag: 'Player of the Week', ...(pw.team ? { teams: [pw.team] } : {}),
      title: pk([`${pw.name} is the ${wkName(pw.week, pw.season)} Player of the Week`, `${t ? t.name + "'s " : ''}${pw.name} takes ${wkName(pw.week, pw.season)} Player of the Week`]),
      body: `${pw.pos ? pw.pos + ' ' : ''}${pw.name}${t ? ` (${t.name})` : ''} won the coaches' vote${pw.votes > 1 ? ` with ${pw.votes} vote${pw.votes === 1 ? '' : 's'}` : ''}.${pw.line ? ' ' + pw.line.replace(/\.?$/, '.') : ''}` }); }
  if (upset) out.push({ href: '#game/' + upset.g.id, tag: 'Upset of the Week', title: pk([`${rankName(upset.w, s, lw)} stuns ${rankName(upset.lo, s, lw)}`, `Nobody saw ${team(upset.w).name} coming`, `Stunner: ${team(upset.w).name} topples ${team(upset.lo).name}`, `${team(upset.w).name} wrecks the script against ${team(upset.lo).name}`]), body: `${name(upset.w)} entered with ${pctStr(upset.pw)} odds (${fmtOdds(upset.w === upset.g.home ? upset.l.mlHome : upset.l.mlAway)}) and won ${upset.ws}-${upset.ls}. ${pk(['How did it happen? The recap has it.', 'Read how the upset went down.', 'Anyone holding that moneyline is smiling.'])}` });

  // 4) Big Cash — the biggest winning bet that settled on last week's games.
  const lastWeekOf = w => w.market === 'parlay' ? Math.max(...(w.legs || []).map(l => D.games.find(x => x.id === l.gameId)?.week ?? -1)) : (D.games.find(x => x.id === w.gameId)?.week ?? -1);
  const cash = D.wagers.filter(w => w.season === s && w.status === 'won' && lastWeekOf(w) === lw).sort((a, b) => (b.payout || 0) - (a.payout || 0))[0];
  if (cash) out.push({ href: cash.market === 'parlay' || !cash.gameId ? '#betting' : '#game/' + cash.gameId, tag: 'Big Cash', title: pk([`${cash.coach} cashes for ${(cash.payout || 0).toLocaleString()} Crackers`, `Payday: ${cash.coach} hits for ${(cash.payout || 0).toLocaleString()}`, `${cash.coach} makes it rain (${(cash.payout || 0).toLocaleString()} Crackers)`]), body: `${wagerLabel(cash)}${cash.market === 'parlay' ? ' hit every leg' : ' came through'}. ${cash.stake.toLocaleString()} risked, ${(cash.stake + (cash.payout || 0)).toLocaleString()} returned.` });

  // Coach vs Coach: a challenge settled last week leads; one riding on this week's games goes in the pool.
  const chs = (D.challenges || []).filter(c => c.season === s && c.status === 'accepted' && !c.deleted);
  const chRec = name => { let w = 0, l = 0, n = 0; chs.forEach(c => { const r = challengeResult(c); if (!r) return; const me = c.fromName === name ? c.from : c.toName === name ? c.to : null; if (!me) return; if (r.winner === me) { w++; n += c.amount; } else { l++; n -= c.amount; } }); return { w, l, n }; };
  const settled = chs.map(c => ({ c, g: D.games.find(x => x.id === c.gameId) })).filter(x => x.g && played(x.g) && !x.g.forfeit && x.g.week === lw && wkIds.has(x.g.id)).sort((a, b) => b.c.amount - a.c.amount)[0];
  if (settled) {
    const { c, g } = settled, r = challengeResult(c), wn = r.winner === c.from ? c.fromName : c.toName, ln = r.winner === c.from ? c.toName : c.fromName;
    const amt = Number(c.amount).toLocaleString(), ws = Math.max(+g.homeScore, +g.awayScore), ls = Math.min(+g.homeScore, +g.awayScore), rr = chRec(wn);
    const how = r.winner === c.from ? pk([`${c.fromName} threw down the challenge and backed it up`, `${c.fromName} called it, and it paid off`]) : pk([`${c.toName} took the bet and made ${c.fromName} pay for it`, `${c.fromName} picked the wrong coach to challenge`]);
    out.unshift({ href: '#game/' + g.id, tag: 'Coach vs Coach', teams: [g.home, g.away], title: pk([`${wn} takes ${amt} Crackers off ${ln}`, `Pay up, ${ln}: ${wn} wins the ${amt}-Cracker challenge`, `${wn} wins the game and the side bet`]),
      body: `${how}: ${ws}-${ls}.${rr.w + rr.l >= 2 ? ` ${wn} is ${rr.w}-${rr.l} in challenges this season (${rr.n >= 0 ? '+' : ''}${rr.n.toLocaleString()}).` : ''}` });
  }
  const riding = chs.map(c => ({ c, g: D.games.find(x => x.id === c.gameId) })).filter(x => x.g && !played(x.g) && x.g.week === L.week).sort((a, b) => b.c.amount - a.c.amount)[0];
  if (riding) {
    const { c, g } = riding, amt = Number(c.amount).toLocaleString(), l = lineOf(g);
    const fav = l && l.spread ? (l.spread < 0 ? g.home : g.away) : null, favC = fav ? (fav === c.fromTeam ? c.fromName : c.toName) : null;
    (settled ? pool : out).unshift({ href: '#game/' + g.id, tag: 'Coach vs Coach', teams: [g.home, g.away], title: pk([`${amt} Crackers on the line: ${c.fromName} vs. ${c.toName}`, `${c.fromName} challenged ${c.toName}, and it's on`, `Side bet: ${c.fromName} and ${c.toName} put ${amt} on it`]),
      body: `${team(c.fromTeam).name} vs. ${team(c.toTeam).name} in ${wkName(g.week, s)}, winner takes the pot.${favC ? ` The books like ${favC}'s side${l.spread ? ` by ${Math.abs(l.spread)}` : ''}.` : ''}` });
  }
  // 5) Up Next / Game of the Week (always included).

  // Fallbacks so there are always five.
  const before = simulate(s, lw), after = simulate(s, lw + 1);
  const mv = Object.keys(after).map(id => ({ id, d: after[id].titlePct - before[id].titlePct })).filter(x => isUserTeam(team(x.id))).sort((a, b) => b.d - a.d);
  if (mv.length && mv[0].d >= 0.03) pool.push({ href: '#odds/' + mv[0].id, tag: 'Odds Movers', title: pk([`${poss(team(mv[0].id).name)} title odds jump to ${pctStr(after[mv[0].id].titlePct)}`, `${team(mv[0].id).name} is climbing the title board`, `Big week for ${team(mv[0].id).name}: title odds now ${pctStr(after[mv[0].id].titlePct)}`]), body: `Up ${Math.round(mv[0].d * 100)} points this week.${mv[mv.length - 1].d <= -0.03 ? ` Biggest drop: ${name(mv[mv.length - 1].id)}, down ${Math.round(-mv[mv.length - 1].d * 100)} to ${pctStr(after[mv[mv.length - 1].id].titlePct)}.` : ''}` });
  notes.slice(1, 3).forEach(n => pool.push({ href: n.href, tag: 'Worth Noting', title: n.title, body: n.body }));
  const recs = records(s);
  const hot = userTeams().map(t => ({ t, st: streak(recs[t.id]) })).filter(x => /^W\d+$/.test(x.st) && +x.st.slice(1) >= 3).sort((a, b) => b.st.slice(1) - a.st.slice(1))[0];
  if (hot) pool.push({ href: '#team/' + hot.t.id, tag: 'Hot Streak', title: pk([`${hot.t.name} has won ${hot.st.slice(1)} straight`, `${hot.t.name} is on a heater: ${hot.st.slice(1)} in a row`, `Can anyone stop ${hot.t.name}?`, `${hot.st.slice(1)} straight and counting for ${hot.t.name}`]), body: `${hot.t.coach} is ${rec(recs[hot.t.id])} and rolling into Week ${L.week}.${nextTxt(hot.t.id)}` });
  const cold = userTeams().map(t => ({ t, st: streak(recs[t.id]) })).filter(x => /^L\d+$/.test(x.st) && +x.st.slice(1) >= 3).sort((a, b) => b.st.slice(1) - a.st.slice(1))[0];
  if (cold) pool.push({ href: '#team/' + cold.t.id, tag: 'Cold Streak', title: pk([`${cold.t.name} needs a win, badly`, `${cold.st.slice(1)} straight losses for ${cold.t.name}`, `Can ${cold.t.coach} stop the slide?`]), body: `${poss(cold.t.coach)} ${cold.t.name} has dropped ${cold.st.slice(1)} in a row and sits at ${rec(recs[cold.t.id])}.${nextTxt(cold.t.id)}` });
  // Preseason picks: only when a team the league picked has a big game this week. The most-picked team in such a game gets the story.
  const T = (L.prePicks && L.prePicks.season === s && !L.prePicks.open && L.prePicks.tally) || null;
  if (T) {
    // Every tracked game is coach vs coach, so "big" means: the title game, the Game of the Week, two ranked teams,
    // or two of the top three in the standings meeting (once a couple of games are in).
    const gw = gotwTally(s, L.week).game, top = (() => { const R = records(s); return new Set(leagueTeams().map(t => t.id).filter(id => R[id] && R[id].w + R[id].l >= 2).sort((a, b) => (R[b].w - R[b].l) - (R[a].w - R[a].l)).slice(0, 3)); })();
    const big = g => g.type === 'ccg' || (gw && gw.id === g.id) || (rankOf(g.home, s) && rankOf(g.away, s)) || (top.has(g.home) && top.has(g.away));
    const weight = id => ['champ', 'offense', 'defense', 'special'].reduce((n, k) => n + ((T[k] || {})[id] || []).length, 0);
    const cand = nextGames.filter(big).flatMap(g => [g.home, g.away].map(id => ({ g, id, w: weight(id), f: pickFacts(id, s) }))).filter(x => x.w && x.f.length).sort((a, b) => b.w - a.w)[0];
    if (cand) {
      const o = cand.g.home === cand.id ? cand.g.away : cand.g.home, ot = team(o);
      out.push({ href: '#game/' + cand.g.id, tag: 'Preseason Picks', title: pk([`Preseason pick on the spot: ${team(cand.id).name}`, `Big test for a preseason pick: ${team(cand.id).name}`, `Did the league call it? ${team(cand.id).name} vs ${ot.name}`]),
        body: `${pk(cand.f)} This week: ${cand.g.type === 'ccg' ? 'the title game against ' : cand.g.neutral ? 'vs ' : cand.g.home === cand.id ? 'hosting ' : 'at '}${rankName(o)}.` });
    }
  }
  const unbeaten = leagueTeams().filter(t => recs[t.id].l === 0 && recs[t.id].w >= 3);
  if (unbeaten.length && unbeaten.length <= 3) pool.push({ href: unbeaten.length === 1 ? '#team/' + unbeaten[0].id : '#standings', tag: 'Unbeaten Watch', title: unbeaten.length === 1 ? pk([`${unbeaten[0].name} is the last unbeaten team`, `Still perfect: ${unbeaten[0].name}`, `Who can beat ${unbeaten[0].name}?`]) : pk([`${unbeaten.length} teams still unbeaten`, `Perfect-season watch: ${unbeaten.length} teams left`]), body: unbeaten.map(t => `${name(t.id)} (${rec(recs[t.id])})`).join(', ') + '.' + (unbeaten.length === 1 ? nextTxt(unbeaten[0].id) + ' ' + pk(['Somebody has to be first.', 'The target keeps getting bigger.', '']) : '') });
  wk.filter(g => isUserTeam(team(g.home)) && isUserTeam(team(g.away)) && '#game/' + g.id !== gotwHref).forEach(g => {
    const hw = +g.homeScore > +g.awayScore, w = hw ? g.home : g.away, l = hw ? g.away : g.home, wc = coachOf(g, hw ? 'home' : 'away'), lc = coachOf(g, hw ? 'away' : 'home');
    if (g.forfeit) { pool.push({ href: '#game/' + g.id, tag: 'User Game', title: `${wc} over ${lc}`, body: `${name(w)} won by forfeit over ${name(l)}.` }); return; }
    const ws = Math.max(+g.homeScore, +g.awayScore), ls = Math.min(+g.homeScore, +g.awayScore), mar = ws - ls, ln = lineAt(g), pw = ln ? (hw ? ln.pHome : 1 - ln.pHome) : 0.5;
    const title = ls === 0 ? pk([`${wc} shuts out ${lc}`, `Zero for ${lc}: ${wc} pitches a shutout`]) : mar <= 3 ? pk([`${wc} edges ${lc} in a thriller`, `${wc} survives ${lc}`, `Down to the wire: ${wc} over ${lc}`]) : mar >= 28 ? pk([`${wc} rolls ${lc}`, `${wc} runs ${lc} off the field`, `No contest: ${wc} over ${lc}`]) : pw < 0.45 ? pk([`${wc} surprises ${lc}`, `${wc} flips the script on ${lc}`]) : pk([`${wc} over ${lc}`, `${wc} takes down ${lc}`, `${wc} gets the better of ${lc}`]);
    const st = streak(records(s, lw + 1)[w]), extra = [];
    if (/^W\d+$/.test(st) && +st.slice(1) >= 3) extra.push(`That's ${st.slice(1)} straight for ${team(w).name}.`);
    if (ln && ln.spread != null) { const m = +g.homeScore - +g.awayScore + ln.spread; if (pw < 0.5) extra.push(`They were ${fmtLine(Math.abs(ln.spread))} underdogs.`); else if (m !== 0) extra.push((m > 0) === hw ? 'Covered, too.' : `Won, but didn't cover ${fmtLine(-Math.abs(ln.spread))}.`); }
    extra.push(pk(['Full recap inside.', 'The recap has how it happened.', 'Read the recap.']));
    pool.push({ href: '#game/' + g.id, tag: 'User Game', title, body: `${name(w)} beat ${name(l)} ${ws}-${ls} in ${wkName(lw, s)}. ${extra.join(' ')}` });
  });
  const r = rng(s * 97 + L.week * 13 + 7);
  // Once the league title is decided, title-odds and "needs a win" stories no longer make sense: the champion and
  // the postseason games lead instead.
  const L0 = D.league, ccgDone = D.games.find(g => g.season === L0.season && g.type === 'ccg' && played(g));
  if (ccgDone) {
    const drop = new Set(['Odds Movers', 'Cold Streak', 'Hot Streak', 'Underdog to Watch']);
    const gone = x => drop.has(x.tag) || (x.tag === 'User Game' && x.href === '#game/' + ccgDone.id);   // the Champion story covers the title game
    for (let i = pool.length - 1; i >= 0; i--) if (gone(pool[i])) pool.splice(i, 1);
    for (let i = out.length - 1; i >= 0; i--) if (gone(out[i])) out.splice(i, 1);
    const lead = [];
    const champ = seasonStorylines(L0.season).find(x => x.tag === 'Champion'); if (champ) lead.push(champ);
    D.games.filter(g => g.season === L0.season && g.type === 'bowl' && !played(g)).filter(g => [g.home, g.away].some(id => { const c = coachOf(g, g.home === id ? 'home' : 'away'); return c && c !== 'CPU'; }))
      .slice(0, 2).forEach(g => {
        const side = coachOf(g, 'home') !== 'CPU' ? 'home' : 'away', op = side === 'home' ? 'away' : 'home', c = coachOf(g, side), l = lineOf(g);
        const fav = l && l.spread != null ? (l.spread < 0 ? g.home : g.away) : null;
        lead.push({ href: '#game/' + g.id, tag: 'Bowl Season', title: `${poss(c)} ${team(g[side]).name} ${pk(['heads to the', 'is in the', 'plays in the'])} ${g.note || 'a bowl game'}`,
          body: `${team(g[side]).name} faces ${rankName(g[op])}${l && l.spread ? `, ${fav === g[side] ? 'favored' : 'an underdog'} by ${Math.abs(l.spread)}` : ''}. ${coachOf(g, op) !== 'CPU' ? `It's a coach-vs-coach game against ${coachOf(g, op)}.` : pk(['Represent the league.', 'One game at a time.', 'Survive and advance.'])}` });
      });
    shuffle(pool, r);
    const rest = out.concat(pool).filter(x => !lead.some(y => y.href === x.href && y.tag === x.tag));
    return lead.concat(rest).slice(0, 5);
  }
  shuffle(pool, r);
  while (out.length < (u ? 4 : 5) && pool.length) out.push(pool.shift());
  if (u) out.push(u);
  return shuffle(out.slice(0, 5), r);
}
// In-place Fisher-Yates shuffle with a seeded generator (same order all week, new order next week).
function shuffle(a, r) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

/* ---------------- Phone notifications ----------------
   The site only registers this device's push token in the `push` collection. Sending happens in the
   GitHub workflow (free Firebase Cloud Messaging), so there is no server to pay for. */
export const PUSH_PREFS = [['advance', 'League advances & commissioner news'], ['live', 'OEC goes live on YouTube'], ['mygame', 'My game is about to kick off'], ['invites', 'Kickoff invites, challenges & replies'], ['bets', 'One of my bets went final'], ['accolades', 'Accolades & artifacts I earn'], ['records', 'A league record is broken'], ['finals', 'Final scores'], ['league', 'Every league kickoff (reminder to watch)']];
export const pushDefaults = () => ({ advance: true, live: true, mygame: true, invites: true, bets: true, accolades: true, records: true, finals: true, finalTeams: [], league: false });
export const pushLocal = () => { try { return JSON.parse(localStorage.getItem('oecPush') || 'null'); } catch (e) { return null; } };
const pushSave = v => { try { v ? localStorage.setItem('oecPush', JSON.stringify(v)) : localStorage.removeItem('oecPush'); } catch (e) { } };
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export async function pushEnable(prefs) {
  const uid = auth.user?.uid; if (!uid) throw new Error('Log in first.');
  const key = D.league.pushKey; if (!key) throw new Error('The commissioner hasn\'t finished setting up notifications yet.');
  if (await Notification.requestPermission() !== 'granted') throw new Error('Notifications were not allowed. You can allow them in your phone\'s Settings.');
  let token = 'demo-token';
  if (!DEMO) {
    const { app, base } = await fbInit();
    const m = await import(base + 'firebase-messaging.js');
    if (!(await m.isSupported())) throw new Error('This browser can\'t receive notifications.');
    const reg = await navigator.serviceWorker.register('push-sw.js');
    await navigator.serviceWorker.ready;
    token = await m.getToken(m.getMessaging(app), { vapidKey: key, serviceWorkerRegistration: reg });
  }
  const old = pushLocal(), id = old?.id || ('d' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36));
  const rec = { id, prefs: prefs || old?.prefs || pushDefaults() };
  await put('push', id, { uid, token, prefs: rec.prefs, ts: Date.now(), welcomed: false }, false);
  pushSave(rec); return rec;
}
export async function pushPrefs(prefs) {
  const cur = pushLocal(); if (!cur) return;
  await put('push', cur.id, { prefs, ts: Date.now() }); pushSave({ ...cur, prefs });
}
export async function pushDisable() {
  const cur = pushLocal(); if (!cur) return;
  try { await batch([{ op: 'del', col: 'push', id: cur.id }]); } catch (e) { }
  if (!DEMO) { try { const { app, base } = await fbInit(); const m = await import(base + 'firebase-messaging.js'); await m.deleteToken(m.getMessaging(app)); } catch (e) { } }
  pushSave(null);
}

// Read games straight from the database (bypassing the local copy). Used only after a bet is refused, to see
// whether a posted line really changed. A few reads, only when that happens.
export async function freshGames(ids) {
  if (DEMO || !ids.length) return [];
  const { fs, db } = await fbInit();
  const out = await Promise.all([...new Set(ids)].map(async id => { try { const d = await fs.getDocFromServer(fs.doc(db, 'games', id)); return d.exists() ? { ...d.data(), id } : null; } catch (e) { return null; } }));
  out.filter(Boolean).forEach(g => { const i = D.games.findIndex(x => x.id === g.id); if (i >= 0) D.games[i] = g; else D.games.push(g); });
  clearCache();
  return out.filter(Boolean);
}

/* ---------- Season awards ballot (2028 on: open entry, no finalists) ----------
   Types: player = typed name + team, team = a conference team, game = a game from that season, coach = an active league coach. */
export const AWARD_DEFS = [
  { key: 'mvp', label: 'MVP', type: 'player' },
  { key: 'opoy', label: 'Offensive Player of the Year', type: 'player' },
  { key: 'dpoy', label: 'Defensive Player of the Year', type: 'player' },
  { key: 'offense', label: 'Best Offense', type: 'team' },
  { key: 'defense', label: 'Best Defense', type: 'team' },
  { key: 'special', label: 'Best Special Teams', type: 'team' },
  { key: 'goty', label: 'Game of the Year', type: 'game' },
  { key: 'coty', label: 'Coach of the Year', type: 'coach' },
];
export const awardDefs = () => AWARD_DEFS;
// Preseason picks: the team and coach awards (no player awards before a snap is played) plus the league champion.
export const PICK_DEFS = [{ key: 'champ', label: 'League Champion', type: 'team' }, ...AWARD_DEFS.filter(d => d.type === 'team' || d.type === 'coach')];
export const picksOpen = (L = D.league) => !!(L.prePicks && L.prePicks.open && L.prePicks.season === L.season) && !D.games.some(g => g.season === L.season && played(g));
// What actually happened for each pick, once the season's awards are in: team id (team awards, champion) or coach name.
export function pickAnswers(season) {
  const h = D.history.find(x => x.season === season); if (!h) return null;
  const out = {}; if (h.champTeam) out.champ = h.champTeam;
  PICK_DEFS.forEach(d => { const a = (h.awards || []).find(x => x.award === d.label); if (a) out[d.key] = d.type === 'coach' ? a.winner : a.team; });
  return out;
}
// Game of the Year candidates: league games (tiered seasons: user vs user games only, postseason included).
export const awardGames = s => D.games.filter(g => g.season === s && played(g) && (tiered(s) ? isUU(g) && !g.forfeit : (team(g.home).conf === D.league.conference || team(g.away).conf === D.league.conference)))
  .sort((a, b) => b.week - a.week || String(a.id).localeCompare(String(b.id)));
export const awardGameLabel = g => `${g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (g.note || CFP_ROUNDS[+g.round] || 'Playoff') : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkShort(g.week, g.season)} · ${team(g.away).abbr || team(g.away).name} ${g.awayScore} @ ${team(g.home).abbr || team(g.home).name} ${g.homeScore}`;
export const awardCoaches = () => [...new Set(userTeams().map(t => t.coach.trim()))].sort((a, b) => a.localeCompare(b));
// Player names: forgive case, punctuation, initials ("A. Carlisle" = "Aaron Carlisle") and small typos.
const normName = s => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\b(jr|sr|ii|iii|iv)\b/g, '').replace(/[^a-z ]/g, ' ').replace(/\s+/g, ' ').trim();
function editDist(a, b) {
  if (a === b) return 0; const m = a.length, n = b.length; if (!m || !n) return m + n;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) { const cur = [i]; for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); prev = cur; }
  return prev[n];
}
export function sameName(x, y) {
  const a = normName(x), b = normName(y); if (!a || !b) return false; if (a === b) return true;
  const A = a.split(' '), B = b.split(' '), la = A[A.length - 1], lb = B[B.length - 1];
  const lastOk = la === lb || (Math.min(la.length, lb.length) >= 4 && editDist(la, lb) <= 1);
  if (lastOk && (A.length === 1 || B.length === 1 || A[0][0] === B[0][0])) return true;
  return editDist(a, b) <= Math.max(1, Math.floor(Math.min(a.length, b.length) / 6));
}
// Count every ballot. Player entries that look like the same person are grouped; the most common spelling wins the label.
export function tallyAwards(s, ballots) {
  const cat = def => {
    const picks = ballots.map(b => ({ coach: b.coach, v: b.picks?.[def.key] })).filter(p => p.v && (def.type !== 'player' || (p.v.name || '').trim()));
    let groups = [];
    if (def.type === 'player') {
      picks.forEach(p => { const g = groups.find(g => g.entries.some(e => sameName(e.v.name, p.v.name))); g ? g.entries.push(p) : groups.push({ entries: [p] }); });
      groups = groups.map(g => {
        const most = arr => { const c = {}; arr.forEach(x => { if (x) c[x] = (c[x] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1] || b[0].length - a[0].length)[0]?.[0] || ''; };
        const name = most(g.entries.map(e => e.v.name.trim().replace(/\s+/g, ' '))), tm = most(g.entries.map(e => e.v.team));
        const spellings = [...new Set(g.entries.map(e => e.v.name.trim()))].filter(x => x !== name), teams = [...new Set(g.entries.map(e => e.v.team).filter(Boolean))];
        return { winner: name, team: tm, votes: g.entries.length, voters: g.entries.map(e => e.coach), spellings, teamsSplit: teams.length > 1 ? teams : null };
      });
    } else {
      const by = {}; picks.forEach(p => { (by[p.v] = by[p.v] || []).push(p.coach); });
      groups = Object.entries(by).map(([v, voters]) => {
        if (def.type === 'team') return { winner: team(v).name, team: v, votes: voters.length, voters };
        if (def.type === 'game') { const g = D.games.find(x => x.id === v); return { winner: g ? `${team(g.away).abbr || team(g.away).name} @ ${team(g.home).abbr || team(g.home).name}` : v, team: '', gameId: v, detail: g ? awardGameLabel(g) : '', votes: voters.length, voters }; }
        const t = D.teams.find(t => (t.coach || '').trim().toLowerCase() === v.toLowerCase()) || {};
        const sc = coachSeasons(v).find(x => x.season === s);
        return { winner: v, team: sc?.team || t.id || '', votes: voters.length, voters };
      });
    }
    groups.sort((a, b) => b.votes - a.votes || a.winner.localeCompare(b.winner));
    const top = groups[0]?.votes || 0, leaders = groups.filter(g => g.votes === top && top > 0);
    return { ...def, groups, leaders, tie: leaders.length > 1 };
  };
  return AWARD_DEFS.map(cat);
}

// Offseason home page: the biggest storylines of the season that just ended (no betting talk beyond the lines).
export function seasonStorylines(s) {
  const out = [], h = D.history.find(x => x.season === s) || {}, vr = rng(s * 977 + 11), pk = a => a[Math.floor(vr() * a.length)];
  const poss = n => /s$/i.test(n) ? n + "'" : n + "'s";
  const sg = D.games.filter(g => g.season === s && played(g)).sort((a, b) => a.week - b.week);
  const cName = (g, side) => { const c = coachOf(g, side); return c && c.toUpperCase() !== 'CPU' ? c : ''; };
  const who = (g, side) => { const c = cName(g, side), t = team(g[side]).name; return c ? `${poss(c)} ${t}` : t; };
  const userG = g => !!(cName(g, 'home') || cName(g, 'away'));
  const R = records(s), wk = g => g.type === 'ccg' ? 'the title game' : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkName(g.week, g.season);
  const res = g => { const hw = +g.homeScore > +g.awayScore; return { w: hw ? 'home' : 'away', l: hw ? 'away' : 'home', ws: Math.max(+g.homeScore, +g.awayScore), ls: Math.min(+g.homeScore, +g.awayScore) }; };
  // 1. The champion
  const ccg = sg.find(g => g.type === 'ccg');
  if (ccg && !ccg.forfeit) {
    const r = res(ccg), ct = ccg[r.w], rr = R[ct];
    out.push({ href: '#game/' + ccg.id, tag: 'Champion', title: pk([`${team(ct).name} are your Season ${seasonNum(s)} champions`, `${team(ct).name} win it all`, `The title belongs to ${team(ct).name}`]),
      body: `${who(ccg, r.w)} beat ${who(ccg, r.l)} ${r.ws}-${r.ls} in the title game${rr ? ` to finish ${rr.w}-${rr.l}` : ''}. ${pk(['Banner goes up.', 'Nobody can take that one back.', 'That is how you close a season.'])}` });
  }
  // 2. Best regular season (if it wasn't the champion)
  const regRec = {}; sg.filter(g => (g.type || 'reg') === 'reg' && !g.forfeit).forEach(g => { const r = res(g); [[g[r.w], 1], [g[r.l], 0]].forEach(([id, w]) => { const t = team(id); if (!isUserTeam(t) && !cName(g, id === g.home ? 'home' : 'away')) return; const x = regRec[id] || (regRec[id] = { w: 0, l: 0 }); w ? x.w++ : x.l++; }); });
  const best = Object.entries(regRec).filter(([, x]) => x.w + x.l >= 4).sort((a, b) => (b[1].w / (b[1].w + b[1].l)) - (a[1].w / (a[1].w + a[1].l)) || b[1].w - a[1].w)[0];
  if (best && best[0] !== h.champTeam && !(ccg && ccg[res(ccg).w] === best[0])) {
    const [id, x] = best, lost = ccg && ccg[res(ccg).l] === id;
    out.push({ href: '#team/' + id + '/' + s, tag: x.l ? 'Best Record' : 'Perfect Season', title: x.l ? `${team(id).name} owned the regular season` : `${team(id).name} ran the table`, body: `${team(id).name} went ${x.w}-${x.l} in the regular season, the best mark in the league${lost ? ', then came up short in the title game' : ccg ? ', but never got to play for the title' : ''}. ${pk(['So close.', 'Next year, maybe.', 'Still a season worth remembering.'])}` });
  }
  // 3. Upset of the year: the biggest underdog to win outright in a coach's game
  const ups = sg.filter(g => userG(g) && !g.forfeit && lineOf(g)).map(g => { const l = lineOf(g), r = res(g), dogSide = l.spread > 0 ? 'home' : l.spread < 0 ? 'away' : null; return { g, r, pts: Math.abs(l.spread), won: dogSide && r.w === dogSide }; }).filter(x => x.won).sort((a, b) => b.pts - a.pts)[0];
  if (ups && ups.pts >= 3) out.push({ href: '#game/' + ups.g.id, tag: 'Upset of the Year', title: `${team(ups.g[ups.r.w]).name} stunned ${team(ups.g[ups.r.l]).name}`, body: `${pk(['Nobody saw it coming.', 'The upset of the year.', 'The biggest shock of the season.'])} ${who(ups.g, ups.r.w)} won ${ups.r.ws}-${ups.r.ls} in ${wk(ups.g)} as a ${ups.pts}-point underdog.` });
  // 4. Longest winning streak by a coach's team
  const streaks = {}; sg.filter(g => !g.forfeit).forEach(g => { const r = res(g); [['w', r.w], ['l', r.l]].forEach(([k, side]) => { const id = g[side]; if (!cName(g, side)) return; const x = streaks[id] || (streaks[id] = { cur: 0, best: 0, coach: cName(g, side) }); x.cur = k === 'w' ? x.cur + 1 : 0; x.best = Math.max(x.best, x.cur); }); });
  const st = Object.entries(streaks).sort((a, b) => b[1].best - a[1].best)[0];
  if (st && st[1].best >= 4) out.push({ href: '#team/' + st[0] + '/' + s, tag: 'Hot Streak', title: `${team(st[0]).name} won ${st[1].best} straight`, body: `${poss(st[1].coach)} ${team(st[0]).name} put together the longest winning streak of the season at ${st[1].best} games. ${pk(['Nobody else came close.', 'Tough to stop once they got rolling.', 'The hottest stretch anyone had.'])}` });
  // 5. Shootout of the year
  const sh = sg.filter(g => userG(g) && !g.forfeit && g.id !== ups?.g.id).sort((a, b) => (+b.homeScore + +b.awayScore) - (+a.homeScore + +a.awayScore))[0];
  if (sh) { const r = res(sh); out.push({ href: '#game/' + sh.id, tag: 'Shootout', title: `${r.ws + r.ls} points in ${wk(sh)}`, body: `${who(sh, r.w)} outlasted ${who(sh, r.l)} ${r.ws}-${r.ls}, the highest-scoring game of the season. ${pk(['Defense optional.', 'Scoreboard operators earned their pay.', 'Pure chaos.'])}` }); }
  // 6. Bowl season for the coaches' teams
  const bowls = sg.filter(g => g.type === 'bowl' && userG(g) && !g.forfeit);
  if (bowls.length) {
    let w = 0, l = 0; bowls.forEach(g => { const r = res(g); if (cName(g, r.w)) w++; if (cName(g, r.l)) l++; });
    const b = bowls.slice().sort((x, y) => Math.abs(+y.homeScore - +y.awayScore) - Math.abs(+x.homeScore - +x.awayScore))[0], r = res(b);
    out.push({ href: '#game/' + b.id, tag: 'Bowl Season', title: `League coaches went ${w}-${l} in bowl games`, body: `${who(b, r.w)} ${cName(b, r.w) ? 'had the most convincing win' : 'had the biggest margin'}, ${r.ws}-${r.ls} over ${who(b, r.l)}${b.note ? ` in the ${b.note}` : ''}.` });
  }
  return out;
}

// Who gets relief at this advance, and the league-doc patch that records it (null if nobody qualifies).
export function reliefPatch() {
  const L = D.league, s = L.season, u = { ...((L.relief && L.relief.season === s && L.relief.u) || {}) }, given = [];
  bettors(s).forEach(x => {
    const b = bankroll(x.id, s);
    if (b.open > 0 || b.balance > 0) return;   // only when completely out: 0 Crackers and no bet riding
    const amt = RELIEF, cur = u[x.id] || { amt: 0, n: 0 };
    u[x.id] = { amt: cur.amt + amt, n: cur.n + 1 }; given.push(x.name);
  });
  return given.length ? { patch: { relief: { season: s, u } }, given } : null;
}

// Title game posted early: once every division winner has clinched (or the top two, with one division), the league
// title game goes up right away, a week or more ahead, with lines, so it can be bet before championship week.
// Neutral site; the better overall team is listed as "home". Returns the game doc to write, or null.
export function earlyCcg() {
  const L = D.league, s = L.season;
  if (L.phase !== PHASES.REG || D.games.some(g => g.season === s && g.type === 'ccg')) return null;
  const divs = divisions(s), K = divs.length > 1 ? 1 : 2;
  const sims = (divs.length > 1 ? divs : [null]).map(d => raceSim(d, {}, s));
  if (sims.some(r => !r || !r.teams || r.teams.filter(t => t.status === 'clinched').length !== K)) return null;
  const champs = sims.flatMap(r => r.teams.filter(t => t.status === 'clinched').map(t => t.id));
  if (champs.length !== 2) return null;
  const [home, away] = orderGroup(champs, s);
  const g = { id: `g${s}_ccg`, season: s, week: (L.finalWeek || 13) + 1, type: 'ccg', home, away, neutral: true, homeScore: null, awayScore: null, early: true };
  const l = freshLine(g); if (l) { g.lines = { ...l, ...lineKeys(l), alt: altLadder(l) }; const h = histPoint(g, l); if (h) g.hist = h; }
  return g;
}
export async function postEarlyCcg() {
  if (DEMO ? false : !isCommish()) return null;
  const g = earlyCcg(); if (!g) return null;
  const { id, ...data } = g;
  await batch([{ op: 'set', col: 'games', id, data }, { op: 'set', col: 'meta', id: 'league', data: { futures: { ...(D.league.futures || {}), open: false } } }]);
  return g;
}

// The Season 5 rulebook: the Rules page's sections until the commissioner publishes his own (league.rulebook).
export const RULEBOOK_S5 = [
  { h: 'League Basics', items: ['Cloud dynasty with active rosters and cross-play.', '19 coaches in four tiered conferences of four or five (see Tiers & Conferences).', 'Commissioners: Chunky, Clay and Kahuna. They run the league and the site.', 'Rules committee: Chunky, Clay, Kahuna, Winders, Dayce and Tai.', 'Want a rule changed? Post it in #proposals on Discord. The rules committee votes: a majority decision is posted in #announcements, and a 3-3 tie goes to a league vote in #voting.', 'All league communication happens in the league Discord.'] },
  { h: 'Advances & Scheduling', items: ['The league advances every 3 days, firm. A commissioner can extend an advance by up to 24 hours for extenuating circumstances. Each holiday inside an advance window adds a day: Christmas Eve, Christmas, New Year\'s Eve, New Year\'s Day, Easter, Thanksgiving, July 4th, Memorial Day, Labor Day and Super Bowl Sunday. (A window that starts Friday night with New Year\'s Eve and New Year\'s Day on the weekend advances Tuesday night.)', 'Scheduling: use #scheduling on Discord for every conversation about game times, so there is a record.', 'Once you agree on a time, post it in the Game Times thread in #scheduling like "Chunky vs Kahuna 6:30pm Wed" (team or coach names, Central time unless you add ET, MT or PT). The bot reacts ✅ when it reads it, and a commissioner posts it to the site.', 'Games with no scheduling messages from either coach by the advance are simmed.', 'If only one coach tried to schedule (one-sided messages in #scheduling), the game is a forced win for the coach who reached out.', 'Missing a user game because you didn\'t communicate: the first time is a verbal warning from a commissioner, the second time is removal from the league.', 'Missing a CPU game: it\'s simmed, with no penalty.'] },
  { h: 'Game Settings', items: ["Sliders: Matt10's CFB 27 sliders with league tweaks (details are posted in Discord).", 'Difficulty: All-American', 'Coach firing: CPU coaches only', 'Coach XP: Simulation', 'Player edit: None', 'Injuries: Off', 'Manual progression penalty: 0%', 'Pre-order/membership bonuses: Off', 'Recruit flipping: On', 'Verbal commit influence: 25%', 'Playcall cooldown: 3', 'Playcall limit: Off', 'Quarter length: 10 minutes', 'Accelerated clock: 17 seconds', 'Coach mode: Off', 'Wear and tear: On', 'Max transfers per team: 20', 'Transfer chances: 55', 'Season experience: Full control', 'League advancement: Manual', 'Auto recruiting: Off', 'Auto progress players: On', 'User coach auto-progression: Off', 'CPU team management: Off', 'Team setting overrides: Keep individual'] },
  { h: 'Tiers & Conferences', items: ['Tier 1: ACC · Tier 2: Big 12 · Tier 3: SEC · Tier 4: Big Ten. The order is reversed on purpose for NIL: the newest and lowest-rated coaches get the richest conference.', 'Each conference has 9 teams: its coaches (4 to 6) plus CPU teams. With 8 conference games every team plays everyone in its conference, so the coaches in a conference meet every season. No protected conference opponents.', 'Conference title game: the top 2 by conference record, played where the real conference plays its title game (ACC: Bank of America Stadium, Big 12: AT&T Stadium, SEC: Mercedes-Benz Stadium, Big Ten: Lucas Oil Stadium).', 'New coaches start in Tier 4. Tiers stay as even as possible, with any extra spots in the lowest tiers: with 19 coaches the ACC has 4 and the Big 12, SEC and Big Ten have 5 each; with 20 every tier has 5; with 21 the Big Ten has 6.'] },
  { h: 'Schedule & the Cracker Clash Series', items: ['12 games: 8 conference games, your team\'s protected rivals and Cracker Clash Series games.', 'Protected rivals are set by the game. Most teams have one; some have two or more, like Michigan.', 'Cracker Clash Series games fill the free games left of your 12, up to 3. Most coaches have room for 3; a team with more protected rivals or other games the game locks in may only have room for 2 or 1.', 'Cracker Clash Series: cross-tier games against coaches in the paired tier (Tier 1 vs Tier 2, Tier 3 vs Tier 4).', 'When a coach still has an open game the paired tier can\'t fill, his last series game is the best available matchup from any other tier, closest tier and seed first. Tier 1 never plays Tier 4.', "If your team has no protected rival, the open slot is a game against a CPU team. A rival in your own conference is already one of your conference games, so that slot is a CPU game too.", 'A CPU slot can be one of the game\'s FCS teams. They always play on the road, and one FCS team can play several schools in the same week.', 'Rivalry games (named FBS rivalries, plus any game the commissioner marks as a rivalry, Cracker Clash and conference games included) are tagged on the site, and every coach\'s rivalry record is tracked.', 'The commissioner builds every schedule.', 'Report every final, CPU games included, in the Discord Results thread or with "Report the final" on the game page.'] },
  { h: 'Standings, Promotion & Relegation', items: ['Standings show each coach\'s record against coaches and his conference record (CPU conference games included).', 'Forced wins and forced losses count in coach records and league history like any other result.', "At season's end the top finisher in each tier (the Tier Champion) moves up a tier and the coach who finishes last in the tier's standings moves down. Only those two can move, and moving is mandatory. Tier 1 has no promotion spot and Tier 4 no relegation spot.", 'When the league grows or shrinks, promotion and relegation still happen first. Then new coaches join Tier 4 and the tiers are evened out: a tier that needs another coach takes the best finisher left in the tier below (its runner-up, since the Tier Champion already moved up), and a tier with one too many sends its last finisher left down. This works down from Tier 1, and a coach who already moved that offseason doesn\'t move again.', 'Moves happen at the in-game conference realignment stage.'] },
  { h: 'Titles', items: ['Tier Champion: the coach who wins his conference title game (the top two teams in the conference play it). If a CPU team wins it, the best-finishing coach in that conference is Tier Champion.', 'League Champion: the national champion. If a CPU team wins the national title, the coach who went furthest is league champion; ties go to the better record, then the bigger margin of victory in user games.'] },
  { h: 'Coaches & Teams', items: ['Coach firing is on for CPU coaches only. User coaches can\'t be fired.', 'Coaches may take any job offer. The new team replaces their old one in their tier\'s conference at that offseason\'s realignment.', 'A coach who joins mid-season plays the rest of that season outside the tiers (no standings, titles or promotion), and joins Tier 4 the next season.'] },
  { h: 'Playbooks', items: ["Your offensive playbook must match your OC's offensive scheme, and your defensive playbook your DC's defensive scheme.", "A team-specific playbook is allowed only at that school and only with a coordinator whose scheme matches it. Otherwise run the generic playbook of your coordinator's scheme.", "Your team's playbook isn't always allowed. Example: Oregon's playbook is Spread, but its OC runs Spread Option, so an Oregon coach runs the generic Spread Option playbook.", "Your required offensive and defensive playbooks are listed on your team's page.", "A coach whose playbooks aren't set correctly risks forced losses until they're changed."] },
  { h: 'Lag-outs & Restarts', items: ['If a game between coaches lags out, restart it and play only the time that was left, then add the two parts together for the final. Example: 14-10 at halftime, restart and play one half; the final is the first-half score plus the second game.', 'If the restarted game lags out again, it ends there: the coach who lagged out takes a forced loss and the other coach gets a forced win.', 'Two-part games may be streamed in two parts.'] },
  { h: 'Discipline', items: ['All discipline is discussed by the commissioners before a decision is made.', 'Activity: play more than half of your user games (games against other coaches) each season, or you can be removed from the league.', 'Discipline for rule violations ranges from a verbal warning to league expulsion, depending on severity.', 'Quitting a game against a coach on purpose is an automatic forced loss.', 'Quitting a game against a coach because of a technical problem: you may reschedule and retry it 1 more time.', 'If the technical problem happens while you\'re down by more than 4 possessions with 10 minutes or less left, it\'s a forced loss for the losing team.', 'A rage-quit forced loss applies only to the game that was rage quit.', 'Quitting a game against the CPU without proof of a technical problem is an automatic forced loss. With proof, you may retry it 1 more time.'] },
  { h: 'Streaming & Broadcasts', items: ['We recommend streaming every user vs user game on the OEC YouTube channel. Ask a commissioner in Discord for the account login.', 'Set the stream to Public: the AI player ratings, Players to Watch and the game write-ups can only use public broadcasts.', 'Commentary: the coach who is NOT streaming usually commentates. He needs the stream shared to him in a party (Share Screen) to see the game.', 'Share Screen in a party is a PlayStation feature, and most of the league is on PlayStation. Xbox coaches may not be able to commentate this way.', 'Broadcast crews: want commentary on your game? Ask in the Booth thread in #streams-and-broadcasts, like "Request: Indiana vs Miami Sat 8pm". The commissioners post each game\'s crew there (play-by-play, color, sideline), and it shows on the game page.'] },
  { h: 'Sportsmanship', items: ['The Golden Rule: treat other coaches the way you want to be treated.'] },
  { h: 'Season 5 Restart (history)', items: ['Season 5 starts a new dynasty. All coach data and league history from Seasons 1–4 are kept.', 'Seeding for Season 5 is career win % against users (ties: more wins); new coaches go last in the order they joined. From the end of Season 5 on, finishing first or last in your tier decides promotion and relegation.', 'Team draft (done): coaches picked any FBS team in reverse seeding order, the newest coach first and the top seed last. The results are in the Discord Teams thread.', "Each tier conference was rebuilt around its coaches' teams plus CPU teams to make 9. Teams that were moved out went to G5 conferences that fit by location or rivals."] },
];

/* ---------- Preview bar (demo mode only) ----------
   With no Firebase config the site runs on demo data and saves nothing. This bar lets a preview switch who it's
   viewed as and which demo data set it shows. It never appears on the live site. */
if (DEMO && typeof document !== 'undefined') {
  // Some previews can't show browser pop-ups: there a confirmation counts as yes and a message shows as a banner.
  try { const t = window.confirm; if (window.self !== window.top) { window.confirm = () => true; window.alert = m => { const n = document.createElement('div'); n.className = 'demotoast'; n.textContent = String(m); document.body.appendChild(n); setTimeout(() => n.remove(), 4000); }; window.prompt = (m, d) => d || ''; } } catch (e) { }
  const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } };
  const who = () => ls('oecDemoUid') || '', set = () => { try { return sessionStorage.getItem('oecDemoSet') || ''; } catch (e) { return ''; } };
  const bar = () => {
    const w = who(), s = set(), here = location.pathname.endsWith('admin.html');
    const b = (on, attr, label) => `<button type="button" class="${on ? 'on' : ''}" ${attr}>${label}</button>`;
    return `<div class="demobar" role="region" aria-label="Preview controls"><b>PREVIEW</b><span>Nothing here saves.</span>
      <span class="db-grp">View as ${b(w === 'u_commish', 'data-demoas="u_commish"', 'Commissioner')}${b(w === 'u_coach2', 'data-demoas="u_coach2"', 'Coach')}${b(!w, 'data-demoas=""', 'Visitor')}</span>
      <span class="db-grp">Data ${b(!s, 'data-demoset=""', 'Season 5')}${b(s === 'playoff', 'data-demoset="playoff"', 'Season 5 playoff')}${b(s === 'restart', 'data-demoset="restart"', 'Restart setup')}</span>
      <span class="db-grp">${here ? '<a href="index.html">Open the site</a>' : w === 'u_commish' ? '<a href="admin.html">Commissioner Tools</a>' : ''}<button type="button" data-demoreset>Reset</button></span></div>`;
  };
  const put1 = () => { if (!document.body) return; const old = document.querySelector('.demobar'); if (old) old.remove(); document.body.insertAdjacentHTML('afterbegin', bar()); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', put1); else put1();
  document.addEventListener('click', e => {
    const a = e.target.closest('[data-demoas]'), s = e.target.closest('[data-demoset]'), r = e.target.closest('[data-demoreset]');
    if (!a && !s && !r) return;
    e.preventDefault(); e.stopPropagation();
    if (a) { if (a.dataset.demoas) localStorage.setItem('oecDemoUid', a.dataset.demoas); else localStorage.removeItem('oecDemoUid'); if (!a.dataset.demoas && location.pathname.endsWith('admin.html')) { location.href = 'index.html'; return; } }
    if (s) { sessionStorage.setItem('oecDemoSet', s.dataset.demoset); sessionStorage.removeItem('oecDemo'); location.href = location.pathname + (s.dataset.demoset ? '?demo=' + s.dataset.demoset : '?demo=') + location.hash; return; }
    if (r) sessionStorage.removeItem('oecDemo');
    location.reload();
  }, true);
}
