import {
  $, $$, esc, D, DEMO, PHASES, loadAll, batch, put, newId, loadBallots, auth, isCommish, watchAuth, refreshProfile,
  team, teamColor, teamColor2, isUserTeam, leagueTeams, played, seasonGames, slug, fmtOdds, fmtLine, weekLabel, lineOf, freshLine,
  orderGroup, canonCoach, divisions, settleOps, grade, profit, wagerLabel, defaultLeague, futuresSnapshot, settleFuturesOps, ensureFutures, boardOps, parlayOps, legsHtml, fmtTime, pollFor, gotwTally, potwResult, potwWeek, projectedAdvance, fmtAdvance, awardGame, coachOf, seasonNum, divOf, oneConference, playbookOf, pbSeason, pbOpen, pbLocked, marginSwing, calib
, loadAI, aiPublished, aiByCommish, coachesReviewed, aiProvisional, AI, kickoffOf, fmtKick, KICK_WINDOWS, windowTs, kickWindow
, reliefPatch, winTotalsSnapshot, winsLockedTeam, postEarlyCcg, earlyCcg, raceSim, AWARD_DEFS, tallyAwards, awardGames, awardGameLabel, awardCoaches, sameName, curWeek, wkName, wkShort, wkOf, phaseName, picksOpen, openerId, firstGameOf
, passStart, recSnapshot, artifactSet, ARTIFACT_TIERS, DEFAULT_ARTIFACTS, artifactPath, ACCOLADES, accVal, accSnapshot
, tiered, tierList, tierOfConf, tierOfTeam, tierZones, seasonOutcome, draftState, DRAFT_CLOCK, restartSeeds, coachPct, userTeams, watchImports, stableJSON, crewOf, CREW_ROLES, bonusList, TIER_DEFAULT, progById, isConfGame, fbsConf, rivalryOf, rivalryName, savedRival, rvKey, fcsList, fcsId, isFcs, CFP_ROUNDS, RULEBOOK_S5, isUU, settleTierFuturesOps, draftOrderFromSeeds, tierSizes, advanceDue, promoOn, promoLast, boostPct, promoBackOps, ctDayEnd} from './core.js?v=195';
// Broadcast scouting nudges the ratings a little, so load it before any lines get posted from here.
loadAI();
import { lookupColor, lookupAbbr, lookupProgram, programList } from './programs.js?v=5';

// Tabs: the weekly job lives on "This Week"; everything else is occasional. Awards only shows when it matters.
// The Restart tab is archived once the restart is finished or its first season has been published.
const restartOpen = () => { const lg = L(); return !(lg.restart?.done || (lg.tiers && lg.tiers.from != null && lg.season >= +lg.tiers.from)); };
const TABS = () => [...(restartOpen() ? [['restart', 'Restart']] : []), ['advance', 'This Week'], ['games', 'Scores & Schedule'], ['import', 'Screenshots'], ['betting', 'Sportsbook'], ['pass', 'Cracker Pass'], ['teams', 'Teams & Coaches'],
  ...(L().phase === PHASES.CCG || L().phase === PHASES.POST || L().awards?.open ? [['awards', 'Awards']] : []), ['preseason', 'New Season'], ['settings', 'Settings']];
const ST = { tab: 'advance', desk: 'no', gamesWeek: null, msg: '', step: 1, draft: null, done: null };
// A reload keeps you where you were: the tab, the week picked on Scores & Schedule, open sections and the scroll
// spot are remembered for this browser tab (opening Commissioner Tools fresh still starts on This Week).
const SAVED = (() => { try { return JSON.parse(sessionStorage.getItem('oecAdminView') || 'null') || {}; } catch (e) { return {}; } })();
if (SAVED.tab) ST.tab = SAVED.tab;
if (location.hash === '#rep') { ST.tab = 'advance'; ST.step = 1; history.replaceState(null, '', location.pathname); setTimeout(() => document.querySelector('.dsc-rep, .notice .gold')?.scrollIntoView({ block: 'center' }), 1500); }
if (SAVED.gamesWeek != null) ST.gamesWeek = SAVED.gamesWeek;
if (SAVED.open) ST.open = SAVED.open;
if (location.hash === '#accts') { ST.tab = 'teams'; ST.open = { ...(ST.open || {}), accts: true }; history.replaceState(null, '', location.pathname); setTimeout(() => document.querySelector('[data-keepopen="accts"]')?.scrollIntoView({ block: 'start' }), 1500); }
let restoreY = SAVED.y || 0;
const saveView = () => { try { sessionStorage.setItem('oecAdminView', JSON.stringify({ tab: ST.tab, gamesWeek: ST.gamesWeek, open: ST.open || {}, y: Math.round(scrollY) })); } catch (e) { } };
addEventListener('pagehide', saveView);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveView(); });
setTimeout(() => { restoreY = 0; }, 8000);   // stop trying to restore the scroll spot once things have settled
const L = () => D.league;
const SN = y => 'Season ' + seasonNum(y);   // seasons are shown by number, never by year
// The league's teams plus coaches playing outside the tiers this season (their ratings price their lines too).
const allCoachTeams = () => [...leagueTeams(), ...(tiered() ? D.teams.filter(t => isUserTeam(t) && !tierOfTeam(t)) : [])];
const teamOpts = (sel, blank, filter = () => true) => (blank ? `<option value="">${blank === true ? '—' : esc(blank)}</option>` : '') +
  D.teams.filter(filter).slice().sort((a, b) => a.name.localeCompare(b.name)).map(t => `<option value="${esc(t.id)}" ${t.id === sel ? 'selected' : ''}>${esc(t.name)}</option>`).join('');
// Account team picker: league teams, then any coached team outside the league (or the one this account already has).
const acctTeamOpts = u => {
  const conf = L().conference, opt = t => `<option value="${esc(t.id)}" ${t.id === u.teamId ? 'selected' : ''}>${esc(t.name)}</option>`, byName = (a, b) => a.name.localeCompare(b.name);
  const tr = tiered(), isIn = t => tr ? !!tierOfTeam(t) : t.conf === conf, lbl = tr ? 'tiers' : conf;
  const inL = D.teams.filter(isIn).sort(byName), out = D.teams.filter(t => !isIn(t) && (isUserTeam(t) || t.id === u.teamId)).sort(byName);
  return `<option value="">Spectator (no team)</option><optgroup label="${tr ? 'In the tiers' : esc(conf)}">${inL.map(opt).join('')}</optgroup>${out.length ? `<optgroup label="Outside the ${esc(lbl)}">${out.map(opt).join('')}</optgroup>` : ''}`;
};
// Advance clock: the header shows a projected advance 3 days after the last one (+24h when extended).
const toLocalInput = ts => { const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
// Open/closed state for collapsible sections, remembered across reloads (falls back to a default).
const kOpen = (k, def = false) => ((ST.open && k in ST.open) ? ST.open[k] : def) ? 'open' : '';
// League status strip at the top of every tab: where the league is, whether betting is open and when the next
// advance is due, with the advance-date controls tucked into a dropdown.
// ---------- "Send notifications now" ----------
// Notifications go out from the GitHub job (league-notifications.yml). GitHub runs scheduled jobs late when it's busy,
// so when something is waiting this card offers a shortcut to the job's page, where "Run workflow" sends it in about
// a minute. Waiting = the league's advance or latest message isn't in push-state.json (what the job has already sent),
// read from the site itself, not the database.
const GH_REPO = (() => { const h = location.hostname, seg = location.pathname.split('/').filter(Boolean)[0];
  return h.endsWith('.github.io') && seg && !/\.html?$/.test(seg) ? `${h.split('.')[0]}/${seg}` : 'TheChunkiest/OEC-CFB-League'; })();
const RUN_URL = `https://github.com/${GH_REPO}/actions/workflows/league-notifications.yml`;
let PS = null, psAt = 0;
async function loadPushState(force) {
  if (!force && Date.now() - psAt < 60000) return; psAt = Date.now();
  try { const r = await fetch('push-state.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) PS = await r.json(); } catch (e) { return; }
  const el = $('#sendNow'); if (el) el.outerHTML = sendNowCard();
  const sl = $('#storyList'); if (sl && !sl.querySelector('[data-dirty]') && !sl.contains(document.activeElement)) sl.innerHTML = storyList();
}
// The accounts, keyed the way the bot keys them (its id, else its place in the list).
const repList = () => { const rs = (L().reporters || []).filter(r => r && String(r.name || '').trim()); return (rs.length ? rs : DEFAULT_REPORTERS).map((r, i) => ({ key: String(r.id || i), name: r.name })); };
const repSelect = f => `<select data-f="${f}">${repList().map(r => `<option value="${esc(r.key)}">${esc(r.name)}</option>`).join('')}</select>`;
function storyList() {
  // What the bot has running (from push-state.json, which the bot saves after each run), plus the hand controls:
  // edit a storyline, post its next update yourself, end it, or delete it and its posts. Each change is saved on the
  // league doc and the bot carries it out on its next run.
  if (!PS) return '<span class="muted small">Loading…</span>';
  const S = PS.stories || {}, open = S.open || [], lg = L(), SL = lg.stories || {}, ops = S.ops || [];
  const idea = SL.idea, ideaWaiting = idea?.text && idea.id !== S.ideaUsed, ren = SL.titles || {};
  const waiting = sid => ['edit', 'post', 'drop'].filter(k => SL[k]?.[sid]?.at && !ops.includes(`${k}:${sid}:${SL[k][sid].at}`));
  const what = (k, sid) => k === 'drop' ? (SL.drop[sid].how === 'delete' ? 'deleting it and its posts' : 'ending it') : k === 'post' ? 'your post' : 'your changes';
  const pend = sid => { const w = waiting(sid); return w.length ? `<span class="small story-wait">⏳ Waiting for the bot: ${w.map(k => what(k, sid)).join(', ')}. It goes out on the next run, usually within 10 minutes.</span>` : ''; };
  const row = s => `<div class="story-row" data-sid="${esc(s.id)}"><div class="story-name"><span>🧵</span><input value="${esc(ren[s.id] || s.title)}" maxlength="48" data-sid="${esc(s.id)}" aria-label="Storyline name"><button class="sm ghost" data-act="storyTitle" data-sid="${esc(s.id)}">Rename</button></div>
    <span class="muted small">${s.arc === 'season' ? 'Season-long, wraps up in bowl season' : `Wraps up by ${wkName(s.closeWk)}`} · ${s.n || 0} update${s.n === 1 ? '' : 's'}${(s.cast || []).length ? ' · ' + esc(s.cast.join(', ')) : ''}${s.manual ? ' · started by you' : ''}</span>${s.summary ? `<span class="small">${esc(s.summary)}</span>` : ''}${pend(s.id)}
    <details class="story-tools"><summary>Edit, post or remove</summary>
      <label class="story-f">What's happened so far<textarea data-f="summary" rows="2" maxlength="400">${esc(s.summary || '')}</textarea></label>
      <label class="story-f">Where it goes next <span class="muted">(only the writers see this)</span><textarea data-f="plan" rows="2" maxlength="500">${esc(s.plan || '')}</textarea></label>
      <label class="story-f">Cast <span class="muted">(coaches, separated by commas)</span><input data-f="cast" value="${esc((s.cast || []).join(', '))}"></label>
      <div class="row"><button class="sm gold" data-act="storyEdit" data-sid="${esc(s.id)}">Save changes</button></div>
      <div class="story-sep"><b>Post the next update yourself</b><span class="muted small">It goes out as this storyline's next post, in its thread.</span></div>
      <label class="story-f">From${repSelect('who')}</label>
      <textarea data-f="text" rows="3" maxlength="400" placeholder="What the account posts"></textarea>
      <label class="story-chk"><input type="checkbox" data-f="finale"> This is the finale (the storyline ends after it)</label>
      <div class="row"><button class="sm" data-act="storyPost" data-sid="${esc(s.id)}">Post it</button></div>
      <div class="story-sep"><b>Remove it</b><span class="muted small">End it stops new posts and keeps what's in Discord. Delete also removes its posts from Discord.</span></div>
      <div class="row"><button class="sm ghost" data-act="storyDrop" data-how="end" data-sid="${esc(s.id)}">End it</button><button class="sm danger" data-act="storyDrop" data-how="delete" data-sid="${esc(s.id)}">Delete it and its posts</button></div>
    </details></div>`;
  const meta = (S.doneMeta || []).slice().reverse(), done = (S.done || []).slice(-5).reverse();
  return (open.length ? open.map(row).join('') : '<p class="muted small" style="margin:4px 0">No storyline running right now.</p>')
    + (ideaWaiting ? `<p class="small" style="margin:6px 0">⏳ Next up, your idea: “${esc(idea.text)}”</p>` : '')
    + (SL.start?.id && !ops.includes(`start:${SL.start.id}`) ? `<p class="small story-wait" style="margin:6px 0">⏳ Starting “${esc(SL.start.title)}” on the bot's next run.</p>` : '')
    + (meta.length ? `<div class="story-done"><b class="small">Finished</b>${meta.map(x => `<div class="story-drow"><span class="small">${esc(x.title)}</span>${waiting(x.id).length ? '<span class="small story-wait">⏳ Deleting on the next run</span>' : `<button class="sm ghost" data-act="storyDrop" data-how="delete" data-sid="${esc(x.id)}">Delete its posts</button>`}</div>`).join('')}</div>` : '')
    + (done.length && !meta.length ? `<p class="muted small" style="margin:8px 0 0">Finished: ${done.map(esc).join(' · ')}</p>` : '')
    + `<details class="story-tools story-new"><summary>Start a storyline yourself</summary>
      <label class="story-f">Name<input data-f="title" maxlength="48" placeholder="Like “The Punter Conspiracy”"></label>
      <label class="story-f">Cast <span class="muted">(coaches, separated by commas)</span><input data-f="cast"></label>
      <label class="story-f">First post from${repSelect('who')}</label>
      <textarea data-f="text" rows="3" maxlength="400" placeholder="The post that breaks the story"></textarea>
      <label class="story-f">Wraps up after<select data-f="weeks">${[2, 3, 4, 5, 6].map(n => `<option value="${n}"${n === 3 ? ' selected' : ''}>${n} weeks</option>`).join('')}</select></label>
      <p class="muted small" style="margin:4px 0">After your first post the writers keep it going like any other storyline. Use Edit to steer it, or post every update yourself.</p>
      <div class="row"><button class="sm gold" data-act="storyStart">Start it</button></div></details>`;
}
function pendingNotes() {
  const lg = L(); if (!lg.pushKey || !PS) return [];
  const out = [], key = `${lg.season}|${lg.week}|${lg.phase}` + (lg.pre ? '|pre' : '');
  if (PS.adv !== key) out.push(lg.phase === PHASES.REG || lg.phase === PHASES.CCG || lg.phase === PHASES.POST ? `${wkName(lg.week)} advance` : `${phaseName(lg)} update`);
  if (lg.announce?.id && lg.announce.id !== PS.ann) out.push('your message to the league');
  return out;
}
function sendNowCard() {
  const p = pendingNotes();
  if (!p.length) return '<div id="sendNow"></div>';
  const what = p.join(' and '), cap = what.charAt(0).toUpperCase() + what.slice(1);
  return `<div id="sendNow" class="card sendnow"><span class="sn-ic" aria-hidden="true">📣</span><div class="sn-t"><b>Notification${p.length > 1 ? 's' : ''} waiting</b><span>${esc(cap)}</span></div>
    <a class="btn gold sn-go" href="${RUN_URL}" target="_blank" rel="noopener">Send now ↗</a>
    <p class="sn-help">GitHub sends ${p.length > 1 ? 'these' : 'it'} on its own, usually within 15 minutes. <b>Send now</b> opens GitHub: tap <b>Run workflow</b>, then the green <b>Run workflow</b>, and it goes out in about a minute. This card clears once it's sent.</p></div>`;
}
setInterval(() => { if (!document.hidden && ['advance', 'settings'].includes(ST.tab)) loadPushState(); }, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) loadPushState(true); });
// Accolades for the notification job: a compact copy on the league doc, refreshed after scores, advances and awards.
// The job compares it with what it last saw and tells each account about new accolades and artifacts.
let accT = 0; const queueAccSnap = () => { clearTimeout(accT); accT = setTimeout(syncAccSnap, 3000); };   // after the database has echoed the change back
async function syncAccSnap() {
  try { if (!L().passStart) await put('meta', 'league', { passStart: L().season }, true);   // first run: the pass starts this season
    const snap = accSnapshot(L().season), old = L().accSnap, rec = recSnapshot();
    if (stableJSON(old) !== stableJSON(snap) || stableJSON(L().recSnap) !== stableJSON(rec)) await put('meta', 'league', { accSnap: snap, recSnap: rec }, true); } catch (e) { console.warn('accolades snapshot', e); }
}
function statusBar() {
  const lg = L(), p = projectedAdvance(), ext = lg.advExt || 0, clock = lg.phase === PHASES.REG || lg.phase === PHASES.CCG;
  return `<div class="card adminstatus">
    <div class="as-row">
      <div class="as-it"><span>Now</span><b>${esc(weekLabel())}</b><small>${esc(phaseName(lg))} · ${SN(lg.season)}</small></div>
      <div class="as-it"><span>Betting</span><b class="${lg.bettingOpen ? 'win' : 'loss'}">${lg.bettingOpen ? 'Open' : 'Locked'}</b><button class="sm ghost" data-act="toggleBet">${lg.bettingOpen ? 'Lock all' : 'Unlock'}</button></div>
      ${clock ? `<div class="as-it"><span>Next advance</span><b>${p ? esc(fmtAdvance(p)) : '—'}</b>${ext ? `<button class="sm ghost" data-act="advExt" data-h="0">Remove +${ext}h</button>` : (() => { const hol = lg.advancedAt ? advanceDue(lg.advancedAt).holidays : []; return `<small>3 days${hol.length ? ` + ${hol.length} for ${esc(hol.join(', '))}` : ''}</small>`; })()}</div>` : ''}
    </div>
    ${clock ? `<details class="as-more" data-keepopen="clock" ${kOpen('clock')}><summary>Change the advance date</summary>
      <div class="row" style="margin-top:8px"><label class="muted small" style="margin:0">Next advance date</label><input type="date" id="advNext" value="${lg.advNext && lg.advNext > (lg.advancedAt || 0) ? toLocalInput(lg.advNext).slice(0, 10) : ''}" style="width:auto"><button class="sm" data-act="saveAdvNext">Save</button>${lg.advNext && lg.advNext > (lg.advancedAt || 0) ? '<button class="sm ghost" data-act="saveAdvNext" data-clear="1">Back to 3 days</button>' : ''}</div>
      <div class="row" style="margin-top:8px"><label class="muted small" style="margin:0">Last advance was</label><input type="datetime-local" id="advAt" value="${lg.advancedAt ? toLocalInput(lg.advancedAt) : ''}" style="width:auto"><button class="sm ghost" data-act="saveAdvAt">Fix</button></div>
      <p class="muted small" style="margin:6px 0 0">The next advance is projected 3 days after the last one${ext ? ` (+${ext}h this week)` : ''}. Set a date to override it for this week; the next advance clears it.</p></details>` : ''}</div>`;
}
const flash = m => { ST.msg = m; ST.clear = true; render(); window.scrollTo(0, 0); };
// Broadcast list edits: redraw in place (same scroll, sections stay open, other unsaved picks kept).
const stay = m => {
  const y = scrollY, picks = {}; $$('[data-vidpick]').forEach(el => { if (el.value) picks[el.dataset.vidpick] = el.value; });
  ST.msg = ''; render();
  Object.entries(picks).forEach(([vid, val]) => { const el = $(`[data-vidpick="${vid}"]`); if (el) el.value = val; });
  scrollTo(0, y); if (m) toast(m);
};
function toast(m) { let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); } el.textContent = m; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(() => el.classList.remove('on'), 1800); }
const findTeam = s => { const q = String(s || '').trim().toLowerCase(); return D.teams.find(t => t.id === q || t.name.toLowerCase() === q || (t.abbr || '').toLowerCase() === q || lookupAbbr(t.name).toLowerCase() === q); };

/* ---------- Top 25 editor ---------- */
function pollTeams(s = L().season) {
  const ids = new Set(leagueTeams(s).map(t => t.id)); Object.keys(pollFor(s, 99)).forEach(id => ids.add(id));
  D.games.filter(g => g.season === s).forEach(g => { ids.add(g.home); ids.add(g.away); });
  return [...ids].map(team);
}
// Games entered more than once for the same week and matchup (keeps the first, and never a game with a score).
// The program a team id was made from (ids come from the school name), and whether it has seasons behind it.
const progOfId = id => programList().find(p => slug(p.name) === id);
const hasPast = id => D.games.some(g => g.season < L().season && (g.home === id || g.away === id));
// Teams whose name was switched to another school in the table: their past seasons now show the new name.
const renamedTeams = () => D.teams.filter(t => { const o = progOfId(t.id); return o && t.name && o.name !== t.name && slug(t.name) !== t.id && hasPast(t.id); });
function renamedCard() {
  return renamedTeams().map(t => { const o = progOfId(t.id); return `<div class="card" style="border-color:var(--gold)"><b>⚠️ ${esc(o.name)} was renamed to ${esc(t.name)}</b>
    <p class="small" style="margin:6px 0">So every past ${esc(o.name)} season now shows as ${esc(t.name)}. Split them: ${esc(o.name)} gets its name and history back (with its coaches still credited for those seasons), and ${esc(t.name)} becomes its own team${t.coach ? ` with ${esc(t.coach)}` : ''}, taking the ${SN(L().season)} schedule, playbook, bets and rankings.</p>
    <button class="gold sm" data-act="splitTeam" data-id="${esc(t.id)}">Split into ${esc(o.name)} and ${esc(t.name)}</button></div>`; }).join('');
}
// Preseason picks status for the commissioner: open from publishing until the first score, with manual control.
// Season Opener boost: retired (every Week 0 game gets the +15% moneyline boost). The card is kept off.
function openerAdminCard() {
  return '';   // every Week 0 game gets the moneyline boost now: nothing to pick
  const lg = L(); if (lg.phase !== PHASES.REG || D.games.some(g => g.season === lg.season && played(g))) return '';
  const cur = openerId(), gs = D.games.filter(g => g.season === lg.season && !played(g) && (g.type || 'reg') === 'reg'), w = gs.length ? Math.min(...gs.map(g => g.week)) : null;
  const opts = gs.filter(g => g.week === w);
  return `<div class="card"><b>🏈 Season Opener boost</b><p class="muted small" style="margin:6px 0">+15% profit on moneyline bets (either team) on the first game of the season.</p>
    <div class="row"><select id="openerSel" style="width:auto">${!cur ? '<option value="">Pick the opener</option>' : ''}${opts.map(g => `<option value="${esc(g.id)}" ${g.id === cur ? 'selected' : ''}>${esc(team(g.away).name)} @ ${esc(team(g.home).name)}</option>`).join('')}</select><button class="sm" data-act="setOpener">Save</button></div></div>`;
}
function picksAdminCard() {
  const lg = L(), pp = lg.prePicks; if (lg.phase !== PHASES.REG) return '';
  const open = picksOpen(lg), started = D.games.some(g => g.season === lg.season && played(g));
  if (!open && started) return '';
  // A season published before picks existed (or without them): offer to open them until the first score.
  if (!pp || pp.season !== lg.season) return `<div class="card"><b>🔮 Preseason picks</b><p class="muted small" style="margin:6px 0">Not open for ${SN(lg.season)} yet. Open them now and coaches can pick until the first score of the season is saved.</p><button class="sm gold" data-act="togglePicks">Open preseason picks</button></div>`;
  return `<div class="card"><b>🔮 Preseason picks are ${open ? 'open' : 'closed'}</b><p class="muted small" style="margin:6px 0">${open ? 'Coaches can make their picks on the Vote page until the first score of the season is saved; then they lock and go public.' : 'Closed early. Reopen until the first score is saved?'}</p>
    <button class="sm ${open ? 'ghost' : ''}" data-act="togglePicks">${open ? 'Close picks now' : 'Reopen picks'}</button></div>`;
}
function schedDupes(gs) {
  const seen = new Map(), extra = [];
  gs.slice().sort((a, b) => (b.homeScore != null) - (a.homeScore != null) || String(a.id).localeCompare(String(b.id))).forEach(g => {
    const k = `${g.week}|${g.away}|${g.home}`; if (seen.has(k)) { if (g.homeScore == null) extra.push(g); } else seen.set(k, g);
  });
  return extra;
}
function pollEditor(week, override, season = L().season) {
  const cur = override ? Object.fromEntries(override.map(x => [x.id, x.r])) : pollFor(season, week);
  const ts = pollTeams(season).sort((a, b) => (cur[a.id] || 99) - (cur[b.id] || 99) || a.name.localeCompare(b.name));
  return `<div class="poll">${ts.map(t => `<label class="pollrow"><span><i class="sw" style="background:${esc(teamColor(t))}"></i> ${esc(t.name)} <span class="muted small">${esc(isUserTeam(t) ? t.coach : '')}</span></span>
    <span class="row" style="flex-wrap:nowrap"><b class="muted">#</b><input type="number" inputmode="numeric" min="1" max="25" data-poll="${esc(t.id)}" value="${cur[t.id] || ''}" placeholder="—" style="width:70px"></span></label>`).join('')}</div>
    <p class="muted small">Leave blank for unranked. Teams not in your schedule can be ignored; only teams you rank get a number.</p>`;
}
function readPoll() {
  const arr = [], seen = {};
  for (const el of $$('[data-poll]')) {
    if (el.value === '') continue;
    const r = Math.round(+el.value);
    if (!(r >= 1 && r <= 25)) throw new Error(`${team(el.dataset.poll).name}: rank must be 1–25.`);
    if (seen[r]) throw new Error(`Two teams are ranked #${r} (${team(seen[r]).name} and ${team(el.dataset.poll).name}).`);
    seen[r] = el.dataset.poll; arr.push({ id: el.dataset.poll, r });
  }
  return arr.sort((x, y) => x.r - y.r);
}
const pollKey = (week, season = L().season) => `${season}_${week}`;
// Which week's Top 25 the editor is showing: this week unless the commissioner picked an earlier one to fix.
const pollWk = () => { const c = curWeek(L()); return ST.pollWk != null && ST.pollWk <= c ? ST.pollWk : c; };
function pollWeekPick() {
  const c = curWeek(L()), wks = [];
  for (let w = c; w >= Math.max(1, c - 3); w--) wks.push(w);
  return `<label class="row" style="margin:0 0 8px;gap:8px"><span class="muted small">Rankings entering</span><select id="pollWkSel" style="width:auto">${wks.map(w => `<option value="${w}"${w === pollWk() ? ' selected' : ''}>${esc(wkName(w))}</option>`).join('')}</select></label>`;
}
const pollChanged = (arr, week) => { const cur = pollFor(L().season, week); return arr.length !== Object.keys(cur).length || arr.some(x => cur[x.id] !== x.r); };

/* ---------- shared pieces ---------- */
function deskBlock() {
  return `<div class="card"><h3 style="margin-top:0">Post a Commissioner's Desk note with this advance?</h3>
    <div class="seg"><button data-desk="yes" class="${ST.desk === 'yes' ? 'on' : ''}">Yes</button><button data-desk="no" class="${ST.desk === 'no' ? 'on' : ''}">No</button></div>
    <div ${ST.desk === 'yes' ? '' : 'hidden'}><label>Note to the league (shows at the top of the Home page)</label><textarea id="deskText" rows="4" placeholder="Advance times, reminders, trash talk…">${esc(ST.draft?.desk?.text || '')}</textarea></div>
    <p class="muted small">${L().pushKey ? 'Coaches with notifications on get this note in the advance notification. ' : ''}Choosing No clears last week's note from the Home page.</p></div>`;
}
// The note is signed with the commissioner who posted it and when, for the Home page card.
const deskSig = () => ({ by: auth.profile?.name || '', at: Date.now() });
const deskValue = () => ST.desk === 'yes' && $('#deskText')?.value.trim() ? { show: true, text: $('#deskText').value.trim(), ...deskSig() } : { show: false, text: '' };
// A coach's report (Discord results thread, or src 'site' from the game page) is either a score (h and a) or a force win (ff = 'home' or 'away').
const hasReport = g => !!(g.reported && (g.reported.ff === 'home' || g.reported.ff === 'away' || (g.reported.h != null && g.reported.a != null)));
function scoreRows(games, dr) {
  return games.map(g => {
    const l = lineOf(g), d = dr && dr.scores[g.id];
    const av = d ? d.a : (g.awayScore ?? ''), hv = d ? d.h : (g.homeScore ?? ''), ff = d ? d.ff : (g.forfeit ? (+g.awayScore > +g.homeScore ? 'away' : 'home') : '');
    const row = (side, v) => { const t = team(g[side]); return `<div class="sr"><span class="tn"><i class="sw" style="background:${esc(teamColor(t))}"></i><b>${esc(t.name)}</b> <span class="muted small">${isUserTeam(t) ? esc(t.coach) + ' · ' : ''}${side === 'home' ? (g.neutral ? 'neutral' : 'home') : 'away'}</span></span>
      <input class="score" type="number" inputmode="numeric" min="0" data-sc="${esc(g.id)}" data-side="${side}" value="${esc(v)}" placeholder="–"></div>`; };
    // Kickoff: the commissioner can set one agreed outside the site (unplayed games only).
    const ko = kickoffOf(g), dl = x => { const d = new Date(x - new Date(x).getTimezoneOffset() * 6e4); return d.toISOString().slice(0, 16); };
    // A date plus Morning / Afternoon / Evening / Night (like the coaches' invites), or an exact time.
    const kw = ko && kickWindow(ko), kday = ko ? dl(ko).slice(0, 10) : '', kclock = ko && !kw ? dl(ko).slice(11, 16) : '';
    // (Coach vs CPU games in tiered seasons have no kickoff to set.)
    const kick = played(g) || (tiered(g.season) && !isUU(g)) ? '' : `<div class="kickrow kickset" data-kickrow="${esc(g.id)}"><span class="muted small">🕗 Kickoff</span>
      <input type="date" data-kday="${esc(g.id)}" value="${kday}" aria-label="Kickoff day">
      <select data-kwin="${esc(g.id)}" aria-label="Time of day">${KICK_WINDOWS.map(w => `<option value="${w[0]}"${(kw ? kw[0] : ko ? '' : 'night') === w[0] ? ' selected' : ''}>${w[1]}</option>`).join('')}<option value="exact"${ko && !kw ? ' selected' : ''}>Exact time…</option></select>
      <input type="time" data-kclock="${esc(g.id)}" value="${kclock}" aria-label="Exact time"${ko && !kw ? '' : ' hidden'}>
      <button class="sm" data-act="setKick" data-g="${esc(g.id)}">${ko ? 'Update' : 'Set'}</button>${ko ? `<button class="sm ghost" data-act="clearKick" data-g="${esc(g.id)}">Clear</button>` : ''}</div>`;
    // Per-game bet lock: e.g. lock a game once it kicks off while the rest of the board (the title game) stays open.
    const lock = played(g) ? '' : `<div class="kickrow"><span class="muted small">${g.locked ? '🔒 Bets on this game are locked' : '🎟️ Bets on this game are open'}</span><button class="sm ${g.locked ? '' : 'ghost'}" data-act="gameLock" data-g="${esc(g.id)}">${g.locked ? 'Unlock' : 'Lock bets'}</button></div>`;
    // Broadcast crew (the Booth): play-by-play, color and sideline, for user games.
    const cr = crewOf(g) || {}, crew = played(g) || (tiered(g.season) && !isUU(g)) ? '' : `<div class="kickrow kickset"><span class="muted small">🎙️ Booth</span>
      ${CREW_ROLES.map(([k, l]) => `<input data-crew="${esc(g.id)}" data-role="${k}" value="${esc(cr[k] || '')}" placeholder="${k === 'pbp' ? 'Play-by-play' : l[0].toUpperCase() + l.slice(1)}" aria-label="${l}" style="width:110px">`).join('')}
      <button class="sm" data-act="crewSet" data-g="${esc(g.id)}">${crewOf(g) ? 'Update' : 'Save'}</button></div>`;
    // Kickoff, the per-game bet lock and the forfeit pick are occasional, so they sit in a dropdown under the scores
    // with a one-line summary of where they stand.
    const sum = [played(g) ? '' : ko ? '🕗 ' + esc(fmtKick(ko, true)) : '🕗 No kickoff set', played(g) ? '' : g.locked ? '🔒 Bets locked' : '🎟️ Bets open', crewOf(g) && !played(g) ? '🎙️ Booth set' : '', ff ? '⚠️ Forfeit win' : ''].filter(Boolean).join(' · ') || 'Final · mark a forfeit';
    // A score a coach reported (Discord results thread or the game page): one tap confirms it or fills it in.
    const rp = !played(g) && hasReport(g) ? g.reported : null;
    const rpTxt = rp && (rp.ff ? `${esc(team(g[rp.ff]).abbr)} force win` : `${esc(team(g.away).abbr)} ${esc(rp.a)}, ${esc(team(g.home).abbr)} ${esc(rp.h)}`);
    const rep = rp ? `<div class="dsc-rep"><span>${rp.src === 'site' ? '📝 Reported on the hub' : '💬 Discord'}${rp.by ? ` · ${esc(rp.by)}` : ''}: <b>${rpTxt}</b></span><button class="sm gold" data-act="confirmReport" data-g="${esc(g.id)}">✓ Confirm &amp; save</button><button class="sm ghost" data-act="useReport" data-g="${esc(g.id)}">Edit</button><button class="sm ghost" data-act="dropReport" data-g="${esc(g.id)}" aria-label="Dismiss">✕</button></div>` : '';
    // Game notes for user-vs-user games: who stood out (names help most), for the AI that rates the players from the broadcast.
    const nv = d && d.n != null ? d.n : (g.gameNotes || ''), uvu = isUserTeam(team(g.home)) && isUserTeam(team(g.away));
    // Shown once a score is typed in (or when there are notes already); a finished game gets a small "+ Notes" link instead.
    const showN = !!nv || (!played(g) && av !== '' && hv !== '');
    const notes = uvu ? `<textarea class="gnote" data-gnote="${esc(g.id)}" rows="2" maxlength="500"${showN ? '' : ' hidden'} placeholder="Game notes for the AI (optional): who stood out, with names as F. Last (J. Smith ran wild; K. Riley had two picks), and whether it was called early">${esc(nv)}</textarea>` : '';
    return `<div class="card scorecard">${rep}${row('away', av)}${row('home', hv)}${notes}
      <div class="meta sc-line">${uvu && !showN ? `<a href="javascript:void 0" class="gnote-add" data-gnadd="${esc(g.id)}">＋ Notes</a> · ` : ''}${g.week !== L().week ? `<b class="gstat">${wkOf(g)}</b>${l ? ' · ' : ''}` : ''}${l ? `${g.lines ? 'Line' : 'Projected'}: ${esc(team(g.home).abbr)} ${fmtLine(l.spread)} · O/U ${l.total}` : ''} ${g.type && g.type !== 'reg' ? '· <span class="tag gold">' + esc(g.type.toUpperCase()) + '</span>' : ''}</div>
      <details class="sc-more"${ff ? ' open' : ''}><summary><div class="sumrow"><em>${sum}</em><span>Edit</span></div></summary>${kick}${crew}${lock}
      <div class="kickrow"><span class="muted small">Result</span><select data-ff="${esc(g.id)}" style="font-size:13px;padding:4px 8px;width:auto"><option value="">Played</option><option value="away" ${ff === 'away' ? 'selected' : ''}>Away forfeit win</option><option value="home" ${ff === 'home' ? 'selected' : ''}>Home forfeit win</option></select></div></details></div>`;
  }).join('');
}
function readScores(games) {
  const ops = [], missing = [];
  games.forEach(g => {
    const ff = $(`[data-ff="${g.id}"]`)?.value;
    if (ff) { ops.push({ op: 'set', col: 'games', id: g.id, data: { forfeit: true, awayScore: ff === 'away' ? 1 : 0, homeScore: ff === 'home' ? 1 : 0, homeCoach: team(g.home).coach || 'CPU', awayCoach: team(g.away).coach || 'CPU', playedAt: g.playedAt || Date.now() } }); return; }
    const a = $(`[data-sc="${g.id}"][data-side=away]`)?.value, h = $(`[data-sc="${g.id}"][data-side=home]`)?.value;
    if (a === '' || h === '' || a == null || h == null) { missing.push(g); return; }
    if (+a === +h) throw new Error(`${team(g.away).name} @ ${team(g.home).name} is tied — college games can't end tied.`);
    const nt = $(`[data-gnote="${g.id}"]`)?.value.trim().slice(0, 500);
    ops.push({ op: 'set', col: 'games', id: g.id, data: { forfeit: false, awayScore: +a, homeScore: +h, homeCoach: team(g.home).coach || 'CPU', awayCoach: team(g.away).coach || 'CPU', playedAt: g.playedAt || Date.now(), ...(nt != null && nt !== (g.gameNotes || '') ? { gameNotes: nt } : {}) } });
  });
  return { ops, missing };
}
const lineOps = (week, season = L().season) => boardOps(week, season);
// Before divisions change, save the alignment every past/current season was played with (once per season).
function alignSnapshot() {
  const A = { ...(L().align || {}) }, map = Object.fromEntries(leagueTeams().map(t => [t.id, t.div || '']));
  const seasons = [...new Set([...D.games.map(g => g.season), ...D.history.map(h => h.season)])].filter(x => x <= L().season);
  let changed = false; seasons.forEach(x => { if (!A[x]) { A[x] = { ...map, _one: !Object.values(map).some(Boolean) }; changed = true; } });
  return changed ? A : null;
}
// Re-price every open game, League Champion futures and win totals from all data entered so far.
async function refreshBooks() { queueAccSnap(); const p = L().phase; if (p === PHASES.REG || p === PHASES.CCG) await batch(boardOps(L().week)); }
async function saveScoresAndSettle(games) {
  const { ops, missing } = readScores(games);
  await batch(ops);
  await batch(settleOps(ops.map(o => o.id))); queueAccSnap();
  return { saved: ops.length, missing };
}

/* ---------- Weekly advance wizard: ① Results → ② Next week → ③ Review & confirm ---------- */
function draft() {
  const lg = L();
  if (!ST.draft || ST.draft.week !== lg.week || ST.draft.season !== lg.season) ST.draft = { season: lg.season, week: lg.week, scores: {}, poll: null, desk: { on: false, text: '' } };
  return ST.draft;
}
// This week's games plus any earlier regular-season games still missing a result.
const wizGames = () => { const s = L().season, W = L().week; return D.games.filter(g => g.season === s && (g.week === W || (g.week < W && !played(g) && (g.type || 'reg') === 'reg'))).sort((a, b) => a.week - b.week); };
function collectScores() {
  const dr = draft();
  wizGames().forEach(g => {
    const a = $(`[data-sc="${g.id}"][data-side=away]`), h = $(`[data-sc="${g.id}"][data-side=home]`), f = $(`[data-ff="${g.id}"]`);
    if (!a) return;
    const v = { a: a.value, h: h.value, ff: f ? f.value : '' }, nt = $(`[data-gnote="${g.id}"]`);
    if (nt) v.n = nt.value.trim().slice(0, 500);
    if (!v.ff && v.a !== '' && v.h !== '' && +v.a === +v.h) throw new Error(`${team(g.away).name} @ ${team(g.home).name} is tied — college games can't end tied.`);
    dr.scores[g.id] = v;
  });
}
function draftScoreOps() {
  const ops = [];
  Object.entries(draft().scores).forEach(([id, v]) => {
    const g = D.games.find(x => x.id === id); if (!g) return;
    const base = { homeCoach: team(g.home).coach || 'CPU', awayCoach: team(g.away).coach || 'CPU', playedAt: g.playedAt || Date.now(), ...(v.n != null && v.n !== (g.gameNotes || '') ? { gameNotes: v.n } : {}) };
    if (v.ff) ops.push({ op: 'set', col: 'games', id, data: { ...base, forfeit: true, awayScore: v.ff === 'away' ? 1 : 0, homeScore: v.ff === 'home' ? 1 : 0 } });
    else if (v.a !== '' && v.h !== '') ops.push({ op: 'set', col: 'games', id, data: { ...base, forfeit: false, awayScore: +v.a, homeScore: +v.h } });
  });
  return ops;
}
function stepper(n) {
  const steps = ['Results', 'Next week', 'Review & confirm'];
  return `<div class="stepper">${steps.map((t, i) => `<div class="st ${i + 1 === n ? 'on' : i + 1 < n ? 'done' : ''}"><b>${i + 1 < n ? '✓' : i + 1}</b><span>${t}</span></div>`).join('<i></i>')}</div>`;
}
function wizard() {
  const lg = L(), s = lg.season, W = lg.week, last = W >= lg.finalWeek, dr = draft(), TR = tiered(s), nextLbl = last ? (TR ? 'Conference Titles' : 'League Title') : `${wkName(W + 1)}`;
  if (ST.done) return ST.done;
  if (ST.step === 1) {
    const g = wizGames(), cur = g.filter(x => x.week === W), late = g.filter(x => x.week < W);
    return `${stepper(1)}<div class="card"><h2>${wkName(W)} results</h2><p class="muted small" style="margin:0">Enter every score as games finish. <b>Save scores now</b> locks those games and grades their bets mid-week; <b>Next</b> moves on to the Top 25 and advancing. Kickoff times, single-game bet locks and forfeits are under <b>Edit</b> on each game.</p>${lg.bettingOpen ? `<div class="row" style="margin-top:8px"><button class="sm ghost" data-act="lockWeek">🔒 Lock every ${wkName(W)} game</button><span class="muted small">Other weeks${TR ? '' : ' and the title game'} stay open.</span></div>` : ''}
</div>
      ${(() => { const n = g.filter(x => !played(x) && hasReport(x)).length; return n ? `<div class="notice row spread"><span>💬 ${n} score${n === 1 ? ' was' : 's were'} reported by coaches (Discord or the hub).</span><button class="sm gold" data-act="confirmReport" data-g="*">✓ Confirm &amp; save ${n === 1 ? 'it' : 'all ' + n}</button></div>` : ''; })()}
      ${late.length ? `<div class="notice">⚠️ ${late.length} earlier game${late.length === 1 ? ' is' : 's are'} still missing a result. Enter ${late.length === 1 ? 'it' : 'them'} here too.</div>${scoreRows(late, dr)}` : ''}
      ${!cur.length ? '<div class="card empty">No games scheduled this week. Add them on Scores &amp; Schedule, or continue.</div>'
        : TR ? (() => { const uu = cur.filter(isUU), cp = cur.filter(x => !isUU(x)); return (uu.length ? `<h3 class="wiz-sub">Coach vs coach (${uu.length})</h3>${scoreRows(uu, dr)}` : '') + (cp.length ? `<h3 class="wiz-sub">Coach vs CPU (${cp.length})</h3>${scoreRows(cp, dr)}` : ''); })()
        : scoreRows(cur, dr)}
      <p class="small muted" style="margin:4px 2px 10px">📷 Have the game's scores screen? <a href="#" data-tab="import" data-impkind="results">Upload it</a> and the scores come back here as reported finals.</p>
      <div class="card row spread"><button class="ghost" data-act="wizSave">Save scores now</button><button data-act="wizNext">Next: set up ${nextLbl} →</button></div>`;
  }
  if (ST.step === 2) {
    const nxt = D.games.filter(g => g.season === s && g.week === W + 1);
    return `${stepper(2)}<div class="card"><h2>Set up ${nextLbl}</h2>
        <h3>Top 25 entering ${nextLbl}</h3><p class="muted small" style="margin-top:0">Copy the new in-game poll. Leave everything as-is to keep this week's rankings.</p>${pollEditor(W, dr.poll)}</div>
      ${deskBlock()}
      ${last ? `<div class="card"><h3 style="margin-top:0">Up next: championship setup</h3><p class="muted small" style="margin:0">${TR ? 'After you confirm, you\'ll add the conference title games that have a coach in them, and awards voting opens.' : 'After you confirm, you\'ll set the championship matchup and the awards ballot.'}</p></div>` :
      `<div class="card"><h3 style="margin-top:0">${wkName(W + 1)} schedule (${nxt.length} game${nxt.length === 1 ? '' : 's'})</h3>${nxt.length ? `<div class="tablewrap"><table>${nxt.map(g => `<tr><td class="wrap">${esc(team(g.away).name)} ${g.neutral ? 'vs' : '@'} ${esc(team(g.home).name)}${!isUserTeam(team(g.home)) || !isUserTeam(team(g.away)) ? ' <span class="h2h cputag">CPU GAME</span>' : ''}</td><td class="num"><button class="sm danger" data-delgame="${esc(g.id)}">✕</button></td></tr>`).join('')}</table></div>` : '<p class="muted">No games scheduled yet.</p>'}
        ${TR ? '<div class="row" style="margin-top:8px"><button class="ghost sm" data-tab="sched">Edit schedules →</button></div>' : `<div class="row" style="margin-top:8px"><select id="wA">${teamOpts('', 'Away')}</select> @ <select id="wH">${teamOpts('', 'Home')}</select><button class="ghost sm" data-act="wizAddGame">+ Add game</button></div>`}</div>`}
      <div class="card row spread"><button class="ghost" data-act="wizBack">← Back</button><button data-act="wizNext">Next: review →</button></div>`;
  }
  // Step 3: review
  const games = wizGames(), sc = dr.scores, ids = new Set();
  const lines = games.map(g => {
    const v = sc[g.id] || { a: g.awayScore ?? '', h: g.homeScore ?? '', ff: '' }, a = team(g.away).abbr || team(g.away).name, h = team(g.home).abbr || team(g.home).name;
    if (v.ff) { ids.add(g.id); return `<li>✅ ${esc(a)} @ ${esc(h)} — <b>${esc(v.ff === 'away' ? a : h)} wins by forfeit</b> <span class="muted small">(bets on this game are refunded)</span></li>`; }
    if (v.a === '' || v.h === '') return `<li class="err">⚠️ ${wkShort(g.week, g.season)}: ${esc(a)} @ ${esc(h)} — no score (bets stay open)</li>`;
    ids.add(g.id); return `<li>✅ ${g.week < W ? `<span class="muted small">${wkShort(g.week, g.season)}</span> ` : ''}${esc(a)} <b>${esc(v.a)}</b> @ ${esc(h)} <b>${esc(v.h)}</b></li>`;
  });
  const missing = lines.filter(x => x.includes('class="err"')).length;
  const singles = D.wagers.filter(w => w.status === 'open' && ids.has(w.gameId)).length, parl = D.wagers.filter(w => w.status === 'open' && w.market === 'parlay' && (w.legs || []).some(l => ids.has(l.gameId))).length;
  const cur = pollFor(s, W), np = dr.poll || Object.entries(cur).map(([id, r]) => ({ id, r }));
  const npm = Object.fromEntries(np.map(x => [x.id, x.r])), allIds = [...new Set([...Object.keys(cur), ...Object.keys(npm)])];
  const moves = allIds.map(id => ({ id, a: cur[id], b: npm[id] })).filter(x => x.a !== x.b).sort((x, y) => (x.b || 99) - (y.b || 99));
  const gv = gotwTally(s, W + 1, { includeOpen: true });
  const nxt = D.games.filter(g => g.season === s && g.week === W + 1);
  return `${stepper(3)}<div class="card"><h2>Review ${wkName(W)}</h2>
      <h3>Results (${ids.size} of ${games.length})</h3><ul class="clean review">${lines.join('') || '<li class="muted">No games.</li>'}</ul>
      <h3>Sportsbook</h3><p style="margin:4px 0">${singles + parl ? `${singles} single bet${singles === 1 ? '' : 's'}${parl ? ` and ${parl} parlay${parl === 1 ? '' : 's'}` : ''} will be graded and paid out.` : 'No open bets on these games.'}${last ? ' Win-total bets settle and League Champion futures close.' : ` Lines post for every upcoming game, and betting opens for ${wkName(W + 1)}.`}</p>
      <h3>Top 25 entering ${nextLbl}</h3>${moves.length ? `<ul class="clean review">${moves.map(m => `<li>${esc(team(m.id).name)}: ${m.a ? '#' + m.a : 'unranked'} → <b>${m.b ? '#' + m.b : 'unranked'}</b></li>`).join('')}</ul>` : `<p style="margin:4px 0" class="muted">No changes (${Object.keys(cur).length} ranked teams carry over).</p>`}
      <h3>Commissioner's Desk</h3>${dr.desk.on && dr.desk.text ? `<div class="notice" style="white-space:pre-wrap;margin:4px 0">${esc(dr.desk.text)}</div>` : '<p style="margin:4px 0" class="muted">No note. Last week\'s note will be cleared.</p>'}
      ${last ? '' : `<h3>${wkName(W + 1)}</h3><p style="margin:4px 0">${nxt.length} game${nxt.length === 1 ? '' : 's'} scheduled.${gv.total ? ` Game of the Week voting closes: <b>${esc(team(gv.game?.away).name)} @ ${esc(team(gv.game?.home).name)}</b> leads with ${gv.counts[gv.game?.id]} of ${gv.total} votes.` : ' No Game of the Week votes were cast.'}</p>`}
      ${missing ? `<div class="notice" style="margin-top:12px">⚠️ ${missing} game${missing === 1 ? ' has' : 's have'} no result. You can still advance and enter ${missing === 1 ? 'it' : 'them'} later from Scores &amp; Schedule.</div>` : ''}</div>
    <div class="card row spread"><button class="ghost" data-act="wizBack">← Back</button><button class="gold" data-act="wizConfirm">✅ Confirm & ${last ? 'end the regular season' : `advance to ${wkName(W + 1)}`}</button></div>`;
}

/* ---------- views ---------- */

/* ---------- YouTube broadcasts (Scores & Schedule tab) ----------
   videos.json is built by the workflow. Here the commissioner confirms guesses, links anything it missed and
   unlinks mistakes. Choices are saved on the game (video id, or 'none'); "not a game" goes in league.vidIgnore. */
let VIDS = null, vidsLoading = false;
function loadVids() { if (VIDS || vidsLoading) return; vidsLoading = true; fetch('videos.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { VIDS = j || { videos: [], links: {} }; if (ST.tab === 'games') render(); else refreshInbox(); }).catch(() => { VIDS = { videos: [], links: {} }; }); }
// "User vs CPU" broadcasts: a plain list [{ v: videoId, t: [teamIds] }] (a list replaces cleanly when saved).
const cpuList = () => Array.isArray(L().vidCpu) ? L().vidCpu : [];
const autoVids = g => { const r = VIDS?.links?.[g.id]; return !r ? [] : Array.isArray(r) ? r : [r]; };
// The videos on a game: the commissioner's list (or 'none') wins over the automatic match.
const vidsOfGame = g => g.video === 'none' ? [] : g.video ? (Array.isArray(g.video) ? g.video : [g.video]) : autoVids(g);
// Player ratings status: what the Game moments workflow has done (moments.json), what's waiting and what failed.
let MOMS = null, momsLoading = false;
function loadMoms() { if (MOMS || momsLoading) return; momsLoading = true; fetch('moments.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : null).then(j => { MOMS = j || { games: {} }; if (ST.tab === 'games') render(); }).catch(() => { MOMS = { games: {} }; if (ST.tab === 'games') render(); }); }
function momentsCard() {
  loadMoms(); loadVids();
  const head = `<details class="card" data-keepopen="mom" ${ST.open?.mom ? 'open' : ''}><summary><b>🤖 Player ratings (AI)</b> `;
  if (!MOMS || !VIDS) return head + '<span class="muted small">loading…</span></summary></details>';
  const done = MOMS.games || {}, fails = MOMS.fails || {}, redo = L().momRedo || {}, q = MOMS.quota || {}, parts = MOMS.partials || {}, VER = 9;
  const glabel = g => `${g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'Playoff') : g.type === 'bowl' ? 'Bowl Season' : wkShort(g.week, g.season)}: ${esc(team(g.away).abbr || team(g.away).name)} @ ${esc(team(g.home).abbr || team(g.home).name)} ${g.awayScore}-${g.homeScore}`;
  const link = g => `<a href="index.html#game/${esc(g.id)}" target="_blank">${glabel(g)}</a>`;
  // What the bot watches: this season's user-vs-user finals with a linked broadcast.
  const uvu = g => (g.homeCoach || team(g.home).coach || 'CPU') !== 'CPU' && (g.awayCoach || team(g.away).coach || 'CPU') !== 'CPU';
  const games = D.games.filter(g => g.season === L().season && played(g) && !g.forfeit && uvu(g) && vidsOfGame(g).length);
  const noVid = D.games.filter(g => g.season === L().season && played(g) && !g.forfeit && uvu(g) && !vidsOfGame(g).length);
  const same = (a, b) => JSON.stringify(a || []) === JSON.stringify(b || []);
  const rescored = () => false;   // version 9 writes no scores, so a corrected score no longer means a redo
  const isDone = g => done[g.id] && done[g.id].ver === VER && same(done[g.id].vids, vidsOfGame(g)) && !(redo[g.id] > done[g.id].at * 1000);
  const ok = games.filter(isDone).sort((a, b) => (a.week || 0) - (b.week || 0) || (done[a.id].at || 0) - (done[b.id].at || 0));
  const live = g => aiByCommish(g, done[g.id]);   // checked by the commissioner (live on the coaches' say-so still counts as to review)
  const review = ok.filter(g => !live(g)), cleanRev = review.filter(g => done[g.id].clean);
  const gaveUp = f => (f.n || 0) >= 4 || (f.nr || 0) >= 16;
  const bad = games.filter(g => !isDone(g) && fails[g.id] && (gaveUp(fails[g.id]) || fails[g.id].notready || !fails[g.id].busy));
  const wait = games.filter(g => !isDone(g) && !bad.includes(g)).sort((a, b) => (redo[b.id] || parts[b.id] ? 1 : 0) - (redo[a.id] || parts[a.id] ? 1 : 0) || (b.playedAt || 0) - (a.playedAt || 0) || (b.week || 0) - (a.week || 0));
  const day = new Date(Date.now() - 8 * 3600e3).toISOString().slice(0, 10), used = q.day === day ? (q.sec || 0) / 3600 : 0;
  const when = t => t ? new Date(t * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '';
  const issues = r => { const c = r.chk || {}; return [...(c.names || []), ...(c.few || []).map(t => `${t}: fewer than two players rated`)]; };
  // Where a game in progress is: the bot keeps its place between runs.
  const stage = g => { const p = parts[g.id]; if (!p || p.v !== VER) return ''; const n = Object.keys(p.clips || {}).length;
    return `watching (${n} ten-minute clip${n === 1 ? '' : 's'} done)`; };
  const failTxt = f => f.notready ? 'Google can\'t open this video yet. A stream that just ended can take hours to process; if this lasts, make sure the video is <b>Public</b> on YouTube (unlisted and private videos don\'t work).'
    : /timed out|^(429|50\d)/i.test(f.err || '') ? 'Gemini was busy or slow; finished pieces are kept.' : esc(String(f.err || '').slice(0, 160));
  const needNote = [];
  const fixes = Object.entries(L().pnames || {}).flatMap(([tid, F]) => Object.entries(F || {}).filter(([, v]) => v).map(([k, v]) => ({ tid, k, v })));
  return head + `<span class="muted small">${ok.length} of ${games.length} done${review.length ? ` · <b style="color:#f5b82e">${review.length} to review</b>` : ''}${wait.length ? ` · ${wait.length} waiting` : ''}${bad.length ? ` · <span class="loss">${bad.length} problem${bad.length === 1 ? '' : 's'}</span>` : ''}</span></summary>
    <p class="muted small" style="margin-bottom:4px">${used.toFixed(1)} of 7.5 hours of video used today (Pacific time).</p>
    <details><summary class="small muted">How it works</summary><p class="muted small">This season's user-vs-user finals with a linked broadcast (CPU games and past seasons are skipped). Gemini watches each broadcast in 10-minute clips for the players who stood out, good or bad (names from the on-screen graphics and the commentators), then rates each team's top players from 1.0 to 10.0. Only the ratings are published: no stats, scores, notes or AI recaps. Up to 7.5 hours of video a day, Google's free limit (${used.toFixed(1)} used today, Pacific time); it never bills. Names in the game notes help it. <a href="index.html#ratings" target="_blank">Open the Player ratings page ›</a></p></details>
    <div class="kickrow" style="margin:8px 0"><span class="small">Publish automatically when a game passes every check <span class="muted">(otherwise each one waits for you)</span></span><span class="row">${[[true, 'On'], [false, 'Off']].map(([v, t]) => `<button class="sm${!!L().momAuto === v ? ' gold' : ' ghost'}" data-act="momAuto" data-on="${v ? 1 : 0}">${t}</button>`).join('')}</span></div>
    ${review.length ? `<div class="mom-row" style="border-top:0"><div class="small"><b style="color:#f5b82e">${review.length} game${review.length === 1 ? '' : 's'} waiting on you</b>${cleanRev.length ? ` <span class="muted">· ${cleanRev.length} passed every check</span>` : ''}<div class="muted">Check names and ratings on the Player ratings page. Games both coaches checked go live and are finalized at the next advance.</div></div><a class="btn sm gold" href="index.html#ratings" target="_blank">Review ›</a></div>
      ${cleanRev.length > 1 ? `<button class="sm ghost" style="margin-top:6px" data-act="momPubAll">Publish all ${cleanRev.length} that passed every check</button>` : ''}` : `<p class="small" style="margin:6px 0"><a href="index.html#ratings" target="_blank">Open the Player ratings page ›</a></p>`}
    ${needNote.length ? `<h4>Add a note</h4>${needNote.map(g => `<div class="small" style="padding:4px 0">${link(g)} <span class="muted">· ${vidsOfGame(g).length} broadcasts and no game notes. If the game was restarted and the scores added up, say so in its notes (✎ Edit on the game page), or the AI reads it as one game that carried on.</span></div>`).join('')}` : ''}
    ${bad.length ? `<h4>Problems</h4>${bad.map(g => { const f = fails[g.id]; return `<div class="small" style="padding:6px 0;border-top:1px solid var(--line)">${link(g)}<div class="muted">Last try ${when(f.last)}${gaveUp(f) ? ' · <b>stopped trying</b>: tap “Redo from the video” on the game page to try again' : ' · will retry on its own'}</div><div class="vreason">${failTxt(f)}</div></div>`; }).join('')}` : ''}
    ${wait.length ? `<h4>Waiting (next ${Math.min(5, wait.length)} of ${wait.length})</h4>${wait.slice(0, 5).map((g, i) => `<div class="small" style="padding:4px 0">${i === 0 ? '<b>Next:</b> ' : ''}${link(g)}${stage(g) ? ` <span class="muted">· ${stage(g)}</span>` : ''}${redo[g.id] && done[g.id] ? ' <span class="muted">· redo requested</span>' : ''}${rescored(g) ? ' <span class="muted">· score changed, redoing</span>' : done[g.id] && !redo[g.id] ? ' <span class="muted">· broadcast changed</span>' : ''}${fails[g.id]?.busy ? ' <span class="muted">· Gemini was busy, retrying</span>' : ''}</div>`).join('')}${wait.length > 15 ? `<div class="muted small">+ ${wait.length - 15} more</div>` : ''}<p class="muted small" style="margin:6px 0 0">About 4 hour-long games fit in a day's video allowance.</p>` : ''}
    ${noVid.length ? `<p class="muted small" style="margin-top:10px">${noVid.length} user-vs-user final${noVid.length === 1 ? ' has' : 's have'} no broadcast linked, so the AI skips ${noVid.length === 1 ? 'it' : 'them'}: ${noVid.slice(0, 6).map(g => glabel(g)).join(', ')}${noVid.length > 6 ? '…' : ''}. Link ${noVid.length === 1 ? 'it' : 'them'} under YouTube broadcasts.</p>` : ''}
    ${fixes.length ? `<details style="margin-top:10px"><summary class="small"><b>Commissioner name fixes</b> <span class="muted">(${fixes.length}; coaches' rosters come first)</span></summary><p class="muted small" style="margin-top:0">Used on every game and taught to the AI. Add them on the Player ratings page, in a game's ✎ Edit, or with ✎ next to a player on a team page.</p>${fixes.map(f => `<div class="mom-row small"><span>${esc(team(f.tid).abbr || team(f.tid).name)}: <s class="muted">${esc(f.k)}</s> → <b>${esc(f.v)}</b></span><button class="sm ghost" data-act="pnameDel" data-tid="${esc(f.tid)}" data-k="${esc(f.k)}" aria-label="Remove this fix">✕</button></div>`).join('')}</details>` : ''}
    ${!games.length ? '<p class="muted small">No finished games have a linked broadcast yet.</p>' : ''}</details>`;
}
function broadcastCard() {
  loadVids();
  const head = `<details class="card" data-keepopen="bc" ${ST.open?.bc ? 'open' : ''}><summary><b>▶ YouTube broadcasts</b> `;
  if (!VIDS) return head + '<span class="muted small">loading…</span></summary></details>';
  const vids = VIDS.videos || [], byId = Object.fromEntries(vids.map(v => [v.id, v]));
  const playedGames = D.games.filter(g => played(g)).sort((a, b) => b.season - a.season || b.week - a.week);
  const usedVid = new Set(playedGames.flatMap(vidsOfGame)), ignore = new Set(L().vidIgnore || []);
  const glabel = g => `S${seasonNum(g.season)} ${g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'Playoff') : g.type === 'bowl' ? 'Bowl Season' : wkShort(g.week, g.season)}: ${team(g.away).abbr || team(g.away).name} @ ${team(g.home).abbr || team(g.home).name}`;
  // User or CPU is decided per season: a league team that season has several games on record; CPU opponents
  // (never in the league that year) show up once or twice. Coach names come from what was saved on the game.
  const lg = {}; const inLeague = (g, side) => { const y = g.season; if (!lg[y]) { const c = {}; D.games.filter(x => x.season === y).forEach(x => { c[x.home] = (c[x.home] || 0) + 1; c[x.away] = (c[x.away] || 0) + 1; }); lg[y] = new Set(Object.keys(c).filter(t => c[t] >= 4)); } return lg[y].has(g[side]); };
  const nm = (g, side) => { const r = g[side + 'Coach']; return r && r !== 'CPU' ? r : g.season === L().season && isUserTeam(team(g[side])) ? team(g[side]).coach : 'User'; };
  const kind = g => { const a = inLeague(g, 'away'), h = inLeague(g, 'home'); return a && h ? 'uu' : a || h ? 'uc' : 'cc'; };
  const who = g => { const k = kind(g); return k === 'uu' ? ` (${nm(g, 'away')} vs ${nm(g, 'home')})` : k === 'uc' ? ` (${nm(g, inLeague(g, 'away') ? 'away' : 'home')} vs CPU)` : ' (CPU game)'; };
  const gopts = playedGames.map(g => `<option value="${esc(g.id)}">${esc(glabel(g) + who(g))}</option>`).join('');
  const cpuSet = new Set(cpuList().map(x => x.v));
  const guessed = (VIDS.guessed || []).map(id => [id, playedGames.find(g => !g.video && autoVids(g).includes(id))]).filter(([, g]) => g);
  const loose = vids.filter(v => !usedVid.has(v.id) && !ignore.has(v.id) && !cpuSet.has(v.id)).slice(0, 15);
  // Every linked game, newest upload first (a game with several parts goes by its latest part).
  const upAt = g => Math.max(0, ...vidsOfGame(g).map(id => +new Date(byId[id]?.d || 0) || 0));
  const linked = playedGames.filter(g => vidsOfGame(g).length).sort((x, y) => upAt(y) - upAt(x) || y.season - x.season || y.week - x.week);
  const upDate = id => byId[id]?.d ? new Date(byId[id].d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }) : '';
  const hidden = vids.filter(v => ignore.has(v.id) && !usedVid.has(v.id));
  const vt = id => esc(byId[id]?.t || id);
  if (!vids.length) return head + `<span class="muted small">none yet</span></summary><p class="muted small">The workflow pulls the channel's videos every few hours once the <code>YT_API_KEY</code> secret is set, and links each one to its game from the title.</p></details>`;
  return head + `<span class="muted small">${linked.length} linked${guessed.length ? ` · ${guessed.length} to check` : ''}${loose.length ? ` · ${loose.length} unmatched` : ''}</span></summary>
    ${guessed.length ? `<h3>Check these</h3><p class="muted small" style="margin-top:0">The title didn't say which season, so these are best guesses.</p>${guessed.map(([vid, g]) => `<div class="vrow"><div><b>${vt(vid)}</b><span class="muted small">→ ${esc(glabel(g))}</span></div><div class="row"><button class="sm" data-act="vidLink" data-vid="${esc(vid)}" data-gid="${esc(g.id)}">✓ Right</button><button class="sm ghost" data-act="vidUnlink" data-gid="${esc(g.id)}" data-vid="${esc(vid)}">✕ Wrong</button></div></div>`).join('')}` : ''}
    ${loose.length ? `<h3>Not linked</h3><p class="muted small" style="margin-top:0">Pick the game, or mark it as not a league game.</p>${loose.map(v => `<div class="vrow"><div><b>${esc(v.t)}</b><span class="muted small">${new Date(v.d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}${VIDS.why?.[v.id] ? ` · <span class="vreason">${esc(VIDS.why[v.id])}</span>` : ''}</span></div><div class="row"><select data-vidpick="${esc(v.id)}" style="max-width:220px"><option value="">Pick a game…</option>${gopts}</select><button class="sm" data-act="vidLink" data-vid="${esc(v.id)}">Link</button><button class="sm ghost" data-act="vidCpu" data-vid="${esc(v.id)}">User vs CPU</button><button class="sm ghost" data-act="vidIgnore" data-vid="${esc(v.id)}">Not a game</button></div></div>`).join('')}` : ''}
    ${cpuSet.size ? `<details style="margin-top:12px" data-keepopen="cpu" ${ST.open?.cpu ? 'open' : ''}><summary class="muted small">User vs CPU broadcasts (${cpuSet.size}): shown on the team's page</summary>${vids.filter(v => cpuSet.has(v.id)).map(v => `<div class="vrow"><div><b>${esc(v.t)}</b><span class="muted small">${(cpuList().find(x => x.v === v.id)?.t || []).map(id => esc(team(id).abbr || team(id).name)).join(', ') || 'no league team recognized'}</span></div><button class="sm ghost" data-act="vidCpuUndo" data-vid="${esc(v.id)}">Undo</button></div>`).join('')}</details>` : ''}
    ${hidden.length ? `<details style="margin-top:12px" data-keepopen="hid" ${ST.open?.hid ? 'open' : ''}><summary class="muted small">Marked "not a game" (${hidden.length}): tap to review or undo</summary>${hidden.map(v => `<div class="vrow"><div><b>${esc(v.t)}</b><span class="muted small">${new Date(v.d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</span></div><div class="row"><select data-vidpick="${esc(v.id)}" style="max-width:220px"><option value="">Pick a game…</option>${gopts}</select><button class="sm" data-act="vidLink" data-vid="${esc(v.id)}">Link</button><button class="sm ghost" data-act="vidRestore" data-vid="${esc(v.id)}">Undo</button></div></div>`).join('')}</details>` : ''}
    <div class="row" style="margin-top:14px"><button class="sm ghost" data-act="vidReset">↺ Start over (re-match everything)</button></div>
    ${linked.length ? `<details style="margin-top:12px" data-keepopen="lnk" ${ST.open?.lnk ? 'open' : ''}><summary class="muted small">Linked broadcasts (${linked.length}): tap to review</summary><p class="muted small" style="margin-top:6px">A game can have several parts if a stream restarted. Link another video to the same game to add a part. Newest uploads first.</p><div class="vscroll">${linked.map(g => `<div class="vrow"><div><b>${esc(glabel(g))}</b>${vidsOfGame(g).map((id, i, a) => `<span class="muted small vpart">${a.length > 1 ? `Part ${i + 1}: ` : ''}${vt(id)}${upDate(id) ? ` <span class="vdate">· ${upDate(id)}</span>` : ''} <a href="#" data-act="vidUnlink" data-gid="${esc(g.id)}" data-vid="${esc(id)}" title="Unlink">✕</a></span>`).join('')}</div></div>`).join('')}</div></details>` : ''}
  </details>`;
}
// ---- OEC 𝕏 reporters: who tweets in the Discord feed, how often ----
const REP_BEATS = [['news', 'Breaking news'], ['stats', 'Stats'], ['gossip', 'Gossip & rumors'], ['betting', 'Betting'], ['history', 'History & records'], ['hype', 'Hype'], ['blog', 'Blog bro (a bit of everything)'], ['trash', 'Trash talk (everything)']];
const DEFAULT_REPORTERS = [
  { id: 'chip', name: 'Chip Crackerton', handle: 'CrackerInsider', color: '#1D9BF0', beat: 'news', voice: 'The senior OEC insider. Breaking-news voice; big news starts with 🚨. Confident, a bit dramatic.' },
  { id: 'stat', name: 'Dr. Stat Padd', handle: 'OECAnalytics', color: '#8B5CF6', beat: 'stats', voice: 'A numbers nerd. Loves a per-game average and a percentage. Dry and precise, sneaky funny.' },
  { id: 'rhonda', name: 'Rhonda Rumors', handle: 'TailgateTea', color: '#EC4899', beat: 'gossip', voice: 'A gossip reporter. "Hearing that...", "sources close to the program...". Messy and playful.' },
  { id: 'vinny', name: 'Vegas Vinny', handle: 'BookieVinny', color: '#22C55E', beat: 'betting', voice: 'The sportsbook guy. Talks odds, Crackers and bad beats; roasts bad bettors.' },
  { id: 'grandpa', name: 'Grandpa Gridiron', handle: 'BackInMyDay', color: '#F59E0B', beat: 'history', voice: 'An old-timer. Compares everything to the old days, grumpy but lovable.' },
  { id: 'mascot', name: 'OEC Mascot Cam', handle: 'OECMascotCam', color: '#E11D2A', beat: 'hype', voice: 'A chaotic hype account. ALL-CAPS energy, emojis, very short.' },
  { id: 'krav', name: "Krav's Burner", handle: 'KravsBurner', color: '#3F3F46', beat: 'trash', ini: 'KB', swears: true, voice: "A vulgar burner account that talks nonstop trash. Crude, petty, swears constantly, clowns on everyone's losses and bad bets, never gives credit." },
  { id: 'bartab', name: 'Bar Tab Sports', handle: 'BarTabSports', color: '#E7E5E4', beat: 'blog', ini: 'BTS', react: true, voice: "A loud, rowdy sports-blog bro account. Huge overreactions, hot takes, 'greatest win in league history' energy, gives games and bets out-of-10 grades, calls things certified bangers or absolute disasters." }];
const REP_TONES = [['straight', 'Straight (just the news, no roasting)'], ['playful', 'Playful (light ribbing)'], ['savage', 'Savage (real trash talk)']];
const repTone = r => r.tone || ({ news: 'straight', stats: 'straight', betting: 'savage', blog: 'savage', trash: 'savage' })[r.beat] || 'playful';
const repReach = r => r.reach || ({ news: 'big', blog: 'big', trash: 'small' })[r.beat] || 'mid';
const repIni = r => (r.ini || '').trim().slice(0, 3) || (String(r.name || '').match(/[A-Za-z0-9]+/g) || []).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
const repInk = c => { const h = String(c || '#888888').replace('#', ''), n = parseInt(h.length === 3 ? h.split('').map(x => x + x).join('') : h, 16) || 0; return (0.299 * (n >> 16 & 255) + 0.587 * (n >> 8 & 255) + 0.114 * (n & 255)) > 160 ? '#140e0a' : '#fff'; };
function repRow(r) {
  return `<div class="rep-row" data-rid="${esc(r.id)}">
    <div class="rep-av" style="background:${esc(r.color)};color:${repInk(r.color)}">${esc(repIni(r))}</div>
    <div class="rep-f">
      <input data-rk="name" maxlength="32" value="${esc(r.name)}" placeholder="Name" aria-label="Name">
      <div class="rep-l"><span class="rep-at"><span>@</span><input data-rk="handle" maxlength="20" value="${esc(r.handle)}" placeholder="handle" aria-label="Handle"></span>
        <input data-rk="ini" maxlength="3" value="${esc(r.ini || '')}" placeholder="${esc(repIni({ name: r.name }))}" aria-label="Picture letters" title="Letters on the picture" class="rep-ini">
        <input type="color" data-rk="color" value="${esc(r.color)}" aria-label="Color"></div>
      <label class="rep-beat"><span class="muted small">Beat</span><select data-rk="beat" aria-label="Beat">${REP_BEATS.map(([k, t]) => `<option value="${k}"${r.beat === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="rep-beat"><span class="muted small">Tone</span><select data-rk="tone" aria-label="Tone">${REP_TONES.map(([k, t]) => `<option value="${k}"${repTone(r) === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="rep-beat"><span class="muted small">Reach</span><select data-rk="reach" aria-label="Reach">${[['big', 'Big account (thousands of likes)'], ['mid', 'Regular (hundreds)'], ['small', 'Nobody (a handful)']].map(([k, t]) => `<option value="${k}"${repReach(r) === k ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label class="rep-react"><input type="checkbox" data-rk="react"${r.react ? ' checked' : ''}><span>⚡ Reacts to big results</span></label>
      <label class="rep-react"><input type="checkbox" data-rk="swears"${r.swears ? ' checked' : ''}><span>🤬 Allowed to swear</span></label>
      <textarea data-rk="voice" maxlength="240" rows="3" placeholder="Personality: how they talk, what they're like">${esc(r.voice || '')}</textarea>
    </div>
    <button class="sm ghost rep-del" data-act="repDel" title="Remove">✕</button></div>`;
}
function reportersCard(lg) {
  const f = (lg.tweets || {}).freq || 'normal', list = (lg.reporters && lg.reporters.length ? lg.reporters : DEFAULT_REPORTERS);
  return `<h3 style="margin-top:16px">Reporter tweets 𝕏</h3>
    <p class="muted small" style="margin-top:0">Made-up reporters post short takes in the feed channel at random times, built on real league stats. Never between 1 and 8 AM.</p>
    <div class="row">${[['off', 'Off'], ['quiet', '1–2 a day'], ['normal', '3–5 a day'], ['busy', '6–8 a day']].map(([k, t]) => `<button class="sm${f === k ? ' gold' : ' ghost'}" data-act="saveTweets" data-f="${k}">${t}</button>`).join('')}</div>
    <details style="margin-top:12px" data-keepopen="reps" ${ST.open?.reps ? 'open' : ''}><summary><b>Reporters (${list.length})</b> <span class="muted small">names, handles, personalities</span></summary>
      <p class="muted small" style="margin:8px 0">The <b>beat</b> decides what each one tweets about. The personality is how they write. The profile picture is drawn from the letters and color. Reporters with <b>⚡ Reacts to big results</b> post right after a big final; if none has it, the Blog bro or Breaking news reporter does.</p>
      <div id="repList">${list.map(repRow).join('')}</div>
      <div class="row" style="margin-top:10px"><button class="sm ghost" data-act="repAdd">+ Add reporter</button><button class="sm gold" data-act="repSave">Save reporters</button>${lg.reporters ? '<button class="sm ghost" data-act="repReset">Back to the starting six</button>' : ''}</div>
    </details>
    <details style="margin-top:12px" data-keepopen="stories" ${ST.open?.stories ? 'open' : ''}><summary><b>Storylines 🧵</b> <span class="muted small">running league drama</span></summary>
      <p class="muted small" style="margin:8px 0">The reporters run made-up league subplots that play out over the season: one season-long story that wraps up in bowl season, plus shorter side stories of 3–5 weeks. Each update is a news post with a reaction or two replying to it, about once a day, in place of one of the day's regular tweets. The stories work in the cast's real results.</p>
      <div class="row">${[[true, 'On'], [false, 'Off']].map(([v, t]) => `<button class="sm${(lg.stories?.on !== false) === v ? ' gold' : ' ghost'}" data-act="saveStories" data-on="${v ? 1 : 0}">${t}</button>`).join('')}</div>
      <div id="storyList" style="margin-top:10px">${storyList()}</div>
      <textarea id="storyIdea" maxlength="300" rows="2" style="width:100%;margin-top:10px" placeholder="Optional: an idea for the next storyline (like “Dayce's punter is secretly a CPU”)"></textarea>
      <div class="row" style="margin-top:6px"><button class="sm" data-act="storyIdea">Start this storyline next</button></div>
    </details>`;
}
document.addEventListener('input', e => {
  const row = e.target.closest && e.target.closest('.rep-row'); if (!row) return;
  const g = k => row.querySelector(`[data-rk="${k}"]`).value, av = row.querySelector('.rep-av'), c = g('color');
  av.textContent = repIni({ name: g('name'), ini: g('ini') }); av.style.background = c; av.style.color = repInk(c);
  row.querySelector('[data-rk="ini"]').placeholder = repIni({ name: g('name') });
});
// ---- Inbox: everything waiting on the commissioner, in one list at the top of This Week ----
// Reported scores to confirm, earlier games missing a result, AI write-ups to review, finals with no broadcast linked,
// and two-part broadcasts that may need a restart note. Each row has its one-tap action or a link to where it's done.
let AIJ = null, aiLoading = false;
// Player of the Week: close the open vote (last week's players) and keep its winner on the league doc.
async function freezePotw() {
  const lg = L(), w = potwWeek(); if (w == null) return;
  const pr = potwResult(lg.season, w); if (pr) await put('meta', 'league', { potw: pr, potwBy: { [lg.season]: { ...((lg.potwBy || {})[lg.season] || {}), [w]: pr } } });
}
// Close any open invites for a game, then record the agreed time as an accepted invite (that's what the site reads).
function kickOps(g, time) {
  const now = Date.now(), H = team(g.home), A = team(g.away);
  const ops = D.invites.filter(i => i.gameId === g.id && (i.status === 'pending' || i.status === 'accepted'))
    .map(i => ({ op: 'set', col: 'invites', id: i.id, data: { status: i.status === 'accepted' ? 'cancelled' : 'declined', respondedAt: now - 1, quiet: true } }));
  ops.push({ op: 'set', col: 'invites', id: newId(), merge: false, data: { gameId: g.id, season: g.season, week: g.week, from: auth.user?.uid || '', to: '', fromName: 'Commissioner', toName: '',
    homeUid: H.uid || '', awayUid: A.uid || '', times: [time], time, status: 'accepted', byCommish: true, ts: now, respondedAt: now } });
  return ops;
}
function inboxItems() {
  const lg = L(), s = lg.season, G = D.games.filter(g => g.season === s && !g.deleted), out = [];
  const ab = id => esc(team(id).abbr || team(id).name), lbl = g => `${ab(g.away)} @ ${ab(g.home)}`;
  const gp = id => `index.html#game/${esc(id)}`;
  G.filter(g => !played(g) && hasReport(g)).forEach(g => { const r = g.reported;
    out.push({ k: `rep-${g.id}-${r.at || 0}`, ic: r.src === 'site' ? '📝' : '💬', t: `${lbl(g)}: ${r.ff ? `${ab(g[r.ff])} force win` : `${ab(g.away)} ${esc(r.a)}, ${ab(g.home)} ${esc(r.h)}`}`,
      sub: `Reported${r.by ? ' by ' + esc(r.by) : ''} ${r.src === 'site' ? 'on the hub' : 'in Discord'} · ${esc(wkShort(g.week, g.season))}`,
      act: `<button class="sm gold" data-act="confirmReport" data-g="${esc(g.id)}">✓ Confirm</button><button class="sm ghost" data-act="dropReport" data-g="${esc(g.id)}" aria-label="Dismiss">✕</button>` }); });
  // Kickoff times posted in the Discord Game Times thread, waiting for a commissioner to post them.
  G.filter(g => !played(g) && g.kickReq && g.kickReq.at).forEach(g => { const r = g.kickReq, cur = kickoffOf(g);
    out.push({ k: `ko-${g.id}-${r.ts || r.at}`, ic: '🕗', t: `${lbl(g)}: ${esc(fmtKick(+r.at))}`,
      sub: `Kickoff time posted${r.by ? ' by ' + esc(r.by) : ''} in Discord · ${esc(wkShort(g.week, g.season))}${cur ? ` · replaces ${esc(fmtKick(cur))}` : ''}${r.text ? ` · “${esc(r.text)}”` : ''}`,
      act: `<button class="sm gold" data-act="postKick" data-g="${esc(g.id)}">✓ Post time</button><button class="sm ghost" data-act="dropKick" data-g="${esc(g.id)}" aria-label="Dismiss">✕</button>` }); });
  // Commentary requests from the Discord Booth thread: answer there with the crew (or set it in Scores & Schedule).
  G.filter(g => !played(g) && g.boothReq && !crewOf(g)).forEach(g => { const r = g.boothReq;
    out.push({ k: `bo-${g.id}-${r.ts || ''}`, ic: '🎙️', t: `${lbl(g)}: commentary wanted`,
      sub: `Requested${r.by ? ' by ' + esc(r.by) : ''} in the Booth thread${r.text ? ` · “${esc(r.text)}”` : ''}. Reply there like “${esc(team(g.away).name)} vs ${esc(team(g.home).name)}, PBP: Name, Color: Name, Sideline: Name”, or fill in 🎙️ Booth under the game in Scores &amp; Schedule.`,
      act: `<button class="sm ghost" data-act="dropBooth" data-g="${esc(g.id)}" aria-label="Dismiss">✕</button>` }); });
  if (lg.phase === PHASES.REG) {
    const late = G.filter(g => (g.type || 'reg') === 'reg' && g.week < lg.week && !played(g) && !hasReport(g));
    if (late.length) out.push({ k: 'late-' + ikey(late.map(g => g.id)), ic: '⚠️', t: `${late.length} earlier game${late.length === 1 ? '' : 's'} still need${late.length === 1 ? 's' : ''} a result`, sub: late.slice(0, 4).map(g => `${esc(wkShort(g.week, g.season))} ${lbl(g)}`).join(' · '), act: '<span class="muted small">Enter below ↓</span>' });
  }
  const uvu = g => isUserTeam(team(g.home)) && isUserTeam(team(g.away));
  const fin = G.filter(g => played(g) && !g.forfeit && uvu(g));
  if (AIJ) fin.filter(g => AIJ.games?.[g.id] && !aiByCommish(g, AIJ.games[g.id]) && g.aiOk !== false).forEach(g => { const r = AIJ.games[g.id], c = r.chk || {};
    const n = (r.r?.pl || []).length, cr = coachesReviewed(g, r), why = cr ? `Live: the coaches checked the names · ${n} players rated` : r.clean ? `${n} players rated · passed every check` : [...(c.names || []), ...(c.few || []).map(t => `${t}: fewer than two players rated`)].join(' · ') || 'Check it first';
    out.push({ k: `ai-${g.id}-${r.at || 0}${cr ? '-c' : ''}`, ic: cr ? '⏳' : '🤖', t: `Player ratings: ${lbl(g)} ${g.awayScore}-${g.homeScore}`, sub: esc(why), act: `${r.clean || cr ? `<button class="sm gold" data-act="momPub" data-gid="${esc(g.id)}">${cr ? 'Mark checked' : 'Publish'}</button>` : ''}<a class="btn sm ghost" href="index.html#ratings/${g.week}" target="_blank">Review ›</a>` }); });
  if (VIDS) {
    const nv = fin.filter(g => !vidsOfGame(g).length);
    if (nv.length) out.push({ k: 'nv-' + ikey(nv.map(g => g.id)), ic: '▶', t: `${nv.length} final${nv.length === 1 ? ' has' : 's have'} no broadcast linked`, sub: nv.slice(0, 4).map(lbl).join(' · ') + (nv.length > 4 ? '…' : '') + ' · the AI ratings need one (or rate them by hand)', act: '<button class="sm ghost" data-tab="games">Link ›</button>' });
  }
  return out;
}
// Each item has a key that changes when the item does (a new report, a newer AI write-up, another game missing a result),
// so something cleared comes back only if it changes. Cleared keys live on the league doc (inboxHide), so every device agrees.
const ikey = ids => { let h = 0; for (const c of [...ids].sort().join(',')) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
const inboxHidden = () => { const h = L().inboxHide; return h && typeof h === 'object' ? h : {}; };
const inboxShown = () => { const h = inboxHidden(), all = inboxItems(); return { all, shown: all.filter(x => !h[x.k]) }; };
function inboxData() {
  if (!AIJ && !aiLoading) { aiLoading = true; loadAI().then(j => { AIJ = j; refreshInbox(); }).catch(() => { AIJ = { games: {} }; }); }
  if (!VIDS) loadVids();
}
function inboxCard() {
  inboxData();
  const { all, shown: it } = inboxShown(), nHid = all.length - it.length;
  const restore = nHid ? `<a href="javascript:void 0" class="small inbox-rs" data-act="inboxRestore">Show ${nHid} cleared</a>` : '';
  return `<div id="inbox">${it.length ? `<div class="card inbox"><div class="inbox-top"><h3 style="margin:0 0 4px">📥 Needs you <span class="inbox-n">${it.length}</span></h3>${it.length > 1 ? '<button class="sm ghost" data-act="inboxClear">Clear all</button>' : ''}</div>${it.map(x => `<div class="mom-row"><span class="inbox-ic">${x.ic}</span><div class="small"><b>${x.t}</b><div class="muted">${x.sub}</div></div><span class="row inbox-act">${x.act}${x.k.startsWith('rep-') ? '' : `<button class="sm ghost" data-act="inboxHide" data-k="${esc(x.k)}" aria-label="Clear this" title="Clear this">✕</button>`}</span></div>`).join('')}${restore ? `<div style="margin-top:6px">${restore}</div>` : ''}</div>`
    : `<div class="card inbox inbox-clear"><span>✅</span> <b>Nothing needs you right now.</b> <span class="muted small">Reported scores, kickoff times from Discord, player ratings to check and missing broadcasts show up here.</span>${restore ? ' ' + restore : ''}</div>`}</div>`;
}
// Async loads (ai.json, videos.json) refresh just the inbox and the tab count, so nothing typed below gets wiped.
// Each advance makes the coach-checked ratings final (as if the commissioner marked them checked), so the inbox only
// keeps games with a real problem. He can still edit or unpublish any of them later.
async function finalizeChecked(season) {
  if (!AI.moms) { try { await loadAI(); } catch (e) { return; } }
  const ids = D.games.filter(g => g.season === season && aiProvisional(g)).map(g => g.id);
  if (ids.length) await batch(ids.map(id => ({ op: 'set', col: 'games', id, data: { aiOk: true, aiPubAt: Date.now() } })));
}
// Saves the cleared keys, keeping only ones still in the inbox (so the list never grows past what's there now).
async function saveInboxHide(keys) {
  const live = new Set(inboxItems().map(x => x.k)), h = inboxHidden(), out = {};
  Object.keys(h).forEach(k => { if (live.has(k) && h[k]) out[k] = h[k]; });
  keys.forEach(k => { out[k] = Date.now(); });
  await batch([{ op: 'update', col: 'meta', id: 'league', data: { inboxHide: out } }]);
  D.league.inboxHide = out; refreshInbox();
}
function refreshInbox() { const el = document.getElementById('inbox'); if (el) el.outerHTML = inboxCard(); tabBadge(); }
function tabBadge() { const a = document.querySelector('#tabs [data-tab="advance"]'); if (!a) return; inboxData(); const n = inboxShown().shown.length; a.innerHTML = `This Week${n ? ` <i class="tabn">${n}</i>` : ''}`; }
const views = {
  advance() {
    const lg = L(), body = views.advanceBody();
    return inboxCard() + sendNowCard() + renamedCard() + picksAdminCard() + openerAdminCard() + body;
  },
  advanceBody() {
    const lg = L(), s = lg.season;
    if (!D.teams.length) return `<div class="card"><h2>Welcome, Commissioner</h2><p>No league data came through. This is almost always a slow connection, so reload the page before changing anything.</p><button class="gold" onclick="location.reload()">Reload</button></div>`;
    if (lg.phase === PHASES.PRE) return `<div class="card"><h2>${lg.pre ? 'Preseason' : 'Postseason'}</h2><p>${SN(s)} is wrapped up${D.history.find(h => h.season === s) ? ' and in the history books' : ''}. ${lg.pre
        ? 'The league is in the <b>Preseason</b>.'
        : 'The league is in the <b>Postseason</b> (offseason work). When that\'s done, move it to the Preseason: the header changes and everyone gets a notification.'}</p>
      <div class="row" style="margin-bottom:10px">${lg.pre ? '<button class="ghost" data-act="toPreseason" data-back="1">Back to Postseason</button>' : '<button class="gold" data-act="toPreseason">Move to Preseason →</button>'}</div>
      <p>Fill out the <b>New Season</b> form to set up next season: ${lg.tiers ? 'promotion and relegation, coaches, team ratings and the schedules' : 'coaches, team ratings and the schedule'}. Publishing it opens Week 0 betting and posts preseason odds.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button data-tab="preseason">Open New Season form →</button><button class="ghost" data-tab="import">📷 Upload schedules & top players</button></div></div>`;
    if (lg.phase === PHASES.REG || ST.done) return (lg.phase === PHASES.REG && !ST.done ? titleCard() : '') + wizard();
    if (tiered(s) && lg.phase === PHASES.CCG) return tieredCcgView();
    if (tiered(s) && lg.phase === PHASES.POST) return tieredPostView();
    if (lg.phase === PHASES.CCG) {
      const ccg = D.games.find(g => g.season === s && g.type === 'ccg');
      if (!ccg) {
        const divs = divisions(s), finals = divs.length > 1 ? divs.map(d => orderGroup(leagueTeams().filter(t => divOf(t, s) === d).map(t => t.id), s)[0]) : orderGroup(leagueTeams().map(t => t.id), s).slice(0, 2);
        return `<div class="card"><h2>End of Regular Season</h2><p class="muted">Set the ${esc(lg.conference)} Championship Game. Submitting opens championship-week betting and season awards voting. Voting stays open through bowl season and closes when you finalize the season.</p>
          <h3>League Championship Game</h3><div class="row"><select id="ccgA">${teamOpts(finals[1] || '', true, t => t.conf === lg.conference)}</select> vs <select id="ccgH">${teamOpts(finals[0] || '', true, t => t.conf === lg.conference)}</select>
          <label class="row" style="margin:0"><input type="checkbox" id="ccgN" checked style="width:auto"> Neutral site</label></div>
          <p class="muted small">Pre-filled with the ${divs.length > 1 ? 'division winners' : 'top two teams'} from the standings. Second team listed is the "home" team.</p>
          <div class="row"><label style="margin:0">Week number</label><input id="ccgW" type="number" value="${lg.week}" style="width:80px"></div></div>
          <div class="card"><h3 style="margin-top:0">Season Awards Ballot</h3><p class="muted small" style="margin:0">Nothing to set up. Coaches type in players (with team) for ${AWARD_DEFS.filter(d => d.type === 'player').map(d => d.label).join(', ')}; pick a team for ${AWARD_DEFS.filter(d => d.type === 'team').map(d => d.label).join(', ')}; pick a game for Game of the Year; and pick a league coach for Coach of the Year.</p></div>
          ${deskBlock()}<div class="card"><button data-act="openCcg">Open championship week & awards voting</button></div>`;
      }
      const wkGames = D.games.filter(g => g.season === s && g.week === ccg.week);
      return `<div class="card"><h2>${esc(lg.conference)} Championship Results</h2><p class="muted">Enter the championship score (and any other games this week). Submitting settles wagers and moves to bowl season. Awards voting stays open until you finalize the season. Betting is <b>${lg.bettingOpen ? 'OPEN' : 'LOCKED'}</b> <button class="sm ghost" data-act="toggleBet">${lg.bettingOpen ? 'Lock betting' : 'Unlock betting'}</button></p>
        <p class="muted small">Ballots submitted: ${D.ballots.filter(b => b.season === s).length} of ${D.users.filter(u => u.teamId).length} coaches.</p></div>
        ${scoreRows(wkGames)}${deskBlock()}<div class="card"><button data-act="finishCcg">Submit championship result</button></div>`;
    }
    // Postseason
    const post = D.games.filter(g => g.season === s && g.type === 'bowl');
    return `<div class="card"><h2>End of Season</h2><p class="muted">Add any bowl / playoff results (optional), check the award winners, then finalize. Finalizing closes awards voting, writes the champion and award winners to History and moves the league to the Postseason (offseason work) until you publish next season.</p>
      ${votingLine()}</div>
      ${awardsReview(true)}
      <div class="card"><h3 style="margin-top:0">Bowl Season games</h3>
        <p class="muted small" style="margin-top:0">Add a playoff or bowl game (name it, e.g. "CFP First Round"), then <b>Post lines & open betting</b>. Enter scores as games finish and tap <b>Save scores & settle bets</b>. Add the next round once it's set.</p>
        ${post.length ? scoreRows(post) : '<p class="muted">None added.</p>'}
        <div class="row"><input id="pW" type="number" value="${Math.max(curWeek(lg), ...post.map(g => g.week))}" style="width:70px" title="Week (use a later number for each round)"><select id="pA">${teamOpts('', 'Away/Team 1')}</select> vs <select id="pH">${teamOpts('', 'Home/Team 2')}</select><input id="pNote" placeholder="Game name, e.g. CFP First Round"><button class="ghost" data-act="addBowl">Add</button></div>
        <p class="muted small">Opponent missing? Add it as a Non-Conf team (with ratings, so it gets fair lines) on the New Season tab first.</p>
        ${post.length ? `<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="gold" data-act="postBowlLines">Post lines & open betting</button><button class="ghost" data-act="toggleBet">${lg.bettingOpen ? 'Lock betting' : 'Unlock betting'}</button><button data-act="saveBowls">Save scores & settle bets</button></div>
          <p class="muted small" style="margin:6px 0 0">Betting is <b>${lg.bettingOpen ? 'OPEN' : 'LOCKED'}</b>. Lock a single game once it kicks off with the button on its card.</p>` : ''}</div>
      <div class="card"><h3 style="margin-top:0">Top 25</h3><p class="muted small" style="margin-top:0">Bowl Season rankings show on bowl and playoff games. Pick League Title to fix the rankings shown on the title game.</p>${pollWeekPick()}${pollEditor(pollWk())}<div class="row" style="margin-top:12px"><button data-act="savePoll">Save Top 25</button></div></div>
      <div class="card"><label>Season notes for History (optional, e.g. national champion, records)</label><textarea id="sNotes" rows="2"></textarea></div>
      ${deskBlock()}<div class="card"><button data-act="finalize">Finalize ${SN(s)} & update History</button></div>`;
  },

  preseason() {
    const lg = L(), done = !!D.history.find(h => h.season === lg.season), next = lg.phase === PHASES.PRE && done ? lg.season + 1 : lg.season;
    // Tiered seasons list only the coaches' teams in the tier conferences; the old MAC teams stay in History.
    const trN = tiered(next) || tiered(lg.season), tO = t => tierOfConf(t.conf)?.t ?? 9;
    const ts = trN ? D.teams.filter(t => tierOfConf(t.conf) || isUserTeam(t) || t._new).sort((a, b) => !!a.outside - !!b.outside || tO(a) - tO(b) || a.name.localeCompare(b.name)) : D.teams.slice().sort((a, b) => (b.conf === lg.conference) - (a.conf === lg.conference) || (a.div || '').localeCompare(b.div || '') || a.name.localeCompare(b.name));
    const sg = D.games.filter(g => g.season === next).sort((a, b) => a.week - b.week);
    return `${renamedCard()}${promoCard(lg)}${lg.phase !== PHASES.PRE ? `<div class="notice">${SN(lg.season)} is in progress (${esc(weekLabel())}). Team rating edits apply right away; only publish a new season once this one is finalized.</div>` : ''}
      <div class="card"><h2>Preseason Setup</h2><div class="row"><div><label>Season number</label><input id="psSeason" type="number" value="${seasonNum(next)}" style="width:100px"></div>
        <div><label>Final regular-season week</label><input id="psFinal" type="number" value="${lg.finalWeek || 14}" style="width:100px"></div>
        ${trN ? `<input type="hidden" id="psConf" value="${esc(lg.conference)}"><div><label>Conferences</label><div class="small" style="padding-top:8px">${tierCfg().map(x => `T${x.t} ${esc(x.conf)}`).join(' · ')}</div></div>` : `<div><label>League conference</label><input id="psConf" value="${esc(lg.conference)}" style="width:120px"></div>`}
        <div ${trN ? 'hidden' : ''}><label>Conference format</label><select id="psFormat"><option value="div" ${oneConference(lg.season) ? '' : 'selected'}>Divisions (each team's Div)</option><option value="one" ${oneConference(lg.season) ? 'selected' : ''}>One conference, no divisions</option></select></div></div>
        ${trN ? '<p class="muted small" style="margin:8px 0 0">Tiered conferences: each coach\'s team plays in its tier\'s conference (the Conf column below). The top two teams in each conference play its title game.</p>' : ''}<p class="muted small" style="margin:8px 0 0" ${trN ? 'hidden' : ''}>Set every season. <b>One conference:</b> one standings table, one race, and the top two teams play for the title. <b>Divisions:</b> uses the Div column below; division winners meet in the title game. Past seasons keep the format they were played in.</p></div>
      <details class="card" data-keepopen="psTeams" ${kOpen('psTeams', lg.phase === PHASES.PRE)}><summary><b>Teams, coaches & ratings</b> <span class="muted small">(${trN ? `${ts.filter(t => tierOfTeam(t)).length} coaches in the tiers${ts.some(t => isUserTeam(t) && !tierOfTeam(t)) ? ` · ${ts.filter(t => isUserTeam(t) && !tierOfTeam(t)).length} outside` : ''}` : `${ts.filter(t => t.conf === lg.conference).length} in the ${esc(lg.conference)} · ${ts.length} total`})</span></summary><p class="muted small">${trN ? "Each coach's team belongs in his tier's conference. Tick Outside for a coach playing this season outside the tiers." : `Every user team belongs in the league conference (${esc(lg.conference)}).`} Add any non-conference opponents as "Non-Conf" so they can be scheduled. OVR/OFF/DEF drive the odds. Division is optional (e.g. East/West).</p>
        <div class="tablewrap"><table id="teamTbl" class="stack-sm"><tr><th>Team</th><th>Abbr</th><th>Conf</th><th>Div</th><th>Coach</th><th>Account</th><th>Colors</th><th>OVR</th><th>OFF</th><th>DEF</th><th></th></tr>
        ${ts.map(t => teamRow(t)).join('')}</table></div>
        <div class="row" style="margin-top:10px">${programSelect('id="newTeam" style="max-width:190px"', '', usedNames())}<button class="ghost sm" data-act="addTeam">+ Add team</button><button data-act="saveTeams">Save teams</button></div></details>
      <details class="card" data-keepopen="psSched" ${kOpen('psSched', lg.phase === PHASES.PRE)}><summary><b>${SN(next)} schedule</b> <span class="muted small">(${sg.length} games)</span></summary><p class="muted small">Add user-vs-user games and each user team's games vs CPU teams.</p>${(() => { const n = schedDupes(sg).length; return n ? `<div class="notice">${n} duplicate game${n === 1 ? '' : 's'} (same week and matchup entered twice). <button class="sm" data-act="dedupeSched">Remove duplicates</button></div>` : ''; })()}
        <div class="row"><input id="sgW" type="number" value="0" style="width:70px" title="Week"><select id="sgA">${teamOpts('', 'Away')}</select> @ <select id="sgH">${teamOpts('', 'Home')}</select><label class="row" style="margin:0"><input type="checkbox" id="sgN" style="width:auto"> Neutral</label><button class="ghost" data-act="addSched">Add game</button></div>
        <label>Bulk add — one game per line: <code>week, away team, home team</code> (add <code>, neutral</code> if needed). Team name or abbreviation.</label><textarea id="bulk" rows="4" placeholder="0, Liberty, Kennesaw State&#10;1, KENN, Ohio"></textarea><button class="ghost sm" data-act="bulkSched" style="margin-top:6px">Add these games</button> <span id="bulkMsg" class="muted"></span>
        <div class="tablewrap" style="margin-top:10px"><table>${sg.map(g => `<tr><td>${wkShort(g.week, g.season)}</td><td class="wrap">${esc(team(g.away).name)} ${g.neutral ? 'vs' : '@'} ${esc(team(g.home).name)}${!isUserTeam(team(g.home)) || !isUserTeam(team(g.away)) ? ' <span class="h2h cputag">CPU GAME</span>' : ''}</td><td class="num">${played(g) ? g.awayScore + '-' + g.homeScore : ''}</td><td class="num"><button class="sm danger" data-delgame="${esc(g.id)}">✕</button></td></tr>`).join('')}</table></div></details>
      ${views.playbooks()}
      <details class="card" data-keepopen="prepoll" ${ST.open?.prepoll ? 'open' : ''}><summary><b>Preseason Top 25</b> <span class="muted small">(${esc(SN(next))}, entering ${esc(sg.length ? wkName(Math.min(...sg.map(g => g.week)), next) : 'Week 0')})</span></summary>
        <p class="muted small">The rankings going into the first week of ${next}. They show as #N on the opening games and team pages.</p>
        ${pollEditor(sg.length ? Math.min(...sg.map(g => g.week)) : 0, null, next)}
        <div class="row"><button data-act="savePrePoll">Save preseason Top 25</button></div>
        ${(() => { const fw = sg.length ? Math.min(...sg.map(g => g.week)) : 0, saved = (lg.polls || {})[pollKey(fw, next)], txt = saved && saved.length ? saved.map(x => `${x.r}. ${team(x.id).name}`).join('\n') : seasonNum(next) === 5 ? TOP25_S5 : '';
          return `<details class="fold-sec" style="margin-top:10px" ${saved ? '' : 'open'}><summary><b>Paste the whole poll</b> <span class="muted small">one team per line, #1 first</span></summary><textarea id="ppText" rows="10" style="width:100%" placeholder="1. Ohio State&#10;2. Oregon">${esc(txt)}</textarea><button class="gold" data-act="savePrePollText" data-s="${next}" data-w="${fw}" style="margin-top:6px">Check and save the Top 25</button></details>`; })()}</details>
      ${deskBlock()}
      <div class="card"><button class="gold" data-act="publish">Publish ${SN(next)} → open Week ${sg.length ? Math.min(...sg.map(g => g.week)) : 0}</button>
        <p class="muted small">Publishing sets the current season and week, posts preseason odds and Week ${sg.length ? Math.min(...sg.map(g => g.week)) : 0} lines, opens betting (every coach starts with 1,000 Crackers) and starts a fresh odds chart. Save teams first.</p></div>`;
  },

  games() {
    return (tiered(L().season) || (L().tiers && L().tiers.from != null) ? `<div class="card row"><b>Builders</b><button class="ghost sm" data-tab="sched">Schedule builder</button><button class="ghost sm" data-tab="clash">Cracker Clash builder</button></div>` : '') + views.gamesBody();
  },
  gamesBody() {
    const s = L().season, weeks = [...new Set(seasonGames().map(g => g.week))].sort((a, b) => a - b);
    const wk = ST.gamesWeek ?? L().week, games = D.games.filter(g => g.season === s && g.week === wk);
    return `<div class="card"><div class="row"><b>Week</b><select id="gwSel">${[...new Set([...weeks, wk])].sort((a, b) => a - b).map(w => `<option value="${w}" ${w === wk ? 'selected' : ''}>${esc(wkName(w))}</option>`).join('')}</select><input id="gwNew" type="number" placeholder="Other week" style="width:110px"><span class="muted small">Fix any score here; bets on it are re-graded automatically.</span></div></div>
      ${scoreRows(games)}${games.length ? `<div class="card row"><button data-act="saveGames">Save scores</button> ${games.map(g => `<button class="sm danger" data-delgame="${esc(g.id)}">✕ ${esc(team(g.away).abbr)} @ ${esc(team(g.home).abbr)}</button>`).join('')}</div>` : ''}
      <div class="card"><h3 style="margin-top:0">Add a game to ${wkName(wk)}</h3><div class="row"><select id="gA">${teamOpts('', 'Away')}</select> @ <select id="gH">${teamOpts('', 'Home')}</select>
        <select id="gT"><option value="reg">Regular season</option><option value="ccg">League Championship</option><option value="bowl">Bowl Season</option></select><label class="row" style="margin:0"><input type="checkbox" id="gN" style="width:auto"> Neutral</label><button data-act="addGame">Add</button></div></div>
      ${broadcastCard()}${momentsCard()}`;
  },

  teams() {
    return views.coaches() + views.ratings() + views.stadiums() + views.fcs() + views.playbooks() + `<details class="card" data-keepopen="top25" ${kOpen('top25')}><summary><b>Fix this week's Top 25</b> <span class="muted small">(normally set during the weekly advance)</span></summary>${views.top25()}</details>`;
  },
  ratings() {
    const ts = allCoachTeams().slice().sort((a, b) => a.name.localeCompare(b.name));
    return `<details class="card" data-keepopen="ratings" ${kOpen('ratings')}><summary><b>Team Ratings</b> <span class="muted small">(OVR / OFF / DEF for ${ts.length} teams)</span></summary><p class="muted small">Update OVR / OFF / DEF whenever rosters change. Saving re-posts this week's lines and updates odds and power rankings right away. Wagers already placed keep their line.</p>
      ${ts.map(t => `<div class="row" data-rate="${esc(t.id)}" style="padding:8px 0;border-bottom:1px solid var(--line)">
        <div style="flex:1 1 100%"><i class="sw" style="background:${esc(teamColor(t))};margin-right:6px"></i><b>${esc(t.name)}</b> <span class="muted small">${esc(t.coach || 'CPU')}</span></div>
        ${['ovr', 'off', 'def'].map(k => `<label style="margin:0;font-size:11px;text-align:center">${k.toUpperCase()}<br><input class="score" type="number" inputmode="numeric" min="40" max="99" data-k="${k}" value="${t[k] ?? ''}" style="width:64px"></label>`).join('')}</div>`).join('')}
      <div class="row" style="margin-top:12px"><button data-act="saveRatings">Save ratings</button></div></details>`;
  },

  fcs() {
    // The game's FCS teams: opponents for schedules (always at home for the FBS team), with one low overall for the odds.
    const lg = L();
    return `<details class="card" data-keepopen="fcs" ${kOpen('fcs')}><summary><b>FCS teams</b> <span class="muted small">(${fcsList().length} · ${+lg.fcsOvr ? 'overall ' + lg.fcsOvr : 'game ratings'})</span></summary>
      <p class="muted small" style="margin-top:0">The game's five FCS teams are built in (66 overall). Type each exactly as the game names it, one per line. They show in every opponent list, always as the road team, never as a conference game, and one FCS team can play several schools in the same week.</p>
      <textarea id="fcsText" rows="6" style="width:100%">${esc(fcsList().join('\n'))}</textarea>
      <div class="row" style="margin-top:6px"><label class="small" style="margin:0">Overall for all (blank = the game's) <input id="fcsOvr" type="number" min="20" max="99" value="${+lg.fcsOvr || ''}" style="width:80px"></label><button data-act="fcsSave">Save FCS teams</button></div></details>`;
  },
  stadiums() {
    // Stadium nicknames ("The Big House") show on game pages and previews. Famous ones are built in; set or change any
    // team's here. Type a dash (-) to show no nickname for a team that has a built-in one.
    const ts = leagueTeams().slice().sort((a, b) => a.name.localeCompare(b.name));
    return `<details class="card" data-keepopen="stad" ${kOpen('stad')}><summary><b>Stadiums</b> <span class="muted small">(nicknames like "The Big House")</span></summary>
      <p class="muted small">Shows on game pages and previews, next to the stadium name. Leave a box blank to use the built-in nickname (shown in gray), or type <b>-</b> for none.</p>
      ${ts.map(t => { const p = lookupProgram(t.name) || {}, st = t.stadium || p.stadium || ''; return `<div class="row" data-stad="${esc(t.id)}" style="padding:8px 0;border-bottom:1px solid var(--line)">
        <div style="flex:1 1 100%"><i class="sw" style="background:${esc(teamColor(t))};margin-right:6px"></i><b>${esc(t.name)}</b> <span class="muted small">${esc(st || 'no stadium on file')}</span></div>
        <input style="flex:1 1 200px;min-width:0" maxlength="40" value="${esc(t.stadiumNick || '')}" placeholder="${esc((!t.stadium && p.nick) || 'Nickname (optional)')}" aria-label="${esc(t.name)} stadium nickname"></div>`; }).join('')}
      <div class="row" style="margin-top:12px"><button data-act="saveStadiums">Save nicknames</button></div></details>`;
  },
  playbooks() {
    const lg = L(), ks = pbSeason(lg), open = pbOpen(lg), ts = D.teams.filter(isUserTeam).sort((a, b) => a.name.localeCompare(b.name));
    const used = k => [...new Set(D.teams.flatMap(t => Object.values(t.pb || {}).map(p => p && p[k]).filter(Boolean)))].sort();
    return `<details class="card" id="pbCard" data-keepopen="pb" ${ST.open?.pb ? 'open' : ''}><summary><b>Playbooks</b> <span class="muted small">(S${seasonNum(ks)})</span></summary>
      <p class="muted small">${open ? `Playbook changes are open (${esc(phaseName(lg))}). Saves count for Season ${seasonNum(ks)}.` : 'Playbooks are locked during the season. They open again once Bowl Season starts. A team with no playbook on record can still be filled in.'} Each season's playbook is kept for team pages and coach history.</p>
      <datalist id="pbOffL">${used('off').map(v => `<option value="${esc(v)}">`).join('')}</datalist><datalist id="pbDefL">${used('def').map(v => `<option value="${esc(v)}">`).join('')}</datalist>
      ${ts.map(t => { const p = playbookOf(t, ks, t.coach) || {}, lock = pbLocked(t, lg); return `<div class="row" data-pb="${esc(t.id)}" style="padding:8px 0;border-bottom:1px solid var(--line)">
        <div style="flex:1 1 100%"><i class="sw" style="background:${esc(teamColor(t))};margin-right:6px"></i><b>${esc(t.name)}</b> <span class="muted small">${esc(t.coach)}${lock ? ' · 🔒 locked' : ''}</span></div>
        <label style="margin:0;flex:1 1 140px;font-size:11px;display:block">OFFENSE<input style="width:100%;margin-top:3px" data-k="off" list="pbOffL" value="${esc(p.off || '')}" ${lock ? 'disabled' : ''}></label>
        <label style="margin:0;flex:1 1 140px;font-size:11px;display:block">DEFENSE<input style="width:100%;margin-top:3px" data-k="def" list="pbDefL" value="${esc(p.def || '')}" ${lock ? 'disabled' : ''}></label></div>`; }).join('')}
      <label style="margin-top:12px">Paste a list (optional), one per line: <code>coach or team: offense / defense</code></label><textarea id="pbBulk" rows="4" placeholder="Chunky: Air Raid / 4-2-5&#10;Beech: Multiple / 3-4"></textarea>
      <div class="row" style="margin-top:6px"><button class="ghost sm" data-act="pbFill">Fill in from list</button><button data-act="savePlaybooks">Save playbooks</button><span id="pbMsg" class="muted small"></span></div></details>`;
  },

  top25() {
    const wk = pollWk();
    return `<div style="margin-top:12px"><h3 style="margin-top:0">Top 25 · entering ${esc(wkName(wk))}</h3>${pollWeekPick()}<p class="muted small">The ranking shows as <b style="color:var(--gold)">#4</b> before the team name everywhere on the site: schedules, the betting board, odds, standings and bet slips. Each week's poll is saved, so past games keep that week's rankings. </p>
      ${pollEditor(wk)}<div class="row" style="margin-top:12px"><button data-act="savePoll">Save Top 25</button><button class="ghost" data-act="clearPoll">Clear all</button></div></div>`;
  },

  coaches() {
    const us = D.users.slice().sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const linked = us.filter(u => u.teamId).length;
    return `<details class="card" data-keepopen="accts" ${kOpen('accts')}><summary><b>Coach Accounts</b> <span class="muted small">(${us.length} accounts · ${linked} linked to a team${us.length - linked ? ` · ${us.length - linked} spectator${us.length - linked === 1 ? '' : 's'}` : ''})</span></summary><p class="muted small">Coaches create their own login on the hub (Coach Login → Create account). Link each account to a team here so they can bet and vote. Commissioners can use these tools; you can be a coach and the commissioner at the same time.</p>
      ${us.length ? `<div class="acctlist"><div class="acchd"><span>Name</span><span>Team</span><span>Role</span></div>${us.map(u => `<div class="acctrow" data-user="${esc(u.id)}"><input data-k="name" value="${esc(u.name)}" aria-label="Name">
        <select data-k="teamId" aria-label="Team">${acctTeamOpts(u)}</select><select data-k="role" aria-label="Role"><option value="coach" ${u.role !== 'commish' ? 'selected' : ''}>Coach</option><option value="commish" ${u.role === 'commish' ? 'selected' : ''}>Commish</option></select></div>`).join('')}</div>
        <div style="margin-top:10px"><button data-act="saveUsers">Save accounts</button></div>` : '<p class="muted">No one has signed up yet.</p>'}</details>
      ${us.length && tiered(L().season) ? `<details class="card" data-keepopen="outside" ${kOpen('outside')}><summary><b>Add a coach from outside the tiers</b> <span class="muted small">(joins mid-season, or plays a season outside the league)</span></summary>
        <p class="muted small">His team plays this season outside the tiers: he can bet, vote, get lines on games against coaches and show on the betting leaderboard, but he isn't in the standings, titles, odds, power rankings or promotion and relegation. Next season he joins the ${esc(tierCfg()[tierCfg().length - 1].conf)} through New Season → Promotion, relegation & tier sizes.${D.teams.filter(t => isUserTeam(t) && t.outside).length ? ` Outside now: ${D.teams.filter(t => isUserTeam(t) && t.outside).map(t => `${esc(t.coach)} (${esc(t.name)})`).join(', ')}.` : ''}</p>
        <div class="row"><div><label>Their team</label>${programSelect('id="ocTeam" style="width:180px"', '', new Set(D.teams.filter(t => isUserTeam(t)).map(t => t.name.toLowerCase())))}</div>
          <div><label>Abbreviation</label><input id="ocAbbr" placeholder="ORST" maxlength="5" style="width:90px"></div>
          <div><label>Account</label><select id="ocUser"><option value="">Pick an account</option>${us.slice().sort((a, b) => !!a.teamId - !!b.teamId).map(u => `<option value="${esc(u.id)}">${esc(u.name || '(no name)')}${u.teamId ? ' · ' + esc(team(u.teamId).name) : ' · spectator'}</option>`).join('')}</select></div>
          <button data-act="addOutside">Add team &amp; link</button></div></details>` : ''}
      ${us.length && !tiered(L().season) ? `<details class="card" data-keepopen="outside" ${kOpen('outside')}><summary><b>Add a coach from outside the ${esc(L().conference)}</b> <span class="muted small">(mid-season joiner)</span></summary>
        <p class="muted small">For a coach who joined mid-season and plays outside the ${esc(L().conference)} this year. Their team is added as non-conference, so they can bet, vote and show on the betting leaderboard, but they won't appear in the standings, odds or power rankings. When they join the ${esc(L().conference)}, open the New Season tab, change the team's Conf to ${esc(L().conference)}, pick a division and save.</p>
        <div class="row"><div><label>Their team</label>${programSelect('id="ocTeam" style="width:180px"', '', new Set(D.teams.filter(t => t.conf === L().conference).map(t => t.name.toLowerCase())))}</div>
          <div><label>Abbreviation</label><input id="ocAbbr" placeholder="ORST" maxlength="5" style="width:90px"></div>
          <div><label>Account</label><select id="ocUser"><option value="">Pick an account</option>${us.slice().sort((a, b) => !!a.teamId - !!b.teamId).map(u => `<option value="${esc(u.id)}">${esc(u.name || '(no name)')}${u.teamId ? ' · ' + esc(team(u.teamId).name) : ' · spectator'}</option>`).join('')}</select></div>
          <button data-act="addOutside">Add team &amp; link</button></div></details>` : ''}`;
  },

  // How the posted lines have held up: every finished game whose line was saved when it was posted.
  // Books Report (bottom of Sportsbook): how the posted lines have held up, for finished games whose line was saved.
  pass() {
    // The season's Cracker Pass: its theme, its ten artifacts and what each accolade pays.
    // Each season gets its own theme and set; a season left unnamed uses the default set.
    // During the restart or a preseason the coming season's pass can be set up ahead of time, and it's the one picked first.
    const lg = L(), nk = nextKey(), ahead = nk > lg.season ? nk : null, seasons = [...new Set([...(ahead ? [ahead] : []), lg.season, ...D.wagers.map(w => w.season)])].filter(x => x === ahead || x >= passStart()).sort((a, b) => b - a);
    const se = seasons.includes(+ST.artSeason) ? +ST.artSeason : (ahead || lg.season), set = artifactSet(se), mine = (lg.artifacts || {})[se] || {}, own = k => (mine.list || [])[k] || {};
    const users = D.users.filter(u => u.teamId || D.wagers.some(w => w.uid === u.id && w.season === se));
    const reached = ARTIFACT_TIERS.map((at, k) => users.filter(u => artifactPath(u.id, se).got.length > k).length);
    return `<div class="card"><div class="row spread"><h2 style="margin:0">Pass Theme</h2>${seasons.length > 1 ? `<select id="artSeason" style="width:auto">${seasons.map(x => `<option value="${x}" ${x === se ? 'selected' : ''}>Season ${seasonNum(x)} · ${x}</option>`).join('')}</select>` : `<b>Season ${seasonNum(se)}</b>`}</div>
      <p class="muted small">Accolades from games and bets fill each account's pass (and add the same Crackers to their balance). Artifacts unlock on their own at each level. Give each season its own theme; anything left blank uses the default.</p>
      <div class="aegrid"><label>Theme<input id="artTitle" placeholder="${esc(DEFAULT_ARTIFACTS.title)}" value="${esc(mine.title || '')}" maxlength="40"></label>
        <label>Tagline <span class="muted small">(optional)</span><input id="artTag" placeholder="One line under the theme" value="${esc(mine.tag || '')}" maxlength="80"></label></div></div>
      <div class="card"><h2 style="margin-top:0">Artifacts</h2><p class="muted small" style="margin-top:0">An icon (emoji), a name and an optional one-line story for each level. The story shows when a coach taps the artifact and in the unlock pop-up.</p>
      <div class="artedit">${set.list.map((x, k) => `<div class="ae-row"><span class="ae-at"><b>Lv ${k + 1}</b>${x.at.toLocaleString()}</span><input class="ae-ic" data-ai="${k}" value="${esc(own(k).i || '')}" placeholder="${esc(DEFAULT_ARTIFACTS.list[k].i)}" aria-label="Icon ${k + 1}" maxlength="4"><input class="ae-nm" data-an="${k}" value="${esc(own(k).n || '')}" placeholder="${esc(DEFAULT_ARTIFACTS.list[k].n)}" aria-label="Artifact ${k + 1} name" maxlength="32"><span class="ae-n muted small" title="Coaches who reached it">${reached[k]} 🏅</span><input class="ae-st" data-ad="${k}" value="${esc(own(k).d || '')}" placeholder="Story (optional)" aria-label="Artifact ${k + 1} story" maxlength="120"></div>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button data-act="saveArtifacts">Save theme &amp; artifacts</button>${set.custom ? '<button class="ghost sm" data-act="saveArtifacts" data-clear="1">Use the default set</button>' : ''}</div></div>
      <div class="card"><h2 style="margin-top:0">Accolade Values</h2><p class="muted small" style="margin-top:0">Crackers each accolade pays (to the pass and the balance). Set one to 0 to turn it off. Changes apply to the whole season, earlier accolades included.</p>
      <div class="accedit">${ACCOLADES.map(a => `<div class="acc-ed"><span>${a.i} <b>${esc(a.n)}</b><small>${esc(a.d)}${a.who === 'all' ? ' · anyone' : ''}</small></span><input type="number" min="0" step="5" data-accv="${a.k}" value="${accVal(a.k)}" aria-label="${esc(a.n)} Crackers"></div>`).join('')}</div>
      <div class="row" style="margin-top:10px"><button data-act="saveAccVals">Save values</button>${Object.keys(lg.accVals || {}).filter(k => lg.accVals[k] != null).length ? '<button class="ghost sm" data-act="saveAccVals" data-clear="1">Back to the defaults</button>' : ''}</div></div>`;
  },
  books() {
    // Run on demand: a button builds the report from every finished game with a saved line, then a row of chips
    // switches between four charts. The season picker narrows it to one season.
    const head = `<div class="card booksrep"><div class="row spread"><div><b>📊 Books Report</b><div class="muted small">How accurate the lines have been</div></div>
      <button class="${ST.booksAt ? 'ghost sm' : 'gold'}" data-act="runBooks">${ST.booksAt ? '↻ Run again' : 'Run report'}</button></div>`;
    if (!ST.booksAt) return head + `<p class="muted small" style="margin:8px 0 0">Checks every finished game against the line it was posted with: spreads, totals, favorites' win chances and home field.</p></div>`;
    const all = D.games.filter(g => played(g) && !g.forfeit && g.lines && g.lines.spread != null && g.lines.pHome != null);
    const seasons = [...new Set(all.map(g => g.season))].sort((a, b) => b - a), pick = ST.booksSeason ?? '';
    const gs = all.filter(g => pick === '' || g.season === +pick), n = gs.length;
    const when = `<span class="muted small">Run ${esc(new Date(ST.booksAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))}</span>`;
    const sel = seasons.length > 1 ? `<select id="booksSel" style="width:auto"><option value="">All seasons</option>${seasons.map(x => `<option value="${x}" ${String(x) === String(pick) ? 'selected' : ''}>${x}</option>`).join('')}</select>` : '';
    if (!n) return head + `<p class="muted small">No finished games with a saved line yet. Every line is saved on its game when it's posted, so this fills in as games are played.</p></div>`;
    const mean = a => a.reduce((x, y) => x + y, 0) / (a.length || 1), f1 = x => (x > 0 ? '+' : '') + x.toFixed(1);
    const R = gs.map(g => { const l = g.lines, am = +g.homeScore - +g.awayScore, favH = l.spread <= 0;
      return { g, l, am, pm: -l.spread, T: +g.homeScore + +g.awayScore, favM: favH ? am : -am, sp: Math.abs(l.spread), favWon: favH ? am > 0 : am < 0, pFav: Math.max(l.pHome, 1 - l.pHome) }; });
    const favWon = R.filter(r => r.favWon).length, favExp = R.reduce((x, r) => x + r.pFav, 0);
    const coverBias = mean(R.map(r => r.favM - r.sp)), covered = R.filter(r => r.favM > r.sp).length;
    const totBias = mean(R.map(r => r.T - r.l.total)), overs = R.filter(r => r.T > r.l.total).length, unders = R.filter(r => r.T < r.l.total).length;
    const mae = mean(R.map(r => Math.abs(r.am - r.pm))), homeR = R.filter(r => !r.g.neutral), homeM = mean(homeR.map(r => r.am));
    const tips = [];
    if (Math.abs(favWon - favExp) >= Math.max(2, Math.sqrt(n) * 0.8)) tips.push(`Favorites are winning ${favWon > favExp ? 'more' : 'less'} than the odds say: win % is ${favWon > favExp ? 'too cautious' : 'too confident'}.`);
    if (Math.abs(coverBias) >= 3) tips.push(`Spreads are ${coverBias > 0 ? 'too small' : 'too big'}: favorites ${coverBias > 0 ? 'win by' : 'fall short by'} ${Math.abs(coverBias).toFixed(1)} more than the spread on average.`);
    if (Math.abs(totBias) >= 3) tips.push(`Totals are ${totBias > 0 ? 'too low' : 'too high'}: games land ${Math.abs(totBias).toFixed(1)} points ${totBias > 0 ? 'over' : 'under'} on average.`);
    if (homeR.length >= 10 && Math.abs(homeM) >= 4) tips.push(`Home teams average ${f1(homeM)}: home field matters ${homeM > 0 ? 'more' : 'less'} than the model thinks.`);
    const verdict = tips.length ? `<ul class="clean" style="margin:6px 0">${tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul>` : '<p style="margin:6px 0">✅ The lines are landing where they should.</p>';
    const stat = (k, v, sub) => `<div class="stat"><span>${k}</span><b>${v}</b><small class="muted">${sub}</small></div>`;
    const nm = g => `${esc(team(g.away).abbr || team(g.away).name)} @ ${esc(team(g.home).abbr || team(g.home).name)}`;
    // ---- charts ----
    const W = 300, H = 240, P = 30;
    const axes = (xl, yl) => `<text x="${W / 2}" y="${H - 2}" text-anchor="middle" class="bk-ax">${xl}</text><text x="10" y="${H / 2}" text-anchor="middle" class="bk-ax" transform="rotate(-90 10 ${H / 2})">${yl}</text>`;
    const scatter = (pts, lo, hi, xl, yl, zero) => {
      const sx = v => P + (v - lo) / (hi - lo) * (W - P - 10), sy = v => H - P - (v - lo) / (hi - lo) * (H - P - 10);
      return `${zero ? `<line x1="${sx(lo)}" y1="${sy(0)}" x2="${sx(hi)}" y2="${sy(0)}" class="bk-grid"/><line x1="${sx(0)}" y1="${sy(lo)}" x2="${sx(0)}" y2="${sy(hi)}" class="bk-grid"/>` : ''}
        <line x1="${sx(lo)}" y1="${sy(lo)}" x2="${sx(hi)}" y2="${sy(hi)}" class="bk-ideal"/>
        ${[lo, zero ? 0 : null, hi].filter(v => v != null).map(v => `<text x="${sx(v)}" y="${H - P + 12}" text-anchor="middle" class="bk-ax">${v > 0 && zero ? '+' : ''}${v}</text><text x="${P - 4}" y="${sy(v) + 3}" text-anchor="end" class="bk-ax">${v > 0 && zero ? '+' : ''}${v}</text>`).join('')}
        ${pts.map(q => `<circle cx="${sx(q.x).toFixed(1)}" cy="${sy(q.y).toFixed(1)}" r="4.5" class="bk-dot"><title>${q.t}</title></circle>`).join('')}${axes(xl, yl)}`;
    };
    const C = {
      margin: ['Spreads', 'Each dot is a game: the margin the line predicted (across) vs. what happened (up), from the home team\'s side. On the dashed line, the spread was exactly right; dots above it mean the home team did better than the line.',
        () => { const lim = Math.max(20, ...R.map(r => Math.abs(r.am)), ...R.map(r => Math.abs(r.pm))); return scatter(R.map(r => ({ x: r.pm, y: r.am, t: `${nm(r.g)}: line ${f1(r.pm)}, final ${f1(r.am)}` })), -lim, lim, 'Predicted home margin', 'Actual home margin', true); }],
      totals: ['Totals', 'The posted over/under (across) vs. the points actually scored (up). Dots above the dashed line went over.',
        () => { const v = R.flatMap(r => [r.T, r.l.total]), lo = Math.floor(Math.min(...v) / 10) * 10, hi = Math.ceil(Math.max(...v) / 10) * 10; return scatter(R.map(r => ({ x: r.l.total, y: r.T, t: `${nm(r.g)}: O/U ${r.l.total}, scored ${r.T}` })), lo, hi, 'Posted total', 'Points scored', false); }],
      favs: ['Win chances', 'Games grouped by how likely the favorite was to win. Gold outline = what the odds expected; red = how often the favorite actually won. Matching bars mean the win chances are right.',
        () => { const B = [[.5, .6], [.6, .7], [.7, .8], [.8, .9], [.9, 1.01]], bw = (W - P - 10) / B.length, sy = v => H - P - v * (H - P - 14);
          return `${[0, .5, 1].map(v => `<line x1="${P}" y1="${sy(v)}" x2="${W - 10}" y2="${sy(v)}" class="bk-grid"/><text x="${P - 4}" y="${sy(v) + 4}" text-anchor="end" class="bk-ax">${v * 100}%</text>`).join('')}
            ${B.map(([a, b], k) => { const q = R.filter(r => r.pFav >= a && r.pFav < b), x = P + k * bw + 6, w = bw - 12; if (!q.length) return `<text x="${x + w / 2}" y="${H - P - 6}" text-anchor="middle" class="bk-ax">–</text><text x="${x + w / 2}" y="${H - 12}" text-anchor="middle" class="bk-ax">${Math.round(a * 100)}s</text>`;
              const ex = mean(q.map(r => r.pFav)), ac = q.filter(r => r.favWon).length / q.length;
              return `<rect x="${x}" y="${sy(ac)}" width="${w}" height="${sy(0) - sy(ac)}" rx="4" class="bk-bar"><title>${Math.round(a * 100)}–${Math.round(Math.min(b, 1) * 100)}% favorites: won ${q.filter(r => r.favWon).length} of ${q.length}</title></rect><rect x="${x - 2}" y="${sy(ex)}" width="${w + 4}" height="${sy(0) - sy(ex)}" rx="4" class="bk-exp"/><text x="${x + w / 2}" y="${sy(Math.max(ac, ex)) - 5}" text-anchor="middle" class="bk-ax">${q.length}</text><text x="${x + w / 2}" y="${H - 12}" text-anchor="middle" class="bk-ax">${Math.round(a * 100)}${b > 1 ? '+' : 's'}</text>`; }).join('')}`; }],
      weeks: ['By week', 'How far off the spread was each week, on average (bars), with the number of games above each bar. Shorter bars mean sharper lines.',
        () => { const by = {}; R.forEach(r => { const k = r.g.season * 100 + (r.g.type === 'ccg' ? 98 : r.g.type === 'bowl' ? 99 : r.g.week); (by[k] = by[k] || []).push(Math.abs(r.am - r.pm)); });
          const ks = Object.keys(by).map(Number).sort((a, b) => a - b).slice(-14), mx = Math.max(10, ...ks.map(k => mean(by[k]))) * 1.15, bw = (W - P - 10) / ks.length, sy = v => H - P - v / mx * (H - P - 14);
          return `${[0, Math.round(mx / 2.3), Math.round(mx / 1.15)].map(v => `<line x1="${P}" y1="${sy(v)}" x2="${W - 10}" y2="${sy(v)}" class="bk-grid"/><text x="${P - 4}" y="${sy(v) + 4}" text-anchor="end" class="bk-ax">${v}</text>`).join('')}
            ${ks.map((k, i) => { const v = mean(by[k]), x = P + i * bw + 3, w = Math.max(4, bw - 6), wk = k % 100, se = Math.floor(k / 100);
              return `<rect x="${x}" y="${sy(v)}" width="${w}" height="${sy(0) - sy(v)}" rx="3" class="bk-bar"><title>${wkName(wk === 98 ? curWeek(L()) : wk, se)} ${se}: off by ${v.toFixed(1)} on average (${by[k].length} games)</title></rect><text x="${x + w / 2}" y="${sy(v) - 4}" text-anchor="middle" class="bk-ax">${by[k].length}</text><text x="${x + w / 2}" y="${H - P + 12}" text-anchor="middle" class="bk-ax">${wk === 98 ? 'T' : wk === 99 ? 'B' : wk}</text>`; }).join('')}
            ${axes('Week', 'Points off the spread')}`; }],
    };
    const ck = C[ST.booksChart] ? ST.booksChart : 'margin', [, cap, draw] = C[ck];
    return head + `<div class="row" style="margin:10px 0 0;gap:8px">${sel}${when}</div>
      <p class="muted small" style="margin:8px 0 4px">${n} finished game${n === 1 ? '' : 's'}${n < 30 ? ' (small sample: a hint, not a verdict)' : ''}.</p>${verdict}
      <div class="statgrid">${stat('Favorites won', `${favWon} of ${n}`, `${favExp.toFixed(1)} expected`)}${stat('Favorites covered', `${covered} of ${n}`, `${f1(coverBias)} pts vs spread`)}${stat('Overs–unders', `${overs}–${unders}`, `${f1(totBias)} pts vs total`)}${stat('Avg line miss', `${mae.toFixed(1)} pts`, 'predicted vs final margin')}${(() => { const ms = marginSwing(); return stat('Margin swing', ms.measured != null ? `±${ms.measured}` : '–', 'final margin vs the model'); })()}</div>
      ${(() => { const c = calib(), f = x => (x > 0 ? '+' : '') + x.toFixed(1); return `<p class="small bk-auto"><b>Auto-adjusting:</b> new lines use spreads ×${c.b.toFixed(2)} · home field ${f(c.h)} · totals ${f(c.t)} · margin swing ±${c.sig.toFixed(1)} · totals swing ±${c.sigT.toFixed(1)}. <span class="muted">From ${c.n} finished game${c.n === 1 ? '' : 's'} league-wide, held close to the model until the sample grows. These apply the next time lines are posted, and alt spreads use them too.</span></p>`; })()}
      <div class="fchips bk-chips" role="group" aria-label="Chart">${Object.entries(C).map(([k, [l]]) => `<button class="fchip${k === ck ? ' on' : ''}" data-act="booksChart" data-c="${k}">${l}</button>`).join('')}</div>
      <svg viewBox="0 0 ${W} ${H}" class="bk-chart" role="img" aria-label="${esc(C[ck][0])} chart">${draw()}</svg>
      <p class="muted small" style="margin:4px 0 0;text-align:center">${esc(cap)}</p></div>`;
  },
  // One-time Cracker bonuses, each with a reason the coach sees on My Bets (and in a notification).
  // A limited-time profit boost on every game bet (league.promo). Starting it is a tap, so the database rules can go in first.
  promo() {
    const p = L().promo, on = promoOn(), back = on ? promoBackOps() : [], day = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
    const last = day <= '2026-12-26' ? '2026-12-26' : new Date(Date.now() + 3 * 864e5).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' });
    if (on) { const n = D.wagers.filter(w => w.promo === p.name && w.season === L().season && !w.deleted).length;
      return `<div class="card promo-adm"><h3 style="margin-top:0">🎁 ${esc(p.name)} <span class="pill won">On</span></h3>
        <p style="margin:0"><b>+${boostPct(p.mult)}% profit</b> on every game bet through ${esc(promoLast(p))}, 11:59 PM Central. It turns itself off. ${n} bet${n === 1 ? ' has' : 's have'} it so far.</p>
        ${back.length ? `<div class="notice" style="margin-top:10px">${back.length} game bet${back.length === 1 ? ' was' : 's were'} placed earlier today, before this was on. <button class="sm gold" data-act="promoBack">Give ${back.length === 1 ? 'it' : 'them'} the boost too</button></div>` : ''}
        <div class="row" style="margin-top:10px"><button class="ghost sm" data-act="promoEnd">End it now</button></div></div>`; }
    return `<div class="card promo-adm"><h3 style="margin-top:0">🎁 Bet boost</h3><p class="muted small" style="margin-top:0">Extra profit on every game bet for a few days: singles, and parlays made only of game lines. Season-long bets aren't included. It replaces smaller boosts instead of stacking. Everyone sees a pop-up the next time they open the site.</p>
      <div class="promo-f"><label>Name<input id="pmName" maxlength="40" value="Holiday Bet Bonus"></label>
        <label>Extra profit<select id="pmPct">${[25, 50, 75, 100].map(v => `<option value="${v}"${v === 50 ? ' selected' : ''}>+${v}%</option>`).join('')}</select></label>
        <label>Last day<input id="pmEnd" type="date" min="${day}" value="${last}"></label></div>
      <label class="promo-ck"><input type="checkbox" id="pmTell" checked> Also announce it (phone notifications and Discord)</label>
      <div class="row" style="margin-top:10px"><button class="gold" data-act="promoStart">Start the boost</button></div></div>`;
  },
  bonus() {
    const s = L().season, list = bonusList(s).slice().sort((a, b) => (b.at || 0) - (a.at || 0)), who = x => x.to === 'all' ? 'Everyone' : esc((D.users.find(u => u.id === x.to) || {}).name || 'A coach');
    const users = D.users.filter(u => u.teamId && !u.deleted).sort((a, b) => String(a.name).localeCompare(String(b.name)));
    return `<div class="card"><h3 style="margin-top:0">🎁 Cracker bonuses</h3><p class="muted small" style="margin-top:0">A one-time gift of Crackers with a reason, for one coach or everyone. It goes into their balance (not their Net) and they get a notification with the reason.</p>
      <div class="row" style="flex-wrap:wrap;gap:6px"><select id="bnTo" aria-label="Who gets it"><option value="">Pick a coach…</option><option value="all">Everyone</option>${users.map(u => `<option value="${esc(u.id)}">${esc(u.name)}</option>`).join('')}</select>
        <input id="bnAmt" type="number" min="1" max="5000" step="1" placeholder="Crackers" style="width:100px" aria-label="Crackers">
        <input id="bnWhy" maxlength="120" placeholder="Reason (e.g. Streamed every game in Week 3)" style="flex:1;min-width:180px" aria-label="Reason">
        <button class="sm gold" data-act="bonusGive">Give</button></div>
      ${list.length ? `<ul class="clean small" style="margin:10px 0 0">${list.map(x => `<li><b class="win">+${Math.round(+x.amt).toLocaleString()}</b> to ${who(x)}: ${esc(x.why || 'Bonus')} <span class="muted">· ${esc(fmtTime(x.at))}</span> <a href="javascript:void 0" data-act="bonusDel" data-id="${esc(x.id)}">Remove</a></li>`).join('')}</ul>` : ''}</div>`;
  },
  betting() {
    const lg = L(), s = lg.season, wk = D.wagers.filter(w => w.season === s).sort((a, b) => b.week - a.week || (b.ts || 0) - (a.ts || 0));
    return `<div class="card"><h2>Sportsbook Controls</h2><div class="row">
      <button class="ghost" data-act="repost">Re-post lines for ${esc(weekLabel())}</button></div><p class="muted small">Re-posting recalculates lines for this week's unplayed games (use after adding games mid-week or fixing ratings). Existing wagers keep the line they were placed at.</p></div>
      ${views.promo()}
      ${views.bonus()}
      ${views.books()}
      <div class="card"><h3 style="margin-top:0">${SN(s)} wagers (${wk.length})</h3>${(() => { const grp = w => w.status === 'void' ? 'push' : w.status, FL = [['open', 'Open'], ['all', 'All'], ['won', 'Won'], ['lost', 'Lost'], ['cashed', 'Cashed out'], ['push', 'Push / void']], cnt = k => k === 'all' ? wk.length : wk.filter(w => grp(w) === k).length, cur = ST.wf || 'open';
          ST.wfList = cur === 'all' ? wk : wk.filter(w => grp(w) === cur);
          return `<div class="bfilters">${FL.filter(([k]) => k === 'open' || k === 'all' || cnt(k)).map(([k, l]) => `<button class="bfilter${k === cur ? ' on' : ''}" data-act="wfilter" data-f="${k}">${l} <span>${cnt(k)}</span></button>`).join('')}</div>`; })()}${ST.wfList.length ? `<div class="tablewrap"><table><tr><th>Wk</th><th>Coach</th><th>Bet</th><th>Placed</th><th class="num">Stake</th><th class="num">Status</th><th></th></tr>
        ${ST.wfList.map(w => `<tr><td>${esc(wkShort(w.week, w.season))}</td><td>${esc(w.coach)}</td><td style="white-space:normal">${esc(wagerLabel(w))}${legsHtml(w)}</td><td class="muted small">${fmtTime(w.ts)}</td><td class="num">${(+w.stake || 0).toLocaleString()}</td><td class="num"><span class="pill ${w.status}">${w.status}${w.payout ? ' ' + (w.payout > 0 ? '+' : '') + w.payout : ''}</span></td><td>${w.status !== 'void' ? `<button class="sm danger" data-void="${esc(w.id)}">Void</button>` : ''}</td></tr>`).join('')}</table></div>` : `<p class="muted">${wk.length ? 'No bets in this group.' : 'No wagers yet.'}</p>`}</div>`;
  },

  awards() {
    return `<div class="card"><h2>Season Awards Voting</h2>${votingLine()}
      <p class="muted small" style="margin-bottom:0">Opens with championship week and closes when you finalize the season after bowls. The button is a manual override.</p></div>
      ${awardsReview(false)}${ballotList()}`;
  },

  settings() {
    const lg = L(), H = D.history.slice().sort((a, b) => b.season - a.season);
    return `<div class="card"><h2>📣 Send a notification</h2>
        ${lg.pushKey ? `<input id="annText" maxlength="140" placeholder="e.g. Advancing tonight at 10, get your games in!" style="width:100%">
        <div class="row" style="margin-top:8px"><button data-act="announce">Send to everyone</button></div>
        ${lg.announce?.text ? `<p class="muted small" style="margin:8px 0 0">Last sent: “${esc(lg.announce.text)}”</p>` : ''}
        <p class="muted small" style="margin:6px 0 0">Advances notify everyone on their own, with your Commissioner's Desk note. GitHub sends notifications within about 15 minutes; use <b>Send now</b> when you want it out right away.</p>` : '<p class="muted small" style="margin:0">Finish the notification setup below first.</p>'}</div>
      ${sendNowCard()}
      <details class="card"${lg.discord ? '' : ' open'}><summary><b>Discord</b> <span class="muted small">${lg.discord ? 'button on the site' : 'add an invite link'}</span></summary>
        <p class="muted small" style="margin-top:10px">Shows a Discord button next to YouTube and TikTok at the bottom of every page. In Discord: right-click the server name → <b>Invite People</b> → <b>Edit invite link</b> → set it to <b>never expire</b>, then copy it.</p>
        <input id="stDiscord" value="${esc(lg.discord || '')}" placeholder="https://discord.gg/…" style="width:100%">
        <div class="row" style="margin-top:8px"><button data-act="saveDiscord">Save link</button>${lg.discord ? '<button class="ghost sm" data-act="saveDiscord" data-clear="1">Remove button</button>' : ''}</div>
        ${reportersCard(lg)}</details>
      <details class="card" ${lg.pushKey ? '' : 'open'}><summary><b>Notification setup</b> ${lg.pushKey ? '<span class="muted small">✅ done</span>' : '<span class="muted small">one time, free</span>'}</summary>
        <ol class="steps small" style="margin-top:10px">
          <li>Firebase console → ⚙️ Project settings → <b>Cloud Messaging</b> → Web configuration → <b>Generate key pair</b>. Copy the key and paste it below.</li>
          <li>Project settings → <b>Service accounts</b> → <b>Generate new private key</b>. It downloads a .json file.</li>
          <li>GitHub repo → Settings → Secrets and variables → Actions → <b>New repository secret</b>. Name: <code>FIREBASE_SERVICE_ACCOUNT</code>. Value: everything in that .json file.</li>
          <li>Paste the new <code>push</code> rules into Firestore rules.</li></ol>
        <label>Web push key (public "key pair" from step 1)</label><input id="stPush" value="${esc(lg.pushKey || '')}" placeholder="B…" style="width:100%">
        <div class="row" style="margin-top:10px"><button data-act="savePush">Save key</button></div></details>
      <details class="card"><summary><b>YouTube live pop-up</b> <span class="muted small">automatic · manual: ${lg.live?.on && lg.live?.since && Date.now() - lg.live.since < 6 * 3600e3 ? 'ON' : 'off'}</span></summary>
        <p class="muted small">The site checks the OEC channel automatically about every 5 minutes and shows a "Live now" pop-up while you're streaming. Automatic status: <b id="autoLive">checking…</b></p>
        <p>Manual pop-up is <b>${lg.live?.on && lg.live?.since && Date.now() - lg.live.since < 6 * 3600e3 ? 'ON' : 'OFF'}</b>${lg.live?.on && lg.live?.since && Date.now() - lg.live.since < 6 * 3600e3 ? ` <span class="muted small">(turns itself off at ${new Date(lg.live.since + 6 * 3600e3).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })})</span>` : ''}. Use this only if the automatic check misses a stream. It turns itself off after 6 hours.</p>
        <label>Stream link (optional — defaults to the channel's live page)</label><input id="liveUrl" value="${esc(lg.live?.url || '')}" placeholder="https://youtube.com/live/…" style="width:100%">
        <label>Pop-up text (optional)</label><input id="liveTitle" value="${esc(lg.live?.title || '')}" placeholder="OEC is live on YouTube" style="width:100%">
        <div class="row" style="margin-top:10px"><button data-act="liveOn">${lg.live?.on ? 'Update pop-up' : 'Turn pop-up ON'}</button>${lg.live?.on ? '<button class="ghost" data-act="liveOff">Turn pop-up OFF</button>' : ''}</div></details>
      <details class="card"><summary><b>League name &amp; links</b></summary><label>League name</label><input id="stName" value="${esc(lg.name)}" style="width:100%">
      <label>Extra links on the Rules page (one per line: <code>Label | https://…</code>)</label><textarea id="stLinks" rows="3">${esc((lg.links || []).map(l => l.label + ' | ' + l.url).join('\n'))}</textarea>
      <div class="row" style="margin-top:10px"><button data-act="saveSettings">Save settings</button></div></details>
      <details class="card"><summary><b>League History</b> <span class="muted small">fills in automatically each season</span></summary><p class="muted small">Seasons are added automatically when you finalize a season. Use this to back-fill past seasons or fix one. Champion line shows as "Coach over Coach — Team 41, Team 27".</p>
        <div class="row"><input id="hSeason" type="number" placeholder="Season" style="width:90px"><select id="hCT">${teamOpts('', 'Champion team')}</select><input id="hCC" placeholder="Champ coach" style="width:120px"><input id="hCS" type="number" placeholder="Pts" style="width:70px"></div>
        <div class="row" style="margin-top:6px"><span style="width:90px"></span><select id="hRT">${teamOpts('', 'Runner-up team')}</select><input id="hRC" placeholder="Runner-up coach" style="width:120px"><input id="hRS" type="number" placeholder="Pts" style="width:70px"><button class="ghost" data-act="addHist">Add / replace season</button></div>
        ${H.map(h => `<details style="margin-top:10px"><summary><b>${SN(h.season)}</b> — ${esc(h.champCoach || '')} over ${esc(h.runnerCoach || '')}</summary>${gotyPicker(h)}<textarea data-hist="${esc(h.id)}" rows="10">${esc(JSON.stringify((({ id, ...r }) => r)(h), null, 2))}</textarea><div class="row"><button class="sm" data-savehist="${esc(h.id)}">Save</button><button class="sm danger" data-delhist="${esc(h.id)}">Delete season</button></div></details>`).join('')}
        </details>`;
  }
};

// Game of the Year → link the award to the actual game so History can open its recap.
function gotyPicker(h) {
  const i = (h.awards || []).findIndex(a => /game of the year/i.test(a.award || '')); if (i < 0) return '';
  const a = h.awards[i], cur = awardGame(h, a), games = D.games.filter(g => g.season === h.season && played(g)).sort((x, y) => (x.type === 'ccg') - (y.type === 'ccg') || x.week - y.week);
  const lbl = g => `${g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'Playoff') : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkShort(g.week, g.season)} · ${team(g.away).abbr || team(g.away).name} ${g.awayScore} @ ${team(g.home).abbr || team(g.home).name} ${g.homeScore} (${coachOf(g, 'away')} vs ${coachOf(g, 'home')})`;
  return `<div class="row" style="margin:8px 0"><label style="margin:0">Game of the Year (“${esc(a.winner || '')}”)</label>
    <select data-goty="${esc(h.id)}" data-i="${i}" style="max-width:100%;min-width:0"><option value="">${cur ? 'Not linked' : 'Not linked: pick the game'}</option>${games.map(g => `<option value="${esc(g.id)}" ${cur && cur.id === g.id ? 'selected' : ''}>${esc(lbl(g))}</option>`).join('')}</select>
    <button class="sm" data-savegoty="${esc(h.id)}">Save link</button>${cur && !a.gameId ? '<span class="muted small">Matched automatically</span>' : ''}</div>`;
}
// School picker: every FBS program, plus the current name if it isn't on the list, plus "Other…" for anything else.
function programSelect(attrs, current, exclude = new Set()) {
  const list = programList().filter(p => p.name === current || !exclude.has(p.name.toLowerCase()));
  const has = !current || list.some(p => p.name === current);
  return `<select ${attrs}>${current ? '' : '<option value="">Pick a school</option>'}${has ? '' : `<option selected>${esc(current)}</option>`}${list.map(p => `<option ${p.name === current ? 'selected' : ''}>${esc(p.name)}</option>`).join('')}<option value="__other">Other (type a name)…</option></select>`;
}
const usedNames = () => new Set(D.teams.map(t => t.name.toLowerCase()));
function teamRow(t) {
  const lg = L();
  return `<tr data-team="${esc(t.id)}"><td data-l="Team">${programSelect('data-k="name" style="width:160px"', t.name, usedNames())}</td><td data-l="Abbr"><input data-k="abbr" value="${esc(t.abbr || '')}" style="width:70px"></td>
    <td data-l="Conf"><select data-k="conf">${lg.tiers && t.conf !== lg.conference ? '' : `<option value="__league" ${t.conf === lg.conference ? 'selected' : ''}>${esc(lg.conference)}</option>`}${lg.tiers ? tierCfg().map(x => `<option value="${esc(x.conf)}" ${t.conf === x.conf ? 'selected' : ''}>${esc(x.conf)} (Tier ${x.t})</option>`).join('') : ''}${lg.tiers && t.conf && t.conf !== lg.conference && t.conf !== 'Non-Conf' && !tierOfConf(t.conf) ? `<option selected>${esc(t.conf)}</option>` : ''}<option value="Non-Conf" ${t.conf === 'Non-Conf' || !t.conf || (!lg.tiers && t.conf !== lg.conference) ? 'selected' : ''}>Non-Conf</option></select>${lg.tiers ? `<label class="row small" style="margin:4px 0 0;gap:6px"><input type="checkbox" data-k="outside" ${t.outside ? 'checked' : ''} style="width:auto"> Outside</label>` : ''}</td>
    <td data-l="Div"><input data-k="div" value="${esc(t.div || '')}" style="width:70px"></td><td data-l="Coach"><input data-k="coach" value="${esc(t.coach || '')}" placeholder="CPU" style="width:110px"></td>
    <td data-l="Account"><select data-k="uid"><option value="">—</option>${D.users.map(u => `<option value="${esc(u.id)}" ${u.id === t.uid ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}</select></td>
    <td data-l="Colors"><input data-k="color" type="color" value="${esc(teamColor(t))}" style="width:46px;padding:2px" title="Main color"><input data-k="color2" type="color" value="${esc(teamColor2(t))}" style="width:46px;padding:2px;margin-left:4px" title="Second color (lettering and stripe)"></td>
    ${['ovr', 'off', 'def'].map(k => `<td data-l="${k.toUpperCase()}"><input data-k="${k}" type="number" inputmode="numeric" min="40" max="99" value="${t[k] ?? ''}" style="width:62px"></td>`).join('')}
    <td data-l=""><button class="sm danger" data-delteam="${esc(t.id)}">✕ Remove</button></td></tr>`;
}
// ---------- Season awards: voting status, live review (winners built from the ballots) and every entry ----------
function votingLine() {
  const lg = L(), s = lg.season, A = lg.awards || {}, ballots = D.ballots.filter(b => b.season === s), coaches = D.users.filter(u => u.teamId);
  const missing = coaches.filter(u => !ballots.some(b => b.uid === u.id)).map(u => u.name).sort();
  return `<p style="margin:8px 0 4px">Voting is <b>${A.open ? 'OPEN' : 'CLOSED'}</b> · ${ballots.length} of ${coaches.length} coaches have voted <button class="sm ghost" data-act="awardsToggle">${A.open ? 'Close voting now' : 'Open voting now'}</button></p>
    ${missing.length && A.open ? `<p class="muted small" style="margin:0">Still waiting on: ${esc(missing.join(', '))}</p>` : ''}`;
}
function awardsReview(editable) {
  const lg = L(), s = lg.season, ballots = D.ballots.filter(b => b.season === s), T = tallyAwards(s, ballots);
  const games = awardGames(s), coaches = awardCoaches(), conf = t => t.conf === lg.conference;
  const pickField = (c, L0) => {
    const k = c.key;
    if (c.type === 'player') return `<div class="row" style="margin:6px 0 0"><input data-rv="${k}" data-rvf="name" value="${esc(L0?.winner || '')}" placeholder="Winner's name" style="flex:1;min-width:140px"><select data-rv="${k}" data-rvf="team">${teamOpts(L0?.team || '', 'Team')}</select></div>`;
    if (c.type === 'team') return `<select data-rv="${k}" style="margin-top:6px">${teamOpts(L0?.team || '', 'No award', conf)}</select>`;
    if (c.type === 'game') return `<select data-rv="${k}" style="margin-top:6px"><option value="">No award</option>${games.map(g => `<option value="${esc(g.id)}" ${L0?.gameId === g.id ? 'selected' : ''}>${esc(awardGameLabel(g))}</option>`).join('')}</select>`;
    return `<select data-rv="${k}" style="margin-top:6px"><option value="">No award</option>${coaches.map(x => `<option ${L0?.winner === x ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`;
  };
  const abbr = id => id ? esc(team(id).abbr || team(id).name) : '';
  const rows = T.map(c => {
    const L0 = c.tie ? null : c.leaders[0];
    const status = !c.groups.length ? '<span class="muted">No votes</span>' : c.tie ? `<b style="color:var(--gold)">Tie</b> · ${c.leaders.map(l => esc(l.winner)).join(' / ')} (${c.leaders[0].votes} each)${editable ? ' — you and the admin decide; pick the winner below' : ' — you and the admin decide when you finalize'}` : `<b>${esc(L0.winner)}</b>${c.type === 'player' || c.type === 'coach' ? ` <span class="muted">${abbr(L0.team)}</span>` : ''} · ${L0.votes} vote${L0.votes === 1 ? '' : 's'}`;
    const breakdown = c.groups.map(g => `<li>${esc(g.winner)}${c.type === 'player' || c.type === 'coach' ? ` <span class="muted">${abbr(g.team)}</span>` : ''}${g.detail ? ` <span class="muted">(${esc(g.detail)})</span>` : ''} — <b>${g.votes}</b> <span class="muted">· ${esc(g.voters.join(', '))}</span>
      ${g.spellings?.length ? `<div class="muted">Also typed: ${esc(g.spellings.join(', '))}</div>` : ''}${g.teamsSplit ? `<div style="color:var(--gold)">Team picks differ: ${g.teamsSplit.map(abbr).join(', ')}</div>` : ''}</li>`).join('');
    return `<div class="awrev" data-revcat="${c.key}"><div class="row spread" style="margin:0"><b>${c.key === 'coty' ? '🏅 ' : ''}${esc(c.label)}</b></div><div class="small">${status}</div>
      ${c.groups.length ? `<details class="small"><summary class="muted">All entries (${c.groups.reduce((n, g) => n + g.votes, 0)})</summary><ul class="clean" style="margin:4px 0 0">${breakdown}</ul></details>` : ''}
      ${editable ? pickField(c, L0) : ''}</div>`;
  }).join('');
  return `<div class="card"><h3 style="margin-top:0">${editable ? 'Award winners' : 'Live results'} <span class="muted small">(only you can see this)</span></h3>
    <p class="muted small" style="margin-top:0">${editable ? 'Built from the ballots. Similar spellings of the same player are counted together; open “All entries” to check them. Fix any name, break ties or set “No award”, then finalize.' : 'Similar spellings of the same player are grouped together. You confirm the final winners on the This Week tab when you finalize the season.'}</p>${rows}</div>`;
}
function ballotList() {
  const s = L().season, ballots = D.ballots.filter(b => b.season === s).sort((a, b) => (a.coach || '').localeCompare(b.coach || ''));
  if (!ballots.length) return '';
  const show = (d, v) => !v ? '<span class="muted">–</span>' : d.type === 'player' ? `${esc(v.name)} <span class="muted">${esc(team(v.team).abbr || '')}</span>` : d.type === 'team' ? esc(team(v).abbr || team(v).name) : d.type === 'game' ? (() => { const g = D.games.find(x => x.id === v); return g ? esc(awardGameLabel(g)) : esc(v); })() : esc(v);
  return `<details class="card" data-keepopen="ballots" ${ST.open?.ballots ? 'open' : ''}><summary><b>Every ballot</b> <span class="muted small">${ballots.length}</span></summary>
    ${ballots.map(b => `<div class="awrev"><b>${esc(b.coach)}</b> <span class="muted small">${fmtTime(b.ts)}</span><div class="small">${AWARD_DEFS.map(d => `<div><span class="muted">${esc(d.label)}:</span> ${show(d, b.picks?.[d.key])}</div>`).join('')}</div></div>`).join('')}</details>`;
}
// Final winners from the review form. Returns null (after an alert) if something needs fixing.
function readReview() {
  const s = L().season, T = tallyAwards(s, D.ballots.filter(b => b.season === s)), out = [];
  for (const c of T) {
    const el = k => $(`[data-rv="${c.key}"]${k ? `[data-rvf="${k}"]` : ''}`); if (!el(c.type === 'player' ? 'name' : '')) continue;
    if (c.type === 'player') {
      const name = el('name').value.trim(), tm = el('team').value; if (!name) continue; if (!tm) { alert(`Pick a team for the ${c.label} winner.`); return null; }
      const g = c.groups.find(g => sameName(g.winner, name)); out.push({ award: c.label, winner: name, team: tm, votes: g ? g.votes : 0 });
    } else {
      const v = el('').value; if (!v) continue;
      if (c.type === 'team') out.push({ award: c.label, winner: team(v).name, team: v, votes: c.groups.find(g => g.team === v)?.votes || 0 });
      else if (c.type === 'game') { const g = D.games.find(x => x.id === v); out.push({ award: c.label, winner: `${team(g.away).abbr || team(g.away).name} @ ${team(g.home).abbr || team(g.home).name}`, team: '', gameId: v, votes: c.groups.find(x => x.gameId === v)?.votes || 0 }); }
      else { const grp = c.groups.find(x => x.winner === v), tm = grp?.team || (D.teams.find(t => (t.coach || '').trim() === v) || {}).id || ''; out.push({ award: c.label, winner: v, team: tm, votes: grp?.votes || 0 }); }
    }
  }
  return out;
}

/* ---------- actions ---------- */
// The title game goes up as soon as both division winners are known (see earlyCcg in core).
async function earlyCcgMsg() {
  try { const g = await postEarlyCcg(); return g ? `🏆 Title game set: ${team(g.away).name} vs ${team(g.home).name} — posted with lines for championship week, betting open now.` : ''; } catch (e) { console.warn(e); return ''; }
}
// Win totals follow game locks: a team playing a locked game has its win total pulled (set to null, which the database
// rules also refuse); unlocking puts a fresh price back up.
async function syncWinLocks() {
  const lg = L(), W = lg.winTotals; if (lg.phase !== PHASES.REG || !W || W.season !== lg.season || !W.odds) return;
  const fresh = winTotalsSnapshot().odds, patch = {};
  // Only touch teams whose lock state changed; everyone else keeps the price already posted.
  Object.keys(fresh).forEach(id => { const lk = winsLockedTeam(id); if (lk && W.odds[id] != null) patch[id] = null; else if (!lk && W.odds[id] == null && fresh[id]) patch[id] = fresh[id]; });
  if (Object.keys(patch).length) await put('meta', 'league', { winTotals: { ...W, odds: { ...W.odds, ...patch } } });
}
// This Week (regular season): where the League Title game stands. It posts itself once both division winners clinch;
// the button covers the case where that hasn't happened yet on this device.
function titleCard() {
  const lg = L(), s = lg.season, c = D.games.find(g => g.season === s && g.type === 'ccg');
  if (tiered(s)) return '';   // tiered seasons have no single title game: conference titles are set when the regular season ends
  const nm = id => esc(team(id).name);
  if (c) return `<div class="card"><b>🏆 League Title game is posted:</b> ${nm(c.away)} vs ${nm(c.home)}. Betting on it is open; League Champion futures are closed.</div>`;
  const e = earlyCcg();
  if (e) return `<div class="card"><b>🏆 Both division winners have clinched:</b> ${nm(e.away)} vs ${nm(e.home)}. <button class="gold sm" data-act="postEarly">Post the League Title game now</button></div>`;
  const alive = divisions(s).map(d => { const r = raceSim(d, {}, s); if (!r || !r.teams) return ''; const cl = r.teams.find(t => t.status === 'clinched'); return `${esc(d)}: ${cl ? nm(cl.id) + ' (clinched)' : r.teams.filter(t => t.status === 'alive').map(t => esc(team(t.id).abbr || team(t.id).name)).join(' or ') + ' still alive'}`; }).filter(Boolean);
  const one = divisions(s).length <= 1 && !divisions(s)[0];
  return `<div class="card"><span class="muted small">🏆 The League Title game posts itself (with betting open) as soon as ${one ? 'the top two spots are clinched' : 'both division winners clinch'}.${alive.filter(Boolean).length ? ` Still alive: ${alive.filter(Boolean).join(' · ').replace(/^: /, '')}` : ''}</span></div>`;
}
// Relief top-ups at an advance that opens betting. Waits a moment so the bets just graded are in D.wagers.
async function giveRelief() {
  await new Promise(r => setTimeout(r, 400));
  const R = reliefPatch(); if (!R) return '';
  await put('meta', 'league', R.patch);
  return `${R.given.join(', ')} ${R.given.length === 1 ? 'was' : 'were'} out of Crackers and got 25 relief Crackers.`;
}
const ACT = {
  async saveAccVals(t) {
    const v = {}; ACCOLADES.forEach(a => { const el = $(`[data-accv="${a.k}"]`), x = el ? Math.max(0, Math.round(+el.value || 0)) : a.v; v[a.k] = t.dataset.clear || x === a.v ? null : x; });
    await put('meta', 'league', { accVals: v }); queueAccSnap(); flash('Accolade values saved.');
  },
  async saveArtifacts(t) {
    const se = +($('#artSeason')?.value || (nextKey() > L().season ? nextKey() : L().season)), all = { ...(L().artifacts || {}) };
    if (t.dataset.clear) { all[se] = null; await put('meta', 'league', { artifacts: all }); return flash('Back to the default artifact set.'); }
    const v = sel => ($(sel)?.value || '').trim();
    const list = ARTIFACT_TIERS.map((_, k) => ({ i: v(`[data-ai="${k}"]`), n: v(`[data-an="${k}"]`), d: v(`[data-ad="${k}"]`) }));
    const title = v('#artTitle'), tag = v('#artTag');
    all[se] = !title && !tag && list.every(x => !x.i && !x.n && !x.d) ? null : { title, tag, list };   // null = back to the default names (a merge save can't drop a key)
    await put('meta', 'league', { artifacts: all }); queueAccSnap(); flash(`Season ${seasonNum(se)} pass saved.`);
  },
  runBooks() { ST.booksAt = Date.now(); stay(); },
  booksChart(t) { ST.booksChart = t.dataset.c; stay(); },
  useReport(t) {   // copy Discord-reported scores into the score boxes; saving still goes through Save scores / Next
    const gs = t.dataset.g === '*' ? D.games.filter(g => !played(g) && hasReport(g) && $(`[data-sc="${g.id}"]`)) : [D.games.find(g => g.id === t.dataset.g)].filter(g => g && hasReport(g));
    gs.forEach(g => { const r = g.reported, a = $(`[data-sc="${g.id}"][data-side="away"]`), h = $(`[data-sc="${g.id}"][data-side="home"]`), f = $(`[data-ff="${g.id}"]`);
      if (r.ff) { if (f) { f.value = r.ff; f.closest('details')?.setAttribute('open', ''); } if (a) a.value = ''; if (h) h.value = ''; }
      else { if (a) a.value = r.a; if (h) h.value = r.h; if (f) f.value = ''; } });
    try { if (ST.step === 1) collectScores(); } catch (e) { /* a tie is caught again on save */ }   // keep them if the page redraws
    flash(gs.length ? `Filled in ${gs.length} reported score${gs.length === 1 ? '' : 's'}. Check ${gs.length === 1 ? 'it' : 'them'}, then save.` : 'Nothing to fill in.');
  },
  // One tap: save the Discord-reported score(s) as final, grade their bets and re-price the board, like Save scores.
  async confirmReport(t) {
    const gs = (t.dataset.g === '*' ? D.games.filter(g => !played(g) && hasReport(g)) : [D.games.find(g => g.id === t.dataset.g)]).filter(g => g && !played(g) && hasReport(g));
    if (!gs.length) return flash('Nothing to confirm.');
    const txt = g => { const r = g.reported; return r.ff ? `${team(g[r.ff]).abbr} force win over ${team(g[r.ff === 'home' ? 'away' : 'home']).abbr}` : `${team(g.away).abbr} ${r.a}, ${team(g.home).abbr} ${r.h}`; };
    const bad = gs.find(g => !g.reported.ff && +g.reported.a === +g.reported.h); if (bad) return flash(`${txt(bad)} is a tie. Fix it with Edit.`);
    if (!confirm(`Save as final?\n\n${gs.map(txt).join('\n')}\n\nThis locks ${gs.length === 1 ? 'the game' : 'these games'} and grades the bets.`)) return;
    try { if (ST.step === 1) collectScores(); } catch (e) { }
    const dr = draft();
    const ops = gs.map(g => { const r = g.reported, nt = $(`[data-gnote="${g.id}"]`)?.value.trim().slice(0, 500), base = { homeCoach: team(g.home).coach || 'CPU', awayCoach: team(g.away).coach || 'CPU', playedAt: g.playedAt || Date.now(), reported: null, ...(nt ? { gameNotes: nt } : {}) };
      dr.scores[g.id] = r.ff ? { a: '', h: '', ff: r.ff } : { a: String(r.a), h: String(r.h), ff: '' };
      return { op: 'set', col: 'games', id: g.id, data: r.ff ? { ...base, forfeit: true, awayScore: r.ff === 'away' ? 1 : 0, homeScore: r.ff === 'home' ? 1 : 0 } : { ...base, forfeit: false, awayScore: +r.a, homeScore: +r.h } }; });
    await batch(ops); await batch(settleOps(ops.map(o => o.id))); await refreshBooks();
    flash(`Saved ${gs.map(txt).join(' · ')}. Bets graded and the board re-priced.`);
  },
  // Clearing an inbox item hides it until it changes (a reported score's ✕ dismisses the report itself, as before).
  async inboxHide(t) { await saveInboxHide([t.dataset.k]); },
  async inboxClear() { await saveInboxHide(inboxShown().shown.map(x => x.k)); flash('Inbox cleared. Anything new or changed shows up again.'); },
  async inboxRestore() { await batch([{ op: 'update', col: 'meta', id: 'league', data: { inboxHide: {} } }]); D.league.inboxHide = {}; refreshInbox(); },
  async dropReport(t) { try { if (ST.step === 1) collectScores(); } catch (e) { } await batch([{ op: 'set', col: 'games', id: t.dataset.g, data: { reported: null } }]); flash('Report dismissed.'); },
  async gameLock(t) { const g = D.games.find(x => x.id === t.dataset.g); if (!g) return; const lock = !g.locked;   // decide before saving: the live copy may or may not have updated by the time the save returns
    await batch([{ op: 'set', col: 'games', id: g.id, data: { locked: lock } }]); await syncWinLocks(); flash(`${team(g.away).abbr} @ ${team(g.home).abbr}: bets ${lock ? 'locked' : 'unlocked'}.`); },
  async lockWeek() { const lg = L(), gs = D.games.filter(g => g.season === lg.season && g.week === lg.week && !played(g) && !g.locked); if (!gs.length) return flash('Every game this week is already locked or final.');
    await batch(gs.map(g => ({ op: 'set', col: 'games', id: g.id, data: { locked: true } }))); await syncWinLocks(); flash(`Locked bets on ${gs.length} ${wkName(lg.week)} game${gs.length === 1 ? '' : 's'} (and those teams' win totals). Other weeks stay open.`); },
  async toggleBet() { const open = !L().bettingOpen; await put('meta', 'league', { bettingOpen: open }); flash('Betting ' + (open ? 'opened' : 'locked') + '.'); },
  async saveScores() {
    const games = D.games.filter(g => g.season === L().season && g.week === L().week);
    const r = await saveScoresAndSettle(games); flash(`Saved ${r.saved} score${r.saved === 1 ? '' : 's'}; those games are locked and their wagers graded.`);
  },
  async savePrePollText(t) {
    const s = +t.dataset.s, w = +t.dataset.w, bad = [], arr = [], seen = {};
    ($('#ppText').value || '').split('\n').map(l => l.trim()).filter(Boolean).forEach((l, i) => {
      const m = l.match(/^#?\s*(\d+)[.):\-\s]+(.+)$/), r = m ? +m[1] : i + 1, name = (m ? m[2] : l).replace(/\s*\(\d+\s*[-–]\s*\d+\)\s*$/, '').trim(), id = matchSchool(name);
      if (!id) return bad.push(`can't find "${name}"`); if (!(r >= 1 && r <= 25)) return bad.push(`${name}: rank must be 1–25`);
      if (seen[r]) return bad.push(`two teams at #${r}`); if (arr.some(x => x.id === id)) return bad.push(`${team(id).name} is listed twice`); seen[r] = 1; arr.push({ id, r }); });
    if (!arr.length) return flash('Paste the poll first.'); if (bad.length) return alert('Fix these first:\n' + bad.join('\n'));
    arr.sort((a, b) => a.r - b.r);
    if (!confirm(`Save this preseason Top 25 for ${SN(s)}?\n\n${arr.map(x => `${x.r}. ${team(x.id).name}`).join('\n')}`)) return;
    await put('meta', 'league', { polls: { [pollKey(w, s)]: arr } }); flash(`Preseason Top 25 saved for ${SN(s)} (${arr.length} teams).`);
  },
  async savePrePoll() {
    const s = psKey(), sg = D.games.filter(g => g.season === s), first = sg.length ? Math.min(...sg.map(g => g.week)) : 0, arr = readPoll();
    await put('meta', 'league', { polls: { [pollKey(first, s)]: arr } }); flash(`Preseason Top 25 saved for ${SN(s)} (${arr.length} ranked teams).`);
  },
  async savePoll() { const arr = readPoll(); await put('meta', 'league', { polls: { [pollKey(pollWk())]: arr } }); flash(`Top 25 saved for ${wkName(pollWk())} (${arr.length} ranked teams).`); },
  async clearPoll() { if (!confirm('Clear every ranking for this week?')) return; await put('meta', 'league', { polls: { [pollKey(pollWk())]: [] } }); flash(`Top 25 cleared for ${wkName(pollWk())}.`); },
  async wizSave() {
    collectScores(); const ops = draftScoreOps(); await batch(ops); await batch(settleOps(ops.map(o => o.id)));
    await refreshBooks();
    flash(`Saved ${ops.length} score${ops.length === 1 ? '' : 's'}. Those games are locked, their bets graded, and every line, title odd and win total re-priced.`);
  },
  wizNext() {
    const dr = draft();
    if (ST.step === 1) { collectScores(); ST.desk = dr.desk.on ? 'yes' : ST.desk; }
    else if (ST.step === 2) { dr.poll = readPoll(); dr.desk = { on: ST.desk === 'yes', text: ($('#deskText')?.value || '').trim() }; }
    ST.step = Math.min(3, ST.step + 1); render(); window.scrollTo(0, 0);
  },
  wizBack() {
    const dr = draft();
    if (ST.step === 2) { try { dr.poll = readPoll(); } catch (e) { /* keep old */ } dr.desk = { on: ST.desk === 'yes', text: ($('#deskText')?.value || '').trim() }; }
    ST.step = Math.max(1, ST.step - 1); render(); window.scrollTo(0, 0);
  },
  async wizAddGame() {
    const dr = draft(); try { dr.poll = readPoll(); } catch (e) { /* ignore */ } dr.desk = { on: ST.desk === 'yes', text: ($('#deskText')?.value || '').trim() };
    const h = $('#wH').value, a = $('#wA').value; if (!h || !a || h === a) return alert('Pick two different teams.');
    const g = { season: L().season, week: L().week + 1, type: 'reg', home: h, away: a, neutral: false, homeScore: null, awayScore: null };
    await put('games', newId(), g, false); await refreshBooks(); render();
  },
  async wizConfirm() {
    const lg = L(), W = lg.week, last = W >= lg.finalWeek, dr = draft();
    const ops = draftScoreOps(); await batch(ops); await batch(settleOps(ops.map(o => o.id)));
    const desk = dr.desk.on && dr.desk.text ? { show: true, text: dr.desk.text, ...deskSig() } : { show: false, text: '' };
    if (dr.poll && pollChanged(dr.poll, W)) await put('meta', 'league', { polls: { [pollKey(W + 1)]: dr.poll } });
    const early = last && D.games.find(g => g.season === lg.season && g.type === 'ccg');
    // Player of the Week voting (last week's players) closes with this advance: freeze the winner.
    await freezePotw();
    await finalizeChecked(lg.season);
    if (last) {
      // If the title game was posted early, championship week goes live now: betting stays open and voting opens.
      await put('meta', 'league', { week: W + 1, advancedAt: Date.now(), advExt: 0, phase: PHASES.CCG, bettingOpen: !!early, desk, futures: { ...(lg.futures || {}), open: false }, tierFutures: { ...(lg.tierFutures || {}), open: false }, winTotals: { season: 0, odds: {} }, awards: early ? { open: true, season: lg.season, categories: [], results: [] } : { open: false, season: lg.season, categories: lg.awards?.season === lg.season ? (lg.awards.categories || []) : [] } });
      await batch(settleOps([]));
      if (early) { await batch(lineOps(W + 1)); dr.relief = await giveRelief(); }
    } else {
      const gotwG = gotwTally(lg.season, W + 1, { includeOpen: true }).game;
      await put('meta', 'league', { week: W + 1, advancedAt: Date.now(), advExt: 0, bettingOpen: true, desk, gotw: { season: lg.season, week: W + 1, gameId: gotwG ? gotwG.id : '' } });
      await batch(lineOps(W + 1));
      dr.relief = await giveRelief();
      dr.ccg = await earlyCcgMsg();
    }
    const settled = D.wagers.filter(w => w.settledAt && Date.now() - w.settledAt < 60000).length;
    ST.draft = null; ST.step = 1; ST.desk = 'no';
    ST.done = `<div class="card banner"><h2>✅ ${last ? 'Regular season complete' : `${wkName(W + 1)} is live`}</h2><ul class="clean">
      <li>${ops.length} result${ops.length === 1 ? '' : 's'} saved; ${settled} bet${settled === 1 ? '' : 's'} graded and paid.</li>
      ${last ? `<li>Win totals settled and League Champion futures closed.</li>${early ? '<li>🏆 Championship week is live: the title game was already posted, betting stays open and awards voting is open.</li>' : ''}` : `<li>Lines posted for every upcoming game; betting is open for ${wkName(W + 1)}.</li><li>Standings, odds, power rankings and storylines are updated.</li>`}${dr.ccg ? `<li>${esc(dr.ccg)}</li>` : ''}
      ${dr.poll && pollChanged(dr.poll, W) ? `<li>Top 25 updated (${dr.poll.length} ranked teams).</li>` : '<li>Top 25 carried over.</li>'}
      <li>${desk.show ? "Commissioner's Desk note posted." : "Commissioner's Desk cleared."}</li>${dr.relief ? `<li>🪙 ${esc(dr.relief)}</li>` : ''}</ul>
      <div class="row" style="margin-top:10px"><a class="btn" style="padding:8px 14px;border-radius:8px" href="index.html" target="_blank">View the site</a><button class="gold" data-act="wizDone">${last ? (early ? 'Go to championship week →' : 'Set up the championship →') : `Start ${wkName(W + 1)} →`}</button></div></div>`;
    render(); window.scrollTo(0, 0);
  },
  async postEarly() {
    if (!earlyCcg()) return flash(D.games.some(g => g.season === L().season && g.type === 'ccg') ? 'The League Title game is already posted.' : 'Not posted: both division winners have to be clinched first.');
    try { const g = await postEarlyCcg(); flash(g ? `🏆 Posted: ${team(g.away).name} vs ${team(g.home).name}. Betting on it is open now.` : 'Not posted.'); }
    catch (e) { flash('Could not post the title game: ' + (e.message || e)); }
  },
  wizDone() { ST.done = null; ST.step = 1; render(); },
  async advanceWeek() {
    const lg = L(), W = lg.week, games = D.games.filter(g => g.season === lg.season && g.week === W);
    const poll = $$('[data-poll]').length ? readPoll() : null;
    const { missing } = readScores(games);
    if (missing.length && !confirm(`${missing.length} game(s) have no score. Advance anyway? Wagers on them stay open.`)) return;
    await saveScoresAndSettle(games);
    const desk = deskValue();
    // Player of the Week voting (last week's players) closes here too, and coach-checked ratings become final.
    await freezePotw();
    await finalizeChecked(lg.season);
    if (W >= lg.finalWeek) {
      const early = D.games.find(g => g.season === lg.season && g.type === 'ccg');
      if (poll && pollChanged(poll, W)) await put('meta', 'league', { polls: { [pollKey(W + 1)]: poll } });
      await put('meta', 'league', { week: W + 1, advancedAt: Date.now(), advExt: 0, phase: PHASES.CCG, bettingOpen: !!early, desk, futures: { ...(lg.futures || {}), open: false }, tierFutures: { ...(lg.tierFutures || {}), open: false }, winTotals: { season: 0, odds: {} }, awards: early ? { open: true, season: lg.season, categories: [], results: [] } : { open: false, season: lg.season, categories: lg.awards?.season === lg.season ? (lg.awards.categories || []) : [] } });
      await batch(settleOps([]));
      if (early) { await batch(lineOps(W + 1)); const rel = await giveRelief(); ST.desk = 'no'; flash('Regular season complete. Championship week is live: the title game was already posted, betting stays open and awards voting is open.' + (rel ? ' ' + rel : '')); }
      else { ST.desk = 'no'; flash('Regular season complete. Win-total bets are settled. Set up the championship game and awards ballot below.'); }
    } else {
      if (poll && pollChanged(poll, W)) await put('meta', 'league', { polls: { [pollKey(W + 1)]: poll } });
      await put('meta', 'league', { week: W + 1, advancedAt: Date.now(), advExt: 0, bettingOpen: true, desk });
      await batch(lineOps(W + 1));
      const rel = await giveRelief(), cc = await earlyCcgMsg();
      ST.desk = 'no'; flash(`Advanced to ${wkName(W + 1)}. Lines posted, betting open, odds and power rankings updated.${rel ? ' ' + rel : ''}${cc ? ' ' + cc : ''}`);
    }
  },
  async openCcg() {
    const lg = L(), h = $('#ccgH').value, a = $('#ccgA').value, wk = +$('#ccgW').value;
    if (!h || !a || h === a) return alert('Pick two different teams for the championship game.');
    const id = `g${lg.season}_ccg`;
    await put('games', id, { season: lg.season, week: wk, type: 'ccg', home: h, away: a, neutral: $('#ccgN').checked, homeScore: null, awayScore: null }, false);
    await batch(lineOps(wk));
    await put('meta', 'league', { week: wk, bettingOpen: true, desk: deskValue(), awards: { open: true, season: lg.season, categories: [], results: [] } });
    const rel = await giveRelief();
    ST.desk = 'no'; flash('Championship week is live: game posted with lines, betting open, awards voting open.' + (rel ? ' ' + rel : ''));
  },
  async finishCcg() {
    const lg = L(), ccg = D.games.find(g => g.season === lg.season && g.type === 'ccg');
    const games = D.games.filter(g => g.season === lg.season && g.week === ccg.week);
    const { missing } = readScores(games);
    if (missing.find(g => g.id === ccg.id)) return alert('Enter the championship score first.');
    await saveScoresAndSettle(games);
    const fin = D.games.find(g => g.id === ccg.id);
    await batch(settleFuturesOps(lg.season, +fin.homeScore > +fin.awayScore ? fin.home : fin.away));
    await freezePotw();
    await finalizeChecked(lg.season);
    await put('meta', 'league', { phase: PHASES.POST, week: ccg.week + 1, bettingOpen: false, desk: deskValue() });
    try { await loadBallots(true); } catch (e) { }
    ST.desk = 'no'; flash('Champion crowned. Awards voting stays open through bowl season; finalize the season when you\'re ready.');
  },
  async addBowl() {
    const h = $('#pH').value, a = $('#pA').value; if (!h || !a || h === a) return alert('Pick two teams.');
    await put('games', newId(), { season: L().season, week: +$('#pW').value, type: 'bowl', home: h, away: a, neutral: true, note: $('#pNote').value, homeScore: null, awayScore: null }, false);
    render();
  },
  // Postseason betting: price every unplayed postseason game and open the book.
  async postBowlLines() {
    const lg = L(), post = D.games.filter(g => g.season === lg.season && (g.type === 'bowl' || g.type === 'cfp') && !played(g));
    if (!post.length) return flash('Add a bowl or playoff game first.');
    const wk = Math.min(...post.map(g => g.week));
    await batch(boardOps(wk));
    await put('meta', 'league', { bettingOpen: true });
    flash(`Lines posted for ${post.length} bowl/playoff game${post.length === 1 ? '' : 's'}. Betting is open.`);
  },
  async saveBowls() {
    const lg = L(), post = D.games.filter(g => g.season === lg.season && g.type === 'bowl');
    await saveScoresAndSettle(post);
    await batch(parlayOps());
    flash('Bowl Season scores saved and bets settled.');
  },
  // Cosmetic: flips the header to Preseason and (through the advance key) sends the league a notification.
  async toPreseason(t) {
    const back = !!(t && t.dataset && t.dataset.back);
    if (!back && !confirm('Move the league to the Preseason? Everyone with notifications on gets an alert.')) return;
    await put('meta', 'league', { pre: !back });
    flash(back ? 'Back to the Postseason.' : 'The league is in the Preseason. Notification on its way.');
  },
  async finalize() {
    const lg = L(), s = lg.season;
    await freezePotw();   // the title week's Player of the Week vote ran through the Postseason
    const post = D.games.filter(g => g.season === s && (g.type === 'bowl' || g.type === 'cfp'));
    await saveScoresAndSettle(post);
    const ccg = D.games.find(g => g.season === s && g.type === 'ccg' && played(g));
    const aw = readReview(); if (aw === null) return;
    const H = { season: s, notes: $('#sNotes').value.trim(), awards: aw };
    if (ccg) {
      const hw = +ccg.homeScore > +ccg.awayScore, w = hw ? 'home' : 'away', l = hw ? 'away' : 'home';
      Object.assign(H, { champTeam: ccg[w], champCoach: ccg[w + 'Coach'] || team(ccg[w]).coach || 'CPU', champScore: +ccg[w + 'Score'], runnerTeam: ccg[l], runnerCoach: ccg[l + 'Coach'] || team(ccg[l]).coach || 'CPU', runnerScore: +ccg[l + 'Score'] });
    }
    // Tiered seasons: the league champion and the Tier Champions come from the postseason rules.
    if (tiered(s)) {
      const oc = seasonOutcome(s), nat = D.games.find(g => g.season === s && g.type === 'cfp' && +g.round === 4 && played(g));
      if (oc.champ) Object.assign(H, { champTeam: oc.champ.teamId, champCoach: oc.champ.coach, champHow: oc.champ.how });
      if (nat) H.natChamp = +nat.homeScore > +nat.awayScore ? nat.home : nat.away;
      // This season's lineup (team → tier conference), kept for History before promotion and job changes move teams.
      H.confs = Object.fromEntries(leagueTeams(s).map(t => [t.id, t.conf]));
      H.tierChamps = oc.tiers.map(x => ({ t: x.t, conf: x.conf, team: x.teamId, coach: x.coach, how: x.how, confWon: !!x.confWon }));
      H.moves = tierZones(s).map(x => ({ t: x.t, conf: x.conf, up: x.up ? team(x.up).coach : '', down: x.down ? team(x.down).coach : '', upTeam: x.up || '', downTeam: x.down || '', coaches: x.ids.map(id => team(id).coach) }));   // coaches: the tier's final order, for evening out tier sizes
    }
    if (!confirm(`Finalize ${SN(s)}? This closes awards voting, writes ${SN(s)} to History (${aw.length} award${aw.length === 1 ? '' : 's'}) and moves the league to the Postseason.`)) return;
    await put('history', String(s), H, false); queueAccSnap();
    await batch(settleFuturesOps(s, H.champTeam || null));
    if (tiered(s)) await batch(settleTierFuturesOps(s));
    await batch(parlayOps());
    await put('meta', 'league', { phase: PHASES.PRE, pre: false, bettingOpen: false, desk: deskValue(), awards: { ...(lg.awards || {}), open: false, season: s, results: aw } });
    ST.desk = 'no'; ST.tab = 'preseason'; flash(`${SN(s)} is in the books. Set up next season below.`);
  },
  addTeam() {
    let name = $('#newTeam')?.value || '';
    if (name === '__other') name = (prompt('Team name') || '').trim();
    if (!name) return alert('Pick a school first.');
    let id = slug(name); if (D.teams.find(t => t.id === id)) return alert('That team already exists.');
    D.teams.push({ id, name, abbr: lookupAbbr(name) || name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase(), conf: L().tiers ? fbsConf(id) || 'Non-Conf' : L().conference, ...(L().tiers ? { outside: true } : {}), div: '', coach: '', uid: '', color: lookupColor(name) || '#777777', ovr: 75, off: 75, def: 75, _new: true });
    render();
  },

  async saveStadiums() {
    const ops = $$('[data-stad]').map(r => { const t = D.teams.find(x => x.id === r.dataset.stad), v = r.querySelector('input').value.trim();
      return t && (t.stadiumNick || '') !== v ? { op: 'set', col: 'teams', id: t.id, data: { stadiumNick: v || null } } : null; }).filter(Boolean);
    if (!ops.length) return flash('No changes.');
    await batch(ops); flash(`Saved ${ops.length} stadium nickname${ops.length === 1 ? '' : 's'}.`);
  },
  async saveTeams() {
    const snap = alignSnapshot(); if (snap) await put('meta', 'league', { align: snap });   // keep past seasons' divisions before any Div changes
    const ops = [], userOps = {}, conf = $('#psConf').value.trim() || L().conference;
    for (const tr of $$('[data-team]')) {
      const id = tr.dataset.team, v = k => tr.querySelector(`[data-k="${k}"]`).value;
      const uid = v('uid'), u = D.users.find(x => x.id === uid);
      const data = { name: v('name').trim(), abbr: v('abbr').trim().toUpperCase(), conf: v('conf') === '__league' ? conf : v('conf'), div: v('div').trim(), coach: v('coach').trim() || (u ? u.name : ''), uid, color: v('color'), color2: v('color2'), ovr: +v('ovr') || null, off: +v('off') || null, def: +v('def') || null };
      if (!data.name) return alert('Every team needs a name.');
      const orig = progOfId(id);
      if (orig && data.name !== orig.name && hasPast(id) && !confirm(`Rename ${orig.name} to ${data.name}?\n\nThis renames the team in every past season too, so ${orig.name}'s history would show as ${data.name}.\n\nMoving a coach to a new school? Tap Cancel, put ${orig.name}'s name back, and add ${data.name} as its own team.`)) return;
      const ob = tr.querySelector('[data-k="outside"]'); if (ob) data.outside = ob.checked;
      // Merged into the team's doc: its roster, top players, playbooks and nicknames stay as they are.
      ops.push({ op: 'set', col: 'teams', id, data });
      if (uid) userOps[uid] = id;
    }
    // An account linked to a team that isn't in this table keeps its team.
    const shown = new Set($$('[data-team]').map(tr => tr.dataset.team));
    D.users.forEach(u => { if (!userOps[u.id] && u.teamId && !shown.has(u.teamId)) return; const want = userOps[u.id] || ''; if ((u.teamId || '') !== want) ops.push({ op: 'set', col: 'users', id: u.id, data: { teamId: want } }); });
    await batch(ops); dropTeamEdits();
    if (conf !== L().conference) await put('meta', 'league', { conference: conf });
    D.teams.forEach(t => delete t._new); await loadAll(); refreshProfile(); await refreshBooks(); flash('Teams saved. Books re-priced.');
  },
  async splitTeam(t) {
    const old = D.teams.find(x => x.id === t.dataset.id), o = old && progOfId(old.id); if (!old || !o) return;
    const S = L().season, nid = slug(old.name), ex = D.teams.find(x => x.id === nid);
    if (ex && D.games.some(g => g.home === nid || g.away === nid)) return alert(`${old.name} already exists as its own team with games. Fix this one by hand.`);
    if (!confirm(`Split ${old.name} back out of ${o.name}?\n\n${o.name}: its name, colors and every season before ${S}.\n${old.name}: ${old.coach || 'the coach'}, the ${S} schedule, playbook, bets and rankings.`)) return;
    const { id: _i, ...rest } = old, pbNew = {}, pbOld = {};
    Object.entries(old.pb || {}).forEach(([k, v]) => ((+k >= S) ? pbNew : pbOld)[k] = v);
    const swap = v => v === old.id ? nid : v, ops = [];
    ops.push({ op: 'set', col: 'teams', id: nid, data: { ...rest, pb: pbNew }, merge: false });
    ops.push({ op: 'set', col: 'teams', id: old.id, data: { ...rest, name: o.name, abbr: o.abbr || lookupAbbr(o.name) || rest.abbr, color: o.color || rest.color, coach: '', uid: '', conf: 'Former', div: '', pb: pbOld }, merge: false });
    D.games.filter(g => g.season >= S && (g.home === old.id || g.away === old.id)).forEach(g => ops.push({ op: 'set', col: 'games', id: g.id, data: { home: swap(g.home), away: swap(g.away) } }));
    D.wagers.filter(w => w.season >= S).forEach(w => {
      const d = {};
      if (w.team === old.id) d.team = nid;
      if (w.market === 'future' && w.pick === old.id) d.pick = nid;
      if ((w.legs || []).some(l => l.team === old.id || (l.market === 'future' && l.pick === old.id))) d.legs = w.legs.map(l => ({ ...l, ...(l.team === old.id ? { team: nid } : {}), ...(l.market === 'future' && l.pick === old.id ? { pick: nid } : {}) }));
      if (Object.keys(d).length) ops.push({ op: 'set', col: 'wagers', id: w.id, data: d });
    });
    D.users.filter(u => u.teamId === old.id).forEach(u => ops.push({ op: 'set', col: 'users', id: u.id, data: { teamId: nid } }));
    const lg = L(), polls = {}, ren = m => m && Object.fromEntries(Object.entries(m).map(([k, v]) => [swap(k), v]));
    Object.entries(lg.polls || {}).forEach(([k, arr]) => { if (+k.split('_')[0] >= S && (arr || []).some(x => x.id === old.id)) polls[k] = arr.map(x => ({ ...x, id: swap(x.id) })); });
    const lgData = { ...(Object.keys(polls).length ? { polls } : {}) };
    if (lg.align && lg.align[S]) lgData.align = { ...lg.align, [S]: ren(lg.align[S]) };
    if (lg.futures && lg.futures.odds) lgData.futures = { ...lg.futures, odds: ren(lg.futures.odds) };
    if (lg.winTotals && lg.winTotals.odds) lgData.winTotals = { ...lg.winTotals, odds: ren(lg.winTotals.odds) };
    if (Object.keys(lgData).length) ops.push({ op: 'set', col: 'meta', id: 'league', data: lgData });
    await batch(ops); await loadAll(); refreshProfile(); await refreshBooks();
    flash(`Done: ${o.name} has its history back and ${old.name} is its own team.`);
  },
  async setOpener() {
    const v = $('#openerSel').value; if (!v) return alert('Pick a game.');
    await put('meta', 'league', { opener: { season: L().season, gameId: v } }); const g = D.games.find(x => x.id === v); flash(`Season Opener boost is on ${team(g.away).name} @ ${team(g.home).name}.`);
  },
  async togglePicks() {
    const pp = L().prePicks || { season: L().season }, open = !picksOpen();
    await put('meta', 'league', { prePicks: { ...pp, season: L().season, open, ...(open ? {} : { closedAt: Date.now() }) } }); flash(open ? 'Preseason picks reopened.' : 'Preseason picks closed.');
  },
  async dedupeSched() {
    const s = psKey(), extra = schedDupes(D.games.filter(g => g.season === s));
    if (!extra.length || !confirm(`Remove ${extra.length} duplicate game${extra.length === 1 ? '' : 's'}? One copy of each matchup stays.`)) return;
    await batch(extra.map(g => ({ op: 'del', col: 'games', id: g.id }))); flash(`Removed ${extra.length} duplicate game(s).`);
  },
  async addSched() {
    const s = psKey(), a = $('#sgA').value, h = $('#sgH').value;
    if (!a || !h || a === h) return alert('Pick two different teams.');
    await put('games', newId(), { season: s, week: +$('#sgW').value, type: 'reg', home: h, away: a, neutral: $('#sgN').checked, homeScore: null, awayScore: null }, false);
    if (s === L().season) await refreshBooks(); render();
  },
  async bulkSched() {
    const s = psKey(), ops = [], bad = [];
    $('#bulk').value.split('\n').map(x => x.trim()).filter(Boolean).forEach(line => {
      const p = line.split(',').map(x => x.trim()), a = findTeam(p[1]), h = findTeam(p[2]);
      if (p.length < 3 || isNaN(+p[0]) || !a || !h || a === h) { bad.push(line); return; }
      ops.push({ op: 'set', col: 'games', id: newId() + ops.length, data: { season: s, week: +p[0], type: 'reg', home: h.id, away: a.id, neutral: /neutral/i.test(p[3] || ''), homeScore: null, awayScore: null }, merge: false });
    });
    await batch(ops); if (s === L().season) await refreshBooks();
    ST.msg = `Added ${ops.length} game(s).` + (bad.length ? ` Couldn't read: ${bad.join(' | ')} (save new teams first, and check spelling).` : ''); render();
  },
  async publish() {
    syncTeams();   // check the team table as it's shown, saved or not
    const s = psKey(), fw = +$('#psFinal').value, sg = D.games.filter(g => g.season === s), fmt = $('#psFormat').value;
    if (!sg.length) return alert(`Add the ${SN(s)} schedule first.`);
    if (!tiered(s) && fmt === 'div' && leagueTeams().some(t => !t.div)) return alert('Give every conference team a Div (or pick "One conference").');
    if (!tiered(s) && fmt === 'div' && new Set(leagueTeams().map(t => t.div)).size < 2) return alert('Divisions need at least two different Div names (or pick "One conference").');
    if (L().phase !== PHASES.PRE && s !== L().season && !confirm(`${SN(L().season)} hasn't been finalized. Publish ${SN(s)} anyway?`)) return;
    if (!confirm(`Publish ${SN(s)}? This posts preseason odds and opens betting.`)) return;
    // Save the team table as it's shown first: a change marked there but never saved (a team moved into the
    // conference, a new Div or rating) would otherwise be left out of the new season.
    if ($('#teamTbl')) await ACT.saveTeams();
    const first = Math.min(...sg.map(g => g.week));
    // Remember this season's alignment (and the earlier seasons', if never saved) so standings stay right later.
    const align = { ...(alignSnapshot() || L().align || {}), [s]: fmt === 'one' ? { _one: true } : { _one: false, ...Object.fromEntries(leagueTeams().map(t => [t.id, t.div])) } };
    D.league.align = align;
    await put('meta', 'league', { align });
    // A new season starts the player names over: this season's name fixes and every coach's roster (and his game
    // reviews) are filed under it, so past games keep their names and the new season's AI and coaches start fresh.
    const prevS = L().season;
    if (s > prevS) {
      const P = L().pnames || {}, ops = [];
      if (Object.keys(P).length) ops.push({ op: 'update', col: 'meta', id: 'league', data: { pnames: {}, pnamesBy: { ...(L().pnamesBy || {}), [prevS]: P } } });
      // A roster read from screenshots before this season was published (rosterNext) becomes the new season's roster.
      D.teams.forEach(t => { const nx = t.rosterNextS === s && t.rosterNext && Object.keys(t.rosterNext).length ? t.rosterNext : null;
        if (t.roster && Object.keys(t.roster).length || t.rosterRev && Object.keys(t.rosterRev).length || nx)
        ops.push({ op: 'update', col: 'teams', id: t.id, data: { roster: nx || {}, rosterRev: {}, ...(nx ? { rosterNext: {} } : {}), ...(t.roster && Object.keys(t.roster).length ? { rosterBy: { ...(t.rosterBy || {}), [prevS]: t.roster } } : {}) } }); });
      if (ops.length) await batch(ops);
      if (ops.length && D.league.pnames && Object.keys(P).length) { D.league.pnames = {}; D.league.pnamesBy = { ...(L().pnamesBy || {}), [prevS]: P }; }
    }
    await put('meta', 'league', { season: s, finalWeek: fw, week: first, advancedAt: Date.now(), advExt: 0, phase: PHASES.REG, pre: false, bettingOpen: true, desk: deskValue(), awards: { open: false, season: s, categories: [], results: [] }, prePicks: { season: s, open: true, openedAt: Date.now() } });
    await batch(lineOps(first, s));
    ST.desk = 'no'; ST.tab = 'advance'; flash(`${SN(s)} published. ${wkName(first)} lines are posted and preseason odds are live.`);
  },
  async saveGames() {
    const wk = ST.gamesWeek ?? L().week, games = D.games.filter(g => g.season === L().season && g.week === wk);
    const { ops } = readScores(games); await batch(ops);
    const ids = new Set(ops.map(o => o.id)), reg = [];
    D.wagers.filter(w => ids.has(w.gameId) && w.status !== 'void' && w.market !== 'parlay').forEach(w => {
      const g = D.games.find(x => x.id === w.gameId), st = g.forfeit ? 'void' : grade(w, g);
      reg.push({ op: 'set', col: 'wagers', id: w.id, data: { status: st, payout: st === 'won' ? Math.round(profit(w.stake, w.odds) * (w.boost || 1)) : st === 'lost' ? -w.stake : 0, ...(st !== w.status ? { settledAt: Date.now() } : {}) } });
    });
    reg.push(...parlayOps(true));
    await batch(reg); await refreshBooks(); flash(`Saved ${ops.length} score(s); ${reg.length} wager(s) graded; books re-priced.`);
  },
  async addGame() {
    const wk = ST.gamesWeek ?? L().week, h = $('#gH').value, a = $('#gA').value;
    if (!h || !a || h === a) return alert('Pick two different teams.');
    const g = { season: L().season, week: wk, type: $('#gT').value, home: h, away: a, neutral: $('#gN').checked, homeScore: null, awayScore: null }, id = newId();
    await put('games', id, g, false);
    await refreshBooks(); render();
  },
  async saveUsers() {
    const ops = [];
    $$('[data-user]').forEach(tr => {
      const id = tr.dataset.user, v = k => tr.querySelector(`[data-k="${k}"]`).value, u = D.users.find(x => x.id === id);
      const data = { name: v('name').trim(), teamId: v('teamId'), role: v('role') };
      if (id === auth.user.uid && data.role !== 'commish' && !confirm('Remove your own commissioner access?')) data.role = 'commish';
      ops.push({ op: 'set', col: 'users', id, data });
      if (u.teamId && u.teamId !== data.teamId && team(u.teamId).uid === id) ops.push({ op: 'set', col: 'teams', id: u.teamId, data: { uid: '' } });
      if (data.teamId) ops.push({ op: 'set', col: 'teams', id: data.teamId, data: { uid: id, coach: data.name } });
    });
    await batch(ops); refreshProfile(); flash('Accounts saved.');
  },
  async saveAdvAt() {
    const v = $('#advAt').value; if (!v) return alert('Pick the date and time of the last advance.');
    await put('meta', 'league', { advancedAt: new Date(v).getTime() }); flash('Advance clock saved.');
  },
  async saveAdvNext(t) {
    if (t && t.dataset && t.dataset.clear) { await put('meta', 'league', { advNext: 0 }); flash('Next advance is back to 3 days after the last one.'); return; }
    const v = $('#advNext').value; if (!v) return alert('Pick a date.');
    const [y, m, d] = v.split('-').map(Number), ts = new Date(y, m - 1, d, 12).getTime();
    if (ts <= (L().advancedAt || 0)) return alert('Pick a date after the last advance.');
    await put('meta', 'league', { advNext: ts }); flash(`Next advance set for ${fmtAdvance(ts)}.`);
  },
  async advExt(e) {
    const h = +(e?.dataset?.h || 0);
    await put('meta', 'league', { advExt: h }); flash(h ? 'Added a 24-hour extension to this week.' : 'Extension removed.');
  },
  async addOutside() {
    let name = $('#ocTeam').value.trim(); const uid = $('#ocUser').value, u = D.users.find(x => x.id === uid);
    if (name === '__other') name = (prompt('Their team name') || '').trim();
    if (!name) return alert('Enter their team name (e.g. Oregon State).');
    if (!u) return alert('Pick the account to link.');
    const ex = findTeam(name), tr = tiered(L().season);
    if (tr && ex && isUserTeam(ex)) return alert(`${ex.name} already has a coach (${ex.coach}).`);
    if (!tr && ex && ex.conf === L().conference) return alert(`${ex.name} is already a ${L().conference} team. Link it in the table above instead.`);
    const id = ex ? ex.id : slug(name), abbr = ($('#ocAbbr').value.trim() || (ex && ex.abbr) || lookupAbbr(name) || name.replace(/[^A-Za-z]/g, '').slice(0, 4)).toUpperCase();
    const ops = [];
    // Tiered seasons: the team keeps its real conference (even a tier conference) and is marked outside the tiers.
    if (ex) ops.push({ op: 'set', col: 'teams', id, data: { abbr, coach: u.name || '', uid, ...(tr ? { outside: true, conf: ex.conf || fbsConf(id) || 'Non-Conf' } : {}) } });
    else ops.push({ op: 'set', col: 'teams', id, data: { name, abbr, conf: (tr && fbsConf(id)) || 'Non-Conf', div: '', coach: u.name || '', uid, color: lookupColor(name) || '#777777', ovr: null, off: null, def: null, ...(tr ? { outside: true } : {}) }, merge: false });
    if (u.teamId && u.teamId !== id && team(u.teamId).uid === uid) ops.push({ op: 'set', col: 'teams', id: u.teamId, data: { uid: '' } });
    ops.push({ op: 'set', col: 'users', id: uid, data: { teamId: id } });
    await batch(ops); await loadAll(); refreshProfile();
    flash(`${ex ? ex.name : name} is linked to ${u.name}. They can bet now (1,000 Crackers this season).`);
  },
  async repost() { await batch(lineOps(L().week)); flash('Lines re-posted.'); },
  async awardsToggle() { const A = L().awards || {}; await put('meta', 'league', { awards: { ...A, open: !A.open, season: L().season } }); flash('Voting ' + (L().awards.open ? 'opened' : 'closed') + '.'); },

  async liveOn() { try { localStorage.removeItem('oecLiveDismissed'); } catch (e) { /* ignore */ } await put('meta', 'league', { live: { on: true, url: $('#liveUrl').value.trim(), title: $('#liveTitle').value.trim(), since: Date.now() } }); flash('Live pop-up is ON for everyone on the site.'); },
  async liveOff() { await put('meta', 'league', { live: { on: false, url: '', title: '', since: 0 } }); flash('Live pop-up is OFF. (It still appears automatically if the channel is detected live.)'); },
  async vidLink(t) {
    const vid = t.dataset.vid, gid = t.dataset.gid || $(`[data-vidpick="${vid}"]`)?.value;
    if (!gid) return alert('Pick the game first.');
    const g = D.games.find(x => x.id === gid), list = [...new Set([...vidsOfGame(g), vid])];   // adds a part
    const ops = [{ op: 'set', col: 'games', id: gid, data: { video: list } }];
    D.games.filter(x => x.id !== gid && vidsOfGame(x).includes(vid)).forEach(x => { const rest = vidsOfGame(x).filter(v => v !== vid); ops.push({ op: 'set', col: 'games', id: x.id, data: { video: rest.length ? rest : 'none' } }); });
    if ((L().vidIgnore || []).includes(vid)) ops.push({ op: 'set', col: 'meta', id: 'league', data: { vidIgnore: L().vidIgnore.filter(x => x !== vid) } });
    await batch(ops); stay('Broadcast linked.');
  },
  async vidUnlink(t) {
    const g = D.games.find(x => x.id === t.dataset.gid), rest = t.dataset.vid ? vidsOfGame(g).filter(v => v !== t.dataset.vid) : [];
    await put('games', g.id, { video: rest.length ? rest : 'none' }); stay('Unlinked.');
  },
  async vidCpu(t) {
    const vid = t.dataset.vid; let teams = (VIDS.teams || {})[vid] || [];
    if (!teams.length) {   // the title didn't name a team we know: ask which league team it was
      const ab = prompt('Which league team played in this one? (abbreviation, e.g. PUR)'); if (!ab) return;
      const tm = D.teams.find(x => (x.abbr || '').toLowerCase() === ab.trim().toLowerCase() || x.name.toLowerCase() === ab.trim().toLowerCase());
      if (!tm) return alert('No team with that abbreviation.'); teams = [tm.id];
    }
    await put('meta', 'league', { vidCpu: [...cpuList().filter(x => x.v !== vid), { v: vid, t: teams, s: L().season }] }); stay('Filed as a User vs CPU broadcast.');
  },
  async vidCpuUndo(t) { await put('meta', 'league', { vidCpu: cpuList().filter(x => x.v !== t.dataset.vid) }); stay('Back in the "Not linked" list.'); },
  async vidReset() {
    const manual = D.games.filter(g => g.video), hid = (L().vidIgnore || []).length;
    if (!confirm(`Start over on broadcasts?\n\nThis clears your ${manual.length} manual link${manual.length === 1 ? '' : 's'} and ${hid} "not a game" mark${hid === 1 ? '' : 's'}, so every video is matched again automatically from its title and upload date (league and CPU games). Run the League notifications workflow afterward.`)) return;
    await batch([...manual.map(g => ({ op: 'set', col: 'games', id: g.id, data: { video: null } })), { op: 'set', col: 'meta', id: 'league', data: { vidIgnore: [], vidCpu: [] } }]);
    stay('Cleared. Now run the League notifications workflow.');
  },
  async vidRestore(t) { await put('meta', 'league', { vidIgnore: (L().vidIgnore || []).filter(x => x !== t.dataset.vid) }); stay('Back in the "Not linked" list.'); },
  wfilter(t) { ST.wf = t.dataset.f; render(); },
  async setKick(t) {
    const g = D.games.find(x => x.id === t.dataset.g), day = $(`[data-kday="${g.id}"]`)?.value, w = $(`[data-kwin="${g.id}"]`)?.value, clock = $(`[data-kclock="${g.id}"]`)?.value;
    if (!day) return alert('Pick a day first.');
    if (w === 'exact' && !clock) return alert('Pick the exact time, or choose a time of day instead.');
    const time = w === 'exact' ? new Date(`${day}T${clock}:00`).getTime() : windowTs(day, w);
    await batch(kickOps(g, time)); stay(`Kickoff set: ${team(g.away).abbr} @ ${team(g.home).abbr}, ${fmtKick(time)}. Both coaches get a notification.`);
  },
  // A time posted in the Discord Game Times thread (game.kickReq): post it as the kickoff, or dismiss it.
  async postKick(t) {
    const g = D.games.find(x => x.id === t.dataset.g); if (!g?.kickReq?.at) return;
    await batch([...kickOps(g, +g.kickReq.at), { op: 'set', col: 'games', id: g.id, data: { kickReq: null } }]);
    stay(`Kickoff posted: ${team(g.away).abbr} @ ${team(g.home).abbr}, ${fmtKick(+g.kickReq.at)}. Both coaches get a notification.`);
  },
  async bonusGive() {
    const to = $('#bnTo').value, amt = Math.round(+$('#bnAmt').value), why = $('#bnWhy').value.trim();
    if (!to) return alert('Pick a coach, or Everyone.'); if (!(amt > 0 && amt <= 5000)) return alert('Give between 1 and 5,000 Crackers.'); if (!why) return alert('Add the reason. The coach sees it.');
    const s = L().season, name = to === 'all' ? 'everyone' : (D.users.find(u => u.id === to) || {}).name || 'that coach';
    if (!confirm(`Give ${amt.toLocaleString()} Crackers to ${name}?\n\n"${why}"`)) return;
    await put('meta', 'league', { bonuses: { [s]: [...bonusList(s), { id: newId(), to, amt, why: why.slice(0, 120), at: Date.now() }] } });
    flash(`${amt.toLocaleString()} Crackers given to ${name}. They'll get a notification.`); render();
  },
  async bonusDel(t) {
    const s = L().season, x = bonusList(s).find(b => b.id === t.dataset.id); if (!x || !confirm(`Take back the ${x.amt} Crackers ("${x.why}")?`)) return;
    await put('meta', 'league', { bonuses: { [s]: bonusList(s).filter(b => b.id !== x.id) } }); flash('Bonus removed.'); render();
  },
  async crewSet(t) {
    const g = D.games.find(x => x.id === t.dataset.g); if (!g) return;
    const c = {}; document.querySelectorAll(`[data-crew="${CSS.escape(g.id)}"]`).forEach(i => { c[i.dataset.role] = i.value.trim().slice(0, 30); });
    await batch([{ op: 'set', col: 'games', id: g.id, data: { crew: { ...c, at: Date.now() }, boothReq: null } }]);
    stay(CREW_ROLES.some(([k]) => c[k]) ? `Booth saved: ${team(g.away).abbr} @ ${team(g.home).abbr}. It shows on the game page.` : 'Booth cleared.');
  },
  async dropBooth(t) { await batch([{ op: 'set', col: 'games', id: t.dataset.g, data: { boothReq: null } }]); refreshInbox(); },
  async dropKick(t) { await batch([{ op: 'set', col: 'games', id: t.dataset.g, data: { kickReq: null } }]); refreshInbox(); },
  async clearKick(t) {
    const g = D.games.find(x => x.id === t.dataset.g); if (!confirm('Clear the kickoff time for this game?')) return;
    const now = Date.now();
    await batch(D.invites.filter(i => i.gameId === g.id && i.status === 'accepted').map(i => ({ op: 'set', col: 'invites', id: i.id, data: { status: 'cancelled', respondedAt: now } })));
    stay('Kickoff time cleared.');
  },
  async vidIgnore(t) { await put('meta', 'league', { vidIgnore: [...(L().vidIgnore || []), t.dataset.vid].slice(-300) }); stay('Hidden from this list.'); },
  async savePush() {
    await put('meta', 'league', { pushKey: $('#stPush').value.trim() }); flash('Notification key saved.');
  },
  repAdd() {
    const box = $('#repList'); if (box.querySelectorAll('.rep-row').length >= 12) return flash('12 reporters max.');
    const cols = ['#06B6D4', '#84CC16', '#F97316', '#A855F7', '#14B8A6', '#EAB308', '#3B82F6', '#F43F5E'];
    box.insertAdjacentHTML('beforeend', repRow({ id: 'r' + Date.now().toString(36), name: '', handle: '', color: cols[Math.floor(Math.random() * cols.length)], beat: 'news', voice: '' }));
    box.lastElementChild.querySelector('[data-rk="name"]').focus();
  },
  repDel(t) { const row = t.closest('.rep-row'); if (row && $('#repList').querySelectorAll('.rep-row').length > 1) row.remove(); else flash('Keep at least one reporter.'); },
  async repSave() {
    const rows = [...document.querySelectorAll('#repList .rep-row')], seen = new Set(), list = [];
    for (const row of rows) {
      const g = k => row.querySelector(`[data-rk="${k}"]`).value.trim();
      const name = g('name').slice(0, 32), handle = g('handle').replace(/^@+/, '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 20);
      if (!name && !handle) continue;
      if (!name || !handle) return flash('Every reporter needs a name and a handle.');
      if (seen.has(handle.toLowerCase())) return flash(`@${handle} is used twice.`); seen.add(handle.toLowerCase());
      list.push({ id: row.dataset.rid, name, handle, color: g('color') || '#888888', beat: g('beat') || 'news', voice: g('voice').slice(0, 240), ini: g('ini').slice(0, 3), react: row.querySelector('[data-rk="react"]').checked, swears: row.querySelector('[data-rk="swears"]').checked, reach: g('reach') || 'mid', tone: g('tone') || 'playful' });
    }
    if (!list.length) return flash('Add at least one reporter.');
    await put('meta', 'league', { reporters: list }); flash(`Saved ${list.length} reporter${list.length === 1 ? '' : 's'}. The bot uses them from its next tweet.`);
  },
  async repReset() { if (!confirm('Replace your reporters with the starting six?')) return; await put('meta', 'league', { reporters: null }); flash('Back to the starting six.'); },
  async momPub(t) { await put('games', t.dataset.gid, { aiOk: true, aiPubAt: Date.now() }); render(); },
  async momPubAll() {
    const done = MOMS?.games || {}, ids = D.games.filter(g => g.season === L().season && done[g.id]?.clean && done[g.id].ver === 9 && !aiByCommish(g, done[g.id]) && g.aiOk !== false).map(g => g.id);
    if (!ids.length || !confirm(`Publish ${ids.length} write-up${ids.length === 1 ? '' : 's'} that passed every check?`)) return render();
    await batch(ids.map(id => ({ op: 'set', col: 'games', id, data: { aiOk: true, aiPubAt: Date.now() } }))); flash(`Published ${ids.length}.`);
  },
  async pnameDel(t) { if (!confirm('Remove this name fix?')) return render(); await put('meta', 'league', { pnames: { [t.dataset.tid]: { [t.dataset.k]: '' } } }); render(); },
  async momAuto(t) { const on = t.dataset.on === '1'; await put('meta', 'league', { momAuto: on }); flash(on ? 'Games that pass every check now publish on their own. The rest still wait for you.' : 'Every AI write-up now waits for you to publish it.'); },
  async saveStories(t) { await put('meta', 'league', { stories: { on: t.dataset.on === '1' } }); flash(t.dataset.on === '1' ? 'Storylines are on.' : 'Storylines are off. Running ones pause where they are.'); },
  async storyIdea() {
    const text = ($('#storyIdea')?.value || '').trim(); if (!text) return flash('Type a storyline idea first.');
    await put('meta', 'league', { stories: { idea: { id: Date.now().toString(36), text: text.slice(0, 300) } } }); flash('Saved. The next storyline post starts it (regular season only).');
  },
  async storyEdit(t) {
    const r = t.closest('.story-row'), sid = t.dataset.sid, f = k => r.querySelector(`[data-f="${k}"]`)?.value ?? '';
    const title = (r.querySelector('.story-name input')?.value || '').trim().slice(0, 48);
    await put('meta', 'league', { stories: { edit: { [sid]: { at: Date.now(), summary: f('summary').trim().slice(0, 400), plan: f('plan').trim().slice(0, 500), cast: f('cast').split(',').map(x => x.trim()).filter(Boolean).slice(0, 6), ...(title ? { title } : {}) } }, ...(title ? { titles: { [sid]: title } } : {}) } });
    r.querySelectorAll('[data-dirty]').forEach(x => delete x.dataset.dirty); flash('Saved. The bot uses it from its next run.'); loadPushState(true);
  },
  async storyPost(t) {
    const r = t.closest('.story-row'), sid = t.dataset.sid, text = (r.querySelector('[data-f="text"]')?.value || '').trim();
    if (!text) return flash('Type the post first.');
    const finale = !!r.querySelector('[data-f="finale"]')?.checked;
    if (finale && !confirm('Post this as the finale? The storyline ends after it.')) return;
    await put('meta', 'league', { stories: { post: { [sid]: { at: Date.now(), who: r.querySelector('[data-f="who"]').value, text: text.slice(0, 400), finale } } } });
    r.querySelectorAll('[data-dirty]').forEach(x => delete x.dataset.dirty); flash('Queued. It posts on the bot\'s next run, usually within 10 minutes.'); loadPushState(true);
  },
  async storyDrop(t) {
    const del = t.dataset.how === 'delete';
    if (!confirm(del ? 'Delete this storyline and remove its posts from Discord? This can\'t be undone.' : 'End this storyline? No more posts go out; what\'s in Discord stays.')) return;
    await put('meta', 'league', { stories: { drop: { [t.dataset.sid]: { at: Date.now(), how: del ? 'delete' : 'end' } } } });
    flash(del ? 'Queued. The bot deletes it and its posts on its next run.' : 'Queued. It ends on the bot\'s next run.'); loadPushState(true);
  },
  async storyStart(t) {
    const r = t.closest('.story-new'), f = k => (r.querySelector(`[data-f="${k}"]`)?.value || '').trim();
    if (!f('title') || !f('text')) return flash('Give it a name and a first post.');
    const wk = +L().week || 0;
    await put('meta', 'league', { stories: { start: { id: 'm-' + Date.now().toString(36), at: Date.now(), title: f('title').slice(0, 48), who: f('who'), text: f('text').slice(0, 400), cast: f('cast').split(',').map(x => x.trim()).filter(Boolean).slice(0, 6), closeWk: wk + (+f('weeks') || 3) } } });
    r.querySelectorAll('[data-dirty]').forEach(x => delete x.dataset.dirty); r.open = false; flash('Queued. It starts on the bot\'s next run, usually within 10 minutes.'); loadPushState(true);
  },
  async storyTitle(t) {
    const inp = document.querySelector(`input[data-sid="${CSS.escape(t.dataset.sid)}"]`), v = (inp?.value || '').trim();
    if (!v) return flash('Type a name first.');
    await put('meta', 'league', { stories: { titles: { [t.dataset.sid]: v.slice(0, 48) } } });
    flash('Renamed. Its next post uses the new name.');
  },
  async saveTweets(t) { await put('meta', 'league', { tweets: { freq: t.dataset.f } }); flash(t.dataset.f === 'off' ? 'Reporter tweets are off.' : 'Reporter tweets: ' + t.textContent + '.'); },
  async saveDiscord(t) {
    let u = t.dataset.clear ? '' : ($('#stDiscord')?.value || '').trim();
    if (u && !/^https?:\/\//i.test(u)) u = 'https://' + u;
    if (u && !/^https:\/\/(www\.)?(discord\.gg|discord\.com\/invite)\/[\w-]+\/?$/i.test(u)) return flash('That doesn\'t look like a Discord invite link (discord.gg/… or discord.com/invite/…).');
    await put('meta', 'league', { discord: u || null }); flash(u ? 'Discord button is on the site.' : 'Discord button removed.');
  },
  async promoStart() {
    const name = $('#pmName').value.trim() || 'Bet Boost', pct = +$('#pmPct').value, to = ctDayEnd($('#pmEnd').value), from = Date.now();
    if (!to || to <= from) return alert('Pick a last day that is today or later.');
    const promo = { name, mult: 1 + pct / 100, from, to }, tell = $('#pmTell').checked;
    if (!confirm(`Start ${name}?\n\n+${pct}% profit on every game bet through ${promoLast(promo)}, 11:59 PM Central.\n\nPublish the new firestore.rules in Firebase first, or the sportsbook will turn boosted bets down.`)) return;
    await put('meta', 'league', { promo, ...(tell ? { announce: { id: Date.now().toString(36), text: `🎁 ${name}: +${pct}% profit on every game bet through ${promoLast(promo)}. Singles and parlays count!`, ts: Date.now() } } : {}) });
    flash(`${name} is on through ${promoLast(promo)}.${tell ? ' The announcement goes out with the next GitHub run (or tap Send now on This Week).' : ''}`);
  },
  async promoEnd() {
    const p = L().promo; if (!p || !confirm(`End ${p.name} now? Bets that already have the boost keep it.`)) return;
    await put('meta', 'league', { promo: { ...p, to: Date.now() } }); flash(`${p.name} is off. Bets that already had it keep it.`);
  },
  async promoBack() {
    const ops = promoBackOps(); if (!ops.length) return flash('No earlier bets to update.');
    if (!confirm(`Add the +${boostPct(L().promo.mult)}% boost to ${ops.length} game bet${ops.length === 1 ? '' : 's'} placed earlier today? Winners already paid get the difference.`)) return;
    await batch(ops); flash(`Added the boost to ${ops.length} bet${ops.length === 1 ? '' : 's'}.`);
  },
  async announce() {
    const text = $('#annText').value.trim(); if (!text) return alert('Type a message first.');
    if (!confirm(`Send to every coach with notifications on?\n\n“${text}”`)) return;
    await put('meta', 'league', { announce: { id: Date.now().toString(36), text, ts: Date.now() } }); flash('Message saved. It goes out with the next GitHub run, or tap Send now below to send it right away.');
  },
  async saveSettings() {
    await put('meta', 'league', {
      name: $('#stName').value.trim(),
      links: $('#stLinks').value.split('\n').map(s => s.split('|').map(x => x.trim())).filter(p => p[0] && p[1]).map(([label, url]) => ({ label, url }))
    }); flash('Settings saved.');
  },
  async addHist() {
    const s = +$('#hSeason').value; if (!s) return alert('Enter a season.');
    const old = D.history.find(h => h.id === String(s)) || {};
    await put('history', String(s), { ...old, season: s, champTeam: $('#hCT').value, champCoach: $('#hCC').value.trim(), champScore: +$('#hCS').value, runnerTeam: $('#hRT').value, runnerCoach: $('#hRC').value.trim(), runnerScore: +$('#hRS').value, awards: old.awards || [], moments: old.moments || [] }, false);
    flash(`Saved ${SN(s)}.`);
  },
  async saveRatings() {
    const ops = $$('[data-rate]').map(r => { const v = k => +r.querySelector(`[data-k="${k}"]`).value || null; return { op: 'set', col: 'teams', id: r.dataset.rate, data: { ovr: v('ovr'), off: v('off'), def: v('def') } }; });
    if (ops.some(o => [o.data.ovr, o.data.off, o.data.def].some(x => x != null && (x < 40 || x > 99)))) return alert('Ratings should be between 40 and 99.');
    await batch(ops);
    if (L().phase !== PHASES.PRE) await batch(lineOps(L().week));
    flash(`Saved ratings for ${ops.length} teams.${L().phase !== PHASES.PRE ? ' This week\'s lines were re-posted.' : ''}`);
  },
  pbFill(btn) {
    btn.disabled = false; const bad = [], rows = $$('[data-pb]');
    $('#pbBulk').value.split('\n').map(x => x.trim()).filter(Boolean).forEach(line => {
      let name, rest;
      if (line.includes(':')) [name, rest] = [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1)];
      else { const p = line.split(/\t|,/); name = p.shift(); rest = p.join('/'); }
      const [off, def] = rest.split(/\/|\t|,|\s[|·]\s/).map(x => x.trim());
      const n = name.trim().toLowerCase(), t = D.teams.filter(isUserTeam).find(x => [x.coach, x.name, x.abbr].some(v => String(v || '').toLowerCase() === n));
      const r = t && rows.find(x => x.dataset.pb === t.id);
      if (!r || !off) { bad.push(line); return; }
      const set = (k, v) => { const i = r.querySelector(`[data-k="${k}"]`); if (v && !i.disabled) i.value = v; };
      set('off', off); set('def', def);
    });
    $('#pbMsg').textContent = bad.length ? `Couldn't match: ${bad.join(' | ')}` : 'Filled in. Check them, then Save.';
  },
  async savePlaybooks() {
    const ks = String(pbSeason()), ops = [];
    $$('[data-pb]').forEach(r => {
      const t = team(r.dataset.pb), v = k => r.querySelector(`[data-k="${k}"]`), off = v('off').value.trim(), def = v('def').value.trim();
      if (v('off').disabled || (!off && !def)) return;
      const cur = playbookOf(t, +ks, t.coach) || {};
      if (cur.off === off && cur.def === def) return;
      ops.push({ op: 'set', col: 'teams', id: t.id, data: { pb: { ...(t.pb || {}), [ks]: { off, def, coach: t.coach } } } });
    });
    if (!ops.length) return flash('No playbook changes to save.');
    await batch(ops); flash(`Saved playbooks for ${ops.length} team${ops.length === 1 ? '' : 's'}.`);
  },
};

/* ---------- shell ---------- */
// Keep unsaved form edits when the panel re-renders. Only fields someone actually changed are kept (teamEdits: team id →
// { field: value }), so a redraw never puts old values back over a change made elsewhere: promotion, a job change,
// an import or another commissioner.
const teamEdits = {};
const fieldVal = el => el.type === 'checkbox' ? el.checked : el.value;
const stampTeams = (rows = $$('[data-team]')) => rows.forEach(tr => tr.querySelectorAll('[data-k]').forEach(el => { el._was = fieldVal(el); }));
const collectEdits = () => $$('[data-team]').forEach(tr => tr.querySelectorAll('[data-k]').forEach(el => { if (fieldVal(el) !== el._was) { (teamEdits[tr.dataset.team] ||= {})[el.dataset.k] = fieldVal(el); el._was = fieldVal(el); } }));
// Forget edits that were just saved (no arguments), or the fields an action has just set for these teams.
function dropTeamEdits(ids, keys) { collectEdits(); (ids || Object.keys(teamEdits)).forEach(id => { if (!teamEdits[id]) return; if (keys) keys.forEach(k => delete teamEdits[id][k]); else delete teamEdits[id]; }); }
function syncTeams() {
  collectEdits();
  Object.entries(teamEdits).forEach(([id, e]) => { const t = D.teams.find(x => x.id === id); if (!t) return;
    Object.entries(e).forEach(([k, v]) => { t[k] = k === 'conf' && v === '__league' ? L().conference : ['ovr', 'off', 'def'].includes(k) ? +v || null : v; }); });
}
// The New Season form takes a season number; seasons are stored by key (first season + number - 1).
const psKey = () => (L().firstSeason || 2026) + (+$('#psSeason').value) - 1;
const KEEP = ['deskText', 'psSeason', 'psFinal', 'psConf', 'sNotes'];
document.addEventListener('toggle', e => { const k = e.target?.dataset?.keepopen; if (k) { ST.open = ST.open || {}; ST.open[k] = e.target.open; saveView(); } }, true);
// Give every unlabeled field an accessible name from its nearest caption (see the same helper in app.js).
function nameFields(root) {
  if (!root) return;
  root.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(el => {
    if (el.labels?.length || el.getAttribute('aria-label')) return;
    let cap = '', p = el.previousElementSibling;
    while (p && !cap) { if (!p.matches('input,select,button')) cap = p.textContent.trim(); p = p.previousElementSibling; }
    if (!cap && el.dataset.kick) cap = 'Kickoff time';
    if (!cap && el.dataset.ff) cap = 'Game result';
    cap = cap || el.getAttribute('placeholder') || el.getAttribute('title') || (el.tagName === 'SELECT' ? el.options[0]?.textContent : '') || el.id || '';
    if (cap) el.setAttribute('aria-label', cap.slice(0, 60));
  });
}
/* ---------- Season 5 restart and tiered seasons: commissioner tools ----------
   Restart checklist (league.restart), team draft controls, schedule builder, Cracker Clash builder, tiered postseason. */
const RS = () => L().restart || {};
// The season being set up: the restart season while the restart is in progress, otherwise next season once this
// one is in the books, else this one (schedule edits during the season).
const nextKey = () => { const lg = L(); if (lg.restart && restartOpen()) return lg.tiers && lg.tiers.from != null ? +lg.tiers.from : lg.season + 1; return lg.phase === PHASES.PRE && D.history.some(h => h.season === lg.season) ? lg.season + 1 : lg.season; };
const tierCfg = () => (L().tiers && L().tiers.list) || TIER_DEFAULT;
const progName = id => (progById(id) || {}).name || team(id).name;
// Opponent picker: any FBS program or a coach's team, typed with suggestions.
const progDL = () => `<datalist id="progDL">${programList().map(p => `<option value="${esc(p.name)}">`).join('')}${fcsList().map(n => `<option value="${esc(n)}" label="FCS · always at home">`).join('')}</datalist>`;
// Season 5 conference lineups from the game (Dec 13, 2026); edited in Restart → In-game realignment.
// Season 5 preseason Top 25 from the game (Dec 13, 2026).
const TOP25_S5 = ['Ohio State', 'Oregon', 'Notre Dame', 'Georgia', 'Indiana', 'Miami', 'Texas', 'Texas A&M', 'Ole Miss', 'Oklahoma', 'LSU', 'BYU', 'Alabama', 'Michigan', 'USC', 'Texas Tech', 'Penn State', 'Iowa', 'Utah', 'Tennessee', 'Houston', 'SMU', 'Washington', 'Louisville', 'Florida'].map((n, i) => `${i + 1}. ${n}`).join('\n');
const FBS_S5 = "ACC: Georgia Tech, Michigan, NC State, North Carolina, Ole Miss, Stanford, Syracuse, Tennessee, USC\nBig 12: Cincinnati, Georgia, Iowa State, Kansas, LSU, Notre Dame, Oklahoma, Texas Tech, West Virginia\nSEC: Arkansas, Indiana, Kentucky, Mississippi State, Missouri, Nebraska, Ohio State, Oregon, Vanderbilt\nBig Ten: Alabama, Illinois, Miami, Minnesota, Northwestern, Purdue, South Carolina, Texas, Texas A&M\nAmerican: App State, Boston College, Charlotte, Clemson, Delaware, Duke, East Carolina, James Madison, Liberty, Marshall, Maryland, Massachusetts, Old Dominion, Penn State, Rutgers, Temple, UConn, Virginia, Virginia Tech, Wake Forest\nCUSA: Auburn, Coastal Carolina, FIU, Florida Atlantic, Florida, Florida State, Georgia Southern, Georgia State, Jacksonville State, Kennesaw State, Middle Tennessee, South Alabama, Troy, UAB, UCF, USF, Western Kentucky\nMAC: Akron, Ball State, Bowling Green, Buffalo, Central Michigan, Eastern Michigan, Iowa, Kansas State, Kent State, Louisville, Miami (OH), Michigan State, North Dakota State, Northern Illinois, Ohio, Pittsburgh, Toledo, Western Michigan, Wisconsin\nMountain West: Air Force, Boise State, Colorado State, Fresno State, Hawaii, Nevada, New Mexico, New Mexico State, Sacramento State, San Diego State, San Jose State, UNLV, Utah State, Wyoming\nPac-12: Arizona, Arizona State, BYU, California, Colorado, Oregon State, UCLA, Utah, Washington, Washington State\nSun Belt: Arkansas State, Baylor, Houston, Louisiana, Louisiana Tech, Memphis, Missouri State, North Texas, Oklahoma State, Rice, SMU, Sam Houston, Southern Miss, TCU, Texas State, Tulane, Tulsa, UL Monroe, UTEP, UTSA\nIndependent: Army, Navy";
const fbsText = () => { const F = L().fbs; return F && F.confs ? Object.entries(F.confs).map(([c, ids]) => `${c}: ${ids.map(i => team(i).name).join(', ')}`).join('\n') : FBS_S5; };
const idOfName = v => { const n = String(v || '').trim().toLowerCase(); if (!n) return ''; { const f = fcsList().find(x => x.toLowerCase() === n); if (f) return fcsId(f); } const t = D.teams.find(x => x.name.toLowerCase() === n || (x.abbr || '').toLowerCase() === n); if (t) return t.id; const p = programList().find(x => x.name.toLowerCase() === n || (x.abbr || '').toLowerCase() === n); return p ? slug(p.name) : ''; };
const chk = ok => ok ? '<span class="rs-ok">✓</span>' : '<span class="rs-no">○</span>';
// Teams of the restart season: the coaches' drafted teams (before they're applied) or the tier teams (after).
function rsTeams() {
  const s = nextKey();
  if (tiered(s) && leagueTeams(s).length) return leagueTeams(s);
  const ds = draftState(); if (!ds) return [];
  return ds.made.map(p => ({ ...team(p.team), id: p.team, coach: p.coach, conf: (restartSeeds().find(x => x.coach.toLowerCase() === p.coach.toLowerCase()) || {}).tier?.conf || '' }));
}
function restartSteps() {
  const R = RS(), s0 = L().season, ds = draftState(), seeds = restartSeeds(), next = nextKey(), checks = R.checks || {};
  const ended = D.history.some(h => h.season === s0 && (h.endedEarly || h.champCoach)) || s0 >= next;
  const users = name => D.users.find(u => String(u.name).toLowerCase() === String(name).toLowerCase());
  const coaches = (R.coaches || []);
  const ts = rsTeams(), applied = tiered(next) && leagueTeams(next).length >= Math.min(16, coaches.length || 16);
  const sg = D.games.filter(g => g.season === next && (g.type || 'reg') === 'reg');
  const perCoach = id => sg.filter(g => g.home === id || g.away === id);
  return [
    { k: 'end', t: `End ${SN(s0 < next ? s0 : next - 1)} early`, ok: ended, d: 'Refund open bets and futures, clear the unplayed schedule and record where the season stopped in History. Played games stay in records and stats.' },
    { k: 'coaches', t: 'Coaches & accounts', ok: coaches.length >= 16 && coaches.every(users), d: `${coaches.length} coaches listed · ${coaches.filter(users).length} have accounts.` },
    { k: 'seeds', t: 'Seeding & tiers', ok: !!R.seeded, d: 'Career win % against users sets the tiers and the draft order (ties: more wins). New coaches go last in the order they joined.' },
    { k: 'draft', t: 'Team draft', ok: !!(ds && ds.done && !ds.needsAdmin.length), d: ds ? (ds.done ? `Done: ${ds.made.length} picks.` : ds.status === 'live' ? `Live: ${ds.made.length} of ${ds.order.length} picked.` : 'Set a start time, then start it.') : 'Not set up yet.' },
    { k: 'realign', t: 'In-game realignment (CFB 27)', ok: !!checks.realign, manual: true, d: "In each P4 conference, replace the top 4 teams by overall with that tier's 4 drafted teams, then remove the highest-rated teams left until 9 remain. Set 8 conference games. Move every displaced team to a G5 conference that fits by location or rivals." },
    { k: 'apply', t: 'Teams & tiers on the site', ok: applied, d: 'Gives each drafted team its coach and tier conference, turns on tiered conferences from ' + SN(next) + ' and clears the old teams’ coaches.' },
    { k: 'ratings', t: 'Team ratings & playbooks', ok: applied && leagueTeams(next).every(t => +t.ovr > 0), d: 'OVR / OFF / DEF for every drafted team (they price the betting lines), plus each coach’s playbooks.' },
    { k: 'sched', t: 'Schedules', ok: applied && leagueTeams(next).every(t => perCoach(t.id).length >= 12), d: applied ? `${leagueTeams(next).filter(t => perCoach(t.id).length >= 12).length} of ${leagueTeams(next).length} coaches have all 12 games.` : 'After teams are on the site.' },
    { k: 'clash', t: 'Cracker Clash Series', ok: applied && leagueTeams(next).every(t => perCoach(t.id).filter(g => g.ccs).length >= clashQuota(next, t.id)), d: `${sg.filter(g => g.ccs).length} series games scheduled. Up to 3 per coach: the free games left of his 12.` },
    { k: 'rules', t: 'Rules page', ok: Array.isArray(L().rulebook) && L().rulebook.length > 0, d: 'Publish the new rulebook (starts from the Season 5 rules; edit anything first).' },
    { k: 'pass', t: 'New Cracker Pass', ok: !!checks.pass, manual: true, d: "Set up the new season's Cracker Pass theme and rewards (picked at the league meeting). Doesn't hold up publishing; you can do it after." },
    { k: 'publish', t: `Publish ${SN(next)}`, ok: L().season === next && L().phase !== PHASES.PRE, d: 'Opens betting, gives everyone 1,000 Crackers, posts preseason odds and starts rosters fresh.' },
  ];
}
function restartStepBody(k) {
  const R = RS(), next = nextKey();
  if (k === 'end') {
    const s0 = L().season, open = D.wagers.filter(w => w.season === s0 && w.status === 'open' && !w.deleted).length, left = D.games.filter(g => g.season === s0 && !played(g)).length;
    return `<p class="small">${open} open bet${open === 1 ? '' : 's'} will be refunded and ${left} unplayed game${left === 1 ? '' : 's'} removed. History gets "${SN(s0)} ended early after ${esc(wkName(Math.max(0, L().week - 1)))}" with no champion or awards.</p><button class="danger" data-act="endEarly">End ${SN(s0)} early</button>`;
  }
  if (k === 'coaches') return `<p class="small muted">One coach per line, every coach of ${SN(next)}. New coaches (no games yet) go in the second box in the order they joined.</p><div class="grid2"><div><label>Coaches</label><textarea id="rsCoaches" rows="8">${esc((R.coaches || []).join('\n'))}</textarea></div><div><label>New coaches, in join order</label><textarea id="rsNew" rows="8">${esc((R.newOrder || []).join('\n'))}</textarea></div></div>
    <p class="small">${(R.coaches || []).map(c => D.users.some(u => String(u.name).toLowerCase() === c.toLowerCase()) ? `<span class="rs-tag ok">${esc(c)}</span>` : `<span class="rs-tag no" title="No account with this name yet">${esc(c)} · no account</span>`).join(' ')}</p><button data-act="rsSaveCoaches">Save coaches</button>`;
  if (k === 'seeds') {
    const seeds = restartSeeds();
    return `<table class="rs-seeds">${seeds.map((x, i) => `<tr><td class="rank">${x.seed}</td><td><b>${esc(x.coach)}</b>${x.isNew ? ' <span class="muted small">new</span>' : ''}</td><td class="num small">${x.isNew ? '–' : `${x.w}-${x.l} (${(x.pct * 1000 | 0) / 1000})`}</td><td><span class="crt-t t${x.tier.t}">T${x.tier.t}</span> <span class="small">${esc(x.tier.conf)}</span></td><td class="nowrap"><button class="sm ghost" data-act="rsMove" data-i="${i}" data-d="-1" ${i ? '' : 'disabled'}>▲</button><button class="sm ghost" data-act="rsMove" data-i="${i}" data-d="1" ${i < seeds.length - 1 ? '' : 'disabled'}>▼</button></td></tr>`).join('')}</table>
      <p class="small muted">Columns: seed · coach · record vs users before the restart (win %) · tier. Ties go to more wins; use ▲▼ to fix one by hand.</p><div class="row"><button data-act="rsSeeded">${R.seeded ? 'Seeding confirmed ✓ (confirm again)' : 'Confirm seeding & tiers'}</button>${R.order ? '<button class="ghost sm" data-act="rsSeedReset">Back to the automatic order</button>' : ''}</div>`;
  }
  if (k === 'draft') {
    const ds = draftState(), Dr = L().draft || {}, startV = Dr.start ? new Date(Dr.start - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16) : '';
    const nt = Dr.night || { on: true, from: '00:00', to: '09:00' }, openP = (Dr.pauses || []).find(p => p && p.to == null);
    let h = `<div class="row"><div><label>Start</label><input id="drStart" type="datetime-local" value="${startV}"></div><div><label>Minutes per pick</label><input id="drClock" type="number" value="${Math.round((+Dr.clock || DRAFT_CLOCK) / 60000)}" style="width:80px"></div></div>
      <div class="row" style="margin-top:6px;gap:8px;flex-wrap:wrap;align-items:flex-end"><label class="row" style="margin:0"><input type="checkbox" id="drNightOn" ${nt.on !== false ? 'checked' : ''} style="width:auto"> Overnight pause (Central)</label>
        <div><label>From</label><input id="drNightFrom" type="time" value="${esc(nt.from || '00:00')}" style="width:110px"></div><div><label>To</label><input id="drNightTo" type="time" value="${esc(nt.to || '09:00')}" style="width:110px"></div></div>
      ${ds && ds.paused ? `<div class="notice" style="margin-top:8px">⏸️ Paused${ds.resumeAt === Infinity ? ' until you resume it' : ` until ${esc(new Date(ds.resumeAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}`}. Coaches can still pick; the clock isn't running.</div>` : ''}
      <div class="row" style="margin-top:8px">${!ds ? '<button data-act="drSetup">Set up the draft</button>' : `<button data-act="drSave">Save</button>${ds.status !== 'live' ? '<button class="gold" data-act="drLive">Start the draft</button>' : openP ? '<button class="gold" data-act="drResume">Resume the clock</button>' : '<button class="ghost" data-act="drPause">Pause the clock</button>'}${ds.done && Dr.status !== 'done' ? '<button class="gold" data-act="drDone">Close the draft</button>' : ''}`}</div>
      ${!ds || ds.status !== 'done' ? `<details class="fold-sec" style="margin-top:10px"><summary><b>Draft already done outside the site?</b> <span class="muted small">paste the results</span></summary>
        <p class="small muted" style="margin:0 0 6px">One pick per line in draft order, like <code>1. Tyler — South Carolina</code>. Every pick is saved, each coach is linked to his team and conference (from the seeding), and the draft is closed. The bot posts the results and the Draft Recap image instead of running a draft.</p>
        <textarea id="drBulk" rows="8" placeholder="1. Tyler — South Carolina&#10;2. Gravy — Miami (FL)"></textarea><button class="gold" data-act="drBulk" style="margin-top:6px">Check and save the results</button></details>` : ''}
      <p class="small muted">Order = the reverse of the confirmed seeding. Three ways to pick: coaches on the site, coaches in the Discord Teams thread (the bot checks every 5 minutes; a commissioner can type "Coach: Team" there), or a commissioner with the box next to each coach below. Miss the clock: moved to the end; miss again: needs a commissioner. The clock doesn't run during the overnight pause or while you've paused it.</p>`;
    if (ds) h += `<table class="rs-seeds">${ds.order.map((c, i) => { const p = ds.made.find(m => m.coach.toLowerCase() === c.toLowerCase()), na = ds.needsAdmin.includes(c), now = ds.onClock && ds.onClock.coach === c;
      return `<tr><td class="rank">${i + 1}</td><td><b>${esc(c)}</b><div class="muted small">${p ? `Pick ${p.n} · ${esc(progName(p.team))}${p.by === 'admin' ? ' (admin)' : ''}` : na ? 'Needs a commissioner' : now ? `On the clock · ${Math.round((ds.onClock.left ?? 0) / 60000)} min left${ds.paused ? ' (paused)' : ''}` : ds.skipped.includes(c) ? 'Skipped' : 'Waiting'}</div></td><td class="nowrap">${p ? `<button class="sm ghost" data-act="drUndo" data-id="${esc(p.id)}">Undo</button>` : `<input class="drAssign" data-coach="${esc(c)}" list="progDL" placeholder="Assign team" style="width:130px"><button class="sm ghost" data-act="drAssign" data-coach="${esc(c)}">Assign</button>`}</td></tr>`; }).join('')}</table>${progDL()}`;
    return h;
  }
  if (k === 'realign') return `<label class="row" style="margin:0"><input type="checkbox" data-act="rsCheck" data-k="realign" ${(R.checks || {}).realign ? 'checked' : ''} style="width:auto"> Done in the game</label>
    ${(() => { const ts = rsTeams(); return tierCfg().map(x => `<p class="small"><span class="crt-t t${x.t}">T${x.t}</span> <b>${esc(x.conf)}</b>: ${ts.filter(t => t.conf === x.conf).map(t => esc(t.name)).join(', ') || '<span class="muted">teams come from the draft</span>'}</p>`).join(''); })()}
    <p class="small muted">Check afterwards that every P4 conference has 9 teams and 8 conference games, and sim one week into the next season to be sure the schedules hold.</p>
    ${fbsEditor(!L().fbs)}`;
  if (k === 'apply') {
    const ds = draftState(), ok = ds && ds.done;
    return `<p class="small">${ok ? `${ds.made.length} drafted teams are ready to apply.` : 'Finish the draft first.'} Old teams keep their history; their coach is cleared so they show as CPU teams.</p><button data-act="rsApply" ${ok ? '' : 'disabled'}>Apply teams & turn on tiers</button>`;
  }
  if (k === 'ratings') {
    const ts = leagueTeams(next);
    if (!ts.length) return '<p class="small muted">After the teams are applied.</p>';
    return `<table class="rs-seeds" id="rsRate">${ts.map(t => `<tr data-rteam="${esc(t.id)}"><td><b>${esc(t.name)}</b><div class="muted small">${esc(t.coach)} · ${esc(t.conf)}</div></td>${['ovr', 'off', 'def'].map(k2 => `<td><input type="number" data-k="${k2}" value="${t[k2] ?? ''}" placeholder="${k2.toUpperCase()}" style="width:62px"></td>`).join('')}</tr>`).join('')}</table><div class="row"><button data-act="rsSaveRatings">Save ratings</button><button class="ghost sm" data-tab="teams">Playbooks (Teams & Coaches) →</button></div>`;
  }
  if (k === 'sched') return `<p class="small">Build each coach's 12 games week by week: 8 conference games and his protected rivals, or a CPU game if his team has none. A rival that's another coach's team (Michigan vs Ohio State) is added once and shows on both schedules as a coach vs coach game. The Cracker Clash builder fills the rest. Games between two coaches are entered once and show on both schedules.</p><button data-tab="sched">Open the schedule builder →</button>`;
  if (k === 'clash') return `<p class="small">Tier 1 vs Tier 2 and Tier 3 vs Tier 4: up to 3 games per coach, as many as his free games allow, placed in weeks both coaches have open. Enter the conference and rival games first.</p><button data-tab="clash">Open the Cracker Clash builder →</button>`;
  if (k === 'rules') return `<p class="small">The Rules page shows these sections. One section per <code>## Heading</code>; one rule per line under it.</p><textarea id="rbText" rows="14" style="width:100%">${esc(rulebookText())}</textarea><div class="row"><button data-act="rbSave">Publish rules</button><button class="ghost sm" data-act="rbDefault">Start over from the Season 5 rules</button></div>`;
  if (k === 'pass') return `<p class="small">Theme, look and rewards for the new pass.</p><div class="row"><button data-tab="pass">Open Cracker Pass →</button><label class="row" style="margin:0"><input type="checkbox" data-act="rsCheck" data-k="pass" ${(R.checks || {}).pass ? 'checked' : ''} style="width:auto"> New pass is set up</label></div>`;
  if (k === 'publish') return `<p class="small">Publishing uses the New Season tab: set the season to ${SN(next)}, check the final week, then publish.</p><button data-tab="preseason">Open New Season →</button>`;
  return '';
}
const rulebookText = (rb = Array.isArray(L().rulebook) && L().rulebook.length ? L().rulebook : RULEBOOK_S5) => rb.map(s => `## ${s.h}\n` + (s.items || []).join('\n')).join('\n\n');
function rulebookParse(txt) { const out = []; let cur = null; String(txt).split('\n').forEach(line => { const l = line.trim(); if (!l) return; if (l.startsWith('##')) { cur = { h: l.replace(/^#+\s*/, ''), items: [] }; out.push(cur); } else { if (!cur) { cur = { h: 'League Rules', items: [] }; out.push(cur); } cur.items.push(l.replace(/^[-*•]\s*/, '')); } }); return out; }
views.restart = function () {
  if (!L().restart) return `<div class="card"><h2>Season ${seasonNum(L().season) + 1} Restart</h2><p>Sets up the tiered restart: end this season early, seed the coaches, run the team draft, apply teams and tiers, build schedules and the Cracker Clash Series, publish the new rules, then publish the season. It starts with every coach who has a team, plus anyone with an account but no team as a new coach.</p><button class="gold" data-act="rsStart">Start the restart setup</button></div>`;
  const steps = restartSteps(), done = steps.filter(x => x.ok).length, open = ST.rsOpen ?? (steps.find(x => !x.ok) || {}).k;
  return `<div class="card"><h2>${SN(nextKey())} Restart</h2><p class="muted small" style="margin:0">Work down the list. Each step ticks itself off once the site sees it's done (the in-game step you tick yourself). Your place is saved.</p><div class="rs-bar"><i style="width:${Math.round(done / steps.length * 100)}%"></i></div><p class="small" style="margin:4px 0 0">${done} of ${steps.length} done</p></div>`
    + (steps.every(x => x.ok || x.k === 'pass') ? '<div class="card"><button class="gold" data-act="rsFinish">Finish the restart</button></div>' : '')
    + steps.map((x, i) => `<details class="card rs-step${x.ok ? ' done' : ''}" ${open === x.k ? 'open' : ''} data-rsk="${x.k}"><summary>${chk(x.ok)}<b>${i + 1}. ${esc(x.t)}</b></summary><p class="small muted">${esc(x.d)}</p>${open === x.k ? restartStepBody(x.k) : ''}</details>`).join('');
};
// Schedule builder: one coach at a time, week by week.
const schedTeams = s => { const ts = leagueTeams(s).length ? leagueTeams(s) : rsTeams(), tO = t => tierOfConf(t.conf)?.t ?? 9; return ts.slice().sort((a, b) => tO(a) - tO(b) || String(a.coach).localeCompare(String(b.coach))); };
views.sched = function () {
  const s = ST.schedS || nextKey(), ts = schedTeams(s), fw = L().finalWeek || 13;
  if (!ts.length) return '<div class="card">No coaches\' teams for this season yet. Apply the draft first (Restart → step 6).</div>';
  const cur = ts.find(t => t.id === ST.schedT) || ts[0], gs = D.games.filter(g => g.season === s && (g.type || 'reg') === 'reg' && (g.home === cur.id || g.away === cur.id));
  const cnt = t => D.games.filter(g => g.season === s && (g.type || 'reg') === 'reg' && (g.home === t.id || g.away === t.id)).length;
  const weeks = []; for (let w = 0; w <= fw; w++) weeks.push(w);
  return `<div class="card"><h2>Schedule Builder · ${SN(s)}</h2><p class="muted small" style="margin:0">Copy each coach's schedule from the game. Tick <b>Conf</b> on conference games against CPU teams; games between coaches in the same conference are marked for you.</p>
    <div class="sb-coaches">${ts.map(t => `<button class="sm ${t.id === cur.id ? 'gold' : 'ghost'}" data-act="sbPick" data-t="${esc(t.id)}">${esc(t.coach)} · ${esc(t.abbr || t.name)} <span class="sb-n${cnt(t) >= 12 ? ' ok' : ''}">${cnt(t)}/12</span>${byeWeeks(s, t.id).length ? ` <span class="muted small">bye ${byeWeeks(s, t.id).join(', ')}</span>` : ''}</button>`).join('')}</div></div>
    <div class="card"><h3 style="margin-top:0">${esc(cur.name)} <span class="muted small">${esc(cur.coach)} · ${esc(cur.conf)}</span></h3><table class="sb-grid">${weeks.map(w => {
      const g = gs.find(x => x.week === w);
      if (g) { const home = g.home === cur.id, opp = home ? g.away : g.home, ot = team(opp), coachOpp = isUserTeam(ot) && tierOfConf(ot.conf);
        return `<tr><td class="rank">${w}</td><td><b>${home ? 'vs' : '@'} ${esc(ot.name)}</b> <span class="muted small">${coachOpp ? esc(ot.coach) : 'CPU'}</span>${g.ccs ? ' <span class="h2h ccstag">CLASH</span>' : ''}${isConfGame(g) ? ' <span class="h2h divtag">CONF</span>' : ''}${rivalryOf(g) ? ` <span class="h2h rvtag">${esc(rivalryOf(g).toUpperCase())}</span>` : ''}${played(g) ? (() => { const my = +g[home ? 'homeScore' : 'awayScore'], th = +g[home ? 'awayScore' : 'homeScore']; return ` <span class="small ${my > th ? 'win' : 'loss'}">${my > th ? 'W' : 'L'} ${my}-${th}</span>`; })() : ''}</td><td class="nowrap">${!coachOpp && !played(g) && !isFcs(g.home) && !isFcs(g.away) ? `<button class="sm ghost" data-act="sbConf" data-id="${esc(g.id)}">${g.cg ? 'Not conf' : 'Conf'}</button>` : ''}${!rivalryName(g.home, g.away) && !isFcs(g.home) && !isFcs(g.away) ? `<button class="sm ghost" data-act="sbRv" data-id="${esc(g.id)}" title="Protected rival">${g.rv ? 'Not rival' : 'Rival'}</button>` : ''}${!played(g) ? `<button class="sm danger" data-act="sbDel" data-id="${esc(g.id)}">✕</button>` : ''}</td></tr>`; }
      if (byeWeeks(s, cur.id).includes(w)) return `<tr class="sb-bye"><td class="rank">${w}</td><td><b>Bye</b> <span class="h2h divtag">LOCKED</span> <span class="muted small">set by the game</span></td><td class="nowrap"><button class="sm ghost" data-act="sbBye" data-w="${w}">Unlock</button></td></tr>`;
      return `<tr class="sb-open"><td class="rank">${w}</td><td><input class="sbOpp" data-w="${w}" list="progDL" placeholder="Open week: type an opponent"></td><td class="nowrap"><select class="sbHA" data-w="${w}"><option value="h">Home</option><option value="a">Away</option><option value="n">Neutral</option></select><label class="sbC"><input type="checkbox" class="sbCf" data-w="${w}"> Conf</label><button class="sm" data-act="sbAdd" data-w="${w}">Add</button> <button class="sm ghost" data-act="sbBye" data-w="${w}" title="The game locks this team's bye in this week">Bye</button></td></tr>`;
    }).join('')}</table>${progDL()}<p class="small muted" style="margin:8px 0 0">Empty weeks are open weeks: the Cracker Clash builder places series games there. If the game locks a team's bye in a week, tap <b>Bye</b> on that week: no game can go there.</p></div>`;
};
// Keep the saved conference lineups (league.fbs) in step with moves made on the site: each [team, conference] moves
// that team, and the lineup then counts from the season being set up. Null when no lineup is saved yet.
function fbsWith(moves) {
  const F = L().fbs; if (!F || !F.confs) return null;
  const confs = Object.fromEntries(Object.entries(F.confs).map(([c, ids]) => [c, (ids || []).slice()]));
  moves.forEach(([id, conf]) => { if (!id || !conf) return; Object.values(confs).forEach(ids => { const k = ids.indexOf(id); if (k >= 0) ids.splice(k, 1); }); (confs[conf] ||= []).push(id); });
  return { season: nextKey(), confs };
}
// Last resort for coaches still short of their series games: the best available matchup with another short coach,
// across ANY two tiers except Tier 1 vs Tier 4 (never) and not inside a conference. Closest tiers first, then closest
// seeds; both coaches need a week open. Returns how many games it added to out.
function clashFill(s, out) {
  const seeds = clashSeeds(s), tierIx = {}, seedIx = {}; seeds.forEach((ts, i) => ts.forEach((t, j) => { tierIx[t.id] = i; seedIx[t.id] = j; }));
  const cnt = {}, taken = {}; Object.keys(tierIx).forEach(id => { cnt[id] = 0; taken[id] = []; });
  out.forEach(g => [g.home, g.away].forEach(id => { if (id in cnt) { cnt[id]++; if (g.week != null) taken[id].push(+g.week); } }));
  const meets = (a, b) => out.some(g => [g.home, g.away].includes(a) && [g.home, g.away].includes(b)) || D.games.some(g => g.season === s && (g.type || 'reg') === 'reg' && !g.ccs && [g.home, g.away].includes(a) && [g.home, g.away].includes(b));
  let made = 0;
  for (let guard = 0; guard < 60; guard++) {
    const sh = Object.keys(cnt).filter(id => cnt[id] < clashQuota(s, id)); let best = null;
    sh.forEach(a => sh.forEach(b => { if (a >= b) return; const ta = tierIx[a], tb = tierIx[b];
      if (ta === tb || (Math.min(ta, tb) === 0 && Math.max(ta, tb) === 3) || meets(a, b)) return;
      const both = openWeeks(s, a, taken[a]).filter(w => openWeeks(s, b, taken[b]).includes(w)); if (!both.length) return;
      const score = Math.abs(ta - tb) * 10 + Math.abs(seedIx[a] - seedIx[b]); if (!best || score < best.score) best = { a, b, w: both[0], score }; }));
    if (!best) break;
    const low = tierIx[best.a] > tierIx[best.b] ? best.a : best.b, up = low === best.a ? best.b : best.a;   // the lower tier hosts
    out.push({ slot: 'X', home: low, away: up, week: best.w }); [best.a, best.b].forEach(id => { cnt[id]++; taken[id].push(best.w); }); made++;
  }
  return made;
}
// Cracker Clash builder.
function clashSeeds(s) {
  if (s === (L().tiers && L().tiers.from) && L().restart) { const seeds = restartSeeds(); return tierCfg().map(x => seeds.filter(y => y.tier.t === x.t).map(y => leagueTeams(s).find(t => t.coach.toLowerCase() === y.coach.toLowerCase())).filter(Boolean)); }
  // Later seasons: seed each tier by last season's record against users, then career win % against users.
  const last = {}; D.games.filter(g => g.season === s - 1 && played(g) && !g.forfeit && isUU(g)).forEach(g => { const hw = +g.homeScore > +g.awayScore; [[coachOf(g, 'home'), hw], [coachOf(g, 'away'), !hw]].forEach(([c, w]) => { const k = String(c).toLowerCase(), r = last[k] || (last[k] = { w: 0, l: 0 }); w ? r.w++ : r.l++; }); });
  const lp = c => { const r = last[String(c).toLowerCase()]; return r && r.w + r.l ? r.w / (r.w + r.l) : 0.5; };
  return tierCfg().map(x => leagueTeams(s).filter(t => t.conf === x.conf).sort((a, b) => lp(b.coach) - lp(a.coach) || coachPct(b.coach) - coachPct(a.coach) || a.name.localeCompare(b.name)));
}
const CLASH_T = [['A', [[1, 3], [2, 4], [3, 1], [4, 2]], 'L'], ['B', [[1, 1], [2, 2], [3, 3], [4, 4]], 'U'], ['C', [[1, 2], [2, 3], [3, 4], [4, 1]], 'L']];
// Bye weeks the game locks (it won't let them move): league.byes = { season: { teamId: [weeks] } }. No game goes there.
const byeWeeks = (s, id) => (((L().byes || {})[s] || {})[id] || []).map(Number);
function openWeeks(s, id, extra = []) { const fw = L().finalWeek || 13, used = new Set(D.games.filter(g => g.season === s && (g.type || 'reg') === 'reg' && !g.ccs && (g.home === id || g.away === id)).map(g => g.week).concat(extra, byeWeeks(s, id))); const o = []; for (let w = 0; w <= fw; w++) if (!used.has(w)) o.push(w); return o; }   // Week 0 counts like any other open week
// Series games a coach can fit: 12 games minus everything else on his schedule (8 conference games plus his
// protected rivals, or the CPU game that fills a missing rival), never more than 3 (some teams only have room for 1 or 2).
const clashOther = (s, id) => D.games.filter(g => g.season === s && (g.type || 'reg') === 'reg' && !g.ccs && (g.home === id || g.away === id)).length;
const clashQuota = (s, id) => Math.max(0, Math.min(3, 12 - clashOther(s, id), openWeeks(s, id).length));   // and no more than his open weeks
function clashDraft(s) {
  const seeds = clashSeeds(s), out = [], flip = (s - (L().tiers?.from || s)) % 2 === 1;
  // The template generalized to any tier size n (n = 4 gives exactly CLASH_T): seed a meets seed a+2, a and a+1 of the
  // paired tier (mod n), so with 5 coaches a tier everyone still plays 3 series games.
  const tmpl = n => n === 4 ? CLASH_T : [['A', 2, 'L'], ['B', 0, 'U'], ['C', 1, 'L']].map(([sl, off, h]) => [sl, Array.from({ length: n }, (_, i) => [i + 1, ((i + off) % n) + 1]), h]);
  [[0, 1], [2, 3]].forEach(([u, l]) => { const U = seeds[u] || [], Lw = seeds[l] || []; tmpl(Math.max(U.length, Lw.length)).forEach(([slot, pairs, host]) => pairs.forEach(([a, b]) => { const ut = U[a - 1], lt = Lw[b - 1]; if (!ut || !lt) return; const lowerHosts = (host === 'L') !== flip; out.push({ slot, home: lowerHosts ? lt.id : ut.id, away: lowerHosts ? ut.id : lt.id, week: null }); })); });
  // Fit each coach's quota: a coach with two protected rivals drops a series game (the A slot first, against an
  // opponent who also has too many where possible); then coaches left short are paired across the tiers.
  // Coaches who already meet this season (a protected rival that's another coach's team, like Michigan vs Ohio State)
  // don't get a series game against each other too.
  const met = (a, b) => D.games.some(g => g.season === s && (g.type || 'reg') === 'reg' && !g.ccs && [g.home, g.away].includes(a) && [g.home, g.away].includes(b));
  for (let i = out.length - 1; i >= 0; i--) if (met(out[i].home, out[i].away)) out.splice(i, 1);
  const q = {}, cnt = {}, homes = {}; seeds.flat().forEach(t => { q[t.id] = clashQuota(s, t.id); cnt[t.id] = 0; homes[t.id] = 0; });
  out.forEach(g => { cnt[g.home]++; cnt[g.away]++; homes[g.home]++; });
  const over = id => cnt[id] > q[id], dropOrder = { A: 0, C: 1, B: 2 };
  Object.keys(q).forEach(id => { while (over(id)) {
    const mine = out.filter(g => g.home === id || g.away === id).sort((a, b) => (over(a.home === id ? a.away : a.home) ? 0 : 1) - (over(b.home === id ? b.away : b.home) ? 0 : 1) || dropOrder[a.slot] - dropOrder[b.slot]);
    const g = mine[0]; if (!g) break; out.splice(out.indexOf(g), 1); cnt[g.home]--; cnt[g.away]--; homes[g.home]--; } });
  [[0, 1], [2, 3]].forEach(([u, l]) => { const short = i => (seeds[i] || []).filter(t => cnt[t.id] < q[t.id]);
    short(u).forEach(ut => short(l).forEach(lt => { if (cnt[ut.id] >= q[ut.id] || cnt[lt.id] >= q[lt.id] || met(ut.id, lt.id) || out.some(g => [g.home, g.away].includes(ut.id) && [g.home, g.away].includes(lt.id))) return;
      const h = homes[lt.id] <= homes[ut.id] ? lt : ut, a = h === lt ? ut : lt; out.push({ slot: 'X', home: h.id, away: a.id, week: null }); cnt[h.id]++; cnt[a.id]++; homes[h.id]++; })); });
  // Place each game in a week both coaches have open, keeping A before B before C where it can.
  const taken = {}, last = {};
  ['A', 'B', 'C', 'X'].forEach(slot => out.filter(g => g.slot === slot).forEach(g => {
    const busy = id => taken[id] || [], minW = Math.max(last[g.home] ?? -1, last[g.away] ?? -1);   // -1: Week 0 is open to a coach's first series game
    const both = openWeeks(s, g.home, busy(g.home)).filter(w => openWeeks(s, g.away, busy(g.away)).includes(w));
    const w = both.find(x => x > minW) ?? both[0] ?? null;
    g.week = w; if (w != null) { [g.home, g.away].forEach(id => { (taken[id] ||= []).push(w); last[id] = Math.max(last[id] ?? -1, w); }); }
  }));
  // Fallback for a game with no open week in common: trade opponents with another series game between the same two
  // tiers, so each coach still plays his number of games, picking the best available opponents (closest seeds) that
  // both get a week. With no such trade the game stays without a week and the builder says so.
  const tierIx = {}, seedIx = {}; seeds.forEach((ts, i) => ts.forEach((t, j) => { tierIx[t.id] = i; seedIx[t.id] = j; }));
  const upFirst = g => tierIx[g.home] % 2 === 0 ? [g.home, g.away] : [g.away, g.home];
  const pairs = (x, y, skip) => met(x, y) || out.some(o => !skip.includes(o) && [o.home, o.away].includes(x) && [o.home, o.away].includes(y));
  const free = (id, drop) => openWeeks(s, id, (taken[id] || []).filter(w => w !== drop));
  out.filter(g => g.week == null).forEach(g => {
    const [u, l] = upFirst(g); let best = null;
    out.forEach(h => { if (h === g || h.week == null || Math.floor(tierIx[h.home] / 2) !== Math.floor(tierIx[u] / 2)) return;
      const [hu, hl] = upFirst(h); if (hu === u || hl === l || pairs(u, hl, [g, h]) || pairs(hu, l, [g, h])) return;
      const w1s = free(u, null).filter(w => free(hl, h.week).includes(w)); if (!w1s.length) return;
      const w2s = free(hu, h.week).filter(w => free(l, null).includes(w)); const w1 = w1s[0], w2 = w2s[0]; if (w2 == null) return;
      const score = Math.abs(seedIx[u] - seedIx[hl]) + Math.abs(seedIx[hu] - seedIx[l]); if (!best || score < best.score) best = { h, hu, hl, w1, w2, score }; });
    if (!best) return;
    const { h, hu, hl, w1, w2 } = best, untake = (id, w) => { const a = taken[id] || [], k = a.indexOf(w); if (k >= 0) a.splice(k, 1); };
    untake(hu, h.week); untake(hl, h.week);
    // Each game keeps its host side from the template (lower tier at home, or upper).
    [[g, u, hl, w1, tierIx[g.home] % 2 === 1], [h, hu, l, w2, tierIx[h.home] % 2 === 1]].forEach(([o, a1, b1, w, low]) => { o.home = low ? b1 : a1; o.away = low ? a1 : b1; o.week = w; o.slot = 'X'; [a1, b1].forEach(id => (taken[id] ||= []).push(w)); });
  });
  clashFill(s, out);
  return out;
}
views.clash = function () {
  const s = nextKey(), seeds = clashSeeds(s);
  if (!seeds.some(x => x.length)) return '<div class="card">No tier teams yet. Apply the draft first (Restart → step 6).</div>';
  const existing = D.games.filter(g => g.season === s && g.ccs);
  if (!ST.clash) ST.clash = existing.length ? existing.map(g => ({ id: g.id, home: g.home, away: g.away, week: g.week, saved: true })) : clashDraft(s);
  const C = ST.clash, cnt = {}; C.forEach(g => [g.home, g.away].forEach(id => cnt[id] = (cnt[id] || 0) + 1));
  const warn = [], seen = {}, other = (id, g) => D.games.filter(x => x.season === s && (x.type || 'reg') === 'reg' && !x.ccs && (x.home === id || x.away === id)).map(x => x.week).concat(C.filter(x => x !== g && (x.home === id || x.away === id)).map(x => x.week));
  C.forEach(g => { const k = [g.home, g.away].sort().join('|'); if (seen[k]) warn.push(`${team(g.home).coach} and ${team(g.away).coach} play twice.`); seen[k] = 1;
    if (g.week == null) warn.push(`${team(g.away).coach} @ ${team(g.home).coach}: no open week in common. Pick one or swap opponents.`);
    else [g.home, g.away].forEach(id => { if (other(id, g).includes(g.week)) warn.push(`${team(id).coach} already has a game in Week ${g.week}.`); else if (byeWeeks(s, id).includes(+g.week)) warn.push(`Week ${g.week} is ${team(id).coach}'s locked bye week.`); }); });
  seeds.flat().forEach(t => { const n = cnt[t.id] || 0, qq = clashQuota(s, t.id); if (n !== qq) warn.push(`${t.coach} has ${n} series game${n === 1 ? '' : 's'} (${qq} fit${qq < 3 ? `: ${clashOther(s, t.id)} other games on his schedule` : ''}).`); });
  const pairOpts = (g, side) => { const me = team(g[side]), tierI = tierCfg().findIndex(x => x.conf === me.conf), pairI = tierI ^ 1; return (seeds[pairI] || []).concat(...seeds.filter((_, i) => i !== pairI && i !== tierI && !(Math.min(i, tierI) === 0 && Math.max(i, tierI) === 3)), seeds[tierI] || []).filter(t => t.id !== g[side === 'home' ? 'away' : 'home']).map(t => `<option value="${esc(t.id)}" ${t.id === g[side] ? 'selected' : ''}>${esc(t.coach)} · ${esc(t.abbr || t.name)}</option>`).join(''); };
  const fw = L().finalWeek || 13, wkOpts = w => Array.from({ length: fw + 1 }, (_, i) => i).map(x => `<option value="${x}" ${x === w ? 'selected' : ''}>Week ${x}</option>`).join('');
  return `<div class="card"><h2>Cracker Clash Builder · ${SN(s)}</h2><p class="muted small" style="margin:0">Seeds: ${tierCfg().map((x, i) => `<b>${esc(x.conf)}</b> ${(seeds[i] || []).map((t, j) => `${j + 1}. ${esc(t.coach)}`).join(', ')}`).join(' · ')}</p>
    <p class="small muted">Enter the conference and protected rival games in the schedule builder first: each coach gets the free games left of his 12, up to 3 (teams with more rivals or locked games get fewer). ${seeds.flat().filter(t => clashQuota(s, t.id) < 3).map(t => `<b>${esc(t.coach)}</b> (${esc(t.abbr || t.name)}): ${clashQuota(s, t.id)}`).join(' · ')}</p>
    <p class="small muted">The template skips the biggest mismatches (U1–L4, U2–L1, U3–L2, U4–L3) and ends with the bubble game, U4 vs L1. Coaches still short get a last-resort game: the best available matchup across any tiers except Tier 1 vs Tier 4. Edit anything below; nothing is saved until you publish.</p>
    ${warn.length ? `<div class="notice">${warn.map(esc).join('<br>')}</div>` : `<p class="small rs-okline">✓ Every coach has the series games that fit his schedule (up to 3), no repeats and no week clashes.</p>`}</div>
    <div class="card">${C.map((g, i) => `<div class="cl-row"><select class="cl-w" data-cl="${i}" data-f="week">${g.week == null ? '<option selected value="">No week</option>' : ''}${wkOpts(g.week)}</select><div class="cl-t"><select data-cl="${i}" data-f="away">${pairOpts(g, 'away')}</select><span class="muted">@</span><select data-cl="${i}" data-f="home">${pairOpts(g, 'home')}</select></div><div class="cl-b"><button class="sm ghost" data-act="clFlip" data-i="${i}" title="Swap home and away">⇄</button><button class="sm danger" data-act="clDel" data-i="${i}" title="Remove">✕</button></div></div>`).join('')}
    <div class="row" style="margin-top:10px"><button class="ghost sm" data-act="clAdd">+ Add a game</button><button class="ghost sm" data-act="clFill" title="Pairs coaches still short of series games: best available matchup, any tiers but 1 vs 4">Fill open slots</button><button class="ghost sm" data-act="clReset">Rebuild from the template</button><button class="gold" data-act="clPublish">Publish ${C.length} series games</button></div>
    <details style="margin-top:8px"><summary class="small"><b>List to copy into the game</b></summary><p class="small">${C.filter(g => g.week != null).sort((a, b) => a.week - b.week).map(g => `Week ${g.week}: ${esc(team(g.away).name)} @ ${esc(team(g.home).name)}`).join('<br>')}</p></details></div>`;
};
// Tiered postseason (This Week tab).
function tieredCcgView() {
  const lg = L(), s = lg.season, cts = D.games.filter(g => g.season === s && g.type === 'cct');
  if (!cts.length) {
    const z = seasonOutcome(s);
    return `<div class="card"><h2>Conference Title Games</h2><p class="muted small">Add each conference title game that has a coach in it (the top two teams in the conference play it). If two CPU teams play it, leave that conference blank: the best-finishing coach is its Tier Champion. Submitting posts lines on games between coaches and opens season awards voting.</p>
      ${tierCfg().map(x => { const ids = leagueTeams(s).filter(t => t.conf === x.conf).map(t => t.id), top = orderGroup(ids, s); return `<div class="row ccrow" data-conf="${esc(x.conf)}"><span class="crt-t t${x.t}">T${x.t}</span><b style="min-width:64px">${esc(x.conf)}</b><select class="ccU">${['<option value="">No coach in it</option>'].concat(top.map((id, i) => `<option value="${esc(id)}" ${i === 0 ? 'selected' : ''}>${esc(team(id).coach)} · ${esc(team(id).name)}</option>`)).join('')}</select> vs <input class="ccO" list="ccDL" placeholder="Opponent (CPU or coach)" style="width:170px"></div>`; }).join('')}
      <datalist id="ccDL">${programList().map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
      <div class="row" style="margin-top:8px"><label style="margin:0">Week</label><input id="ccW" type="number" value="${(lg.finalWeek || 13) + 1}" style="width:80px"></div></div>
      ${deskBlock()}<div class="card"><button data-act="openCct">Post conference title games & open awards voting</button></div>`;
  }
  return `<div class="card"><h2>Conference Title Results</h2><p class="muted">Enter the scores. Submitting settles bets, crowns the Tier Champions and moves the league to the playoff and bowls.</p></div>${scoreRows(cts)}${deskBlock()}<div class="card"><button data-act="finishCct">Submit conference title results</button></div>`;
}
function tieredPostView() {
  const lg = L(), s = lg.season, post = D.games.filter(g => g.season === s && (g.type === 'cfp' || g.type === 'bowl')), oc = seasonOutcome(s), z = tierZones(s);
  // Three parts in order: the games (as they're set and played), the awards, then finalize. Parts 2-3 fold away
  // until they're needed, so the screen stays short.
  const left = post.filter(g => !played(g)).length, allIn = post.length && !left;
  return `<div class="stepper"><div class="st ${allIn ? 'done' : 'on'}"><b>${allIn ? '✓' : 1}</b><span>Games</span></div><i></i><div class="st ${allIn ? 'on' : ''}"><b>2</b><span>Awards</span></div><i></i><div class="st"><b>3</b><span>Finalize</span></div></div>
    <datalist id="ccDL">${programList().map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
    <div class="card"><h2>Playoff & Bowls</h2><p class="muted small">Add every playoff or bowl game a coach plays in (against a CPU team too). Lines are posted only on games between two coaches. Enter scores as games finish.${post.length ? ` <b>${left ? `${left} still to play.` : 'All games are in.'}</b>` : ''}</p>
    ${post.length ? scoreRows(post) : '<p class="muted">None added.</p>'}
    <div class="row"><input id="pW" type="number" value="${Math.max(curWeek(lg), ...post.map(g => g.week))}" style="width:70px" title="Week"><select id="pType"><option value="cfp1">CFP First Round</option><option value="cfp2">CFP Quarterfinal</option><option value="cfp3">CFP Semifinal</option><option value="cfp4">National Championship</option><option value="bowl">Bowl game</option></select>
      <select id="pA">${teamOpts('', 'Coach team', t => !!tierOfTeam(t))}</select> vs <input id="pO" list="ccDL" placeholder="Opponent" style="width:150px"><input id="pSA" type="number" min="1" max="12" placeholder="Seed" title="Coach team's playoff seed (1-12)" style="width:64px"><input id="pSO" type="number" min="1" max="12" placeholder="Opp. seed" title="Opponent's playoff seed (1-12)" style="width:84px"><input id="pNote" placeholder="Bowl name" style="width:130px"><button class="ghost" data-act="addPostT">Add</button></div><datalist id="ccDL">${programList().map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
    ${post.length ? `<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="gold" data-act="postBowlLines">Post lines & open betting</button><button class="ghost" data-act="toggleBet">${lg.bettingOpen ? 'Lock betting' : 'Unlock betting'}</button><button data-act="saveBowls">Save scores & settle bets</button></div>` : ''}</div>
    <div class="card"><h3 style="margin-top:0">Titles</h3>${oc.tiers.map(x => `<p class="small"><span class="crt-t t${x.t}">T${x.t}</span> <b>${esc(x.conf)}</b>: ${x.coach ? `${esc(x.coach)} (${esc(team(x.teamId).name)}) · ${esc(x.how)}` : '—'}${x.final ? ' ✓' : ''}</p>`).join('')}<p class="small"><b>League champion:</b> ${oc.champ ? `${esc(oc.champ.coach)} · ${esc(oc.champ.how)}${oc.champ.final ? ' ✓' : ' (so far)'}` : '—'}</p>
      <h3>Promotion & relegation</h3>${z.map(x => `<p class="small"><span class="crt-t t${x.t}">T${x.t}</span> <b>${esc(x.conf)}</b>: ${x.up ? `▲ ${esc(team(x.up).coach)}` : ''}${x.up && x.down ? ' · ' : ''}${x.down ? `▼ ${esc(team(x.down).coach)}` : ''}</p>`).join('')}<p class="small muted">By finish in each tier as of now (top finisher up, last place down). Make the moves at the in-game realignment stage, then update teams on the New Season tab.</p></div>
    <details class="fold-sec" data-keepopen="tpAwards" ${kOpen('tpAwards', allIn)}><summary><b>2 · Awards</b> <span class="muted small">check the winners before you finalize</span></summary>${votingLine()}${awardsReview(true)}</details>
    <details class="fold-sec" data-keepopen="tpFinal" ${kOpen('tpFinal', allIn)}><summary><b>3 · Finalize ${SN(s)}</b> <span class="muted small">writes the champions, moves and awards to History</span></summary>
      <div class="card"><label>Season notes for History (optional)</label><textarea id="sNotes" rows="2"></textarea></div>
      ${deskBlock()}<div class="card"><button data-act="finalize">Finalize ${SN(s)} & update History</button></div></details>`;
}
// Next season's tiers, worked out from the season just finalized:
//   1. promotion & relegation from the final standings (each Tier Champion up, each last place down);
//   2. coaches who played outside the tiers (mid-season joiners) join the bottom tier;
//   3. the tiers are evened out (tierSizes: extra spots go to the lowest tiers). A short tier takes the best finisher
//      left in the tier below (its runner-up, since the champion already moved up); a crowded tier sends its last
//      finisher left down. This runs from Tier 1 down. A coach who already moved this offseason doesn't move again.
// Coaches who changed jobs count under their new team. Everything only changes the site: make the same moves at the
// game's realignment stage.
// Once the moves are applied, promotion isn't run again: a coach added later in the offseason still joins and evens out.
const joinSkip = lg => ST.joinSkip || lg.promoSkip || [];
function tierPlan(lg = L(), skip = new Set(joinSkip(lg))) {
  const prev = D.history.find(h => h.season === lg.season && tiered(h.season)); if (!prev || !Array.isArray(prev.moves)) return null;
  const T = tierCfg(), k = T.length, ci = c => canonCoach(c || '').toLowerCase();
  // Last season's finish in each tier, best first, by coach (saved at finalize; worked out again for older seasons).
  const fin = T.map(x => { const m = prev.moves.find(q => q.conf === x.conf) || {};
    return (m.coaches && m.coaches.length ? m.coaches : orderGroup(leagueTeams(prev.season).filter(t => t.conf === x.conf).map(t => t.id), prev.season).map(id => team(id).coach)).map(ci); });
  const lineup = T.map(x => D.teams.filter(t => isUserTeam(t) && !t.outside && t.conf === x.conf).map(t => t.id)), at = {};
  lineup.forEach((ids, t) => ids.forEach(id => { at[id] = t; }));
  const rank = id => { const t = at[id], i = t == null ? -1 : fin[t].indexOf(ci(team(id).coach)); return i < 0 ? 999 : i; };
  const moves = [], moved = new Set();
  const move = (id, from, to, why) => { if (from >= 0) lineup[from] = lineup[from].filter(x => x !== id); lineup[to].push(id); at[id] = to; if (why !== 'join') moved.add(id);
    moves.push({ team: id, coach: team(id).coach, from: from >= 0 ? T[from].conf : (team(id).conf || 'outside the tiers'), to: T[to].conf, dir: why === 'join' ? 'join' : to < from ? 'up' : 'down', why }); };
  // 1. Promotion & relegation.
  const applied = lg.promoApplied === prev.season, pr = [];
  if (applied) (lg.promoMoved || []).forEach(id => moved.add(id));
  else prev.moves.forEach(m => { const i = T.findIndex(x => x.conf === m.conf); if (i < 0) return;
    const find = (tid, c) => { const t = D.teams.find(x => x.id === tid && isUserTeam(x) && ci(x.coach) === ci(c)) || D.teams.find(x => isUserTeam(x) && !x.outside && ci(x.coach) === ci(c) && tierOfConf(x.conf)); return t && at[t.id] === i ? t.id : null; };
    const up = m.up && i > 0 ? find(m.upTeam, m.up) : null, dn = m.down && i < k - 1 ? find(m.downTeam, m.down) : null;
    if (up) pr.push([up, i, i - 1, 'promo']); if (dn) pr.push([dn, i, i + 1, 'promo']); });
  pr.forEach(a => move(...a));
  // 2. Coaches from outside the tiers join the bottom tier (unless the commissioner unticked them).
  const outside = D.teams.filter(t => isUserTeam(t) && (t.outside || !tierOfConf(t.conf)));
  outside.filter(t => !skip.has(t.id)).forEach(t => move(t.id, -1, k - 1, 'join'));
  // 3. Even out the sizes.
  const total = lineup.reduce((a, x) => a + x.length, 0), sizes = tierSizes(total, k);
  for (let t = 0; t < k - 1; t++) {
    while (lineup[t].length < sizes[t]) { const c = lineup[t + 1].filter(id => !moved.has(id)).sort((a, b) => rank(a) - rank(b))[0]; if (!c) break; move(c, t + 1, t, 'size'); }
    while (lineup[t].length > sizes[t]) { const c = lineup[t].filter(id => !moved.has(id)).sort((a, b) => rank(b) - rank(a))[0]; if (!c) break; move(c, t, t + 1, 'size'); }
  }
  // The site's saved lineup after these moves: a P4 conference keeps 9 teams in the game, so one that gains a coach
  // sends a CPU team out (and one that loses a coach takes one in).
  const F = fbsWith(moves.map(m => [m.team, m.to])), off = F ? T.map(x => ({ conf: x.conf, n: (F.confs[x.conf] || []).length })).filter(x => x.n !== 9) : [];
  return { season: prev.season, moves, sizes, total, outside, applied, off };
}
// Every FBS team's conference as it is in the game (Restart and New Season share it).
const fbsEditor = (open = false) => `<details class="fold-sec" style="margin-top:10px" ${open ? 'open' : ''}><summary><b>Every team's conference</b> <span class="muted small">${L().fbs ? `saved for ${esc(SN(L().fbs.season))} ✓` : 'not saved yet'}</span></summary>
      <p class="small muted" style="margin:0 0 6px">One conference per line, as it is in the game after realignment: <code>ACC: Georgia Tech, Michigan, …</code>. The site uses it to mark coach vs CPU conference games on the schedules and to show each CPU team's conference.</p>
      <textarea id="fbsText" rows="10" style="width:100%">${esc(fbsText())}</textarea><button class="gold" data-act="fbsSave" style="margin-top:6px">Check and save the conferences</button></details>`;
function promoCard(lg) {
  if (!lg.tiers || lg.phase !== PHASES.PRE) return '';
  const pm = tierPlan(lg), T = tierCfg(), last = T[T.length - 1].conf, skip = joinSkip(lg);
  const coachOpts = userTeams().slice().sort((a, b) => a.coach.localeCompare(b.coach)).map(t => `<option value="${esc(t.id)}">${esc(t.coach)} (${esc(t.name)})</option>`).join('');
  const why = m => m.why === 'join' ? 'new coach' : m.why === 'promo' ? (m.dir === 'up' ? 'Tier Champion' : 'last place') : m.dir === 'up' ? `next best finisher, fills the open ${esc(m.to)} spot` : `last finisher left, the ${esc(m.from)} has one too many`;
  const icon = m => m.dir === 'join' ? '➕' : m.dir === 'up' ? '▲' : '▼';
  const list = ms => ms.length ? `<ul class="small">${ms.map(m => `<li>${icon(m)} <b>${esc(m.coach)}</b> (${esc(team(m.team).name)}): ${esc(m.from)} → ${esc(m.to)} <span class="muted">· ${why(m)}</span></li>`).join('')}</ul>` : '';
  const cpuNote = !pm || !pm.off.length ? '' : `<p class="small">Each tier conference has 9 teams in the game. ${pm.applied && !pm.moves.length ? 'Right now' : 'After these moves'}: ${pm.off.map(x => `the ${esc(x.conf)} has <b>${x.n}</b>, so move ${Math.abs(x.n - 9)} CPU team${Math.abs(x.n - 9) === 1 ? '' : 's'} ${x.n > 9 ? 'out' : 'in'}`).join('; ')}. Then match it under Every team's conference below.</p>`;
  return `<div class="card"><h2>Promotion, relegation & tier sizes</h2>
    ${!pm ? '<p class="muted small">Finalize the season first: the moves come from its final standings.</p>' : `
    <p class="muted small" style="margin-top:0">${pm.applied ? 'Promotion and relegation are applied. A coach added since then joins here.' : `From ${SN(pm.season)}'s final standings: promotion and relegation first, then new coaches join the ${esc(last)}, then the tiers are evened out. Make the same moves at the game's realignment stage.`}</p>
    ${pm.outside.length ? `<p class="small" style="margin-bottom:4px"><b>Joining the tiers from outside</b> <span class="muted">(untick anyone who isn't joining yet)</span></p>${pm.outside.map(t => `<label class="story-chk"><input type="checkbox" data-joinskip="${esc(t.id)}" ${skip.includes(t.id) ? '' : 'checked'}> ${esc(t.coach)} (${esc(t.name)})</label>`).join('')}` : '<p class="small muted">New coach joining? Add him first under Teams & Coaches → Add a coach from outside the tiers.</p>'}
    <p class="small" style="margin:10px 0 4px"><b>${pm.total} coaches: ${pm.sizes.map((n, i) => `${esc(T[i].conf)} ${n}`).join(' · ')}</b></p>
    ${list(pm.moves)}${cpuNote}
    ${pm.moves.length ? '<button class="gold" data-act="applyPromo">Apply these moves</button>' : pm.applied ? '<p class="small">✓ Applied. Standings and schedules use the new conferences.</p>' : '<p class="muted small">No moves.</p>'}`}
    <h3>A coach took another job</h3><p class="muted small" style="margin-top:0">His new team takes his old team's place in his conference; the old team goes back to the CPU.</p>
    <div class="row"><select id="jobFrom"><option value="">Coach…</option>${coachOpts}</select>${programSelect('id="jobTo" style="max-width:190px"', '')}<button class="ghost" data-act="jobChange">Move coach</button></div>
    ${pm ? fbsEditor() : ''}</div>`;
}
document.addEventListener('change', e => { const b = e.target.closest && e.target.closest('[data-joinskip]'); if (!b) return; const id = b.dataset.joinskip, s = new Set(joinSkip(L())); b.checked ? s.delete(id) : s.add(id); ST.joinSkip = [...s]; render(); });
const drNight = () => ({ on: !!$('#drNightOn')?.checked, from: $('#drNightFrom')?.value || '00:00', to: $('#drNightTo')?.value || '09:00' });
// A drafted coach with an account is linked to his team right away (the bot does the same for picks it records).
async function linkPick(coach, teamId) {
  const u = D.users.find(x => String(x.name).toLowerCase() === String(coach).toLowerCase()), sd = restartSeeds().find(x => x.coach.toLowerCase() === String(coach).toLowerCase()), pr = progById(teamId) || {}, ex = D.teams.find(t => t.id === teamId);
  const ops = [{ op: 'set', col: 'teams', id: teamId, data: { ...(ex ? {} : { name: pr.name || teamId, abbr: lookupAbbr(pr.name || '') || pr.abbr || '', color: lookupColor(pr.name || '') || '', ovr: null, off: null, def: null, div: '' }), conf: sd ? sd.tier.conf : (ex && ex.conf) || '', coach, uid: u ? u.id : '' } }];
  if (u) ops.push({ op: 'set', col: 'users', id: u.id, data: { teamId } });
  await batch(ops);
}
Object.assign(ACT, {
  async applyPromo() {
    const lg = L(), pm = tierPlan(lg); if (!pm || !pm.moves.length) return;
    if (!confirm(`Move ${pm.moves.length} coach${pm.moves.length === 1 ? '' : 'es'}? Next season's tiers: ${pm.sizes.join('-')}.\n` + pm.moves.map(m => `${m.coach}: ${m.from} → ${m.to}`).join('\n'))) return;
    // One final conference per team, whatever steps got it there.
    const to = {}; pm.moves.forEach(m => { to[m.team] = m.to; }); const ids = Object.keys(to), fb = fbsWith(Object.entries(to));
    const movedNow = [...new Set([...(pm.applied ? lg.promoMoved || [] : []), ...pm.moves.filter(m => m.why !== 'join').map(m => m.team)])];
    await batch([...ids.map(id => ({ op: 'set', col: 'teams', id, data: { conf: to[id], outside: false } })), { op: 'set', col: 'meta', id: 'league', data: { promoApplied: pm.season, promoMoved: movedNow, promoSkip: joinSkip(lg).filter(id => !to[id]), ...(fb ? { fbs: fb } : {}) } }]);
    dropTeamEdits(ids, ['conf', 'outside']); ST.joinSkip = null; flash(`Moves applied. Next season's tiers are ${pm.sizes.join('-')}.`);
  },
  async jobChange() {
    const from = $('#jobFrom').value, toName = $('#jobTo').value, to = toName ? slug(toName) : '', old = team(from); if (!from || !to) return flash('Pick the coach and his new team.');
    if (to === from) return; const ex = D.teams.find(t => t.id === to);
    if (ex && isUserTeam(ex)) return flash(`${ex.name} already has a coach (${ex.coach}).`);
    const pr = progById(to) || {}, u = D.users.find(x => x.teamId === from || String(x.name).toLowerCase() === String(old.coach).toLowerCase());
    if (!confirm(`${old.coach} leaves ${old.name} for ${ex ? ex.name : toName} and keeps his spot in the ${old.conf}?`)) return;
    const ops = [{ op: 'set', col: 'teams', id: to, data: { ...(ex ? {} : { name: toName, abbr: lookupAbbr(toName) || pr.abbr || '', color: lookupColor(toName) || '#777777', ovr: null, off: null, def: null, div: '' }), conf: old.conf, outside: false, coach: old.coach, uid: old.uid || (u ? u.id : '') } },
      { op: 'set', col: 'teams', id: from, data: { coach: '', uid: '', conf: '' } }];
    { const fb = fbsWith([[to, old.conf], [from, fbsConf(to)]]); if (fb) ops.push({ op: 'set', col: 'meta', id: 'league', data: { fbs: fb } }); }   // the two schools trade places
    if (u) ops.push({ op: 'set', col: 'users', id: u.id, data: { teamId: to } });
    await batch(ops); dropTeamEdits([from, to], ['conf', 'outside', 'coach', 'uid']); flash(`${old.coach} moved to ${ex ? ex.name : toName}. Update the new team's ratings and playbooks below.`);
  },
  async rsStart() {
    const withTeam = D.users.filter(u => u.teamId && isUserTeam(team(u.teamId))).map(u => u.name), fresh = D.users.filter(u => !u.teamId).map(u => u.name);
    await put('meta', 'league', { restart: { coaches: withTeam.concat(fresh), newOrder: fresh, seeded: false, checks: {} } }); render();
  },
  async rsFinish() { if (!confirm('Close the restart checklist? The Restart tab goes away.')) return; await put('meta', 'league', { restart: { ...RS(), done: true } }); ST.tab = 'advance'; flash('Restart complete.'); },
  async endEarly() {
    const lg = L(), s0 = lg.season, wk = Math.max(0, lg.week - 1);
    if (!confirm(`End ${SN(s0)} early? Open bets are refunded and the ${D.games.filter(g => g.season === s0 && !played(g)).length} unplayed games are removed. This can't be undone.`)) return;
    const ops = D.wagers.filter(w => w.season === s0 && w.status === 'open' && !w.deleted).map(w => ({ op: 'set', col: 'wagers', id: w.id, data: { status: 'void', payout: 0, settledAt: Date.now(), note: 'Season ended early' } }));
    D.games.filter(g => g.season === s0 && !played(g)).forEach(g => ops.push({ op: 'del', col: 'games', id: g.id }));
    D.invites.filter(i => i.season === s0).forEach(i => ops.push({ op: 'del', col: 'invites', id: i.id }));
    await batch(ops);
    await put('history', String(s0), { season: s0, endedEarly: true, endedWeek: wk, notes: `Ended early after ${wkName(wk, s0)} for the Season ${seasonNum(s0) + 1} restart.`, awards: [], moments: [] }, false);
    await put('meta', 'league', { phase: PHASES.PRE, pre: false, bettingOpen: false, futures: { ...(lg.futures || {}), open: false }, tierFutures: { ...(lg.tierFutures || {}), open: false }, awards: { ...(lg.awards || {}), open: false } });
    ST.rsOpen = 'coaches'; flash(`${SN(s0)} ended early. Open bets refunded and the unplayed schedule cleared.`);
  },
  async rsSaveCoaches() {
    const lines = id => $(id).value.split('\n').map(x => x.trim()).filter(Boolean);
    await put('meta', 'league', { restart: { ...RS(), coaches: lines('#rsCoaches'), newOrder: lines('#rsNew'), order: null, seeded: false } });
    flash('Coaches saved.');
  },
  async rsMove(t) { const seeds = restartSeeds().map(x => x.coach), i = +t.dataset.i, j = i + +t.dataset.d; [seeds[i], seeds[j]] = [seeds[j], seeds[i]]; await put('meta', 'league', { restart: { ...RS(), order: seeds, seeded: false } }); render(); },
  async rsSeedReset() { await put('meta', 'league', { restart: { ...RS(), order: null, seeded: false } }); render(); },
  async rsSeeded() { await put('meta', 'league', { restart: { ...RS(), seeded: true, order: restartSeeds().map(x => x.coach) } }); ST.rsOpen = 'draft'; flash('Seeding and tiers confirmed. They set the draft order.'); },
  async rsCheck(t) { await put('meta', 'league', { restart: { ...RS(), checks: { ...(RS().checks || {}), [t.dataset.k]: t.checked } } }); render(); },
  async drSetup() { const st = $('#drStart').value; await put('meta', 'league', { draft: { season: nextKey(), status: 'setup', order: draftOrderFromSeeds(), start: st ? new Date(st).getTime() : 0, clock: Math.max(5, +$('#drClock').value || 60) * 60000, night: drNight(), pauses: [] } }); render(); },
  async drSave() { const st = $('#drStart').value; await put('meta', 'league', { draft: { ...L().draft, start: st ? new Date(st).getTime() : 0, clock: Math.max(5, +$('#drClock').value || 60) * 60000, night: drNight() } }); flash('Draft saved.'); },
  async drLive() { const Dr = L().draft; await put('meta', 'league', { draft: { ...Dr, status: 'live', start: Dr.start && Dr.start > Date.now() - 864e5 ? Dr.start : Date.now() } }); flash('The draft is live. The first coach is on the clock.'); },
  // Pause / resume stop and start the pick clock without stopping the draft: coaches can still pick while it's paused.
  async drPause() { const Dr = L().draft; await put('meta', 'league', { draft: { ...Dr, pauses: [...(Dr.pauses || []).filter(p => p && p.to != null), { from: Date.now(), to: null }] } }); flash('Clock paused. Tap Resume the clock to start it again.'); },
  async drResume() { const Dr = L().draft, now = Date.now(); await put('meta', 'league', { draft: { ...Dr, pauses: (Dr.pauses || []).map(p => p && p.to == null ? { ...p, to: now } : p) } }); flash('Clock running again.'); },
  async drDone() { await put('meta', 'league', { draft: { ...L().draft, status: 'done' } }); ST.rsOpen = 'realign'; flash('Draft closed.'); },
  async drUndo(t) { if (!confirm('Undo this pick? The coach goes back to waiting.')) return; await batch([{ op: 'del', col: 'draft', id: t.dataset.id }]); render(); },
  // Results of a draft run outside the site (e.g. done in Discord before the update went live): save every pick,
  // link each coach to his team and tier conference, and close the draft. league.draft.offline tells the bot to post
  // the results and recap instead of running the draft.
  async fcsSave() {
    const names = [...new Set(($('#fcsText').value || '').split('\n').map(x => x.trim()).filter(Boolean))], o = +$('#fcsOvr').value ? Math.max(20, Math.min(99, Math.round(+$('#fcsOvr').value))) : 0;
    const clash = names.filter(n => idOfName(n) && !isFcs(idOfName(n)) || lookupProgram(n)); if (clash.length) return alert(`These are FBS teams, not FCS: ${clash.join(', ')}`);
    await put('meta', 'league', { fcs: names, fcsOvr: o }); flash(`${names.length} FCS teams saved${o ? ` (overall ${o})` : ''}.`);
  },
  async fbsSave() {
    const s = nextKey(), confs = {}, bad = [], seen = {};
    ($('#fbsText').value || '').split('\n').map(l => l.trim()).filter(Boolean).forEach(l => {
      const i = l.indexOf(':'); if (i < 1) return bad.push(`${l}: not "Conference: team, team"`);
      const c = l.slice(0, i).trim(), ids = confs[c] || (confs[c] = []);
      l.slice(i + 1).split(',').map(x => x.trim()).filter(Boolean).forEach(x => { const id = matchSchool(x);
        if (!id) return bad.push(`${c}: can't find "${x}"`); if (seen[id]) return bad.push(`${team(id).name} is in ${seen[id]} and ${c}`); seen[id] = c; ids.push(id); }); });
    if (!Object.keys(confs).length) return flash('Paste the conferences first.');
    rsTeams().forEach(t => { const c = seen[t.id]; if (t.conf && tierOfConf(t.conf) && c !== t.conf) bad.push(`${t.name} (${t.coach}) should be in the ${t.conf}${c ? `, not the ${c}` : ''}`); });
    if (bad.length) return alert('Fix these first:\n' + bad.join('\n'));
    const sum = Object.entries(confs).map(([c, ids]) => `${c}: ${ids.length}`).join(' · ');
    if (!confirm(`Save ${Object.keys(seen).length} teams in ${Object.keys(confs).length} conferences for ${SN(s)}?\n\n${sum}`)) return;
    await put('meta', 'league', { fbs: { season: s, confs } }); flash(`Conferences saved: ${sum}.`);
  },
  async drBulk() {
    const seeds = restartSeeds(), byName = n => seeds.find(x => x.coach.toLowerCase() === String(n).trim().toLowerCase());
    const rows = ($('#drBulk').value || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const m = l.replace(/^\s*\d+[.)]\s*/, '').match(/^(.+?)\s*(?:—|–|-|:|\|)\s*(.+)$/); if (!m) return { line: l, err: 'not "Coach — Team"' };
      const sd = byName(m[1]), id = matchSchool(m[2]); return { line: l, coach: sd ? sd.coach : m[1].trim(), team: id, err: !sd ? `${m[1].trim()} isn't in the seeding` : !id ? `can't find the school "${m[2].trim()}"` : '' }; });
    if (!rows.length) return flash('Paste the picks first.');
    const dupT = rows.filter((r, i) => r.team && rows.findIndex(x => x.team === r.team) !== i), dupC = rows.filter((r, i) => r.coach && rows.findIndex(x => x.coach === r.coach) !== i);
    const bad = rows.filter(r => r.err).map(r => `${r.line}: ${r.err}`).concat(dupT.map(r => `${progName(r.team)} is picked twice`), dupC.map(r => `${r.coach} is listed twice`));
    const missing = seeds.filter(x => !rows.some(r => r.coach === x.coach)).map(x => x.coach);
    if (bad.length) return alert('Fix these first:\n' + bad.join('\n'));
    if (!confirm(`Save ${rows.length} picks and close the draft?\n\n` + rows.map((r, i) => `${i + 1}. ${r.coach}: ${progName(r.team)} (${byName(r.coach).tier.conf})`).join('\n') + (missing.length ? `\n\nNot in the list: ${missing.join(', ')}` : ''))) return;
    const s = nextKey(), t0 = Date.now() - rows.length * 60000, Dr0 = L().draft || {};
    await put('meta', 'league', { draft: { season: s, status: 'done', offline: true, order: rows.map(r => r.coach), start: t0, clock: +Dr0.clock || DRAFT_CLOCK, night: Dr0.night || null, pauses: [] } });
    const ids = new Set(), ops = rows.map((r, i) => { const u = D.users.find(x => String(x.name).toLowerCase() === r.coach.toLowerCase());
      return { op: 'set', col: 'draft', id: `${s}_${u ? u.id : slug(r.coach)}`, merge: false, data: { season: s, coach: r.coach, uid: u ? u.id : '', team: r.team, at: t0 + i * 60000, by: 'admin' } }; });
    ops.forEach(o => ids.add(o.id)); (D.draft || []).filter(d => d.season === s && !ids.has(d.id)).forEach(d => ops.push({ op: 'del', col: 'draft', id: d.id }));
    await batch(ops);
    for (const r of rows) await linkPick(r.coach, r.team);
    ST.rsOpen = 'realign'; flash(`${rows.length} picks saved and linked. The draft is closed; next is the in-game realignment.`);
  },
  async drAssign(t) {
    const c = t.dataset.coach, v = $(`.drAssign[data-coach="${CSS.escape(c)}"]`).value, id = idOfName(v), ds = draftState();
    if (!id) return alert('Pick a team from the list.'); if (ds.taken.has(id)) return alert('That team is taken.');
    const u = D.users.find(x => String(x.name).toLowerCase() === c.toLowerCase());
    await put('draft', `${ds.season}_${u ? u.id : slug(c)}`, { season: ds.season, coach: c, uid: u ? u.id : '', team: id, at: Date.now(), by: 'admin' }, false);
    await linkPick(c, id); render();
  },
  async rsApply() {
    const ds = draftState(), next = nextKey(), seeds = restartSeeds(); if (!ds || !ds.done) return alert('Finish the draft first.');
    if (!confirm(`Apply ${ds.made.length} drafted teams and turn on tiered conferences from ${SN(next)}?`)) return;
    const ops = [], picked = new Set(ds.made.map(p => p.team));
    D.teams.filter(t => isUserTeam(t) && !picked.has(t.id)).forEach(t => ops.push({ op: 'set', col: 'teams', id: t.id, data: { coach: '', uid: '' } }));
    ds.made.forEach(p => {
      const sd = seeds.find(x => x.coach.toLowerCase() === p.coach.toLowerCase()), u = D.users.find(x => String(x.name).toLowerCase() === p.coach.toLowerCase()), pr = progById(p.team) || {};
      const ex = D.teams.find(t => t.id === p.team);
      ops.push({ op: 'set', col: 'teams', id: p.team, data: { ...(ex ? {} : { name: pr.name || p.team, abbr: pr.abbr || '', color: '', ovr: null, off: null, def: null }), conf: sd ? sd.tier.conf : '', div: '', coach: p.coach, uid: u ? u.id : '' } });
      if (u) ops.push({ op: 'set', col: 'users', id: u.id, data: { teamId: p.team } });
    });
    ops.push({ op: 'set', col: 'meta', id: 'league', data: { tiers: { from: next, list: tierCfg() } } });
    await batch(ops); ST.rsOpen = 'ratings'; flash('Teams applied and tiered conferences are on.');
  },
  async rsSaveRatings() { const ops = []; $$('#rsRate tr[data-rteam]').forEach(tr => { const d = {}; tr.querySelectorAll('input[data-k]').forEach(i => { d[i.dataset.k] = i.value === '' ? null : +i.value; }); ops.push({ op: 'set', col: 'teams', id: tr.dataset.rteam, data: d }); }); await batch(ops); flash('Ratings saved.'); },
  async rbSave() { const rb = rulebookParse($('#rbText').value); if (!rb.length) return alert('Add at least one section.'); await put('meta', 'league', { rulebook: rb }); flash('Rules published.'); },
  async rbDefault() { if (!confirm('Replace the text with the Season 5 rules?')) return; $('#rbText').value = rulebookText(RULEBOOK_S5); },
  sbPick(t) { ST.schedT = t.dataset.t; render(); },
  async sbAdd(t) {
    const w = +t.dataset.w, s = ST.schedS || nextKey(), ts = schedTeams(s), cur = ts.find(x => x.id === ST.schedT) || ts[0];
    const opp = idOfName($(`.sbOpp[data-w="${w}"]`).value), ha = $(`.sbHA[data-w="${w}"]`).value, cf = $(`.sbCf[data-w="${w}"]`).checked;
    if (!opp) return alert('Type an opponent from the list.'); if (opp === cur.id) return alert('Pick a different team.');
    if (byeWeeks(s, opp).includes(w)) return alert(`Week ${w} is ${team(opp).name}'s locked bye week.`);
    if (!isFcs(opp) && D.games.some(g => g.season === s && g.week === w && (g.home === opp || g.away === opp) && (g.type || 'reg') === 'reg')) return alert(`${team(opp).name} already has a game in Week ${w}.`);   // an FCS team can play several schools in one week
    const dup = D.games.find(g => g.season === s && (g.type || 'reg') === 'reg' && [g.home, g.away].includes(opp) && [g.home, g.away].includes(cur.id));
    if (dup) return alert(`${cur.name} and ${team(opp).name} already play in Week ${dup.week}. A rival who is another coach's team only needs adding once: it shows on both schedules.`);
    const ot = team(opp), coachOpp = isUserTeam(ot) && tierOfConf(ot.conf), sameConf = coachOpp && ot.conf === cur.conf, fcs = isFcs(opp);   // an FCS team is always the road team
    await put('games', newId(), { ...savedRival(cur.id, opp), season: s, week: w, type: 'reg', home: ha === 'a' && !fcs ? opp : cur.id, away: ha === 'a' && !fcs ? cur.id : opp, neutral: ha === 'n' && !fcs, cg: coachOpp ? sameConf : !fcs && (cf || (!!fbsConf(opp, s) && fbsConf(opp, s) === cur.conf)), homeScore: null, awayScore: null }, false);
    render();
  },
  async sbBye(t) {
    const w = +t.dataset.w, s = ST.schedS || nextKey(), ts = schedTeams(s), cur = ts.find(x => x.id === ST.schedT) || ts[0];
    const all = JSON.parse(JSON.stringify(L().byes || {})), mine = new Set(byeWeeks(s, cur.id));
    if (mine.has(w)) mine.delete(w); else { if (!confirm(`Lock Week ${w} as ${cur.name}'s bye week? No game can go there, and the Cracker Clash builder skips it.`)) return; mine.add(w); }
    (all[s] ||= {})[cur.id] = [...mine].sort((a, b) => a - b);   // an empty list stays: a merged save keeps a deleted key
    await put('meta', 'league', { byes: all }); render();
  },
  async sbDel(t) { await batch([{ op: 'del', col: 'games', id: t.dataset.id }]); render(); },
  async sbRv(t) { const g = D.games.find(x => x.id === t.dataset.id); if (!g) return;
    const k = rvKey(g.home, g.away);   // remembered for these two schools: later games between them are marked as they're added
    if (g.rv) { await batch([{ op: 'set', col: 'games', id: g.id, data: { rv: false, rvName: '' } }, { op: 'set', col: 'meta', id: 'league', data: { rvPairs: { [k]: '' } } }]); return render(); }
    const n = prompt(`Rivalry name for ${team(g.away).name} at ${team(g.home).name}? Leave blank for just "Rivalry". The site remembers it for every future game between these schools.`, ''); if (n === null) return;
    const nm = String(n).trim().slice(0, 40);
    await batch([{ op: 'set', col: 'games', id: g.id, data: { rv: true, rvName: nm } }, { op: 'set', col: 'meta', id: 'league', data: { rvPairs: { [k]: nm || 'Rivalry' } } }]); render(); },
  async sbConf(t) { const g = D.games.find(x => x.id === t.dataset.id); await put('games', g.id, { cg: !g.cg }); render(); },
  clFlip(t) { const g = ST.clash[+t.dataset.i]; [g.home, g.away] = [g.away, g.home]; g.saved = false; render(); },
  clDel(t) { const g = ST.clash[+t.dataset.i]; if (g.id) (ST.clashDel ||= []).push(g.id); ST.clash.splice(+t.dataset.i, 1); render(); },
  clAdd() { const s = nextKey(), sd = clashSeeds(s); ST.clash.push({ home: sd[1][0].id, away: sd[0][0].id, week: null }); render(); },
  clFill() { const n = clashFill(nextKey(), ST.clash); render(); flash(n ? `${n} last-resort series game${n === 1 ? '' : 's'} added (best available, any tiers but 1 vs 4). Check them, then publish.` : 'No open slots left that two coaches can fill together.'); },
  clReset() { if (!confirm('Rebuild the series from the template? Your edits are lost.')) return; (ST.clashDel ||= []).push(...ST.clash.filter(g => g.id).map(g => g.id)); ST.clash = clashDraft(nextKey()); render(); },
  async clPublish() {
    const s = nextKey(), C = ST.clash.filter(g => g.week != null);
    if (C.length < ST.clash.length && !confirm(`${ST.clash.length - C.length} game(s) have no week and won't be published. Publish the rest?`)) return;
    const ops = (ST.clashDel || []).map(id => ({ op: 'del', col: 'games', id }));
    C.forEach(g => ops.push({ op: 'set', col: 'games', id: g.id || newId(), data: { season: s, week: g.week, type: 'reg', home: g.home, away: g.away, neutral: false, ccs: true, cg: false, ...(g.id ? {} : { ...savedRival(g.home, g.away), homeScore: null, awayScore: null }) } }));
    await batch(ops); ST.clash = null; ST.clashDel = []; flash(`${C.length} Cracker Clash Series games are on the schedule.`);
  },
  async openCct() {
    const lg = L(), wk = +$('#ccW').value, ops = [];
    for (const row of $$('.ccrow')) {
      const u = row.querySelector('.ccU').value, o = idOfName(row.querySelector('.ccO').value);
      if (!u) continue; if (!o) return alert(`Type the ${row.dataset.conf} title game opponent.`);
      ops.push({ op: 'set', col: 'games', id: `g${lg.season}_cct_${slug(row.dataset.conf)}`, data: { season: lg.season, week: wk, type: 'cct', conf: row.dataset.conf, home: u, away: o, neutral: true, homeScore: null, awayScore: null } });
    }
    if (ops.length) await batch(ops);
    await batch(lineOps(wk));
    await put('meta', 'league', { week: wk, bettingOpen: true, desk: deskValue(), awards: { open: true, season: lg.season, categories: [], results: [] } });
    if (!ops.length) await put('meta', 'league', { phase: PHASES.POST, week: wk + 1, bettingOpen: false });
    ST.desk = 'no'; flash(ops.length ? `${ops.length} conference title game${ops.length === 1 ? '' : 's'} posted. Awards voting is open.` : 'No coach in a title game: moved on to the playoff and bowls. Awards voting is open.');
  },
  async finishCct() {
    const lg = L(), cts = D.games.filter(g => g.season === lg.season && g.type === 'cct'), { missing } = readScores(cts);
    if (missing.length) return alert('Enter every conference title score first.');
    await saveScoresAndSettle(cts);
    await put('meta', 'league', { phase: PHASES.POST, week: Math.max(...cts.map(g => g.week)) + 1, bettingOpen: false, desk: deskValue() });
    ST.desk = 'no'; flash('Conference titles are in. Add playoff and bowl games as they\'re set.');
  },
  async addPostT() {
    // Playoff seeds place games in the real bracket; a team's seed from an earlier round is reused when left blank.
    const seedFor = (tid, v) => { if (+v >= 1 && +v <= 12) return +v; const g = D.games.find(x => x.season === L().season && x.type === 'cfp' && (x.home === tid ? +x.homeSeed : x.away === tid ? +x.awaySeed : 0)); return g ? +(g.home === tid ? g.homeSeed : g.awaySeed) : 0; };
    const ty = $('#pType').value, a = $('#pA').value, o = idOfName($('#pO').value); if (!a || !o || a === o) return alert('Pick the coach\'s team and type an opponent.');
    await put('games', newId(), { season: L().season, week: +$('#pW').value, type: ty === 'bowl' ? 'bowl' : 'cfp', ...(ty === 'bowl' ? { note: $('#pNote').value.trim() || 'Bowl game' } : { round: +ty.slice(3), note: CFP_ROUNDS[+ty.slice(3)], ...(seedFor(a, $('#pSA').value) ? { homeSeed: seedFor(a, $('#pSA').value) } : {}), ...(seedFor(o, $('#pSO').value) ? { awaySeed: seedFor(o, $('#pSO').value) } : {}) }), home: a, away: o, neutral: true, homeScore: null, awayScore: null }, false);
    render();
  },
});

// Restart checklist: opening a step shows its tools (only the open step is drawn).
document.addEventListener('toggle', e => { const d = e.target; if (!d.matches || !d.matches('details[data-rsk]')) return; if (d.open && ST.rsOpen !== d.dataset.rsk) { ST.rsOpen = d.dataset.rsk; render(); } else if (!d.open && ST.rsOpen === d.dataset.rsk) ST.rsOpen = ''; }, true);
// Cracker Clash builder: edits to a game's week or teams stay in the draft until it's published.
document.addEventListener('change', e => { const el = e.target.closest('[data-cl]'); if (!el || !ST.clash) return; const g = ST.clash[+el.dataset.cl]; if (!g) return; g[el.dataset.f] = el.dataset.f === 'week' ? (el.value ? +el.value : null) : el.value; g.saved = false; render(); });
// ---- Screenshots: upload pictures from the game, the bot reads them, you check and apply ----------------------------
// Each picture is shrunk on the phone and saved to the `imports` collection (only the commissioner can read it). The
// notification bot reads new ones with Google Gemini within about 5 minutes and saves what it found. Nothing touches
// the league until the commissioner checks the rows here (every cell can be fixed) and taps Apply.
const IMP_KINDS = {
  schedule: { n: 'Team schedule', team: true, hint: "One team's in-game Schedule screen. Take two pictures if it scrolls; each goes in on its own." },
  roster: { n: 'Top players', team: true, hint: "A team's roster sorted by overall (OVR). The top 5 show as Players to Watch until the broadcasts are rated." },
  ratings: { n: 'Team ratings', hint: 'Any screen that lists teams with OVR, OFF and DEF. Only the coaches\' teams are updated.' },
  results: { n: 'Scores', week: true, hint: "The game's scores screen for a week. Coaches' games go to This Week as reported finals for you to confirm." },
  leaders: { n: 'Stat leaders', week: true, hint: 'Stat leader screens. The latest set shows on the Stats page.' }
};
const impOut = x => { try { return JSON.parse(x.out || 'null'); } catch (e) { return null; } };
// What the bot read, as flat editable rows (one shape per kind).
function impRowsOf(x) {
  if (ST.impRows && ST.impRows[x.id]) return ST.impRows[x.id];
  const o = impOut(x) || {}, num = v => (v === '' || v == null || isNaN(+String(v).replace(/[^0-9.-]/g, ''))) ? '' : +String(v).replace(/[^0-9.-]/g, '');
  let rows = [];
  if (x.kind === 'schedule') rows = (o.games || []).map(g => ({ week: num(g.week), opp: g.opp || '', where: ['home', 'away', 'neutral'].includes(g.where) ? g.where : 'home', conf: !!g.conf, ccs: '', keep: '' }));
  else if (x.kind === 'roster') rows = (o.players || []).map(p => ({ name: p.name || '', pos: p.pos || '', ovr: num(p.ovr), yr: p.yr || '' })).sort((a, b) => (+b.ovr || 0) - (+a.ovr || 0));
  else if (x.kind === 'ratings') rows = (o.teams || []).map(t => ({ team: t.team || '', ovr: num(t.ovr), off: num(t.off), def: num(t.def) }));
  else if (x.kind === 'results') rows = (o.games || []).map(g => ({ away: g.away || '', as: num(g.awayScore), home: g.home || '', hs: num(g.homeScore) }));
  else if (x.kind === 'leaders') (o.categories || []).forEach(c => (c.leaders || []).forEach(l => rows.push({ stat: c.stat || '', name: l.name || '', team: l.team || '', value: String(l.value ?? '') })));
  (ST.impRows ||= {})[x.id] = rows;
  return rows;
}
// School names off a screenshot: full names, abbreviations ("OSU", "TEX") and the game's short names.
const matchSchool = v => { const n = String(v || '').trim(); if (!n) return ''; const id = idOfName(n); if (id) return id;
  const p = lookupProgram(n) || lookupProgram(n.replace(/\./g, '')) || lookupProgram(n.replace(/\s+(st|st\.)$/i, ' state'));
  if (p) return slug(p.name);
  const ab = programList().filter(q => (q.abbr || '').toLowerCase() === n.toLowerCase()); if (ab.length === 1) return slug(ab[0].name);
  const fc = fcsList().find(x => x.toLowerCase().replace(/^fcs\s+/, '') === n.toLowerCase().replace(/^fcs\s+/, '')); return fc ? fcsId(fc) : ''; };
// A schedule row against another coach: same conference = conference game; paired tier (1–2, 3–4) = a Cracker Clash
// Series game unless the row says otherwise (a protected rival can land there too); anything else = a non-conference coach game.
const impKindOf = (T, opp, r) => { const me = team(T), ot = team(opp); if (!opp || !isUserTeam(ot) || !tierOfConf(ot.conf)) return { coach: '' };
  const a = tierOfConf(me.conf)?.t, b = tierOfConf(ot.conf)?.t, paired = a && b && a !== b && Math.ceil(a / 2) === Math.ceil(b / 2);
  return { coach: ot.coach, conf: ot.conf === me.conf, paired, ccs: paired && r.ccs !== false }; };
// A row is a conference game when the opponent is in the team's conference this season (coach or CPU, from the saved
// conference lineups), else what the picture said. A prebuilt schedule's non-conference games are placeholders, so only
// conference games are kept unless a row is ticked (protected rivals).
const impIsConf = (T, opp, r) => { const me = team(T), ot = team(opp), s = nextKey(); if (!opp) return !!r.conf;
  if (isUserTeam(ot) && tierOfConf(ot.conf)) return ot.conf === me.conf; const f = fbsConf(opp, s); return f ? f === me.conf : !!r.conf; };
const impKeep = (T, opp, r) => r.keep === '' || r.keep == null ? impIsConf(T, opp, r) : !!r.keep;
const impTeamOpts = cur => D.teams.filter(isUserTeam).sort((a, b) => a.name.localeCompare(b.name)).map(t => `<option value="${esc(t.id)}" ${t.id === cur ? 'selected' : ''}>${esc(t.name)} (${esc(t.coach)})</option>`).join('');
const impCell = (id, i, f, v, w = 70, type = 'text') => `<input data-ir="${esc(id)}|${i}|${f}" type="${type}" value="${esc(v ?? '')}" style="width:${w}px">`;
function impReview(x) {
  const rows = impRowsOf(x), K = IMP_KINDS[x.kind] || { n: x.kind }, id = x.id;
  const ok = s => s ? '<span class="rs-ok" title="Matched">✓</span>' : '<span class="rs-no" title="Not matched: fix the spelling">⚠</span>';
  let head = '', body = '';
  if (x.kind === 'schedule') {
    const T = ST.impTeam?.[id] ?? x.team ?? matchSchool(impOut(x)?.team);
    head = `<div class="row"><label class="small">Team</label><select data-it="${esc(id)}"><option value="">Pick the team</option>${impTeamOpts(T)}</select></div>`;
    head += `<p class="small muted" style="margin:6px 0 0">Prebuilt schedules: only <b>conference games</b> are kept. The game's other non-conference games are placeholders, so tick <b>Keep</b> only on protected rivals (they're saved as rivalry games). The Cracker Clash builder adds the series games and you fill the rest with CPU games.</p>`;
    body = `<tr><th>Keep</th><th>Wk</th><th>Opponent</th><th></th><th>Where</th><th>Conf</th><th></th></tr>` + rows.map((r, i) => { const k = T ? impKindOf(T, matchSchool(r.opp), r) : { coach: '' }, kp = T ? impKeep(T, matchSchool(r.opp), r) : true;
      const tag = k.coach ? `<div class="small" style="white-space:nowrap"><b>vs ${esc(k.coach)}</b> · ${k.conf ? 'conference' : k.paired ? `<label style="display:inline"><input type="checkbox" data-ir="${esc(id)}|${i}|ccs" ${k.ccs ? 'checked' : ''} style="width:auto"> Clash</label>` : 'non-conf'}</div>` : '';
      return `<tr${kp ? '' : ' style="opacity:.55"'}><td><input type="checkbox" data-ir="${esc(id)}|${i}|keep" ${kp ? 'checked' : ''} style="width:auto" title="Keep this game"></td><td>${impCell(id, i, 'week', r.week, 52, 'number')}</td><td>${impCell(id, i, 'opp', r.opp, 150)}${tag}</td><td>${ok(matchSchool(r.opp))}</td>
      <td><select data-ir="${esc(id)}|${i}|where">${['home', 'away', 'neutral'].map(w => `<option ${r.where === w ? 'selected' : ''}>${w}</option>`).join('')}</select></td><td><input type="checkbox" data-ir="${esc(id)}|${i}|conf" ${r.conf ? 'checked' : ''} title="Conference game (games between coaches set this by themselves)"></td><td><button class="sm ghost" data-act="impRowDel" data-ir="${esc(id)}|${i}">✕</button></td></tr>`; }).join('');
  } else if (x.kind === 'roster') {
    const T = ST.impTeam?.[id] ?? x.team ?? matchSchool(impOut(x)?.team);
    head = `<div class="row"><label class="small">Team</label><select data-it="${esc(id)}"><option value="">Pick the team</option>${impTeamOpts(T)}</select></div>`;
    body = `<tr><th>#</th><th>Name</th><th>Pos</th><th>OVR</th><th>Yr</th><th></th></tr>` + rows.map((r, i) => `<tr${i < 5 ? ' class="imp-top"' : ''}><td class="small">${i + 1}</td><td>${impCell(id, i, 'name', r.name, 150)}</td><td>${impCell(id, i, 'pos', r.pos, 52)}</td><td>${impCell(id, i, 'ovr', r.ovr, 52, 'number')}</td><td>${impCell(id, i, 'yr', r.yr, 52)}</td><td><button class="sm ghost" data-act="impRowDel" data-ir="${esc(id)}|${i}">✕</button></td></tr>`).join('');
  } else if (x.kind === 'ratings') {
    body = `<tr><th>Team</th><th></th><th>OVR</th><th>OFF</th><th>DEF</th><th></th></tr>` + rows.map((r, i) => { const m = matchSchool(r.team), t = m && D.teams.find(q => q.id === m && isUserTeam(q));
      return `<tr><td>${impCell(id, i, 'team', r.team, 140)}</td><td>${t ? ok(1) : m ? '<span class="muted small" title="Not a coach\'s team: skipped">CPU</span>' : ok(0)}</td><td>${impCell(id, i, 'ovr', r.ovr, 52, 'number')}</td><td>${impCell(id, i, 'off', r.off, 52, 'number')}</td><td>${impCell(id, i, 'def', r.def, 52, 'number')}</td><td><button class="sm ghost" data-act="impRowDel" data-ir="${esc(id)}|${i}">✕</button></td></tr>`; }).join('');
  } else if (x.kind === 'results') {
    body = `<tr><th>Away</th><th></th><th>Home</th><th></th><th>League game</th><th></th></tr>` + rows.map((r, i) => { const g = impGame(r);
      return `<tr><td>${impCell(id, i, 'away', r.away, 110)}</td><td>${impCell(id, i, 'as', r.as, 48, 'number')}</td><td>${impCell(id, i, 'home', r.home, 110)}</td><td>${impCell(id, i, 'hs', r.hs, 48, 'number')}</td><td class="small">${g ? `✓ ${esc(SN(g.season))} ${esc(wkShort(g.week, g.season))}` : '<span class="muted">not a league game: skipped</span>'}</td><td><button class="sm ghost" data-act="impRowDel" data-ir="${esc(id)}|${i}">✕</button></td></tr>`; }).join('');
  } else if (x.kind === 'leaders') {
    body = `<tr><th>Stat</th><th>Player</th><th>Team</th><th>Value</th><th></th></tr>` + rows.map((r, i) => `<tr><td>${impCell(id, i, 'stat', r.stat, 120)}</td><td>${impCell(id, i, 'name', r.name, 130)}</td><td>${impCell(id, i, 'team', r.team, 90)}</td><td>${impCell(id, i, 'value', r.value, 70)}</td><td><button class="sm ghost" data-act="impRowDel" data-ir="${esc(id)}|${i}">✕</button></td></tr>`).join('');
  }
  return `<div class="card imp-card"><div class="imp-top-row">${x.img ? `<a href="${esc(x.img)}" target="_blank" rel="noopener"><img class="imp-thumb" src="${esc(x.img)}" alt="Uploaded picture"></a>` : ''}<div><h3 style="margin:0">${esc(K.n)}${x.week != null && K.week ? ` · ${esc(wkName(+x.week))}` : ''}</h3>
    <p class="muted small" style="margin:2px 0 0">${rows.length} row${rows.length === 1 ? '' : 's'} read. Check them against the picture, fix anything wrong, then Apply.${x.sample ? ' <b>Sample for the preview.</b>' : ''}</p></div></div>
    ${head}<div class="tablewrap"><table class="imp-tbl">${body}</table></div>
    <div class="row" style="margin-top:8px;gap:8px;flex-wrap:wrap"><button class="ghost sm" data-act="impRowAdd" data-id="${esc(id)}">+ Row</button><button class="gold" data-act="impApply" data-id="${esc(id)}">Apply</button><button class="ghost" data-act="impDel" data-id="${esc(id)}">Discard</button></div></div>`;
}
// A scores row → this season's unplayed league game between those two teams (either way round).
const impGame = r => { const a = matchSchool(r.away), h = matchSchool(r.home), s = L().season; if (!a || !h) return null;
  return D.games.find(g => g.season === s && !played(g) && ((g.home === h && g.away === a) || (g.home === a && g.away === h))) || null; };
views.import = function () {
  const lg = L();
  if (!ST.impWatch) { ST.impWatch = true; watchImports(list => { const sig = list.map(x => x.id + x.status).join(); if (sig !== ST.impSig) { ST.impSig = sig; if (ST.tab === 'import') render(); } }); }
  const all = (D.imports || []).slice().sort((a, b) => (b.ts || 0) - (a.ts || 0)), by = st => all.filter(x => x.status === st);
  const k = $('#impKind')?.value || ST.impKind || 'schedule', K = IMP_KINDS[k];
  const form = `<div class="card"><h2>Screenshots</h2><p class="muted small" style="margin-top:0">Upload pictures from the game and the site reads them for you: schedules and top players before the season, team ratings, and scores or stat leaders any week. The bot reads new pictures within about 5 minutes; nothing changes until you check the rows and tap Apply.</p>
    <div class="row imp-form" style="gap:8px;flex-wrap:wrap"><div><label>What's in the pictures</label><select id="impKind" data-act-change="impKind">${Object.entries(IMP_KINDS).map(([v, x]) => `<option value="${v}" ${v === k ? 'selected' : ''}>${esc(x.n)}</option>`).join('')}</select></div>
      ${K.team ? `<div><label>Team</label><select id="impTeam"><option value="">Pick the team</option>${impTeamOpts($('#impTeam')?.value || '')}</select></div>` : ''}
      ${K.week ? `<div><label>Week</label><input id="impWeek" type="number" value="${esc(String($('#impWeek')?.value || curWeek(lg)))}" style="width:80px"></div>` : ''}</div>
    <p class="small muted" style="margin:6px 0">${esc(K.hint)}</p>
    <div class="row imp-form"><input id="impFiles" type="file" accept="image/*" multiple><button class="gold" data-act="impUpload">Upload</button></div>
    ${DEMO ? '<p class="small muted" style="margin:6px 0 0">Preview: nothing is read here. On the live site the bot reads each picture and it shows up below to check.</p>' : ''}</div>`;
  const wait = by('pending'), err = by('error'), done = by('done'), applied = by('applied').slice(0, 12);
  return form
    + (wait.length ? `<div class="card"><h3 style="margin-top:0">Being read (${wait.length})</h3><ul class="small">${wait.map(x => `<li>${esc(IMP_KINDS[x.kind]?.n || x.kind)}${x.team ? ' · ' + esc(team(x.team).name) : ''}${x.week != null && IMP_KINDS[x.kind]?.week ? ' · ' + esc(wkName(+x.week)) : ''} <span class="muted">· uploaded ${esc(fmtTime(x.ts))}</span> <button class="sm ghost" data-act="impDel" data-id="${esc(x.id)}">Cancel</button></li>`).join('')}</ul></div>` : '')
    + err.map(x => `<div class="card"><b>Couldn't read a ${esc(IMP_KINDS[x.kind]?.n || x.kind)} picture.</b> <span class="muted small">${esc(x.error || '')}</span><div class="row" style="margin-top:6px"><button class="sm" data-act="impRetry" data-id="${esc(x.id)}">Try again</button><button class="sm ghost" data-act="impDel" data-id="${esc(x.id)}">Discard</button></div></div>`).join('')
    + (done.length ? `<h2>Ready to check (${done.length})</h2>` + done.map(impReview).join('') : '')
    + (applied.length ? `<details class="card"><summary><b>Applied</b> <span class="muted small">(${applied.length})</span></summary><ul class="small">${applied.map(x => `<li>${esc(IMP_KINDS[x.kind]?.n || x.kind)}${x.team ? ' · ' + esc(team(x.team).name) : ''} <span class="muted">· ${esc(x.result || '')}</span> <button class="sm ghost" data-act="impDel" data-id="${esc(x.id)}">Delete</button></li>`).join('')}</ul></details>` : '');
};
// Phone pictures are big: shrink each one (longest side 1600px, JPEG) so it fits in a database document (1 MB).
async function shrinkPic(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let side = 1600, q = 0.82, out = '';
    for (let t = 0; t < 6; t++) {
      const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
      out = c.toDataURL('image/jpeg', q); if (out.length < 900000) return out;
      q = Math.max(0.5, q - 0.12); side = Math.round(side * 0.85);
    }
    return out.length < 1000000 ? out : '';
  } finally { URL.revokeObjectURL(url); }
}
Object.assign(ACT, {
  impKind() { ST.impKind = $('#impKind').value; render(); },
  async impUpload() {
    const k = $('#impKind').value, K = IMP_KINDS[k], files = [...($('#impFiles').files || [])], tm = K.team ? $('#impTeam').value : '', wk = K.week ? +$('#impWeek').value : null;
    if (!files.length) return flash('Pick one or more pictures first.');
    if (K.team && !tm) return flash('Pick the team these pictures are for.');
    flash(`Uploading ${files.length} picture${files.length === 1 ? '' : 's'}…`);
    let n = 0;
    for (const f of files) { const img = await shrinkPic(f); if (!img) continue;
      await put('imports', newId(), { kind: k, team: tm || null, week: wk, season: L().season, img, status: 'pending', ts: Date.now(), by: auth.profile?.name || '' }, false); n++; }
    if (n) await put('meta', 'league', { impAt: Date.now() });   // tells the bot to look (it skips the check otherwise)
    ST.impKind = k; flash(n ? `${n} picture${n === 1 ? '' : 's'} uploaded. The bot reads them within about 5 minutes; they show up below to check.` : 'Those pictures could not be read on this phone.');
  },
  async impRetry(t) { await put('imports', t.dataset.id, { status: 'pending', error: '' }); await put('meta', 'league', { impAt: Date.now() }); },
  async impDel(t) { if (!confirm('Delete this picture and what was read from it?')) return; await batch([{ op: 'del', col: 'imports', id: t.dataset.id }]); if (ST.impRows) delete ST.impRows[t.dataset.id]; render(); },
  impRowDel(t) { const [id, i] = t.dataset.ir.split('|'); ST.impRows[id].splice(+i, 1); render(); },
  impRowAdd(t) { const x = D.imports.find(y => y.id === t.dataset.id), r = impRowsOf(x);
    r.push({ schedule: { week: '', opp: '', where: 'home', conf: false }, roster: { name: '', pos: '', ovr: '', yr: '' }, ratings: { team: '', ovr: '', off: '', def: '' }, results: { away: '', as: '', home: '', hs: '' }, leaders: { stat: '', name: '', team: '', value: '' } }[x.kind] || {}); render(); },
  async impApply(t) {
    const x = D.imports.find(y => y.id === t.dataset.id); if (!x) return;
    const rows = impRowsOf(x), lg = L(), ops = [], skipped = []; let msg = '';
    if (x.kind === 'schedule') {
      const T = ST.impTeam?.[x.id] ?? x.team ?? matchSchool(impOut(x)?.team); if (!T) return flash('Pick the team first.');
      const s = nextKey(), me = team(T), coachG = []; let made = 0;
      let left = 0;
      rows.forEach(r => { const w = +r.week, opp = matchSchool(r.opp);
        if (opp && !impKeep(T, opp, r)) { left++; return; }
        if (opp && (byeWeeks(s, T).includes(w) || byeWeeks(s, opp).includes(w))) { skipped.push(`${r.opp} (week ${w} is a locked bye)`); return; }
        if (!opp || r.week === '' || isNaN(w)) { skipped.push(r.opp || '?'); return; }
        const clash = D.games.concat(ops.map(o => o.data)).find(g => g && g.season === s && g.week === w && (g.type || 'reg') === 'reg' && (g.home === T || g.away === T || (!isFcs(opp) && (g.home === opp || g.away === opp))));   // an FCS team can play several schools in one week
        if (clash) { if (!((clash.home === T && clash.away === opp) || (clash.home === opp && clash.away === T))) skipped.push(`${r.opp} (week ${w} already has a game)`); return; }
        const twice = D.games.concat(ops.map(o => o.data)).find(g => g && g.season === s && (g.type || 'reg') === 'reg' && [g.home, g.away].includes(T) && [g.home, g.away].includes(opp));
        if (twice) { skipped.push(`${r.opp} (already on the schedule in week ${twice.week})`); return; }
        const ot = team(opp), coachOpp = isUserTeam(ot) && tierOfConf(ot.conf), k = impKindOf(T, opp, r);
        ops.push({ op: 'set', col: 'games', id: newId(), merge: false, data: { season: s, week: w, type: 'reg', home: r.where === 'away' && !isFcs(opp) ? opp : T, away: r.where === 'away' && !isFcs(opp) ? T : opp, neutral: r.where === 'neutral' && !isFcs(opp), ...savedRival(T, opp), ...(k.ccs ? { ccs: true } : !impIsConf(T, opp, r) ? { rv: true } : {}), cg: coachOpp ? ot.conf === me.conf : isFcs(opp) ? false : fbsConf(opp, s) ? fbsConf(opp, s) === me.conf : !!r.conf, homeScore: null, awayScore: null } }); made++; if (k.coach) coachG.push(`Wk ${w} vs ${k.coach}${k.conf ? '' : k.ccs ? ' (Clash)' : ' (non-conf)'}`); });
      msg = `${made} game${made === 1 ? '' : 's'} added to ${me.name}'s ${SN(s)} schedule${coachG.length ? `, ${coachG.length} against coaches: ${coachG.join(', ')}` : ''}. Games already added from the other coach's schedule were skipped${left ? `; ${left} non-conference placeholder${left === 1 ? '' : 's'} left out` : ''}`;
    } else if (x.kind === 'roster') {
      const T = ST.impTeam?.[x.id] ?? x.team ?? matchSchool(impOut(x)?.team); if (!T) return flash('Pick the team first.');
      const ro = rows.filter(r => String(r.name).trim()).map(r => ({ n: String(r.name).trim(), pos: String(r.pos || '').trim().toUpperCase(), ovr: +r.ovr || null, yr: String(r.yr || '').trim() })).sort((a, b) => (b.ovr || 0) - (a.ovr || 0)).slice(0, 15);
      // Two things: the top 5 by overall become Players to Watch (team.topOvr) until the broadcasts are rated, and every
      // player joins the team's roster (the list coaches keep for the AI), so the AI spells names right from Week 1.
      // Players already on the roster keep their entry (number, injury); new ones are added as "+name".
      const lgS = L().season, upS = nextKey(), ahead = upS > lgS;   // before the new season is published: keep it for that season
      const Tm = D.teams.find(q => q.id === T) || {}, src0 = ahead ? (Tm.rosterNextS === upS ? Tm.rosterNext : null) : Tm.roster, old = src0 && typeof src0 === 'object' ? src0 : {}, nr = { ...old };
      ro.forEach(p => { const k0 = Object.keys(nr).find(k => String(nr[k]?.n || '').toLowerCase() === p.n.toLowerCase()); if (k0) nr[k0] = { ...nr[k0], ...(p.pos ? { pos: p.pos } : {}) }; else if (Object.keys(nr).length < 80) nr['+' + p.n.toLowerCase()] = { n: p.n, ...(p.pos ? { pos: p.pos } : {}) }; });
      ops.push({ op: 'update', col: 'teams', id: T, data: { ...(ahead ? { rosterNext: nr, rosterNextS: upS } : { roster: nr }), topOvr: ro.slice(0, 5), topOvrS: upS } });
      msg = `${ro.length} players added to ${team(T).name}'s roster; the top 5 are its Players to Watch`;
    } else if (x.kind === 'ratings') {
      let n = 0;
      rows.forEach(r => { const id = matchSchool(r.team), tm = id && D.teams.find(q => q.id === id && isUserTeam(q)); if (!tm) { if (r.team) skipped.push(r.team); return; }
        const d = {}; ['ovr', 'off', 'def'].forEach(f => { if (r[f] !== '' && !isNaN(+r[f])) d[f] = +r[f]; }); if (Object.keys(d).length) { ops.push({ op: 'set', col: 'teams', id: tm.id, data: d }); n++; } });
      msg = `Ratings updated for ${n} team${n === 1 ? '' : 's'}`;
    } else if (x.kind === 'results') {
      let n = 0;
      rows.forEach(r => { const g = impGame(r); if (!g || r.as === '' || r.hs === '') { if (r.away || r.home) skipped.push(`${r.away} at ${r.home}`); return; }
        const a = matchSchool(r.away), sc = { [a]: +r.as, [matchSchool(r.home)]: +r.hs };
        ops.push({ op: 'set', col: 'games', id: g.id, data: { reported: { h: sc[g.home], a: sc[g.away], by: 'Screenshot', src: 'shot', at: Date.now() } } }); n++; });
      msg = `${n} final${n === 1 ? '' : 's'} sent to This Week to confirm`;
    } else if (x.kind === 'leaders') {
      const cats = []; rows.filter(r => r.stat && r.name).forEach(r => { let c = cats.find(q => q.stat === r.stat); if (!c) cats.push(c = { stat: r.stat, rows: [] }); c.rows.push({ name: r.name, team: r.team, value: r.value }); });
      ops.push({ op: 'set', col: 'meta', id: 'league', data: { leaders: { season: lg.season, week: x.week ?? curWeek(lg), at: Date.now(), cats } } });
      msg = `${cats.length} stat leader categor${cats.length === 1 ? 'y' : 'ies'} now on the Stats page`;
    }
    if (!ops.length) return flash('Nothing to apply.' + (skipped.length ? ` Not matched: ${skipped.join(', ')}.` : ''));
    ops.push({ op: 'set', col: 'imports', id: x.id, data: { status: 'applied', appliedAt: Date.now(), result: msg, img: null } });
    await batch(ops); delete ST.impRows[x.id];
    flash(msg + '.' + (skipped.length ? ` Skipped: ${skipped.join(', ')}.` : ''));
  },
});
// Edits in the check tables are kept until Apply (the bot's updates redraw the page).
document.addEventListener('change', e => {
  const c = e.target.closest('[data-ir]'), tsel = e.target.closest('[data-it]');
  if (c && ST.impRows) { const [id, i, f] = c.dataset.ir.split('|'), r = ST.impRows[id]?.[+i]; if (r) { r[f] = c.type === 'checkbox' ? c.checked : c.value; if (['opp', 'team', 'away', 'home', 'keep', 'ccs'].includes(f)) render(); } }
  if (tsel) (ST.impTeam ||= {})[tsel.dataset.it] = tsel.value;
  if (e.target.id === 'impKind') { ST.impKind = e.target.value; render(); }
});

function render() {
  syncTeams();
  const kept = {}; KEEP.forEach(id => { const el = document.getElementById(id); if (el) kept[id] = el.value; });
  const T = TABS(); if (!T.some(([k]) => k === ST.tab) && !['coaches', 'ratings', 'top25', 'sched', 'clash'].includes(ST.tab)) ST.tab = 'advance';
  $('#tabs').innerHTML = T.map(([k, l]) => `<a href="#" data-tab="${k}" class="${k === ST.tab ? 'on' : ''}">${l}</a>`).join(''); tabBadge();
  $('#sub').textContent = `${SN(L().season)} · ${weekLabel()}${DEMO ? ' · DEMO (changes are not saved)' : ''}`;
  $('#panel').innerHTML = (ST.msg ? `<div class="notice">${esc(ST.msg)}</div>` : '') + (['advance', 'games', 'betting'].includes(ST.tab) ? statusBar() : '') + views[ST.tab]();
  nameFields($('#panel')); stampTeams();
  if (!ST.clear) KEEP.forEach(id => { const el = document.getElementById(id); if (el && kept[id] != null) el.value = kept[id]; });
  ST.msg = ''; ST.clear = false;
  saveView();
  if (restoreY) requestAnimationFrame(() => { if (restoreY && document.documentElement.scrollHeight >= restoreY + innerHeight * 0.6) { scrollTo(0, restoreY); restoreY = 0; } });
  if ($('#autoLive')) fetch('live.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.ok ? r.json() : { live: false }).then(j => { const el = $('#autoLive'); if (!el) return; const fresh = j.live && j.checkedAt && Date.now() - j.checkedAt < 25 * 60e3; el.textContent = fresh ? 'LIVE — ' + ((j.streams || []).length > 1 ? j.streams.length + ' streams: ' + j.streams.map(x => x.title).join(' | ') : (j.title || '')) + ' (checked ' + Math.round((Date.now() - j.checkedAt) / 60e3) + ' min ago)' : j.live ? 'stale "live" status ignored — the checker hasn\'t confirmed it recently' : 'not live'; }).catch(() => { const el = $('#autoLive'); if (el) el.textContent = 'not set up yet'; });
}
document.addEventListener('click', async e => {
  const t = e.target.closest('[data-tab],[data-act],[data-desk],[data-delgame],[data-delteam],[data-void],[data-delcat],[data-savehist],[data-delhist],[data-savegoty]');
  if (!t) return;
  e.preventDefault();
  try {
    if (t.dataset.tab) { if (ST.tab === 'advance' && ST.step === 1) { try { collectScores(); } catch (err) { } }   // keep typed scores when leaving the wizard
      if (t.dataset.impkind) ST.impKind = t.dataset.impkind; ST.tab = t.dataset.tab; ST.msg = ''; render(); if (t.dataset.tab === 'awards') { try { await loadBallots(true); } catch (err) { console.error(err); ST.msg = 'Could not load ballots from Firebase (' + err.message + '). Make sure the latest Firestore rules are published.'; } render(); } }
    else if (t.dataset.desk) { ST.desk = t.dataset.desk; const keep = $('#deskText')?.value; $$('[data-desk]').forEach(b => b.classList.toggle('on', b.dataset.desk === ST.desk)); $('#deskText').parentElement.hidden = ST.desk !== 'yes'; if (keep) $('#deskText').value = keep; }
    else if (t.dataset.act) { t.disabled = true; await ACT[t.dataset.act](t); }
    else if (t.dataset.delgame) { if (confirm('Delete this game? Open wagers on it will be voided.')) { await batch([{ op: 'del', col: 'games', id: t.dataset.delgame }, ...D.wagers.filter(w => w.gameId === t.dataset.delgame && w.status === 'open').map(w => ({ op: 'set', col: 'wagers', id: w.id, data: { status: 'void', payout: 0, settledAt: Date.now() } }))]); await batch(parlayOps()); await refreshBooks(); render(); } }
    else if (t.dataset.delteam) { const id = t.dataset.delteam; if (D.games.some(g => g.home === id || g.away === id)) return alert('This team has games scheduled. Delete those first.'); if (confirm('Delete ' + team(id).name + '?')) { if (D.teams.find(x => x.id === id)?._new) D.teams = D.teams.filter(x => x.id !== id); else await batch([{ op: 'del', col: 'teams', id }]); render(); } }
    else if (t.dataset.void) { if (confirm('Void this wager and refund the stake?')) { await put('wagers', t.dataset.void, { status: 'void', payout: 0, settledAt: Date.now() }); render(); } }
    else if (t.dataset.savegoty) {
      const id = t.dataset.savegoty, h = D.history.find(x => x.id === id), sel = $(`[data-goty="${id}"]`), i = +sel.dataset.i;
      const awards = (h.awards || []).map((x, j) => { if (j !== i) return x; const { gameId, ...rest } = x; return sel.value ? { ...rest, gameId: sel.value } : rest; });
      await put('history', id, { awards }); flash(sel.value ? 'Game of the Year linked.' : 'Game of the Year link removed.');
    }
    else if (t.dataset.savehist) { const v = JSON.parse($(`[data-hist="${t.dataset.savehist}"]`).value); await put('history', t.dataset.savehist, v, false); flash('History saved.'); }
    else if (t.dataset.delhist) { if (confirm('Delete this season from History?')) { await batch([{ op: 'del', col: 'history', id: t.dataset.delhist }]); render(); } }
  } catch (err) { console.error(err); alert('Error: ' + err.message); render(); }
});
document.addEventListener('change', e => {
  if (e.target.matches('[data-kwin]')) { const c = $(`[data-kclock="${e.target.dataset.kwin}"]`); if (c) { c.hidden = e.target.value !== 'exact'; if (!c.hidden) c.focus(); } return; }
  if (e.target.id === 'gwSel') { ST.gamesWeek = +e.target.value; render(); }
  if (e.target.id === 'pollWkSel') { ST.pollWk = +e.target.value; render(); }
  if (e.target.id === 'booksSel') { ST.booksSeason = e.target.value; render(); }
  if (e.target.id === 'artSeason') { ST.artSeason = e.target.value; render(); }
  if (e.target.id === 'gwNew' && e.target.value !== '') { ST.gamesWeek = +e.target.value; render(); }
  if (e.target.dataset.k === 'name' && e.target.closest('[data-team]')) {
    const sel = e.target, tr = sel.closest('tr');
    if (sel.value === '__other') { const n = (prompt('Team name') || '').trim(); if (!n) { sel.selectedIndex = 0; return; } sel.insertAdjacentHTML('afterbegin', `<option selected>${esc(n)}</option>`); sel.value = n; }
    const p = lookupProgram(sel.value);   // picking a school fills in its abbreviation and color
    if (p) { tr.querySelector('[data-k=abbr]').value = p.abbr; tr.querySelector('[data-k=color]').value = p.color; const c2 = tr.querySelector('[data-k=color2]'); if (c2 && p.color2) c2.value = p.color2; }
  }
  if (e.target.id === 'ocTeam') { const ab = lookupAbbr(e.target.value); if (ab) $('#ocAbbr').value = ab; }
});

(async function init() {
  try {
    await loadAll();
    await watchAuth(async () => {
      if (!auth.user) { $('#panel').innerHTML = `<div class="card"><h2>Commissioner Login</h2><p>Log in on the hub with your commissioner account first.</p><a class="btn" style="padding:8px 14px;border-radius:8px" href="index.html#account">Go to login</a></div>`; $('#tabs').innerHTML = ''; return; }
      if (!isCommish()) { $('#panel').innerHTML = `<div class="card"><h2>Commissioner only</h2><p class="muted">Your account doesn't have commissioner access.</p></div>`; $('#tabs').innerHTML = ''; return; }
      if (L().awards?.open || L().phase === PHASES.CCG || L().phase === PHASES.POST) { try { await loadBallots(true); } catch (e) { console.warn('ballots', e); } }
      try { if (await ensureFutures()) ST.msg = 'Posted lines for upcoming games and League Champion futures odds.'; } catch (e) { ST.msg = 'Could not post futures odds: ' + e.message + ' — check the Firestore rules are the latest version.'; }
      try { await syncWinLocks(); } catch (e) { console.warn('win locks', e); }
      try { const have = L().rvPairs || {}, add = {}; D.games.filter(g => g.rv && (g.type || 'reg') === 'reg' && !(rvKey(g.home, g.away) in have)).forEach(g => { add[rvKey(g.home, g.away)] = g.rvName || 'Rivalry'; });
        if (Object.keys(add).length) await put('meta', 'league', { rvPairs: add }); } catch (e) { console.warn('rivals', e); }
      render(); loadPushState(true); queueAccSnap();
    });
  } catch (e) {
    console.error(e);
    $('#panel').innerHTML = `<div class="card"><b>Couldn't load data.</b><p class="muted">${esc(e.message)}</p></div>`;
  }
})();

// Game notes: the box opens as soon as both scores of a user-vs-user game are typed in, or from its "+ Notes" link.
document.addEventListener('input', e => {
  const sc = e.target.closest && e.target.closest('[data-sc]'); if (!sc) return;
  const id = sc.dataset.sc, both = [...document.querySelectorAll(`[data-sc="${CSS.escape(id)}"]`)].every(x => x.value !== '');
  const box = document.querySelector(`[data-gnote="${CSS.escape(id)}"]`); if (box && both && box.hidden) { box.hidden = false; document.querySelector(`[data-gnadd="${CSS.escape(id)}"]`)?.remove(); }
});
document.addEventListener('click', e => {
  const a = e.target.closest && e.target.closest('[data-gnadd]'); if (!a) return;
  e.preventDefault(); const box = document.querySelector(`[data-gnote="${CSS.escape(a.dataset.gnadd)}"]`); if (box) { box.hidden = false; box.focus(); } a.remove();
});

// Fields being typed in the storyline controls are left alone when the bot's state refreshes.
document.addEventListener('input', e => { if (e.target.closest && e.target.closest('#storyList')) e.target.dataset.dirty = '1'; });
