import {
  $, $$, esc, D, DEMO, PHASES, START_CREDITS, loadAll, put, del, batch, newId, loadBallots, auth, isCommish, myTeam, watchAuth, login, signup, logout, PUSH_PREFS, pushDefaults, pushLocal, pushSupported, pushEnable, pushPrefs, pushDisable,
  resetPassword, refreshProfile, team, teamColor, isUserTeam, leagueTeams, teamIn, seasonCoaches, pastSeason, rivalryOf, rivalryName, rivalryRecords, rivalrySeries, winsLabel, crewOf, crewText, userTeams, played, seasonGames, coachOf, slug, fmtOdds, fmtLine,
  pctStr, weekLabel, chip, lineOf, records, streak, rec, orderGroup, raceSim, divisions, simulate, oddsHistory, currentPower, bankroll, wagerLabel,
  gotwTally, coachStats, coachPct, pastConfs, onLiveChange, vary, mascotOf, cashOutValue, CASHOUT_SHARE, coachSeasons, coachStops, awardGame, seasonPlaces, ordinal, kickoffOf, KICK_WINDOWS, windowTs, kickWindow, kickoffInvite, canSchedule, pendingInvites, invitesFor, fmtKick, KICK_SLOTS, projectedAdvance, fmtAdvance, wkName, gWeek, champOpen, titleSet, DIAG, storylines, seasonStorylines, RELIEF, seasonNum, futuresBoard, futuresOpen, futuresPosted, ensureFutures, friendlyError, refreshLive, juiceOf, nowUpto, gotwGameId, boostFor, winProfit, GOTW_BOOST, MAX_LEGS, parlayOdds, parlayProfit, winsBoard, winsPosted, legsHtml, bettors, isSpectator, titleOut, CCG_BOOST, boostName, divOf, oneConference, GAME_MARKETS, lineVal, AI, aiRecap, loadAI, teamPlayers, teamScouting, playerName, aiEditOf, topPlayers, fixText, fixName, aiPending, aiLive, fmtTime, profit, refreshWagers, selKey, rankName, rankOf, ownGame, ownLeg, OWN_BET_MSG, freshGames, ratings, powerRankings, lastPlayedWeek, clinchScenarios, winHistory, legLabel
, playbookOf, pbSeason, pbText
, AWARD_DEFS, awardGames, awardGameLabel, awardCoaches
, curWeek, wkShort, wkOf, phaseName, PICK_DEFS, picksOpen, pickAnswers, loadPicks, pickFacts, OPENER_BOOST, isOpener, coachEdge, canonCoach, plateInk, plateCss, plateColors, passStart, CHALLENGE_AMTS, altOdds, isAlt, marginSwing, ALT_STEPS, Phi, calib, SIG_TT, challengeOf, challengeResult, canChallenge, challengesFor, RECORDS, recordBook, lastMeeting, artifactPath, artifactSet, ARTIFACT_TIERS, potwCandidates, potwTally, potwWeek, potwLast, aiProvisional, sameName, rosterOf, rosterNew, reviewSide, coachReviews, coachReviewed, injuries, injuryOf, injText, isOut, INJ_TXT, rateBand, rateNum, fmtRate, rateLine, ratedOf, AI_VER, UNIT_OF, accolades, ACCOLADES, accVal
, isConfGame, fbsConf, nameKey, tiered, tierList, tierOfConf, tierOfTeam, tierZones, seasonOutcome, LEVEL_NAME, draftState, loadDraftOnce, isUU, isPost, postName, CFP_ROUNDS, progById, DRAFT_CLOCK, restartSeeds, RULEBOOK_S5, advanceDue, CCS_BOOST, RV_BOOST, tierFuturesBoard, teamColor2, promoOn, withPromo, boostPct, promoLast, legResults, tierSizes
} from './core.js?v=195';
import { lookupStadium, lookupProgram, programList } from './programs.js?v=5';

const DEFAULT_RULES = ["Cloud dynasty with active rosters and cross-play", "All-American difficulty with custom sliders", "10-minute quarters with 17-second accelerated clock", "League advances every 3 days; 24 hours can be added for user games if needed", "League commissioner is Chunky and league admin is Clay", "All communication happens in the league Discord"];
// Main tabs (floating bar): five hubs, each holding the pages that belong to it as gold-underline sub-tabs.
const HUBS = [
  ['home', 'Home', 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z', []],
  ['league', 'League', 'M7 4h10v4a5 5 0 0 1-10 0zM12 13v4M8 20h8', [['schedule', 'Schedule'], ['standings', 'Standings'], ['rankings', 'Power Rankings'], ['stats', 'Stats'], ['vote', 'Voting'], ['history', 'History'], ['rules', 'Rules']]],
  ['pass', 'Pass', 'M12 2l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 15.4 6.7 18.4l1.2-6L3.4 8.3l6-.7z', []],
  ['betting', 'Betting', 'M4 7h16v10H4zM12 10v4M9 12h6', [['betting', 'Sportsbook'], ['mybets', 'My Bets'], ['odds', 'Odds & Trends']]],
  ['account', 'Account', 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0', []]];
const HUB_OF = { postseason: 'league', draft: 'league', review: 'league', roster: 'league', ratings: 'league', schedule: 'league', game: 'league', mybets: 'betting', odds: 'betting', standings: 'league', rankings: 'league', teams: 'league', stats: 'league', team: 'league', coach: 'league', vote: 'league', history: 'league', rules: 'league' };
// Page title and one-line description under the header (Home has its own layout and skips this).
const PAGE_META = {
  pass: ['Cracker Pass', "Earn accolades from games and bets to unlock this season's artifacts."],
  schedule: ['Schedule', 'Every game, line and result, week by week.'], game: ['Game Center', 'Preview, odds, bets and recap for this game.'],
  betting: ['Betting', "Bet with Crackers on this week's games and the season."], mybets: ['My Bets', "Every bet you've placed and how it turned out."],
  odds: ['Odds & Trends', 'Title odds, win totals and how they have moved.'], standings: ['Standings', 'Conference records and the race for the League Title game.'],
  rankings: ['Power Rankings', "Who's playing best right now, by results and margin."], teams: ['History', 'Every team, champions, awards and every coach\'s career.'], stats: ['Stats', 'Season stat leaders: scoring, schedule strength, betting and ratings.'],
  team: ['Team', 'Record, schedule, stats and history.'], coach: ['Coach', 'Career record, stops and stats.'],
  vote: ['Voting', 'Game and Player of the Week, season awards and preseason picks.'], history: ['History', 'Every team, champions, awards and every coach\'s career.'],
  rules: ['Rules', 'How the league and the sportsbook work.'], postseason: ['Postseason', 'Tier Champions, the playoff and the league title race.'], draft: ['Team Draft', 'The restart draft: order, picks and the clock.'], review: ['Player Review', 'Check the AI\'s names for your players from one game.'], roster: ['Roster', 'Your players\' names, positions and numbers, so the AI gets them right.'], ratings: ['Player Ratings', 'The AI\'s 1.0-10.0 player ratings from each broadcast: fix them, then publish.'], account: ['Account', 'Your login, notifications and settings.'] };
const NAV = HUBS.map(h => [h[0], h[1]]);
// The League hub gains a Postseason page in tiered seasons, and a Team Draft page while a draft is set up.
function hubSubs(hub) {
  let subs = (HUBS.find(h => h[0] === hub) || [])[3] || [];
  if (hub !== 'league') return subs;
  if (tiered(D.league.season)) subs = subs.flatMap(x => x[0] === 'standings' ? [x, ['postseason', 'Postseason']] : [x]);
  // The Team Draft tab shows while a draft is running or its season hasn't been published yet. After that it's archived:
  // the board stays at #draft, linked from History → Champions.
  const Lg = D.league, Dr = Lg.draft;
  if (Dr && Dr.season >= Lg.season && (Dr.status !== 'done' || Lg.season < Dr.season)) subs = [['draft', 'Team Draft'], ...subs];
  return subs;
}
// Phones get the long, season-long sections folded; tablets and desktops keep them open. Whatever the viewer opens or
// closes is remembered for the visit (pages redraw often).
const wideScreen = () => { try { return matchMedia('(min-width: 900px)').matches; } catch (e) { return false; } };
const foldOpen = (k, def = wideScreen()) => UI.fold && k in UI.fold ? UI.fold[k] : def;
const fold = (k, title, right, body, def) => `<details class="fold" data-fold="${esc(k)}"${foldOpen(k, def) ? ' open' : ''}><summary><h2>${title}</h2><span class="fold-meta"><span class="fold-sum">${right}</span><span class="fold-go" aria-hidden="true">▾</span></span></summary>${body}</details>`;
document.addEventListener('toggle', e => { const d = e.target; if (d.matches && d.matches('details[data-fold]')) (UI.fold ||= {})[d.dataset.fold] = d.open; }, true);
const UI = { stSort: { key: 'place', dir: 1 }, prSort: { key: 'rank', dir: 1 }, prUsers: false, oddsSort: { key: 'titlePct', dir: -1 }, lbSort: { key: 'place', dir: 1 }, wkSort: { key: 'ts', dir: -1 }, metric: 'titlePct', acct: 'login', slip: null, msg: '', betWeek: null, mode: 'single', legs: [] };

/* ---------- small renderers ---------- */
const S = () => D.league.season;
// Seasons are shown by number only ("Season 5"): the dynasty's in-game years restart with each new dynasty.
const SN = y => 'Season ' + seasonNum(y);
const lineText = (g, l = lineOf(g)) => {
  if (!l) return '';
  const fav = l.spread <= 0 ? g.home : g.away;
  const fj = juiceOf(l, 'spread', fav === g.home ? 'home' : 'away');
  return `${l.spread === 0 ? 'PK' : esc(team(fav).abbr || team(fav).name) + ' ' + fmtLine(-Math.abs(l.spread))}${fj !== -110 ? ` (${fmtOdds(fj)})` : ''} · O/U ${l.total} · ${esc(team(g.away).abbr)} ${fmtOdds(l.mlAway)} / ${esc(team(g.home).abbr)} ${fmtOdds(l.mlHome)}`;
};
// Badges for a matchup: CPU GAME (a coach vs a CPU team) and the division when both teams share one.
function gameTags(g, o = {}) {
  const h = team(g.home), a = team(g.away), out = [];
  const cpu = side => { const c = coachOf(g, side); return !c || String(c).toUpperCase() === 'CPU'; };
  // Tiered seasons: a CPU game gets the CPU tag; a game between coaches gets only its conference (if it's a
  // conference game); Cracker Clash Series games are marked as such.
  const rv = !o.noRv && rivalryOf(g), rvT = rv ? `<span class="h2h rvtag" title="${esc(rv === 'Rivalry' ? 'Rivalry game' : rv)}">RIVALRY</span>` : '';
  if (tiered(g.season)) {
    // A CPU conference game also carries its conference.
    // The name comes from the coach's team (its tier conference), else the teams' shared conference.
    const cn = (g.type || 'reg') === 'reg' && isConfGame(g) ? ((!cpu('home') && h.conf) || (!cpu('away') && a.conf) || (h.conf && h.conf === a.conf ? h.conf : fbsConf(g.home, g.season)) || '') : '';
    const cnT = cn ? `<span class="h2h divtag" title="${esc(cn)} conference game">${esc(cn.toUpperCase())}</span>` : '';
    if (cpu('home') || cpu('away')) return '<span class="h2h cputag">CPU GAME</span>' + cnT + rvT;
    if (g.ccs) return '<span class="h2h ccstag" title="Cracker Clash Series: a cross-tier game between coaches">CRACKER CLASH</span>' + rvT;
    if (cnT) return cnT + rvT;
    return rvT;
  }
  if (cpu('home') || cpu('away')) out.push('<span class="h2h cputag">CPU GAME</span>');
  const conf = D.league.conference;
  const hd = divOf(h, g.season), ad = divOf(a, g.season);
  if ((g.type || 'reg') === 'reg' && hd && hd === ad && h.conf === conf && a.conf === conf) out.push(`<span class="h2h divtag" title="Both teams are in the ${esc(hd)} division">${esc(hd.toUpperCase())}</span>`);
  if (rvT) out.push(rvT);
  return out.join('');
}
// Week order: Game of the Week first, then games still to play (earliest kickoff first), then finals.
function weekOrder(games, gotwId) {
  // Game of the Week first, then unplayed games by kickoff time (unscheduled last) and then closest spread, then finals.
  const rank = g => g.id === gotwId ? 0 : played(g) ? 2 : 1;
  const kick = g => kickoffOf(g) || 9e15, spr = g => { const l = lineOf(g); return l && l.spread != null ? Math.abs(l.spread) : 99; };
  return games.map((g, i) => ({ g, i })).sort((x, y) => rank(x.g) - rank(y.g)
    || (rank(x.g) === 1 ? (kick(x.g) - kick(y.g)) || (spr(x.g) - spr(y.g)) : 0) || x.i - y.i).map(x => x.g);
}
// YouTube broadcasts linked to games (videos.json from the workflow; commissioner overrides on the game win).
let VIDS = null;
async function loadVideos() { try { const r = await fetch('videos.json?t=' + Math.floor(Date.now() / 600000), { cache: 'no-cache' }); if (r.ok) VIDS = await r.json(); } catch (e) { } }
const vidInfo = id => (VIDS?.videos || []).find(v => v.id === id) || { id, t: '', d: 0 };
// Every broadcast for a game, oldest first (several when a stream had to restart). The commissioner's
// choice on the game (a list, or 'none') wins over the automatic match.
const videosOf = g => {
  if (!g || g.video === 'none') return [];
  const raw = g.video || VIDS?.links?.[g.id] || [];
  return (Array.isArray(raw) ? raw : [raw]).filter(Boolean).map(vidInfo).sort((a, b) => a.d - b.d);
};
const videoOf = g => videosOf(g)[0]?.id || null;
// Player ratings the Game moments workflow made from each broadcast with Gemini (ai.json, loaded the first
// time a finished game is opened). The commissioner can hide a wrong one or ask for a redo (saved on the league doc).
let momsLoading = false;
function loadMoments() {
  if (AI.moms || momsLoading) return; momsLoading = true;
  loadAI().then(() => { if (/^#(game\/|team\/|home|stats|vote|ratings|roster|review|$)/.test(location.hash || '#home')) route(); });
}
// Under a final's recap: each team's rated players (1.0-10.0, from the AI's read of the broadcast and the commissioner's
// fixes) and the commissioner's controls (edit, redo, hide).
const POS_LIST = ['QB', 'RB', 'WR', 'TE', 'OL', 'DL', 'LB', 'CB', 'S', 'K', 'P'];
const rateChip = v => `<b class="rt rt-${rateBand(rateNum(v))}">${fmtRate(v)}</b>`;
function ratingsBlock(g, A, H) {
  const r = aiRecap(g); if (!r || !(r.pl || []).length) return '';
  const col = (side, t) => { const ps = ratedOf(g, side); if (!ps.length) return '';
    return `<div class="rt-col"><div class="rt-h">${chip(t.id, { rank: false })}</div><ul class="rt-list">${ps.map(p => `<li>${rateChip(p.g)}<div><a class="plink" href="#team/${esc(t.id)}"><b>${esc(shortName(playerName(t.id, g.season, p.n)))}</b></a>${p.pos && p.pos !== '?' ? ` <span class="muted small">${esc(p.pos)}</span>` : ''}</div></li>`).join('')}</ul></div>`; };
  return `<div class="rt-grid">${col('away', A)}${col('home', H)}</div>${aiProvisional(g) ? '<p class="muted small rt-prov">⏳ The coaches checked the names. The commissioner hasn\'t reviewed these ratings yet, so they may change.</p>' : ''}`;
}
function aiExtras(g, A, H) {
  const rec = AI.moms?.games?.[g.id], commish = isCommish(), hidden = (D.league.momHide || {})[g.id] || [];
  const redo = (D.league.momRedo || {})[g.id], pending = redo && (!rec || redo > rec.at * 1000);
  const ctl = commish ? `<p class="muted small" style="margin:10px 0 0">${rec && aiLive(g) ? `<a href="javascript:void 0" data-act="aiPub" data-gid="${esc(g.id)}" data-on="0">Unpublish</a> · ` : ''}<a href="javascript:void 0" data-act="aiEdit" data-gid="${esc(g.id)}">✎ Edit ratings</a> · <a href="#ratings/${g.week}">All of ${esc(wkShort(g.week, g.season))}</a>${rec || videosOf(g).length ? ` · <a href="javascript:void 0" data-act="momRedo" data-gid="${esc(g.id)}">${pending ? 'Redo requested' : 'Redo from the video'}</a>` : ''}${rec?.r ? ` · <a href="javascript:void 0" data-momhide="${esc(g.id)}|recap">${hidden.includes('recap') ? 'Show AI ratings' : 'Hide AI ratings'}</a>` : ''}</p>` : '';
  return ratingsBlock(g, A, H) + ctl;
}
// What keeps a write-up from passing every check (shown to the commissioner only).
const aiProblems = rec => { const c = rec?.chk || {}; return [...(c.names || []), ...(c.few || []).map(t => `${t}: fewer than two players rated`)]; };
// Commissioner only: the bot's write-up for a game nobody else can see yet, with what its checks found and a way to the
// next game waiting on him.
const aiDue = g => aiPending(g) || aiProvisional(g);
const aiQueue = () => D.games.filter(x => x.season === D.league.season && played(x) && aiDue(x)).sort((a, b) => (a.week || 0) - (b.week || 0) || (a.playedAt || 0) - (b.playedAt || 0));
function aiReview(g) {
  const rec = AI.moms?.games?.[g.id]; if (!isCommish() || !rec || !aiDue(g)) return '';
  if ((D.league.momRedo || {})[g.id] > rec.at * 1000) return `<div class="aireview"><b>🔁 Redo requested.</b> The AI is going to watch this game again from the video (newest requests go first; it may take a few hours if today's video allowance is used up). This older write-up stays hidden from everyone until you publish the new one.</div>`;
  const probs = aiProblems(rec), q = aiQueue(), nxt = q.filter(x => x.id !== g.id)[0];
  if (aiProvisional(g)) return `<div class="aireview"><b>✓ The coaches checked the names, so these ratings are live.</b> They're marked as not checked by you yet. Look them over and mark them checked (or fix them first).
    <div class="row" style="margin-top:8px"><button class="sm gold" data-act="aiPub" data-gid="${esc(g.id)}" data-on="1">Mark checked</button><button class="sm ghost" data-act="aiEdit" data-gid="${esc(g.id)}">✎ Edit first</button>${nxt ? `<a class="btn sm ghost" href="#game/${esc(nxt.id)}">Next to review ›</a>` : ''}</div></div>`;
  return `<div class="aireview"><b>🔒 Only you can see these AI ratings.</b> ${rec.clean ? 'They passed every check: both teams have players rated and no name is on both teams.' : 'Check these first:'}
    ${probs.length ? `<ul class="clean aireview-l">${probs.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}<div class="muted small">Fix names and ratings with ✎ Edit or on the <a href="#ratings/${g.week}">Player ratings</a> page (name fixes carry to every game), then publish.${q.length > 1 ? ` ${q.length} games are waiting on you.` : ''}</div>
    <div class="row" style="margin-top:8px"><button class="sm gold" data-act="aiPub" data-gid="${esc(g.id)}" data-on="1">Publish</button><button class="sm ghost" data-act="aiEdit" data-gid="${esc(g.id)}">✎ Edit first</button>${nxt ? `<a class="btn sm ghost" href="#game/${esc(nxt.id)}">Next to review ›</a>` : ''}</div></div>`;
}
// Commissioner: one game's rated players, editable in place (the Player ratings page, and ✎ Edit on a game page). Saved
// on the game as aiEdit (v 9): only the parts that differ from the AI's version, so a later recap rewrite still updates
// the rest. Ratings are 1.0-10.0 (8+ a standout, 4.5 or lower missed the mark); nothing else is said about a player.
const reEsc = x => String(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function rfRow(p) {
  const v = rateNum(p.g) || 6;
  return `<div class="rf-row" data-orig="${esc(p.n || '')}" data-u="${esc(p.u || '')}"><div class="rf-step"><button type="button" class="sm ghost" data-act="rfStep" data-d="-0.5" aria-label="Rate lower">−</button><input class="rt rt-${rateBand(v)} rf-v" inputmode="decimal" value="${v.toFixed(1)}" aria-label="Rating, 1.0 to 10.0"><button type="button" class="sm ghost" data-act="rfStep" data-d="0.5" aria-label="Rate higher">+</button></div><input class="rf-n" value="${esc(p.n || '')}" placeholder="F. Last" aria-label="Name" autocomplete="off" autocapitalize="words"><select class="rf-pos" aria-label="Position"><option value="">Pos</option>${POS_LIST.map(x => `<option${(p.pos || '') === x ? ' selected' : ''}>${x}</option>`).join('')}</select><button type="button" class="sm ghost rf-x" data-act="rfDel" aria-label="Remove player">✕</button></div>`;
}
function ratingsForm(g, opts = {}) {
  const A = team(g.away), H = team(g.home), rec = AI.moms?.games?.[g.id], pend = aiDue(g), prov = aiProvisional(g), e = aiEditOf(g);
  const notMine = (tid, n) => Object.values(rosterOf(tid)).some(v => v && v.x && v.n && v.n.toLowerCase() === String(n).toLowerCase());
  const side = (s, t) => `<div class="rf-side" data-side="${s}"><div class="rf-sh">${chip(t.id, { rank: false })}</div>${ratedOf(g, s).map(p => rfRow(p) + (notMine(t.id, p.n) ? `<div class="rf-flag">⚠ Coach ${esc(t.coach || '')} says ${esc(p.n)} isn't on ${esc(t.name)}</div>` : '')).join('')}<button type="button" class="sm ghost rf-add" data-act="rfAdd">＋ Add player</button></div>`;
  const probs = rec && !e ? aiProblems(rec) : [];
  return `<div class="rf" data-gid="${esc(g.id)}">${probs.length ? `<div class="rf-warn">${probs.map(x => `<div>⚠ ${esc(x)}</div>`).join('')}</div>` : ''}
    <div class="rf-sides">${side('away', A)}${side('home', H)}</div>
    <details class="rf-more"${opts.open ? ' open' : ''}><summary>Game notes for the AI</summary>
      <label class="aie-lbl">Game notes <span class="muted small">(names and big performances; the AI reads these when it watches)</span><textarea class="rf-notes" rows="2" maxlength="500">${esc(g.gameNotes || '')}</textarea></label>
    </details>
    <label class="aie-chk"><input type="checkbox" class="rf-fix" checked><span>Use my name fixes in every game (the AI learns them too)</span></label>
    <div class="row rf-btns">${pend ? `<button class="gold" data-act="rfSave" data-pub="1">${prov ? 'Save &amp; mark checked' : 'Save &amp; publish'}</button><button class="ghost" data-act="rfSave">Save</button>` : '<button class="gold" data-act="rfSave">Save</button>'}${opts.modal ? '<button class="ghost" data-close="1">Cancel</button>' : ''}${e ? '<button class="ghost" data-act="rfReset">Undo my edits</button>' : ''}</div></div>`;
}
function showAiEdit(gid) {
  const g = D.games.find(x => x.id === gid); if (!g) return;
  const A = team(g.away), H = team(g.home);
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card aie"><h2>Ratings: ${esc(A.abbr || A.name)} ${g.awayScore} @ ${esc(H.abbr || H.name)} ${g.homeScore}</h2>
    <p class="muted small" style="margin-top:0">Fix names, positions and ratings (1.0-10.0), or add players yourself. Names as <b>F. Last</b>. Your version replaces the AI's.</p>${ratingsForm(g, { modal: true })}</div></div>`;
}
function readRatings(root) {
  const gid = root.dataset.gid, g = D.games.find(x => x.id === gid), rec = AI.moms?.games?.[gid];
  const fl = n => shortName(n);
  const pfix = {};
  const pl = [...root.querySelectorAll('.rf-row')].map(el => { const n = fl(el.querySelector('.rf-n').value); if (!n) return null;
    const s = el.closest('.rf-side').dataset.side, orig = (el.dataset.orig || '').trim(), pos = el.querySelector('.rf-pos').value;
    if (orig && orig.toLowerCase() !== n.toLowerCase() && g?.[s]) (pfix[g[s]] ||= {})[orig.toLowerCase()] = n;
    return { n: n.slice(0, 40), s, u: UNIT_OF[pos] || el.dataset.u || 'O', pos: pos || '?', g: rateNum(parseFloat(el.querySelector('.rf-v').value.replace(',', '.'))) || 6 }; }).filter(Boolean);
  // compared with the AI's version as the editor showed it (name fixes applied), so an unchanged save stores nothing
  const bpl = (rec?.r?.pl || []).filter(o => o && o.n).map(o => ({ ...o, n: g ? fixName(g[o.s], o.n, g.season) : o.n }));
  const key = x => JSON.stringify(x.map(o => [o.s, o.n, o.pos && o.pos !== '?' ? o.pos : '', rateNum(o.g)]).sort());
  return { data: { aiEdit: key(pl) === key(bpl) ? null : { v: AI_VER, pl }, gameNotes: root.querySelector('.rf-notes').value.trim().slice(0, 500) },
    pfix: root.querySelector('.rf-fix')?.checked ? pfix : {} };
}
// Coaches: the team's roster for the AI (#roster; the commissioner can open any team's as #roster/<team>). Names,
// positions and jersey numbers only: they fix how players are named everywhere and the AI uses them when it watches.
// Ratings stay with the commissioner. New players the AI rated show up first, with a to-do item until confirmed.
// Injury: a status, and for "Out" the week he's expected back (or "not sure"). Shown on previews, team pages and the
// other coach's scouting report; the AI is told he's not playing.
const injSel = v => { const L = D.league, st = injuryOf(v), last = Math.max(L.week + 1, ...D.games.filter(g => g.season === L.season).map(g => +g.week || 0)) + 1;
  return `<div class="ro-inj"><span aria-hidden="true">🩹</span><select class="ro-is" aria-label="Injury">${[['', 'Healthy'], ...Object.entries(INJ_TXT)].map(([k, t]) => `<option value="${k}"${(st || '') === k ? ' selected' : ''}>${t}</option>`).join('')}</select><select class="ro-back" aria-label="Expected back"${st === 'out' ? '' : ' hidden'}><option value="">Back: not sure</option>${Array.from({ length: Math.max(0, last - L.week) }, (_, i) => L.week + 1 + i).map(w => `<option value="${w}"${st === 'out' && +v.back === w ? ' selected' : ''}>Back ${esc(wkName(w))}</option>`).join('')}</select></div>`; };
const pkeyOf = n => { const [fi, last] = nameKey(String(n).toLowerCase().replace(/[^a-z' .,-]/g, '')); return fi ? fi + ' ' + last : last; };   // same as the site's player key
const roRow = (key, v, isNew) => `<div class="ro-row${isNew ? ' ro-new' : ''}${injuryOf(v) ? ' ro-hurt' : ''}" data-key="${esc(key)}"><input class="ro-n" value="${esc(v.n || '')}" placeholder="Name (F. Last or full)" aria-label="Name" autocomplete="off" autocapitalize="words" maxlength="40"><select class="ro-pos" aria-label="Position"><option value="">Pos</option>${POS_LIST.map(x => `<option${(v.pos || '') === x ? ' selected' : ''}>${x}</option>`).join('')}</select><input class="ro-num" value="${esc(v.num ?? '')}" inputmode="numeric" maxlength="2" placeholder="#" aria-label="Jersey number">${isNew === 'review' ? `<span></span>${injSel(v).replace(/<\/div>$/, '<label class="ro-x ro-x2"><input type="checkbox"> Not on my team</label></div>')}` : isNew ? `<label class="ro-x"><input type="checkbox"> Not on my team</label>` : `<button type="button" class="sm ghost" data-act="roDel" aria-label="Remove from roster">✕</button>${injSel(v)}`}</div>`;
// A team's injury report, for previews, team pages and scouting (empty when everyone's healthy).
const injList = tid => injuries(tid).map(v => `${v.pos ? esc(v.pos) + ' ' : ''}<b>${esc(v.n)}</b>${v.num != null ? ` <span class="muted">#${esc(v.num)}</span>` : ''}: <span class="${v.st === 'q' ? 'inj-q' : 'inj-out'}">${esc(injText(v))}</span>`);
function injuryCard(g) {
  if (played(g)) return '';
  const rows = [g.away, g.home].map(tid => [tid, injList(tid)]).filter(([, l]) => l.length);
  if (!rows.length) return '';
  return `<div class="card"><h3 style="margin-top:0">🩹 Injury report</h3>${rows.map(([tid, l]) => `<div class="inj-team">${chip(tid, { rank: false })}<ul class="clean small">${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}<p class="muted small" style="margin:6px 0 0">Reported by each team's coach.</p></div>`;
}
function rosterPage(arg) {
  const me = auth.profile, tid = isCommish() && arg ? arg : me?.teamId;
  if (!tid) return `<div class="card empty">${auth.user ? 'Your account isn\'t linked to a team yet.' : 'Log in as a coach to keep your roster.'}</div>`;
  if (!AI.moms) { loadMoments(); return '<div class="card empty">Loading…</div>'; }
  const t = team(tid), r = rosterOf(tid), nw = rosterNew(tid), ORDER = POS_LIST;
  const kept = Object.entries(r).filter(([, v]) => v && v.n && !v.x).sort(([, a], [, b]) => (ORDER.indexOf(a.pos) + 1 || 99) - (ORDER.indexOf(b.pos) + 1 || 99) || a.n.localeCompare(b.n));
  const gone = Object.entries(r).filter(([, v]) => v && v.x);
  const fk = UI.roFocus ? pkeyOf(UI.roFocus) : null; UI.roFocus = null;
  if (fk) requestAnimationFrame(() => { const el = [...document.querySelectorAll('.ro-row')].find(r => pkeyOf(r.querySelector('.ro-n').value) === fk);
    if (el) { el.classList.add('ro-focus'); el.scrollIntoView({ block: 'center' }); } });
  return `<div class="card ro" data-tid="${esc(tid)}"><div class="row" style="gap:10px;align-items:center;margin-bottom:6px">${chip(tid, { rank: false })}<span class="muted small">${kept.length} player${kept.length === 1 ? '' : 's'} on file</span></div>
    <p class="muted small" style="margin:0 0 8px">The AI reads names off the broadcast, so it gets some wrong. Confirm each player's name, position and number and it uses them from then on. Ratings are set by the AI and the commissioner.</p>
    ${nw.length ? `<h3 class="ro-h">New from the broadcasts <span class="tag gold">${nw.length}</span></h3><p class="muted small" style="margin:0 0 4px">Fix anything that's wrong and save. Tick “Not on my team” if the AI put someone on the wrong team.</p>${nw.map(p => roRow(p.n.toLowerCase(), { n: p.n, pos: p.pos }, true)).join('')}` : ''}
    <h3 class="ro-h">${esc(t.name)} roster</h3><p class="muted small" style="margin:0 0 4px">🩹 Mark injuries under each player: they show on game previews and the other coach's scouting report, and the AI knows he's not playing.</p>${kept.map(([k, v]) => roRow(k, v, false)).join('') || '<p class="muted small" style="margin:4px 0">Nobody yet. Add your key players so the AI knows their names.</p>'}
    <div id="roAdd"></div><button type="button" class="sm ghost" data-act="roAdd" style="margin-top:6px">＋ Add a player</button>
    ${gone.length ? `<details class="ro-gone"><summary class="small muted">${gone.length} marked not on your team</summary>${gone.map(([k, v]) => `<div class="small ro-g" data-key="${esc(k)}">${esc(v.n)} <a href="javascript:void 0" data-act="roUndo">Undo</a></div>`).join('')}</details>` : ''}
    <div class="row" style="margin-top:12px"><button class="gold" data-act="roSave">Save roster</button></div></div>`;
}
// Coaches: review one game's players for your team (#review/<game>): the AI's names, fixed with your roster. Fix the
// name, position, number or injury, or tick "Not on my team". No ratings here (they're the commissioner's). Saving
// updates the roster (so the fixes carry to every game and the AI) and checks the game off your to-do list.
function reviewPage(gid) {
  const g = D.games.find(x => x.id === gid), me = auth.profile;
  if (!g) return '<div class="card empty">That game isn\'t on the schedule.</div>';
  if (!AI.moms) { loadMoments(); return '<div class="card empty">Loading…</div>'; }
  const tid = me?.teamId && (g.home === me.teamId || g.away === me.teamId) ? me.teamId : null;
  if (!tid) return '<div class="card empty">Only the coaches in this game can review its players.</div>';
  const opp = team(g.home === tid ? g.away : g.home), r = rosterOf(tid), ps = reviewSide(g, tid);
  const keyOf = p => { const k = pkeyOf(p.n); return Object.keys(r).find(x => r[x] && r[x].n && pkeyOf(r[x].n) === k) || p.raw.toLowerCase(); };
  const done = coachReviewed(g, tid), left = coachReviews(tid).filter(x => x.id !== gid);
  return `<div class="card ro" data-tid="${esc(tid)}" data-gid="${esc(gid)}"><div class="rf-top"><a href="#game/${esc(gid)}"><b>${esc(wkName(g.week, g.season))}: ${esc(team(g.away).abbr || team(g.away).name)} ${g.awayScore} @ ${esc(team(g.home).abbr || team(g.home).name)} ${g.homeScore}</b> ›</a>${done ? '<span class="small win">✓ Reviewed</span>' : ''}</div>
    <p class="muted small" style="margin:0 0 6px">These are the ${esc(team(tid).name)} players the AI picked out of the broadcast against ${esc(opp.name)}. Fix any name, position or number, mark injuries, or tick “Not on my team.” Your fixes carry to every game and the AI uses them from now on. Ratings are up to the commissioner. Once ${[g.home, g.away].filter(x => isUserTeam(team(x))).length > 1 ? 'both coaches have' : 'you\'ve'} reviewed, the ratings go up on the site, marked as not yet checked by the commissioner.</p>
    ${ps.length ? ps.map(p => roRow(keyOf(p), { ...(r[keyOf(p)] || {}), n: p.n, pos: (r[keyOf(p)] || {}).pos || p.pos }, 'review')).join('') : '<p class="muted small">The AI didn\'t name anyone on your team in this game.</p>'}
    <div id="roAdd"></div><button type="button" class="sm ghost" data-act="roAdd" style="margin-top:6px">＋ Add a player the AI missed</button>
    <div class="row" style="margin-top:12px"><button class="gold" data-act="roSave" data-review="1">${done ? 'Save' : 'Looks good · Save'}</button>${left.length ? `<a class="btn ghost" href="#review/${esc(left[0].id)}">Next game ›</a>` : ''}</div></div>`;
}
// Commissioner: the Player ratings page (#ratings/<week>): every game of a week with its rated players, editable in
// place, and that week's Player of the Week ballot (the top-rated player from each team) as it stands.
function ratingsPage(arg) {
  if (!isCommish()) return '<div class="card empty">Only the commissioner can edit player ratings. Ratings show on each game page.</div>';
  if (!AI.moms) { loadMoments(); return '<div class="card empty">Loading ratings…</div>'; }
  const s = D.league.season, fin = D.games.filter(g => g.season === s && played(g) && !g.forfeit);
  const weeks = [...new Set(fin.map(g => g.week))].sort((a, b) => a - b);
  if (!weeks.length) return '<div class="card empty">Ratings show up here once games are played.</div>';
  const waiting = fin.filter(aiDue), wOf = w => waiting.filter(g => g.week === w).length;
  const pw = potwWeek(), w = weeks.includes(+arg) ? +arg : weeks.find(wOf) ?? (weeks.includes(pw) ? pw : weeks[weeks.length - 1]);
  const gs = fin.filter(g => g.week === w).sort((a, b) => (aiDue(b) ? 1 : 0) - (aiDue(a) ? 1 : 0) || (a.playedAt || 0) - (b.playedAt || 0));
  const uvu = g => isUserTeam(team(g.home)) && isUserTeam(team(g.away));
  const status = g => { const rec = AI.moms.games[g.id];
    if (aiPending(g)) return ['gold', rec.clean ? 'Waiting for you · passed every check' : 'Waiting for you'];
    if (aiProvisional(g)) return ['gold', 'Live (coaches checked names) · waiting for your check'];
    if (rec) return ['win', 'Published'];
    if (aiEditOf(g)) return ['win', 'Rated by you'];
    if (uvu(g) && videosOf(g).length) return ['muted', (D.league.momRedo || {})[g.id] ? 'Redo requested: the AI is on it' : 'The AI hasn\'t watched it yet'];
    return ['muted', videosOf(g).length ? 'The AI only watches user-vs-user games' : 'No broadcast linked']; };
  const cands = potwCandidates(s, w), ballot = cands.length ? cands.map(c => `<b>${esc(c.name)}</b> <span class="muted">(${esc(team(c.tid).abbr || team(c.tid).name)} · ${fmtRate(c.grade)})</span>`).join(', ') : '';
  const cards = gs.map(g => { const [cls, txt] = status(g), has = AI.moms.games[g.id] || aiEditOf(g);
    const cr = AI.moms.games[g.id] ? [g.away, g.home].filter(tid => isUserTeam(team(tid))).map(tid => `${coachReviewed(g, tid) ? '<span class="win">✓</span>' : '<span class="muted">…</span>'} ${esc(team(tid).abbr || team(tid).name)} coach`).join(' · ') : '';
    return `<div class="card rf-card"><div class="rf-top"><a href="#game/${esc(g.id)}"><b>${esc(team(g.away).abbr || team(g.away).name)} ${g.awayScore} @ ${esc(team(g.home).abbr || team(g.home).name)} ${g.homeScore}</b> ›</a><span class="small ${cls === 'gold' ? 'rf-due' : cls}">${esc(txt)}</span></div>${cr ? `<div class="small rf-cr">Players reviewed: ${cr}</div>` : ''}
      ${!has ? `<button class="sm ghost" data-act="rfOpen" data-gid="${esc(g.id)}">＋ Rate players by hand</button>` : aiDue(g) ? ratingsForm(g)
        : `<details class="rf-pubd"><summary><span class="small">${['away', 'home'].map(sd => { const p = ratedOf(g, sd)[0]; return p ? `${rateChip(p.g)} <b>${esc(p.n)}</b> <span class="muted">${esc(team(g[sd]).abbr || team(g[sd]).name)}</span>` : ''; }).filter(Boolean).join(' &nbsp;·&nbsp; ')}</span><span class="rf-edit">✎ Edit</span></summary>${ratingsForm(g)}</details>`}</div>`; }).join('');
  return `<div class="card"><p class="muted small" style="margin:0">Fix names, positions and ratings (1.0-10.0) as the AI's ratings come in, then publish. The top-rated player from each team that played goes on that week's Player of the Week ballot. ${waiting.length ? `<b>${waiting.length} game${waiting.length === 1 ? '' : 's'}</b> waiting for you.` : 'Nothing is waiting for you.'}</p>
    <div class="wp-row rf-weeks" style="margin-top:10px">${weeks.map(x => `<a class="wp${x === w ? ' on' : ''}" href="#ratings/${x}">${esc(wkShort(x, s))}${wOf(x) ? `<i class="sdot" aria-label="${wOf(x)} waiting"></i>` : ''}</a>`).join('')}</div></div>
    <h2>${esc(wkName(w, s))}</h2>
    <div class="card small rf-ballot">🏅 <b>Player of the Week ballot:</b> ${ballot || '<span class="muted">nobody yet. A team joins once its game\'s ratings are published.</span>'}</div>
    ${cards}`;
}
// Game preview: Players to watch, its own card right after the preview. Each team's two highest-rated healthy players
// this season (broadcast ratings) with their average and latest rating, and who's out injured among its best.
// Until a team's broadcasts are rated, its top 5 players by overall from the season-start roster screenshot stand in.
const topOvrOf = (t, s) => { const T = D.teams.find(x => x.id === t.id) || {}; return T.topOvrS === s && Array.isArray(T.topOvr) ? T.topOvr.filter(p => p && p.n) : []; };
// Coach page: its sections fold away so the page reads as a short list of headings. Season by season starts open;
// a section someone opens stays open as they move between coaches (this visit only).
UI.folds = UI.folds || {};
document.addEventListener('toggle', e => { const d = e.target; if (d.classList && d.classList.contains('fold') && d.dataset.fold) UI.folds[d.dataset.fold] = d.open; }, true);
function foldSections(html, keep = ['Season by season']) {
  const T = document.createElement('template'); T.innerHTML = html; const root = T.content;
  const mk = (title, head) => { const d = document.createElement('details'), key = 'coach:' + title; d.className = 'card fold'; d.dataset.fold = key; d.open = UI.folds[key] ?? keep.includes(title);
    const sm = document.createElement('summary'); sm.append(head); d.append(sm); return d; };
  [...root.children].forEach(el => {
    // A card that starts with its heading (or a heading row) folds under that heading.
    if (el.classList.contains('card')) {
      const f = el.firstElementChild, h = f && (f.tagName === 'H3' ? f : f.classList.contains('row') ? f.querySelector(':scope > h3') : null);
      if (!h) return;
      const d = mk(h.textContent.trim(), f); while (el.firstChild) d.append(el.firstChild); el.replaceWith(d); return;
    }
    // A section that starts with a big heading (Sportsbook, Cracker Pass) folds with everything up to the next one.
    if (el.tagName === 'H2' && el.parentNode === root) {
      const title = el.textContent.trim(), h3 = document.createElement('h3'); h3.textContent = title;
      const d = mk(title, h3), body = []; let n = el.nextElementSibling; while (n && n.tagName !== 'H2') { body.push(n); n = n.nextElementSibling; }
      body.forEach(x => d.append(x)); el.replaceWith(d);
    }
  });
  return T.innerHTML;
}
function playersWatchCard(A, H, s) {
  if (!AI.moms) loadMoments();
  let usedOvr = false, usedAI = false;
  const col = t => {
    const all = AI.moms ? teamPlayers(t.id, s).filter(x => x.grade) : [], ok = all.filter(x => !isOut(t.id, x.name)).slice(0, 2), hurt = all.slice(0, 3).filter(x => isOut(t.id, x.name));
    if (!ok.length && !hurt.length) { const ro = topOvrOf(t, s); if (!ro.length) return ''; usedOvr = true;
      return `<div class="rt-col"><div class="rt-h">${chip(t.id, { rank: false })}</div><ul class="rt-list">${ro.slice(0, 3).map(p => `<li><span class="ovr-chip" title="Overall rating"><small>OVR</small>${esc(p.ovr ?? '–')}</span><div><b>${esc(shortName(p.n))}</b>${p.pos ? ` <span class="muted small">${esc(p.pos)}</span>` : ''}${isOut(t.id, p.n) ? ' <span class="inj-out small">out</span>' : ''}${p.yr ? `<div class="muted small">${esc(p.yr)}</div>` : ''}</div></li>`).join('')}</ul></div>`; }
    usedAI = true;
    return `<div class="rt-col"><div class="rt-h">${chip(t.id, { rank: false })}</div><ul class="rt-list">${ok.map(p => `<li>${rateChip(Math.round(p.grade * 10) / 10)}<div><a class="plink" href="#team/${esc(t.id)}"><b>${esc(shortName(p.name))}</b></a>${p.pos ? ` <span class="muted small">${esc(p.pos)}</span>` : ''}<div class="muted small">${p.games > 1 ? `${fmtRate(p.grade)} average over ${p.games} games${p.lines[0] ? ` · last: ${esc(p.lines[0].l)} (${esc(wkShort(p.lines[0].w, s))})` : ''}` : p.lines[0] ? `${esc(p.lines[0].l)} (${esc(wkShort(p.lines[0].w, s))})` : ''}</div></div></li>`).join('')}</ul>${hurt.length ? `<p class="small" style="margin:4px 0 0">🩹 ${hurt.map(p => `<span class="inj-out">${esc(shortName(p.name))}</span> (${fmtRate(p.grade)} avg) is out`).join(', ')}.</p>` : ''}</div>`;
  };
  const a = col(A), h = col(H);
  return a || h ? `<div class="card"><h3 style="margin-top:0">Players to watch</h3><div class="rt-grid">${a}${h}</div><p class="muted small" style="margin:8px 0 0">${usedOvr ? (usedAI ? 'Rated teams: highest-rated healthy players from the broadcasts (1.0-10.0). Others: the top 3 by overall from the season-start roster, until their broadcasts are rated.' : 'Top 3 by overall from the season-start roster until broadcast ratings take over.') : 'Highest-rated healthy players this season, from the broadcast ratings (1.0-10.0).'}</p></div>` : '';
}
// "Taylor Coleman" -> "T. Coleman"; a last name alone stays as is. (Recaps and previews keep full names.)
// Story helpers for player ratings: "Jim Battles (QB)", "a 7.4" / "an 8.1", and a wording choice fixed by the game.
const rName = p => `${p.n}${p.pos && p.pos !== '?' ? ` (${p.pos})` : ''}`;
const aR = v => (/^8/.test(fmtRate(v)) ? 'an' : 'a');
const gpick = g => { let h = 0; for (const c of String(g.id)) h = (h * 31 + c.charCodeAt(0)) | 0; let k = 0; return arr => arr[(Math.abs(h) + k++) % arr.length]; };
// Jr./Sr./II-V stay with the last name, and a name already written as an initial ("J.Smith Jr.", the way game
// rosters show it) keeps its last name: "J. Smith Jr.", never "J. Jr.".
const shortName = n => { const s = String(n || '').trim().replace(/\s+/g, ' ').replace(/^([A-Za-z])\.\s*(?=[A-Za-z])/, '$1. '), w = s.split(' ');
  if (w.length < 2 || /^[A-Za-z]\.$/.test(w[0]) || (w.length === 2 && /^(jr|sr|ii|iii|iv|v)\.?$/i.test(w[1]))) return s;
  return `${w[0][0].toUpperCase()}. ${w.slice(1).join(' ')}`; };
// Team page: the team's top 3 players on offense and defense this season (from the broadcasts the AI watched and the
// commissioner's edits), and what's been working / where the team struggles.
function scoutCard(t, s = D.league.season) {
  if (!AI.moms) loadMoments();
  const top = AI.moms ? topPlayers(t.id, s) : { O: [], D: [] }, sc = AI.moms ? teamScouting(t.id, s) : [], mine = s === D.league.season && (auth.profile?.teamId === t.id || isCommish());
  const roHref = `#roster${auth.profile?.teamId === t.id ? '' : '/' + esc(t.id)}`;
  const ro = mine ? `<a class="btn sm gold" href="${roHref}">✎ Edit roster &amp; injuries</a>` : '';
  const inj = s === D.league.season ? injList(t.id) : [], injH = inj.length ? `<h4 style="margin:14px 0 6px">🩹 Injury report</h4><ul class="clean small">${inj.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  if (!top.O.length && !top.D.length && !sc.length) { const tov = topOvrOf(t, s);
    if (tov.length) return `<div class="card"><div class="tp-top"><h3 style="margin:0">Top players</h3>${ro}</div><ol class="tp-list tp-ovr">${tov.map(p => `<li><div><b>${esc(shortName(p.n))}</b>${isOut(t.id, p.n) ? ' <span class="inj-out small">out</span>' : ''}${p.pos ? ` <span class="muted small">${esc(p.pos)}${p.yr ? ' · ' + esc(p.yr) : ''}</span>` : ''}</div><span class="ovr-chip" title="Overall rating"><small>OVR</small>${esc(p.ovr ?? '–')}</span></li>`).join('')}</ol>${injH}<p class="muted small" style="margin:10px 0 0">Top 5 by overall from the season-start roster. Broadcast ratings take over once his games are rated.</p></div>`;
    return ro || injH ? `<div class="card">${ro ? `<div class="tp-top"><h3 style="margin:0">Roster</h3>${ro}</div>` : ''}${injH}</div>` : ''; }
  // ✎ next to a player opens the roster editor at his row (name, position, number, injury), for his coach or the commissioner
  const fix = p => mine ? ` <a href="${roHref}" class="pedit" data-rofocus="${esc(p.name)}" title="Edit name, position, number or injury">✎</a>` : '';
  const unit = (lbl, ps) => ps.length ? `<h4 class="tp-h">${lbl}</h4><ol class="tp-list">${ps.map(p => `<li><div><b>${esc(shortName(p.name))}</b>${isOut(t.id, p.name) ? ' <span class="inj-out small">out</span>' : ''}${fix(p)}${p.pos ? ` <span class="muted small">${esc(p.pos)}</span>` : ''}${p.lines[0]?.l ? `<div class="muted small">${esc(wkShort(p.lines[0].w, s))}: ${esc(p.lines[0].l)}</div>` : ''}</div><span class="tp-g">${p.games} gm${p.grade ? ` · <b>${p.grade.toFixed(1)}</b>` : ''}</span></li>`).join('')}</ol>` : '';
  return `<div class="card"><div class="tp-top"><h3 style="margin:0">Top players</h3>${ro}</div>
    <div class="tp-grid">${unit('Offense', top.O)}${unit('Defense', top.D)}</div>${injH}
    ${sc.length ? `<h4 style="margin:14px 0 6px">Scouting report</h4><ul class="clean small">${sc.map(x => `<li><span class="muted">${wkShort(x.g.week, x.g.season)}:</span> ${x.good ? `<span class="win">+</span> ${esc(x.good)}` : ''}${x.good && x.bad ? ' ' : ''}${x.bad ? `<span class="loss">−</span> ${esc(x.bad)}` : ''}</li>`).join('')}</ul>` : ''}
    <p class="muted small" style="margin:10px 0 0">From this season's broadcasts and the commissioner's fixes. Ratings are 1.0-10.0 per game, averaged.</p></div>`;
}
// Broadcasts the commissioner filed as "User vs CPU" (games against teams outside the league), on the team's page.
// Each one belongs to a team AND a season: the season saved when it was filed, else "S2" / "Season 2" in the title,
// else the season whose league broadcasts are closest in date. A past-season page shows that season's; the current
// page shows every season the current coach has run this team, so a coach's CPU broadcasts stay with the team he
// played them for and start fresh at a new job.
let _vr = null, _vrKey = '';
function seasonVidRanges() {
  const key = (VIDS?.videos || []).length + '|' + D.games.length; if (_vr && key === _vrKey) return _vr;
  _vrKey = key; _vr = {};
  D.games.forEach(g => videosOf(g).forEach(v => { if (!v.d) return; const r = _vr[g.season] || (_vr[g.season] = [v.d, v.d]); r[0] = Math.min(r[0], v.d); r[1] = Math.max(r[1], v.d); }));
  return _vr;
}
function cpuVidSeason(x, v) {
  const m = String(v.t || '').match(/\bS(?:eason)?\s*(\d{1,2})\b/i); if (m) return (D.league.firstSeason || 2026) + +m[1] - 1;
  if (x.s) return +x.s;
  if (!v.d) return null;
  let best = null, bd = Infinity;
  Object.entries(seasonVidRanges()).forEach(([se, r]) => { const dist = v.d < r[0] ? r[0] - v.d : v.d > r[1] ? v.d - r[1] : 0; if (dist < bd) { bd = dist; best = +se; } });
  return best;
}
// Who ran a team in a season (most games coached), by the coach recorded on its games.
function teamCoachIn(tid, s) {
  const c = {}; D.games.filter(g => g.season === s && (g.home === tid || g.away === tid)).forEach(g => { const k = coachOf(g, g.home === tid ? 'home' : 'away'); c[k] = (c[k] || 0) + 1; });
  return Object.entries(c).sort((a, b) => b[1] - a[1])[0]?.[0] || '';
}
function cpuBroadcasts(tid, s = D.league.season) {
  const cur = D.league.season, list = Array.isArray(D.league.vidCpu) ? D.league.vidCpu : [];
  const coachNow = s === cur ? (teamCoachIn(tid, cur) || team(tid).coach || '') : '';
  const keep = se => s !== cur ? se === s
    : se == null || se === cur || (coachNow && coachNow !== 'CPU' && teamCoachIn(tid, se).toLowerCase() === coachNow.toLowerCase());
  const vs = list.filter(x => (x.t || []).includes(tid)).map(x => { const v = vidInfo(x.v); return { ...v, se: cpuVidSeason(x, v) }; }).filter(v => keep(v.se)).sort((a, b) => b.d - a.d);
  if (!vs.length) return '';
  const short = t => String(t || 'OEC on YouTube').replace(/^OEC\s+CFB\s+League\s*/i, '').trim();   // the channel name is on every title
  // The season heading carries "S3", so drop it from the front of the title ("S3, W3 - FIU @ FAU" → "W3 - FIU @ FAU").
  const label = v => short(v.t).replace(/^S(?:eason)?\s*\d{1,2}\s*[,:·-]?\s*/i, '') || short(v.t);
  const by = {}; vs.slice(0, 30).forEach(v => (by[v.se || 0] = by[v.se || 0] || []).push(v));
  const groups = Object.keys(by).map(Number).sort((a, b) => b - a);
  return `<details class="card cpubox"><summary><div class="sumrow"><span class="cpu-ic" aria-hidden="true">▶</span><span class="cpu-t"><b>Broadcasts vs CPU teams</b><small>${vs.length} video${vs.length === 1 ? '' : 's'}${groups.length > 1 || groups[0] ? ` · ${groups.filter(Boolean).map(x => 'S' + seasonNum(x)).join(', ')}` : ''}</small></span><span class="go" aria-hidden="true">›</span></div></summary>
    ${groups.map(se => `<div class="cpu-se"><h4>${se ? `Season ${seasonNum(se)} <span>${se}</span>` : 'Other'}</h4>${by[se].map(v => `<a class="cpu-v" href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener"><i aria-hidden="true">▶</i><span>${esc(label(v))}</span></a>`).join('')}</div>`).join('')}</details>`;
}
// YouTube-style red play button (used instead of video thumbnails, which vary too much in look)
const YT_BTN = '<svg class="ytbtn" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="#fff"/></svg>';
// The league title game gets the Game of the Week treatment: gold border and its own label.
// Drawn in the text's own color: the emoji versions are yellow and vanish on gold tags.
const BOLT = '<svg class="gi" viewBox="0 0 24 24" aria-hidden="true"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>';
const CUP = '<svg class="gi" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3h10v2h4v3a5 5 0 0 1-4.6 5A5 5 0 0 1 13 15.9V18h4v3H7v-3h4v-2.100A5 5 0 0 1 7.600 13 5 5 0 0 1 3 8V5h4zM5 7v1a3 3 0 0 0 2 2.800V7zm14 0h-2v3.800A3 3 0 0 0 19 8z"/></svg>';
const boostTag = w => w.boost ? ` <span class="boosttag">${BOLT} +${boostPct(w.boost)}%</span>` : '';
const champRibbon = () => tiered() ? '🏆 League Champion' : `🏆 ${esc(D.league.conference ? D.league.conference + ' ' : '')}Championship`;
function broadcastCard(g) {
  const vs = videosOf(g); if (!vs.length) return '';
  const one = vs.length === 1, v = vs[0];
  const inner = `${YT_BTN}<span><b>Watch the broadcast</b>${one ? '' : `<span class="muted small">${vs.length} parts</span>`}</span>`;
  return one ? `<a class="card vidcard" href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener">${inner}</a>`
    : `<a class="card vidcard" href="#" data-vidlist="${esc(g.id)}">${inner}</a>`;
}
function showVideoList(gid) {
  const g = D.games.find(x => x.id === gid), vs = videosOf(g); if (!vs.length) return;
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card"><h2>Watch the broadcast</h2>
    <p class="muted small" style="margin-top:0">${esc(team(g.away).name)} ${g.neutral ? 'vs' : '@'} ${esc(team(g.home).name)} was streamed in ${vs.length} parts.</p>
    ${vs.map((v, i) => `<a class="vidpart" href="https://youtu.be/${esc(v.id)}" target="_blank" rel="noopener">${YT_BTN}<span><b>Part ${i + 1}</b>${v.d ? `<span class="muted small">${new Date(v.d).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</span>` : ''}</span></a>`).join('')}
    <div class="row" style="margin-top:12px"><button class="ghost" data-close="1">Close</button></div></div></div>`;
}
// Home page only: the featured game (Game of the Week or the title game) as a big preview card, like the top of a game page.
function featureCard(g, { ribbon, note = '' } = {}) {
  const L = D.league, s = g.season, A = team(g.away), H = team(g.home), done = played(g), l = lineOf(g);
  const recs = records(s, g.week), rk = t => rankOf(t.id, s, g.week);   // record and rank both as of kickoff
  const coach = side => done ? coachOf(g, side) : isUserTeam(side === 'home' ? H : A) ? (side === 'home' ? H : A).coach : 'CPU';
  const hw = +g.homeScore > +g.awayScore;
  const sideHtml = (t, side, won) => `<div class="gp-team ${done && !won ? 'l' : ''}">${sideLbl(g, side)}${teamPlate(t, 'gp')}<div><div class="gp-name">${rk(t) ? `<span class="rk">#${rk(t)}</span>` : ''}${esc(t.name)}</div>
    <div class="muted small">${rec(recs[t.id])} · ${esc(coach(side))}</div></div>${done ? `<div class="gp-score">${g.forfeit ? (won ? 'FW' : 'FL') : g[side + 'Score']}</div>` : ''}</div>`;
  const ko = kickoffOf(g);
  return `<div class="card gp-head gotw feature" data-game="${esc(g.id)}"><span class="ribbon">${ribbon}</span>
    ${gameTags(g) ? `<div class="feat-tags">${gameTags(g)}</div>` : ''}
    <div class="gp-vs">${sideHtml(A, 'away', !hw)}<div class="gp-at">${g.neutral ? 'vs' : '@'}</div>${sideHtml(H, 'home', hw)}</div>
    ${ko ? `<div class="feat-meta"><span>🕗 <b>${esc(fmtKick(ko))}</b></span></div>` : ''}
    ${l && !g.forfeit ? probBar(g, l, done) : ''}
    ${note ? `<div class="meta" style="text-align:center;margin-top:8px">${note}</div>` : ''}
    <div class="feat-act"><a class="btn ghost" href="#game/${esc(g.id)}">${done ? 'Recap' : 'Preview'} →</a></div></div>`;
}
// Score bug: two team rows (plate, name, coach; score when final, line and win chance before), a win bar, and a
// one-line footer. Used on Home, Schedule and team pages; the whole card opens the game.
// Away/home label for a team in a matchup (left of the plate in score bugs, above the name on side-by-side layouts).
// Neutral-site games get none.
const sideLbl = (g, side) => g.neutral ? '' : `<span class="sidelbl ${side}">${side === 'home' ? 'HOME' : 'AWAY'}</span>`;
const teamPlate = (t, cls = '') => `<i class="plate ${cls}" style="${plateCss(t)}">${esc(t.abbr || (t.name || '').slice(0, 4).toUpperCase())}</i>`;
// "Last meeting" flashback on upcoming game cards: the score of the last time these two teams played.
function lastMeetLine(g) {
  const x = lastMeeting(g); if (!x) return '';
  const hw = +x.homeScore > +x.awayScore, w = hw ? 'home' : 'away', l = hw ? 'away' : 'home', ab = id => esc(team(id).abbr || team(id).name);
  const when = x.season === g.season ? gWeek(x) : `S${seasonNum(x.season)} ${gWeek(x)}`;
  const score = x.forfeit ? `${ab(x[w])} by forfeit` : `<b>${ab(x[w])} ${x[w + 'Score']}</b>, ${ab(x[l])} ${x[l + 'Score']}`;
  return `<div class="buglast"><span aria-hidden="true">↺</span> Last meeting: ${score} <span class="muted">(${esc(when)})</span></div>`;
}
// Week lists: coach-vs-coach games (and your own) stay up top; the other CPU games fold into one closed section,
// remembered open once someone opens it.
const cpuSide = (g, sd) => { const c = coachOf(g, sd); return !c || String(c).toUpperCase() === 'CPU'; };
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('cpufold')) UI.cpuOpen = e.target.open; }, true);
function splitCpu(list) { const me = myTeam(), cg = g => (cpuSide(g, 'home') || cpuSide(g, 'away')) && !(me && (g.home === me.id || g.away === me.id)); return [list.filter(g => !cg(g)), list.filter(cg)]; }
const cpuFold = (inner, n) => n ? `<details class="cpufold"${UI.cpuOpen ? ' open' : ''}><summary>CPU games <span class="muted">· ${n}</span></summary>${inner}</details>` : '';
function gameCard(g, opts = {}) {
  const h = team(g.home), a = team(g.away), done = played(g), l = lineOf(g), p = winPct(g, l);
  const hw = done && +g.homeScore > +g.awayScore, aw = done && !hw, champ = g.type === 'ccg';
  // Finished games show who actually coached them (saved on the game); upcoming ones show today's coaches.
  const ca = done ? coachOf(g, 'away') : isUserTeam(a) ? a.coach : 'CPU', ch = done ? coachOf(g, 'home') : isUserTeam(h) ? h.coach : 'CPU';
  const me = myTeam(), mine = me && (g.home === me.id || g.away === me.id);
  const strip = [];
  if (mine && !done) strip.push('<span class="bugtag mine">YOUR GAME</span>');
  if (isOpener(g)) strip.push(`<span class="bugtag gold">WEEK 0 · +${boostPct(withPromo(OPENER_BOOST))}% ML BOOST</span>`);
  if (g.type === 'bowl') strip.push(`<span class="bugtag">${esc((g.note || 'Bowl Season').toUpperCase())}</span>`);
  const tags = gameTags(g);
  const row = (t, side, coach, won) => {
    const rk = rankOf(t.id, g.season, g.week), line = l && l.spread != null ? (side === 'home' ? l.spread : -l.spread) : null;
    const right = done ? `<b class="bugsc">${g.forfeit ? (won ? 'FW' : 'FL') : g[side + 'Score']}</b>`
      : `<span class="bugln">${line != null ? esc(fmtLine(line)) : ''}${p ? `<small>${side === 'home' ? p.h : p.a}% to win</small>` : ''}</span>`;
    return `<div class="bugrow${done ? (won ? ' w' : ' l') : ''}">${sideLbl(g, side)}${teamPlate(t)}<span class="bugteam"><b>${rk ? `<span class="rk">#${rk}</span> ` : ''}${esc(t.name)}</b><span>${coach && coach !== 'CPU' ? 'Coach ' + esc(coach) : 'CPU'}</span></span>${right}</div>`;
  };
  let foot = '';
  // Finished games: "Week 1 · Final" on top, then small result chips (spread, total, broadcast) that wrap cleanly.
  const chip2 = (t, cls = '') => `<span class="bf-chip${cls}">${t}</span>`;
  let chips = [];
  if (done && g.forfeit) chips.push(chip2('Forfeit win'));
  else if (done && l && l.spread != null) {
    const m = +g.homeScore - +g.awayScore + l.spread, fav = l.spread <= 0 ? g.home : g.away, tot = +g.homeScore + +g.awayScore;
    chips.push(chip2(`${l.spread === 0 ? 'PK' : esc(team(fav).abbr) + ' ' + fmtLine(-Math.abs(l.spread))} · <b>${m === 0 ? 'Push' : esc((m > 0 ? h : a).abbr) + ' covers'}</b>`));
    if (l.total != null) chips.push(chip2(`O/U ${l.total} · <b>${tot > l.total ? 'Over' : tot < l.total ? 'Under' : 'Push'}</b>`));
  }
  if (done) foot = `<span class="bf-top"><span class="bf-st">${opts.noWeek ? 'Final' : esc(gWeek(g)) + ' · Final'}</span>${videoOf(g) ? '<span class="bf-vid">▶ Broadcast</span>' : ''}</span>${chips.length ? `<span class="bf-chips">${chips.join('')}</span>` : ''}`;
  // Upcoming: the week (left out in a week's own list), the kickoff once one is set, and the total.
  else { const ko = kickoffOf(g); foot = [opts.noWeek ? '' : esc(gWeek(g)), ko ? '🕗 ' + esc(fmtKick(ko, true)) : '', l && l.total != null ? `O/U ${l.total}` : ''].filter(Boolean).join(' · '); const ch = challengeOf(g.id); if (ch && ch.status === 'accepted') foot += ` · <b class="chal-tag">⚔️ ${Number(ch.amount).toLocaleString()}</b>`; }
  return `<div class="card game bug clickable${opts.gotw || champ ? ' gotw' : ''}${mine ? ' mine' : ''}" data-game="${esc(g.id)}">${champ ? `<span class="ribbon">${champRibbon()}</span>` : opts.gotw ? '<span class="ribbon">★ Game of the Week</span>' : ''}
    ${strip.length || tags ? `<div class="bugstrip">${strip.join('')}${tags}</div>` : ''}
    ${row(a, 'away', ca, aw)}${row(h, 'home', ch, hw)}
    ${!done && p ? `<div class="bugbar" style="background:${esc(teamColor(h))}"><i style="width:${p.a}%;background:${esc(teamColor(a))}"></i></div>` : ''}
    ${done ? '' : lastMeetLine(g)}<div class="bugfoot${done ? ' done' : ''}"><span class="bf-l">${foot}</span><span class="bugopen">${done ? 'Recap' : 'Preview'} ›</span></div>${opts.extra || ''}</div>`;
}
const sortTh = (st, key, label, cls = '', tbl = '') => `<th data-sort="${key}"${tbl ? ` data-st="${tbl}"` : ''} class="${cls}${st.key === key ? ' sorted' : ''}">${label}${st.key === key ? (st.dir > 0 ? ' ▲' : ' ▼') : ''}</th>`;
function sortRows(rows, st, getters) {
  const f = getters[st.key] || (r => r[st.key]);
  return rows.slice().sort((a, b) => { const x = f(a), y = f(b); return (typeof x === 'string' ? x.localeCompare(y) : x - y) * st.dir; });
}
// Model win chance for each side (no vig), rounded so the pair adds to 100.
const winPct = (g, l = lineOf(g)) => { if (!l || l.pHome == null) return null; const h = Math.max(1, Math.min(99, Math.round(l.pHome * 100))); return { h, a: 100 - h }; };
const winLine = (g, l, pre, cls = '') => { const p = winPct(g, l); if (!p) return ''; return `<div class="meta winp ${cls}">${pre ? 'Pre-game win chance' : 'Win chance'}: ${esc(team(g.away).abbr || team(g.away).name)} <b>${p.a}%</b> · ${esc(team(g.home).abbr || team(g.home).name)} <b>${p.h}%</b></div>`; };
// Thin two-color win-chance bar (ESPN-style matchup predictor).
function probBar(g, l, pre, cls = '') {
  const p = winPct(g, l); if (!p) return '';
  const A = team(g.away), H = team(g.home);
  return `<div class="pbar ${pre ? 'pre' : ''} ${cls}" title="${pre ? 'Pre-game win chance' : 'Win chance'}"><span>${esc(A.abbr || A.name)} <b>${p.a}%</b></span>
    <div class="pb"><i style="width:${p.a}%;background:${esc(teamColor(A))}"></i><i style="width:${p.h}%;background:${esc(teamColor(H))}"></i></div><span><b>${p.h}%</b> ${esc(H.abbr || H.name)}</span>${pre ? '<em>pre-game</em>' : ''}</div>`;
}
/* ---- Clinching scenarios ---- */
const abT = id => esc(team(id).abbr || team(id).name);
const litText = x => { const w = x.homeWon ? x.g.home : x.g.away, lo = x.homeWon ? x.g.away : x.g.home; return `<b>${abT(w)}</b> beats ${abT(lo)}`; };
const scenText = list => list.slice(0, 4).map(sc => sc.map(litText).join(' + ')).join(' <span class="muted">or</span> ') + (list.length > 4 ? ` <span class="muted">(+${list.length - 4} more)</span>` : '');
const berthOf = r => r.k === 1 && r.div ? `the ${esc(r.div)}` : 'a title game spot';
function raceHtml(r, order) {
  if (!r || r.skip === 'done') return '';
  const prize = r.k === 1 && r.div ? `the ${esc(r.div)} title` : 'a spot in the title game';
  if (r.skip) return `<div class="race"><h4>Race for ${prize}</h4><p class="muted small" style="margin:0">Clinching scenarios show up once the race gets down to the last few weeks.</p></div>`;
  const byId = Object.fromEntries(r.teams.map(t => [t.id, t])), rows = order.map(id => byId[id]).filter(Boolean);
  const nm = id => esc(team(id).name), list = ids => ids.length <= 1 ? ids.join('') : ids.slice(0, -1).join(', ') + ' and ' + ids[ids.length - 1];
  const wk = r.now.length ? wkName(Math.max(...r.now.map(g => g.week))) : 'this week';
  const clinched = rows.filter(t => t.status === 'clinched'), out = rows.filter(t => t.status === 'eliminated');
  const control = rows.filter(t => t.status === 'alive' && t.destiny), help = rows.filter(t => t.status === 'alive' && !t.destiny);
  // Summary sentence for the whole race.
  const sum = [];
  if (clinched.length) sum.push(`<b>${list(clinched.map(t => nm(t.id)))}</b> ${clinched.length > 1 ? 'have' : 'has'} clinched.`);
  if (control.length) sum.push(`<b>${list(control.map(t => nm(t.id)))}</b> ${control.length > 1 ? 'control their own destiny' : 'controls its own destiny'}: win out and ${control.length > 1 ? "they're" : "it's"} in.`);
  if (help.length) sum.push(`${list(help.map(t => nm(t.id)))} ${help.length > 1 ? 'need' : 'needs'} help.`);
  if (out.length) sum.push(`${list(out.map(t => nm(t.id)))} ${out.length > 1 ? 'are' : 'is'} out.`);
  // One result, from this team's point of view: "they beat X", "they lose to X" or "X beats Y".
  const res = (x, me) => { const w = x.homeWon ? x.g.home : x.g.away, l = x.homeWon ? x.g.away : x.g.home;
    return w === me ? `they beat ${nm(l)}` : l === me ? `they lose to ${nm(w)}` : `${nm(w)} beats ${nm(l)}`; };
  const scen = (sc, me) => sc.map(x => res(x, me)).join(' <b>and</b> ');
  const block = (label, cls, list2, me) => !list2.length ? '' : list2.length === 1
    ? `<div class="rcase ${cls}"><span class="rlab">${label}</span> ${scen(list2[0], me)}.</div>`
    : `<div class="rcase ${cls}"><span class="rlab">${label} any of these happen:</span><ul>${list2.slice(0, 5).map(sc => `<li>${scen(sc, me)}</li>`).join('')}</ul></div>`;
  const pill = t => t.status === 'clinched' ? '<span class="rs ok">✓ Clinched</span>' : t.status === 'eliminated' ? '<span class="rs out">Out</span>' : t.destiny ? '<span class="rs gold">In control</span>' : '<span class="rs">Needs help</span>';
  const card = t => {
    if (t.status !== 'alive') return '';
    const body = block(`✓ Clinches in ${wk} if`, 'good', t.clinch, t.id) + block(`✕ Eliminated in ${wk} if`, 'bad', t.elim, t.id);
    return `<li><div class="rh">${chip(t.id)}${pill(t)}</div>${body || `<div class="muted small">Nothing can be decided for them in ${wk}.</div>`}</li>`;
  };
  return `<div class="race"><h4>Race for ${prize}</h4><p class="rsum">${sum.join(' ')}</p>
    <div class="muted small" style="margin:10px 0 2px;font-weight:800;letter-spacing:.6px;text-transform:uppercase">What can happen in ${wk}</div>
    <ul class="racelist">${rows.map(card).join('')}</ul></div>`;
}
// ---- Division Race (Standings page): every team's path, plus a what-if picker for the remaining games ----
let racePicks = {}; try { racePicks = JSON.parse(sessionStorage.getItem('oecRace') || '{}'); } catch (e) { }
const saveRacePicks = () => { try { sessionStorage.setItem('oecRace', JSON.stringify(racePicks)); } catch (e) { } };
function raceSection() {
  const s = S(); if (s !== D.league.season || D.league.phase !== PHASES.REG) return '';
  // Keep both division buttons even after one race is settled (it then shows who clinched); hide only when both are done.
  const sims = divisions(s).map(d => raceSim(d, racePicks, s)).filter(r => r);
  if (!sims.some(r => r.left.length)) return '';
  // One race: a single button that drops the race open (closed by default, it's long).
  if (sims.length < 2) { const r = sims[0], key = r.div || '_one', on = UI.raceDiv === key;
    return `<h2>Title Game Race</h2><div class="racetabs"><button class="racetab${on ? ' on' : ''}" data-racediv="${esc(key)}">${on ? 'Hide the race' : 'Show the race'} <span>${on ? '▴' : '▾'}</span></button></div>`
      + (on ? `<div class="racedrop">${raceCard(r)}</div>` : ''); }
  // Two divisions: one button per division; tapping one drops its race open below (tap again to close).
  const open = sims.find(r => r.div === UI.raceDiv);
  return `<h2>Division Race</h2><div class="racetabs">${sims.map(r => `<button class="racetab${open === r ? ' on' : ''}" data-racediv="${esc(r.div)}">${esc(r.div)} <span>${open === r ? '▴' : '▾'}</span></button>`).join('')}</div>`
    + (open ? `<div class="racedrop">${raceCard(open)}</div>` : '<p class="muted small" style="text-align:center;margin:4px 0 0">Tap a division to see its race.</p>');
}
function raceCard(r) {
  const nm = id => esc(team(id).name), ab = id => esc(team(id).abbr || team(id).name);
  const prize = r.K === 1 && r.div ? `the ${esc(r.div)}` : 'the title game';
  const vsTxt = (g, me) => `${g.home === me ? 'vs' : g.neutral ? 'vs' : 'at'} ${ab(g.home === me ? g.away : g.home)} <span class="muted">(${g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'Playoff') : wkShort(g.week, g.season)})</span>`;
  const list = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1];
  const beat = x => `${ab(x.winner)} beats ${ab(x.loser)}`;
  const ordn = n => ordinal(n);
  const nPicked = r.left.length - r.open.length;
  const byId = Object.fromEntries((r.teams || []).map(t => [t.id, t]));
  const pill = t => !t ? '' : t.status === 'clinched' ? '<span class="rs ok">✓ Clinched</span>' : t.status === 'eliminated' ? '<span class="rs out">Out</span>' : t.winsOutIn ? '<span class="rs gold">In control</span>' : '<span class="rs">Needs help</span>';
  // Group results by the team that has to lose: "KENN loses to LT, UK or PUR".
  const results = arr => {
    const by = {}; arr.forEach(x => (by[x.loser] = by[x.loser] || []).push(x.winner));
    return Object.entries(by).map(([lo, ws]) => ws.length === 1 ? `${ab(ws[0])} beats ${ab(lo)}` : `${ab(lo)} loses to ${orList(ws.map(ab))}`);
  };
  const orList = a => a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1];
  const path = (t) => {
    if (!t) return '';
    if (t.status === 'clinched') return `<p>Has clinched ${prize}${r.K === 1 ? ' and a spot in the title game' : ''}.</p>`;
    if (t.status === 'eliminated') return `<p class="muted">Can't win ${prize} anymore.</p>`;
    const mine = r.open.filter(g => g.home === t.id || g.away === t.id), out = [];
    const opp = g => ab(g.home === t.id ? g.away : g.home);
    if (t.winsOutIn) {
      out.push(mine.length ? `<b>Win out and it's in.</b>` : `<b>In as things stand</b> unless other results go against it.`);
      if (t.canLose.length) out.push(`One loss isn't fatal: it can still get in after losing to ${orList(t.canLose.map(opp))}, with help.`);
    } else if (t.winsOutAlive) {
      const lead = mine.length ? '<b>Win out</b> plus' : '<b>Needs</b>';
      if (t.help1.length) { const h = results(t.help1).slice(0, 4); out.push(`${lead} ${h.length > 1 ? 'any one of these: ' : ''}${h.join(' <span class="muted">or</span> ')}.`); }
      else if (t.help2.length) out.push(`${lead} two results, such as ${t.help2.slice(0, 2).map(p => p.map(x => `${ab(x.winner)} beats ${ab(x.loser)}`).join(' <b>and</b> ')).join(' <span class="muted">or</span> ')}.`);
      else out.push(`${mine.length ? '<b>Win out</b>, then' : 'Needs'} a lot to break its way. It may take several results or come down to point differential.`);
      if (t.mustWin.length && t.mustWin.length < mine.length) out.push(`Can't afford to lose to ${orList(t.mustWin.map(opp))}.`);
      else if (t.canLose.length && t.mustWin.length < mine.length) out.push(`A loss to ${orList(t.canLose.map(opp))} doesn't end it, but it needs more help after one.`);
    } else out.push(`Still alive only through tiebreaks that need other results to break its way.`);
    if (t.needs.length) out.push(`<span class="rneed">Needs no matter what:</span> ${results(t.needs).join(', ')}.`);
    if (t.clinch1.length) out.push(`<span class="rgood">Clinches right away if</span> ${results(t.clinch1).slice(0, 3).join(' <span class="muted">or</span> ')}.`);
    const left = mine.length ? `<p class="rleft">Left: ${mine.map(g => `${g.home === t.id || g.neutral ? 'vs' : 'at'} ${opp(g)} <span class="muted">${wkShort(g.week, g.season)}</span>`).join(' · ')}</p>` : '';
    return out.map(x => `<p>${x}</p>`).join('') + left;
  };
  const range = t => !t ? '' : t.best === t.worst ? `Finishes ${ordn(t.best)}` : `Can finish ${ordn(t.best)}–${ordn(t.worst)}`;
  const teamsHtml = r.tooMany ? `<p class="muted small">There are too many games left to map every path. Pick a few results below and the paths will appear.</p>`
    : `<ul class="racelist">${r.projected.map(p => byId[p.id]).map(t => `<li><div class="rh">${chip(t.id)}${pill(t)}<span class="muted small">${range(t)}</span></div><div class="rpath">${path(t)}</div></li>`).join('')}</ul>`;
  const proj = `<div class="rsub">Projected finish <span class="muted">${nPicked ? `your ${nPicked} pick${nPicked > 1 ? 's' : ''}` : ''}${nPicked && r.open.length ? ' + ' : ''}${r.open.length ? 'favorites in the rest' : ''}</span></div>
    <ol class="rproj">${r.projected.map((p, i) => `<li><span class="rpos">${i + 1}</span>${chip(p.id)}<span class="rrec">${p.cw}-${p.cl} conf · ${p.w}-${p.l}</span>${p.over ? `<span class="rwhy">ahead of ${ab(r.projected[i + 1].id)}: ${esc(p.over.t)}</span>` : ''}</li>`).join('')}</ol>`;
  const weeks = [...new Set(r.left.map(g => g.week))];
  const picker = `<div class="rsub">What if… <span class="muted">tap a winner to see how it changes</span>${nPicked ? ` <button class="ghost sm" data-rreset="${esc(r.div)}">Reset</button>` : ''}</div>
    ${weeks.map(wk => `<div class="rwk">${esc(wkName(wk))}</div>${r.left.filter(g => g.week === wk).map(g => {
      const lnx = lineOf(g), ph = lnx ? Math.round(lnx.pHome * 100) : null, cur = racePicks[g.id] || '';
      const btn = (side, id, pct) => `<button class="rpk ${cur === side ? 'on' : ''}" data-rpick="${esc(g.id)}|${side}"><i class="sw" style="background:${esc(teamColor(team(id)))}"></i>${ab(id)}${pct != null ? `<span>${pct}%</span>` : ''}</button>`;
      return `<div class="rgame">${btn('away', g.away, ph != null ? 100 - ph : null)}<span class="rat">${g.neutral ? 'vs' : '@'}</span>${btn('home', g.home, ph)}</div>`;
    }).join('')}`).join('')}`;
  return `<div class="card race2"><h3 style="margin-top:0">${esc(r.div ? D.league.conference + ' ' + r.div : D.league.conference)} race</h3>${teamsHtml}${proj}${picker}</div>`;
}
// One sentence for a game preview: does this result clinch or eliminate anyone?
function clinchNote(g) {
  if ((g.type || 'reg') !== 'reg' || played(g)) return '';
  const notes = [];
  clinchScenarios(g.season).forEach(r => {
    if (!r.teams || !r.now.some(x => x.id === g.id)) return;
    [g.away, g.home].forEach(id => {
      const t = r.teams.find(x => x.id === id); if (!t || t.status !== 'alive') return;
      const nm = esc(team(id).name), win = x => x.g.id === g.id && x.homeWon === (g.home === id);
      const loss = x => x.g.id === g.id && x.homeWon !== (g.home === id);
      const c1 = t.clinch.find(sc => sc.length === 1 && win(sc[0])), cW = t.clinch.find(sc => sc.some(win));
      const e1 = t.elim.find(sc => sc.length === 1 && loss(sc[0])), eL = t.elim.find(sc => sc.some(loss));
      const others = sc => sc.filter(x => x.g.id !== g.id).map(x => { const w = x.homeWon ? x.g.home : x.g.away, lo = x.homeWon ? x.g.away : x.g.home; return `${esc(team(w).name)} beating ${esc(team(lo).name)}`; }).join(' and ');
      let t1 = c1 ? `A win clinches ${berthOf(r)} for ${nm}` : cW ? `${nm} clinches ${berthOf(r)} with a win plus ${others(cW)}` : '';
      const t2 = e1 ? 'a loss eliminates them' : eL ? `a loss plus ${others(eL)} eliminates them` : '';
      if (t1 && t2) t1 += `, while ${t2}`; else if (!t1 && t2) t1 = `For ${nm}, ${t2}`;
      if (t1) notes.push(t1 + '.');
      else if (t.destiny) notes.push(`${nm} controls its own destiny: win out and it takes ${berthOf(r)}.`);
    });
  });
  return notes.join(' ');
}
const subSm = txt => txt ? `<div class="show-sm muted small">${txt}</div>` : '';
const mvHtml = m => m > 0 ? `<span class="up">+${m}</span>` : m < 0 ? `<span class="down">${m}</span>` : '<span class="muted">–</span>';

/* ---------- pages ---------- */

/* ---------- Tiered league (Season 5 restart): standings, postseason, team draft, rulebook ---------- */
const tierBadge = (t, cls = '') => `<span class="crt-t t${t} ${cls}" title="Tier ${t}">T${t}</span>`;
const coachLinkT = c => c && c !== 'CPU' ? `<a href="#coach/${slug(c)}">${esc(c)}</a>` : '<span class="muted">CPU</span>';
function tieredStandings() {
  const s = S(), R = records(s), st = UI.stSort, zones = tierZones(s), oc = seasonOutcome(s);
  const pct = (w, l) => w + l ? w / (w + l) : 0;
  const cards = tierList().map(x => {
    const z = zones.find(q => q.conf === x.conf) || {}, ids = leagueTeams(s).filter(t => t.conf === x.conf).map(t => t.id);
    const champ = oc.tiers.find(q => q.conf === x.conf);
    const ordered = orderGroup(ids, s).map((id, i) => { const r = R[id] || {}, t = team(id); return { id, place: i + 1, name: t.name, coach: t.coach, uw: r.uw || 0, ul: r.ul || 0, upct: pct(r.uw || 0, r.ul || 0), cw: r.cw || 0, cl: r.cl || 0, cpct: pct(r.cw || 0, r.cl || 0), w: r.w || 0, l: r.l || 0, opct: pct(r.w || 0, r.l || 0), diff: (r.upf || 0) - (r.upa || 0), zone: id === z.up ? 'up' : id === z.down ? 'down' : '' }; });
    const rows = sortRows(ordered, st, {});
    const zoneTag = r => r.zone === 'up' ? '<span class="zone up" title="Promotion spot: top finisher in this tier">▲</span>' : r.zone === 'down' ? '<span class="zone down" title="Relegation spot: last place in this tier">▼</span>' : '';
    const crown = r => champ && champ.final && champ.teamId === r.id ? ' <span title="Tier Champion">🥇</span>' : '';
    return `<div class="card stcard tiercard"><div class="tierhead">${tierBadge(x.t)}<h3>${esc(x.conf)}</h3></div><div class="tablewrap"><table class="standings">
      <tr>${sortTh(st, 'place', '#')}${sortTh(st, 'name', 'Team')}${sortTh(st, 'upct', 'vs Users', 'num')}${sortTh(st, 'cpct', 'Conf', 'num')}${sortTh(st, 'opct', 'Overall', 'num hide-xs')}${sortTh(st, 'diff', '+/−', 'num hide-xs')}</tr>
      ${rows.map(r => `<tr class="${myTeam()?.id === r.id ? 'me' : ''}"><td class="rank">${r.place}</td><td>${chip(r.id)}${crown(r)}<div class="muted small">${zoneTag(r)}${coachLinkT(r.coach)}</div></td><td class="num"><b>${r.uw}-${r.ul}</b></td><td class="num">${r.cw}-${r.cl}</td><td class="num hide-xs">${r.w}-${r.l}</td><td class="num hide-xs">${r.diff > 0 ? '+' : ''}${r.diff}</td></tr>`).join('') || `<tr><td colspan="6" class="empty">No coaches in the ${esc(x.conf)} yet.</td></tr>`}
    </table></div>${champ && champ.coach && (champ.final || champ.confWon || !/so far$/.test(champ.how || '')) ? `<p class="small muted tiernote">${champ.final ? '🥇 <b>Tier Champion:</b> ' : '<b>Leading:</b> '}${chip(champ.teamId)} <span class="muted">${esc(champ.coach)}</span><span class="tn-how">${champ.confWon ? `🏆 ${esc(x.conf)} Champion` : esc(champ.how)}</span></p>` : ''}</div>`;
  });
  return `<h2>${esc(SN(s))} Standings</h2><p class="h2sub"><b>vs Users</b> is the record against other coaches; <b>Conf</b> includes CPU conference games and decides the title game. <span class="zone up">▲</span> moves up a tier, <span class="zone down">▼</span> moves down. Tap a column to sort.</p>
    <div class="tiergrid">${cards.join('')}</div>${wbwCard()}${zoneLegend()}`;
}
// ---- Week by week (Standings): where each team stood in its conference after every week, and the Top 25 by week.
// Everything is worked out from games and polls already on the page, so it costs no database reads. One team is
// highlighted at a time (yours by default); tap a line or a name to switch, touch the chart to read any week.
UI.wbw = UI.wbw || { mode: 'conf', conf: null, sel: null };
function wbwOrderAt(ids, s, w) {
  const R = records(s, w + 1), h2h = {};
  D.games.filter(g => g.season === s && played(g) && (g.type || 'reg') === 'reg' && g.week <= w).forEach(g => {
    const a = +g.homeScore > +g.awayScore ? g.home : g.away, b = a === g.home ? g.away : g.home; h2h[a + '|' + b] = (h2h[a + '|' + b] || 0) + 1; });
  const pc = (w0, l0) => w0 + l0 ? w0 / (w0 + l0) : 0, z = { w: 0, l: 0, cw: 0, cl: 0, pf: 0, pa: 0 };
  return { R, ord: ids.slice().sort((a, b) => { const A = R[a] || z, B = R[b] || z;
    return pc(B.cw, B.cl) - pc(A.cw, A.cl) || (B.cw - A.cw) || ((h2h[b + '|' + a] || 0) - (h2h[a + '|' + b] || 0)) || pc(B.w, B.l) - pc(A.w, A.l) || ((B.pf - B.pa) - (A.pf - A.pa)) || team(a).name.localeCompare(team(b).name); }) };
}
function wbwData(s) {
  const U = UI.wbw, me = myTeam(), lt = leagueTeams(s);
  if (U.mode === 'conf') {
    const confs = tierList().map(x => x.conf).filter(c => lt.some(t => t.conf === c));
    const conf = confs.includes(U.conf) ? U.conf : (me && confs.includes(me.conf) ? me.conf : confs[0]);
    const ids = lt.filter(t => t.conf === conf).map(t => t.id);
    const weeks = [...new Set(D.games.filter(g => g.season === s && played(g) && (g.type || 'reg') === 'reg' && (ids.includes(g.home) || ids.includes(g.away))).map(g => +g.week))].sort((a, b) => a - b);
    const series = {}; ids.forEach(id => series[id] = []);
    const notes = {}; ids.forEach(id => notes[id] = []);
    weeks.forEach(w => { const { R, ord } = wbwOrderAt(ids, s, w); ord.forEach((id, i) => { const r = R[id] || {}; series[id].push(i + 1);
      notes[id].push(`${ordinal(i + 1)} in the ${conf} after Week ${w} · ${r.cw || 0}-${r.cl || 0} conf, ${r.w || 0}-${r.l || 0} overall`); }); });
    return { confs, conf, ids, weeks, series, notes, max: ids.length, labelled: ids };
  }
  const P = D.league.polls || {}, weeks = Object.keys(P).map(k => k.split('_').map(Number)).filter(([ss]) => ss === s).map(([, w]) => w).sort((a, b) => a - b);
  const series = {}, notes = {}, users = new Set(lt.map(t => t.id));
  weeks.forEach((w, i) => (P[s + '_' + w] || []).forEach(x => { if (!x || !x.id || !x.r || x.r > 25) return; (series[x.id] || (series[x.id] = Array(weeks.length).fill(null)))[i] = +x.r; }));
  Object.keys(series).forEach(id => notes[id] = series[id].map((r, i) => { const p = i ? series[id][i - 1] : null, d = r && p ? p - r : 0;
    return r ? `#${r} entering Week ${weeks[i]}${d ? ` (${d > 0 ? '▲' : '▼'}${Math.abs(d)})` : ''}` : `Unranked entering Week ${weeks[i]}`; }));
  const ids = Object.keys(series), last = weeks.length - 1;
  return { ids, weeks, series, notes, max: 25, users, labelled: ids.filter(id => users.has(id) && series[id][last] != null) };
}
function wbwCard() {
  const s = S(), U = UI.wbw, d = wbwData(s), me = myTeam(), conf = U.mode === 'conf';
  const tabs = `<div class="seg wbw-seg" role="tablist"><button role="tab" aria-selected="${conf}" data-wbw-mode="conf" class="${conf ? 'on' : ''}">Conference standings</button><button role="tab" aria-selected="${!conf}" data-wbw-mode="poll" class="${conf ? '' : 'on'}">Top 25</button></div>`;
  const confTabs = conf && d.confs.length > 1 ? `<div class="wbw-confs">${d.confs.map(c => `<button class="fchip${c === d.conf ? ' on' : ''}" data-wbw-conf="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : '';
  const head = `<div class="card wbw"><h3 style="margin:0 0 4px">Week by week</h3><p class="muted small" style="margin:0 0 10px">${conf ? 'Where each team stood in its conference after every week.' : 'Each team\'s spot in the Top 25 as each week began. Coaches\' teams are named.'} Tap a line or name to follow a team; touch the chart to read any week.</p>${tabs}${confTabs}`;
  const n = d.weeks.length;
  if (!d.ids.length || !n) return head + `<p class="muted" style="margin:14px 0 4px">${conf ? 'Fills in once this conference has played its first games.' : 'Shows up once the commissioner adds a weekly Top 25.'}</p></div>`;
  const pick = [U.sel, me && me.id, d.labelled[0], d.ids[0]].find(id => id && d.series[id] && d.series[id].some(v => v != null));
  const narrow = innerWidth < 640, W = narrow ? 360 : 860, H = conf ? (narrow ? 60 + d.max * 34 : 70 + d.max * 40) : (narrow ? 400 : 460);
  const P = { l: conf ? 26 : 30, r: narrow ? 52 : 66, t: 12, b: 26 }, bottom = conf ? d.max : 27;
  const x = i => P.l + (n === 1 ? (W - P.l - P.r) / 2 : i * (W - P.l - P.r) / (n - 1)), y = v => P.t + (v - 1) * (H - P.t - P.b) / Math.max(1, bottom - 1);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${conf ? esc(d.conf) + ' standings by week' : 'Top 25 by week'}" class="wbwsvg">`;
  const grid = conf ? Array.from({ length: d.max }, (_, i) => i + 1) : [1, 5, 10, 15, 20, 25];
  grid.forEach(v => svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="${conf ? '#2b2024' : '#221a1d'}"/><text x="${P.l - 7}" y="${y(v) + 4}" fill="#a69a9c" font-size="11" text-anchor="end">${conf ? v : '#' + v}</text>`);
  if (!conf) svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(27)}" y2="${y(27)}" stroke="#2b2024" stroke-dasharray="3 4"/><text x="${P.l - 7}" y="${y(27) + 4}" fill="#a69a9c" font-size="11" text-anchor="end">NR</text>`;
  const step = Math.max(1, Math.ceil(n / (narrow ? 7 : 14)));
  d.weeks.forEach((w, i) => { if (i % step && i !== n - 1) return; svg += `<text x="${x(i)}" y="${H - 7}" fill="#a69a9c" font-size="11" text-anchor="middle">${w}</text>`; });
  const segs = id => { const v = d.series[id], out = []; let cur = '';
    v.forEach((r, i) => { if (r == null) { if (cur) out.push(cur); cur = ''; return; } cur += `${cur ? 'L' : 'M'}${x(i).toFixed(1)},${y(r).toFixed(1)}`; }); if (cur) out.push(cur); return out.join(''); };
  const isU = id => conf || d.users.has(id);
  // Coaches' teams in color, the followed team last and thickest. In the Top 25, CPU teams stay a faint gray behind them.
  const lc = lineColors(userTeams()), colOf = id => lc[id] || liftColor(teamColor(team(id)));
  d.ids.filter(id => id !== pick).sort((a, b) => isU(a) - isU(b)).forEach(id => svg += `<path d="${segs(id)}" fill="none" stroke="${isU(id) ? colOf(id) : '#33292c'}" stroke-width="${isU(id) ? 2 : 1.2}" stroke-linejoin="round" stroke-linecap="round"/>`);
  const col = colOf(pick), pv = d.series[pick];
  svg += `<path d="${segs(pick)}" fill="none" stroke="${col}" stroke-width="3.5" stroke-linejoin="round" stroke-linecap="round"/>`;
  pv.forEach((r, i) => svg += r == null ? `<circle cx="${x(i)}" cy="${y(27)}" r="3.5" fill="none" stroke="${col}" stroke-width="1.5"/>` : `<circle cx="${x(i)}" cy="${y(r)}" r="4" fill="${col}" stroke="#1a1416" stroke-width="2"/>`);
  // Names at the right end, nudged apart where they would touch.
  const lastI = n - 1, ends = [...new Set([...d.labelled, pick])].filter(id => d.series[id][lastI] != null).map(id => ({ id, yy: y(d.series[id][lastI]) })).sort((a, b) => a.yy - b.yy);
  for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 13) ends[i].yy = ends[i - 1].yy + 13;
  ends.forEach(e => { const t = team(e.id), on = e.id === pick; svg += `<text x="${x(lastI) + 8}" y="${e.yy + 4}" fill="${on ? '#f3eeee' : colOf(e.id)}" font-size="12" font-weight="${on ? 800 : 600}" data-wbw-sel="${esc(e.id)}" style="cursor:pointer">${esc(t.abbr || t.name)}</text>`; });
  svg += `<g class="wbwx" style="display:none"><line y1="${P.t}" y2="${H - P.b}" stroke="#a69a9c" stroke-width="1"/><circle r="6" fill="none" stroke="#f3eeee" stroke-width="2"/></g>`;
  svg += `<rect x="${P.l - 10}" y="0" width="${W - P.l - P.r + 20}" height="${H}" fill="transparent" class="wbwhit"/>`;
  // Wide invisible strokes so a line is easy to tap.
  d.ids.forEach(id => svg += `<path d="${segs(id)}" fill="none" stroke="transparent" stroke-width="16" stroke-linecap="round" data-wbw-sel="${esc(id)}" style="cursor:pointer;pointer-events:stroke"/>`);
  svg += '</svg>';
  const t = team(pick), coach = isU(pick) ? (teamIn(pick, s).coach || '') : '';
  const lastNote = d.notes[pick][lastI];
  const data = esc(JSON.stringify({ W, n, xs: d.weeks.map((_, i) => +x(i).toFixed(1)), ys: pv.map(r => +y(r == null ? 27 : r).toFixed(1)), notes: d.notes[pick] }));
  const names = conf ? `<div class="wbw-names">${d.series[pick] && d.ids.slice().sort((a, b) => d.series[a][lastI] - d.series[b][lastI]).map(id => `<button class="fchip${id === pick ? ' on' : ''}" data-wbw-sel="${esc(id)}"><i class="sw" style="background:${colOf(id)};margin-right:6px"></i>${esc(team(id).abbr || team(id).name)}</button>`).join('')}</div>` : '';
  return head + `<div class="wbw-read"><i class="sw" style="background:${col}"></i><b>${esc(t.name)}</b>${coach ? `<span class="muted"> · ${esc(coach)}</span>` : ''}<div class="wbw-note" data-last="${esc(lastNote)}">${esc(lastNote)}</div></div>
    <div class="wbwwrap" data-wbw="${data}">${svg}</div><div class="muted small wbw-x">${conf ? 'Week' : 'Poll entering week'}</div>${names}</div>`;
}
function wbwHover(e) {
  const wrap = e.target.closest('.wbwwrap'); if (!wrap) return;
  const D0 = JSON.parse(wrap.dataset.wbw), svg = wrap.querySelector('svg'), r = svg.getBoundingClientRect();
  const vx = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) / r.width * D0.W;
  let i = 0; D0.xs.forEach((xx, k) => { if (Math.abs(xx - vx) < Math.abs(D0.xs[i] - vx)) i = k; });
  const g = svg.querySelector('.wbwx'); g.style.display = '';
  g.querySelector('line').setAttribute('x1', D0.xs[i]); g.querySelector('line').setAttribute('x2', D0.xs[i]);
  g.querySelector('circle').setAttribute('cx', D0.xs[i]); g.querySelector('circle').setAttribute('cy', D0.ys[i]);
  wrap.closest('.wbw').querySelector('.wbw-note').textContent = D0.notes[i];
}
document.addEventListener('pointermove', e => { if (e.target.closest && e.target.closest('.wbwwrap svg')) wbwHover(e); });
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.wbwwrap svg')) wbwHover(e); });
document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.wbwwrap svg'); if (!c || c.contains(e.relatedTarget)) return;
  c.querySelector('.wbwx').style.display = 'none'; const nt = c.closest('.wbw').querySelector('.wbw-note'); nt.textContent = nt.dataset.last; });
document.addEventListener('click', e => {
  const b = e.target.closest && e.target.closest('[data-wbw-mode],[data-wbw-conf],[data-wbw-sel]'); if (!b) return;
  const card = b.closest('.wbw'); if (!card) return; e.preventDefault();
  if (b.dataset.wbwMode) { UI.wbw.mode = b.dataset.wbwMode; UI.wbw.sel = null; }
  if (b.dataset.wbwConf) { UI.wbw.conf = b.dataset.wbwConf; UI.wbw.sel = null; }
  if (b.dataset.wbwSel) UI.wbw.sel = b.dataset.wbwSel;
  card.outerHTML = wbwCard();
});
const zoneLegend = () => `<div class="card small"><b>Promotion &amp; relegation:</b> at season's end the top finisher in each tier (the Tier Champion) moves up a tier and the coach who finishes last in the tier moves down (Tier 1 has no promotion spot and Tier 4 no relegation spot). When a tier's size changes for new coaches, the next-best finishers fill the open spots. The moves happen at the in-game realignment stage. <a href="#rules">Full rules →</a></div>`;
// Postseason: Tier Champions, the coaches' road through the playoff, and who's league champion.
function postseasonPage() {
  const s = S(), oc = seasonOutcome(s), lt = leagueTeams(s), set = new Set(lt.map(t => t.id));
  const post = D.games.filter(g => g.season === s && isPost(g) && (set.has(g.home) || set.has(g.away)));
  let html = `<h2>${esc(SN(s))} Postseason</h2><p class="h2sub">Tier Champions, the College Football Playoff and the race to be league champion. Only user games are shown.</p>`;
  // Tier Champion cards: team on top, coach under it, then the title tags. A coach who also won the conference title
  // game gets a separate Conference Champion tag; otherwise the card says how he got it.
  html += `<div class="tierchamps">${oc.tiers.map(x => `<div class="card tc"><div class="tc-conf">${esc(x.conf)}</div>${x.teamId ? `<a class="tc-team" href="#team/${esc(x.teamId)}">${teamPlate(team(x.teamId))}<span><b>${esc(team(x.teamId).name)}</b><small>Coach ${esc(x.coach)}</small></span></a>
    <div class="tc-tags">${x.final ? '<span class="tc-tag gold">🥇 Tier Champion</span>' : '<span class="tc-tag">Leading</span>'}${x.confWon ? `<span class="tc-tag">🏆 ${esc(x.conf)} Champion</span>` : ''}</div>${x.confWon || (!x.final && /so far$/.test(x.how || '')) ? '' : `<div class="muted small">${esc(x.how)}</div>`}` : '<div class="muted small">No coaches yet.</div>'}</div>`).join('')}</div>`;
  const ch = oc.champ;
  const anyPost = post.some(played);
  if (!anyPost) html += `<div class="card small">🏆 <b>League champion:</b> the national champion. If a CPU team wins the national title, the coach who went furthest takes it; ties go to the better record, then the bigger margin of victory in user games. ${D.league.phase === PHASES.REG ? '<a href="#odds">Title odds →</a>' : ''}</div>`;
  if (anyPost && ch && ch.teamId) html += `<div class="card champcard"><span class="ribbon">🏆 ${ch.final ? 'League Champion' : 'League title race'}</span><div class="cc-body">${teamPlate(team(ch.teamId), 'big')}<div><div class="cc-name">${esc(team(ch.teamId).name)}</div><div class="cc-coach">Coach ${esc(ch.coach)}</div><div class="muted small">${esc(ch.how)}${ch.final ? '' : ' (so far)'}</div></div></div><p class="small muted" style="margin:8px 0 0">The national champion is the league champion. If a CPU team wins it, the coach who went furthest takes the title; ties go to the better record, then the bigger margin of victory in user games.</p></div>`;
  const ccts = post.filter(g => g.type === 'cct'), bowls = post.filter(g => g.type === 'bowl');
  if (ccts.length) html += `<h2>Conference Titles</h2><div class="gamegrid">${ccts.map(g => gameCard(g)).join('')}</div>`;
  html += `<h2>Road to the Title</h2><p class="h2sub">The College Football Playoff. Tap a team to follow its path; tap a game's round label to open it. Only games with a coach in them are tracked, so the rest of the field shows as CPU.</p>` + cfpBracket(post.filter(g => g.type === 'cfp'));
  if (bowls.length) html += `<h2>Bowl Games</h2><div class="gamegrid">${bowls.map(g => gameCard(g)).join('')}</div>`;
  return html;
}
// The 12-team playoff as a bracket, the real (and in-game) format: seeds 1-4 get byes; the first round is 8v9, 5v12,
// 6v11 and 7v10; the quarterfinals put 1 against the 8/9 winner, 4 against 5/12, 3 against 6/11 and 2 against 7/10;
// the semifinals are 1/8/9 vs 4/5/12 and 2/7/10 vs 3/6/11. Top to bottom that is the order below, so every game sits
// beside the game it feeds. Only games with a coach in them are stored: a game goes in its slot by its seeds (entered
// in Commissioner Tools), else by following its teams forward; open slots show as CPU. The bracket starts at the first
// round with a coach in it and stops after the last round a coach reached. It opens scrolled to the current round.
const CFP_TREE = { 1: [[8, 9], [5, 12], [6, 11], [7, 10]], 2: [[1, 8, 9], [4, 5, 12], [3, 6, 11], [2, 7, 10]], 3: [[1, 8, 9, 4, 5, 12], [2, 7, 10, 3, 6, 11]], 4: [[]] };
function cfpBracket(cfp) {
  if (!cfp.length) return '<div class="card empty">No playoff games yet. The bracket fills in once coaches\' playoff games are on the schedule.</div>';
  const by = r => cfp.filter(g => +g.round === r), win = g => played(g) ? (+g.homeScore > +g.awayScore ? g.home : g.away) : null;
  const holds = (g, t) => g && t && (g.home === t || g.away === t);
  const seedOf = {}; cfp.forEach(g => { if (+g.homeSeed) seedOf[g.home] = +g.homeSeed; if (+g.awaySeed) seedOf[g.away] = +g.awaySeed; });
  const slots = { 1: [null, null, null, null], 2: [null, null, null, null], 3: [null, null], 4: [null] };
  const put = (r, g, i) => { if (i != null && i >= 0 && i < slots[r].length && !slots[r][i]) { slots[r][i] = g; return true; } return false; };
  const bySeed = (r, g) => { const ss = [seedOf[g.home], seedOf[g.away]].filter(Boolean); return ss.length ? CFP_TREE[r].findIndex(set => ss.some(x => set.includes(x))) : -1; };
  // Seeds first, then follow teams forward from the title game down, then whatever is left in order.
  [4, 3, 2, 1].forEach(r => by(r).forEach(g => put(r, g, r === 4 ? 0 : bySeed(r, g))));
  const placed = g => Object.values(slots).some(a => a.includes(g));
  [3, 2, 1].forEach(r => by(r).filter(g => !placed(g)).forEach(g => {
    const nx = slots[r + 1], w = win(g); let i = -1;
    nx.forEach((n, j) => { if (i < 0 && n && (holds(n, w) || (!w && (holds(n, g.home) || holds(n, g.away))))) i = j; });
    if (i >= 0) { if (r === 1) put(r, g, i); else if (!put(r, g, i * 2)) put(r, g, i * 2 + 1); }
  }));
  [1, 2, 3, 4].forEach(r => by(r).filter(g => !placed(g)).forEach(g => put(r, g, slots[r].indexOf(null))));
  // Which rounds show: from the first round with a coach's game, through the last round a coach is still alive in.
  const has = r => slots[r].some(Boolean), alive = r => slots[r].some(g => g && (!played(g) || [g.home, g.away].some(t => win(g) === t && coachOf(g, t === g.home ? 'home' : 'away') !== 'CPU' && coachOf(g, t === g.home ? 'home' : 'away'))));
  const first = [1, 2, 3, 4].find(has) || 1; let last = [4, 3, 2, 1].find(has) || first;
  if (last < 4 && alive(last)) last++;   // a coach won the last stored round: show the next one (still to be set)
  const rounds = []; for (let r = first; r <= last; r++) rounds.push(r);
  // The round to focus: the first shown round with a coach's game still to play, else the last one.
  const focus = rounds.find(r => slots[r].some(g => g && !played(g))) || rounds.find(r => !has(r)) || last;
  const sel = UI.brkTeam || '';
  const row = (g, side) => { const id = g[side], t = team(id), ch = coachOf(g, side), cpu = !ch || ch === 'CPU', sc = g[side + 'Score'], w = win(g) === id, sd = seedOf[id];
    return `<button class="bk-t${w ? ' w' : played(g) ? ' l' : ''}${sel === id ? ' on' : ''}" data-brk="${esc(id)}">${sd ? `<i class="bk-sd">${sd}</i>` : ''}${teamPlate(t)}<span class="bk-n"><b>${esc(t.abbr || t.name)}</b><small>${cpu ? 'CPU' : esc(ch)}</small></span><span class="bk-s">${played(g) ? esc(sc) : ''}</span></button>`; };
  const box = (g, r, i) => g ? `<div class="bk-m${sel && holds(g, sel) ? ' path' : ''}"><a class="bk-h" href="#game/${esc(g.id)}">${played(g) ? 'Final' : g.lines ? 'Lines up' : 'Upcoming'}${g.note && !/playoff|cfp|round|quarter|semi|champion/i.test(g.note) ? ' · ' + esc(g.note) : ''} ›</a>${row(g, 'away')}${row(g, 'home')}</div>`
    : `<div class="bk-m empty"><div class="bk-cpu">${feedsUser(r, i) ? 'TBD' : 'CPU teams'}</div></div>`;
  // An open slot waits on a coach (TBD) when a game feeding it has a coach who won or hasn't played yet.
  const userIn = g => g && [['home', g.home], ['away', g.away]].some(([sd, t]) => { const c = coachOf(g, sd); return c && c !== 'CPU' && (!played(g) || win(g) === t); });
  const feedsUser = (r, i) => r > first && (r === 2 ? [slots[1][i]] : [slots[r - 1][i * 2], slots[r - 1][i * 2 + 1]]).some(userIn);
  const unit = (g, r, i) => `<div class="bk-u">${box(g, r, i)}</div>`;
  const col = r => { const nm = esc(String(CFP_ROUNDS[r]).replace(/^CFP\s+/, '')), nextOn = r < last, cls = `bk-col r${r}${nextOn ? ' next' : ''}${r === focus ? ' focus' : ''}`;
    // Rounds whose winners meet in pairs (quarterfinals → semifinals → title) are grouped so the guide lines join them.
    const pairs = nextOn && r >= 2 ? slots[r].reduce((a, g, i) => (i % 2 ? a[a.length - 1].push(g) : a.push([g]), a), []) : null;
    const body = pairs ? pairs.map((p, k) => `<div class="bk-pair">${p.map((g, j) => unit(g, r, k * 2 + j)).join('')}</div>`).join('') : slots[r].map((g, i) => unit(g, r, i)).join('');
    return `<div class="${cls}" data-r="${r}"><h3>${nm}</h3><div class="bk-slots">${body}</div></div>`; };
  return `<div class="bk-wrap" data-focus="${focus}"><div class="bracket2" style="--cols:${rounds.length}">${rounds.map(col).join('')}</div></div>${sel ? `<p class="small muted" style="margin:6px 0 0">Following ${esc(team(sel).name)}. <a href="javascript:void 0" data-brk="${esc(sel)}">Clear</a></p>` : ''}`;
}
// After a page draws: open the bracket on the current round (smoothly, so it reads as moving along), or keep where
// the reader had scrolled it when the page redraws from a tap inside it.
function focusBracket() {
  const w = document.querySelector('.bk-wrap'); if (!w) return;
  if (UI.brkLeft != null) { w.scrollLeft = UI.brkLeft; UI.brkLeft = null; return; }
  const c = w.querySelector(`.bk-col[data-r="${w.dataset.focus}"]`); if (!c) return;
  const prev = c.previousElementSibling, x = Math.max(0, (prev ? prev.offsetLeft + prev.offsetWidth * 0.55 : c.offsetLeft) - 4);
  try { w.scrollTo({ left: x, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); } catch (e) { w.scrollLeft = x; }
}
const fmtCT = hm => { const [h, m] = String(hm || '0:00').split(':').map(Number); return `${(h % 12) || 12}${m ? ':' + String(m).padStart(2, '0') : ''} ${h < 12 ? 'AM' : 'PM'}`; };
// Team draft board (restart): order, picks, who's on the clock and the teams left.
function draftPage() {
  const ds = draftState(); if (!ds) return '<div class="card empty">No team draft is set up.</div>';
  if (!D.draftLoaded && ds.status === 'done') { loadDraftOnce().then(() => { if (document.body.dataset.page === 'draft') route(); }).catch(e => console.warn('draft', e)); return '<div class="card empty">Loading the draft board…</div>'; }
  const me = auth.profile, mine = me && ds.onClock && ds.onClock.coach.toLowerCase() === String(me.name || '').toLowerCase();
  const left = ds.onClock ? (ds.onClock.left ?? Math.max(0, ds.onClock.deadline - Date.now())) : 0, mm = Math.floor(left / 60000);
  const pauseTxt = ds.paused ? ` · <b>Paused</b>${ds.resumeAt && ds.resumeAt !== Infinity ? ` until ${esc(new Date(ds.resumeAt).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}` : ''} (you can still pick)` : '';
  const status = ds.status === 'setup' ? `The draft hasn't started.${ds.start ? ` It starts ${esc(new Date(ds.start).toLocaleString([], { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}.` : ''}`
    : ds.done ? 'The draft is complete.' : ds.onClock ? `<b>On the clock:</b> Pick ${ds.onClock.n} · <b>${esc(ds.onClock.coach)}</b>${ds.onClock.turn > 1 ? ' (second chance)' : ''} · <span class="clock">${mm >= 60 ? `${Math.floor(mm / 60)} h ${mm % 60} min` : `${mm} min`} left</span>${pauseTxt}` : 'Waiting to start.';
  let html = `<h2>${esc(SN(ds.season))} Team Draft</h2>${ds.status === 'done' ? '<p class="h2sub">The draft is complete. Picks went in reverse seeding order: the newest coach first, the top seed last.</p>' : ''}<p class="h2sub"${ds.status === 'done' ? ' hidden' : ''}>Coaches pick any FBS team in reverse seeding order: the newest coach first, the top seed last. ${ds.clock === 3600e3 ? '1 hour' : Math.round(ds.clock / 60000) + ' minutes'} a pick: miss it and you move to the end; miss that turn too and you'll need a commissioner to join. Pick here, in the Discord Teams thread (shows here within 5 minutes), or ask a commissioner to enter it.${D.league.draft?.night?.on !== false && D.league.draft?.night ? ` The clock pauses overnight from ${esc(fmtCT(D.league.draft.night.from))} to ${esc(fmtCT(D.league.draft.night.to))} Central.` : ''}</p>`;
  html += `<div class="card draftstat${mine ? ' mine' : ''}">${status}${mine ? '<div style="margin-top:6px"><b>You\'re up.</b> Pick your team below.</div>' : ''}${ds.skipped.filter(c => !ds.made.some(m => m.coach === c) && !ds.needsAdmin.includes(c)).length ? `<div class="small muted" style="margin-top:6px">After the order: ${ds.skipped.filter(c => !ds.made.some(m => m.coach === c) && !ds.needsAdmin.includes(c)).map(esc).join(', ')} (skipped, last chance)</div>` : ''}</div>`;
  const madeBy = {}; ds.made.forEach(p => madeBy[p.coach.toLowerCase()] = p);
  const queue = ds.order.concat(ds.skipped);
  html += `<div class="card"><table class="minilb draftlist">${ds.order.map((c, i) => { const p = madeBy[c.toLowerCase()], sk = ds.skipped.includes(c), na = ds.needsAdmin.includes(c), now = ds.onClock && ds.onClock.coach === c;
    return `<tr class="${now ? 'now' : ''}"><td class="rank">${i + 1}</td><td><b>${esc(c)}</b>${restartTierOf(c)}<div class="muted small">${p ? `Pick ${p.n}${p.by === 'admin' ? ' · assigned by admin' : p.by === 'discord' ? ' · via Discord' : ''}` : na ? 'Needs a commissioner' : now ? 'On the clock' : sk ? 'Skipped · moved to the end' : 'Waiting'}</div></td><td class="num">${p ? chip(p.team, { abbr: innerWidth < 420 }) : now ? '⏱' : ''}</td></tr>`; }).join('')}</table></div>`;
  if (!ds.done) {
    const all = Object.values(progAll()).filter(p => !ds.taken.has(p.id)).sort((a, b) => a.name.localeCompare(b.name));
    html += `<h2>Teams Available</h2><p class="h2sub">${all.length} FBS teams left.${mine ? ' Tap a team to pick it.' : ''}</p><div class="card"><input id="draftQ" placeholder="Search teams" style="width:100%;margin-bottom:8px"><div class="draftteams">${all.map(p => mine ? `<button class="dteam" data-dpick="${esc(p.id)}" data-name="${esc(p.name.toLowerCase())}">${teamPlate(team(p.id))}<span>${esc(p.name)}</span></button>` : `<span class="dteam" data-name="${esc(p.name.toLowerCase())}">${teamPlate(team(p.id))}<span>${esc(p.name)}</span></span>`).join('')}</div></div>`;
  }
  return html;
}
const restartTierOf = c => { const x = restartSeeds().find(y => y.coach.toLowerCase() === String(c).toLowerCase()); return x ? ` <span class="muted small">${esc(x.tier.conf)}</span>` : ''; };
let _progAll = null;
const progAll = () => _progAll || (_progAll = (() => { const o = {}; programList().forEach(p => { const id = slug(p.name); o[id] = { id, name: p.name }; }); return o; })());
async function draftPick(id) {
  const ds = draftState(), me = auth.profile;
  if (!ds || !ds.onClock || !me || ds.onClock.coach.toLowerCase() !== String(me.name || '').toLowerCase()) return alert("It isn't your pick right now.");
  if (ds.taken.has(id)) return alert('That team was just taken. Pick another.');
  if (!confirm(`Pick ${team(id).name}? This can't be undone without an admin.`)) return;
  await put('draft', `${ds.season}_${auth.user.uid}`, { season: ds.season, coach: me.name, uid: auth.user.uid, team: id, at: Date.now(), by: 'site' }, false);
  route();
}
// The rulebook: sections with headings. league.rulebook = [{ h, items: [] }] once the commissioner saves one.
// Tiered seasons read the rules from the site files (RULEBOOK_S5 in core.js), so a rule change ships with the code and
// nobody edits them by hand. Older seasons keep whatever was published.
const rulebook = () => tiered() || !(Array.isArray(D.league.rulebook) && D.league.rulebook.length) ? RULEBOOK_S5 : D.league.rulebook;
function rulebookHtml() {
  return `<h2>League Rules</h2><p class="h2sub">How the league is set up and run. Tap a section to open it.</p>` + rulebook().map((sec, i) => `<details class="card rulesec"${i === 0 ? ' open' : ''}><summary><b>${esc(sec.h)}</b><span class="fold-go" aria-hidden="true">▾</span></summary><ul class="clean">${(sec.items || []).map(r => `<li>${esc(r)}</li>`).join('')}</ul></details>`).join('');
}

const PAGES = {
  ratings: ratingsPage,
  roster: rosterPage,
  review: reviewPage,
  // Hidden page for troubleshooting data loading: #debug
  debug() {
    const L = D.league, s = L.season, c = D.games.find(g => g.season === s && g.type === 'ccg');
    const ver = [...document.scripts].map(x => x.src).filter(x => /app\.js/.test(x)).join(' ');
    const row = (k, v) => `<tr><td class="muted">${esc(k)}</td><td class="wrap">${esc(String(v))}</td></tr>`;
    return `<h2>Debug</h2><div class="card"><table>${row('Script', ver || '?')}${row('Cache', DIAG.cache)}${row('Last stall', (() => { try { return localStorage.getItem('oecLastStall') || 'none'; } catch (e) { return '?'; } })())}${row('Signed in', auth.profile ? auth.profile.name + ' (' + (auth.profile.role || 'coach') + ')' : 'no')}
      ${row('League', `season ${s} · week ${L.week} · ${L.phase} · finalWeek ${L.finalWeek}`)}${row('Futures open', JSON.stringify(L.futures && { s: L.futures.season, open: L.futures.open }))}
      ${row('season.json', `season ${DIAG.snapSeason} · T ${DIAG.snapT ? new Date(DIAG.snapT).toLocaleString() : '-'} · games ${DIAG.snapCounts.games ?? '-'}`)}
      ${row('Games this season', D.games.filter(g => g.season === s).length)}${row('Title game', c ? `${c.id} · wk ${c.week} · ${c.away} @ ${c.home}` : 'NOT LOADED')}
      ${Object.entries(DIAG.live).map(([k, v]) => row('Live ' + k, `${v.n} changed · ${v.cache ? 'from cache' : 'server'} · ${v.ids.join(', ')}`)).join('')}
      ${row('Errors', DIAG.errors.join(' | ') || 'none')}</table></div>`;
  },
  home() {
    const L = D.league, s = S(), wk = curWeek(), bowls = L.phase === PHASES.POST;
    // Bowl season: every bowl and playoff game still to come (or played this postseason), not just one week's.
    const games = D.games.filter(g => g.season === s && (bowls ? g.type === 'bowl' : g.week === wk)).sort((a, b) => (isUserTeam(team(b.home)) + isUserTeam(team(b.away))) - (isUserTeam(team(a.home)) + isUserTeam(team(a.away))));
    const gt = gotwTally(s, wk);
    // Offseason (season finalized, next one not published): the past season's biggest storylines, no matchups box.
    const offseason = L.phase === PHASES.PRE, recap = offseason && D.history.some(h => h.season === L.season);
    const stories = recap ? seasonStorylines(L.season) : storylines();
    const pr = currentPower().slice(0, 5);
    const leaders = bettors().map(u => ({ u, b: bankroll(u.id) })).sort((a, b) => b.b.net - a.b.net || b.b.balance - a.b.balance).slice(0, 5);
    let html = installTip();
    if (L.desk && L.desk.show && L.desk.text) html += deskCard(L.desk);
    // Signed-in coach: My Team (with a scouting report on the next opponent) and a to-do list come first.
    const me = auth.profile, myT = me && me.teamId ? team(me.teamId) : null, coachHome = !!(myT && isUserTeam(myT));
    html += offseasonAwardsCard();
    if (coachHome) html += `<div class="homepair"><div>${myTeamCard(me, myT)}</div><div>${todoCard(me, myT)}</div></div>`;
    else html += picksCard() + awardsVoteCard();
    // The featured game (title game or Game of the Week) leads this week's games list.
    const ccgNow = games.find(g => g.type === 'ccg');
    let feat = '';
    if (ccgNow && !gt.game) feat += featureCard(ccgNow, { ribbon: champRibbon(), note: played(ccgNow) ? 'League champion crowned' : '' });
    if (gt.game) feat += featureCard(gt.game, { ribbon: '★ Game of the Week' });
    else if (L.phase === PHASES.REG && games.length) {
      // Opening week has nothing to vote on beforehand: the season just started. Otherwise nobody voted.
      const firstWk = Math.min(...D.games.filter(g => g.season === s && (g.type || 'reg') === 'reg').map(g => g.week)), nxt = wkName(wk + 1);
      feat += `<div class="card gotw"><span class="ribbon">★ Game of the Week</span><div class="muted">${wk === firstWk
        ? `The season just kicked off, so there's no Game of the Week for ${esc(weekLabel())}. Voting is open for ${esc(nxt)}.`
        : `No Game of the Week votes were cast for ${esc(weekLabel())}.`} <a href="#vote">${wk === firstWk ? 'Vote now' : `Vote for ${esc(nxt)}'s game`} →</a></div></div>`;
    }
    const userWk = games.some(g => isUserTeam(team(g.home)) || isUserTeam(team(g.away)));
    // This week's games first (matchups), then storylines; side by side on wide screens.
    if (offseason) html += feat;
    html += `<div class="${offseason ? '' : 'grid2'}">${offseason ? '' : `<div><h2>${bowls ? 'Bowl Season Games' : `${esc(weekLabel())} Games`}</h2>${feat}<div class="card matchbox">${bowls ? (games.length ? games.slice().sort((a, b) => played(a) - played(b) || a.week - b.week).map(g => gameCard(g)).join('') : '<div class="empty">No bowl or playoff games posted yet.</div>') : userWk ? (() => { const [uG, cG] = splitCpu(weekOrder(games.filter(g => g.id !== gt.game?.id && g.id !== ccgNow?.id))); return uG.map(g => gameCard(g, { noWeek: true })).join('') + cpuFold(cG.map(g => gameCard(g, { noWeek: true })).join(''), cG.length); })() || `<div class="empty">Only the ${ccgNow && !gt.game ? 'championship game' : 'Game of the Week'} is on the slate.</div>` : '<div class="empty">No user games this week.</div>'}</div></div>`}
      <div><h2>${recap ? `Season ${seasonNum(L.season)} in Review` : bowls ? 'Bowl Season Storylines' : "This Week's Storylines"}</h2><div class="card">${stories.length ? stories.map(st => `<${st.href ? `a href="${esc(st.href)}"` : 'div'} class="story${st.href ? ' link' : ''}"><span class="tag">${esc(st.tag)}</span><h3>${esc(st.title)}</h3><p>${esc((() => { const vs = {}; vary(st.title, vs); return vary(st.body, vs); })())}</p>${st.href ? '<span class="go" aria-hidden="true">›</span>' : ''}</${st.href ? 'a' : 'div'}>`).join('') : '<div class="empty">Storylines appear once games are played.</div>'}</div></div></div>
      <div class="grid home2 lbpair${topPlayersMini(L.season) ? ' lb3' : ''}"><div class="card"><h2>Power Rankings</h2><table class="minilb">${pr.map(x => `<tr><td class="rank">${x.rank}</td><td><span class="lb-full">${chip(x.id)}</span><span class="lb-short">${chip(x.id, { abbr: true })}</span></td><td class="num">${rec(x.rec)}</td><td class="num hide-sm">${mvHtml(x.move)}</td></tr>`).join('')}</table><p><a href="#rankings">Full rankings →</a></p></div>
      <div class="card"><h2>Betting Leaders</h2>${leaders.length ? `<table class="minilb">${leaders.map((x, i) => `<tr><td class="rank">${i + 1}</td><td class="lb-nm">${esc(x.u.name)}</td><td class="num hide-sm">${x.b.w}-${x.b.l}${x.b.p ? '-' + x.b.p : ''}</td><td class="num"><b class="${x.b.net >= 0 ? 'win' : 'loss'}">${x.b.net >= 0 ? '+' : ''}${x.b.net.toLocaleString()}</b></td></tr>`).join('')}</table>` : '<div class="muted">No coaches linked yet.</div>'}<p><a href="#betting">Place bets →</a></p></div>${topPlayersMini(L.season)}</div>`;
    return html;
  },

  standings() {
    if (tiered(S())) return tieredStandings();
    const s = S(), R = records(s), st = UI.stSort, race = clinchScenarios(s);
    // Division record: regular-season games against teams in the same division.
    const dv = {};
    D.games.filter(g => g.season === s && played(g) && (g.type || 'reg') === 'reg').forEach(g => {
      const h = team(g.home), a = team(g.away); if (!divOf(h, s) || divOf(h, s) !== divOf(a, s) || h.conf !== D.league.conference || a.conf !== D.league.conference) return;
      const hw = +g.homeScore > +g.awayScore; [[g.home, hw], [g.away, !hw]].forEach(([id, w]) => { const r = dv[id] || (dv[id] = { w: 0, l: 0 }); w ? r.w++ : r.l++; });
    });
    const dvs = divisions(s), multi = dvs.length > 1 || !!dvs[0];
    const sub = multi ? `Each division winner plays in the League Title game. Tap a column to sort.` : `One conference, no divisions: the top two meet in the League Title game.${seasonGames().some(played) ? '' : ' Preseason order is by team rating.'} Tap a column to sort.`;
    return `<h2>${s} ${esc(D.league.conference)} Standings</h2><p class="h2sub">${sub}</p><div class="stwide"><div>` + dvs.map(d => {
      const ids = leagueTeams(s).filter(t => !d || divOf(t, s) === d).map(t => t.id);
      const ordered = orderGroup(ids, s).map((id, i) => ({ id, place: i + 1, ...R[id], name: team(id).name, coach: teamIn(id, s).coach || 'CPU', cpct: R[id].cw + R[id].cl ? R[id].cw / (R[id].cw + R[id].cl) : 0, opct: R[id].w + R[id].l ? R[id].w / (R[id].w + R[id].l) : 0, diff: R[id].pf - R[id].pa, stk: streak(R[id]), dw: (dv[id] || {}).w || 0, dl: (dv[id] || {}).l || 0, dpct: dv[id] && dv[id].w + dv[id].l ? dv[id].w / (dv[id].w + dv[id].l) : 0 }));
      const rows = sortRows(ordered, st, { stk: r => (r.stk[0] === 'W' ? 1 : -1) * (+r.stk.slice(1) || 0) });
      return `<div class="card stcard">${multi ? `<h3 style="margin-top:0">${esc(d ? D.league.conference + ' ' + d : D.league.conference)}</h3>` : ''}<div class="tablewrap"><table class="standings">
        <tr>${sortTh(st, 'place', '#')}${sortTh(st, 'name', 'Team')}${sortTh(st, 'coach', 'Coach', 'hide-sm')}${sortTh(st, 'cpct', 'Conf', 'num')}${multi ? sortTh(st, 'dpct', 'Div', 'num') : ''}${sortTh(st, 'pf', 'PF', 'num hide-sm')}${sortTh(st, 'pa', 'PA', 'num hide-sm')}${sortTh(st, 'diff', 'Diff', 'num')}${sortTh(st, 'stk', 'Strk', 'num hide-xs')}</tr>
        ${rows.map(r => `<tr class="${myTeam()?.id === r.id ? 'me' : ''}"><td class="rank">${r.place}</td><td>${chip(r.id)}${subSm(isUserTeam(teamIn(r.id, s)) ? esc(r.coach) : 'CPU')}</td><td class="hide-sm">${isUserTeam(teamIn(r.id, s)) ? `<a href="#coach/${slug(r.coach)}">${esc(r.coach)}</a>` : '<span class="muted">CPU</span>'}</td><td class="num"><b>${r.cw}-${r.cl}</b></td>${multi ? `<td class="num">${r.dw}-${r.dl}</td>` : ''}<td class="num hide-sm">${r.pf}</td><td class="num hide-sm">${r.pa}</td><td class="num">${r.diff > 0 ? '+' : ''}${r.diff}</td><td class="num hide-xs">${r.stk}</td></tr>`).join('')}
      </table></div></div>`;
    }).join('') + `</div><div id="race">${raceSection()}</div></div>`;
  },

  schedule(arg) {
    const s = S(), weeks = [...new Set(seasonGames().map(g => g.week))].sort((a, b) => a - b), me = myTeam();
    const view = me && arg === 'mine' ? 'mine' : me && arg === 'h2h' ? 'h2h' : 'week';   // signed-out visitors get the week view
    // Page sections (gold underline) — separate from the week picker below them.
    const tabs = [['week', 'This Season', '#schedule'], ...(me ? [['mine', 'My Games', '#schedule/mine'], ['h2h', 'Head-to-Head', '#schedule/h2h']] : [])];
    let html = tabs.length > 1 ? `<div class="subtabs inpage" role="tablist">${tabs.map(([k, l, h]) => `<a role="tab" href="${h}" class="${k === view ? 'on' : ''}" aria-selected="${k === view}">${l}</a>`).join('')}</div>` : '';
    if (view === 'mine') {
      const gs = D.games.filter(g => g.season === s && (g.home === me.id || g.away === me.id)).sort((a, b) => a.week - b.week);
      const R = records(s)[me.id] || { w: 0, l: 0 };
      return html + `<h2>${esc(me.name)} · ${SN(s)}</h2><p class="h2sub">${R.w}-${R.l} so far · ${gs.filter(g => !played(g)).length} game${gs.filter(g => !played(g)).length === 1 ? '' : 's'} left</p>` + (gs.length ? gs.map(g => gameCard(g)).join('') : '<div class="card empty">No games scheduled yet.</div>');
    }
    if (view === 'h2h') {
      const mc = canonCoach(me.coach || ''), C = coachStats(), mine = C[Object.keys(C).find(k => k.toLowerCase() === mc.toLowerCase())];
      const rows = userTeams().filter(t => t.id !== me.id).map(t => { const v = mine && mine.vs[Object.keys(mine.vs).find(k => k.toLowerCase() === canonCoach(t.coach).toLowerCase())]; return { t, w: v ? v.w : 0, l: v ? v.l : 0 }; })
        .sort((a, b) => (b.w + b.l) - (a.w + a.l) || b.w - a.w);
      const myName = mine ? mine.name : mc;
      return html + `<h2>Head-to-Head</h2><p class="h2sub">Your all-time record against every coach in the league. Tap a coach to see every game.</p>
        <div class="card">${h2hList(myName, rows.map(r => ({ o: canonCoach(r.t.coach), w: r.w, l: r.l })))}</div>`;
    }
    const wk = arg != null && arg !== '' && !isNaN(+arg) ? +arg : (weeks.includes(curWeek()) ? curWeek() : weeks[weeks.length - 1]);
    const games = D.games.filter(g => g.season === s && g.week === wk);
    const gt = gotwTally(s, wk).game, short = w => { const n = wkName(w, s); return n === 'League Title' ? 'Title' : n === 'Bowl Season' ? 'Bowls' : String(w); };
    html += `<div class="weekpick"><span class="wp-lbl">WEEK</span><div class="wp-row">${weeks.map(w => `<a href="#schedule/${w}" class="wp${w === wk ? ' on' : ''}${w === curWeek() && s === D.league.season ? ' now' : ''}" aria-label="${esc(wkName(w, s))}"${w === wk ? ' aria-current="true"' : ''}>${esc(short(w))}</a>`).join('')}</div></div>`;
    const n = games.length, left = games.filter(g => !played(g)).length;
    html += `<h2>${esc(wkName(wk, s))}${wk === curWeek() && s === D.league.season ? ' · This Week' : ''}</h2><p class="h2sub">${n ? `${n} game${n === 1 ? '' : 's'}${left && left < n ? ` · ${left} still to play` : !left ? ' · all final' : ''} · tap a game for its preview, odds and bets` : 'No games this week.'}</p>`;
    const [uG, cG] = splitCpu(weekOrder(games, gt && gt.id)), card = g => gameCard(g, { gotw: gt && gt.id === g.id, noWeek: true });
    return html + (n ? `<div class="buggrid">${uG.map(card).join('')}</div>${cpuFold(`<div class="buggrid">${cG.map(card).join('')}</div>`, cG.length)}` : '<div class="card empty">No games for this week.</div>');
  },

  odds(focus) {
    const s = S(), L = D.league, cur = nowUpto();
    const sim = simulate(s, cur), st = UI.oddsSort;
    const pre = !seasonGames().some(played);
    const rows = sortRows(leagueTeams().map(t => ({ id: t.id, name: t.name, coach: t.coach || 'CPU', ...sim[t.id] })), st, { likely: r => parseInt(r.likely) });
    const hist = oddsHistory();
    const tr = tiered(s), divLbl = tr ? 'Conf Game' : divisions().length > 1 ? 'Division' : 'Reg. Season Title';
    return `<h2>${pre ? 'Preseason Odds' : 'Season Odds'}</h2>
      <p class="h2sub">${pre ? 'Built from team overall, offense and defense ratings and the full schedule, before any Week 0 games.' : 'Re-simulated 1,500 times after every advance using results so far.'}</p>
      <div class="card"><div class="tablewrap"><table>
        <tr>${sortTh(st, 'name', 'Team')}${sortTh(st, 'coach', 'Coach', 'hide-sm')}${sortTh(st, 'likely', 'Likely', 'num')}${sortTh(st, 'expW', 'Proj. W', 'num hide-xs')}${sortTh(st, 'divPct', divLbl.replace('Reg. Season Title', '1st').replace('Division', 'Div'), 'num')}${sortTh(st, 'ccgPct', tr ? 'Tier Champ' : 'Make Title Game', 'num hide-sm')}${sortTh(st, 'titlePct', 'Title', 'num')}</tr>
        ${rows.map(r => `<tr id="odds-${esc(r.id)}" class="${myTeam()?.id === r.id ? 'me' : ''}${focus === r.id ? ' focus' : ''}"><td>${chip(r.id)}${subSm(isUserTeam(team(r.id)) ? esc(r.coach) : 'CPU')}</td><td class="hide-sm">${isUserTeam(team(r.id)) ? esc(r.coach) : '<span class="muted">CPU</span>'}</td><td class="num">${r.likely}</td><td class="num hide-xs">${r.expW.toFixed(1)}</td><td class="num">${pctStr(r.divPct)}</td><td class="num hide-sm">${pctStr(r.ccgPct)}</td><td class="num"><b>${pctStr(r.titlePct)}</b></td></tr>`).join('')}
      </table></div></div>
      <h2>Coach Odds Trend</h2><p class="h2sub">How each coach's chances have moved, week by week.</p><div class="card chart"><div class="row spread"><div class="seg">
        ${[['titlePct', 'League Title %', 'Title %'], ['divPct', tiered(s) ? 'Conference title game %' : divisions().length > 1 ? 'Division %' : 'Odds to finish 1st', tiered(s) ? 'Conf % ' : divisions().length > 1 ? 'Div %' : '1st %'], ['expW', 'Projected Wins', 'Proj. W']].map(([k, l, sm]) => `<button data-metric="${k}" class="${UI.metric === k ? 'on' : ''}"><span class="hide-sm">${l}</span><span class="show-sm">${sm}</span></button>`).join('')}
      </div></div>${trendChart(hist)}</div>`;
  },

  betting() {
    const L = D.league, s = S(), me = auth.profile;
    // Only games someone can bet on: unplayed, not locked, and with a line (CPU games never have one). A week whose user
    // games are all locked or final drops off, and the board opens on the next week that has any.
    const bettable = D.games.filter(g => g.season === s && g.week >= L.week && !played(g) && !g.locked && lineOf(g));
    const bwks = [...new Set(bettable.map(g => g.week))].sort((a, b) => a - b);
    const bw = bwks.includes(UI.betWeek) ? UI.betWeek : bwks[0];
    const games = bettable.filter(g => g.week === bw); UI.boardWk = bw;
    const open = L.bettingOpen && L.phase !== PHASES.PRE && (L.phase !== PHASES.POST || D.games.some(g => g.season === L.season && g.type === 'bowl' && !played(g) && g.lines));
    const bk = me ? bankroll(me.id) : null;
    let html = bk ? bankStrip(me, s, bk) + artifactStrip(me.id, s) : '';
    UI.mb = '';
    if (!me) html += `<div class="notice">Everyone with an account gets <b>${START_CREDITS.toLocaleString()} Crackers</b> per season. <a href="#account">Log in or sign up</a> to place wagers.</div>`;
    else if (!me.teamId) html += `<div class="notice">You're a spectator: you can bet with your ${START_CREDITS.toLocaleString()} Crackers like everyone else. If you join the league, the commissioner will link you to your team.</div>`;
    if (open) html += promoBanner();
    html += !open ? `<div class="card empty">Betting is ${L.phase === PHASES.PRE ? 'closed until the season is published' : 'locked right now'}.</div>` :
      games.length ? `${bwks.length > 1 ? `<div class="weekpick"><span class="wp-lbl">WEEK</span><div class="wp-row">${bwks.map(w => `<button class="wp${w === bw ? ' on' : ''}${w === L.week ? ' now' : ''}" data-betwk="${w}" aria-label="${esc(wkName(w, s))}"${w === bw ? ' aria-current="true"' : ''}>${esc(((n) => n === 'League Title' ? 'Title' : n === 'Bowl Season' ? 'Bowls' : String(w))(wkName(w, s)))}</button>`).join('')}</div></div>` : ''}
        <h2>${esc(wkName(bw, s))} Board</h2><p class="h2sub">${games.length} game${games.length === 1 ? '' : 's'} · ${bw === L.week ? 'tap a price to bet it' : (bwks.includes(L.week) ? '' : `betting on ${esc(wkName(L.week, s))} is done · `) + 'early lines: they move after every advance, but your bet keeps the line you took'}</p>
        <div class="betmode"><div class="fchips" role="group" aria-label="Bet type"><button data-mode="single" class="fchip${UI.mode === 'single' ? ' on' : ''}">Single bets</button><button data-mode="parlay" class="fchip${UI.mode === 'parlay' ? ' on' : ''}">Parlay</button></div>
        ${UI.mode === 'parlay' ? `<details class="parlayhelp"><summary>How parlays work</summary><p class="muted small">Tap 2–${MAX_LEGS} picks from any upcoming week, plus League Champion and ${winsLabel()} picks below. Per game: one side (spread or moneyline) and one points pick (game total, or a team total if you have no side on that game). Tapping another in the same group swaps it in. All must hit; payouts multiply. Once more than half the legs have won, you can cash out early for your stake plus ${Math.round(CASHOUT_SHARE * 100)}% of what the winning legs would pay.</p></details>` : ''}</div>
        <div class="bboard">${games.slice().sort((x, y) => (y.id === gotwGameId()) - (x.id === gotwGameId()) || (kickoffOf(x) || 9e15) - (kickoffOf(y) || 9e15)).map(g => betRows(g)).join('')}</div><div id="popular">${popularCard()}</div><div id="value">${valueCard(games)}</div>` : '<div class="card empty">No open games this week.</div>';
    html += futuresSection();
    html += tierFuturesSection();
    html += winsSection();
    const lb = UI.lbSort, ws = UI.wkSort;
    const board0 = bettors().map(u => ({ u, b: bankroll(u.id) })).sort((a, b) => b.b.net - a.b.net || b.b.balance - a.b.balance)   // same order as Betting Leaders on Home
      .map((x, i) => ({ ...x, place: i + 1, name: x.u.name, rec: x.b.w + x.b.l ? x.b.w / (x.b.w + x.b.l) : 0, net: x.b.net, roi: x.b.risked ? x.b.net / x.b.risked : -Infinity, balance: x.b.balance }));
    const board1 = sortRows(board0, lb, { rec: r => r.rec * 1000 + r.b.w });
    // Top 5 (plus you, if you're further down) until "Show all" is tapped; sorting a column shows everyone.
    const lbAll = UI.more?.lb || lb.key !== 'place' || board1.length <= 7;
    const board = lbAll ? board1 : board1.filter((x, i) => i < 5 || (me && x.u.id === me.id));
    html += `<h2>Season ${seasonNum()} Leaderboard</h2><p class="h2sub">Ranked by net profit. Tap a column to sort.</p><div class="card"><div class="tablewrap"><table><tr>${sortTh(lb, 'place', '#', '', 'lbSort')}${sortTh(lb, 'name', 'Coach', '', 'lbSort')}${sortTh(lb, 'rec', 'W-L-P', 'num hide-xs', 'lbSort')}${sortTh(lb, 'net', 'Net', 'num', 'lbSort')}${sortTh(lb, 'roi', 'ROI', 'num hide-sm', 'lbSort')}${sortTh(lb, 'balance', 'Balance', 'num', 'lbSort')}</tr>
      ${board.map(x => `<tr class="${me && me.id === x.u.id ? 'me' : ''}"><td class="rank">${x.place}</td><td>${x.u.teamId ? `<a href="#coach/${slug(x.u.name)}">${esc(x.u.name)}</a>` : esc(x.u.name)} ${artifactIcons(x.u.id, s, 3)} <span class="muted small hide-sm">${x.u.teamId ? esc(team(x.u.teamId).name) : 'Spectator'}</span>${subSm(x.u.teamId ? esc(team(x.u.teamId).name) : 'Spectator')}</td><td class="num hide-xs">${x.b.w}-${x.b.l}-${x.b.p}</td><td class="num ${x.b.net >= 0 ? 'win' : 'loss'}">${x.b.net >= 0 ? '+' : ''}${x.b.net.toLocaleString()}</td><td class="num hide-sm">${x.b.risked ? Math.round(x.b.net / x.b.risked * 100) + '%' : '–'}</td><td class="num"><b>${x.b.balance.toLocaleString()}</b></td></tr>`).join('')}
    </table></div>${lbAll ? '' : `<button class="showall" data-more="lb">Show all ${board1.length} ›</button>`}</div>`;
    // Potential payout = stake back + profit (boost included). Pushes and voids just return the stake.
    const payOf = w => w.status === 'push' || w.status === 'void' ? w.stake : w.status === 'cashed' ? w.stake + (w.payout || 0) : w.stake + winProfit(w);
    const payCell = w => { const v = payOf(w).toLocaleString(); return w.status === 'lost' ? `<s class="muted">${v}</s>` : w.status === 'won' || w.status === 'cashed' ? `<b class="win">${v}</b>` : w.status === 'push' || w.status === 'void' ? `${v}<div class="show-xs muted small">${w.status === 'void' ? 'refunded' : 'push'}</div>` : v; };
    const STO = { open: 0, won: 1, cashed: 1.5, push: 2, void: 3, lost: 4 };
    const wk = sortRows(D.wagers.filter(w => w.season === s && w.week === L.week), ws,
      { coach: w => (w.coach || '').toLowerCase(), bet: w => wagerLabel(w).toLowerCase(), ts: w => w.ts || 0, stake: w => w.stake, payout: payOf, status: w => STO[w.status] ?? 9 });
    const wkAll = UI.more?.wk || ws.key !== 'ts' || wk.length <= 8;
    if (wk.length) html += `<h2>Bets Placed This Week</h2><p class="h2sub">Every bet placed during ${esc(weekLabel())}, early bets on later weeks included.</p><div class="card"><div class="tablewrap"><table class="bets"><tr>${sortTh(ws, 'coach', 'Coach', '', 'wkSort')}${sortTh(ws, 'bet', 'Bet', '', 'wkSort')}${sortTh(ws, 'ts', 'Placed', 'hide-sm', 'wkSort')}${sortTh(ws, 'stake', 'Stake', 'num', 'wkSort')}${sortTh(ws, 'payout', 'Payout', 'num', 'wkSort')}${sortTh(ws, 'status', 'Status', 'num hide-xs', 'wkSort')}</tr>${(wkAll ? wk : wk.slice(0, 6)).map(w => `<tr><td>${coachCell(w)}</td><td class="wrap">${esc(wagerLabel(w))}${legsHtml(w)}${subSm(fmtTime(w.ts))}</td><td class="muted small hide-sm">${fmtTime(w.ts)}</td><td class="num">${(+w.stake || 0).toLocaleString()}</td><td class="num">${payCell(w)}</td><td class="num hide-xs">${statusPill(w)}</td></tr>`).join('')}</table></div>${wkAll ? '' : `<button class="showall" data-more="wk">Show all ${wk.length} bets ›</button>`}</div>`;
    return html;
  },

  rankings() {
    const st = UI.prSort;
    let rows = currentPower().map(x => ({ ...x, name: team(x.id).name, coach: team(x.id).coach || 'CPU', wp: x.rec.w + x.rec.l ? x.rec.w / (x.rec.w + x.rec.l) : 0 }));
    rows = sortRows(rows, st, {});
    const lw = (() => { const w = seasonGames().filter(played).map(g => g.week); return w.length ? Math.max(...w) : null; })();
    return `<h2>Power Rankings</h2><p class="h2sub">${lw == null ? 'Preseason order from team ratings.' : `Through ${wkName(lw)}.`} Generated from team strength (adjusted every game by how each team performed versus expectations), recent form (last 3 games versus the spread) and record — not record alone. "Move" is the change since the previous week.</p>
      <div class="row" style="margin-bottom:12px"><div class="seg"><button data-prsort="rank" class="${st.key === 'rank' ? 'on' : ''}">Sort by rank</button><button data-prsort="move" class="${st.key === 'move' ? 'on' : ''}">Sort by movement</button></div></div>
      <div class="card"><div class="tablewrap"><table><tr>${sortTh(st, 'rank', '#')}${sortTh(st, 'name', 'Team')}${sortTh(st, 'coach', 'Coach', 'hide-sm')}${sortTh(st, 'wp', 'Rec', 'num')}${sortTh(st, 'hot', 'Form', 'num')}${sortTh(st, 'move', '+/−', 'num')}</tr>
      ${rows.map(r => `<tr class="${myTeam()?.id === r.id ? 'me' : ''}"><td class="rank">${r.rank}</td><td>${chip(r.id)}${subSm(isUserTeam(team(r.id)) ? esc(r.coach) : 'CPU')}</td><td class="hide-sm">${isUserTeam(team(r.id)) ? esc(r.coach) : '<span class="muted">CPU</span>'}</td><td class="num">${rec(r.rec)}</td>
        <td class="num">${r.hot >= 4 ? '🔥 ' : r.hot <= -4 ? '🧊 ' : ''}<span class="${r.hot > 0 ? 'up' : r.hot < 0 ? 'down' : 'muted'}">${r.hot > 0 ? '+' : ''}${r.hot.toFixed(1)}</span></td><td class="num">${mvHtml(r.move)}</td></tr>`).join('')}
      </table></div><p class="muted small">Form = average points per game better (+) or worse (−) than expected over the last 3 games.</p></div>`;
  },

  teamsGrid() {
    const s = S(), R = records(s), tr = tiered(s), all = leagueTeams(s), me = myTeam()?.id;
    const grids = divisions(s).map(d => {
      const ids = orderGroup(all.filter(t => !d || divOf(t, s) === d).map(t => t.id), s);
      return `<h2>${esc(tr ? d : d ? D.league.conference + ' ' + d : D.league.conference + ' Teams')}</h2>${d && d !== divisions(s)[0] ? '' : '<p class="h2sub">In standings order. Tap a team for its schedule, roster grades and history.</p>'}<div class="tgrid">${ids.map((id, i) => { const t = teamIn(id, s); return `<a class="tcard${id === me ? ' me' : ''}" style="--tc:${esc(teamColor(t))}" href="#team/${esc(id)}">
        <div class="tc-top">${teamPlate(t)}<b class="tc-name">${esc(t.name)}</b></div>
        <div class="tc-rec">${rec(R[id])}${streak(R[id]) !== '–' ? `<span class="muted small"> · ${streak(R[id])}</span>` : ''}<span class="tc-pl">${ordinal(i + 1)}</span></div>
        <div class="muted small tc-sub">${isUserTeam(t) ? esc(t.coach) : 'CPU'} · ${t.ovr || '–'} OVR</div></a>`; }).join('')}</div>`;
    }).join('');
    return grids;
  },
  stats() { return statsBoard(S()) + leadersCard(S()) + ratingsBoard(S()); },
  teams() { return PAGES.history(); },

  team(id) {
    // "#team/<id>" is this season; "#team/<id>/<season>" is that team as it was in an earlier season.
    const want = +(location.hash.split('/')[2] || 0), cur = D.league.season;
    const t = team(id), s = want && want !== cur ? want : S(), past = s !== cur || pastSeason(s), r = records(s)[t.id];
    if (!r) return '<div class="card empty">Team not found.</div>';
    const games = D.games.filter(g => g.season === s && (g.home === id || g.away === id)).sort((a, b) => a.week - b.week);
    if (past && !games.length) return `<p><a href="#team/${esc(id)}">← ${esc(t.name)}</a></p><div class="card empty">${esc(t.name)} has no games on record in ${SN(s)}.</div>`;
    const pr = past ? null : currentPower().find(x => x.id === id), sim = !past && (tiered(s) ? !!tierOfTeam(t) : t.conf === D.league.conference) ? simulate(s, nowUpto())[id] : null;
    const sc = !past ? t.coach : (games.filter(played).map(g => coachOf(g, g.home === id ? 'home' : 'away')).find(c => c && c !== 'CPU') || '');
    const pb = isUserTeam(t) || sc ? playbookOf(t, !past ? pbSeason() : s, sc) : null;
    // Seasons this team has games in, for the season switcher.
    const seasonsOf = [...new Set(D.games.filter(g => g.home === id || g.away === id).map(g => g.season))].sort((a, b) => a - b);
    const ccg = D.games.find(g => g.season === s && g.type === 'ccg' && played(g) && (g.home === id || g.away === id));
    const champ = tiered(s) ? withLiveChamp().some(h => h.season === s && h.champTeam === id) : ccg && (+ccg.homeScore > +ccg.awayScore ? ccg.home : ccg.away) === id;
    const tchamp = tiered(s) ? (withLiveChamp().find(h => h.season === s)?.tierChamps || []).find(x => x.team === id) : null;
    const place = past && sc ? seasonPlaces(s).places[sc.toLowerCase()] : null;
    const coachLine = past ? (sc ? `Coach <a href="#coach/${slug(sc)}">${esc(sc)}</a>` : 'CPU') : isUserTeam(t) ? `Coach <a href="#coach/${slug(t.coach)}">${esc(t.coach)}</a>` : 'CPU';
    const tAw = (D.history.find(h => h.season === s)?.awards || []).filter(a => a.team === id);
    return `<p><a href="#history/teams">← Teams</a></p>
      ${seasonsOf.length > 1 ? `<div class="bfilters">${seasonsOf.map(x => `<a class="bfilter${x === s ? ' on' : ''}" href="#team/${esc(id)}${x === cur ? '' : '/' + x}">S${seasonNum(x)}</a>`).join('')}</div>` : ''}
      <div class="card" style="border-left:6px solid ${esc(teamColor(t))}"><h2>${pr ? '#' + pr.rank + ' ' : ''}${esc(t.name)}${past ? ` <span class="muted" style="font-size:.7em">· Season ${seasonNum(s)}</span>` : ''}</h2>
        <div class="muted">${esc(tiered(s) ? (past ? (pastConfs(s)?.[id] || (isUserTeam(t) ? t.conf : '')) : t.conf) || '' : past ? (seasonMembers(s).has(t.id) ? D.league.conference : t.conf) : t.conf)}${divOf(t, s) && !past && !tiered(s) ? ' ' + esc(divOf(t, s)) : ''} · ${coachLine}${tchamp ? ` · <span class="tag">🥇 ${esc(tchamp.conf)} Tier Champion</span>` : ''}${champ ? ' · <span class="tag gold">🏆 League champion</span>' : ccg ? ' · <span class="tag">Title game</span>' : ''}</div>
        ${tAw.length ? `<div class="small" style="margin-top:6px">${tAw.map(a => `<span class="tag">${/coach of the year/i.test(a.award || '') ? '🏅' : '🏆'} ${esc(a.award)}${/coach of the year/i.test(a.award || '') && coachName(a.winner) ? ` · <a href="#coach/${slug(coachName(a.winner))}">${esc(coachName(a.winner))}</a>` : ''}</span>`).join(' ')}</div>` : ''}
        <div class="stat hstat" style="margin-top:10px"><div><span>Record</span><b>${rec(r)}</b></div><div><span>Conf</span><b>${(() => { const c = confRecOf(t.id, s); return c.w + '-' + c.l; })()}</b></div><div><span>PF / PA</span><b>${r.pf} / ${r.pa}</b></div><div><span>${past ? 'Finished on' : 'Streak'}</span><b>${streak(r)}</b></div>
          ${place ? `<div><span>Finish</span><b>${ordinal(place)}</b></div>` : ''}${past ? '' : `<div><span>OVR / OFF / DEF</span><b>${t.ovr || '–'} / ${t.off || '–'} / ${t.def || '–'}</b></div>`}${pb ? `<div><span>Off. playbook</span><b>${esc(pb.off || '–')}</b></div><div><span>Def. playbook</span><b>${esc(pb.def || '–')}</b></div>` : ''}${sim ? `<div><span>Likely record</span><b>${sim.likely}</b></div><div><span>Title odds</span><b>${pctStr(sim.titlePct)}</b></div>${sim.tierPct != null ? `<div><span>Tier odds</span><b>${pctStr(sim.tierPct)}</b></div>` : ''}` : ''}</div></div>
      ${teamStatsCard(id, s)}
      ${past ? '' : scoutCard(t, s)}
      <div class="card"><h3 style="margin-top:0">${SN(s)} Schedule</h3><div class="tablewrap"><table><tr><th>Wk</th><th>Opponent</th><th>Line</th><th class="num">Result</th></tr>
      ${games.map(g => {
        const home = g.home === id, opp = home ? g.away : g.home, done = played(g), l = lineOf(g);
        const my = home ? +g.homeScore : +g.awayScore, th = home ? +g.awayScore : +g.homeScore;
        const myLine = l ? (home ? l.spread : -l.spread) : null;
        return `<tr class="clickable" data-game="${esc(g.id)}"><td>${g.type === 'ccg' ? '<b title="League Championship">🏆</b>' : g.type === 'bowl' ? '<span title="Bowl Season">Bowl</span>' : g.week}</td><td>${g.neutral ? 'vs' : home ? 'vs' : '@'} ${chip(opp, { season: g.season, week: g.week })}</td><td class="muted wrap-sm">${l ? fmtLine(myLine) + `<span class="hide-sm"> · ${fmtOdds(home ? l.mlHome : l.mlAway)}</span>` + (winPct(g, l) && !g.forfeit ? ` · <span title="${done ? 'Pre-game win chance' : 'Win chance'}">${home ? winPct(g, l).h : winPct(g, l).a}%</span>` : '') : ''}</td><td class="num">${done ? `<span class="${my > th ? 'win' : 'loss'}">${my > th ? 'W' : 'L'} ${g.forfeit ? '(forfeit)' : my + '-' + th}</span>` : '<span class="muted">—</span>'}</td></tr>`;
      }).join('')}</table></div></div>
      ${cpuBroadcasts(id, s)}`;
  },

  coach(arg) {
    const C = coachStats(), c = Object.values(C).find(x => slug(x.name) === arg);
    const t = D.teams.find(x => slug(x.coach) === arg);
    if (!c && !t) return '<div class="card empty">Coach not found.</div>';
    const name = c ? c.name : t.coach, u = D.users.find(x => slug(x.name) === arg);
    const seasons = coachSeasons(name), stops = coachStops(seasons), cur = D.league.season;
    const vs = c ? Object.entries(c.vs).sort((a, b) => (b[1].w + b[1].l) - (a[1].w + a[1].l)) : [];
    const pct = (w, l) => w + l ? (w / (w + l) * 100).toFixed(1) + '%' : '–';
    const titles = c ? c.titles : 0, apps = seasons.filter(x => x.finish).length;
    // Awards won by the team they coached that season (player and team awards).
    const teamAwards = D.history.flatMap(h => { const se = seasons.find(x => x.season === h.season); return se ? (h.awards || []).filter(a => a.team && se.teams.includes(a.team)).map(a => ({ h, a })) : []; }).sort((x, y) => y.h.season - x.h.season);
    // Tiered seasons: League Champion, Tier Champion (and conference champion) and how far he went in the postseason.
    const tieredFinish = x => { if (!tiered(x.season)) return ''; const oc = seasonOutcome(x.season), me = String(name).toLowerCase(), out = [];
      if (oc.champ && oc.champ.final && String(oc.champ.coach).toLowerCase() === me) out.push('<span class="tag gold">' + CUP + ' League Champion</span>');
      const tc = oc.tiers.find(t => t.final && String(t.coach).toLowerCase() === me); if (tc) out.push(`<span class="tag">🥇 ${esc(tc.conf)} Tier Champion</span>${tc.confWon ? ' <span class="tag">Conf. champ</span>' : ''}`);
      const lv = Math.max(0, ...x.teams.map(id => oc.level[id] || 0)); if (lv && !(oc.champ && oc.champ.final && String(oc.champ.coach).toLowerCase() === me && lv >= 60)) out.push(`<div class="muted small">${esc(LEVEL_NAME(lv))}</div>`);
      return out.join(' '); };
    const finishTag = f => f === 'champ' ? '<span class="tag gold">' + CUP + ' Champion</span>' : f === 'runner' ? '<span class="tag">Runner-up</span>' : '';
    const placeTag = x => { if (x.finish) return finishTag(x.finish); const P = seasonPlaces(x.season), p = P.places[String(name).toLowerCase()]; return p ? `<span class="place">${ordinal(p)}</span> <span class="muted small">of ${P.n}</span>` : '<span class="muted">–</span>'; };
    let html = `<p><a href="#history/coaches">← Coaches</a></p>
      <div class="card" ${t ? `style="border-left:6px solid ${esc(teamColor(t))}"` : ''}><h2 style="margin-top:0">Coach ${esc(name)}</h2>
        <div class="muted">${t ? 'Current team: ' + chip(t.id) : 'Not currently coaching in the league'}</div>
        ${stops.length ? `<div class="cpath">${stops.map(p => `<span class="cstop">${chip(p.team, { abbr: true, rank: false, season: p.to })}<em>${seasonNum(p.from) === seasonNum(p.to) ? 'S' + seasonNum(p.from) : `S${seasonNum(p.from)}–${seasonNum(p.to)}`}</em></span>`).join('<span class="carr">→</span>')}</div>` : ''}
        <div class="stat hstat" style="margin-top:12px"><div><span>Career</span><b>${c ? c.w + '-' + c.l : '0-0'}</b></div><div><span>Win %</span><b>${c ? pct(c.w, c.l) : '–'}</b></div>
<div><span>League titles</span><b>${titles}</b></div><div><span>Title games</span><b>${apps}</b></div><div><span>Seasons</span><b>${seasons.length || (c ? c.seasons.size : 0)}</b></div></div></div>`;
    html += coachStatsCard(name);
    html += `<div class="card"><h3 style="margin-top:0">Season by season</h3>${seasons.length ? `<div class="tablewrap"><table class="cseason">
      <tr><th>Season</th><th>Team</th><th class="num">W-L</th><th class="num hide-sm">vs Users</th><th class="num hide-sm">PF / G</th><th class="num hide-sm">PA / G</th><th>Finish</th></tr>
      ${seasons.slice().reverse().map(x => `<tr><td><b>S${seasonNum(x.season)}</b>${x.season === cur && D.league.phase !== PHASES.PRE && !x.finish ? '<div class="muted small">now</div>' : ''}</td>
        <td>${x.teams.map(id => chip(id, { abbr: innerWidth < 640, rank: false, season: x.season })).join(' ')}${(() => { const p = x.teams.map(id => pbText(playbookOf(team(id), x.season, name))).filter(Boolean); return p.length ? `<div class="muted small">${esc(p.join(' · '))}</div>` : ''; })()}</td><td class="num"><b>${x.w}-${x.l}</b></td><td class="num hide-sm">${x.uw}-${x.ul}</td>
        <td class="num hide-sm">${x.gp ? (x.pf / x.gp).toFixed(1) : '–'}</td><td class="num hide-sm">${x.gp ? (x.pa / x.gp).toFixed(1) : '–'}</td>
        <td>${tieredFinish(x) || (x.ccg ? `<a href="#game/${esc(x.ccg.g.id)}">${finishTag(x.finish)}</a>` : placeTag(x))}</td></tr>`).join('')}
      </table></div>` : '<div class="muted">No games on record yet.</div>'}</div>`;
    if (teamAwards.length) { const bySe = {}; teamAwards.forEach(x => (bySe[x.h.season] = bySe[x.h.season] || { h: x.h, list: [] }).list.push(x.a));
      html += `<div class="card"><h3 style="margin-top:0">Team awards</h3>${Object.values(bySe).sort((x, y) => y.h.season - x.h.season).map(({ h, list }) => `<div class="aw-se"><div class="aw-yr"><b>S${seasonNum(h.season)}</b></div><div class="aw-list">${list.map(a => awardRow(h, a)).join('')}</div></div>`).join('')}</div>`; }
    // Head-to-head: tap a row to see every game against that coach (newest first), each linking to its game page.
    html += `<div class="card"><h3 style="margin-top:0">Head-to-head vs users</h3>${vs.length ? h2hList(name, vs.map(([o, r]) => ({ o, w: r.w, l: r.l })), true) + '<p class="muted small" style="margin:8px 0 0">Tap a coach to see every game against them.</p>' : '<div class="muted">No coach-vs-coach games yet.</div>'}</div>`;
    // Rivalries: each rivalry he's played (by rivalry and opponent program), his record in it and the latest game.
    const myRv = Object.values((rivalryRecords().coach[String(name).toLowerCase()] || { by: {} }).by).sort((a, b) => b.last.season - a.last.season || b.last.week - a.last.week);
    if (myRv.length) html += `<div class="card"><h3 style="margin-top:0">Rivalries</h3><div class="tablewrap"><table><tr><th>Rivalry</th><th>Opponent</th><th class="num">W-L</th><th class="num hide-sm">Last</th></tr>${myRv.map(r => { const g = r.last, me = coachOf(g, 'home').toLowerCase() === String(name).toLowerCase() ? 'home' : 'away', my = +g[me + 'Score'], th = +g[(me === 'home' ? 'away' : 'home') + 'Score'];
      return `<tr><td><b>${esc(r.name === 'Rivalry' ? 'Rivalry game' : r.name)}</b></td><td>${chip(r.opp, { abbr: innerWidth < 640, rank: false, season: g.season })}</td><td class="num"><b class="${r.w > r.l ? 'win' : r.w < r.l ? 'loss' : ''}">${r.w}-${r.l}</b></td><td class="num hide-sm"><a href="#game/${esc(g.id)}" class="${my > th ? 'win' : 'loss'}">${my > th ? 'W' : 'L'} ${my}-${th}</a> <span class="muted small">S${seasonNum(g.season)}</span></td></tr>`; }).join('')}</table></div></div>`;
    // Sportsbook: its own section, by season.
    if (u) {
      const bs = [...new Set(D.wagers.filter(w => w.uid === u.id).map(w => w.season))].sort((a, b) => b - a).map(se => {
        const b = bankroll(u.id, se), mine = D.wagers.filter(w => w.uid === u.id && w.season === se);
        const best = mine.filter(w => (w.status === 'won' || w.status === 'cashed') && w.payout > 0).sort((a, b) => b.payout - a.payout)[0];
        return { se, b, best, n: mine.length };
      });
      html += `<h2>Sportsbook</h2><div class="card">${bs.length ? `<div class="tablewrap"><table><tr><th>Season</th><th class="num">Bets</th><th class="num">W-L-P</th><th class="num">Net</th><th class="num hide-xs">ROI</th><th class="num">${bs[0].se === cur ? 'Balance' : 'Final'}</th></tr>
        ${bs.map(({ se, b, n }) => `<tr><td><b>S${seasonNum(se)}</b></td><td class="num">${n}</td><td class="num">${b.w}-${b.l}-${b.p}</td><td class="num ${b.net >= 0 ? 'win' : 'loss'}">${b.net >= 0 ? '+' : ''}${b.net.toLocaleString()}</td><td class="num hide-xs">${b.risked ? Math.round(b.net / b.risked * 100) + '%' : '–'}</td><td class="num"><b>${b.balance.toLocaleString()}</b></td></tr>`).join('')}</table></div>
        ${bs.filter(x => x.best).sort((p, q) => q.best.payout - p.best.payout).slice(0, 1).map(x => `<p class="small" style="margin-bottom:0"><span class="muted">Biggest hit (S${seasonNum(x.se)}):</span> <b>${esc(wagerLabel(x.best))}</b> · +${x.best.payout.toLocaleString()} Crackers <button class="sm ghost" data-slip="${esc(x.best.id)}">🧾</button></p>`).join('')}`
        : '<div class="muted">No bets yet.</div>'}</div>`;
      // Cracker Pass: this season's pass in full, then the level reached in every earlier season.
      const passSe = [...new Set(D.games.map(g => g.season))].filter(se => se < cur && se >= passStart() && artifactPath(u.id, se).acc.n).sort((a, b) => b - a);
      html += `<h2>Cracker Pass</h2><p class="h2sub">Accolades from games and bets unlock each season's artifacts.</p>${artifactCard(u.id, cur, !!auth.profile && auth.profile.id === u.id)}`;
      if (passSe.length) html += `<div class="card"><h3 style="margin-top:0">Past seasons</h3><div class="artlv">${passSe.map(se => { const A = artifactPath(u.id, se), top = A.got[A.got.length - 1];
          return `<div class="artlv-r"><b class="artlv-s">S${seasonNum(se)}</b>${top ? `<span class="art-ics">${A.got.map(x => `<span title="${esc(x.n)}">${x.i}</span>`).join('')}</span><span class="artlv-t"><span><b>Level ${A.got.length}</b> of ${A.set.list.length} · ${esc(top.n)}</span><small>${A.won.toLocaleString()} Pass Crackers from ${A.acc.n} accolade${A.acc.n === 1 ? '' : 's'} · ${esc(A.set.title)}</small></span>` : `<span class="artlv-t muted">🔒 No artifacts unlocked<small>${A.won.toLocaleString()} Pass Crackers</small></span>`}</div>`; }).join('')}</div></div>`;
    }
    return foldSections(html);
  },

  pass() {
    // The season's pass: your own progress first, then where everyone in the league stands.
    const L = D.league, s = L.season, me = auth.profile, set = artifactSet(s);
    let html = me ? artifactCard(me.id, s) : `<section class="card artpath"><div class="ap-head"><div class="ap-hd"><b class="ap-title">${esc(set.title)}</b>${set.tag ? `<span class="ap-tag">${esc(set.tag)}</span>` : ''}<span class="ap-set">Season ${seasonNum(s)} Cracker Pass</span></div></div>
      <div class="ap-row">${set.list.map((x, k) => `<div class="ap-it${k ? '' : ' next'}"><span class="ap-ic" aria-hidden="true">${k ? '🔒' : x.i}</span><span class="ap-nm">${k ? '???' : esc(x.n)}</span><span class="ap-at">${x.at >= 1000 ? x.at / 1000 + 'K' : x.at}</span></div>`).join('')}</div>
      <p class="ap-note"><a href="#account">Log in</a> to earn accolades and unlock artifacts.</p></section>`;
    const ids = new Set([...D.users.filter(u => u.teamId).map(u => u.id), ...D.wagers.filter(w => w.season === s).map(w => w.uid)]);
    const rows = [...ids].map(id => ({ u: D.users.find(x => x.id === id), A: artifactPath(id, s) })).filter(r => r.u && (r.A.won || r.u.teamId)).sort((a, b) => b.A.won - a.A.won || a.u.name.localeCompare(b.u.name));
    html += `<h2>Pass Leaders</h2><p class="h2sub">Everyone's pass this season. Tap a coach for their accolades.</p><div class="card"><div class="passlb">${rows.map((r, i) => { const top = r.A.got[r.A.got.length - 1];
      // One badge (the newest artifact, with the level on it) and a bar toward the next one, so a row stays the
      // same size however many artifacts a coach has unlocked. The full collection is on the coach's page.
      const lv = r.A.got.length, from = top ? top.at : 0, pct = r.A.next ? Math.max(0, Math.min(100, Math.round((r.A.won - from) / Math.max(1, r.A.next.at - from) * 100))) : 100;
      return `<a class="plb-r${me && me.id === r.u.id ? ' me' : ''}" href="${r.u.teamId ? '#coach/' + esc(slug(r.u.name)) : '#pass'}"><b class="plb-n">${i + 1}</b><span class="plb-b${top ? '' : ' none'}" title="${top ? esc(`Level ${lv}: ${top.n}`) : 'No artifacts yet'}">${top ? top.i : ''}${lv ? `<i>${lv}</i>` : ''}</span><span class="plb-t"><b>${esc(r.u.name)}</b><small>${top ? esc(top.n) : 'No artifacts yet'} · ${r.A.acc.n} accolade${r.A.acc.n === 1 ? '' : 's'}</small><span class="plb-bar" title="${r.A.next ? `${r.A.toNext.toLocaleString()} to ${esc(r.A.next.n)}` : 'Every artifact unlocked'}"><span style="width:${pct}%"></span></span></span><b class="plb-v">${r.A.won.toLocaleString()}</b></a>`; }).join('') || '<p class="muted">No accolades yet this season.</p>'}</div></div>`;
    return html;
  },
  mybets() {
    const L = D.league, s = S(), me = auth.profile;
    const open = L.bettingOpen && L.phase !== PHASES.PRE && (L.phase !== PHASES.POST || D.games.some(g => g.season === L.season && g.type === 'bowl' && !played(g) && g.lines));
    let html = '';
    if (!me) return html + `<div class="card empty"><a href="#account">Log in</a> to see your bets.</div>`;
    const bk = bankroll(me.id);
    html += bankStrip(me, s, bk) + artifactStrip(me.id, s) + `<h2>Season ${seasonNum()} Bets</h2><p class="h2sub">${open ? 'Open bets can be cashed out early from here when the cash-out shows.' : 'Every bet you made this season.'}</p>`;
    if (bk.bonuses?.length) html += `<div class="card small" style="margin:-4px 0 10px"><b>🎁 Cracker bonuses</b> <span class="muted">(in your balance, not your Net)</span><ul class="clean" style="margin:6px 0 0">${bk.bonuses.map(x => `<li><b class="win">+${Math.round(+x.amt).toLocaleString()}</b> ${esc(x.why || 'Bonus')}${x.to === 'all' ? ' <span class="muted">(everyone)</span>' : ''}</li>`).join('')}</ul></div>`;
    if (bk.relief) html += `<p class="muted small" style="margin:-4px 0 10px">🪙 Your balance includes ${bk.relief} relief Crackers (${bk.reliefN} advance${bk.reliefN === 1 ? '' : 's'}). Relief isn't winnings, so it's not in your Net.</p>`;
    return html + myWagersHtml(me, s, open);
  },
  vote() {
    const L = D.league, s = S(), me = auth.profile, nw = L.week + 1;
    let html = '';
    if (!me) html += `<div class="notice"><a href="#account">Log in</a> with your coach account to vote.</div>`;
    else if (!me.teamId) html += `<div class="notice">Game and Player of the Week votes are for league coaches. As a spectator you can still bet the winner, boost and all.</div>`;
    const canVote = me && me.teamId;
    // Game of the Week
    const next = D.games.filter(g => g.season === s && g.week === nw && (g.type || 'reg') === 'reg' && isUU(g));   // user vs user only; title/bowl games aren't voted on
    const mine = me && D.gotw.find(v => !v.kind && v.season === s && v.week === nw && v.uid === me.id);
    const tally = gotwTally(s, nw);
    html += `<h2>Game of the Week · ${esc(wkName(nw, s))}</h2>`;
    if (L.phase === PHASES.REG && !next.length && L.week >= L.finalWeek) html += `<div class="card empty">That's the last regular-season week, so Game of the Week voting is done for the season.${D.games.some(g => g.season === s && g.type === 'ccg') ? ' Next week is all about the League Title game.' : ''}</div>`;
    else if (L.phase === PHASES.REG && !next.length) html += `<div class="card empty">No user vs user games are scheduled for ${wkName(nw)}, so there's no Game of the Week vote this time.</div>`;
    else if (L.phase !== PHASES.REG) html += `<div class="card empty">Game of the Week voting opens during the regular season for the following week's games.</div>`;
    else html += `<div class="card"><p class="muted small" style="margin-top:0">Vote during ${esc(weekLabel())} for next week's featured game. The winner shows on the Home page once we advance to ${wkName(nw)}.</p>
      ${next.map(g => `<label class="vote-opt ${mine && mine.gameId === g.id ? 'on' : ''}"><input type="radio" name="gotw" value="${esc(g.id)}" ${mine && mine.gameId === g.id ? 'checked' : ''} ${canVote ? '' : 'disabled'}>
        <span style="flex:1">${chip(g.away)} @ ${chip(g.home)} ${gameTags(g)}</span><span class="muted small">${tally.counts[g.id] || 0} vote${tally.counts[g.id] === 1 ? '' : 's'}</span></label>`).join('')}
      ${canVote ? `<button data-act="gotw" style="margin-top:8px">${mine ? 'Change vote' : 'Submit vote'}</button>` : ''}</div>`;
    html += potwSection(s, me, canVote);
    const pk = picksSection(s, me, canVote);
    if (picksOpen()) html = html + pk; 
    // Season awards
    const A = L.awards || {};
    html += `<h2 id="awards-ballot">${SN(s)} Awards</h2>`;
    if (!A.open) html += `<div class="card empty">Awards voting opens during conference championship week and closes after bowl season.${D.history.find(h => h.season === s) ? ' <a href="#history/awards">See this season\'s winners →</a>' : ''}</div>`;
    else {
      const ballot = D.ballots.find(b => b.season === s && b.uid === me?.id) || { picks: {} }, P = ballot.picks || {}, dis = canVote ? '' : 'disabled';
      const confTeams = leagueTeams().slice().sort((x, y) => x.name.localeCompare(y.name));
      const teamSel = (key, v, ph) => `<select data-aw="${key}" data-awf="team" ${dis} aria-label="${esc(ph)}"><option value="">${esc(ph)}</option>${confTeams.map(t => `<option value="${esc(t.id)}" ${v === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select>`;
      const games = awardGames(s), coaches = awardCoaches();
      const field = d => {
        const v = P[d.key];
        if (d.type === 'player') {
          const typed = `<input data-aw="${d.key}" data-awf="name" value="${esc(v?.name || '')}" placeholder="Player name" autocomplete="off" maxlength="40" ${dis} aria-label="${esc(d.label)} player name">${teamSel(d.key, v?.team || '', 'Team')}`;
          // The season's rating leaders for this award as quick picks (MVP: everyone; OPOY: offense; DPOY: defense),
          // with "Someone else" for a player who wasn't rated. Either way the ballot saves a name and a team.
          const cands = awardCands(s, d.key).filter(c => confTeams.some(t => t.id === c.tid));
          if (!cands.length) return `<div class="awrow">${typed}</div>`;
          const hit = v?.name ? cands.find(c => c.tid === v.team && sameName(c.name, v.name)) : null, other = !!v?.name && !hit;
          return `<div class="aw-pl"><select data-awpick="${d.key}" ${dis} aria-label="${esc(d.label)}"><option value="">Pick a player</option><optgroup label="Highest rated this season">${cands.map(c => `<option value="${esc(c.tid + '|' + c.name)}"${hit === c ? ' selected' : ''}>${esc(shortName(c.name))} (${esc(team(c.tid).abbr || team(c.tid).name)}${c.pos ? ' ' + esc(c.pos) : ''}) · ${fmtRate(c.avg)} avg, ${c.games} gm</option>`).join('')}</optgroup><optgroup label="Not listed"><option value="__other"${other ? ' selected' : ''}>Someone else (type the name)</option></optgroup></select>
            <div class="awrow aw-other"${other ? '' : ' hidden'}>${typed}</div></div>`;
        }
        if (d.type === 'team') return teamSel(d.key, v || '', 'Pick a team');
        if (d.type === 'game') return `<select data-aw="${d.key}" ${dis} aria-label="${esc(d.label)}"><option value="">Pick a game</option>${games.map(g => `<option value="${esc(g.id)}" ${v === g.id ? 'selected' : ''}>${esc(awardGameLabel(g))}</option>`).join('')}</select>`;
        return `<select data-aw="${d.key}" ${dis} aria-label="${esc(d.label)}"><option value="">Pick a coach</option>${coaches.map(c => `<option ${v === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`;
      };
      html += `<div class="card awballot"><p class="muted small" style="margin-top:0">For the player awards, pick from the season's highest-rated players (by their broadcast ratings) or choose “Someone else” and type the name and team; pick from the lists for the rest. Skip any you're not sure about. You can change your ballot until voting closes after bowl season.</p>
        ${AWARD_DEFS.map(d => `<div class="awcat"><h3>${d.key === 'coty' ? '🏅 ' : ''}${esc(d.label)}</h3>${field(d)}</div>`).join('')}
        ${canVote ? `<button data-act="ballot" style="margin-top:12px">${ballot.id ? 'Update ballot' : 'Submit ballot'}</button>` : ''} <span id="bmsg" class="muted"></span></div>`;
    }
    if (!picksOpen()) html += pk;
    return html;
  },



  history(sec) {
    // Coaching Carousel: where every coach was each season, with their record.
    const carousel = C => {
      const seas = [...new Set(D.games.filter(played).map(g => g.season))].sort((a, b) => a - b); if (!seas.length) return '';
      const rows = C.map(c => ({ c, by: Object.fromEntries(coachSeasons(c.name).map(x => [x.season, x])) }));
      return `<h2>Coaching Carousel</h2><p class="h2sub">Where every coach has been, season by season.</p><div class="card"><div class="tablewrap"><table class="carousel"><tr><th>Coach</th>${seas.map(s => `<th class="num">S${seasonNum(s)}</th>`).join('')}</tr>
        ${rows.map(({ c, by }) => `<tr><td><a href="#coach/${slug(c.name)}">${esc(c.name)}</a></td>${seas.map(s => { const x = by[s]; return `<td class="num">${x ? `${x.teams.map(id => `<a class="ctm" href="#team/${esc(id)}${s === D.league.season ? '' : '/' + s}"><i class="sw" style="background:${esc(teamColor(team(id)))}"></i>${esc(team(id).abbr || team(id).name)}</a>`).join(' ')}<div class="small"><b>${x.w}-${x.l}</b>${x.finish === 'champ' ? ' 🏆' : (() => { const P = seasonPlaces(s), p = P.places[c.name.toLowerCase()]; return p ? ` <span class="muted">· ${ordinal(p)}</span>` : ''; })()}</div>` : '<span class="muted">–</span>'}</td>`; }).join('')}</tr>`).join('')}
      </table></div><p class="muted small" style="margin-bottom:0">Team, record and finish each season (🏆 = league champion; the current season shows the order so far). Finish after the title game is by regular-season record, then head-to-head, then point differential.</p></div>`;
    };
    // The title game counts as soon as it's final: this season's champion shows here before the season is finalized.
    const H = withLiveChamp().sort((a, b) => b.season - a.season), C = Object.values(coachStats()).sort((a, b) => b.titles - a.titles || (b.w / Math.max(1, b.w + b.l)) - (a.w / Math.max(1, a.w + a.l)));
    const champRow = h => {
      if (tiered(h.season) && h.champTeam) return tieredChampRow(h);
      const g = D.games.find(x => x.season === h.season && x.type === 'ccg' && played(x));
      if (!h.champTeam) return `<div class="champrow"><div class="cr-yr"><b>S${seasonNum(h.season)}</b></div><div class="cr-body"><b>${esc(h.summary || '')}</b>${h.notes ? `<small>${esc(h.notes)}</small>` : ''}</div></div>`;
      const W = team(h.champTeam), Lt = h.runnerTeam ? team(h.runnerTeam) : null;
      const side = (t, sc, win) => `<div class="cr-team${win ? ' win' : ''}">${teamPlate(t)}<span class="cr-nm">${esc(t.name)}</span><b class="cr-sc">${sc ?? ''}</b></div>`;
      const inner = `<div class="cr-yr"><b>S${seasonNum(h.season)}</b></div><div class="cr-body">${side(W, h.champScore, true)}${Lt ? side(Lt, h.runnerScore, false) : ''}
        <div class="cr-coach">🏆 ${h.champCoach && h.champCoach !== 'CPU' ? `Coach <b>${esc(h.champCoach)}</b>` : 'CPU'}${h.runnerCoach ? ` over ${esc(h.runnerCoach)}` : ''}</div>${h.notes ? `<small>${esc(h.notes)}</small>` : ''}</div>${g ? '<span class="go" aria-hidden="true">›</span>' : ''}`;
      return g ? `<a class="champrow" href="#game/${esc(g.id)}" style="--wc:${esc(teamColor(W))}">${inner}</a>` : `<div class="champrow" style="--wc:${esc(teamColor(W))}">${inner}</div>`;
    };
    // One section at a time (the page used to be one very long scroll), each with its own link: #history/records etc.
    const SECS = [['teams', 'Teams'], ['champs', 'Champions'], ['records', 'Records'], ['awards', 'Awards'], ['coaches', 'Coaches']];
    const k = SECS.some(([x]) => x === sec) ? sec : 'teams';
    const nav = `<div class="fchips histnav" role="tablist" aria-label="History sections">${SECS.map(([x, l]) => `<a role="tab" class="fchip${x === k ? ' on' : ''}" href="#history/${x}" aria-selected="${x === k}">${l}</a>`).join('')}</div>`;
    const body = k === 'champs' ? `<h2>League Champions</h2><p class="h2sub">Every League Champion. Through Season 4 it was the League Title game winner (tap for the game); from Season 5 it's the coach who goes furthest in the playoff, with each season's Tier Champions.</p><div class="champlist">${H.length ? H.map(champRow).join('') : '<div class="card muted">No completed seasons yet.</div>'}</div>${D.league.draft && D.league.draft.status === 'done' ? `<p class="muted small" style="margin-top:12px">Archive: <a href="#draft">${esc(SN(D.league.draft.season))} Team Draft</a>, the restart draft board.</p>` : ''}`
      : k === 'records' ? recordBookHtml() || '<div class="card empty">No records yet.</div>'
      : k === 'awards' ? seasonAwardsCard(H) || '<div class="card empty">No season awards yet.</div>'
      : k === 'coaches' ? coachBoard() + carousel(C)
      : PAGES.teamsGrid();
    return nav + body;
  },

  postseason() { return postseasonPage(); },
  draft() { return draftPage(); },
  rules() {
    const L = D.league, newBook = tiered(L.season) || (Array.isArray(L.rulebook) && L.rulebook.length);
    return (newBook ? rulebookHtml() : `<h2>League Rules</h2><p class="h2sub">How the dynasty is set up and run.</p><div class="card"><ul class="clean">${((L.rules && L.rules.length) ? L.rules : DEFAULT_RULES).map(r => `<li>${esc(r)}</li>`).join('') || '<li class="muted">No rules posted.</li>'}</ul></div>`) + `
      <h2>How Betting Works</h2><p class="h2sub">Crackers, lines, locks and the house rules.</p><div class="card"><ul class="clean"><li>Every linked coach starts each season with ${START_CREDITS.toLocaleString()} Crackers. Crackers don't carry over.</li>
      <li>Busted? If you're at 0 Crackers with nothing in play when the league advances, you get ${RELIEF}. It doesn't stack and it doesn't count as winnings.</li>
      <li>Lines are posted for every upcoming game${tiered(L.season) ? ' between two coaches (CPU games are never on the board)' : ''}, so you can bet future weeks early. Every bet pays the listed +/− odds. Spread and total payouts move around −110 based on the model's edge on the line, key numbers (3, 7, 10, 14) and each team's recent form.</li>
${tiered(L.season) ? `      <li><b>User Game Win Totals.</b> Over/under on how many regular-season games each coach wins against other coaches: conference games, coach rivals and the Cracker Clash Series. CPU games and the postseason don't count. A coach's total comes off the board while one of his user games is locked, and it settles as soon as it's decided.</li>
` : ''}      <li>Each advance re-rates every team from the results, so lines for all later weeks move. Your bet keeps the line it was placed at.</li>
      <li>A game locks once the commissioner enters its score or locks betting.</li>
      <li><b>No betting on yourself.</b> Coaches can't bet on their own games (spread, moneyline or total, alone or in a parlay), their own team's win total, or their own team's title odds. Bets placed before this rule stand.</li>
      <li><b>Parlays:</b> 2–${MAX_LEGS} picks, every one has to hit, and the odds multiply. A push or a canceled game drops out and the rest still pays. Per game: one side (spread or moneyline) plus the game total, or a team total by itself. Once more than half the legs have won you can cash out for your stake plus ${Math.round(CASHOUT_SHARE * 100)}% of what the winning legs would pay.</li>
      <li><b>Profit boosts:</b> +${Math.round((GOTW_BOOST - 1) * 100)}% on the Game of the Week, +${Math.round((OPENER_BOOST - 1) * 100)}% on moneylines for every Week 0 game and +${Math.round((CCG_BOOST - 1) * 100)}% on ${tiered(L.season) ? `user vs user conference title and playoff games, +${Math.round((CCS_BOOST - 1) * 100)}% on Cracker Clash Series games and +${Math.round((RV_BOOST - 1) * 100)}% on user vs user rivalry games` : 'the League Title game'} (single bets, or parlays made only of that game's lines). ${promoOn() ? `<b>${esc(promoOn().name)}:</b> +${boostPct(promoOn().mult)}% on every game bet and all-game parlay through ${esc(promoLast(promoOn()))}. ` : ''}Boosts don't stack: the biggest one that applies is used.</li>
      <li><b>Challenges:</b> a coach can put Crackers on his own game against the other coach. Both stakes are held once it's accepted, and whoever wins the game takes them.</li>
      <li><b>Cracker Pass:</b> accolades (wins, upsets, winning bets, parlays and more) add Crackers to your balance and to the season's pass, which unlocks artifacts as it fills. <a href="#pass">See the pass →</a></li></ul></div>
      <h2>Voting &amp; Player Ratings</h2><p class="h2sub">Game of the Week, Player of the Week and where the ratings come from.</p><div class="card"><ul class="clean">
      <li><b>Player ratings:</b> an AI watches each user-vs-user broadcast and rates the players who stood out from 1.0 to 10.0. Only the rating is shown (no stats, scores or write-ups), and the commissioner checks the names and ratings before they're published on the game page.</li>
      <li><b>Rosters:</b> each coach can confirm his players' names, positions and jersey numbers on his team's roster page (it shows up on his to-do list when the AI finds new players). The AI uses them from then on. Coaches can't change ratings.</li>
      <li><b>Game of the Week:</b> coaches vote during the week before it's played. It gets a +${Math.round((GOTW_BOOST - 1) * 100)}% betting boost.</li>
      <li><b>Player of the Week:</b> each week, coaches vote on the week before: the top-rated player from each team that played that week (Week 1's players are voted on during Week 2). The ballot fills in as the ratings are published. Voting closes when the league advances; most votes wins (a tie goes to the higher rating), and the winner's coach earns the ⚡ Player of the Week accolade. <a href="#vote">Go vote →</a></li></ul></div>
      ${(L.links || []).length ? `<h2>Links</h2><div class="card"><ul class="clean">${L.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a></li>`).join('')}</ul></div>` : ''}`;
  },

  account() {
    if (auth.user) {
      const p = auth.profile;
      return `<h2>My Account</h2><div class="card"><p>Signed in as <b>${esc(p?.name || auth.user.email)}</b>${p?.teamId ? ' · ' + chip(p.teamId) : ''}${p?.role === 'commish' ? ' · <span class="tag gold">Commissioner</span>' : ''}</p>
        ${p && !p.teamId ? `<div class="notice">You're a <b>spectator</b>: you can follow everything and bet with ${START_CREDITS.toLocaleString()} Crackers a season. If you join the league, the commissioner will link your account to your team.</div>` : ''}<button class="ghost" data-act="logout">Log out</button></div>${pushCard()}`;
    }
    const m = UI.acct;
    return `<h2>Log In</h2><div class="card" style="max-width:440px">${DEMO ? '<div class="notice">Demo mode: any email works. Password <b>coach</b> logs in as a regular coach; anything else logs in as the commissioner.</div>' : ''}
      <div class="seg" style="margin-bottom:8px"><button data-acct="login" class="${m === 'login' ? 'on' : ''}">Log in</button><button data-acct="signup" class="${m === 'signup' ? 'on' : ''}">Create account</button><button data-acct="reset" class="${m === 'reset' ? 'on' : ''}">Forgot password</button></div>
      <form id="acctForm">${m === 'signup' ? '<label>Coach name (how you appear in the league)</label><input name="name" required style="width:100%">' : ''}
        <label>Email</label><input name="email" type="email" required style="width:100%" autocomplete="email">
        ${m !== 'reset' ? `<label>Password</label><input name="pw" type="password" required minlength="6" style="width:100%" autocomplete="${m === 'signup' ? 'new-password' : 'current-password'}">` : ''}
        <div style="margin-top:12px"><button type="submit">${m === 'login' ? 'Log in' : m === 'signup' ? 'Create account' : 'Send reset email'}</button> <span class="muted" id="amsg">${esc(UI.msg)}</span></div></form>
      ${m === 'signup' ? '<p class="muted small">After you sign up, the commissioner links your account to your team. Then you can bet and vote.</p>' : ''}</div>`;
  }
};

/* ---------- betting rows + slip ---------- */
// Bankroll strip at the top of the Sportsbook and My Bets: what you can bet, what's riding, how the season is going.
// ---------- Cracker Pass (My Bets, Sportsbook, coach pages, leaderboard) ----------
// Full pass: every artifact for the season in order, lit once unlocked, progress toward the next, the accolades
// earned so far, and what every accolade pays.
function accWhere(a) {
  if (!a.ref) return a.note ? esc(a.note) : '';
  const g = D.games.find(x => x.id === a.ref);
  if (g) return `<a href="#game/${esc(g.id)}">${esc(g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'Playoff') : g.type === 'bowl' ? (g.note || 'Bowl') : wkShort(g.week, g.season))} · ${esc(team(g.away).abbr)} ${g.awayScore}–${g.homeScore} ${esc(team(g.home).abbr)}</a>${a.note ? ' · ' + esc(a.note) : ''}`;
  const w = D.wagers.find(x => x.id === a.ref); return w ? esc(wagerLabel(w)) : '';
}
function artifactCard(uid, s = D.league.season, own = true) {
  const A = artifactPath(uid, s), last = A.got[A.got.length - 1], prev = last ? last.at : 0;
  const pct = A.next ? Math.round((A.won - prev) / (A.next.at - prev) * 100) : 100, coach = !!(D.users.find(u => u.id === uid) || {}).teamId;
  const byK = {}; A.acc.list.forEach(a => { (byK[a.k] = byK[a.k] || { a, n: 0, v: 0 }); byK[a.k].n++; byK[a.k].v += a.v; });
  const recent = A.acc.list.slice().reverse().slice(0, 12);
  return `<section class="card artpath"><div class="ap-head"><div class="ap-hd"><b class="ap-title">${esc(A.set.title)}</b>${A.set.tag ? `<span class="ap-tag">${esc(A.set.tag)}</span>` : ''}<span class="ap-set">Season ${seasonNum(s)} Cracker Pass</span></div>
      <div class="ap-won"><b>${A.won.toLocaleString()}</b><small>Pass Crackers</small></div></div>
    <div class="ap-row">${A.set.list.map(x => { const on = A.won >= x.at, nx = A.next === x;
      return `<div class="ap-it${on ? ' on' : ''}${nx ? ' next' : ''}" title="${esc(x.n)}${x.d ? ' — ' + esc(x.d) : ''}: ${x.at.toLocaleString()} Pass Crackers"><span class="ap-ic" aria-hidden="true">${on || nx ? x.i : '🔒'}</span><span class="ap-nm">${on || nx ? esc(x.n) : '???'}</span><span class="ap-at">${x.at >= 1000 ? x.at / 1000 + 'K' : x.at}</span></div>`; }).join('')}</div>
    <div class="ap-bar" aria-hidden="true"><i style="width:${pct}%"></i></div>
    <p class="ap-note">${A.next ? `${own ? 'Earn' : 'Needs'} <b>${A.toNext.toLocaleString()}</b> more to unlock <b>${esc(A.next.i)} ${esc(A.next.n)}</b>.` : `🏆 Every artifact unlocked this season.`} <span class="muted">Accolades fill the pass and add the same Crackers to ${own ? 'your' : 'the'} balance. Losing bets never take pass progress away.</span></p>
    ${A.acc.n ? `<details class="ap-acc"${own ? '' : ' open'}><summary><b>${A.acc.n} accolade${A.acc.n === 1 ? '' : 's'}</b> <span class="muted">· +${A.won.toLocaleString()} Crackers</span></summary>
      <div class="acc-sum">${Object.values(byK).sort((x, y) => y.v - x.v).map(x => `<span class="acc-chip">${x.a.i} ${esc(x.a.n)}${x.n > 1 ? ` ×${x.n}` : ''} <b>+${x.v.toLocaleString()}</b></span>`).join('')}</div>
      <div class="acc-list">${recent.map(a => `<div class="acc-it"><span class="acc-ic" aria-hidden="true">${a.i}</span><span class="acc-t"><b>${esc(a.n)}</b><small>${accWhere(a)}</small></span><b class="acc-v">+${a.v}</b></div>`).join('')}${A.acc.n > recent.length ? `<p class="muted small" style="margin:4px 0 0">Showing the latest ${recent.length}.</p>` : ''}</div></details>` : ''}
    ${own ? `<details class="ap-acc"><summary><b>How to earn</b> <span class="muted">· every accolade and what it pays</span></summary><div class="acc-how">${ACCOLADES.filter(a => accVal(a.k) && (coach || a.who === 'all')).map(a => `<div class="acc-it"><span class="acc-ic" aria-hidden="true">${a.i}</span><span class="acc-t"><b>${esc(a.n)}</b><small>${esc(a.d)}</small></span><b class="acc-v">+${accVal(a.k)}</b></div>`).join('')}${coach ? '' : '<p class="muted small" style="margin:6px 0 0">Game accolades are for league coaches.</p>'}</div></details>` : ''}</section>`;
}
// Slim version for the Sportsbook: what's next, with a link to the full path.
function artifactStrip(uid, s = D.league.season) {
  const A = artifactPath(uid, s), last = A.got[A.got.length - 1], prev = last ? last.at : 0, pct = A.next ? Math.round((A.won - prev) / (A.next.at - prev) * 100) : 100;
  return `<a class="card artstrip" href="#pass"><span class="as-ics">${A.got.length ? A.got.map(x => `<span title="${esc(x.n)}">${x.i}</span>`).join('') : '<span class="muted">🔒</span>'}</span>
    <span class="as-t"><b>${A.next ? `Next artifact: ${esc(A.next.n)}` : 'Cracker Pass complete'}</b><span class="as-bar"><i style="width:${pct}%"></i></span><small>${A.next ? `${A.toNext.toLocaleString()} more Pass Crackers · ${A.got.length} of ${A.set.list.length} unlocked` : `All ${A.set.list.length} artifacts unlocked`}</small></span><span class="go" aria-hidden="true">›</span></a>`;
}
// Unlocked artifacts as a row of icons (coach pages, leaderboard).
const artifactIcons = (uid, s, max = 7) => { const g = artifactPath(uid, s).got; return g.length ? `<span class="art-ics" title="${esc(g.map(x => x.n).join(', '))}">${g.slice(-max).map(x => x.i).join('')}</span>` : ''; };
// Pop-up the first time this device sees a new artifact unlocked for the signed-in coach.
function artifactPopup() {
  const me = auth.profile, L = D.league; if (!me || !D.wagers.length || $('#modal').innerHTML.trim()) return;
  const A = artifactPath(me.id, L.season), k = `oecArt_${me.id}_${L.season}`;
  let seen = 0; try { seen = +(localStorage.getItem(k) || 0); } catch (e) { }
  if (A.got.length <= seen) return;
  try { localStorage.setItem(k, String(A.got.length)); } catch (e) { }
  const fresh = A.got.slice(seen), top = fresh[fresh.length - 1];
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card artpop"><h2>Artifact unlocked</h2>
    <div class="artpop-ic" aria-hidden="true">${top.i}</div><div class="artpop-nm">${esc(top.n)}</div>${top.d ? `<p style="text-align:center;margin:2px 0 0;font-style:italic">${esc(top.d)}</p>` : ''}
    <p class="muted" style="text-align:center;margin:4px 0 10px">${top.at.toLocaleString()} Pass Crackers · ${esc(A.set.title)}${fresh.length > 1 ? `<br>Also unlocked: ${fresh.slice(0, -1).map(x => `${x.i} ${esc(x.n)}`).join(', ')}` : ''}</p>
    ${A.next ? `<p style="text-align:center;margin:0 0 12px">Next up: <b>${esc(A.next.n)}</b> at ${A.next.at.toLocaleString()}</p>` : '<p style="text-align:center;margin:0 0 12px">🏆 That\'s every artifact this season.</p>'}
    <div class="row" style="justify-content:center"><button class="gold" data-close="1">Nice</button><a class="btn ghost" href="#pass" data-close="1">See my pass →</a></div></div></div>`;
}
function bankStrip(me, s, bk = bankroll(me.id)) {
  const nOpen = D.wagers.filter(w => w.uid === me.id && w.season === s && w.status === 'open' && !w.deleted).length;
  const onMine = (location.hash.slice(1) || '').split('/')[0] === 'mybets';
  return `<div class="bankstrip card">
    <div class="bk"><span><i class="bk-long">Crackers </i>to bet</span><b><i class="ccoin" aria-hidden="true"></i>${bk.balance.toLocaleString()}</b><small>${bk.acc ? `+${bk.acc.toLocaleString()} from accolades` : `${(START_CREDITS + (bk.relief || 0)).toLocaleString()} to start`}</small></div>
    <${onMine ? 'div' : 'a href="#mybets"'} class="bk"><span>Open bets</span><b>${nOpen}</b><small>${bk.open ? bk.open.toLocaleString() + ' riding' : 'nothing riding'}${onMine ? '' : ' ›'}</small></${onMine ? 'div' : 'a'}>
    <div class="bk"><span>Season profit</span><b class="${bk.net > 0 ? 'win' : bk.net < 0 ? 'loss' : ''}">${bk.net > 0 ? '+' : ''}${bk.net.toLocaleString()}</b><small>${bk.w}-${bk.l}${bk.p ? '-' + bk.p : ''} record</small></div></div>`;
}
function betRows(g) {
  const l = lineOf(g); if (!l) return '';
  const a = team(g.away), h = team(g.home), p = winPct(g, l);
  const own = ownGame(g);
  const isG = gotwGameId() === g.id, champ = g.type === 'ccg', op = isOpener(g);
  // A price tile: the label on top (team + line, or O/U number) and the price under it. Your own game shows the
  // prices but they can't be tapped.
  const b = (market, pick, top, odds, extra = '') => own ? `<span class="pick tile off${extra}"><span>${top}</span><b>${fmtOdds(odds)}</b></span>`
    : `<button class="pick tile${extra}${UI.mode === 'parlay' && UI.legs.some(x => x.gameId === g.id && x.market === market && x.pick === pick && !x.alt) ? ' sel' : ''}" data-bet="${esc(g.id)}|${market}|${pick}"><span>${top}</span><b>${fmtOdds(odds)}</b></button>`;
  const mlx = op ? ' boost' : '';
  const strip = [];
  if (own) strip.push('<span class="bugtag mine">YOUR GAME · NO BETTING</span>');
  if (op && !isG) strip.push(`<span class="bugtag gold">🏈 WEEK 0 · +${boostPct(withPromo(OPENER_BOOST))}% ML BOOST</span>`);
  else if (isG) strip.push(`<span class="bugtag gold">★ GAME OF THE WEEK · +${boostPct(withPromo(GOTW_BOOST))}% PROFIT BOOST</span>`);
  else if (champ) strip.push(`<span class="bugtag gold">${esc(champRibbon().toUpperCase())}${played(g) ? '' : ` · +${boostPct(withPromo(CCG_BOOST))}% PROFIT BOOST`}</span>`);
  else if (tiered(g.season) && (g.type === 'cct' || g.type === 'cfp') && isUU(g)) strip.push(`<span class="bugtag gold">${esc(postName(g).toUpperCase())}${played(g) ? '' : ` · +${boostPct(withPromo(CCG_BOOST))}% PROFIT BOOST`}</span>`);
  else if (g.ccs && isUU(g)) strip.push(`<span class="bugtag gold">CRACKER CLASH SERIES${played(g) ? '' : ` · +${boostPct(withPromo(CCS_BOOST))}% PROFIT BOOST`}</span>`);
  else if (rivalryOf(g) && isUU(g) && !played(g)) strip.push(`<span class="bugtag gold">RIVALRY GAME · +${boostPct(withPromo(RV_BOOST))}% PROFIT BOOST</span>`);
  if (g.type === 'bowl') strip.push(`<span class="bugtag">${esc((g.note || 'Bowl Season').toUpperCase())}</span>`);
  // A tag the gold strip already says (Clash, rivalry) isn't repeated under it.
  const said = strip.join(' ');
  const tags = gameTags(g).replace(/<span class="h2h ccstag"[^>]*>[^<]*<\/span>/, m => said.includes('CRACKER CLASH') ? '' : m).replace(/<span class="h2h rvtag"[^>]*>[^<]*<\/span>/, m => said.includes('RIVALRY GAME') ? '' : m);
  const row = (t, side) => { const rk = rankOf(t.id, g.season, g.week), c = isUserTeam(t) ? t.coach : 'CPU';
    return `<div class="bgrow">${sideLbl(g, side)}${teamPlate(t)}<span class="bugteam"><b>${rk ? `<span class="rk">#${rk}</span> ` : ''}${esc(t.name)}</b><span>${c && c !== 'CPU' ? 'Coach ' + esc(c) : 'CPU'}</span></span>${p ? `<span class="bgpct"><b>${side === 'home' ? p.h : p.a}%</b><small>to win</small></span>` : ''}</div>`; };
  const ko = kickoffOf(g);
  const ttOn = UI.tt && g.id in UI.tt ? UI.tt[g.id] : wideScreen() || UI.legs.some(x => x.gameId === g.id && (x.market === 'tth' || x.market === 'tta'));
  return `<div class="bgame card${isG || champ || op ? ' feat' : ''}${own ? ' own' : ''}">
    ${strip.length || tags ? `<div class="bugstrip">${strip.join('')}${tags}</div>` : ''}
    <a class="bghead" href="#game/${esc(g.id)}">${row(a, 'away')}${row(h, 'home')}</a>
    ${p ? `<div class="bugbar" style="background:${esc(teamColor(h))}"><i style="width:${p.a}%;background:${esc(teamColor(a))}"></i></div>` : ''}
    <div class="bgmk">
      <div class="bgcol">${l.alt && !own ? (() => { const al = UI.mode === 'parlay' && UI.legs.find(x => x.alt && x.gameId === g.id); return `<span class="bgh bgh-alt">${al ? '' : '<span>Spread</span>'}<button class="altbtn${al ? ' on' : ''}" data-alt="${esc(g.id)}" aria-label="Alternate spreads${al ? ': ' + esc((al.pick === 'home' ? h : a).abbr) + ' ' + fmtLine(al.pick === 'home' ? al.line : -al.line) + ' in your parlay' : ''}">${al ? esc((al.pick === 'home' ? h : a).abbr) + ' ' + fmtLine(al.pick === 'home' ? al.line : -al.line) : 'Alt'}</button></span>`; })() : '<span class="bgh">Spread</span>'}${b('spread', 'away', esc(a.abbr) + ' ' + fmtLine(-l.spread), juiceOf(l, 'spread', 'away'))}${b('spread', 'home', esc(h.abbr) + ' ' + fmtLine(l.spread), juiceOf(l, 'spread', 'home'))}</div>
      <div class="bgcol"><span class="bgh">Moneyline${op ? ' <i class="bgboost">+' + boostPct(withPromo(OPENER_BOOST)) + '%</i>' : ''}</span>${b('ml', 'away', esc(a.abbr), l.mlAway, mlx)}${b('ml', 'home', esc(h.abbr), l.mlHome, mlx)}</div>
      <div class="bgcol"><span class="bgh">Total</span>${b('total', 'over', 'Over ' + l.total, juiceOf(l, 'total', 'over'))}${b('total', 'under', 'Under ' + l.total, juiceOf(l, 'total', 'under'))}</div>
    </div>
    ${l.ttHome != null ? (ttOn ? `<div class="bgtt">${[['tta', a, l.ttAway], ['tth', h, l.ttHome]].map(([m, t, v]) => `<div class="bgttrow"><span class="bgh">${esc(t.abbr)} team total</span>${b(m, 'over', 'O ' + v, juiceOf(l, m, 'over'))}${b(m, 'under', 'U ' + v, juiceOf(l, m, 'under'))}</div>`).join('')}</div>` : '') : ''}
    <div class="bugfoot"><span>${ko ? '🕗 ' + esc(fmtKick(ko, true)) : 'Kickoff not set'}${g.lines ? '' : ' · projected'}</span>${l.ttHome != null ? `<button class="bgtt-tog" data-tt="${esc(g.id)}" aria-expanded="${ttOn}">Team totals <span aria-hidden="true">${ttOn ? '▴' : '▾'}</span></button>` : ''}<a class="bugopen" href="#game/${esc(g.id)}">Preview ›</a></div></div>`;
}
function myWagersHtml(me, s, open) {
    let myW = '';
    if (me) {
      const all = D.wagers.filter(w => w.uid === me.id && w.season === s && !w.deleted).sort((a, b) => b.week - a.week || (b.ts || 0) - (a.ts || 0));
      // Filter chips: All / Open / Won / Lost / Cashed out / Push (pushes and voids together). Empty groups are hidden.
      const grp = w => w.status === 'void' ? 'push' : w.status;
      const FL = [['all', 'All'], ['open', 'Open'], ['won', 'Won'], ['lost', 'Lost'], ['cashed', 'Cashed out'], ['push', 'Push / void']];
      const cnt = k => k === 'all' ? all.length : all.filter(w => grp(w) === k).length;
      const cur = FL.some(([k]) => k === UI.betFilter) && cnt(UI.betFilter) ? UI.betFilter : 'all';
      const mine = cur === 'all' ? all : all.filter(w => grp(w) === cur);
      myW += all.length ? `<div class="bfilters">${FL.filter(([k]) => cnt(k)).map(([k, l]) => `<button class="bfilter${k === cur ? ' on' : ''}" data-bfilter="${k}">${l} <span>${cnt(k)}</span></button>`).join('')}</div>` : '';
      // One block per wager: the bet gets the full width; stake, time, result and buttons sit underneath.
      const whenOf = (w, g) => w.market === 'future' ? 'Title' : w.market === 'tierfut' ? 'Tier title' : w.market === 'wins' ? winsLabel(w.season) : w.market === 'parlay' ? 'Parlay' : g ? gWeek(g) : wkName(w.week, w.season);
      const resOf = w => w.status === 'open' ? `Open · to win ${winProfit(w).toLocaleString()}` : w.status === 'cashed' ? `Cashed out +${(w.payout || 0).toLocaleString()}` : (w.status === 'void' ? 'Void · refunded' : w.status === 'won' ? 'Won' : w.status === 'lost' ? 'Lost' : 'Push') + (w.payout ? ' ' + (w.payout > 0 ? '+' : '') + w.payout.toLocaleString() : '');
      myW += `<div class="card">${mine.length ? `<div class="wlist">${mine.map(w => { const g = D.games.find(x => x.id === w.gameId); const canCancel = w.status === 'open' && w.market !== 'parlay' && (w.market === 'future' || w.market === 'wins' || w.market === 'tierfut' ? futuresOpen() && !(w.market === 'future' && titleOut(w.season).has(w.pick)) : open && g && !played(g));
          return `<div class="wager"><div class="wtop"><div class="wlbl">${esc(wagerLabel(w))}${boostTag(w)}</div><span class="pill ${w.status}">${resOf(w)}</span></div>${legsHtml(w)}
            <div class="wbot"><span class="wmeta"><b>${w.stake.toLocaleString()}</b> staked · ${whenOf(w, g)} · ${fmtTime(w.ts)}</span><span class="wact"><button class="sm ghost" data-slip="${esc(w.id)}" title="Bet slip image" aria-label="Bet slip image">🧾</button>${canCancel ? `<button class="sm ghost" data-cancel="${esc(w.id)}">Cancel</button>` : ''}${(() => { const co = cashOutValue(w); return co ? `<button class="sm gold" data-cashout="${esc(w.id)}">Cash out ${co.total.toLocaleString()}</button>` : ''; })()}</span></div></div>`; }).join('')}</div>` : '<div class="muted">No wagers yet this season.</div>'}</div>`;
    }
    return myW;
}
function futuresSection() {
  const L = D.league, n = seasonNum();
  const board = futuresBoard();
  let h = '';
  if (!board.length) return `<h2>Season ${n} League Champion</h2>` + `<div class="card empty">Futures are open during the regular season. ${L.phase === PHASES.PRE ? 'They open when the season is published.' : 'Betting has closed for this season; open bets settle when the championship is decided.'}</div>`;
  // Closed for the title game: either this device already has the game, or the league says futures are shut.
  const open = champOpen() && futuresPosted(), set = titleSet() || (L.futures && L.futures.season === L.season && L.futures.open === false && L.phase === PHASES.REG);
  const live = board.filter(r => r.odds != null), dead = board.filter(r => r.odds == null);
  const deadLine = (list, label) => list.length ? `<div class="offboard"><span>${label}</span>${list.map(r => chip(r.id, { abbr: true, rank: false })).join('')}</div>` : '';
  h += `<p class="h2sub">Pick the ${tiered(L.season) ? 'league' : esc(L.conference)} champion${board[0].posted ? '' : ' (odds projected until this week\'s lines post)'}. Your odds lock when you bet, it pays when the title game is final, and a team that's eliminated loses right away.</p><div class="card">
    <div class="tablewrap"><table class="compact"><tr><th>Team</th><th class="num">Chance</th><th class="num">Odds</th></tr>
    ${live.map(r => { const t = team(r.id); return `<tr class="${myTeam()?.id === r.id ? 'me' : ''}"><td>${chip(r.id)} <span class="muted small">${isUserTeam(t) ? esc(t.coach) : 'CPU'}</span></td><td class="num">${pctStr(r.p)}</td>
      <td class="num">${open && r.id !== myTeam()?.id ? `<button class="pick${UI.mode === 'parlay' && UI.legs.some(x => x.market === 'future' && x.pick === r.id) ? ' sel' : ''}" data-fut="${esc(r.id)}"><b>${fmtOdds(r.odds)}</b></button>` : `<b>${fmtOdds(r.odds)}</b>`}</td></tr>`; }).join('')}
    </table></div>${deadLine(dead.filter(r => r.out), 'Eliminated')}${deadLine(dead.filter(r => !r.out), 'Off the board')}${open ? '' : set ? `<p class="muted small">🔒 Closed: the title game is set${(() => { const c = D.games.find(g => g.season === L.season && g.type === 'ccg'); return c ? ' (' + esc(team(c.away).abbr || team(c.away).name) + ' vs ' + esc(team(c.home).abbr || team(c.home).name) + ')' : ''; })()}, so bet its moneyline instead. Open bets still pay when it's final.</p>` : futuresOpen() ? '<p class="muted small">Futures odds open once the commissioner posts this week\'s lines.</p>' : '<p class="muted small">Betting is locked right now.</p>'}</div>`;
  const fav = live.slice().sort((x, y) => (y.p || 0) - (x.p || 0))[0];
  const picked = UI.mode === 'parlay' && UI.legs.some(x => x.market === 'future');
  return fold('futures', `<span class="fold-s">Season ${n} </span>League Champion`, fav ? `${esc(team(fav.id).abbr || team(fav.id).name)} ${fmtOdds(fav.odds)} fav` : `${live.length} teams`, h, wideScreen() || picked);
}
// Tier Champion futures (tiered seasons): one market per tier, won by the tier's Tier Champion (always a coach).
function tierFuturesSection() {
  const L = D.league; if (!tiered(L.season)) return '';
  const tiers = tierFuturesBoard(); if (!tiers.length) return '';
  const open = L.bettingOpen && L.phase === PHASES.REG && !(L.tierFutures && L.tierFutures.season === L.season && L.tierFutures.open === false), me = myTeam()?.id;
  const h = `<p class="h2sub">Bet on each tier's Tier Champion: the coach who wins the conference, or the best-finishing coach if a CPU team wins it. It settles when the tier is decided.</p>` + tiers.map(x => `<div class="card"><div class="tierhead"><h3>${esc(x.conf)}</h3></div><div class="tablewrap"><table class="compact"><tr><th>Team</th><th class="num">Chance</th><th class="num">Odds</th></tr>${x.rows.map(r => { const t = team(r.id); return `<tr class="${me === r.id ? 'me' : ''}"><td>${chip(r.id)} <span class="muted small">${esc(t.coach)}</span></td><td class="num">${pctStr(r.p)}</td><td class="num">${open && r.odds != null && r.id !== me ? `<button class="pick" data-tierfut="${esc(x.conf)}|${esc(r.id)}"><b>${fmtOdds(r.odds)}</b></button>` : `<b>${r.odds != null ? fmtOdds(r.odds) : '—'}</b>`}</td></tr>`; }).join('')}</table></div></div>`).join('');
  return fold('tierfut', `<span class="fold-s">Season ${seasonNum()} </span>Tier Champion`, `${tiers.length} tiers`, h, wideScreen());
}
function showTierFutureSlip(v) {
  const me = auth.profile; if (!me) { location.hash = '#account'; return; }
  const [conf, tid] = v.split('|'), x = tierFuturesBoard().find(y => y.conf === conf), r = x && x.rows.find(y => y.id === tid);
  if (!r || r.odds == null) return; if (tid === myTeam()?.id) return alert("You can't bet on your own team's lines.");
  UI.slip = { tierfut: true, conf, pick: tid, odds: r.odds, line: null, market: 'tierfut' };
  slipModal({ title: 'Bet Slip', picks: [UI.slip], stake: 50, place: 'Place bet' });
}
function winsSection() {
  const L = D.league, rows = winsBoard();
  const T = tiered(), lbl = winsLabel() + 's';
  let h = T ? `<p class="h2sub">Over or under each coach's wins in regular-season games against other coaches: conference games, coach rivals and the Cracker Clash Series. CPU games don't count. It settles as soon as the result is locked in.</p>`
    : `<p class="h2sub">Over or under each team's regular-season win total. It settles as soon as the result is locked in.</p>`;
  if (!rows.length) return `<h2>Season ${seasonNum()} ${lbl}</h2>` + h + `<div class="card empty">${lbl} are open during the regular season.</div>`;
  const open = futuresOpen() && winsPosted();
  const btn = (r, pick) => { const o = r.o; if (!o) return ''; const odds = pick === 'over' ? o.over : o.under;
    return open && r.id !== myTeam()?.id ? `<button class="pick${UI.mode === 'parlay' && UI.legs.some(x => x.market === 'wins' && x.team === r.id && x.pick === pick) ? ' sel' : ''}" data-wins="${esc(r.id)}|${pick}">${pick === 'over' ? 'O' : 'U'} ${o.line} <b>${fmtOdds(odds)}</b></button>` : `${pick === 'over' ? 'O' : 'U'} ${o.line} <b>${fmtOdds(odds)}</b>`; };
  const live = rows.filter(r => r.o), dead = rows.filter(r => !r.o);
  h += `<div class="card">
    <div class="tablewrap"><table class="compact"><tr><th>Team</th><th class="num hide-sm">Record</th><th class="num hide-sm">Proj.</th><th class="num">Over</th><th class="num">Under</th></tr>
    ${live.map(r => `<tr class="${myTeam()?.id === r.id ? 'me' : ''}"><td>${chip(r.id)} <span class="muted small hide-sm">${esc(team(r.id).coach || '')}</span>${subSm(`${esc(team(r.id).coach || '')} · ${r.w}-${regRec(r.id).l} · proj ${r.proj.toFixed(1)}`)}</td><td class="num hide-sm">${r.w}-${(regRec(r.id)).l}</td><td class="num hide-sm">${r.proj.toFixed(1)}</td>
      <td class="num">${btn(r, 'over')}</td><td class="num">${btn(r, 'under')}</td></tr>`).join('')}
    </table></div>${dead.length ? `<div class="offboard"><span>Off the board</span>${dead.map(r => chip(r.id, { abbr: true, rank: false })).join('')}</div>` : ''}${open ? '' : futuresOpen() ? `<p class="muted small">${winsLabel()}s open once the commissioner posts this week's lines.</p>` : '<p class="muted small">Betting is locked right now.</p>'}</div>`;
  const picked = UI.mode === 'parlay' && UI.legs.some(x => x.market === 'wins');
  return fold('wins', `<span class="fold-s">Season ${seasonNum()} </span>${winsLabel()}s`, `${live.length} teams`, h, wideScreen() || picked);
}
function regRec(tid) {
  let w = 0, l = 0;
  D.games.filter(g => g.season === D.league.season && (g.type || 'reg') === 'reg' && played(g) && (g.home === tid || g.away === tid) && (!tiered() || isUU(g))).forEach(g => ((+g.homeScore > +g.awayScore ? g.home : g.away) === tid ? w++ : l++));
  return { w, l };
}
/* ---------- Most Popular Bet of the Week ---------- */
// The most-bet pick on the games of the week the board is showing, whenever those bets were placed. (An early bet on a
// Week 3 game counts toward Week 3, not the week it was made in.) Season-long bets aren't part of any week's board.
function popularPick(wk = UI.boardWk ?? D.league.week) {
  const L = D.league, counts = {}, on = new Map(D.games.filter(g => g.season === L.season && g.week === wk && !played(g) && !g.locked).map(g => [g.id, g]));
  if (!L.bettingOpen) return null;
  D.wagers.filter(w => w.season === L.season && !w.deleted && w.status !== 'void').forEach(w => {
    (w.market === 'parlay' ? (w.legs || []) : [w]).filter(l => on.has(l.gameId)).forEach(l => {
      const k = selKey(l), c = counts[k] || (counts[k] = { k, leg: l, n: 0, coaches: new Set(), stake: 0 });
      c.n++; c.coaches.add(w.uid); c.stake += w.stake;
    });
  });
  const live = Object.values(counts).map(c => ({ ...c, cur: legFor(c.leg.gameId, c.leg.market, c.leg.pick, c.leg.team) })).filter(c => c.cur);
  live.sort((a, b) => b.n - a.n || b.coaches.size - a.coaches.size || b.stake - a.stake);
  return live[0] || null;
}
function popularCard() {
  const L = D.league;
  if (L.phase === PHASES.PRE || L.phase === PHASES.POST) return '';
  const p = popularPick(), wl = wkName(UI.boardWk ?? L.week, L.season);
  if (!p) return `<div class="card popular"><span class="ribbon">🔥 Most Popular Bet · ${esc(wl)}</span><div class="muted">No bets on ${esc(wl)} games yet. The most popular pick will show up here.</div></div>`;
  const row = slipRows({ ...p.cur, season: L.season })[0], inSlip = UI.mode === 'parlay' && UI.legs.some(x => selKey(x) === p.k);
  const mine = auth.profile && D.wagers.some(w => w.uid === auth.profile.id && w.status === 'open' && w.market !== 'parlay' && selKey(w) === p.k);
  const btn = ownLeg(p.cur) ? '<span class="pill">Your game · no betting</span>' : UI.mode === 'parlay' ? `<button class="${inSlip ? 'ghost' : 'gold'}" data-popular="1">${inSlip ? '✓ In your parlay' : '+ Add to parlay'}</button>`
    : mine ? '<span class="pill open">✓ You\'re on this</span>' : '<button class="gold" data-popular="1">Bet it</button>';
  return `<div class="card popular"><span class="ribbon">🔥 Most Popular Bet · ${esc(wl)}</span>
    <div class="vtop"><div style="min-width:0"><div class="pop-title">${esc(row.t)}</div><div class="muted small">${esc(row.s)}</div></div><div class="big vodds">${fmtOdds(p.cur.odds)}</div></div>
    <div class="vfoot"><div class="small" style="margin-right:auto"><b>${p.n}</b> bet${p.n === 1 ? '' : 's'} from <b>${p.coaches.size}</b> coach${p.coaches.size === 1 ? '' : 'es'}</div>${btn}</div></div>`;
}
/* ---- Hidden Value: an overlooked bet the scoring averages like better than the line does ----
   The lines come from the ratings model, so the second opinion is a plain scoring-average projection:
   each side's points = (its points per game + opponent's points allowed per game) / 2, plus home field.
   When that projection beats the posted spread/total by 1+ point (or says an underdog wins outright),
   and few coaches are on it this week, it's a candidate. Fewer bets on it ranks higher. When nothing gets
   there, the best pick with at least half a point is shown instead, so the card has something most weeks. Every pick
   must have a better chance on the averages than its price implies; the card shows both numbers.
   (Loosened Dec 2026: the lines now tune themselves from results, so big gaps are rarer.) */
const VALUE_MIN_EDGE = 1, VALUE_LEAN = 0.5;
// The price's implied chance next to the chance the season averages give it, so the edge is plain to see.
const valueChance = v => { if (!v) return null; const C = calib(), m = v.projH - v.projA, t = v.projH + v.projA, ln = lineVal(v.l, v.market);
  const p = v.market === 'spread' ? Phi((m + v.l.spread) / C.sig) : v.market === 'ml' ? Phi(m / C.sig) : v.market === 'total' ? Phi((t - ln) / C.sigT)
    : Phi(((v.market === 'tth' ? v.projH : v.projA) - ln) / SIG_TT);
  return v.market === 'total' || v.market === 'tth' || v.market === 'tta' ? (v.pick === 'over' ? p : 1 - p) : (v.pick === 'home' ? p : 1 - p); };
const impliedOf = o => o < 0 ? -o / (100 - o) : 100 / (o + 100);
const valuePct = v => { const pa = valueChance(v); if (pa == null) return ''; const pi = impliedOf(v.odds);
  return `<li class="vpct">The price implies <b>${Math.round(pi * 100)}%</b> · season averages give it <b>${Math.round(pa * 100)}%</b></li>`; };
function valuePick(games) {
  const L = D.league, s = L.season, counts = {};
  D.wagers.filter(w => w.season === s && w.status !== 'void').forEach(w => (w.market === 'parlay' ? (w.legs || []) : [w]).forEach(l => { const k = selKey(l); counts[k] = (counts[k] || 0) + 1; }));
  const best = [];
  games.filter(g => !played(g) && L.bettingOpen && g.week >= L.week && !ownGame(g)).forEach(g => {
    const l = lineOf(g); if (!l) return;
    const PH = teamProfile(g.home, s), PA = teamProfile(g.away, s); if (PH.gp < 1 || PA.gp < 1 || PH.gp + PA.gp < 3) return;
    const ppg = P => P.pf / P.gp, papg = P => P.pa / P.gp;
    const projH = (ppg(PH) + papg(PA)) / 2 + (g.neutral ? 0 : 1.25), projA = (ppg(PA) + papg(PH)) / 2 - (g.neutral ? 0 : 1.25);
    const margin = projH - projA, tot = projH + projA;
    const add = (market, pick, edge, why) => {
      const sel = { gameId: g.id, market, pick }, odds = market === 'ml' ? (pick === 'home' ? l.mlHome : l.mlAway) : juiceOf(l, market, pick);
      if (edge < VALUE_LEAN || odds < -150) return;
      const n = counts[selKey(sel)] || 0;
      const cand = { g, l, market, pick, odds, edge, n, why, projH, projA, PH, PA, score: edge - 1.5 * n + (odds > 0 ? 0.5 : 0) };
      if (valueChance(cand) <= impliedOf(odds)) return;   // the averages have to like it more than the price does
      best.push(cand);
    };
    add('spread', 'home', margin + l.spread, 'spread'); add('spread', 'away', -(margin + l.spread), 'spread');
    add('total', 'over', tot - l.total, 'total'); add('total', 'under', l.total - tot, 'total');
    if (l.ttHome != null) { add('tth', 'over', projH - l.ttHome, 'tt'); add('tth', 'under', l.ttHome - projH, 'tt'); add('tta', 'over', projA - l.ttAway, 'tt'); add('tta', 'under', l.ttAway - projA, 'tt'); }
    // Underdog moneyline when the averages say the dog wins outright.
    if (l.mlAway >= 120 && margin < 0) add('ml', 'away', -margin + 1, 'ml');
    if (l.mlHome >= 120 && margin > 0) add('ml', 'home', margin + 1, 'ml');
  });
  const real = best.filter(x => x.edge >= VALUE_MIN_EDGE), pool = real.length ? real : best;
  pool.sort((x, y) => y.score - x.score);
  return pool[0] ? { ...pool[0], lean: !real.length } : null;
}
function valueCard(games) {
  const L = D.league; if (L.phase === PHASES.PRE || L.phase === PHASES.POST) return '';
  const v = valuePick(games);
  const wkl = games.length && games[0].week !== L.week ? wkName(games[0].week) : weekLabel();
  const head = `<span class="ribbon vrib">💎 Hidden Value · ${esc(wkl)}</span>`;
  if (!v) return `<div class="card popular value">${head}<div class="muted">Nothing stands out this week: the lines and the teams' scoring averages agree. Check back after scores come in.</div></div>`;
  const { g, l, market, pick, odds, edge, n, projH, projA, PH, PA } = v, s = L.season;
  const side = pick === 'home' ? g.home : g.away, other = pick === 'home' ? g.away : g.home, T = team(side), O = team(other);
  const nm = t => esc(t.name), f1 = x => x.toFixed(1), P = pick === 'home' ? PH : PA;
  const rec3 = a => `${a[0]}-${a[1]}${a[2] ? '-' + a[2] : ''}`;
  const row = slipRows({ gameId: g.id, market, pick, odds, line: lineVal(l, market), season: s })[0];
  const why = [];
  if (market === 'tth' || market === 'tta') {
    // Team total: that team's projected points vs its line, from its scoring and the opponent's defense.
    const home = market === 'tth', TT = team(home ? g.home : g.away), OO = team(home ? g.away : g.home), PT = home ? PH : PA, PO = home ? PA : PH;
    const line = home ? l.ttHome : l.ttAway, proj = home ? projH : projA, over = pick === 'over';
    why.push(`${nm(TT)} projects to <b>${f1(proj)}</b> points (it scores ${f1(PT.pf / PT.gp)} a game; ${nm(OO)} allows ${f1(PO.pa / PO.gp)}), ${over ? 'above' : 'below'} its team total of ${line} by ${f1(edge)}.`);
    const pts = D.games.filter(x => x.season === s && played(x) && !x.forfeit && (x.home === TT.id || x.away === TT.id)).map(x => x.home === TT.id ? +x.homeScore : +x.awayScore);
    const hit = pts.filter(p => over ? p > line : p < line).length;
    if (pts.length) why.push(`${nm(TT)} has ${over ? 'scored more than' : 'been held under'} ${line} in <b>${hit} of ${pts.length}</b> games this season.`);
  } else if (market === 'total') {
    why.push(`${nm(team(g.away))} and ${nm(team(g.home))} project to <b>${f1(projH + projA)}</b> combined points on season averages, ${pick === 'over' ? 'above' : 'below'} the total of ${l.total} by ${f1(edge)}.`);
    const oh = PH.ou, oa = PA.ou, ov = pick === 'over' ? oh[0] + oa[0] : oh[1] + oa[1], gp = oh[0] + oh[1] + oa[0] + oa[1];
    if (gp) why.push(`Their games have gone <b>${pick} in ${ov} of ${gp}</b> this season.`);
  } else {
    const lineTxt = market === 'spread' ? `${T.abbr || T.name} ${fmtLine(pick === 'home' ? l.spread : -l.spread)}` : `${T.abbr || T.name} to win outright`;
    const m = (pick === 'home' ? projH - projA : projA - projH);
    why.push(`Season scoring averages have ${nm(T)} ${m >= 0 ? `winning by <b>${f1(m)}</b>` : `losing by only <b>${f1(-m)}</b>`}, a ${f1(edge)}-point edge on ${esc(lineTxt)}.`);
    // One supporting stat, picked from whichever actually backs the bet.
    const OP = pick === 'home' ? PA : PH, dogNow = (pick === 'home' ? l.pHome : 1 - l.pHome) < 0.5;
    const back = [];
    if (P.ats[0] > P.ats[1]) back.push(`${nm(T)} ${P.ats[0] - P.ats[1] >= 2 ? 'has been a cover machine at' : 'is'} <b>${rec3(P.ats)} against the spread</b> this season.`);
    if (OP.ats[1] > OP.ats[0]) back.push(`${nm(O)} is just <b>${rec3(OP.ats)} against the spread</b> this season.`);
    if (dogNow && P.dog[0] + P.dog[1] && P.dog[0] >= P.dog[1]) back.push(`${nm(T)} is <b>${P.dog[0]}-${P.dog[1]} straight up as an underdog</b>.`);
    if (dogNow && OP.fav[1] >= 2) back.push(`${nm(O)} has lost <b>${OP.fav[1]} game${OP.fav[1] === 1 ? '' : 's'} as a favorite</b> (${OP.fav[0]}-${OP.fav[1]}).`);
    const papgT = P.pa / P.gp, papgO = OP.pa / OP.gp;
    if (papgT + 3 < papgO) back.push(`${nm(T)}'s defense allows <b>${f1(papgT)}</b> points a game, ${f1(papgO - papgT)} fewer than ${nm(O)}'s.`);
    if (back.length) why.push(back[0]);
  }
  const inSlip = UI.mode === 'parlay' && UI.legs.some(x => selKey(x) === selKey({ gameId: g.id, market, pick }));
  const mine = auth.profile && D.wagers.some(w => w.uid === auth.profile.id && w.status === 'open' && w.market !== 'parlay' && selKey(w) === selKey({ gameId: g.id, market, pick }));
  const btn = UI.mode === 'parlay' ? `<button class="${inSlip ? 'ghost' : 'gold'}" data-value="${esc(g.id)}|${market}|${pick}">${inSlip ? '✓ In your parlay' : '+ Add to parlay'}</button>`
    : mine ? '<span class="pill open">✓ You\'re on this</span>' : `<button class="gold" data-value="${esc(g.id)}|${market}|${pick}">Bet it</button>`;
  return `<div class="card popular value">${head}
    <div class="vtop"><div style="min-width:0"><div class="pop-title">${esc(row.t)}</div><div class="muted small">${esc(row.s)}</div></div><div class="big vodds">${fmtOdds(odds)}</div></div>
    <ul class="vwhy">${valuePct(v)}${why.map(w => `<li>${w}</li>`).join('')}<li>${n === 0 ? 'No one in the league has bet it yet.' : `Only <b>${n}</b> bet${n === 1 ? '' : 's'} on it so far.`}</li></ul>
    <div class="vfoot">${btn}</div></div>`;
}
function betPopular() {
  const p = popularPick(); if (!p) return;
  const l = p.leg;
  if (UI.mode === 'parlay') return toggleLeg(l.gameId, l.market, l.pick, l.team);
  if (l.market === 'future') return showFutureSlip(l.pick);
  if (l.market === 'wins') return showWinsSlip(l.team, l.pick);
  showSlip(l.gameId, l.market, l.pick);
}
// No doubling up: one open single bet per selection per coach.
function alreadyHolding(sel) {
  const me = auth.profile;
  return me && D.wagers.some(w => w.uid === me.id && w.status === 'open' && w.market !== 'parlay' && selKey(w) === selKey(sel));
}
// Live updates (no polling): refresh the Most Popular Bet card when bets change, and the live pop-up when the league doc changes.
// When league data changes underneath an open page (a score saved, the title game posted, an advance), redraw the
// page so nobody has to reload. Waits a moment so a burst of updates redraws once, and never interrupts typing,
// an open pop-up or a bet slip in progress.
let _redraw = null;
const quietRedraw = () => {
  const a = document.activeElement;
  if (a && /^(INPUT|SELECT|TEXTAREA)$/.test(a.tagName)) return false;
  if ($('#modal') && $('#modal').innerHTML.trim()) return false;
  if (UI.legs && UI.legs.length) return false;
  const y = scrollY; route(); scrollTo(0, y); return true;
};
onLiveChange(what => {
  if (what === 'wagers') { const el = document.getElementById('popular'); if (el) el.innerHTML = popularCard(); }
  if (what === 'league') checkLive();
  if (['games', 'league', 'teams', 'history', 'gotw'].includes(what)) {
    clearTimeout(_redraw);
    const tryIt = (n) => { _redraw = setTimeout(() => { if (!quietRedraw() && n < 20) tryIt(n + 1); }, n ? 3000 : 800); };
    tryIt(0);
  }
});

/* ---------- Shareable bet slip image ---------- */
async function placeWager(data) {
  const id = newId();
  const legs = data.market === 'parlay' ? (data.legs || []) : (GAME_MARKETS.includes(data.market) ? [data] : []);
  const b = boostFor(legs); if (b) { data.boost = b; const n = promoName(b); if (n) data.promo = n; }
  await put('wagers', id, data, false);
  UI.placed = { ...data, id };
}
function slipRows(w) {
  const legs = w.market === 'parlay' ? (w.legs || []) : [w];
  return legs.map(l => {
    const g = D.games.find(x => x.id === l.gameId), side = g ? (l.pick === 'home' ? g.home : g.away) : null;
    const rn = id => rankName(id, g.season, g.week);
    const match = g ? `${rn(g.away)} @ ${rn(g.home)} · ${gWeek(g)}` : '';
    if (l.market === 'ml') return { t: `${rn(side)} Moneyline`, s: match, o: l.odds, tm: side };
    if (l.market === 'spread') return { t: `${rn(side)} ${fmtLine(l.pick === 'home' ? l.line : -l.line)}`, s: 'Spread · ' + match, o: l.odds, tm: side };
    if (l.market === 'total') return { t: `${l.pick === 'over' ? 'Over' : 'Under'} ${l.line} points`, s: 'Total · ' + match, o: l.odds };
    if (l.market === 'tth' || l.market === 'tta') return { t: `${rn(l.market === 'tth' ? g.home : g.away)} ${l.pick === 'over' ? 'Over' : 'Under'} ${l.line} points`, s: 'Team total · ' + match, o: l.odds, tm: l.market === 'tth' ? g.home : g.away };
    if (l.market === 'future') return { t: `${rankName(l.pick)} to win the title`, s: `League Champion · Season ${seasonNum(w.season)}`, o: l.odds, tm: l.pick };
    if (l.market === 'wins') return { t: `${rankName(l.team)} ${l.pick === 'over' ? 'Over' : 'Under'} ${l.line} wins`, s: `${tiered(w.season) ? 'User game win total (games vs coaches)' : 'Regular-season win total'} · Season ${seasonNum(w.season)}`, o: l.odds, tm: l.team };
    return { t: wagerLabel(l), s: '', o: l.odds };
  });
}
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
function wrapText(ctx, text, maxW) {
  const words = String(text).split(' '), lines = []; let cur = '';
  words.forEach(wd => { const t = cur ? cur + ' ' + wd : wd; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = wd; } else cur = t; });
  if (cur) lines.push(cur); return lines;
}
// ---------- Shared look for the images the site makes (bet slips, cheat sheets) ----------
// Same broadcast style as the site: dark field with yard lines and stadium glow, condensed italic headlines, red
// chyron tags, see-through cards and jersey plates.
const CV = { F: '"Barlow Condensed","Arial Narrow",Impact,sans-serif', B: 'Inter,system-ui,-apple-system,"Segoe UI",Roboto,sans-serif',
  RED: '#d3121c', GOLD: '#f5b82e', TXT: '#f4f1f2', MUT: '#a9a1a6', GRN: '#43c97e', BAD: '#ff8a8f', CARD: 'rgba(20,16,18,.86)', EDGE: 'rgba(255,255,255,.10)' };
async function canvasFonts() {
  try { await Promise.all(['italic 800 40px "Barlow Condensed"', '800 40px "Barlow Condensed"', '800 40px Inter', '700 40px Inter', '600 40px Inter'].map(f => document.fonts.load(f))); } catch (e) { }
}
function paintField(x, W, H) {
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f1d12'); g.addColorStop(Math.min(1, 700 / H), '#0a120c'); g.addColorStop(1, '#0b0a0b');
  x.fillStyle = g; x.fillRect(0, 0, W, H);
  const glow = (cx, cy, r, col) => { const q = x.createRadialGradient(cx, cy, 0, cx, cy, r); q.addColorStop(0, col); q.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = q; x.fillRect(0, 0, W, H); };
  glow(W * 0.06, 0, 380, 'rgba(255,236,180,.22)'); glow(W * 0.94, 0, 380, 'rgba(255,236,180,.22)'); glow(W / 2, -160, 760, 'rgba(211,18,28,.24)');
  x.fillStyle = 'rgba(255,255,255,.05)';
  for (let y = 150; y < H; y += 150) x.fillRect(0, y, W, 3);                       // yard lines
  for (let y = 0; y < H; y += 30) { x.fillRect(W * 0.33 - 10, y, 20, 3); x.fillRect(W * 0.67 - 10, y, 20, 3); x.fillRect(0, y, 14, 3); x.fillRect(W - 14, y, 14, 3); }   // hash marks
}
function cvRound(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
function cvCard(x, X, Y, w, h, r = 22, fill = CV.CARD, edge = CV.EDGE) { cvRound(x, X, Y, w, h, r); x.fillStyle = fill; x.fill(); x.strokeStyle = edge; x.lineWidth = 2; x.stroke(); }
// Red slanted chyron tag with condensed italic caps (returns its width).
function cvChyron(x, t, X, Y, size = 30, align = 'left', col = CV.RED) {
  x.font = `italic 800 ${size}px ${CV.F}`; x.textAlign = 'left';
  const tw = x.measureText(t.toUpperCase()).width, padX = size * 0.55, h = size * 1.32, sk = h * 0.32, w = tw + padX * 2 + sk;
  const L = align === 'right' ? X - w : align === 'center' ? X - w / 2 : X;
  x.fillStyle = col; x.beginPath(); x.moveTo(L, Y); x.lineTo(L + w, Y); x.lineTo(L + w - sk, Y + h); x.lineTo(L, Y + h); x.closePath(); x.fill();
  x.fillStyle = '#fff'; x.fillText(t.toUpperCase(), L + padX, Y + h * 0.76);
  return w;
}
// Jersey plate: team color, abbreviation in its readable ink.
function cvPlate(x, t, X, Y, w, h) {
  const P = plateColors(t), c = P.bg; cvRound(x, X, Y, w, h, h * 0.2); x.fillStyle = c; x.fill();
  x.save(); cvRound(x, X, Y, w, h, h * 0.2); x.clip(); x.fillStyle = P.stripe; x.fillRect(X, Y + h * 0.84, w, h * 0.16 + 1); x.restore();
  x.strokeStyle = 'rgba(255,255,255,.55)'; x.lineWidth = 3; cvRound(x, X + 1.5, Y + 1.5, w - 3, h - 3, h * 0.18); x.stroke();
  const ab = String(t.abbr || t.name || '').slice(0, 5).toUpperCase(); let z = h * 0.56;
  x.font = `800 ${z}px ${CV.F}`; while (x.measureText(ab).width > w - 14 && z > 12) { z -= 2; x.font = `800 ${z}px ${CV.F}`; }
  x.fillStyle = P.ink; x.textAlign = 'center'; x.fillText(ab, X + w / 2 - 0, Y + h * 0.42 + z * 0.36); x.textAlign = 'left';
}
async function drawSlip(w) {
  await canvasFonts();
  const rows = slipRows(w), W = 1080, P = 60, { F, B, GOLD, TXT, MUT } = CV;
  const st = w.status || 'open', settled = st !== 'open';
  const toWin = winProfit(w);
  const legRes = w.market === 'parlay' ? legResults(w).map(l => l.result || 'open') : [st];
  const icons = settled || legRes.some(r => r !== 'open'), plates = rows.some(r => r.tm);
  const band = { won: ['#1f9d55', `WINNER · +${(w.payout || 0).toLocaleString()} CRACKERS`], lost: ['#a3141c', 'LOST'], push: ['#4a4245', 'PUSH · STAKE REFUNDED'], void: ['#4a4245', 'VOID · STAKE REFUNDED'], cashed: ['#17708f', `CASHED OUT · +${(w.payout || 0).toLocaleString()} CRACKERS`] }[st];
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  const tx = P + 28 + (icons ? 70 : 0) + (plates ? 116 : 0), oddsW = 170;
  ctx.font = `700 38px ${B}`;
  const rowH = rows.map(r => 44 + wrapText(ctx, r.t, W - tx - P - oddsW - 30).length * 48 + (r.s ? 42 : 0));
  const H = 300 + (band ? 150 : 0) + 150 + (w.boost ? 70 : 0) + rowH.reduce((a, b) => a + b + 16, 0) + 290 + (w.settledAt ? 200 : 160);
  c.width = W; c.height = H;
  paintField(ctx, W, H);
  // Header: logo, chyron, season and coach
  const logo = await loadImg('logo.webp');
  if (logo) { const lh = 200, lw = lh * logo.width / logo.height; ctx.drawImage(logo, P - 14, 40, lw, lh); }
  cvChyron(ctx, 'OEC Sportsbook', W - P, 70, 50, 'right');
  ctx.textAlign = 'right'; ctx.fillStyle = GOLD; ctx.font = `600 32px ${B}`; ctx.fillText(`Season ${seasonNum(w.season)} · Placed in ${wkName(w.week, w.season)}`, W - P, 190);
  ctx.fillStyle = MUT; ctx.font = `600 29px ${B}`; ctx.fillText(`Coach ${w.coach || ''}`, W - P, 236); ctx.textAlign = 'left';
  let y = 280;
  if (band) {
    cvRound(ctx, P, y, W - P * 2, 116, 22); ctx.fillStyle = band[0]; ctx.fill();
    ctx.save(); cvRound(ctx, P, y, W - P * 2, 116, 22); ctx.clip(); ctx.fillStyle = 'rgba(255,255,255,.10)';
    for (let k = 0; k < W * 2; k += 64) { ctx.beginPath(); ctx.moveTo(k, y); ctx.lineTo(k + 30, y); ctx.lineTo(k - 90, y + 116); ctx.lineTo(k - 120, y + 116); ctx.fill(); }
    ctx.restore();
    ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.font = `italic 800 ${st === 'won' ? 62 : 56}px ${F}`; ctx.fillText(band[1], W / 2, y + 78); ctx.textAlign = 'left';
    y += 150;
  } else y += 20;
  const status = { open: [CV.GRN, '✓ BET PLACED'], won: [CV.GRN, '✓ SETTLED · WON'], lost: ['#ff5a5f', '✕ SETTLED · LOST'], push: [MUT, 'SETTLED · PUSH'], void: [MUT, 'SETTLED · VOID'], cashed: ['#6fc6e6', '✓ CASHED OUT'] }[st] || [CV.GRN, ''];
  y += 50; ctx.fillStyle = status[0]; ctx.font = `800 28px ${B}`; ctx.fillText(status[1], P, y);
  y += 68; ctx.fillStyle = TXT; ctx.font = `italic 800 64px ${F}`;
  ctx.fillText(w.market === 'parlay' ? `${rows.length}-LEG PARLAY` : 'SINGLE BET', P, y);
  ctx.textAlign = 'right'; ctx.fillStyle = GOLD; ctx.fillText(fmtOdds(w.odds), W - P, y); ctx.textAlign = 'left';
  y += 36;
  if (w.boost) {
    const txt = `⚡ ${boostName(w.boost, w.gameId || (w.legs && w.legs[0] && w.legs[0].gameId), w.promo).toUpperCase()} · +${Math.round((w.boost - 1) * 100)}% PROFIT BOOST`;
    ctx.font = `800 26px ${B}`; const tw = ctx.measureText(txt).width + 44;
    cvCard(ctx, P, y - 2, tw, 52, 26, 'rgba(245,184,46,.16)', 'rgba(245,184,46,.6)');
    ctx.fillStyle = GOLD; ctx.fillText(txt, P + 22, y + 34); y += 70;
  }
  const drawIcon = (r, cx, cy) => {
    if (r === 'open') { ctx.strokeStyle = '#6b6264'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy, 20, 0, Math.PI * 2); ctx.stroke(); return; }
    ctx.fillStyle = r === 'won' ? '#1f9d55' : r === 'lost' ? '#c4161c' : '#5a5254'; ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath();
    if (r === 'won') { ctx.moveTo(cx - 10, cy + 1); ctx.lineTo(cx - 3, cy + 9); ctx.lineTo(cx + 11, cy - 9); }
    else if (r === 'lost') { ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8); ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8); }
    else { ctx.moveTo(cx - 9, cy); ctx.lineTo(cx + 9, cy); }
    ctx.stroke(); ctx.lineCap = 'butt';
  };
  y += 10;
  rows.forEach((r, i) => {
    const top = y, h = rowH[i], res = legRes[i] || 'open', tm = r.tm ? team(r.tm) : null;
    cvCard(ctx, P, top, W - P * 2, h, 20);
    ctx.save(); cvRound(ctx, P, top, W - P * 2, h, 20); ctx.clip();
    ctx.fillStyle = res === 'won' ? '#1f9d55' : res === 'lost' ? '#c4161c' : tm ? teamColor(tm) : CV.RED; ctx.fillRect(P, top, 8, h); ctx.restore();
    let lx = P + 28;
    if (icons) { drawIcon(res, lx + 24, top + 50); lx += 70; }
    if (plates && tm) cvPlate(ctx, tm, lx, top + 24, 100, 58);
    ctx.font = `700 38px ${B}`; ctx.fillStyle = res === 'lost' ? '#bdb3b5' : TXT;
    const lines = wrapText(ctx, r.t, W - tx - P - oddsW - 30); let ly = top + 64;
    lines.forEach(t => { ctx.fillText(t, tx, ly); ly += 48; });
    if (r.s) { ctx.font = `500 26px ${B}`; ctx.fillStyle = MUT; wrapText(ctx, r.s, W - tx - P - 40).slice(0, 1).forEach(t => ctx.fillText(t, tx, ly - 4)); }
    // price tile
    const ox = W - P - 24 - oddsW + 30, oy = top + 22;
    cvCard(ctx, ox, oy, oddsW - 30, 60, 14, 'rgba(245,184,46,.12)', 'rgba(245,184,46,.45)');
    ctx.textAlign = 'center'; ctx.font = `italic 800 40px ${F}`; ctx.fillStyle = GOLD; ctx.fillText(fmtOdds(r.o), ox + (oddsW - 30) / 2, oy + 44); ctx.textAlign = 'left';
    y += h + 16;
  });
  y += 20; const bw = (W - P * 2 - 32) / 3;
  const boxes = st === 'won' ? [['WAGER', w.stake], ['WON', w.payout || 0], ['TOTAL PAID', w.stake + (w.payout || 0)]]
    : st === 'cashed' ? [['WAGER', w.stake], ['CASHED OUT', w.payout || 0], ['TOTAL PAID', w.stake + (w.payout || 0)]]
    : st === 'lost' ? [['WAGER', w.stake], ['WOULD HAVE WON', toWin], ['PAID', 0]]
    : st === 'push' || st === 'void' ? [['WAGER', w.stake], ['RESULT', st.toUpperCase()], ['REFUNDED', w.stake]]
    : [['WAGER', w.stake], ['TO WIN', toWin], ['TOTAL PAYOUT', w.stake + toWin]];
  const hi = st === 'won' || st === 'cashed' ? ['rgba(67,201,126,.18)', 'rgba(67,201,126,.7)', '#7be3a6'] : st === 'lost' ? ['rgba(211,18,28,.18)', 'rgba(255,80,88,.6)', '#ffadb0'] : ['rgba(245,184,46,.16)', 'rgba(245,184,46,.65)', GOLD];
  boxes.forEach(([k, v], i) => {
    const x = P + i * (bw + 16), isHi = i === 2;
    cvCard(ctx, x, y, bw, 180, 20, isHi ? hi[0] : CV.CARD, isHi ? hi[1] : CV.EDGE);
    ctx.textAlign = 'center'; ctx.fillStyle = isHi ? hi[2] : MUT; ctx.font = `700 ${k.length > 12 ? 20 : 24}px ${B}`; ctx.fillText(k, x + bw / 2, y + 52);
    ctx.fillStyle = isHi ? hi[2] : TXT; ctx.font = `italic 800 ${typeof v === 'string' ? 52 : 70}px ${F}`; ctx.fillText(typeof v === 'string' ? v : Number(v).toLocaleString(), x + bw / 2, y + 128);
    if (typeof v !== 'string') { ctx.fillStyle = isHi ? hi[2] : MUT; ctx.font = `600 22px ${B}`; ctx.fillText('Crackers', x + bw / 2, y + 160); }
  });
  ctx.textAlign = 'left'; y += 240;
  ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2; ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(P, y - 30); ctx.lineTo(W - P, y - 30); ctx.stroke(); ctx.setLineDash([]);
  const when = ts => new Date(ts).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' });
  ctx.fillStyle = '#d9d0d1'; ctx.font = `600 28px ${B}`; ctx.fillText('Placed ' + when(w.ts || Date.now()), P, y + 20);
  if (w.settledAt) { ctx.fillText('Settled ' + when(w.settledAt), P, y + 60); y += 40; }
  ctx.fillStyle = MUT; ctx.font = `500 24px ${B}`; ctx.fillText('Bet ID ' + String(w.id || '').toUpperCase(), P, y + 68);
  ctx.textAlign = 'right'; ctx.font = `italic 800 30px ${F}`; ctx.fillStyle = TXT; ctx.fillText('OEC CFB LEAGUE HUB', W - P, y + 68); ctx.textAlign = 'left';
  return c;
}
async function showSlipImage(w) {
  if (!w) return;
  const c = await drawSlip(w), url = c.toDataURL('image/png');
  UI.slipCanvas = c; UI.slipW = w;
  const tailable = w.id && (w.status === 'open' || !w.status);
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card" style="max-width:460px;max-height:92vh;overflow:auto">
    <h2>${w.status === 'open' || !w.status ? 'Bet placed!' : w.status === 'won' ? '🎉 Winner!' : 'Bet slip'}</h2><img src="${url}" alt="Bet slip" style="width:100%;border-radius:10px;display:block">
    ${tailable ? `<div class="taillink"><div class="muted small">Let the league tail it:</div><div class="tailurl">${esc(tailText(w))}</div></div>` : ''}
    <div class="row" style="margin-top:12px"><button class="gold" data-act="saveSlip">${tailable ? '📤 Share slip + link' : canShareImg() ? '📤 Share slip' : '⬇ Save image'}</button>${tailable ? '<button class="ghost" data-act="copyTail">Copy link</button>' : ''}<button class="ghost" data-close="1">Done</button></div>
    <p class="muted small">On iPhone, you can also press and hold the image → <b>Save to Photos</b>.</p></div></div>`;
}
/* ---------- "You won!" results pop-up after an advance ---------- */
function unseenResults() {
  const me = auth.profile; if (!me) return { list: [], key: '' };
  const key = 'oecSeenResults_' + me.id;
  let last = 0; try { last = +localStorage.getItem(key) || 0; } catch (e) { /* ignore */ }
  if (!last) last = Date.now() - 7 * 864e5; // first visit on this device: last 7 days
  return { key, list: D.wagers.filter(w => w.uid === me.id && w.status !== 'open' && w.settledAt && w.settledAt > last).sort((a, b) => (b.payout || 0) - (a.payout || 0)) };
}
async function showResultsPopup() {
  if ($('#modal').innerHTML) return;
  const { key, list } = unseenResults();
  try { localStorage.setItem(key, String(Date.now())); } catch (e) { /* ignore */ }
  const wins = list.filter(w => w.status === 'won');
  if (!wins.length) return;
  UI.results = { wins, i: 0, others: list.filter(w => w.status !== 'won') };
  await renderResult();
}
async function renderResult() {
  const R = UI.results, w = R.wins[R.i], total = R.wins.reduce((a, x) => a + (x.payout || 0), 0);
  const c = await drawSlip(w); UI.slipCanvas = c; UI.slipW = w;
  const lost = R.others.filter(x => x.status === 'lost').length, ref = R.others.filter(x => x.status === 'push' || x.status === 'void').length;
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card" style="max-width:460px;max-height:92vh;overflow:auto">
    <h2>🎉 ${R.wins.length === 1 ? 'Your bet cashed!' : `${R.wins.length} bets cashed!`}</h2>
    <p style="margin-top:0">You won <b class="win">+${total.toLocaleString()} Crackers</b> since your last visit.${lost || ref ? ` <span class="muted small">Also settled: ${[lost ? lost + ' lost' : '', ref ? ref + ' refunded' : ''].filter(Boolean).join(', ')}.</span>` : ''}</p>
    <img src="${c.toDataURL('image/png')}" alt="Winning bet slip" style="width:100%;border-radius:10px;display:block">
    ${R.wins.length > 1 ? `<div class="row spread" style="margin-top:10px"><button class="sm ghost" data-res="-1" ${R.i === 0 ? 'disabled' : ''}>‹ Prev</button><span class="muted small">${R.i + 1} of ${R.wins.length}</span><button class="sm ghost" data-res="1" ${R.i === R.wins.length - 1 ? 'disabled' : ''}>Next ›</button></div>` : ''}
    <div class="row" style="margin-top:12px"><button class="gold" data-act="saveSlip">${canShareImg() ? '📤 Share slip' : '⬇ Save image'}</button><a class="btn ghost" style="padding:8px 14px;border-radius:8px" href="#betting" data-close="1">My bets</a><button class="ghost" data-close="1">Close</button></div></div></div>`;
}
// ---- Tailing: every open bet has a link that loads the same picks into the viewer's slip at today's prices. ----
// The bet goes in the ?query, not after a #: Discord (and some text apps) drop everything after # when they draw a preview card.
const tailUrl = w => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?tail=${encodeURIComponent(w.id)}`;
// A bet someone chose to tail while logged out is remembered for half an hour and comes back once they're in.
const holdTail = id => { try { id ? localStorage.setItem('oecTail', JSON.stringify([id, Date.now()])) : localStorage.removeItem('oecTail'); } catch (e) { /* ignore */ } };
const heldTail = () => { try { const [id, at] = JSON.parse(localStorage.getItem('oecTail') || '[]'); return id && Date.now() - at < 18e5 ? id : ''; } catch (e) { return ''; } };
const tailText = w => `I just placed a bet. Check it out and tail it here: ${tailUrl(w)}`;
async function copyTail() {
  const w = UI.slipW; if (!w) return;
  try { await navigator.clipboard.writeText(tailText(w)); alert('Link copied. Paste it with your slip.'); }
  catch (e) { prompt('Copy this link:', tailText(w)); }
}
function tailBet(id) {
  const w = D.wagers.find(x => x.id === id), me = auth.profile; if (!w) return;
  if (w.market === 'tierfut') {
    const r = tierFuturesBoard().find(y => y.conf === w.conf)?.rows.find(y => y.id === w.pick);
    if (!futuresOpen() || !r || r.odds == null) return alert('This bet can\'t be tailed anymore: its odds are off the board.');
    location.hash = '#betting'; setTimeout(() => showTierFutureSlip(w.conf + '|' + w.pick), 50); return;
  }
  const legs = (w.market === 'parlay' ? w.legs : [w]).map(l => legFor(l.gameId || '', l.market, l.pick, l.team, l.alt ? l.line : undefined)).filter(Boolean);
  const ok = legs.filter(l => !ownLeg(l, me)), dropped = legs.length - ok.length;
  if (!ok.length) return alert(dropped ? OWN_BET_MSG : 'This bet can\'t be tailed anymore: its games have started or its lines are off the board.');
  location.hash = '#betting';
  setTimeout(() => {
    if (ok.length === 1 && w.market !== 'parlay') {
      const l = ok[0]; UI.mode = 'single'; route();
      if (l.market === 'future') showFutureSlip(l.pick); else if (l.market === 'wins') showWinsSlip(l.team, l.pick); else showSlip(l.gameId, l.market, l.pick, l.alt ? { line: l.line, odds: l.odds } : undefined);
    } else { UI.mode = 'parlay'; UI.legs = ok.slice(0, MAX_LEGS); route(); }
    const moved = (w.market === 'parlay' ? w.legs : [w]).some(o => { const n = ok.find(x => x.gameId === (o.gameId || '') && x.market === o.market && x.pick === o.pick); return n && (n.odds !== o.odds || (n.line ?? null) !== (o.line ?? null)); });
    if (dropped || moved || ok.length < legs.length) setTimeout(() => alert([dropped ? `${dropped} pick${dropped === 1 ? '' : 's'} on your own team's games ${dropped === 1 ? 'was' : 'were'} left out.` : '', moved ? 'Some lines have moved since it was placed; your slip uses today\'s prices.' : ''].filter(Boolean).join(' ')), 300);
  }, 50);
}
// Status cell for bet lists: someone else's open bet shows a "Tail" pill instead of "open" (same size and spot,
// so the list doesn't get busier). On the narrowest phones the status column is hidden, so the pill also sits under the coach.
const canTail = w => (w.status === 'open' || !w.status) && !w.deleted && auth.profile && w.uid !== auth.profile.id;
const statusPill = w => canTail(w) ? `<button class="pill tailpill" data-tailgo="${esc(w.id)}" title="Load this bet into your slip">Tail ›</button>` : `<span class="pill ${esc(w.status || 'open')}">${esc(w.status || 'open')}</span>`;
const coachCell = w => `${esc(w.coach || '')}${canTail(w) ? `<div class="show-xs"><button class="pill tailpill" data-tailgo="${esc(w.id)}">Tail ›</button></div>` : ''}`;
async function showTailModal(id) {
  const w = D.wagers.find(x => x.id === id);
  if (!w || w.deleted) { $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card" style="max-width:420px"><h2>Bet not found</h2><p class="muted">That bet isn't available anymore.</p><button class="ghost" data-close="1">Close</button></div></div>`; return; }
  const c = await drawSlip(w), open = w.status === 'open' || !w.status, mine = auth.profile && w.uid === auth.profile.id, out = auth.ready && !auth.profile;
  $('#modal').innerHTML = `<div class="modal" data-close="1" data-tailid="${esc(w.id)}"><div class="card" style="max-width:460px;max-height:92vh;overflow:auto">
    <h2>${mine ? 'Your bet' : `${esc(w.coach || 'A coach')}'s bet`}</h2><img src="${c.toDataURL('image/png')}" alt="Bet slip" style="width:100%;border-radius:10px;display:block">
    <div class="row" style="margin-top:12px">${open && !mine ? `<button class="gold" data-tailgo="${esc(w.id)}">${out ? 'Log in to tail this bet →' : 'Tail this bet →'}</button>` : ''}<button class="ghost" data-close="1">${open && !mine ? 'Not now' : 'Close'}</button></div>
    <p class="muted small" style="margin-bottom:0">${!open ? 'This bet is already settled.' : mine ? 'This is your own bet, so there\'s nothing to tail. Anyone else who opens the link can.' : out ? 'Log in with your coach account and this bet comes right back.' : 'Tailing loads the same picks into your slip at today\'s prices. You pick your own stake.'}</p></div></div>`;
}
function showPlacedSlip() { const w = UI.placed; UI.placed = null; if (w) showSlipImage(w); }
// The message that goes out with a slip: an open bet carries its tail link, a finished one says how it turned out.
function slipText(w) {
  if (!w || !w.id) return 'OEC bet slip';
  if (w.status === 'open' || !w.status) return tailText(w);
  const mine = auth.profile && w.uid === auth.profile.id, who = mine ? 'I' : w.coach || 'A coach', bet = wagerLabel(w).replace(' — ', ', ');
  const cr = n => `${(+n || 0).toLocaleString()} Crackers`, legs = w.market === 'parlay' ? legResults(w) : [], hit = legs.filter(l => l.result === 'won').length;
  const up = w.boost ? ` (+${boostPct(w.boost)}% boost included)` : '';
  if (w.status === 'won') return `🎉 ${who} cashed ${legs.length ? 'a ' : ''}${bet}: +${cr(w.payout)} on a ${(+w.stake || 0).toLocaleString()}-Cracker bet${up}.`;
  if (w.status === 'cashed') return `💰 ${who} cashed out early on ${legs.length ? 'a ' : ''}${bet}: +${cr(w.payout)} on a ${(+w.stake || 0).toLocaleString()}-Cracker bet.`;
  if (w.status === 'lost') return `❌ ${who} lost ${cr(w.stake)} on ${legs.length ? 'a ' : ''}${bet}.${hit ? ` ${hit} of ${legs.length} legs hit.` : ''}`;
  return `➖ ${who} got ${cr(w.stake)} back: ${bet} ${w.status === 'push' ? 'pushed' : 'was voided'}.`;
}
const canShareImg = () => { try { return !!(navigator.canShare && navigator.canShare({ files: [new File([''], 'a.png', { type: 'image/png' })] })); } catch (e) { return false; } };
async function saveSlip() {
  const c = UI.slipCanvas; if (!c) return;
  const blob = await new Promise(r => c.toBlob(r, 'image/png')), name = 'oec-bet-slip.png';
  try {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], text: slipText(UI.slipW) }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
/* ---------- Broadcast cheat sheet (game preview) ----------
   One tall image a commentator can save and keep open on a second screen: matchup, line, tale of the tape,
   recent form, series history, what's at stake and talking points. */
function lastResults(tid, s, n = 3) {
  return D.games.filter(g => g.season === s && played(g) && (g.home === tid || g.away === tid)).sort((a, b) => b.week - a.week).slice(0, n).map(g => {
    const home = g.home === tid, my = home ? +g.homeScore : +g.awayScore, th = home ? +g.awayScore : +g.homeScore, o = team(home ? g.away : g.home);
    return { w: my > th, t: `${g.forfeit ? (my > th ? 'FW' : 'FL') : `${my > th ? 'W' : 'L'} ${my}-${th}`} ${g.neutral ? 'vs' : home ? 'vs' : 'at'} ${o.abbr || o.name}`, wk: g.week };
  });
}
function betAction(g) {
  const legs = D.wagers.filter(w => w.status !== 'void' && !w.deleted).flatMap(w => (w.market === 'parlay' ? (w.legs || []) : [w]).map(l => ({ ...l, coach: w.coach })))
    .filter(l => l.gameId === g.id && GAME_MARKETS.includes(l.market));
  if (!legs.length) return null;
  const by = {}; legs.forEach(l => { const k = l.market + '|' + l.pick; (by[k] = by[k] || []).push(l); });
  const top = Object.values(by).sort((a, b) => b.length - a.length)[0];
  return { n: legs.length, top: wagerLabel({ ...top[0], odds: undefined }).replace(/\s*\(.*\)$/, ''), topN: top.length };
}
async function drawCheat(C) {
  const { g, A, H, l, p, fav, done } = C, s = g.season, W = 860, HT = 3400, P = 40, IW = W - 2 * P;
  await canvasFonts();
  const { F, B } = CV, LINE = 'rgba(255,255,255,.10)', TXT = CV.TXT, MUT = CV.MUT, GOLD = CV.GOLD, GRN = '#3ecf6e', BAD = CV.BAD;
  const c = document.createElement('canvas'); c.width = W; c.height = HT;   // drawn tall, then trimmed to the content
  const x = c.getContext('2d');
  paintField(x, W, HT);
  const font = (sz, f = B, w = '600') => { x.font = `${w} ${sz}px ${f}`; };
  const text = (t, X, Y, col = TXT, align = 'left') => { x.fillStyle = col; x.textAlign = align; x.fillText(t, X, Y); };
  const fit = (t, sz, maxW, f = F, w = 'italic 800') => { let z = sz; font(z, f, w); while (x.measureText(t).width > maxW && z > 16) { z -= 2; font(z, f, w); } return z; };
  const card = (Y, h) => cvCard(x, P - 14, Y, IW + 28, h, 22);
  // Section labels are small red chyron tags, like the headers on the site.
  const label = (t, Y) => { cvChyron(x, t, P - 14, Y - 30, 26); };
  const pc = v => pctStr(v);
  let y;
  // Header
  const logo = await loadImg('logo.webp');
  if (logo) { const h = 96, w = logo.width * h / logo.height; x.drawImage(logo, P - 8, 26, w, h); }
  cvChyron(x, 'Broadcast Cheat Sheet', W - P, 36, 30, 'right');
  font(24, B, '600'); text(`Season ${seasonNum(s)} · ${g.type === 'ccg' ? 'Championship' : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkName(g.week, g.season)}${C.isGotw ? ' · ★ GOTW' : ''}`, W - P, 98, MUT, 'right');
  y = 168; fit(C.title, 40, IW); text(C.title, P, y);
  // Teams
  const pbA = playbookOf(A, s, C.coachA), pbH = playbookOf(H, s, C.coachH), pbRow = pbA || pbH ? 36 : 0;
  y += 30; const tTop = y, tH = (done ? 342 : 272) + pbRow; card(tTop, tH);
  const colW = (IW - 90) / 2;
  const side = (t, coach, rkN, recLine, X, al, score) => {
    let Y = tTop + 34;
    cvPlate(x, t, al === 'left' ? X : X - 110, Y - 8, 110, 62);
    if (!g.neutral) { font(22, B, '800'); x.save(); x.letterSpacing = '3px'; text(al === 'left' ? 'AWAY' : 'HOME', al === 'left' ? X + 128 : X - 128, Y + 31, al === 'left' ? MUT : GOLD, al); x.restore(); }
    Y += 104; fit((rkN ? '#' + rkN + ' ' : '') + t.name, 46, colW); text((rkN ? '#' + rkN + ' ' : '') + t.name, X, Y, TXT, al);
    Y += 38; fit(recLine, 26, colW, B, '700'); text(recLine, X, Y, TXT, al);
    Y += 36; font(25, B, '600'); text((coach && coach !== 'CPU' ? 'Coach ' + coach : 'CPU') + (mascotOf(t) ? ' · ' + mascotOf(t) : ''), X, Y, GOLD, al);
    if (pbRow) { Y += 36; const pt = pbText(t === A ? pbA : pbH, ' / '); if (pt) { fit(pt, 24, colW, B, '600'); text(pt, X, Y, MUT, al); } }
    if (done) { Y += 72; font(84, F, 'italic 800'); text(g.forfeit ? '' : String(score), X, Y, TXT, al); }
  };
  // Overall record + division record (the conference record is left off; everyone is in the MAC)
  const divOnly = t => { t = String(t || ''); return t.includes(',') ? t.replace(/^[^,]+,\s*/, '') : /^\d+-\d+\s+\S/.test(t) ? '' : t; };
  const recL = (t, r) => [rec(records(s)[t.id]), divOnly(r)].filter(Boolean).join(' · ');
  side(A, C.coachA, C.rk.a, recL(A, C.rec.a), P + 6, 'left', g.awayScore);
  side(H, C.coachH, C.rk.h, recL(H, C.rec.h), W - P - 6, 'right', g.homeScore);
  font(46, F, 'italic 800'); text(g.neutral ? 'VS' : '@', W / 2, tTop + 150, MUT, 'center');
  y = tTop + tH;
  // Venue + kickoff on one line
  const v = venueOf(g), ko = kickoffOf(g);
  const info = [v ? `📍 ${v.name}${v.city ? ', ' + v.city : ''}` : '', !done && ko ? `🕗 ${fmtKick(ko, true)}` : ''].filter(Boolean).join('   ');
  if (info) { y += 50; fit(info, 26, IW, B, '600'); text(info, W / 2, y, TXT, 'center'); }
  // Line + win chance
  if (l && !g.forfeit) {
    y += 26; const top = y; card(top, 168); const cw = IW / 3; y += 42;
    [['SPREAD', l.spread === 0 ? 'PK' : `${fav.abbr || fav.name} ${fmtLine(-Math.abs(l.spread))}`], ['TOTAL', `O/U ${l.total}`], ['MONEYLINE', `${A.abbr} ${fmtOdds(l.mlAway)} / ${H.abbr} ${fmtOdds(l.mlHome)}`]].forEach(([k, val], i) => {
      const cx = P + cw * i + cw / 2; font(19, B, '800'); text(k, cx, y, MUT, 'center'); fit(val, 32, cw - 14, B, '800'); text(val, cx, y + 40, TXT, 'center'); });
    if (p) {
      const by = top + 122, bx = P + 150, bw = IW - 300, pa = p.a / 100;
      font(24, B, '800'); text(`${A.abbr} ${p.a}%`, bx - 14, by + 12, TXT, 'right'); text(`${p.h}% ${H.abbr}`, bx + bw + 14, by + 12, TXT, 'left');
      x.fillStyle = liftColor(teamColor(A)); x.beginPath(); x.roundRect(bx, by - 6, bw * pa, 20, 10); x.fill();
      x.fillStyle = liftColor(teamColor(H)); x.beginPath(); x.roundRect(bx + bw * pa + 4, by - 6, Math.max(0, bw * (1 - pa) - 4), 20, 10); x.fill();
    }
    y = top + 168;
  }
  // Tale of the tape: the eight that matter most (team ratings folded into one row)
  const T = Object.fromEntries(C.tape.map(r => [r.label, r]));
  const pick = ['Record', 'Points / game', 'Allowed / game', 'Against the spread', 'Over-Under', 'Streak', 'Power rank', 'Title odds'].map(k => T[k]).filter(Boolean);
  if (T.Overall) pick.splice(pick.length - (T['Title odds'] ? 1 : 0), 0, { label: 'OVR / OFF / DEF', a: `${T.Overall.a} / ${T.Offense?.a ?? '–'} / ${T.Defense?.a ?? '–'}`, h: `${T.Overall.h} / ${T.Offense?.h ?? '–'} / ${T.Defense?.h ?? '–'}`, edge: T.Overall.edge });
  y += 52; label('Tale of the tape', y);
  const rh = 50, tt = y + 16; card(tt, pick.length * rh + 62); let ty = tt + 46;
  font(28, B, '900'); text(A.abbr || A.name, P + 18, ty); text(H.abbr || H.name, W - P - 18, ty, TXT, 'right');
  pick.forEach(r => {
    ty += rh; x.fillStyle = LINE; x.fillRect(P, ty - 33, IW, 1);
    font(23, B, '600'); text(r.label, W / 2, ty, MUT, 'center');
    font(30, B, '800');
    text((r.edge === 'a' ? '✓ ' : '') + r.a, P + 18, ty, r.edge === 'a' ? GRN : r.edge === 'h' ? BAD : TXT);
    text(r.h + (r.edge === 'h' ? ' ✓' : ''), W - P - 18, ty, r.edge === 'h' ? GRN : r.edge === 'a' ? BAD : TXT, 'right');
  });
  y = tt + pick.length * rh + 62;
  // Last three games each
  const la = lastResults(A.id, s, 3), lh = lastResults(H.id, s, 3);
  if (la.length || lh.length) {
    y += 52; label('Last 3 games', y); const n = Math.max(la.length, lh.length), top = y + 16; card(top, n * 42 + 26); let fy = top + 44;
    for (let i = 0; i < n; i++) { font(29, B, '700'); if (la[i]) text(la[i].t, P + 18, fy, la[i].w ? GRN : BAD); if (lh[i]) text(lh[i].t, W - P - 18, fy, lh[i].w ? GRN : BAD, 'right'); fy += 42; }
    y = top + n * 42 + 26;
  }
  // Players to know: each team's top 3 from the AI's read of this season's broadcasts
  await loadAI();
  const pk = t => teamPlayers(t.id, s).slice(0, 3);
  const pa = pk(A), ph = pk(H);
  if (pa.length || ph.length) {
    y += 52; label('Players to know', y); const n = Math.max(pa.length, ph.length), rH = 82, top = y + 16; card(top, n * rH + 22);
    const half = IW / 2 - 24;
    const cell = (q, X, Y, al) => {
      if (!q) return;
      const head = `${shortName(q.name)}${q.pos ? ' · ' + q.pos : ''}${q.grade ? ' · ' + q.grade.toFixed(1) : ''}`;
      let hd = head; font(Math.max(20, fit(hd, 27, half, B, '800')), B, '800'); while (hd.length > 4 && x.measureText(hd).width > half) hd = hd.slice(0, -2) + '…'; text(hd, X, Y, TXT, al);
      // Stat line: shrink a little, then cut it off with "…" so the two columns never run into each other
      let ln = q.lines[0]?.l ? `${wkShort(q.lines[0].w)}: ${q.lines[0].l.replace(/\.$/, '')}` : '';
      if (ln) { font(Math.max(18, fit(ln, 21, half, B, '600')), B, '600'); if (x.measureText(ln).width > half) { while (ln.length > 4 && x.measureText(ln + '…').width > half) ln = ln.slice(0, -1); ln = ln.trimEnd() + '…'; } text(ln, X, Y + 30, MUT, al); }
    };
    for (let i = 0; i < n; i++) { const Y = top + 46 + i * rH; if (i) { x.fillStyle = LINE; x.fillRect(P, Y - 40, IW, 1); } cell(pa[i], P + 18, Y, 'left'); cell(ph[i], W - P - 18, Y, 'right'); }
    y = top + n * rH + 22;
  }
  // What's at stake: title odds with a win vs a loss, plus any clinch note
  const lines = [];
  if (C.stake) [[A, C.stake.a], [H, C.stake.h]].forEach(([t, [b0, w, lo]]) => lines.push(b0 || w || lo ? `${t.abbr || t.name} title odds: ${pc(b0)} now → ${pc(w)} with a win, ${pc(lo)} with a loss` : `${t.abbr || t.name} is out of the title race (spoiler role)`));
  if (C.clinch) lines.push(C.clinch.replace(/<[^>]+>/g, ''));
  if (C.series) lines.push(C.series);
  if (lines.length) {
    y += 60; label(done ? 'Context' : "What's at stake", y); y += 14;
    font(29, B, '600'); lines.forEach(t => { wrapText(x, t, IW - 30).slice(0, 3).forEach((ln, i) => { y += 40; if (!i) text('•', P, y, GOLD); text(ln, P + 30, y); }); y += 6; });
  }
  // Talking points (trends), as many as fit
  const ba = betAction(g), tp = C.trends.filter(t => !(C.series && / all-time against /.test(t)));
  if (ba) tp.push(`${ba.n} league bet${ba.n === 1 ? '' : 's'} on this game · most popular: ${ba.top} (${ba.topN})`);
  if (tp.length && y < HT - 260) {
    y += 64; label('Talking points', y); y += 14;
    font(29, B, '600');
    for (const t of tp) { const ln = wrapText(x, t, IW - 30); if (y + ln.length * 40 > HT - 120) break; ln.forEach((s2, i) => { y += 40; if (!i) text('•', P, y, GOLD); text(s2, P + 30, y); }); y += 4; }
  }
  // Footer right under the content, then trim the image to fit (no empty space at the bottom)
  const end = Math.min(HT, y + 110);
  x.fillStyle = LINE; x.fillRect(P, end - 70, IW, 2);
  font(21, B, '600'); text(`OEC CFB League Hub · ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`, W / 2, end - 32, MUT, 'center');
  const out = document.createElement('canvas'); out.width = W; out.height = end;
  out.getContext('2d').drawImage(c, 0, 0);
  return out;
}
async function showCheat() {
  const C = UI.cheat; if (!C) return;
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card"><h2>Broadcast cheat sheet</h2><p class="muted">Building…</p></div></div>`;
  const c = await drawCheat(C); UI.cheatCanvas = c;
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card" style="max-width:560px;padding:12px"><h2>Broadcast cheat sheet</h2>
    <p class="muted small" style="margin-top:0">Save it to your phone or share it with whoever's on the call.</p>
    <img src="${c.toDataURL('image/png')}" alt="Broadcast cheat sheet" style="width:100%;border-radius:10px;display:block">
    <div class="row" style="margin-top:12px"><button class="gold" data-act="saveCheat">⬇ Save / share</button><button class="ghost" data-close="1">Done</button></div></div></div>`;
}
async function saveCanvas(c, name, title) {
  if (!c) return;
  const blob = await new Promise(r => c.toBlob(r, 'image/png'));
  try {
    const file = new File([blob], name, { type: 'image/png' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return; }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
// What a pick is, for the bet slips: the team plate (when there is one), the pick in big type, what kind of bet it
// is, and the game. One look for every slip (straight bets, parlays, futures, win totals), matching the alt sheet.
function pickInfo(l) {
  if (l.market === 'tierfut') return { t: team(l.pick), main: 'Tier Champion', kind: `${l.conf} · Season ${seasonNum()}`, ctx: 'Tier Champion' };
  if (l.market === 'future') { const r = futuresBoard().find(x => x.id === l.pick); return { t: team(l.pick), main: 'Champion', kind: `Season ${seasonNum()} title`, ctx: `${team(l.pick).name}${r ? ` · model chance ${pctStr(r.p)}` : ''}` }; }
  if (l.market === 'wins') { const r = winsBoard().find(x => x.id === l.team); return { t: team(l.team), main: `${l.pick === 'over' ? 'Over' : 'Under'} ${l.line}`, kind: tiered() ? 'User game win total' : 'Season win total', ctx: r ? `${team(l.team).name} · projected ${r.proj.toFixed(1)} wins` : team(l.team).name }; }
  const g = D.games.find(x => x.id === l.gameId) || {}, side = l.pick === 'home' ? g.home : g.away, ctx = `${team(g.away).abbr || team(g.away).name} @ ${team(g.home).abbr || team(g.home).name} · ${g.home ? wkOf(g) : ''}`;
  if (l.market === 'spread') return { t: team(side), main: `${team(side).abbr || team(side).name} ${fmtLine(l.pick === 'home' ? l.line : -l.line)}`, kind: isAlt(l) || l.alt ? 'Alt spread' : 'Spread', ctx };
  if (l.market === 'ml') return { t: team(side), main: `${team(side).abbr || team(side).name} to win`, kind: 'Moneyline', ctx };
  if (l.market === 'tth' || l.market === 'tta') { const t = team(l.market === 'tth' ? g.home : g.away); return { t, main: `${l.pick === 'over' ? 'Over' : 'Under'} ${l.line}`, kind: `${t.abbr || t.name} team total`, ctx }; }
  return { t: null, main: `${l.pick === 'over' ? 'Over' : 'Under'} ${l.line}`, kind: 'Game total', ctx };
}
function slipModal({ title, picks, odds, boost, stake, place, extra = '' }) {
  const me = auth.profile, bal = bankroll(me.id).balance, big = picks.length === 1;
  const plate = t => t ? teamPlate(t) : '<i class="plate slip-ou">O/U</i>';
  const row = (l, i) => { const x = pickInfo(l);
    return `<div class="slip-pick${big ? ' big' : ''}">${plate(x.t)}<b class="sp-main">${esc(x.main)}</b><b class="sp-odds">${fmtOdds(l.odds)}</b><small class="sp-sub">${esc(x.kind)} · ${esc(x.ctx)}</small></div>`; };
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card slipcard">
    <h2>${title}</h2>
    <div class="slip-picks">${picks.map(row).join('')}</div>
    ${big ? '' : `<div class="slip-total"><span>${picks.length}-leg parlay</span><b>${fmtOdds(odds)}</b></div>`}
    ${boost ? boostNote(boost, picks[0] && picks[0].gameId) : ''}${extra}
    <div class="slip-stake"><div class="ss-top"><span>Stake</span><span class="muted">Balance ${bal.toLocaleString()}</span></div>
      <div class="ss-row"><input id="stake" type="number" min="1" max="${bal}" step="1" value="${Math.min(stake, bal)}" inputmode="numeric" aria-label="Stake">
      ${(big ? [25, 50, 100, 250] : [10, 25, 50, 100]).filter(v => v <= bal).map(v => `<button class="sm ghost" data-stake="${v}">${v}</button>`).join('')}</div></div>
    <div class="slip-win"><div><span>To win</span><b id="towin">–</b></div><div><span>Returns</span><b id="toret">–</b></div></div>
    <div class="slip-go"><button class="gold" data-act="place">${place}</button><button class="ghost" data-close="1">Cancel</button></div>
    <p id="smsg" class="err small" style="margin:8px 0 0"></p></div></div>`;
  updToWin();
}
function showWinsSlip(tid, pick) {
  const me = auth.profile;
  if (!me) { location.hash = '#account'; return; }
  const leg = legFor('', 'wins', pick, tid); if (!leg) return;
  UI.slip = { wins: true, ...leg };
  slipModal({ title: 'Bet Slip', picks: [leg], stake: 50, place: 'Place bet' });
}
function showFutureSlip(tid) {
  const me = auth.profile;
  if (!me) { location.hash = '#account'; return; }
  if (ownLeg({ market: 'future', pick: tid })) return;
  const r = futuresBoard().find(x => x.id === tid); if (!r || r.odds == null) return;
  UI.slip = { future: true, pick: tid, odds: r.odds, line: null, market: 'future' };
  slipModal({ title: 'Bet Slip', picks: [UI.slip], stake: 50, place: 'Place bet' });
}
// One pick per market per game (spread, moneyline, O/U); one title pick; one win-total pick per team.
// Same-game parlay rules (how standard sportsbooks handle related outcomes without same-game pricing):
// per game, at most ONE side pick (spread or moneyline, either team) and ONE points pick (game total or either
// team total). Picking another in the same group swaps it in. Different games never conflict.
// A team total moves with the side (a team that wins usually scores more), so the two can't share a parlay:
// multiplying their odds as if they were unrelated would overpay. Picking one swaps out the other.
const legGroup = l => l.market === 'future' ? 'future' : l.market === 'wins' ? 'wins:' + l.team
  : `${l.market === 'ml' || l.market === 'spread' ? 'side' : 'pts'}:${l.gameId}`;
const clashes = (a, b) => !!a.gameId && a.gameId === b.gameId && legGroup(a) !== legGroup(b)
  && [a.market, b.market].some(m => m === 'tth' || m === 'tta') && [a.market, b.market].some(m => m === 'ml' || m === 'spread');
const legWeek = l => { if (l.market === 'future') return 'Title'; if (l.market === 'wins') return 'Wins'; const g = D.games.find(x => x.id === l.gameId); return !g ? 'Wk ?' : g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'Playoff') : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkShort(g.week, g.season); };
function legFor(gid, market, pick, tid, altLine) {
  if (ownLeg({ gameId: gid, market, pick, team: tid })) return null;
  if (market === 'wins') { const r = winsBoard().find(x => x.id === tid); return r && r.o ? { gameId: '', market, pick, team: tid, line: r.o.line, odds: pick === 'over' ? r.o.over : r.o.under } : null; }
  if (market === 'future') { const r = futuresBoard().find(x => x.id === pick); return r && r.odds != null ? { gameId: '', market, pick, line: null, odds: r.odds } : null; }
  const g = D.games.find(x => x.id === gid), l = g && lineOf(g); if (!l) return null;
  if ((market === 'tth' || market === 'tta') && lineVal(l, market) == null) return null;
  if (market === 'spread' && altLine != null && altLine !== l.spread) { const o = altOdds(l, pick, altLine); return o == null ? null : { gameId: gid, market, pick, line: altLine, odds: o, alt: true }; }
  return { gameId: gid, market, pick, line: lineVal(l, market), odds: market === 'ml' ? (pick === 'home' ? l.mlHome : l.mlAway) : juiceOf(l, market, pick) };
}
// One spread-or-moneyline pick and one total per game; one League Champion pick per parlay.
function toggleLeg(gid, market, pick, tid) {
  const grp = legGroup({ market, team: tid, gameId: gid });
  const i = UI.legs.findIndex(x => legGroup(x) === grp);
  if (i >= 0 && UI.legs[i].market === market && UI.legs[i].pick === pick && !UI.legs[i].alt) { UI.legs.splice(i, 1); route(); return; }
  const leg = legFor(gid, market, pick, tid); if (!leg) return;
  const clash = UI.legs.findIndex(x => clashes(x, leg));
  if (clash >= 0) UI.legs.splice(clash, 1);   // a team total and a side on the same game: the new pick replaces the old
  const j = UI.legs.findIndex(x => legGroup(x) === grp);
  if (j >= 0) UI.legs[j] = leg;
  else if (UI.legs.length >= MAX_LEGS) return alert(`Parlays max out at ${MAX_LEGS} legs.`);
  else UI.legs.push(leg);
  route();
}
function parlayBar() {
  let el = document.getElementById('parlayBar');
  const page = (location.hash.slice(1) || 'home').split('/')[0];
  if (UI.mode !== 'parlay' || page !== 'betting' || !UI.legs.length) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'parlayBar'; el.className = 'parlaybar'; document.body.appendChild(el); }
  const n = UI.legs.length;
  el.innerHTML = `<div><b>PARLAY · ${n} leg${n === 1 ? '' : 's'}</b> <span class="gold">${n >= 2 ? fmtOdds(parlayOdds(UI.legs)) : 'add 1 more'}</span></div>
    <div class="row"><button class="sm ghost" data-act="clearLegs">Clear</button><button class="sm gold" data-act="reviewParlay" ${n < 2 ? 'disabled' : ''}>Review</button></div>`;
}
// Alternate spreads: pick a team, slide the line a half point at a time, and the price follows. The main line sits
// in the middle of the slider (marked); further out pays more on one side and less on the other.
function altSteps(l, pick) {
  // Every offered line for this team, ordered by the team's own number (e.g. -20.5 … +9.5), with the main line.
  const out = [];
  for (let k = -ALT_STEPS; k <= ALT_STEPS; k++) {
    const line = l.spread + k / 2, odds = k ? altOdds(l, pick, line) : juiceOf(l, 'spread', pick);
    if (odds != null) out.push({ k, line, odds, mine: pick === 'home' ? line : -line });
  }
  return out.sort((a, b) => a.mine - b.mine);
}
function showAlt(gid, pick, line) {
  const me = auth.profile; if (!me) { location.hash = '#account'; return; }
  const g = D.games.find(x => x.id === gid), l = g && lineOf(g); if (!l || !l.alt || ownGame(g)) return;
  const cur = UI.legs.find(x => x.alt && x.gameId === gid);
  pick = pick || (cur && cur.pick) || (l.spread <= 0 ? 'home' : 'away');
  const st = altSteps(l, pick); if (!st.length) return;
  if (line == null) line = cur && cur.pick === pick ? cur.line : l.spread;
  let i = st.findIndex(x => x.line === line); if (i < 0) i = st.findIndex(x => x.k === 0);
  UI.alt = { gid, pick, st };
  const t = team(pick === 'home' ? g.home : g.away), o = team(pick === 'home' ? g.away : g.home), main = st.findIndex(x => x.k === 0);
  const side = s2 => { const tt = team(s2 === 'home' ? g.home : g.away); return `<button class="altside${s2 === pick ? ' on' : ''}" data-altpick="${s2}">${teamPlate(tt)}<b>${esc(tt.name)}</b></button>`; };
  const mainPct = st.length > 1 ? main / (st.length - 1) * 100 : 50;
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card altsheet">
    <h2>Alternate Spreads</h2><p class="muted small" style="margin:-4px 0 10px">${esc(team(g.away).name)} @ ${esc(team(g.home).name)} · ${esc(wkOf(g))}</p>
    <div class="altsides">${side('away')}${side('home')}</div>
    <div class="altread"><div><span class="altteam">${esc(t.abbr || t.name)}</span> <b id="altLine"></b></div><b id="altOdds" class="gold"></b></div>
    <p id="altNote" class="muted small altnote"></p>
    <div class="altslide"><button class="altstep" data-altstep="-1" aria-label="Fewer points">−</button>
      <div class="altrange" style="--c1:${esc(teamColor(t))};--c2:${esc(teamColor(o))}"><i class="altmain" style="left:calc(${mainPct.toFixed(2)}% + ${(13 - mainPct * 0.26).toFixed(1)}px)" title="Main line"></i>
        <input id="altRange" type="range" min="0" max="${st.length - 1}" step="1" value="${i}" aria-label="Spread for ${esc(t.name)}"></div>
      <button class="altstep" data-altstep="1" aria-label="More points">+</button></div>
    <div class="altends muted small"><span>${esc(t.abbr)} ${fmtLine(st[0].mine)} · ${fmtOdds(st[0].odds)}</span><span>Main ${fmtLine(st[main]?.mine)}</span><span>${esc(t.abbr)} ${fmtLine(st[st.length - 1].mine)} · ${fmtOdds(st[st.length - 1].odds)}</span></div>
    <div class="slip-go"><button class="gold" data-altgo="1">${UI.mode === 'parlay' ? 'Add to parlay' : 'Bet this line'}</button><button class="ghost" data-close="1">Close</button></div>
  </div></div>`;
  altShow(i);
}
function altShow(i) {
  const A = UI.alt, x = A && A.st[i]; if (!x) return;
  const g = D.games.find(y => y.id === A.gid), o = team(A.pick === 'home' ? g.away : g.home), n = Math.abs(x.mine);
  $('#altLine').textContent = fmtLine(x.mine); $('#altOdds').textContent = fmtOdds(x.odds);
  const p = x.odds < 0 ? -x.odds / (100 - x.odds) : 100 / (x.odds + 100), win = x.odds > 0 ? x.odds : Math.round(10000 / -x.odds);
  // One line, always: what has to happen, where it pushes, and the implied chance.
  const need = x.mine < 0 ? `Win by ${Math.floor(n) + 1}+` : x.mine === 0 || n === 1 ? 'Win outright' : `Win or lose by ≤${Number.isInteger(n) ? n - 1 : Math.floor(n)}`;
  $('#altNote').textContent = `${need}${Number.isInteger(n) && n ? ` · push at ${n}` : ''} · ${Math.round(p * 100)}% chance`;
  $('#altRange').value = i; A.i = i;
}
function altGo() {
  const A = UI.alt, x = A && A.st[A.i]; if (!x) return;
  if (UI.mode === 'parlay') {
    const leg = x.k ? legFor(A.gid, 'spread', A.pick, undefined, x.line) : legFor(A.gid, 'spread', A.pick); if (!leg) return;
    const c = UI.legs.findIndex(y => clashes(y, leg)); if (c >= 0) UI.legs.splice(c, 1);
    const grp = legGroup(leg), j = UI.legs.findIndex(y => legGroup(y) === grp);
    if (j >= 0) UI.legs[j] = leg; else if (UI.legs.length >= MAX_LEGS) return alert(`Parlays max out at ${MAX_LEGS} legs.`); else UI.legs.push(leg);
    $('#modal').innerHTML = ''; route(); return;
  }
  showSlip(A.gid, 'spread', A.pick, x.k ? { line: x.line, odds: x.odds } : null);
}
function showParlaySlip() {
  const me = auth.profile;
  if (!me) { location.hash = '#account'; return; }
  if (UI.legs.some(ownLeg)) { UI.legs = UI.legs.filter(l => !ownLeg(l)); if (UI.legs.length < 2) { route(); return; } }
  UI.legs = UI.legs.map(l => legFor(l.gameId, l.market, l.pick, l.team, l.alt ? l.line : undefined)).filter(Boolean);
  const odds = parlayOdds(UI.legs), boost = boostFor(UI.legs);
  UI.slip = { parlay: true, odds, boost };
  const P = promoOn(), season = UI.legs.some(l => !l.gameId);
  slipModal({ title: 'Parlay Slip', picks: UI.legs, odds, boost, stake: 25, place: 'Place parlay', extra: P && season ? `<p class="small muted" style="margin:8px 0 0">The ${esc(P.name)} is for game bets. Take out the season-long pick to get +${boostPct(P.mult)}%.</p>` : '' });
}
// (A running promo is named in place of the game's own boost when it's the one that applies.)
const promoName = b => { const p = promoOn(); return p && b === p.mult ? p.name : undefined; };
const boostNote = (b, gid) => `<div class="boostpill">${BOLT} ${esc(boostName(b, gid, promoName(b)))} · +${boostPct(b)}% profit boost applied</div>`;
// The promo's banner on the Sportsbook, and a one-time pop-up for everyone when they open the site while it's running.
const promoTerms = p => `Every game bet you win pays <b>${boostPct(p.mult)}% more profit</b> through ${esc(promoLast(p))}. Singles and parlays both count. Season-long bets (League Champion, Tier Champion, win totals) don't.`;
const promoBanner = () => { const p = promoOn(); return p ? `<div class="card promo"><span class="promo-ic" aria-hidden="true">🎁</span><div><b class="promo-t">${esc(p.name)}: +${boostPct(p.mult)}%</b><p>${promoTerms(p)}</p></div></div>` : ''; };
function promoPopup() {
  const p = promoOn(); if (!p || $('#modal').innerHTML.trim()) return;
  const k = 'oecPromo_' + p.from; try { if (localStorage.getItem(k)) return; localStorage.setItem(k, '1'); } catch (e) { if (promoPopup.done === k) return; promoPopup.done = k; }
  const base = profit(100, -110), now = Math.round(base * p.mult);
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card artpop promopop"><h2>${esc(p.name)}</h2>
    <div class="artpop-ic" aria-hidden="true">🎁</div><div class="artpop-nm">+${boostPct(p.mult)}% on game bets</div>
    <p style="margin:6px 0 0">${promoTerms(p)}</p>
    <p class="promo-eg"><span>100 on a -110 line</span><span><s>${base}</s> <b>+${now}</b></span></p>
    <div class="row" style="justify-content:center"><a class="btn gold" href="#betting" data-close="1">See this week's lines</a><button class="ghost" data-close="1">Got it</button></div></div></div>`;
}
function showSlip(gid, market, pick, alt) {
  const me = auth.profile;
  if (!me) { location.hash = '#account'; return; }
  const g = D.games.find(x => x.id === gid), l = lineOf(g);
  if (ownGame(g)) return;
  const odds = alt ? alt.odds : market === 'ml' ? (pick === 'home' ? l.mlHome : l.mlAway) : juiceOf(l, market, pick);
  const line = alt ? alt.line : lineVal(l, market);
  const boost = boostFor([{ gameId: gid, market }]);
  UI.slip = { g, market, pick, odds, line, boost, alt: !!alt };
  slipModal({ title: 'Bet Slip', picks: [{ gameId: gid, market, pick, odds, line, alt: !!alt }], boost, stake: 100, place: 'Place bet' });
}
function updToWin() {
  const s = Math.floor(+$('#stake').value || 0), o = UI.slip.odds, bst = UI.slip.boost || 1;
  const p = s > 0 ? (UI.slip.parlay ? Math.round(parlayProfit(s, UI.legs) * bst) : Math.round(Math.round(o > 0 ? s * o / 100 : s * 100 / -o) * bst)) : null;
  $('#towin').textContent = p == null ? '–' : p.toLocaleString(); const r = $('#toret'); if (r) r.textContent = p == null ? '–' : (s + p).toLocaleString();
}
// If the database rejects a bet, the usual reason is that the line just moved. Reload and tell the coach.
// Only blame a line move when a line really changed; otherwise say so (usually an outdated copy of the site).
async function lineMoved(e) {
  if (e && (e.code === 'permission-denied' || /permission/i.test(e.message || ''))) {
    const sl = UI.slip || {};
    const before = (sl.parlay ? UI.legs : [{ gameId: sl.g?.id || '', market: sl.market, pick: sl.pick, team: sl.team, odds: sl.odds, line: sl.line, alt: sl.alt }]).map(l => ({ ...l }));
    await freshGames(before.map(b => b.gameId).filter(Boolean));   // check the database itself, not our copy
    const changed = before.filter(b => { const n = legFor(b.gameId, b.market, b.pick, b.team, b.alt ? b.line : undefined); return !n || n.odds !== b.odds || (n.line ?? null) !== (b.line ?? null); });
    if (changed.length) {
      if (sl.parlay) UI.legs = UI.legs.map(l => legFor(l.gameId, l.market, l.pick, l.team, l.alt ? l.line : undefined)).filter(Boolean);
      $('#modal').innerHTML = ''; route();
      alert(`${changed.length === 1 ? 'A line' : changed.length + ' lines'} in this bet changed: ${changed.map(b => wagerLabel(b).replace(/\s*\(.*\)$/, '')).join(', ')}. The board now shows the current prices. Place it again.`);
      return;
    }
    const sm = $('#smsg');
    if (sm) sm.innerHTML = 'The sportsbook turned this bet down, but every line still matches. Tell the commissioner; the database rules may need updating. (' + esc(e.code || 'permission-denied') + ')';
    return;
  }
  $('#smsg').textContent = 'Could not place this bet. ' + friendlyError(e);
}
// Stale-copy guard: if GitHub has a newer version than the one running, reload once to pick it up.
async function checkVersion() {
  try {
    const mine = new URL(import.meta.url).searchParams.get('v');
    const html = await (await fetch('index.html?t=' + Date.now(), { cache: 'no-store' })).text();
    const live = (/app\.js\?v=(\d+)/.exec(html) || [])[1];
    if (live && mine && live !== mine && sessionStorage.getItem('oecReloaded') !== live) { sessionStorage.setItem('oecReloaded', live); runItBack('FRESH FROM THE OVEN', 'FRESH FROM THE OVEN'); }
  } catch (e) { }
}
async function placeBet() {
  const { g, market, pick, odds, line } = UI.slip, me = auth.profile, stake = Math.floor(+$('#stake').value || 0), L = D.league;
  const bal = bankroll(me.id).balance;
  if (stake < 1) return $('#smsg').textContent = 'Enter a stake.';
  if (stake > bal) return $('#smsg').textContent = 'Not enough Crackers.';
  if (UI.slip.parlay) {
    if (!L.bettingOpen) return $('#smsg').textContent = 'Betting is locked.';
    const bad = UI.legs.find(l => { if (l.market === 'future') return !(champOpen() && futuresPosted());
      if (l.market === 'wins') return !(futuresOpen() && winsPosted()); const g = D.games.find(x => x.id === l.gameId); return !g || played(g) || g.locked || g.week < L.week || g.season !== L.season; });
    if (bad || UI.legs.length < 2) return $('#smsg').textContent = 'One of these games is locked. Remove it and try again.';
    if (UI.legs.some((a, i) => UI.legs.some((b, j) => j > i && (clashes(a, b) || legGroup(a) === legGroup(b)))))
      return $('#smsg').textContent = "A team total can't share a parlay with a spread or moneyline on the same game. Remove one and try again.";
    try {
      const legs = UI.legs.map(l => ({ gameId: l.gameId, market: l.market, pick: l.pick, line: l.line, odds: l.odds, ...(l.team ? { team: l.team } : {}), ...(l.alt ? { alt: true } : {}) }));
      await placeWager({ uid: me.id, coach: me.name, season: L.season, week: L.week, gameId: '', market: 'parlay', pick: '', line: null, odds: parlayOdds(legs), legs, stake, status: 'open', payout: 0, ts: Date.now() });
      UI.legs = []; await reload(); showPlacedSlip();
    } catch (e) { await lineMoved(e); }
    return;
  }
  if (!UI.slip.parlay && !UI.slip.tierfut && alreadyHolding(UI.slip.wins ? UI.slip : UI.slip.future ? { market: 'future', pick } : { market, gameId: g.id, pick, line, alt: UI.slip.alt }))
    return $('#smsg').textContent = 'You already have this exact bet open. Add to it in a parlay instead, or cancel the first one.';
  if (UI.slip.wins) {
    if (!(futuresOpen() && winsPosted())) return $('#smsg').textContent = `${winsLabel()}s are locked.`;
    try {
      await placeWager({ uid: me.id, coach: me.name, season: L.season, week: L.week, gameId: '', market: 'wins', team: UI.slip.team, pick, line: UI.slip.line, odds, stake, status: 'open', payout: 0, ts: Date.now() });
      await reload(); showPlacedSlip();
    } catch (e) { await lineMoved(e); }
    return;
  }
  if (UI.slip.tierfut) {
    if (!L.bettingOpen || L.phase !== PHASES.REG) return $('#smsg').textContent = 'Tier Champion bets are locked.';
    if (D.wagers.some(w => w.uid === me.id && w.market === 'tierfut' && w.season === L.season && w.conf === UI.slip.conf && w.pick === pick && w.status === 'open')) return $('#smsg').textContent = 'You already have this exact bet open.';
    try {
      await placeWager({ uid: me.id, coach: me.name, season: L.season, week: L.week, gameId: '', market: 'tierfut', conf: UI.slip.conf, pick, line: null, odds, stake, status: 'open', payout: 0, ts: Date.now() });
      await reload(); showPlacedSlip();
    } catch (e) { await lineMoved(e); }
    return;
  }
  if (UI.slip.future) {
    if (!champOpen()) return $('#smsg').textContent = titleSet() ? 'League Champion bets closed once the title game was set. Bet its moneyline instead.' : 'Futures are locked.';
    try {
      await placeWager({ uid: me.id, coach: me.name, season: L.season, week: L.week, gameId: '', market: 'future', pick, line: null, odds, stake, status: 'open', payout: 0, ts: Date.now() });
      await reload(); showPlacedSlip();
    } catch (e) { await lineMoved(e); }
    return;
  }
  if (!L.bettingOpen || played(g) || g.locked || g.week < L.week || g.season !== L.season) return $('#smsg').textContent = 'This game is locked.';
  try {
    await placeWager({ uid: me.id, coach: me.name, season: L.season, week: L.week, gameId: g.id, market, pick, line, odds, stake, status: 'open', payout: 0, ts: Date.now(), ...(UI.slip.alt ? { alt: true } : {}) });
    await reload(); showPlacedSlip();
  } catch (e) { await lineMoved(e); }
}

/* ---------- chart ---------- */
/* ---------- Kickoff scheduling (game preview) ---------- */
const toLocalInput = ts => { const d = new Date(ts - new Date(ts).getTimezoneOffset() * 60000); return d.toISOString().slice(0, 16); };
// Where a game is played: a game's own venue (neutral sites), else the home team's stadium.
// Tier conference title games are played where the real conference plays its title game.
const CCT_VENUES = { ACC: ['Bank of America Stadium', 'Charlotte, NC'], 'Big 12': ['AT&T Stadium', 'Arlington, TX'], SEC: ['Mercedes-Benz Stadium', 'Atlanta, GA'], 'Big Ten': ['Lucas Oil Stadium', 'Indianapolis, IN'] };
function venueOf(g) {
  if (g.venue) return { name: g.venue, city: g.venueCity || '' };
  const cv = g.type === 'cct' && CCT_VENUES[g.conf || team(g.home).conf]; if (cv) return { name: cv[0], city: cv[1] };
  if (g.neutral) return { name: 'Neutral site', city: '' };
  const h = team(g.home), s = h.stadium ? [h.stadium, h.city || ''] : lookupStadium(h.name);
  // Stadium nickname: the commissioner's (team field stadiumNick; "-" means none) first, else the built-in list.
  const nick = h.stadiumNick === '-' ? '' : h.stadiumNick || (!h.stadium && lookupProgram(h.name)?.nick) || '';
  return s ? { name: s[0], city: s[1], nick } : null;
}
// Kickoff + venue lines for the preview header, plus the scheduling controls for the two coaches.
// One kickoff option in the invite form: a day (the next 10 days), then Morning / Afternoon / Evening / Night,
// or "Exact time" to pick a clock time.
function kickSlot(k) {
  const days = Array.from({ length: 10 }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return d; });
  const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  const lbl = (d, i) => i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : d.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });
  return `<div class="kslot" data-k="${k}"><select class="kd" aria-label="Option ${k + 1} day"><option value="">Option ${k + 1}: pick a day</option>${days.map((d, i) => `<option value="${iso(d)}">${lbl(d, i)}</option>`).join('')}</select>
    <select class="kw" aria-label="Option ${k + 1} time of day">${KICK_WINDOWS.map(w => `<option value="${w[0]}"${w[0] === 'night' ? ' selected' : ''}>${w[1]}</option>`).join('')}<option value="exact">Exact time…</option></select>
    <input type="time" class="kx" aria-label="Option ${k + 1} exact time" hidden></div>`;
}
// Coach-vs-coach challenge on a game page. Kept small: one tap to offer, one tap to answer, and it settles itself
// from the final score (no commissioner work).
// Report the final: either coach of an unplayed game this season can send the score from the game page. It lands on
// Commissioner Tools (and his phone) the same way a score posted in the Discord results thread does; he confirms it.
const myGame = g => { const me = auth.profile; return !!(me && me.teamId && g && (g.home === me.teamId || g.away === me.teamId)); };
const reportTxt = (g, r) => r.ff ? `${team(g[r.ff]).abbr || team(g[r.ff]).name} force win` : `${team(g.away).abbr || team(g.away).name} ${r.a}, ${team(g.home).abbr || team(g.home).name} ${r.h}`;
function reportCard(g) {
  if (!myGame(g) || played(g) || g.season !== D.league.season) return '';
  const r = g.reported && (g.reported.ff || (g.reported.h != null && g.reported.a != null)) ? g.reported : null;
  const A = team(g.away), H = team(g.home), open = UI.rptOpen === g.id;
  const form = `<div class="rpt-form"><div class="rpt-row"><label><span>${esc(A.abbr || A.name)}</span><input id="rptA" type="number" inputmode="numeric" min="0" max="199" value="${r && !r.ff ? esc(r.a) : ''}" placeholder="–"></label>
      <span class="rpt-at">${g.neutral ? 'vs' : '@'}</span><label><span>${esc(H.abbr || H.name)}</span><input id="rptH" type="number" inputmode="numeric" min="0" max="199" value="${r && !r.ff ? esc(r.h) : ''}" placeholder="–"></label></div>
    <label class="rpt-ff">Force win? <select id="rptFF"><option value="">No, we played it</option><option value="away"${r?.ff === 'away' ? ' selected' : ''}>${esc(A.name)} force win</option><option value="home"${r?.ff === 'home' ? ' selected' : ''}>${esc(H.name)} force win</option></select></label>
    <div class="row"><button class="gold" data-act="reportFinal" data-gid="${esc(g.id)}">Send to the commissioner</button>${r ? '<button class="ghost" data-act="reportCancel">Never mind</button>' : ''}</div><p id="rptMsg" class="muted small" style="margin:6px 0 0"></p></div>`;
  if (r && !open) return `<div class="card rptcard"><div class="rpt-head"><span class="rpt-ic">📝</span><div><b>Final reported: ${esc(reportTxt(g, r))}</b><div class="muted small">${r.by ? `By ${esc(r.by)}${r.src === 'site' ? '' : ' in Discord'} · ` : ''}waiting for the commissioner to confirm it.</div></div><button class="sm ghost" data-act="reportEdit" data-gid="${esc(g.id)}">Change</button></div></div>`;
  return `<details class="card rptcard"${open || r ? ' open' : ''}><summary><span class="rpt-ic">🏁</span><b>Done playing? Report the final</b></summary><p class="muted small" style="margin:6px 0 8px">The commissioner gets it right away and confirms it. Bets are graded when he does.</p>${form}</details>`;
}
async function reportFinal(gid) {
  const g = D.games.find(x => x.id === gid), me = auth.profile; if (!g || !myGame(g) || played(g)) return;
  const ff = $('#rptFF').value, a = $('#rptA').value.trim(), h = $('#rptH').value.trim(), msg = $('#rptMsg');
  let r;
  if (ff) r = { ff };
  else {
    if (a === '' || h === '') return msg.textContent = 'Enter both scores (or pick a force win).';
    if (+a === +h) return msg.textContent = "College games can't end tied. Check the scores.";
    if (+a < 0 || +h < 0 || +a > 199 || +h > 199 || !Number.isInteger(+a) || !Number.isInteger(+h)) return msg.textContent = 'Those scores look off.';
    r = { a: +a, h: +h };
  }
  try {
    await batch([{ op: 'update', col: 'games', id: gid, data: { reported: { ...r, by: String(me.name || '').slice(0, 40), at: Date.now(), src: 'site', uid: me.id } } }]);
    UI.rptOpen = null; route();
  } catch (e) { msg.textContent = friendlyError(e); }
}
function challengeCard(g) {
  const c = challengeOf(g.id), me = auth.profile, mine = me && me.teamId && (me.teamId === g.home || me.teamId === g.away);
  const nm = uid => (D.users.find(u => u.id === uid) || {}).name || 'Coach', amt = c && Number(c.amount).toLocaleString();
  if (c && c.status === 'accepted') {
    const r = challengeResult(c);
    return r ? `<div class="card chal done"><span class="chal-ic" aria-hidden="true">⚔️</span><div><b>${esc(nm(r.winner))}</b> won the ${amt}-Cracker challenge against ${esc(nm(r.loser))}.</div></div>`
      : `<div class="card chal on"><span class="chal-ic" aria-hidden="true">⚔️</span><div><b>${amt} Crackers on the line.</b> ${esc(c.fromName)} challenged ${esc(c.toName)}, and the winner of this game takes it.</div></div>`;
  }
  if (!mine || !canChallenge(g)) return '';
  const opp = team(me.teamId === g.home ? g.away : g.home), bal = bankroll(me.id).balance;
  if (c && c.to === me.id) return `<div class="card chal ask"><span class="chal-ic" aria-hidden="true">⚔️</span><div><div><b>Coach ${esc(c.fromName)}</b> challenged you: <b>${amt} Crackers</b> on this game, winner takes it.</div>
    <div class="row" style="margin-top:8px">${bal >= c.amount ? `<button class="gold sm" data-chal="accept" data-cid="${esc(c.id)}">Accept</button>` : `<span class="muted small">You need ${amt} Crackers to accept.</span>`}<button class="ghost sm" data-chal="decline" data-cid="${esc(c.id)}">Decline</button></div></div></div>`;
  if (c && c.from === me.id) return `<div class="card chal"><span class="chal-ic" aria-hidden="true">⚔️</span><div>You challenged Coach ${esc(c.toName)} for <b>${amt} Crackers</b>. Waiting on an answer. <button class="ghost sm" data-chal="cancel" data-cid="${esc(c.id)}" style="margin-left:6px">Cancel</button></div></div>`;
  const amts = CHALLENGE_AMTS.filter(a => a <= bal);
  return `<details class="card chal new"><summary><span class="chal-ic" aria-hidden="true">⚔️</span><span><b>Challenge Coach ${esc(opp.coach)}</b><small>Put Crackers on this game. Winner takes it.</small></span></summary>
    <p class="muted small" style="margin:10px 0 8px">Pick an amount or type your own. If ${esc(opp.coach)} accepts, it's settled automatically when the score goes in. Your Crackers are held until then.</p>
    <div class="chal-amts">${amts.length ? amts.map(a => `<button class="sm" data-chal="new" data-gid="${esc(g.id)}" data-amt="${a}">${a.toLocaleString()}</button>`).join('') : ''}${bal >= 10 ? `<span class="chal-other-wrap"><input type="number" class="chal-other" inputmode="numeric" min="10" max="${Math.min(5000, bal)}" step="1" placeholder="Other" aria-label="Other amount"><button class="gold sm" data-chal="new" data-gid="${esc(g.id)}" data-other="1">Send</button></span>` : '<span class="muted small">Not enough Crackers right now.</span>'}</div><p class="muted small" style="margin:6px 0 0">Any amount from 10 to ${Math.min(5000, bal).toLocaleString()}.</p></details>`;
}
async function challengeAct(t) {
  const me = auth.profile; if (!me) { location.hash = '#account'; return; }
  try {
    if (t.dataset.chal === 'new') {
      const g = D.games.find(x => x.id === t.dataset.gid); if (!g || !canChallenge(g)) return;
      const box = t.dataset.other ? t.closest('.chal')?.querySelector('.chal-other') : null, amt = box ? Math.floor(+box.value) : +t.dataset.amt;
      if (box && (!box.value.trim() || !(amt >= 10 && amt <= 5000))) { box.focus(); return alert('Type a whole number of Crackers from 10 to 5,000.'); }
      const mineT = me.teamId, opp = team(g.home === mineT ? g.away : g.home);
      if (bankroll(me.id).balance < amt) return alert('Not enough Crackers for that.');
      if (!confirm(`Challenge Coach ${opp.coach} for ${amt.toLocaleString()} Crackers on this game?`)) return;
      const id = `${g.id}_${me.id.slice(0, 6)}_${Date.now().toString(36)}`;
      await put('challenges', id, { gameId: g.id, season: g.season, week: g.week, from: me.id, to: opp.uid, fromName: team(mineT).coach || me.name, toName: opp.coach, fromTeam: mineT, toTeam: opp.id, amount: amt, status: 'pending', ts: Date.now() });
    } else {
      const c = (D.challenges || []).find(x => x.id === t.dataset.cid); if (!c) return;
      const st = { accept: 'accepted', decline: 'declined', cancel: 'cancelled' }[t.dataset.chal];
      if (st === 'accepted' && bankroll(me.id).balance < c.amount) return alert(`You need ${c.amount} Crackers to accept.`);
      await put('challenges', c.id, { status: st, respondedAt: Date.now() });
    }
    route();
  } catch (e) { alert('That didn\'t go through: ' + friendlyError(e)); }
}
function kickoffCard(g) {
  const me = auth.profile, mineTeam = me && me.teamId && (me.teamId === g.home || me.teamId === g.away);
  const inv = kickoffInvite(g), pend = pendingInvites(g), commish = isCommish(), done = played(g);
  const can = !done && canSchedule(g), opp = mineTeam ? team(me.teamId === g.home ? g.away : g.home) : null, v = venueOf(g);
  const slots = i => i.times.map(t => esc(fmtKick(t))).join(' · ');
  const lines = [];
  if (inv) lines.push(`<div class="gpm"><span class="gpi">🕗</span><span><b>${esc(fmtKick(inv.time))}</b></span></div>`);
  if (v) lines.push(`<div class="gpm"><span class="gpi">📍</span><span><b>${esc(v.name)}</b>${v.city ? `<span class="gpm-city muted">${esc(v.city)}</span>` : ''}${v.nick ? `<span class="snick">“${esc(v.nick)}”</span>` : ''}</span></div>`);
  if (crewOf(g)) lines.push(`<div class="gpm"><span class="gpi">🎙️</span><span>${esc(crewText(g))}</span></div>`);
  let ctl = '';
  if (!done && inv) {
    ctl = (mineTeam || commish) && can ? `<div class="kcal"><button class="kresched" data-kcan="${esc(inv.id)}">${commish && !mineTeam ? 'Clear kickoff time' : 'Reschedule kickoff'}</button></div>` : '';
  } else if (!done && mineTeam && !can && isUserTeam(team(g.home)) && isUserTeam(team(g.away))) {
    ctl = `<p class="muted small" style="margin:0">Kickoff invites open once this game is in the current or next week.</p>`;
  } else if (can && (mineTeam || commish)) {
    const incoming = pend.filter(i => me && i.to === me.id), outgoing = pend.filter(i => me && i.from === me.id);
    ctl += incoming.map(i => `<div class="kinv"><div><b>Coach ${esc(i.fromName || '')}</b> wants to play at one of these. Tap the one that works:</div>
      <div class="kslots">${i.times.map(t => `<button class="gold sm" data-kacc="${esc(i.id)}|${t}">${esc(fmtKick(t))}</button>`).join('')}<button class="sm ghost" data-kdec="${esc(i.id)}">None work</button></div></div>`).join('');
    ctl += outgoing.map(i => `<div class="kinv"><div>Waiting on <b>Coach ${esc(i.toName || '')}</b> to pick: ${slots(i)}</div><button class="sm ghost" data-kcan="${esc(i.id)}" style="margin-top:6px">Cancel invite</button></div>`).join('');
    if (commish && !mineTeam) ctl += pend.map(i => `<div class="kinv muted small">Pending: Coach ${esc(i.fromName || '')} → Coach ${esc(i.toName || '')}: ${slots(i)}</div>`).join('');
    if (mineTeam && !outgoing.length) {
      if (!opp.uid) ctl += `<p class="muted small" style="margin:0">Coach ${esc(opp.coach || '')} hasn't linked an account yet, so they can't get invites.</p>`;
      else ctl += `<details class="kform"${incoming.length ? '' : ''}><summary>${incoming.length ? 'Suggest other options' : 'Set a kickoff with Coach ' + esc(opp.coach || '')}</summary><div class="muted small" style="margin:6px 0">Offer up to ${KICK_SLOTS} options for Coach ${esc(opp.coach || '')} to choose from: a day and part of the day (like Monday Night), or an exact time if you'd rather.</div>
          ${Array.from({ length: KICK_SLOTS }, (_, k) => kickSlot(k)).join('')}
          <button data-kinv="${esc(g.id)}" style="margin-top:8px">${incoming.length ? 'Counter with these times' : 'Send invite'}</button></details>`;
    }
  }
  return {
    meta: lines.length ? `<div class="gp-meta">${lines.join('')}</div>` : '',
    ctl: ctl ? `<div class="kcard kctl gp-kctl">${ctl}</div>` : '' };
}
async function kickAction(t) {
  const me = auth.profile, now = Date.now();
  try {
    if (t.dataset.kinv) {
      const g = D.games.find(x => x.id === t.dataset.kinv), opp = team(me.teamId === g.home ? g.away : g.home);
      // Each option is a day plus a part of the day (stored as that window's start) or an exact time.
      // A window that has already started today still counts until it's over (about 4 hours).
      const times = [...new Set($$('.kcard .kslot').map(r => {
        const day = r.querySelector('.kd').value, w = r.querySelector('.kw').value, x = r.querySelector('.kx').value;
        if (!day) return null;
        if (w === 'exact') return x ? new Date(`${day}T${x}:00`).getTime() : null;
        return windowTs(day, w);
      }).filter(t => t && (kickWindow(t) ? t > now - 4 * 3600e3 : t > now)))].sort((x, y) => x - y);
      if (!times.length) return alert('Pick at least one day (and an exact time if you chose that) that is still ahead.');
      const ops = [{ op: 'set', col: 'invites', id: newId(), merge: false, data: { gameId: g.id, season: g.season, week: g.week, from: me.id, to: opp.uid, fromName: me.name || '', toName: opp.coach || '', times, status: 'pending', ts: now } }];
      // A counter-offer closes the invite they sent you.
      pendingInvites(g).filter(i => i.to === me.id).forEach(i => ops.push({ op: 'set', col: 'invites', id: i.id, data: { status: 'declined', respondedAt: now } }));
      await batch(ops);
    } else if (t.dataset.kacc) {
      const [id, ts] = t.dataset.kacc.split('|'), inv = D.invites.find(i => i.id === id);
      if (!confirm(`Lock in kickoff for ${fmtKick(+ts)}?`)) return;
      const g = D.games.find(x => x.id === inv.gameId), ops = [{ op: 'set', col: 'invites', id, data: { status: 'accepted', time: +ts, respondedAt: now } }];
      pendingInvites(g).filter(i => i.id !== id && (i.to === me.id || i.from === me.id)).forEach(i => ops.push({ op: 'set', col: 'invites', id: i.id, data: { status: i.to === me.id ? 'declined' : 'cancelled', respondedAt: now } }));
      await batch(ops);
    } else if (t.dataset.kdec) {
      await put('invites', t.dataset.kdec, { status: 'declined', respondedAt: now });
    } else if (t.dataset.kcan) {
      const inv = D.invites.find(i => i.id === t.dataset.kcan);
      if (inv.status === 'accepted' && !confirm('Clear this kickoff time? You can then send new times.')) return;
      await put('invites', t.dataset.kcan, { status: 'cancelled', respondedAt: now });
    }
    await reload();
  } catch (err) { alert(friendlyError(err)); }
}

/* ---------- Win-chance chart (game preview) ---------- */
// Team colors can be very dark on our dark cards; lift them until the line reads.
// ---------- Line-chart colors ----------
// Every coach gets a color on the league charts. It comes from his school's two colors, in the shade that sits furthest
// from the coaches already placed (the league has a lot of red teams). The whole league is always colored together, in a
// fixed order, so a coach keeps the same color on every chart, whatever is sorted or filtered.
const okOf = hex => { const n = parseInt(String(hex).replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16) || 0, f = v => { v /= 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; };
  const r = f(n >> 16 & 255), g = f(n >> 8 & 255), b = f(n & 255), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), q = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b);
  return [.2104542553 * l + .793617785 * m - .0040720468 * q, 1.9779984951 * l - 2.428592205 * m + .4505937099 * q, .0259040371 * l + .7827717662 * m - .808675766 * q]; };
const okHex = (L, a, b) => { for (let k = 1; k >= 0; k -= .05) { const A = a * k, B = b * k, l = (L + .3963377774 * A + .2158037573 * B) ** 3, m = (L - .1055613458 * A - .0638541728 * B) ** 3, q = (L - .0894841775 * A - 1.291485548 * B) ** 3;
    const c = [4.0767416621 * l - 3.3077115913 * m + .2309699292 * q, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * q, -.0041960863 * l - .7034186147 * m + 1.707614701 * q];
    if (c.every(v => v > -.002 && v < 1.002)) return '#' + c.map(v => { v = Math.max(0, Math.min(1, v)); return Math.round((v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055) * 255).toString(16).padStart(2, '0'); }).join(''); } return '#cccccc'; };
const okGap = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
const _lc = new Map();
function lineColors(teams, taken = {}) {   // taken: colors already given out ({id: hex}), to stay clear of
  const list = teams.slice().sort((a, b) => String(a.id).localeCompare(String(b.id))), key = list.map(t => t.id + teamColor(t) + teamColor2(t)).join('|') + '#' + Object.values(taken).join();
  if (_lc.has(key)) return _lc.get(key);
  // Shades to choose from: the main color, then the second one, each at a few brightnesses that show on the dark card.
  // Grays are skipped, since a gray line looks switched off.
  const shades = t => [teamColor(t), teamColor2(t)].flatMap((hex, k) => { const [L, a, b] = okOf(hex), ch = Math.hypot(a, b);
    if (ch < .04) return L > .8 ? [{ hex: '#ffffff', w: .05 }] : [];
    const up = Math.max(1, .11 / ch);   // very dark or dull colors get enough color to be told apart
    return [.6, .68, .76, .85].map(l => ({ hex: okHex(l, a * up, b * up), w: k * .03 + Math.abs(l - Math.max(.6, Math.min(.85, L))) * .1 })); });
  const extra = [0, 40, 75, 110, 145, 180, 215, 250, 285, 320].flatMap(h => [.68, .82].map(l => ({ hex: okHex(l, .14 * Math.cos(h * Math.PI / 180), .14 * Math.sin(h * Math.PI / 180)), w: .14 })));
  const cand = list.map(t => [...shades(t), ...extra].map(c => ({ ...c, ok: okOf(c.hex) }))), at = [], used = Object.values(taken).map(okOf);
  const pick = i => cand[i].reduce((best, c) => { const near = Math.min(.14, ...used.map(u => okGap(u, c.ok)), ...at.map((x, j) => x && j !== i ? okGap(x.ok, c.ok) : 9)), v = near - c.w * .5; return !best || v > best.v ? { ...c, v } : best; }, null);
  for (let pass = 0; pass < 4; pass++) list.forEach((_, i) => at[i] = pick(i));
  const out = Object.fromEntries(list.map((t, i) => [t.id, at[i].hex])); _lc.set(key, out); return out;
}
function liftColor(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return '#9a9a9a';
  let [r, g, b] = [0, 2, 4].map(i => parseInt(m[1].slice(i, i + 2), 16));
  const lum = () => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  for (let i = 0; i < 12 && lum() < 0.42; i++) { r += (255 - r) * 0.18; g += (255 - g) * 0.18; b += (255 - b) * 0.18; }
  return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}
function colorGap(a, b) { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)); const x = p(a), y = p(b); return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]); }
function winChart(g, A, H) {
  const pts = winHistory(g); if (!pts.length) return '';
  const done = played(g), n = pts.length;
  const ca = liftColor(teamColor(A)); let ch = liftColor(teamColor(H));
  const same = colorGap(ca, ch) < 70; if (same) ch = '#e8e2e3';
  const narrow = innerWidth < 640, W = narrow ? 360 : 860, Ht = narrow ? 200 : 260, P = { l: 34, r: narrow ? 74 : 84, t: 12, b: 26 };
  const x = i => P.l + (n === 1 ? (W - P.l - P.r) / 2 : i * (W - P.l - P.r) / (n - 1)), y = v => P.t + (1 - v) * (Ht - P.t - P.b);
  const path = f => pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(f(p)).toFixed(1)}`).join('');
  const fa = p => 1 - p.p, fh = p => p.p;
  let svg = `<svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Win chance from matchup open to ${done ? 'kickoff' : 'now'}" class="wpsvg">`;
  [0, .25, .5, .75, 1].forEach(v => svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="${v === .5 ? '#4a3a40' : '#2b2024'}" ${v === .5 ? 'stroke-dasharray="4 4"' : ''}/><text x="${P.l - 6}" y="${y(v) + 4}" fill="#a69a9c" font-size="11" text-anchor="end">${v * 100}%</text>`);
  const step = Math.max(1, Math.ceil(n / (narrow ? 4 : 6)));
  pts.forEach((p, i) => { if (i % step === 0 || i === n - 1) { if (i !== n - 1 && n - 1 - i < step * 0.6) return; svg += `<text x="${x(i)}" y="${Ht - 7}" fill="#a69a9c" font-size="11" text-anchor="${i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}">${esc(p.label)}</text>`; } });
  svg += `<path d="${path(fa)}" fill="none" stroke="${ca}" stroke-width="2.5" stroke-linejoin="round"/><path d="${path(fh)}" fill="none" stroke="${ch}" stroke-width="2.5" stroke-linejoin="round"${same ? ' stroke-dasharray="6 4"' : ''}/>`;
  // Direct labels at the right end, nudged apart.
  const ends = [{ v: fa(pts[n - 1]), t: A, c: ca }, { v: fh(pts[n - 1]), t: H, c: ch }].map(e => ({ ...e, yy: y(e.v) })).sort((a, b) => a.yy - b.yy);
  if (ends[1].yy - ends[0].yy < 16) { const mid = (ends[0].yy + ends[1].yy) / 2; ends[0].yy = mid - 8; ends[1].yy = mid + 8; }
  ends.forEach(e => svg += `<circle cx="${x(n - 1)}" cy="${y(e.v)}" r="4" fill="${e.c}" stroke="#1a1416" stroke-width="2"/><text x="${x(n - 1) + 9}" y="${e.yy + 4}" fill="#f3eeee" font-size="12" font-weight="800">${esc(e.t.abbr || e.t.name)} ${Math.round(e.v * 100)}%</text>`);
  svg += `<g class="wpx" style="display:none"><line y1="${P.t}" y2="${Ht - P.b}" stroke="#a69a9c" stroke-width="1"/><circle r="4.5" fill="${ca}" stroke="#1a1416" stroke-width="2" class="wpa"/><circle r="4.5" fill="${ch}" stroke="#1a1416" stroke-width="2" class="wph"/></g>`;
  svg += `<rect x="${P.l}" y="0" width="${W - P.l - P.r}" height="${Ht}" fill="transparent" class="wphit"/></svg>`;
  const first = pts[0], last = pts[n - 1], mv = v => { const d = Math.round(v * 100); return d === 0 ? '<span class="muted">no change</span>' : `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</span>`; };
  const head = (t, c, now, open) => `<div class="wph-team"><i class="sw" style="background:${c}"></i><span class="wph-ab">${esc(t.abbr || t.name)}</span><b class="wph-v">${Math.round(now * 100)}%</b><span class="wph-mv">${mv(now - open)}</span></div>`;
  const data = esc(JSON.stringify({ pts: pts.map(p => ({ l: p.label, s: p.sub, p: p.p })), W, Ht, P, n, A: A.abbr || A.name, H: H.abbr || H.name, open: first.p }));
  const when = `${done ? 'Matchup open to kickoff' : 'Since the matchup opened'} · ${n} point${n === 1 ? '' : 's'}`;
  return `<div class="card wpchart" data-wp="${data}" data-when="${esc(when)}"><div class="row spread" style="align-items:flex-end;gap:6px 14px"><div><h3 style="margin:0">Win chance</h3><div class="muted small wph-when">${esc(when)}</div></div>
    <div class="wph">${head(A, ca, fa(last), fa(first))}${head(H, ch, fh(last), fh(first))}</div></div>
    <div class="wpwrap">${svg}</div><p class="muted small" style="margin:6px 0 0">${done ? 'How the model saw it from open to kickoff.' : 'Moves each time the lines re-price.'} Touch a point for details.</p></div>`;
}
// Crosshair + header readout for the win-chance chart.
function wpHover(e) {
  const card = e.target.closest && e.target.closest('.wpchart'); if (!card) return;
  const svg = card.querySelector('svg'), D0 = JSON.parse(card.dataset.wp), r = svg.getBoundingClientRect();
  const px = (e.touches ? e.touches[0].clientX : e.clientX) - r.left, vx = px / r.width * D0.W;
  const span = D0.W - D0.P.l - D0.P.r, i = D0.n === 1 ? 0 : Math.max(0, Math.min(D0.n - 1, Math.round((vx - D0.P.l) / span * (D0.n - 1))));
  const p = D0.pts[i], X = D0.P.l + (D0.n === 1 ? span / 2 : i * span / (D0.n - 1)), Y = v => D0.P.t + (1 - v) * (D0.Ht - D0.P.t - D0.P.b);
  const g = svg.querySelector('.wpx'); g.style.display = '';
  g.querySelector('line').setAttribute('x1', X); g.querySelector('line').setAttribute('x2', X);
  g.querySelector('.wpa').setAttribute('cx', X); g.querySelector('.wpa').setAttribute('cy', Y(1 - p.p));
  g.querySelector('.wph').setAttribute('cx', X); g.querySelector('.wph').setAttribute('cy', Y(p.p));
  const v = card.querySelectorAll('.wph-v'), m = card.querySelectorAll('.wph-mv');
  const mv = d => { d = Math.round(d * 100); return d === 0 ? '<span class="muted">no change</span>' : `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</span>`; };
  v[0].textContent = Math.round((1 - p.p) * 100) + '%'; v[1].textContent = Math.round(p.p * 100) + '%';
  m[0].innerHTML = mv((1 - p.p) - (1 - D0.open)); m[1].innerHTML = mv(p.p - D0.open);
  card.querySelector('.wph-when').textContent = p.s;
}
function wpReset(card) {
  if (!card || !card.dataset.wp) return;
  const D0 = JSON.parse(card.dataset.wp), p = D0.pts[D0.n - 1];
  card.querySelector('.wpx').style.display = 'none';
  const v = card.querySelectorAll('.wph-v'), m = card.querySelectorAll('.wph-mv');
  const mv = d => { d = Math.round(d * 100); return d === 0 ? '<span class="muted">no change</span>' : `<span class="${d > 0 ? 'up' : 'down'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</span>`; };
  v[0].textContent = Math.round((1 - p.p) * 100) + '%'; v[1].textContent = Math.round(p.p * 100) + '%';
  m[0].innerHTML = mv((1 - p.p) - (1 - D0.open)); m[1].innerHTML = mv(p.p - D0.open);
  card.querySelector('.wph-when').textContent = card.dataset.when;
}
document.addEventListener('pointermove', e => { if (e.target.closest && e.target.closest('.wpchart svg')) wpHover(e); });
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.wpchart svg')) wpHover(e); });
document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.wpchart svg'); if (c && !c.contains(e.relatedTarget)) wpReset(c.closest('.wpchart')); });
// Coach odds trend: "League" shows every coach week over week; picking a team isolates it (others fade).
const trendFmt = (v, isW) => v == null ? '–' : isW ? v.toFixed(1) : (v > 0 && v < 0.005 ? '<1%' : Math.round(v * 100) + '%');
function trendChart(hist) {
  if (!hist.length) return '<div class="empty">The chart starts once the season schedule is published.</div>';
  const teams = userTeams(); if (!teams.length) return '<div class="empty">No coaches assigned yet.</div>';
  const k = UI.metric, isW = k === 'expW', sel = teams.some(t => t.id === UI.trendTeam) ? UI.trendTeam : 'all', one = sel !== 'all';
  const narrow = innerWidth < 640, W = narrow ? 360 : 860, H = narrow ? 230 : 300, P = { l: narrow ? 32 : 40, r: narrow ? 62 : 72, t: 12, b: 26 };
  const n = hist.length, top = Math.max(0, ...teams.flatMap(t => hist.map(p => p.sim[t.id] ? p.sim[t.id][k] : 0)));
  // Percent charts zoom to the highest value (in 25% steps) so small odds are readable.
  const maxY = isW ? Math.max(1, ...teams.map(t => hist[0].sim[t.id]?.gp || 0)) : Math.min(1, Math.max(.25, Math.ceil(top * 1.08 * 4) / 4));
  const x = i => P.l + (n === 1 ? (W - P.l - P.r) / 2 : i * (W - P.l - P.r) / (n - 1)), y = v => P.t + (1 - v / maxY) * (H - P.t - P.b);
  const val = (t, i) => hist[i].sim[t.id] ? hist[i].sim[t.id][k] : 0;
  // League view: every coach has a color; the top three and your own team are drawn thicker, on top.
  const meId = myTeam()?.id, hi = new Set([...[...teams].sort((p, q) => val(q, n - 1) - val(p, n - 1)).slice(0, 3).map(t => t.id), meId]);
  const col = lineColors(teams);
  const ticks = isW ? [...Array(maxY + 1).keys()].filter(v => v % Math.ceil(maxY / 5) === 0) : maxY <= .5 ? [0, .1, .2, .3, .4, .5].filter(v => v <= maxY + 1e-9) : [0, .25, .5, .75, 1].filter(v => v <= maxY + 1e-9);
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Coach odds week over week" class="trsvg">`;
  ticks.forEach(v => svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="#2b2024"/><text x="${P.l - 6}" y="${y(v) + 4}" fill="#a69a9c" font-size="11" text-anchor="end">${isW ? v : Math.round(v * 100) + '%'}</text>`);
  const step = Math.max(1, Math.ceil(n / (narrow ? 5 : 10)));
  hist.forEach((p, i) => { if ((i % step === 0 && n - 1 - i >= step * 0.6) || i === n - 1) svg += `<text x="${x(i)}" y="${H - 7}" fill="#a69a9c" font-size="11" text-anchor="${i === 0 && n > 1 ? 'start' : i === n - 1 && n > 1 ? 'end' : 'middle'}">${esc(p.label)}</text>`; });
  const line = (t, attrs) => `<polyline fill="none" points="${hist.map((_, i) => x(i).toFixed(1) + ',' + y(val(t, i)).toFixed(1)).join(' ')}" stroke-linejoin="round" ${attrs}/>`;
  const order = one ? [...teams.filter(t => t.id !== sel), teams.find(t => t.id === sel)] : teams;
  (one ? order : [...teams.filter(t => !hi.has(t.id)), ...teams.filter(t => hi.has(t.id))]).forEach(t => {
    const me = t.id === sel;
    svg += one && !me ? line(t, `stroke="${col[t.id]}" stroke-width="1.2" opacity=".3"`) : line(t, `stroke="${col[t.id]}" stroke-width="${me ? 3 : hi.has(t.id) ? 3 : 1.6}"`);
    if (me) hist.forEach((_, i) => svg += `<circle cx="${x(i)}" cy="${y(val(t, i))}" r="3.5" fill="${col[t.id]}" stroke="#1a1416" stroke-width="1.5"/>`);
  });
  // Direct labels at the right end (all coaches in League view, just the pick otherwise), nudged apart.
  const ends = (one ? teams.filter(t => t.id === sel) : [...teams].sort((p, q) => val(q, n - 1) - val(p, n - 1)).slice(0, 3)).map(t => ({ t, yy: y(val(t, n - 1)), v: val(t, n - 1) })).sort((a, b) => a.yy - b.yy);
  for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 12) ends[i].yy = ends[i - 1].yy + 12;
  for (let i = ends.length - 1; i >= 0; i--) { const lim = i === ends.length - 1 ? H - P.b : ends[i + 1].yy - 12; if (ends[i].yy > lim) ends[i].yy = lim; }
  ends.forEach(e => svg += `<text x="${x(n - 1) + 7}" y="${e.yy + 4}" fill="#f3eeee" font-size="${one ? 12 : 10.5}" font-weight="800">${esc(e.t.abbr || e.t.name)}${one ? ' ' + trendFmt(e.v, isW) : ''}</text>`);
  svg += `<g class="trx" style="display:none"><line y1="${P.t}" y2="${H - P.b}" stroke="#a69a9c" stroke-width="1"/>${(one ? teams.filter(t => t.id === sel) : teams).map(t => `<circle r="${one ? 5 : 3.5}" fill="${col[t.id]}" stroke="#1a1416" stroke-width="1.5" data-tid="${esc(t.id)}"/>`).join('')}</g>`;
  svg += `<rect x="${P.l}" y="0" width="${W - P.l - P.r}" height="${H}" fill="transparent"/></svg>`;
  // Data for the hover layer.
  const data = { W, H, P, n, maxY, isW, one, sel, labels: hist.map(p => p.label), teams: teams.map(t => ({ id: t.id, ab: t.abbr || t.name, coach: t.coach, c: col[t.id], v: hist.map((_, i) => val(t, i)) })) };
  const picker = `<div class="trpick"><button data-trend="all" class="${one ? '' : 'on'}">League</button>${teams.map(t => `<button data-trend="${esc(t.id)}" class="${sel === t.id ? 'on' : ''}"><i class="sw" style="background:${col[t.id]}"></i>${esc(t.abbr || t.name)}</button>`).join('')}</div>`;
  return `${picker}<div class="trchart" data-tr="${esc(JSON.stringify(data))}"><div class="trread">${trendReadout(data, n - 1)}</div><div class="trwrap">${svg}</div></div>
    <p class="muted small" style="margin:6px 0 0">Touch or hover the chart to see any week. ${one ? 'Faded lines are the rest of the league.' : 'Tap a coach above to follow just their team.'}</p>`;
}
function trendReadout(D0, i) {
  const wk = D0.labels[i], when = wk === 'Pre' ? 'Preseason' : wk === 'Final' ? 'Final' : `Entering ${wk.replace('Wk', 'Week')}`;
  const chg = (t, j) => { if (j < 1) return ''; const d = D0.isW ? t.v[j] - t.v[j - 1] : Math.round(t.v[j] * 100) - Math.round(t.v[j - 1] * 100); const r = D0.isW ? Math.round(d * 10) / 10 : d; return r === 0 ? '' : `<span class="${r > 0 ? 'up' : 'down'}">${r > 0 ? '▲' : '▼'}${Math.abs(r)}</span>`; };
  if (D0.one) {
    const t = D0.teams.find(x => x.id === D0.sel), d0 = D0.isW ? t.v[i] - t.v[0] : Math.round(t.v[i] * 100) - Math.round(t.v[0] * 100), r0 = D0.isW ? Math.round(d0 * 10) / 10 : d0;
    const rank = [...D0.teams].sort((a, b) => b.v[i] - a.v[i]).findIndex(x => x.id === t.id) + 1;
    return `<div class="trone"><div><span class="muted small">${esc(when)}</span><div class="trbig"><i class="sw" style="background:${t.c}"></i>${esc(t.ab)} <b>${trendFmt(t.v[i], D0.isW)}</b></div></div>
      <div class="trstats"><span>${chg(t, i) || '<span class="muted">–</span>'} <em>vs prior week</em></span><span>${r0 === 0 ? '<span class="muted">–</span>' : `<span class="${r0 > 0 ? 'up' : 'down'}">${r0 > 0 ? '▲' : '▼'}${Math.abs(r0)}</span>`} <em>since preseason</em></span><span><b>#${rank}</b> <em>of ${D0.teams.length} coaches</em></span></div></div>`;
  }
  const rows = [...D0.teams].sort((a, b) => b.v[i] - a.v[i]);
  return `<div class="muted small" style="margin-bottom:6px">${esc(when)}</div><ol class="trlist" style="grid-template-rows:repeat(${Math.ceil(rows.length / 2)},auto)">${rows.map(t => `<li data-trend="${esc(t.id)}"><i class="sw" style="background:${t.c}"></i><span class="ab">${esc(t.ab)}</span><b>${trendFmt(t.v[i], D0.isW)}</b>${chg(t, i)}</li>`).join('')}</ol>`;
}
function trHover(e) {
  const card = e.target.closest('.trchart'), svg = card.querySelector('svg'), D0 = JSON.parse(card.dataset.tr), r = svg.getBoundingClientRect();
  const vx = ((e.touches ? e.touches[0].clientX : e.clientX) - r.left) / r.width * D0.W, span = D0.W - D0.P.l - D0.P.r;
  const i = D0.n === 1 ? 0 : Math.max(0, Math.min(D0.n - 1, Math.round((vx - D0.P.l) / span * (D0.n - 1))));
  if (card.dataset.i === String(i)) return; card.dataset.i = i;
  const lo = D0.minY || 0, X = D0.P.l + (D0.n === 1 ? span / 2 : i * span / (D0.n - 1)), Y = v => D0.P.t + (1 - (v - lo) / (D0.maxY - lo)) * (D0.H - D0.P.t - D0.P.b);
  const g = svg.querySelector('.trx'); g.style.display = '';
  g.querySelector('line').setAttribute('x1', X); g.querySelector('line').setAttribute('x2', X);
  g.querySelectorAll('circle').forEach(c => { const t = D0.teams.find(z => z.id === c.dataset.tid), v = t.v[i]; c.style.display = v == null ? 'none' : ''; if (v != null) { c.setAttribute('cx', X); c.setAttribute('cy', Y(v)); } });
  card.querySelector('.trread').innerHTML = D0.kind === 'cb' ? cbReadout(D0, i) : trendReadout(D0, i);
}
function trReset(card) {
  const D0 = JSON.parse(card.dataset.tr); delete card.dataset.i;
  card.querySelector('.trx').style.display = 'none'; card.querySelector('.trread').innerHTML = D0.kind === 'cb' ? cbReadout(D0, D0.n - 1) : trendReadout(D0, D0.n - 1);
}
document.addEventListener('pointermove', e => { if (e.target.closest && e.target.closest('.trchart svg')) trHover(e); });
document.addEventListener('input', e => { if (e.target.id === 'altRange') altShow(+e.target.value); });
document.addEventListener('keydown', e => { const r = e.target.closest && e.target.closest('.h2hr'); if (r && (e.key === 'Enter' || e.key === ' ') && !e.target.closest('a')) { e.preventDefault(); r.click(); } });
document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('.cbtrendbox')) UI.cbTrendOpen = e.target.open; }, true);
document.addEventListener('pointerdown', e => { if (e.target.closest && e.target.closest('.trchart svg')) trHover(e); });
document.addEventListener('pointerout', e => { const c = e.target.closest && e.target.closest('.trchart svg'); if (c && !c.contains(e.relatedTarget)) trReset(c.closest('.trchart')); });

/* ---------- YouTube live pop-up ---------- */
const YT_CHANNEL = 'https://youtube.com/@originalentertainingcrackers';
let autoLive = { live: false };
async function checkLive() {
  try { const r = await fetch('live.json?t=' + Date.now(), { cache: 'no-store' }); if (r.ok) autoLive = await r.json(); } catch (e) { /* ignore */ }
  showLive();
}
// Manual switch expires after 6 hours; the automatic status only counts if the checker confirmed it in the last 25 minutes.
const MANUAL_TTL = 6 * 3600e3, AUTO_TTL = 25 * 60e3;
function liveInfo() {
  const m = D.league.live, now = Date.now();
  if (m && m.on && m.since && now - m.since < MANUAL_TTL) return { key: 'm:' + m.since, url: m.url || YT_CHANNEL + '/live', title: m.title || 'OEC is live on YouTube' };
  if (autoLive.live && autoLive.checkedAt && now - autoLive.checkedAt < AUTO_TTL) {
    const st = (autoLive.streams || []).filter(x => x && x.videoId);
    return { key: 'a:' + (st.length ? st.map(x => x.videoId).sort().join(',') : autoLive.videoId), url: autoLive.url || YT_CHANNEL + '/live', title: autoLive.title || 'OEC is live on YouTube', streams: st };
  }
  return null;
}
function showLive() {
  let el = document.getElementById('livePop');
  const info = liveInfo();
  let dismissed = ''; try { dismissed = localStorage.getItem('oecLiveDismissed') || ''; } catch (e) { /* ignore */ }
  if (!info || dismissed === info.key) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'livePop'; el.className = 'livepop'; document.body.appendChild(el); }
  el.innerHTML = `<button class="lp-x" data-livex="${esc(info.key)}" aria-label="Close">✕</button>
    ${info.streams?.length > 1
      ? `<div class="lp-badge"><i></i>${info.streams.length} STREAMS LIVE</div><div class="lp-title">Multiple streams</div>
        ${info.streams.map(x => `<a class="btn lp-go lp-multi" href="${esc(x.url)}" target="_blank" rel="noopener">▶ ${esc(x.title || 'Watch on YouTube')}</a>`).join('')}`
      : `<div class="lp-badge"><i></i>LIVE NOW</div><div class="lp-title">${esc(info.title)}</div>
    <a class="btn lp-go" href="${esc(info.url)}" target="_blank" rel="noopener">▶ Watch on YouTube</a>`}`;
}
setInterval(() => { if (!document.hidden) checkLive(); }, 60000);   // re-checks live.json / expiry while the page is on screen; no database reads
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkLive(); });

/* ---------- Game preview / recap page ---------- */
const pct0 = p => Math.round(p * 100) + '%';
const possN = n => /s$/i.test(n) ? n + "'" : n + "'s";
// Season numbers for one team: ATS, O/U, scoring, underdog record (forfeits skipped).
// Conference record for a past season: teams count as members if a league coach ran them that season
// (or they were in that season's saved alignment), since a team's current "conf" may have changed since.
function seasonMembers(season) {
  if (season === D.league.season) return new Set(leagueTeams().map(t => t.id));
  const m = new Set(), a = (D.league.align || {})[season];
  if (a && !a._one) Object.keys(a).forEach(k => k !== '_one' && m.add(k));
  D.games.filter(g => g.season === season).forEach(g => ['home', 'away'].forEach(sd => { const c = coachOf(g, sd); if (c && c !== 'CPU') m.add(g[sd]); }));
  return m;
}
function confRecOf(tid, season) {
  if (season === D.league.season) { const r = records(season)[tid]; return { w: r ? r.cw : 0, l: r ? r.cl : 0 }; }
  const M = seasonMembers(season); let w = 0, l = 0;
  D.games.filter(g => g.season === season && played(g) && (g.type || 'reg') === 'reg' && (g.home === tid || g.away === tid) && M.has(g.home) && M.has(g.away))
    .forEach(g => ((g.home === tid) === (+g.homeScore > +g.awayScore) ? w++ : l++));
  return { w, l };
}
// Over/under record as "13 O, 8 U" (plus pushes).
const fmtOU = a => a[0] + a[1] + (a[2] || 0) ? `${a[0]}-${a[1]}${a[2] ? `-${a[2]}` : ''}` : '–';   // overs-unders(-pushes)   // no games yet: a dash, like the other rows
// History: one Season Awards card with a centered season picker (newest first).
// Award icon by category, and a player winner's name without the team and position typed after it.
const awardIcon = a => { const n = String(a || '').toLowerCase(); return /coach/.test(n) ? '🏅' : /defens/.test(n) ? '🛡️' : /offens/.test(n) ? '⚡' : /special|kick|punt/.test(n) ? '🦶' : /player|mvp|heisman|freshman|rookie/.test(n) ? '⭐' : /game of the year/.test(n) ? '🎬' : '🏆'; };
function playerWinner(a) {
  const w = String(a.winner || '').trim();
  // Older winners were typed as "B. Hopson, KENN MIKE": positions aren't tracked anymore, and the team shows as a
  // plate next to the name, so only the name is kept.
  const m = w.match(/^(.*?),\s*[A-Z&]{2,5}(?:\s+[A-Z0-9]{1,5})?$/);
  return esc(m ? m[1] : w);
}
// One award as a row: icon, award name, and the winner (team plate, coach or player).
function awardRow(h, a) {
  const isTeam = a.team && String(a.winner || '').trim().toLowerCase() === String(team(a.team).name || '').toLowerCase();
  const g = awardGame(h, a), coach = /coach of the year/i.test(a.award || '') ? coachName(a.winner) : '';
  const who = g ? `<a class="reclink" href="#game/${esc(g.id)}"><b>${esc(a.winner)}</b></a><small>${esc(team(g.away).abbr || team(g.away).name)} ${g.awayScore} @ ${esc(team(g.home).abbr || team(g.home).name)} ${g.homeScore}</small>`
    : isTeam ? chip(a.team, { season: h.season, rank: false })
    : coach ? `<span class="aw-who"><a href="#coach/${slug(coach)}"><b>Coach ${esc(coach)}</b></a>${a.team ? chip(a.team, { abbr: true, season: h.season, rank: false }) : ''}</span>`
    : `<span class="aw-who"><b>${playerWinner(a)}</b>${a.team ? chip(a.team, { abbr: true, season: h.season, rank: false }) : ''}</span>`;
  return `<div class="aw-it"><span class="aw-ic" aria-hidden="true">${awardIcon(a.award)}</span><span class="aw-t"><span class="aw-name">${esc(a.award)}</span><span class="aw-win">${who}</span></span></div>`;
}
const awardsTable = h => `<div class="aw-list">${h.awards.map(a => awardRow(h, a)).join('')}</div>`;
// League Record Book (History): all-time marks for games, coaches and the Sportsbook. Each one opens its game or coach.
function recordBookHtml() {
  const R = recordBook(), groups = [...new Set(RECORDS.map(r => r.g))];
  const row = r => { const x = R[r.k]; if (!x) return '';
    const body = `<span class="rb-ic" aria-hidden="true">${r.i}</span><span class="rb-t"><small>${esc(r.n)}</small><b>${esc(x.who)}</b><span>${esc(x.sub)}</span></span><span class="rb-v"><b>${esc(x.val)}</b><small>${esc(x.unit)}</small></span>`;
    return x.href ? `<a class="rb-r" href="${esc(x.href)}">${body}</a>` : `<div class="rb-r">${body}</div>`; };
  const cards = groups.map(gr => { const rows = RECORDS.filter(r => r.g === gr).map(row).join(''); return rows ? `<div class="card rbook"><h3>${esc(gr)}</h3>${rows}</div>` : ''; }).join('');
  return cards ? `<h2>Record Book</h2><p class="h2sub">All-time league records. Tap one for the game or the coach.</p><div class="rbgrid">${cards}</div>` : '';
}
function seasonAwardsCard(H) {
  const hs = H.filter(h => (h.awards || []).length); if (!hs.length) return '';
  const h = hs.find(x => x.season === +UI.awSeason) || hs[0];
  return `<h2>Season Awards</h2><p class="h2sub">Who the league voted best each season.</p><div class="card"><div class="row" style="justify-content:center;margin-bottom:6px"><select data-awseason aria-label="Season">${hs.map(x => `<option value="${x.season}" ${x === h ? 'selected' : ''}>Season ${seasonNum(x.season)}</option>`).join('')}</select></div>
    ${awardsTable(h)}</div>`;
}
// Home page in the offseason: the season just finished, its champion and award winners, until the next season is published.
function offseasonAwardsCard() {
  const L = D.league; if (L.phase !== PHASES.PRE) return '';
  const h = D.history.find(x => x.season === L.season); if (!h || !(h.awards || []).length) return '';
  const champ = h.champTeam ? `<div class="awchamp">🏆 <b>League Champion:</b> ${chip(h.champTeam, { season: h.season, rank: false })}${h.champCoach && h.champCoach !== 'CPU' ? ` · <a href="#coach/${slug(h.champCoach)}">${esc(h.champCoach)}</a>` : ''}</div>` : '';
  return `<div class="card gotw awhome"><span class="ribbon">🏆 Season ${seasonNum(h.season)} Awards</span>${champ}${awardsTable(h)}<p class="small" style="margin:8px 0 0;text-align:center"><a href="#history/awards">Every season's winners →</a></p></div>`;
}
// Once the season is finalized and the awards are in, everyone sees them in a pop-up the first time they open the site
// (once per season per device).
function awardsPopup() {
  const L = D.league; if (!L || L.phase !== PHASES.PRE || $('#modal').innerHTML.trim()) return;
  const h = D.history.find(x => x.season === L.season); if (!h || !(h.awards || []).length) return;
  let seen = ''; try { seen = localStorage.getItem('oecAwardsSeen') || ''; } catch (e) {}
  if (seen === String(h.season)) return;
  try { localStorage.setItem('oecAwardsSeen', String(h.season)); } catch (e) {}
  const champ = h.champTeam ? `<div class="awchamp">🏆 <b>League Champion:</b> ${chip(h.champTeam, { season: h.season, rank: false })}${h.champCoach && h.champCoach !== 'CPU' ? ` · ${esc(h.champCoach)}` : ''}</div>` : '';
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card awpop" style="max-width:480px;max-height:90vh;overflow:auto">
    <h2 style="margin-top:0;text-align:center">🏆 Season ${seasonNum(h.season)} Awards</h2><p class="muted small" style="text-align:center;margin-top:0">The ${SN(h.season)} league awards are in.</p>
    ${champ}${awardsTable(h)}
    <div class="row" style="margin-top:12px;justify-content:center"><button class="gold" data-close="1">Nice</button><a class="btn ghost" href="#history/awards" data-close="1">See all the awards →</a></div></div></div>`;
}
// Home: while awards voting is open, a card that takes coaches straight to their ballot.
function awardsVoteCard() {
  const L = D.league, A = L.awards || {}; if (!A.open) return '';
  const me = auth.profile, coach = me && me.teamId;
  const mine = coach && D.ballots.find(b => b.season === L.season && b.uid === me.id);
  const msg = !me ? 'League coaches vote on the season awards. Log in to cast your ballot.' : !coach ? 'League coaches are voting on the season awards now. Winners are announced after bowl season.'
    : mine ? 'Your ballot is in. You can change it until voting closes after bowl season.' : "You haven't voted yet. MVP, Coach of the Year, Game of the Year and more. Voting closes after bowl season.";
  const btn = !me ? '<a class="btn" href="#account">Log in to vote →</a>' : coach ? `<a class="btn${mine ? ' ghost' : ' gold'}" href="#vote/awards">${mine ? 'Review my ballot →' : 'Cast my ballot →'}</a>` : '<a class="btn ghost" href="#vote/awards">See the ballot →</a>';
  return `<div class="card gotw awvote"><span class="ribbon">🗳️ Season ${seasonNum(L.season)} Awards · Voting Open</span><p style="margin:6px 0 10px;text-align:center">${msg}</p><div style="text-align:center">${btn}</div></div>`;
}
// ---- Preseason picks ----
// Vote page: the ballot while picks are open; afterwards everyone's picks, and once the awards are in, who called it.
// Preseason picks: until this coach's own pick has actually been read, nothing claims they still need to make it (no
// to-do item, vote pill or "make your picks" button). That avoids the "your picks aren't in" flash when the app opens
// before the read finishes. A read that hasn't happened yet is started here, and the page redraws when it lands.
let pkTry = 0;
function myPicksReady() {
  const me = auth.user; if (!picksOpen() || !me) return true;
  if (D.picksLoaded || D.picksFor === me.uid + '|' + D.league.season) return true;
  if (Date.now() - pkTry > 5000) { pkTry = Date.now(); loadPicks().then(() => { if (D.picksFor) route(); }).catch(() => { }); }
  return false;
}
function picksSection(s, me, canVote) {
  const L = D.league, open = picksOpen(), pp = L.prePicks;
  const mine = me && D.picks.find(p => p.season === s && p.uid === me.id), P = (mine && mine.picks) || {};
  const head = `<h2 id="picks">🔮 ${SN(s)} Preseason Picks</h2>`;
  if (open && me && !myPicksReady()) return head + '<div class="card muted" style="text-align:center">Loading your picks…</div>';
  if (open) {
    const dis = canVote ? '' : 'disabled', teams = leagueTeams().slice().sort((a, b) => a.name.localeCompare(b.name)), coaches = awardCoaches();
    const field = d => d.type === 'coach'
      ? `<select data-pk="${d.key}" ${dis} aria-label="${esc(d.label)}"><option value="">Pick a coach</option>${coaches.map(c => `<option ${P[d.key] === c ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>`
      : `<select data-pk="${d.key}" ${dis} aria-label="${esc(d.label)}"><option value="">Pick a team</option>${teams.map(t => `<option value="${esc(t.id)}" ${P[d.key] === t.id ? 'selected' : ''}>${esc(t.name)}${t.coach ? ` (${esc(t.coach)})` : ''}</option>`).join('')}</select>`;
    return head + `<div class="card awballot"><p class="muted small" style="margin-top:0">Call the season before it starts. Picks lock when the first game of the season is in, then everyone's picks go public. After the awards are announced, see who called it.</p>
      ${PICK_DEFS.map(d => `<div class="awcat"><h3>${d.key === 'champ' ? '🏆 ' : d.key === 'coty' ? '🏅 ' : ''}${esc(d.label)}</h3>${field(d)}</div>`).join('')}
      ${canVote ? `<button data-act="prepicks" style="margin-top:12px">${mine ? 'Update my picks' : 'Lock in my picks'}</button> <span id="pkmsg" class="muted"></span>` : ''}</div>`;
  }
  // Closed: show the season's picks (the season being viewed, or the last one that had picks).
  if (!D.picksLoaded) { loadPicks().then(() => { if (location.hash.startsWith('#vote')) route(); }); return ''; }
  const seasons = [...new Set(D.picks.map(p => p.season))].sort((a, b) => b - a), ps = seasons.includes(s) ? s : seasons[0];
  if (ps == null) return pp && pp.season === s ? head + '<div class="card empty">Nobody made preseason picks this season.</div>' : '';
  const all = D.picks.filter(p => p.season === ps), ans = pickAnswers(ps);
  const name = (d, v) => d.type === 'coach' ? esc(v) : chip(v, { season: ps, rank: false });
  const score = {}; if (ans) all.forEach(p => score[p.coach] = PICK_DEFS.filter(d => ans[d.key] && p.picks?.[d.key] && (d.type === 'coach' ? String(ans[d.key]).toLowerCase() === String(p.picks[d.key]).toLowerCase() : ans[d.key] === p.picks[d.key])).length);
  const cats = PICK_DEFS.map(d => {
    const by = {}; all.forEach(p => { const v = p.picks?.[d.key]; if (v) (by[v] = by[v] || []).push(p.coach); });
    const rows = Object.entries(by).sort((a, b) => b[1].length - a[1].length); if (!rows.length) return '';
    const hit = v => ans && ans[d.key] && (d.type === 'coach' ? String(ans[d.key]).toLowerCase() === String(v).toLowerCase() : ans[d.key] === v);
    return `<div class="awcat"><h3>${esc(d.label)}${ans && ans[d.key] ? ` <span class="muted small">· winner: ${name(d, ans[d.key])}</span>` : ''}</h3>
      ${rows.map(([v, cs]) => `<div class="pkrow${hit(v) ? ' hit' : ''}"><span>${hit(v) ? '✅ ' : ''}${name(d, v)}</span><span class="muted small">${cs.map(esc).join(', ')}</span></div>`).join('')}</div>`;
  }).join('');
  const board = ans ? `<div class="awcat"><h3>🎯 Who called it</h3>${Object.entries(score).sort((a, b) => b[1] - a[1]).map(([c, n], i) => `<div class="pkrow${i === 0 && n ? ' hit' : ''}"><span>${esc(c)}</span><b>${n} of ${PICK_DEFS.length}</b></div>`).join('')}</div>` : '';
  return `<h2 id="picks">🔮 ${ps} Preseason Picks</h2><div class="card awballot"><p class="muted small" style="margin-top:0">${ans ? 'How everyone\'s preseason calls turned out.' : `Locked in before the first game. ${all.length} coach${all.length === 1 ? '' : 'es'} made picks; results come with the season awards.`}</p>${board}${cats}</div>`;
}
// Home: while picks are open, a card that takes coaches to them.
// ---- Home, signed-in coach ----
// My Team: record, bankroll and the next game, with a scouting report on that opponent.
function myTeamCard(me, T) {
  const L = D.league, s = S(), R = records(s)[T.id] || { w: 0, l: 0 }, bal = bankroll(me.id).balance, rk = rankOf(T.id);
  const g = nextGameOf(T.id), myCoach = canonCoach(T.coach || '');
  const head = `<div class="mt-head"><i class="plate big" style="${plateCss(T)}">${esc(T.abbr || T.name)}</i>
    <div class="mt-name"><a href="#team/${esc(T.id)}">${rk ? `<span class="rk">#${rk}</span> ` : ''}${esc(T.name)}</a><span>Coach ${esc(T.coach)} · ${R.w}-${R.l}${T.ovr ? ` · ${T.ovr} OVR` : ''}</span></div>
    <div class="mt-bal"><b><i class="ccoin" aria-hidden="true"></i>${bal.toLocaleString()}</b><span>Crackers</span></div></div>`;
  let next = '';
  if (!g) next = `<div class="mt-next"><div class="mt-k">Next game</div><div class="mt-v">${L.phase === PHASES.PRE ? 'The season is over. Next season starts when it is published.' : 'No games left on your schedule.'}</div></div>`;
  else {
    const home = g.home === T.id, opp = team(home ? g.away : g.home), oppCoach = coachOf(g, home ? 'away' : 'home'), l = lineOf(g);
    const p = l && l.pHome != null ? (home ? l.pHome : 1 - l.pHome) : null, my = l && l.spread != null ? (home ? l.spread : -l.spread) : null;
    const when = g.type === 'ccg' ? 'League Title' : g.type === 'cct' ? `${g.conf || 'Conference'} Title` : g.type === 'cfp' ? (CFP_ROUNDS[+g.round] || 'Playoff') : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkOf(g), ko = kickoffOf(g);
    const gap = g.week > L.week && (g.type || 'reg') === 'reg' ? ` (no game ${g.week - L.week === 1 ? wkName(L.week) : `until ${wkName(g.week)}`})` : '';
    next = `<a class="mt-next" href="#game/${esc(g.id)}"><div class="mt-k">Next game · <b>${esc(when)}</b>${esc(gap)}${ko ? ` · 🕗 ${esc(fmtKick(ko, true))}` : ''}</div>
      <div class="mt-row"><span class="mt-v">${g.neutral ? 'vs' : home ? 'vs' : 'at'} ${rankName(opp.id)}</span>${my != null ? `<span class="mt-line ${my <= 0 ? 'fav' : 'dog'}">${esc(T.abbr || T.name)} ${esc(fmtLine(my))}</span>` : ''}</div>
      ${p != null ? `<div class="mt-bar" style="background:${esc(teamColor(opp))}"><i style="width:${Math.round(p * 100)}%;background:${esc(teamColor(T))}"></i></div><div class="mt-sub"><span>${esc(T.abbr || T.name)} win chance ${Math.round(p * 100)}%</span><span>${oppCoach && oppCoach !== 'CPU' ? `Coach ${esc(oppCoach)}` : 'CPU'}</span></div>` : ''}</a>`;
    next += scoutingReport(g, T, opp, myCoach, oppCoach);
  }
  return `<section class="card myteam" aria-labelledby="mtH"><div class="mt-title"><h2 id="mtH">My Team</h2><span>Your record, bankroll and next opponent</span></div>${head}${next}</section>`;
}
// Scouting report: facts from the league's own history about the next opponent and its coach.
function scoutingReport(g, T, opp, myCoach, oppCoach) {
  const pts = [], s = S(), userOpp = oppCoach && oppCoach.toUpperCase() !== 'CPU', key = x => canonCoach(x || '').toLowerCase();
  if (userOpp && myCoach) {
    const meets = D.games.filter(x => played(x) && !x.forfeit && ((key(coachOf(x, 'home')) === key(myCoach) && key(coachOf(x, 'away')) === key(oppCoach)) || (key(coachOf(x, 'away')) === key(myCoach) && key(coachOf(x, 'home')) === key(oppCoach))))
      .sort((a, b) => b.season - a.season || b.week - a.week);
    if (meets.length) {
      let w = 0, l = 0, mg = 0;
      meets.forEach(x => { const mine = key(coachOf(x, 'home')) === key(myCoach) ? 'home' : 'away', d = mine === 'home' ? x.homeScore - x.awayScore : x.awayScore - x.homeScore; mg += d; d > 0 ? w++ : l++; });
      const avg = Math.round(Math.abs(mg) / meets.length);
      pts.push(`You're <b>${w}-${l}</b> against ${esc(oppCoach)}${avg ? `, ${mg >= 0 ? 'winning' : 'losing'} by <b>${avg}</b> a game on average` : ''}.`);
      const x = meets[0], A = team(x.away), H = team(x.home);
      pts.push(`Last meeting: ${SN(x.season)}, ${esc(wkOf(x))}, <b>${esc(A.abbr || A.name)} ${x.awayScore}, ${esc(H.abbr || H.name)} ${x.homeScore}</b>.`);
    } else pts.push(`First time you've faced ${esc(oppCoach)}.`);
    const cs = coachStats()[Object.keys(coachStats()).find(k => key(k) === key(oppCoach))];
    if (cs) { let w = 0, l = 0; Object.values(cs.vs || {}).forEach(v => { w += v.w; l += v.l; }); const first = Math.min(...cs.seasons);
      if (w + l >= 4) pts.push(`${esc(oppCoach)} is <b>${w}-${l}</b> against league coaches since ${first}.`); }
  }
  const sg = D.games.filter(x => x.season === s && played(x) && !x.forfeit && (x.home === opp.id || x.away === opp.id));
  const pg = (gs, id) => gs.reduce((t, x) => t + (x.home === id ? +x.awayScore : +x.homeScore), 0) / gs.length;
  if (sg.length >= 2) pts.push(`${esc(opp.abbr || opp.name)} is giving up <b>${pg(sg, opp.id).toFixed(1)} points a game</b> this season.`);
  else { const lg = D.games.filter(x => x.season === s - 1 && played(x) && !x.forfeit && (x.home === opp.id || x.away === opp.id)); if (lg.length >= 3) pts.push(`${esc(opp.abbr || opp.name)} gave up <b>${pg(lg, opp.id).toFixed(1)} a game</b> last season.`); }
  if (T.ovr && opp.ovr) pts.push(`Ratings: ${esc(T.name)} <b>${T.ovr}</b> OVR, ${esc(opp.name)} <b>${opp.ovr}</b>.`);
  { const inj = injList(opp.id); if (inj.length) pts.push(`🩹 ${esc(opp.abbr || opp.name)} injuries: ${inj.join(', ')}.`); }
  // The opponent's highest-rated players this season (broadcast ratings), by name and average rating only.
  if (AI.moms) { const tp = teamPlayers(opp.id, s).filter(p => p.grade && !isOut(opp.id, p.name)).slice(0, 2);
    if (tp.length) pts.push(`Highest rated for ${esc(opp.abbr || opp.name)}: ${tp.map(p => `${p.pos ? esc(p.pos) + ' ' : ''}<b>${esc(shortName(p.name))}</b> (${fmtRate(p.grade)} avg${p.games > 1 ? ` over ${p.games} games` : ''})`).join(', ')}.`); }
  if (!pts.length) return '';
  return `<details class="scout" open><summary>Scouting report: ${esc(opp.name)}</summary><ul>${pts.map(t => `<li>${t}</li>`).join('')}</ul><a href="#game/${esc(g.id)}">Full game preview →</a></details>`;
}
// To-do list: what's waiting on this coach right now, each a tap away. Empty = all caught up.
// Commissioner's Desk: a signed note from the league office at the top of Home.
function deskCard(dk) {
  const at = dk.at || D.league.advancedAt;
  return `<section class="card desk" aria-labelledby="deskH"><div class="desk-tag"><span id="deskH"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4M8 21h8"/></svg>Commissioner's Desk</span><small>From the league office</small></div>
    <div class="desk-body">${esc(dk.text)}</div>
    <div class="desk-foot"><img src="logo.webp" alt=""><span><span><b>${dk.by ? `Coach ${esc(dk.by)}` : 'The Commissioner'}</b>${dk.by ? ' · Commissioner' : ''}</span>${at ? `<small>Posted ${esc(fmtAdvance(at))}</small>` : ''}</span></div></section>`;
}
// Ballots still waiting on the signed-in coach: the next Game of the Week, season awards, preseason picks.
// Drives the dot on the League tab and Vote tab, the header pill and the to-do list.
function openBallots() {
  const me = auth.profile, L = D.league, s = S(); if (!me || !me.teamId) return [];
  const out = [], nw = L.week + 1;
  if (picksOpen() && myPicksReady() && !D.picks.some(p => p.season === s && p.uid === me.id)) out.push({ k: 'picks', href: '#vote/picks', label: 'Preseason picks' });
  if (L.awards?.open && !D.ballots.some(b => b.season === s && b.uid === me.id)) out.push({ k: 'awards', href: '#vote/awards', label: 'Season awards' });
  const nextG = L.phase === PHASES.REG ? D.games.filter(x => x.season === s && x.week === nw && (x.type || 'reg') === 'reg' && (!tiered(s) || isUU(x))) : [];
  if (nextG.length > 1 && !D.gotw.some(v => !v.kind && v.season === s && v.week === nw && v.uid === me.id)) out.push({ k: 'gotw', href: '#vote', label: `${wkName(nw)} Game of the Week`, n: nextG.length });
  const pw = potwWeek();
  if (pw != null && !myPotw(s, pw) && potwCandidates(s, pw).length) out.push({ k: 'potw', href: '#vote/potw', label: `${wkName(pw)} Player of the Week` });
  return out;
}
const myPotw = (s, w) => { const me = auth.profile; return me ? D.gotw.find(v => v.kind === 'potw' && v.season === s && v.week === w && v.uid === me.id) : null; };
const UNIT_NAME = { O: 'Offense', D: 'Defense', ST: 'Special teams' };
// Player of the Week: voted during the week AFTER the games (potwWeek = last week). The ballot is the ONE top-rated player
// from each team that played that week, filling in as ratings are published; voting closes when the league advances.
const potwGames = (s, w) => D.games.filter(g => g.season === s && g.week === w && ['reg', 'ccg', 'cct'].includes(g.type || 'reg') && isUU(g) && !g.forfeit);
function potwSection(s, me, canVote) {
  const pw = potwWeek(); if (pw == null) return '';
  const last = potwLast(), lastHtml = last ? `<a class="potw-last" href="${last.gameId ? '#game/' + esc(last.gameId) : '#vote'}"><span aria-hidden="true">🏅</span><span><b>${esc(wkName(last.week, last.season))} winner: ${esc(last.name)}</b><small>${esc(last.teamName || (last.team ? team(last.team).name : ''))}${last.line ? ' · ' + esc(last.line) : ''}${last.votes ? ` · ${last.votes} vote${last.votes === 1 ? '' : 's'}` : ''}</small></span></a>` : '';
  const games = potwGames(s, pw);
  if (!games.length) return lastHtml ? `<h2 id="potw">Player of the Week</h2><div class="card">${lastHtml}</div>` : '';
  const cands = potwCandidates(s, pw), tally = potwTally(s, pw), mine = myPotw(s, pw), wn = esc(wkName(pw, s));
  const byKey = Object.fromEntries(cands.map(c => [c.key, c])), teamsIn = new Set(games.flatMap(g => [g.home, g.away]));
  const ab = id => esc(team(id).abbr || team(id).name), pos = c => c.pos || UNIT_NAME[c.unit] || '';
  const missing = teamsIn.size - cands.length;
  const intro = `<p class="muted small" style="margin-top:0">The top-rated player from each team in a user vs user game in ${wn}. Only streamed games count, once their player ratings are published. ${missing > 0 ? `${cands.length ? `${cands.length} of ${teamsIn.size} teams are on the ballot so far; the rest join` : 'Players show up'} as streamed games are rated.` : 'Every team is on the ballot.'} Voting closes when we advance.</p>`;
  if (!cands.length) return `<h2 id="potw">Player of the Week · ${wn}</h2><div class="card">${intro}${lastHtml ? `<div class="potw-foot" style="border:0;padding:0">${lastHtml}</div>` : ''}</div>`;
  // Votes so far, most first (a pick whose player was re-rated off the ballot still counts and still shows).
  const voted = Object.keys(tally.counts).sort((a, b) => tally.counts[b] - tally.counts[a] || (byKey[b]?.grade || 0) - (byKey[a]?.grade || 0));
  const row = k => { const c = byKey[k], n = tally.counts[k] || 0, on = mine && mine.pick === k, w = tally.named[k] || {}, tid = c?.tid || w.tid;
    return `<div class="potw-row${on ? ' on' : ''}" data-potwpick="${esc(k)}" role="button" tabindex="0"><span class="potw-b"><span class="potw-n"><b>${esc(c?.name || w.name || '?')}</b>${c && pos(c) ? ` <i>${esc(pos(c))}</i>` : ''}</span>${c?.note ? `<span class="potw-l">${esc(c.note)}</span>` : ''}
      <span class="potw-g">${tid ? chip(tid) : ''}${c ? ` <a href="#game/${esc(c.gameId)}">${c.won ? 'W' : 'L'} ${esc(c.score)} ${c.home ? 'vs' : '@'} ${ab(c.opp)}</a>` : ''}</span></span><span class="potw-v"><b>${n}</b> vote${n === 1 ? '' : 's'}</span></div>`; };
  const opts = cands.map(c => `<option value="${esc(c.key)}" data-name="${esc(c.name)}" data-team="${esc(c.tid)}"${mine && mine.pick === c.key ? ' selected' : ''}>${esc(c.name)} (${ab(c.tid)}${pos(c) ? ' ' + esc(pos(c)) : ''}) · ${fmtRate(c.grade)} vs. ${ab(c.opp)}</option>`).join('');
  const dis = canVote ? '' : ' disabled';
  return `<h2 id="potw">Player of the Week · ${wn}</h2><div class="card">${intro}
    ${voted.length ? `<div class="potw-board">${voted.slice(0, 8).map(row).join('')}</div>` : ''}
    <div class="potw-pick"><label for="potwSel" class="small muted">${mine ? 'Your vote' : 'Your pick'}</label>
      <select id="potwSel"${dis}><option value="">Pick a player (${cands.length} on the ballot)…</option>${opts}</select>
      <div class="potw-prev" id="potwPrev">${mine && byKey[mine.pick] ? row(mine.pick) : ''}</div>
      ${canVote ? `<button data-act="potw">${mine ? 'Change vote' : 'Submit vote'}</button>` : ''}</div>
    ${lastHtml ? `<div class="potw-foot">${lastHtml}</div>` : ''}</div>`;
}
const potwRow = k => { const box = $('#potwPrev'); if (!box) return; const s = S(), w = potwWeek(); box.innerHTML = ''; if (!k || w == null) return;
  const c = potwCandidates(s, w).find(x => x.key === k); if (!c) return;
  const n = potwTally(s, w).counts[k] || 0, ab = id => esc(team(id).abbr || team(id).name), pos = c.pos || UNIT_NAME[c.unit] || '';
  box.innerHTML = `<div class="potw-row on"><span class="potw-b"><span class="potw-n"><b>${esc(c.name)}</b>${pos ? ` <i>${esc(pos)}</i>` : ''}</span>${c.note ? `<span class="potw-l">${esc(c.note)}</span>` : ''}<span class="potw-g">${chip(c.tid)} <a href="#game/${esc(c.gameId)}">${c.won ? 'W' : 'L'} ${esc(c.score)} ${c.home ? 'vs' : '@'} ${ab(c.opp)}</a></span></span><span class="potw-v"><b>${n}</b> vote${n === 1 ? '' : 's'}</span></div>`; };
function todoCard(me, T) {
  const L = D.league, s = S(), items = [], I = {
    star: 'M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.5 6.7 19.4l1.2-6L3.4 9.3l6-.7z', bet: 'M4 7h16v10H4zM12 10v4M9 12h6', vote: 'M4 11h16v9H4zM8 11l2.5-6h6L14 11M9 15.5h6', clock: 'M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z', trophy: 'M7 4h10v4a5 5 0 0 1-10 0zM12 13v4M8 20h8' };
  // Each item is either waiting on you or already done for this stage of the season, so the list follows the calendar
  // (preseason picks in Week 1, awards ballot in bowl season…) and shows what you've already checked off.
  const add = (href, icon, color, label, help, done = false) => items.push({ href, icon, color, label, help, done });
  const chs = challengesFor(me.id);
  if (chs.length) add(`#game/${chs[0].gameId}`, I.bet, '#f5b82e', `Answer Coach ${chs[0].fromName}'s challenge`, `${Number(chs[0].amount).toLocaleString()} Crackers on your game. Accept or decline.`);
  const inv = invitesFor(me.id);
  if (inv.length) add(`#game/${inv[0].gameId}`, I.clock, '#6fa8ff', inv.length === 1 ? 'Answer a kickoff invite' : `Answer ${inv.length} kickoff invites`, 'Another coach proposed a time for your game');
  const g = nextGameOf(T.id);
  if (g && canSchedule(g) && !inv.length) { const opp = team(g.home === T.id ? g.away : g.home), ko = kickoffOf(g);
    if (!ko) add(`#game/${g.id}`, I.clock, '#6fa8ff', `Set a kickoff time with Coach ${opp.coach}`, `Your ${wkOf(g)} game ${g.home === T.id ? 'vs' : 'at'} ${opp.name}`);
    else add(`#game/${g.id}`, I.clock, '#6fa8ff', `Kickoff set vs ${opp.name}`, `${wkOf(g)} · 🕗 ${fmtKick(ko, true)}`, true); }
  // Report the final: once the game's kickoff has passed (or someone already reported it).
  const rg = D.games.filter(x => x.season === s && !played(x) && (x.home === T.id || x.away === T.id) && (x.week === L.week || (L.phase !== PHASES.REG && (x.type || 'reg') !== 'reg'))).sort((a, b) => (a.round || 0) - (b.round || 0))[0];
  if (rg) { const opp = team(rg.home === T.id ? rg.away : rg.home), ko = kickoffOf(rg), r = rg.reported && (rg.reported.ff || rg.reported.h != null) ? rg.reported : null;
    if (r) add(`#game/${rg.id}`, I.trophy, '#43c97e', `Final reported vs ${opp.name}`, `${reportTxt(rg, r)} · waiting for the commissioner`, true);
    else if (ko && +new Date(ko) < Date.now()) add(`#game/${rg.id}`, I.trophy, '#43c97e', `Report your final vs ${opp.name}`, 'One tap on the game page; the commissioner confirms it');
    // A game against a CPU team has no kickoff to set: ask for the score all week.
    else if (!isUU(rg)) add(`#game/${rg.id}`, I.trophy, '#43c97e', `Report your final vs ${opp.name} (CPU)`, 'Played it? One tap on the game page; the commissioner confirms it'); }
  if (picksOpen() && myPicksReady()) { const mine = D.picks.some(p => p.season === s && p.uid === me.id);
    add('#vote/picks', I.star, '#f5b82e', mine ? 'Preseason picks are in' : 'Make your preseason picks', mine ? 'You can change them until the first game of the season is in' : 'Open until the first game of the season is in', mine); }
  if (L.awards?.open) { const v = D.ballots.some(b => b.season === s && b.uid === me.id);
    add('#vote/awards', I.trophy, '#f5b82e', v ? 'Awards ballot is in' : 'Vote for the season awards', v ? 'You can change it until voting closes after bowl season' : 'Voting closes after bowl season', v); }
  const nw = L.week + 1, nextG = L.phase === PHASES.REG ? D.games.filter(x => x.season === s && x.week === nw && (x.type || 'reg') === 'reg' && (!tiered(s) || isUU(x))) : [];
  // Voting: Game of the Week (next week's games) and Player of the Week (last week's players) in one item.
  { const gOpen = nextG.length > 1, gV = gOpen && D.gotw.some(x => !x.kind && x.season === s && x.week === nw && x.uid === me.id);
    const pw = potwWeek(), pOpen = pw != null && potwGames(s, pw).length > 0, pN = pOpen ? potwCandidates(s, pw).length : 0, pV = pOpen && !!myPotw(s, pw);
    const left = [gOpen && !gV ? 'Game' : '', pN && !pV ? 'Player' : ''].filter(Boolean);
    if (gOpen || pOpen) add(gOpen && !gV ? '#vote' : '#vote/potw', I.vote, '#43c97e',
      left.length ? `Vote for ${left.join(' and ')} of the Week` : 'Your votes are in',
      [gOpen ? (gV ? 'Game of the Week ✓' : `Game: ${nextG.length} games to choose from`) : '', pOpen ? (pV ? 'Player of the Week ✓' : pN ? `Player: ${pN} on the ballot so far` : 'Player of the Week ballot fills in as games are reviewed') : ''].filter(Boolean).join(' · '),
      !left.length && (!pOpen || pV)); }
  { const pw = potwWeek();
    if (AI.moms) { const rv = coachReviews(T.id); if (rv.length) { const g0 = rv[0], o = team(g0.home === T.id ? g0.away : g0.home);
      add('#review/' + g0.id, I.star, '#6fa8ff', rv.length === 1 ? `Review your players from ${wkName(g0.week)} vs ${o.abbr || o.name}` : `Review your players from ${rv.length} games`, 'Check the AI got their names, positions and numbers right', false); } }
    // A fresh season (or a new coach): ask for his key players and numbers so the AI knows them from the first game.
    { const kept = Object.values(rosterOf(T.id)).filter(v => v && v.n && !v.x).length;
      if (kept < 3 && !(AI.moms && (coachReviews(T.id).length || rosterNew(T.id).length))) add('#roster', I.star, '#6fa8ff', 'Add your key players and their numbers', 'Names, positions and jersey numbers help the AI get them right from your first game', false); }
    if (AI.moms && !coachReviews(T.id).length) { const nn = rosterNew(T.id).length; if (nn) add('#roster', I.star, '#6fa8ff', `Confirm ${nn} new player${nn === 1 ? '' : 's'} on your roster`, 'Names, positions and numbers help the AI get them right', false); }
    if (isCommish() && AI.moms) { const q = aiQueue(); if (q.length) add('#ratings', I.star, '#f5b82e', `${q.length} game${q.length === 1 ? '' : 's'} of player ratings to check`, 'Fix names and ratings, then publish', false); }
  }
  if (L.bettingOpen) {
    const board = D.games.filter(x => x.season === s && x.week === L.week && !played(x) && lineOf(x) && !x.locked && x.home !== T.id && x.away !== T.id), op = board.find(isOpener);
    const n = D.wagers.filter(w => !w.deleted && w.uid === me.id && w.season === s && w.week === L.week).length;
    const P = promoOn(), pr = P ? ` · +${boostPct(P.mult)}% through ${promoLast(P)}` : '';
    if (n) add('#mybets', I.bet, '#ff4f57', `${n} bet${n > 1 ? 's' : ''} in for ${weekLabel()}`, board.length ? `${board.length} game${board.length > 1 ? 's' : ''} still on the board${pr}` : 'Track them in My Bets', true);
    else if (board.length) add('#betting', I.bet, '#ff4f57', `Place your ${weekLabel()} bets`, op ? `${board.length} game${board.length > 1 ? 's' : ''} · Week 0 games have a +${Math.round((OPENER_BOOST - 1) * 100)}% moneyline boost` : `${board.length} game${board.length > 1 ? 's' : ''} on the board${pr}`);
  }
  const todo = items.filter(t => !t.done), done = items.filter(t => t.done);
  const row = t => `<a class="todo${t.done ? ' did' : ''}" href="${esc(t.href)}"><span class="todo-ic" style="--c:${t.done ? '#43c97e' : t.color}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${t.done ? 'M5 12l4 4L19 6' : t.icon}"/></svg></span><span class="todo-t"><b>${esc(t.label)}</b><span>${esc(t.help)}</span></span><span class="go" aria-hidden="true">›</span></a>`;
  const body = (todo.length ? todo.map(row).join('') : '<div class="todo done"><span class="todo-ic" style="--c:#43c97e"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l4 4L19 6"/></svg></span><span class="todo-t"><b>You\'re all caught up</b><span>Nothing is waiting on you right now.</span></span></div>')
    + (done.length ? `<div class="todo-donehd">Done ${esc(L.phase === PHASES.REG ? 'this week' : 'so far')}</div>${done.map(row).join('')}` : '');
  const stage = L.phase === PHASES.REG ? weekLabel() : phaseName();
  // Collapsible: open while something is waiting on you, folded once everything is done (tap to open either way;
  // your choice sticks until the list changes).
  const sig = `${s}|${L.week}|${todo.length}`, open = UI.todoOpen && UI.todoOpen.sig === sig ? UI.todoOpen.open : todo.length > 0;
  return `<details class="card todolist" data-todo="${esc(sig)}" ${open ? 'open' : ''}><summary><div class="mt-title"><h2>Your To-Do List</h2><span>${esc(stage)}${items.length ? ` · ${todo.length ? `${todo.length} to do · ` : ''}${done.length} of ${items.length} done` : ''}</span></div><span class="go" aria-hidden="true">›</span>${items.length ? `<div class="todo-prog" aria-hidden="true"><i style="width:${Math.round(done.length / items.length * 100)}%"></i></div>` : ''}</summary>${body}</details>`;
}
function picksCard() {
  if (!picksOpen()) return '';
  if (auth.profile && auth.profile.teamId && !myPicksReady()) return '';
  const L = D.league, me = auth.profile, coach = me && me.teamId, mine = coach && D.picks.find(p => p.season === L.season && p.uid === me.id);
  const msg = !me ? 'Coaches call the season before it starts: champion, best offense and defense, Coach of the Year. Log in to make yours.'
    : !coach ? 'League coaches are making their preseason picks. They go public once the first game is in.'
    : mine ? 'Your picks are in. You can change them until the first game of the season is in.' : "Call the season before it starts: champion, best offense and defense, special teams, Coach of the Year. Picks lock at the first game.";
  const btn = !me ? '<a class="btn" href="#account">Log in to pick →</a>' : coach ? `<a class="btn${mine ? ' ghost' : ' gold'}" href="#vote/picks">${mine ? 'Review my picks →' : 'Make my picks →'}</a>` : '';
  return `<div class="card gotw awvote"><span class="ribbon">🔮 Season ${seasonNum(L.season)} Preseason Picks · Open</span><p style="margin:6px 0 10px;text-align:center">${msg}</p><div style="text-align:center">${btn}</div></div>`;
}
// Match a typed name to a league coach (case-insensitive).
const coachName = n => { const k = String(n || '').trim().toLowerCase(); return Object.values(coachStats()).map(c => c.name).find(c => c.toLowerCase() === k) || ''; };
function teamProfile(tid, s, upto = Infinity) {
  const out = { gp: 0, pf: 0, pa: 0, ats: [0, 0, 0], ou: [0, 0, 0], dog: [0, 0], fav: [0, 0] };
  D.games.filter(g => g.season === s && g.week < upto && played(g) && !g.forfeit && (g.home === tid || g.away === tid)).forEach(g => {
    const home = g.home === tid, my = home ? +g.homeScore : +g.awayScore, th = home ? +g.awayScore : +g.homeScore, l = lineOf(g);
    out.gp++; out.pf += my; out.pa += th;
    if (!l) return;
    const myLine = home ? l.spread : -l.spread, cov = my - th + myLine, tot = my + th - l.total;
    out.ats[cov > 0 ? 0 : cov < 0 ? 1 : 2]++; out.ou[tot > 0 ? 0 : tot < 0 ? 1 : 2]++;
    const pw = home ? l.pHome : 1 - l.pHome, won = my > th;
    if (pw < 0.5) out.dog[won ? 0 : 1]++; else out.fav[won ? 0 : 1]++;
  });
  return out;
}
// Team page: season stats with each one's rank among the league's teams.
function teamStatLine(tid, s) {
  const r = records(s)[tid], P = teamProfile(tid, s), t = team(tid);
  const R = ratings(s, 999);
  const sim = s === D.league.season && (tiered(s) ? !!tierOfTeam(t) : t.conf === D.league.conference) && D.league.phase === PHASES.REG ? simulate(s, nowUpto())[tid] : null;
  const ha = { hw: 0, hl: 0, aw: 0, al: 0, opp: [], close: [0, 0] };
  D.games.filter(g => g.season === s && played(g) && (g.home === tid || g.away === tid)).forEach(g => {
    const home = g.home === tid, my = home ? +g.homeScore : +g.awayScore, th = home ? +g.awayScore : +g.homeScore, won = my > th, o = R[home ? g.away : g.home];
    if (g.neutral) { /* neutral games count toward neither */ } else if (home) won ? ha.hw++ : ha.hl++; else won ? ha.aw++ : ha.al++;
    if (o) ha.opp.push(o.o + o.d);
    if (!g.forfeit && Math.abs(my - th) <= 8) won ? ha.close[0]++ : ha.close[1]++;
  });
  // Schedule strength over the whole regular-season schedule (a baseline from the day the schedule is posted, before
  // anyone plays) and over the games still to play. Opponents are rated with the current model, so it updates weekly.
  const sched = D.games.filter(g => g.season === s && (g.type || 'reg') === 'reg' && (g.home === tid || g.away === tid));
  const oppR = g => { const o = R[g.home === tid ? g.away : g.home]; return o ? o.o + o.d : null; };
  const full = sched.map(oppR).filter(x => x != null), left = sched.filter(g => !played(g)).map(oppR).filter(x => x != null);
  const pct = (w, l) => w + l ? w / (w + l) : null, avg = a => a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
  // Past seasons: final power rank = end-of-season model rating among that season's league members.
  const pr = s === D.league.season ? currentPower(s)?.find(x => x.id === tid) : (() => { const M = [...seasonMembers(s)].filter(id => R[id]); if (!R[tid] || !M.includes(tid)) return null;
    const v = id => R[id].o + R[id].d; return { rank: M.filter(id => v(id) > v(tid) + 1e-9).length + 1 }; })();
  return {
    rec: { v: pct(r.w, r.l), f: `${r.w}-${r.l}` }, conf: (() => { const c = confRecOf(tid, s); return { v: pct(c.w, c.l), f: `${c.w}-${c.l}` }; })(),
    ppg: { v: P.gp ? P.pf / P.gp : null, f: P.gp ? (P.pf / P.gp).toFixed(1) : '–' }, papg: { v: P.gp ? P.pa / P.gp : null, f: P.gp ? (P.pa / P.gp).toFixed(1) : '–' },
    diff: { v: P.gp ? (P.pf - P.pa) / P.gp : null, f: P.gp ? ((P.pf - P.pa) / P.gp > 0 ? '+' : '') + ((P.pf - P.pa) / P.gp).toFixed(1) : '–' },
    home: { v: pct(ha.hw, ha.hl), f: `${ha.hw}-${ha.hl}` }, away: { v: pct(ha.aw, ha.al), f: `${ha.aw}-${ha.al}` },
    close: { v: pct(ha.close[0], ha.close[1]), f: `${ha.close[0]}-${ha.close[1]}` },
    ats: { v: pct(P.ats[0], P.ats[1]), f: `${P.ats[0]}-${P.ats[1]}${P.ats[2] ? '-' + P.ats[2] : ''}` },
    ou: { v: null, f: fmtOU(P.ou) },
    fav: { v: pct(P.fav[0], P.fav[1]), f: `${P.fav[0]}-${P.fav[1]}` }, dog: { v: pct(P.dog[0], P.dog[1]), f: `${P.dog[0]}-${P.dog[1]}` },
    sos: { v: avg(full), f: full.length ? (avg(full) > 0 ? '+' : '') + avg(full).toFixed(1) : '–' },
    sosLeft: { v: left.length && left.length < full.length ? avg(left) : null, f: left.length && left.length < full.length ? (avg(left) > 0 ? '+' : '') + avg(left).toFixed(1) : '–' },
    sosPlayed: { v: avg(ha.opp), f: ha.opp.length ? (avg(ha.opp) > 0 ? '+' : '') + avg(ha.opp).toFixed(1) : '–' },
    ovr: { v: t.ovr || null, f: t.ovr || '–' }, off: { v: t.off || null, f: t.off || '–' }, def: { v: t.def || null, f: t.def || '–' },
    power: { v: pr ? pr.rank : null, f: pr ? '#' + pr.rank : '–', isRank: true },
    expW: { v: sim ? sim.expW : null, f: sim ? sim.expW.toFixed(1) : '–' }, title: { v: sim ? sim.titlePct : null, f: sim ? pctStr(sim.titlePct) : '–' },
  };
}
const TEAM_STATS = [
  ['Results', [['rec', 'Record', 1], ['conf', 'Conference', 1], ['home', 'Home', 1], ['away', 'Away', 1], ['close', 'One-score games', 1]]],
  ['Scoring', [['ppg', 'Points / game', 1], ['papg', 'Allowed / game', -1], ['diff', 'Point diff / game', 1], ['sos', 'Schedule strength', 1, 'Avg. model rating of every regular-season opponent (played or not); 1st = toughest'], ['sosPlayed', 'Opponents faced so far', 1, 'Avg. model rating of opponents already played; 1st = toughest'], ['sosLeft', 'Schedule left', 1, 'Avg. model rating of the opponents still to play; 1st = toughest']]],
  ['Betting', [['ats', 'Against the spread', 1], ['ou', 'Over / under', 0], ['fav', 'As favorite', 1], ['dog', 'As underdog', 1]]],
  ['Team', [['ovr', 'Overall', 1], ['off', 'Offense', 1], ['def', 'Defense', 1], ['power', 'Power ranking', 0], ['expW', 'Projected wins', 1], ['title', 'Title odds', 1]]],
];
// Teams page: league-wide stat leaderboard. Pick a stat, tap the header to flip the order.
// Stat leaders from the game's own stat screens (Commissioner Tools → Screenshots), the latest set the commissioner
// applied this season. Players on the league's teams are highlighted.
function leadersCard(s) {
  const Ld = D.league.leaders; if (!Ld || Ld.season !== s || !Array.isArray(Ld.cats) || !Ld.cats.length) return '';
  const ours = new Set(leagueTeams(s).flatMap(t => [t.name, t.abbr].filter(Boolean).map(x => String(x).toLowerCase())));
  return `<h2>League Leaders</h2><p class="h2sub">From the game's stat leaders, through ${esc(wkName(+Ld.week || 0, s))}. Coaches' players are highlighted.</p>
    <div class="ldr-grid">${Ld.cats.map(c => `<div class="card ldr"><h3>${esc(c.stat)}</h3><ol>${(c.rows || []).slice(0, 5).map(r => `<li class="${ours.has(String(r.team || '').toLowerCase()) ? 'ours' : ''}"><span><b>${esc(r.name)}</b> <span class="muted small">${esc(r.team || '')}</span></span><b class="ldr-v">${esc(r.value)}</b></li>`).join('')}</ol></div>`).join('')}</div>`;
}
function statsBoard(s) {
  const all = leagueTeams(s); if (!all.length) return '';
  // Tiered seasons: show one tier conference or the whole league, plus a tier-by-tier summary of the stat.
  const TL = tiered(s) ? tierList(s).filter(x => all.some(t => t.conf === x.conf)) : [];
  // '*' is the By tier view: one row per tier instead of the team table.
  if (!(UI.tsTier === '*' && TL.length) && !TL.some(x => x.conf === UI.tsTier)) UI.tsTier = '';
  const byTier = UI.tsTier === '*', lt = UI.tsTier && !byTier ? all.filter(t => t.conf === UI.tsTier) : all;
  const opts = TEAM_STATS.map(([g, rows]) => [g, rows.filter(r => r[0] !== 'ou')]);
  const flat = opts.flatMap(([, rows]) => rows), key = flat.some(r => r[0] === UI.tsKey) ? UI.tsKey : 'ppg';
  const [, label, dir0, tip] = flat.find(r => r[0] === key), dir = (key === 'power' ? -1 : dir0 || 1) * (UI.tsFlip ? -1 : 1);
  const lines = lt.map(t => ({ t, x: teamStatLine(t.id, s)[key] }));
  const tierPick = TL.length ? `<div class="wp-row ts-tiers" role="group" aria-label="Tier"><button class="fchip${UI.tsTier && !(byTier && key === 'power') ? '' : ' on'}" data-tstier="">Whole league</button>${key !== 'power' ? `<button class="fchip${byTier ? ' on' : ''}" data-tstier="*">By tier</button>` : ''}${TL.map(x => `<button class="fchip${UI.tsTier === x.conf ? ' on' : ''}" data-tstier="${esc(x.conf)}">T${x.t} · ${esc(x.conf)}</button>`).join('')}</div>` : '';
  const tierSum = TL.length && key !== 'power' ? (() => {
    // Records add up (e.g. 14-10); everything else is the tier's average.
    const rows = TL.map(x => { const ls = all.filter(t => t.conf === x.conf).map(t => teamStatLine(t.id, s)[key]).filter(v => v.v != null);
      if (!ls.length) return { x, f: '–', v: null };
      const recs = ls.map(v => String(v.f).match(/^(\d+)-(\d+)(?:-(\d+))?$/));
      if (recs.every(Boolean)) { const w = recs.reduce((a, m) => a + +m[1], 0), l = recs.reduce((a, m) => a + +m[2], 0), p = recs.reduce((a, m) => a + +(m[3] || 0), 0); return { x, f: `${w}-${l}${p ? '-' + p : ''}`, v: w + l ? w / (w + l) : null }; }
      const v = ls.reduce((a, y) => a + y.v, 0) / ls.length;
      return { x, v, f: key === 'title' ? pctStr(v) : ls.some(y => /^[+-]/.test(String(y.f))) ? (v > 0 ? '+' : '') + v.toFixed(1) : ['ovr', 'off', 'def'].includes(key) ? v.toFixed(1) : v.toFixed(1) };
    });
    return `<div class="tablewrap" style="margin-top:8px"><table class="tsboard"><tr><th>Tier</th><th>Conference</th><th class="num">${esc(label)}</th></tr>${rows.map(r => `<tr class="clickable" data-tstier="${esc(r.x.conf)}"><td><span class="crt-t t${r.x.t}">T${r.x.t}</span></td><td><b>${esc(r.x.conf)}</b></td><td class="num"><b>${esc(r.f)}</b></td></tr>`).join('')}</table></div><p class="muted small" style="margin:6px 0 0">Records are combined; other stats are the tier's average. Tap a tier to rank just its teams.</p>`;
  })() : '';
  const has = lines.filter(l => l.x.v != null).sort((p, q) => (q.x.v - p.x.v) * dir || p.t.name.localeCompare(q.t.name)), none = lines.filter(l => l.x.v == null);
  // Rank by the stat's "better" direction (ties share a rank), regardless of display order.
  const better = key === 'power' ? -1 : dir0 || 1, rankOf2 = v => has.filter(l => (l.x.v - v) * better > 1e-9).length + 1;
  const me = myTeam()?.id, top = has.length ? Math.max(...has.map(l => Math.abs(l.x.v))) : 1;
  const rows = [...has, ...none].map(l => { const r = l.x.v == null ? null : rankOf2(l.x.v), tie = r && has.filter(o => Math.abs(o.x.v - l.x.v) <= 1e-9).length > 1;
    const w = l.x.v == null || key === 'power' ? 0 : Math.max(4, Math.abs(l.x.v) / (top || 1) * 100);
    return `<tr class="clickable${l.t.id === me ? ' me' : ''}" data-team="${esc(l.t.id)}"><td class="rank">${r ? (tie ? 'T-' : '') + r : '–'}</td><td>${chip(l.t.id)}${subSm(rec(records(s)[l.t.id]))}</td>
      <td class="hide-sm muted small">${rec(records(s)[l.t.id])}</td><td class="num tsv"><b>${l.x.f}</b>${w ? `<i style="width:${w.toFixed(0)}%;background:${esc(liftColor(teamColor(l.t)))}"></i>` : ''}</td></tr>`; }).join('');
  return `<h2>${SN(s)} Stats</h2><div class="card"><div class="row" style="gap:6px;flex-direction:column;align-items:center;text-align:center"><select data-tstat aria-label="Stat">${opts.map(([g, rows]) => `<optgroup label="${g}">${rows.map(([k, l]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${l}</option>`).join('')}</optgroup>`).join('')}</select>
    ${tip ? `<span class="muted small">${esc(tip)}</span>` : ''}</div>
    ${tierPick}${byTier && tierSum ? tierSum : `<div class="tablewrap" style="margin-top:8px"><table class="tsboard"><tr><th>#</th><th>Team</th><th class="hide-sm">Record</th><th class="num sortable" data-tsflip="1">${esc(label)} ${UI.tsFlip ? '▲' : '▼'}</th></tr>${rows}</table></div>`}${seasonTrend(s, key, label, dir0, UI.tsTier, TL)}</div>`;
}
// Player ratings leaders (Stats page, and the top 5 on Home): every rated player this season from the published
// broadcast ratings, with his average, best game and games rated.
function ratingLeaders(s) {
  if (!AI.moms) { loadMoments(); return []; }
  const tids = [...new Set(D.games.filter(g => g.season === s && played(g)).flatMap(g => [g.home, g.away]))];
  return tids.flatMap(tid => teamPlayers(tid, s).filter(p => p.grade).map(p => ({ ...p, tid, avg: Math.round(p.grade * 10) / 10, best: Math.max(...p.grades) })))
    .sort((a, b) => b.avg - a.avg || b.games - a.games || a.name.localeCompare(b.name));
}
// Season awards: the rating leaders for MVP (everyone), Offensive (offense) and Defensive (defense) Player of the Year,
// ranked by average rating pulled toward a solid 6.0 by two imaginary games, so a player rated well over many games
// beats one great game. Top 10.
function awardCands(s, key) {
  const u = { opoy: 'O', dpoy: 'D' }[key], score = p => (p.avg * p.games + 6 * 2) / (p.games + 2);
  return ratingLeaders(s).filter(p => !u || p.u === u).sort((a, b) => score(b) - score(a) || b.avg - a.avg).slice(0, 10);
}
const PL_POS = [['', 'All'], ['QB', 'QB'], ['RB', 'RB'], ['WR', 'WR'], ['TE', 'TE'], ['OL', 'OL'], ['DL', 'DL'], ['LB', 'LB'], ['DB', 'DB'], ['KP', 'K/P']];
const posIn = (k, p) => !k || (k === 'DB' ? ['CB', 'S', 'FS', 'SS'].includes(p) : k === 'KP' ? ['K', 'P'].includes(p) : k === 'DL' ? ['DL', 'DE', 'DT'].includes(p) : p === k);
// Stats page: the ratings leaderboard. Pick a team (or the whole league), a position, and sort by average, best game
// or games rated. Shows the top 10, with "Show all".
function ratingsBoard(s) {
  const every = ratingLeaders(s); if (!every.length) return '';
  const st = UI.pl ||= { team: '', pos: '', sort: 'avg', all: false };
  const teams = [...new Set(every.map(p => p.tid))].sort((a, b) => team(a).name.localeCompare(team(b).name));
  if (st.team && !teams.includes(st.team)) st.team = '';
  const inTeam = every.filter(p => !st.team || p.tid === st.team), pos = PL_POS.filter(([k]) => !k || inTeam.some(p => posIn(k, p.pos)));
  if (!pos.some(([k]) => k === st.pos)) st.pos = '';
  const key = { avg: p => p.avg, best: p => p.best, gp: p => p.games }[st.sort] || (p => p.avg);
  const list = inTeam.filter(p => posIn(st.pos, p.pos)).sort((a, b) => key(b) - key(a) || b.avg - a.avg || b.games - a.games || a.name.localeCompare(b.name));
  const shown = st.all ? list : list.slice(0, 10);
  const th = (k, l) => `<th class="num sortable${st.sort === k ? ' on' : ''}" data-plsort="${k}">${l}${st.sort === k ? ' ▼' : ''}</th>`;
  const title = st.team ? `${team(st.team).name} players` : 'League leaders';
  return `<div id="plBoard"><h2>Player Ratings</h2><div class="card">
    <div class="pl-top"><select data-plteam aria-label="Team"><option value="">Whole league</option>${teams.map(id => `<option value="${esc(id)}"${id === st.team ? ' selected' : ''}>${esc(team(id).name)}</option>`).join('')}</select><span class="muted small">${list.length} player${list.length === 1 ? '' : 's'}</span></div>
    <div class="wp-row pl-pos" role="group" aria-label="Position">${pos.map(([k, l]) => `<button class="fchip${k === st.pos ? ' on' : ''}" data-plpos="${k}">${l}</button>`).join('')}</div>
    <h3 class="pl-h">${esc(title)}${st.pos ? ` · ${esc(PL_POS.find(x => x[0] === st.pos)[1])}` : ''}</h3>
    ${shown.length ? `<div class="tablewrap"><table class="tsboard plboard"><tr><th>#</th><th>Player</th>${th('avg', 'Avg')}${th('best', 'Best')}${th('gp', 'Gm')}</tr>${shown.map((p, i) => { const t = team(p.tid);
      return `<tr><td class="rank muted">${i + 1}</td><td><a class="plink" href="#team/${esc(t.id)}"><b>${esc(shortName(p.name))}</b></a>${isOut(t.id, p.name) ? ' <span class="inj-out small">out</span>' : ''}<div class="muted small">${chip(t.id, { abbr: true, rank: false })}${p.pos ? ' ' + esc(p.pos) : ''}</div></td><td class="num">${rateChip(p.avg)}</td><td class="num">${fmtRate(p.best)}</td><td class="num">${p.games}</td></tr>`; }).join('')}</table></div>` : '<p class="muted small">No rated players at that position yet.</p>'}
    ${list.length > 10 ? `<button class="sm ghost" data-plall style="margin-top:8px">${st.all ? 'Show top 10' : `Show all ${list.length}`}</button>` : ''}
    <p class="muted small" style="margin:10px 0 0">Ratings (1.0-10.0) from this season's user-vs-user broadcasts, once they're published. Tap a column to sort.</p></div></div>`;
}
// Home: the league's top 5 by average rating (only once there are ratings).
function topPlayersMini(s) {
  const top = ratingLeaders(s).slice(0, 5); if (!top.length) return '';
  return `<div class="card lb-wide"><h2>Top Players</h2><table class="minilb">${top.map((p, i) => `<tr><td class="rank">${i + 1}</td><td class="lb-nm"><a class="plink" href="#team/${esc(p.tid)}">${esc(shortName(p.name))}</a> <span class="muted small">${esc(team(p.tid).abbr || team(p.tid).name)}${p.pos ? ' · ' + esc(p.pos) : ''}</span></td><td class="num">${rateChip(p.avg)}</td></tr>`).join('')}</table><p><a href="#stats/players">All player ratings →</a></p></div>`;
}
const UNIT_D = { DL: 'D', DE: 'D', DT: 'D', LB: 'D', CB: 'D', S: 'D', FS: 'D', SS: 'D' };
// Stats page graph: the stat picked above, week by week through this season, one line per league coach. It shows up
// once two weeks have scores and redraws after every advance. Ratings, schedule strength, power rank and odds aren't
// tracked week to week, so those stats skip the graph (title odds have their own chart on Odds & Trends).
const TREND_OF = { rec: 'rec', ppg: 'ppg', papg: 'papg', diff: 'diff', home: 'home', away: 'away', close: 'close', ats: 'ats', fav: 'fav', dog: 'dog' };
// It follows the tier buttons above it: the whole league, one tier's coaches, or (By tier) one line per tier, worked out
// the same way as the table (records add up, everything else is the tier's average).
const TIER_LINE = ['#f5b82e', '#5aa9ff', '#ff7f5c', '#45c98a'];
function seasonTrend(s, key, label, dir0, tier = '', TL = []) {
  const ck = TREND_OF[key];
  if (!ck) return `<p class="muted small" style="margin:10px 0 0;text-align:center">${key === 'title' ? 'Title odds over time are on <a href="#odds">Odds &amp; Trends</a>.' : 'This stat has no week-by-week graph. Pick a result, scoring or betting stat to see one.'}</p>`;
  const lt = TL.length ? leagueTeams(s).filter(t => t.coach) : leagueTeams().filter(isUserTeam), row = t => ({ n: t.coach, col: teamColor(t) });
  const coaches = lt.filter(t => !tier || tier === '*' || t.conf === tier).map(row);
  const opt = tier === '*' ? { all: 'All tiers', sub: 'by tier', noun: 'tiers', groups: TL.map((x, i) => ({ n: x.conf, c: TIER_LINE[i % 4], who: lt.filter(t => t.conf === x.conf).map(t => t.coach) })) } : tier ? { all: tier, sub: tier } : {};
  return coachTrend(s, ck, label, dir0 || 1, coaches, opt) || `<p class="muted small" style="margin:10px 0 0;text-align:center">📈 A week-by-week graph of this stat shows up here once two weeks of games are in.</p>`;
}
function teamStatsCard(tid, s) {
  // Past seasons rank against that season's league members (teams a league coach ran that year).
  const past = s !== D.league.season || pastSeason(s);
  const lt = past ? [...seasonMembers(s)].map(id => teamIn(id, s)) : leagueTeams(), inL = lt.some(t => t.id === tid), all = Object.fromEntries((inL ? lt : [...lt, team(tid)]).map(t => [t.id, teamStatLine(t.id, s)]));
  const me = all[tid], n = lt.length, r0 = records(s)[tid];
  if (!inL && !(r0 && r0.w + r0.l)) return '';
  const rankOfStat = (k, dir) => {
    const v = me[k].v; if (!inL || !dir || v == null) return null;
    const vals = lt.map(t => all[t.id][k].v).filter(x => x != null);
    const better = vals.filter(x => (x - v) * dir > 1e-9).length, ties = vals.filter(x => Math.abs(x - v) <= 1e-9).length;
    return { r: better + 1, tie: ties > 1, of: vals.length };
  };
  const pill = (k, dir) => {
    if (k === 'power' && me.power.v) { const r = me.power.v; return `<span class="srk ${r <= Math.ceil(n / 4) ? 'top' : r > n - Math.ceil(n / 4) ? 'bot' : ''}">${ordinal(r)}</span>`; }
    const x = rankOfStat(k, dir); if (!x) return '<span class="muted small">–</span>';
    const q = Math.ceil(x.of / 4);
    return `<span class="srk ${/^sos/.test(k) ? '' : x.r <= q ? 'top' : x.r > x.of - q ? 'bot' : ''}">${x.tie ? 'T-' : ''}${ordinal(x.r)}</span>`;
  };
  return `<div class="card"><div class="row spread"><h3 style="margin:0">${SN(s)} Stats</h3>${inL ? `<span class="muted small">Rank among ${n} ${tiered(s) ? 'league' : esc(D.league.conference)} teams${past ? ` that season` : ''}</span>` : ''}</div>
    <div class="tstats">${TEAM_STATS.map(([grp, rows]) => [grp, (past ? rows.filter(([k]) => !['ovr', 'off', 'def', 'expW', 'title', 'sosLeft', 'sosPlayed'].includes(k)) : rows).filter(([k]) => !/^sos(Left|Played)$/.test(k) || me[k].v != null)]).filter(([, rows]) => rows.length).map(([grp, rows]) => `<div class="tsg"><div class="tsh">${past && grp === 'Team' ? 'Final' : grp}</div><table>${rows.map(([k, label, dir, tip]) => `<tr${tip ? ` title="${esc(tip)}"` : ''}><td>${label}${tip ? ' <span class="muted small">ⓘ</span>' : ''}</td><td class="num"><b>${me[k].f}</b></td><td class="num">${pill(k, dir)}</td></tr>`).join('')}</table></div>`).join('')}</div>
    <p class="muted small" style="margin:8px 0 0"><span class="srk top">Green</span> = top quarter of the league, <span class="srk bot">red</span> = bottom quarter. One-score games are decided by 8 or fewer. Schedule strength is the average model rating of opponents played (1st = toughest).</p></div>`;
}
// Coach page: career stats across every team a coach has run (each game counts for whoever coached that side).
function coachCareerLine(name, season = null, upto = null) {
  const o = { w: 0, l: 0, hw: 0, hl: 0, aw: 0, al: 0, cl: [0, 0], gp: 0, pf: 0, pa: 0, ats: [0, 0, 0], ou: [0, 0, 0], fav: [0, 0], dog: [0, 0], cw: 0, cll: 0, big: 0, sho: 0, tg: [0, 0], rv: [0, 0] };
  // Records (overall and vs league coaches) count every game, forfeits included, the same way the standings do.
  // Every other stat skips forfeits. Names match case-insensitively.
  const key = String(name || '').trim().toLowerCase(), isMe = side => String(coachOf(g0, side) || '').trim().toLowerCase() === key; let g0;
  D.games.filter(g => played(g) && (season == null || g.season === season) && (!upto || g.season < upto.s || (g.season === upto.s && g.week <= upto.w))).forEach(g => ['home', 'away'].forEach(side => {
    g0 = g; if (!isMe(side)) return;
    const home = side === 'home', my = home ? +g.homeScore : +g.awayScore, th = home ? +g.awayScore : +g.homeScore, won = my > th, other = coachOf(g, home ? 'away' : 'home'), l = lineOf(g);
    won ? o.w++ : o.l++;
    if (other && other.toUpperCase() !== 'CPU') won ? o.cw++ : o.cll++;
    if (g.type === 'ccg') won ? o.tg[0]++ : o.tg[1]++;
    if (rivalryOf(g)) won ? o.rv[0]++ : o.rv[1]++;
    if (g.forfeit) return;
    o.gp++; o.pf += my; o.pa += th;
    if (!g.neutral) { if (home) won ? o.hw++ : o.hl++; else won ? o.aw++ : o.al++; }
    if (Math.abs(my - th) <= 8) won ? o.cl[0]++ : o.cl[1]++;
    if (won && my - th >= 21) o.big++;
    if (won && th === 0) o.sho++;
    if (!l) return;
    const myLine = home ? l.spread : -l.spread, cov = my - th + myLine, tot = my + th - l.total, pw = home ? l.pHome : 1 - l.pHome;
    o.ats[cov > 0 ? 0 : cov < 0 ? 1 : 2]++; o.ou[tot > 0 ? 0 : tot < 0 ? 1 : 2]++;
    if (pw < 0.5) o.dog[won ? 0 : 1]++; else o.fav[won ? 0 : 1]++;
  }));
  const pct = (w, l) => w + l ? w / (w + l) : null, r2 = (w, l, p) => `${w}-${l}${p ? '-' + p : ''}`;
  return {
    gp: o.gp,
    rec: { v: pct(o.w, o.l), f: r2(o.w, o.l) }, vsc: { v: pct(o.cw, o.cll), f: r2(o.cw, o.cll) },
    home: { v: pct(o.hw, o.hl), f: r2(o.hw, o.hl) }, away: { v: pct(o.aw, o.al), f: r2(o.aw, o.al) }, close: { v: pct(o.cl[0], o.cl[1]), f: r2(o.cl[0], o.cl[1]) },
    tg: { v: o.tg[0] + o.tg[1] ? pct(o.tg[0], o.tg[1]) : null, f: o.tg[0] + o.tg[1] ? r2(o.tg[0], o.tg[1]) : '–' },
    rv: { v: o.rv[0] + o.rv[1] ? pct(o.rv[0], o.rv[1]) : null, f: o.rv[0] + o.rv[1] ? r2(o.rv[0], o.rv[1]) : '–' },
    ppg: { v: o.gp ? o.pf / o.gp : null, f: o.gp ? (o.pf / o.gp).toFixed(1) : '–' }, papg: { v: o.gp ? o.pa / o.gp : null, f: o.gp ? (o.pa / o.gp).toFixed(1) : '–' },
    diff: { v: o.gp ? (o.pf - o.pa) / o.gp : null, f: o.gp ? ((o.pf - o.pa) / o.gp > 0 ? '+' : '') + ((o.pf - o.pa) / o.gp).toFixed(1) : '–' },
    big: { v: o.big, f: String(o.big) }, sho: { v: o.sho, f: String(o.sho) },
    ats: { v: pct(o.ats[0], o.ats[1]), f: r2(...o.ats) }, ou: { v: null, f: fmtOU(o.ou) },
    fav: { v: pct(o.fav[0], o.fav[1]), f: r2(o.fav[0], o.fav[1]) }, dog: { v: pct(o.dog[0], o.dog[1]), f: r2(o.dog[0], o.dog[1]) },
  };
}
const COACH_STATS = [
  ['Results', [['rec', 'Overall record', 1], ['vsc', 'Vs league coaches', 1], ['home', 'Home', 1], ['away', 'Away', 1], ['close', 'One-score games', 1], ['rv', 'Rivalry games', 1], ['tg', 'Title games', 1]]],
  ['Scoring', [['ppg', 'Points / game', 1], ['papg', 'Allowed / game', -1], ['diff', 'Point diff / game', 1], ['big', 'Wins by 21+', 1], ['sho', 'Shutouts', 1]]],
  ['Betting', [['ats', 'Against the spread', 1], ['ou', 'Over / under', 0], ['fav', 'As favorite', 1], ['dog', 'As underdog', 1]]],
];
function coachStatsCard(name) {
  const names = [...new Set(D.games.filter(played).flatMap(g => [coachOf(g, 'home'), coachOf(g, 'away')]))].filter(c => c && c !== 'CPU');
  const all = Object.fromEntries(names.map(n => [n, coachCareerLine(n)])), me = all[name];
  if (!me || !me.gp) return '';
  const n = names.length;
  const pill = (k, dir) => {
    const v = me[k].v; if (!dir || v == null) return '<span class="muted small">–</span>';
    const vals = names.map(x => all[x][k].v).filter(x => x != null), better = vals.filter(x => (x - v) * dir > 1e-9).length, ties = vals.filter(x => Math.abs(x - v) <= 1e-9).length, q = Math.ceil(vals.length / 4), r = better + 1;
    return `<span class="srk ${r <= q ? 'top' : r > vals.length - q ? 'bot' : ''}">${ties > 1 ? 'T-' : ''}${ordinal(r)}</span>`;
  };
  return `<div class="card"><div class="row spread"><h3 style="margin:0">Career stats</h3><span class="muted small">Every team, every season · rank among ${n} coaches</span></div>
    <div class="tstats">${COACH_STATS.map(([grp, rows]) => `<div class="tsg"><div class="tsh">${grp}</div><table>${rows.map(([k, label, dir]) => `<tr><td>${label}</td><td class="num"><b>${me[k].f}</b></td><td class="num">${pill(k, dir)}</td></tr>`).join('')}</table></div>`).join('')}</div>
    <p class="muted small" style="margin:8px 0 0"><span class="srk top">Green</span> = top quarter of league coaches, <span class="srk bot">red</span> = bottom quarter. Records count every game, forfeits included (same as the standings); the other stats skip forfeits.</p></div>`;
}
// History page: coach leaderboard. Span buttons (All-time / each season), a stat dropdown, tap the header to flip.
function coachBoard() {
  const seas = [...new Set(D.games.filter(played).map(g => g.season))].sort((a, b) => b - a); if (!seas.length) return '';
  const se = seas.includes(+UI.cbSpan) ? +UI.cbSpan : null;
  const names = [...new Set(D.games.filter(g => played(g) && !g.forfeit && (se == null || g.season === se)).flatMap(g => [coachOf(g, 'home'), coachOf(g, 'away')]))].filter(c => c && c !== 'CPU');
  const opts = COACH_STATS.map(([g, rows]) => [g, rows.filter(r => r[0] !== 'ou')]);
  const flat = opts.flatMap(([, rows]) => rows), key = flat.some(r => r[0] === UI.cbKey) ? UI.cbKey : 'rec';
  const [, label, dir0] = flat.find(r => r[0] === key), dir = (dir0 || 1) * (UI.cbFlip ? -1 : 1);
  const lines = names.map(n => ({ n, x: coachCareerLine(n, se)[key], cs: coachSeasons(n).filter(c => se == null || c.season === se) })).filter(l => l.cs.length);
  const has = lines.filter(l => l.x.v != null).sort((p, q) => (q.x.v - p.x.v) * dir || p.n.localeCompare(q.n)), none = lines.filter(l => l.x.v == null).sort((p, q) => p.n.localeCompare(q.n));
  const rankOf2 = v => has.filter(l => (l.x.v - v) * (dir0 || 1) > 1e-9).length + 1, top = has.length ? Math.max(...has.map(l => Math.abs(l.x.v))) : 1;
  const me = (myTeam()?.coach || '').toLowerCase();
  const rows = [...has, ...none].map(l => {
    const r = l.x.v == null ? null : rankOf2(l.x.v), tie = r && has.filter(o => Math.abs(o.x.v - l.x.v) <= 1e-9).length > 1;
    const latest = l.cs[l.cs.length - 1], col = latest.teams[0] ? teamColor(team(latest.teams[0])) : "#888";
    const seen = new Set(), chips = l.cs.slice().reverse().flatMap(c => c.teams.map(id => [id, c.season])).filter(([id]) => !seen.has(id) && seen.add(id));
    const w = l.x.v == null ? 0 : Math.max(4, Math.abs(l.x.v) / (top || 1) * 100);
    return `<tr class="${l.n.toLowerCase() === me ? 'me' : ''}"><td class="rank">${r ? (tie ? 'T-' : '') + r : '–'}</td><td><a href="#coach/${slug(l.n)}"><b>${esc(l.n)}</b></a>${(() => { const t = withLiveChamp().filter(h => (se == null || h.season === se) && String(h.champCoach || '').toLowerCase() === l.n.toLowerCase()).length; return t ? ` <span title="League titles">${'🏆'.repeat(Math.min(t, 5))}</span>` : ''; })()}<div class="small cbteams">${chips.map(([id, ss]) => chip(id, { abbr: true, rank: false, season: ss })).join(' ')}</div></td>
      <td class="num tsv"><b>${l.x.f}</b>${w ? `<i style="width:${w.toFixed(0)}%;background:${esc(liftColor(col))}"></i>` : ''}</td></tr>`; }).join('');
  return `<h2>Coach Stats</h2><p class="h2sub">Every coach's numbers across the seasons. Tap a coach for their profile.</p><div class="card"><div class="row" style="gap:8px;flex-direction:column;align-items:center;text-align:center">
      <div class="seg segscroll" role="group" aria-label="Stats span"><button data-cbspan="all" class="${se == null ? 'on' : ''}">All-time</button>${seas.map(x => `<button data-cbspan="${x}" class="${se === x ? 'on' : ''}" aria-label="Season ${seasonNum(x)}, ${x}">S${seasonNum(x)}</button>`).join('')}</div>
      <select data-cbstat aria-label="Stat">${opts.map(([g, rows]) => `<optgroup label="${g}">${rows.map(([k, l]) => `<option value="${k}" ${k === key ? 'selected' : ''}>${l}</option>`).join('')}</optgroup>`).join('')}</select>
      <span class="muted small">${se == null ? 'Every season' : `Season ${seasonNum(se)} · ${se}`}${key === 'vsc' ? ' · only games against league coaches' : key === 'rec' ? ' · every game, same as the standings' : ''}</span></div>
    <div class="tablewrap" style="margin-top:8px"><table class="tsboard"><tr><th>#</th><th>Coach</th><th class="num sortable" data-cbflip="1">${esc(label)} ${UI.cbFlip ? '▲' : '▼'}</th></tr>${rows}</table></div>
    <p class="muted small" style="margin:8px 0 0">Tap a coach for their profile, or the stat header to flip the order. 🏆 = league titles. Records include forfeits like the standings; other stats skip them.</p>
    ${coachTrend(se, key, label, dir0 || 1, lines.map(l => ({ n: l.n, col: (() => { const c = l.cs[l.cs.length - 1]; return c.teams[0] ? teamColor(team(c.teams[0])) : '#888'; })() })))}</div>`;
}
// History → Champions, tiered seasons: the League Champion (and how), the national champion when it was a CPU team,
// each tier's champion (🏆 when he also won the conference) and who moved up or down. Tap for that season's postseason.
function tieredChampRow(h) {
  const W = team(h.champTeam), fin = D.games.find(x => x.season === h.season && x.type === 'cfp' && +x.round === 4 && played(x) && (x.home === h.champTeam || x.away === h.champTeam));
  const nat = h.natChamp && h.natChamp !== h.champTeam ? team(h.natChamp) : null;
  const tcs = (h.tierChamps || []).filter(x => x && x.team);
  const mv = (h.moves || []).filter(x => x && (x.up || x.down));
  const inner = `<div class="cr-yr"><b>S${seasonNum(h.season)}</b></div><div class="cr-body"><div class="cr-team win">${teamPlate(W)}<span class="cr-nm">${esc(W.name)}</span>${fin ? `<b class="cr-sc">${esc(fin.home === h.champTeam ? fin.homeScore : fin.awayScore)}</b>` : ''}</div>
    <div class="cr-coach">🏆 ${h.champCoach && h.champCoach !== 'CPU' ? `Coach <b>${esc(h.champCoach)}</b>` : 'CPU'}${h.champHow ? ` · ${esc(h.champHow)}` : ''}</div>
    ${nat ? `<small>National champion: ${esc(nat.name)} (CPU)</small>` : ''}
    ${tcs.length ? `<div class="cr-tiers">${tcs.map(x => `<span class="cr-tc">${esc(x.conf)}: <b>${esc(team(x.team).abbr || team(x.team).name)}</b> ${esc(x.coach || '')}${x.confWon ? ' 🏆' : ''}</span>`).join('')}</div>` : ''}
    ${mv.length ? `<small>${mv.map(x => [x.up ? `▲ ${esc(x.up)}` : '', x.down ? `▼ ${esc(x.down)}` : ''].filter(Boolean).join(' · ')).join(' · ')}</small>` : ''}
    ${h.notes ? `<small>${esc(h.notes)}</small>` : ''}</div><span class="go" aria-hidden="true">›</span>`;
  return `<a class="champrow" href="#postseason" style="--wc:${esc(teamColor(W))}">${inner}</a>`;
}
// History plus this season's champion once the title game is final (finalizing later writes the same thing).
function withLiveChamp() {
  const L = D.league, s = L.season, H = D.history.slice();
  if (H.some(h => h.season === s && h.champTeam)) return H;
  if (tiered(s)) { // tiered seasons: the champion counts once the postseason settles it, before the season is finalized
    const oc = seasonOutcome(s); if (!(oc.champ && oc.champ.final && oc.champ.teamId)) return H;
    const live = { season: s, champTeam: oc.champ.teamId, champCoach: oc.champ.coach, champHow: oc.champ.how, natChamp: (() => { const n = D.games.find(x => x.season === s && x.type === 'cfp' && +x.round === 4 && played(x)); return n ? (+n.homeScore > +n.awayScore ? n.home : n.away) : null; })(),
      tierChamps: oc.tiers.filter(x => x.final && x.teamId).map(x => ({ t: x.t, conf: x.conf, team: x.teamId, coach: x.coach, how: x.how, confWon: !!x.confWon })), awards: [] };
    const i = H.findIndex(h => h.season === s); if (i >= 0) H[i] = { ...H[i], ...live, awards: H[i].awards || [] }; else H.push(live);
    return H;
  }
  const g = D.games.find(x => x.season === s && x.type === 'ccg' && played(x)); if (!g) return H;
  const hw = +g.homeScore > +g.awayScore, w = hw ? 'home' : 'away', l = hw ? 'away' : 'home';
  const live = { season: s, champTeam: g[w], champCoach: coachOf(g, w), champScore: +g[w + 'Score'], runnerTeam: g[l], runnerCoach: coachOf(g, l), runnerScore: +g[l + 'Score'], awards: [] };
  const i = H.findIndex(h => h.season === s); if (i >= 0) H[i] = { ...H[i], ...live, awards: H[i].awards || [] }; else H.push(live);
  return H;
}
// Coach Stats chart: the picked stat after every advance (each week with games), for the span picked above.
// Same look and touch behaviour as the Coach Odds Trend chart on the Odds page.
const CB_PCT = new Set(['rec', 'vsc', 'home', 'away', 'close', 'tg', 'ats', 'fav', 'dog']);
let _cbt = { k: '', v: null };
// opt.groups draws one combined line per group of coaches (tiers); opt.all names the show-everything button.
function coachTrend(se, key, label, better, coaches, opt = {}) {
  if (!coaches.length) return '';
  const pts = [...new Map(D.games.filter(g => played(g) && (se == null || g.season === se)).sort((a, b) => a.season - b.season || a.week - b.week)
    .map(g => [g.season + '|' + g.week, { s: g.season, w: g.week, ccg: g.type === 'ccg', bowl: g.type === 'bowl' }])).values()];
  if (pts.length < 2) return '';
  const ck = [se, key, D.games.filter(played).length, coaches.map(c => c.n).join(',')].join('|');
  if (_cbt.k !== ck) _cbt = { k: ck, v: coaches.map(c => { const v = [], f = []; pts.forEach(p => { const r = coachCareerLine(c.n, se, p), x = r[key], none = r.rec.f === '0-0'; v.push(none ? null : x.v); f.push(none ? '–' : x.f); }); return { v, f }; }) };
  const G = opt.groups, data0 = !G ? _cbt.v : G.map(g => { const idx = coaches.map((c, i) => g.who.includes(c.n) ? i : -1).filter(i => i >= 0), v = [], f = [];
    pts.forEach((_, j) => { const xs = idx.filter(i => _cbt.v[i].v[j] != null).map(i => ({ v: _cbt.v[i].v[j], f: String(_cbt.v[i].f[j]) })), m = xs.map(x => x.f.match(/^(\d+)-(\d+)(?:-(\d+))?$/));
      if (!xs.length) { v.push(null); f.push('–'); return; }
      if (m.every(Boolean)) { const [w, l, t] = [1, 2, 3].map(k => m.reduce((a, q) => a + +(q[k] || 0), 0)); v.push(w + l ? w / (w + l) : null); f.push(`${w}-${l}${t ? '-' + t : ''}`); return; }
      const a = xs.reduce((n, x) => n + x.v, 0) / xs.length; v.push(a); f.push((a > 0 && xs.some(x => /^[+-]/.test(x.f)) ? '+' : '') + a.toFixed(1)); });
    return { v, f }; });
  const pct = CB_PCT.has(key), all = data0.flatMap(x => x.v).filter(v => v != null);
  let minY = pct ? 0 : Math.min(0, ...all), maxY = pct ? 1 : Math.max(1, ...all);
  if (!pct) { const span = maxY - minY, stepN = span <= 5 ? 1 : span <= 12 ? 2 : span <= 30 ? 5 : span <= 60 ? 10 : 20; maxY = Math.ceil(maxY / stepN) * stepN; minY = Math.floor(minY / stepN) * stepN; }
  const label0 = p => p.ccg ? `S${seasonNum(p.s)} Title` : p.bowl ? `S${seasonNum(p.s)} Bowls` : `S${seasonNum(p.s)} Wk${p.w}`;
  const now = userTeams(), league = lineColors(now), teamOf = c => now.find(x => canonCoach(x.coach || '') === canonCoach(c.n));
  const past = lineColors(coaches.filter(c => !teamOf(c)).map(c => ({ id: c.n, name: '', color: c.col, color2: c.col })), league), colOf = c => { const t = teamOf(c); return t ? league[t.id] : past[c.n]; };
  const top = new Set();
  const series = (G || coaches).map((c, i) => ({ id: c.n, ab: c.n, c: G ? c.c : colOf(c), v: data0[i].v, f: data0[i].f })), few = series.length <= 6;   // few enough lines to name every one
  const sel = series.some(t => t.id === UI.cbTrend) ? UI.cbTrend : 'all', one = sel !== 'all';
  { // The top three and you are drawn thicker, on top (same as the odds chart).
    const lv = t => { for (let j = t.v.length - 1; j >= 0; j--) if (t.v[j] != null) return t.v[j]; return null; }, meN = myTeam()?.coach ? canonCoach(myTeam().coach) : '';
    series.filter(t => lv(t) != null).sort((a, b) => (lv(b) - lv(a)) * (better || 1)).slice(0, 3).forEach(t => top.add(t.id)); if (meN) top.add(meN); }
  const narrow = innerWidth < 640, W = narrow ? 360 : 860, H = narrow ? 220 : 280, P = { l: narrow ? 34 : 42, r: narrow ? 58 : 70, t: 12, b: 26 }, n = pts.length;
  const x = i => P.l + i * (W - P.l - P.r) / (n - 1), y = v => P.t + (1 - (v - minY) / (maxY - minY)) * (H - P.t - P.b);
  const tickStep = pct ? .25 : (maxY - minY) / 4, ticks = [...Array(5).keys()].map(i => minY + i * tickStep);
  const tf = v => pct ? Math.round(v * 100) + '%' : (Math.round(v * 10) / 10).toString();
  let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)} after every advance" class="trsvg">`;
  ticks.forEach(v => svg += `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="#2b2024"/><text x="${P.l - 6}" y="${y(v) + 4}" fill="#a69a9c" font-size="11" text-anchor="end">${tf(v)}</text>`);
  // x labels: the start of each season (All-time) or a few weeks (one season).
  const marks = se == null ? pts.map((p, i) => i === 0 || p.s !== pts[i - 1].s ? i : -1).filter(i => i >= 0) : pts.map((_, i) => i).filter(i => i % Math.max(1, Math.ceil(n / (narrow ? 5 : 9))) === 0);
  marks.forEach(i => { if (se == null && i > 0) svg += `<line x1="${x(i)}" x2="${x(i)}" y1="${P.t}" y2="${H - P.b}" stroke="#3a2c30" stroke-dasharray="3 4"/>`; svg += `<text x="${x(i)}" y="${H - 7}" fill="#a69a9c" font-size="11" text-anchor="${i === 0 ? 'start' : 'middle'}">${esc(se == null ? 'S' + seasonNum(pts[i].s) : 'Wk' + pts[i].w)}</text>`; });
  const path = t => { let d = '', pen = false; t.v.forEach((v, i) => { if (v == null) { pen = false; return; } d += (pen ? 'L' : 'M') + x(i).toFixed(1) + ',' + y(v).toFixed(1); pen = true; }); return d; };
  const order = one ? [...series.filter(t => t.id !== sel), series.find(t => t.id === sel)] : [...series.filter(t => !top.has(t.id)), ...series.filter(t => top.has(t.id))];
  order.forEach(t => { const me = t.id === sel; svg += `<path fill="none" d="${path(t)}" stroke-linejoin="round" ${one && !me ? `stroke="${t.c}" stroke-width="1.2" opacity=".3"` : `stroke="${t.c}" stroke-width="${me || few || top.has(t.id) ? 3 : 1.6}"`}/>`; });
  const lastV = t => t.v[n - 1];
  const ends = (one ? series.filter(t => t.id === sel) : [...series].filter(t => lastV(t) != null).sort((a, b) => (lastV(b) - lastV(a)) * better).slice(0, few ? 6 : 3)).filter(t => lastV(t) != null).map(t => ({ t, yy: y(lastV(t)) })).sort((a, b) => a.yy - b.yy);
  for (let i = 1; i < ends.length; i++) if (ends[i].yy - ends[i - 1].yy < 12) ends[i].yy = ends[i - 1].yy + 12;
  for (let i = ends.length - 1; i >= 0; i--) { const lim = i === ends.length - 1 ? H - P.b : ends[i + 1].yy - 12; if (ends[i].yy > lim) ends[i].yy = lim; }
  ends.forEach(e => svg += `<text x="${x(n - 1) + 7}" y="${e.yy + 4}" fill="#f3eeee" font-size="${one ? 12 : 10.5}" font-weight="800">${esc(e.t.ab.slice(0, 8))}</text>`);
  svg += `<g class="trx" style="display:none"><line y1="${P.t}" y2="${H - P.b}" stroke="#a69a9c" stroke-width="1"/>${(one ? series.filter(t => t.id === sel) : series).map(t => `<circle r="${one ? 5 : 3.5}" fill="${t.c}" stroke="#1a1416" stroke-width="1.5" data-tid="${esc(t.id)}"/>`).join('')}</g>`;
  svg += `<rect x="${P.l}" y="0" width="${W - P.l - P.r}" height="${H}" fill="transparent"/></svg>`;
  const data = { kind: 'cb', noun: opt.noun || 'coaches', W, H, P, n, minY, maxY, one, sel, better, stat: label, labels: pts.map(label0), teams: series };
  const picker = `<div class="trpick"><button data-cbtrend="all" class="${one ? '' : 'on'}">${esc(opt.all || 'League')}</button>${series.map(t => `<button data-cbtrend="${esc(t.id)}" class="${sel === t.id ? 'on' : ''}"><i class="sw" style="background:${t.c}"></i>${esc(t.ab)}</button>`).join('')}</div>`;
  return `<details class="cbtrendbox" ${UI.cbTrendOpen === false ? '' : 'open'}><summary><b>📈 ${esc(label)} over time</b> <span class="muted small">${se == null ? 'every season' : 'Season ' + seasonNum(se)}${opt.sub ? ' · ' + esc(opt.sub) : ''}</span></summary>
    ${picker}<div class="trchart" data-tr="${esc(JSON.stringify(data))}"><div class="trread">${cbReadout(data, n - 1)}</div><div class="trwrap">${svg}</div></div>
    <p class="muted small" style="margin:6px 0 0">Updates after every advance. Touch or hover to see any week; tap a ${G ? 'tier' : 'coach'} above to follow just ${G ? 'that one' : 'them'}.</p></details>`;
}
function cbReadout(D0, i) {
  const when = 'After ' + D0.labels[i].replace(/^S(\d+) Wk(\d+)$/, 'Season $1, Week $2').replace(/^S(\d+) (Title|Bowls)$/, (m, a, b) => `Season ${a}, ${b === 'Title' ? 'the title game' : 'bowl season'}`);
  const live = D0.teams.filter(t => t.v[i] != null).sort((a, b) => (b.v[i] - a.v[i]) * D0.better);
  if (D0.one) {
    const t = D0.teams.find(x => x.id === D0.sel), r = t.v[i] == null ? null : live.findIndex(x => x.id === t.id) + 1;
    return `<div class="trone"><div><span class="muted small">${esc(when)}</span><div class="trbig"><i class="sw" style="background:${t.c}"></i>${esc(t.ab)} <b>${esc(t.f[i])}</b></div></div>
      <div class="trstats"><span>${r ? `<b>#${r}</b> <em>of ${live.length} ${D0.noun || 'coaches'}</em>` : '<em>Not in the league yet</em>'}</span><span><em>${esc(D0.stat)}</em></span></div></div>`;
  }
  return `<div class="muted small" style="margin-bottom:6px">${esc(when)} · ${esc(D0.stat)}</div><ol class="trlist" style="grid-template-rows:repeat(${Math.ceil(live.length / 2)},auto)">${live.map(t => `<li data-cbtrend="${esc(t.id)}"><i class="sw" style="background:${t.c}"></i><span class="ab">${esc(t.ab)}</span><b>${esc(t.f[i])}</b></li>`).join('')}</ol>`;
}
// Head-to-head list (Schedule → Head-to-Head and coach pages): one row per opposing coach with their current team and
// your record; tap a row to drop down every game between you, newest first, each opening its game page.
function h2hGames(name, o) {
  return coachMeetings(name, o).map(g => {
    const side = coachOf(g, 'home').toLowerCase() === String(name).toLowerCase() ? 'home' : 'away', op = side === 'home' ? 'away' : 'home';
    const my = +g[side + 'Score'], th = +g[op + 'Score'], won = my > th, ab = id => esc(team(id).abbr || team(id).name);
    const when = g.type === 'ccg' ? 'Title game' : g.type === 'bowl' ? esc(g.note || 'Bowl Season') : 'Wk ' + g.week;
    return `<a class="h2hg" href="#game/${esc(g.id)}"><span class="h2hg-w">S${seasonNum(g.season)} · ${when}</span><b class="h2hg-r ${won ? 'win' : 'loss'}">${g.forfeit ? (won ? 'FW' : 'FL') : won ? 'W' : 'L'}</b><span class="h2hg-s">${ab(g[side])} ${g.forfeit ? '' : my}<span class="muted"> – </span>${ab(g[op])} ${g.forfeit ? '' : th}</span><span class="go" aria-hidden="true">›</span></a>`;
  }).join('');
}
function h2hList(name, rows, compact = false) {
  const open = UI.h2h || (UI.h2h = {}), teams = userTeams();
  const teamOfCoach = o => teams.find(t => canonCoach(t.coach || '').toLowerCase() === String(o).toLowerCase());
  return `<div class="h2hlist${compact ? ' compact' : ''}">${rows.map(r => { const k = name + '|' + r.o, on = !!open[k], t = teamOfCoach(r.o), n = r.w + r.l;
    return `<div class="h2hr${on ? ' on' : ''}${n ? '' : ' none'}" data-h2h="${esc(k)}" role="button" tabindex="0" aria-expanded="${on}">
      <span class="h2h-nm"><a href="#coach/${esc(slug(r.o))}">${esc(r.o)}</a></span><span class="h2h-tm">${t ? chip(t.id, { abbr: true, rank: false }) : ''}</span>
      <span class="h2h-rec"><b class="${r.w > r.l ? 'win' : r.w < r.l ? 'loss' : ''}">${r.w}-${r.l}</b><small>${n ? Math.round(r.w / n * 100) + '%' : 'never played'}</small></span><span class="h2h-car" aria-hidden="true">›</span></div>
      ${on ? `<div class="h2h-games">${n ? h2hGames(name, r.o) || '<span class="muted small">No games found.</span>' : '<span class="muted small">You haven\'t played each other yet.</span>'}</div>` : ''}`; }).join('')}</div>`;
}
function coachMeetings(c1, c2, exceptId) {
  if (!c1 || !c2 || c1 === 'CPU' || c2 === 'CPU') return [];
  const key = [c1, c2].sort().join('|');
  return D.games.filter(g => played(g) && g.id !== exceptId && [coachOf(g, 'home'), coachOf(g, 'away')].sort().join('|') === key)
    .sort((a, b) => b.season - a.season || b.week - a.week);
}
function meetingWinner(g) { const hw = +g.homeScore > +g.awayScore; return { coach: coachOf(g, hw ? 'home' : 'away'), team: hw ? g.home : g.away, ws: Math.max(+g.homeScore, +g.awayScore), ls: Math.min(+g.homeScore, +g.awayScore), lteam: hw ? g.away : g.home, lcoach: coachOf(g, hw ? 'away' : 'home') }; }

// ---- Phone notifications (Account page) ----
function pushCard() {
  const head = '<h2>Phone Notifications</h2>';
  if (!pushSupported()) {
    if (isIOS() && !isStandalone()) return head + `<div class="card"><p style="margin-top:0">On iPhone, notifications work once the OEC Hub is on your Home Screen (iOS 16.4 or newer). Add it, open it from the Home Screen icon, log in, then come back here.</p><a class="btn sm" href="#install">📱 How to add it</a></div>`;
    return head + '<div class="card muted">This browser can\'t receive notifications. Try Safari on iPhone (from the Home Screen) or Chrome on Android.</div>';
  }
  if (!D.league.pushKey) return head + `<div class="card muted">Notifications aren't switched on for the league yet.${isCommish() ? ' Set them up in Commissioner Tools → Settings.' : ''}</div>`;
  if (Notification.permission === 'denied') return head + `<div class="card"><p style="margin:0">Notifications are blocked for this site. Turn them back on in your phone's Settings → Notifications → OEC Hub${isIOS() ? '' : ' (or the browser\'s site settings)'}, then come back here.</p></div>`;
  const cur = Notification.permission === 'granted' ? pushLocal() : null;
  if (!cur) return head + `<div class="card"><p style="margin-top:0">Get a notification when the league advances, before your game kicks off, and when a coach sends you kickoff times.</p><button data-act="pushOn">🔔 Turn on notifications</button></div>`;
  const pf = { ...pushDefaults(), ...(cur.prefs || {}) };
  return head + `<div class="card"><p style="margin-top:0">🔔 On for this device. Pick what you want:</p>
    <div class="pushprefs">${PUSH_PREFS.map(([k, l]) => `<label class="chk"><input type="checkbox" data-pushpref="${k}" ${pf[k] ? 'checked' : ''}> ${esc(l)}</label>${k === 'finals' && pf.finals ? finalTeamsPicker(pf.finalTeams || []) : ''}`).join('')}</div>
    <button class="ghost sm" data-act="pushOff" style="margin-top:10px">Turn off on this device</button></div>`;
}
// Final-score alerts: follow every game, or only games with the teams picked here.
function finalTeamsPicker(sel) {
  const ts = leagueTeams().slice().sort((a, b) => a.name.localeCompare(b.name));
  return `<div class="finteams"><span class="muted small">Final scores for:</span>
    <button type="button" class="chipbtn${sel.length ? '' : ' on'}" data-finteam="">All games</button>
    ${ts.map(t => `<button type="button" class="chipbtn${sel.includes(t.id) ? ' on' : ''}" data-finteam="${esc(t.id)}"><i class="sw" style="background:${esc(teamColor(t))}"></i>${esc(t.abbr || t.name)}</button>`).join('')}</div>`;
}
// Tapping a notification while the site is already open: the service worker sends the page to show.
// Pick up a new version of the notification worker right away (iPhones otherwise keep the old one for a while).
// The same worker keeps the site's files on the phone so the app opens instantly (see push-sw.js); it's set up for
// everyone once the page has loaded, and checked for a newer version each visit.
if ('serviceWorker' in navigator) addEventListener('load', () => navigator.serviceWorker.register('push-sw.js').then(r => r.update()).catch(() => { }));
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => {
  const h = e.data && e.data.type === 'oec-open' && e.data.hash;
  if (h && /^#[\w/-]+$/.test(h)) { if (location.hash === h) route(); else location.hash = h; scrollTo(0, 0); }
});
// ---- Add to Home Screen ----
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isPhone = () => isIOS() || /Android/.test(navigator.userAgent);
function installTip() {
  let dismissed = false; try { dismissed = localStorage.getItem('oecA2HS') === '1'; } catch (e) { }
  if (!isPhone() || isStandalone() || dismissed) return '';
  return `<div class="card a2hs"><span>📱 Add the OEC Hub to your Home Screen.</span><span class="a2hs-act"><a href="#install">Show me how</a><button class="x" data-a2hsx aria-label="Dismiss">✕</button></span></div>`;
}
PAGES.install = function () {
  const ios = isIOS(), and = /Android/.test(navigator.userAgent);
  const iphone = `<div class="card"><h3 style="margin-top:0">iPhone / iPad</h3><ol class="steps">
    <li>Open the site in <b>Safari</b>. Other apps' built-in browsers can't add it; Chrome works too on newer iOS.</li>
    <li>Tap the <b>Share</b> button (the square with the up arrow). In Safari it's at the bottom of the screen, or behind the <b>⋯</b> button.</li>
    <li>Scroll down and tap <b>Add to Home Screen</b>.</li>
    <li>Keep the name "OEC Hub" and tap <b>Add</b>.</li></ol></div>`;
  const android = `<div class="card"><h3 style="margin-top:0">Android</h3><ol class="steps">
    <li>Open the site in <b>Chrome</b>.</li>
    <li>Tap the <b>⋮</b> menu in the top right.</li>
    <li>Tap <b>Add to Home screen</b> (or <b>Install app</b>), then <b>Install</b> or <b>Add</b>.</li></ol></div>`;
  return `<h2>Add to Home Screen</h2>
    ${isStandalone() ? '<div class="notice">✅ You\'re already using the Home Screen app.</div>' : ''}
    <div class="card"><p style="margin:0">The OEC Hub works like an app once it's on your Home Screen: it gets its own icon, opens full screen without the browser bars, and stays logged in.</p></div>
    ${and && !ios ? android + iphone : iphone + android}`;
};
// Every bet that touches this game (singles and parlay legs), so nobody has to dig through the sportsbook for them.
function gameBets(g) {
  const ws = D.wagers.filter(w => !w.deleted && (w.gameId === g.id || (w.market === 'parlay' && (w.legs || []).some(l => l.gameId === g.id))));
  if (!ws.length) return played(g) || g.forfeit ? '' : `<div class="card"><h3 style="margin-top:0">Bets on this game</h3><p class="muted small" style="margin:0">No bets yet.</p></div>`;
  const STO = { open: 0, won: 1, cashed: 1.5, push: 2, void: 3, lost: 4 };
  const payOf = w => w.status === 'push' || w.status === 'void' ? w.stake : w.status === 'cashed' ? w.stake + (w.payout || 0) : w.stake + winProfit(w);
  const pay = w => { const v = payOf(w).toLocaleString(); return w.status === 'lost' ? `<s class="muted">${v}</s>` : w.status === 'won' || w.status === 'cashed' ? `<b class="win">${v}</b>` : w.status === 'push' || w.status === 'void' ? `${v}<div class="show-xs muted small">${w.status === 'void' ? 'refunded' : 'push'}</div>` : v; };
  const mark = r => r === 'won' ? ' <span class="win">✓</span>' : r === 'lost' ? ' <span class="loss">✗</span>' : r === 'push' || r === 'void' ? ' <span class="muted">(push)</span>' : '';
  const bet = w => {
    if (w.market !== 'parlay') return esc(wagerLabel(w).replace(/ — .*$/, '')) + boostTag(w);
    const here = w.legs.filter(l => l.gameId === g.id), rest = w.legs.length - here.length;
    return `${w.legs.length}-leg parlay (${fmtOdds(w.odds)})${boostTag(w)}<div class="muted small">${here.map(l => esc(wagerLabel(l).replace(/ — .*$/, '')) + mark(l.result)).join('<br>')}${rest ? `<br>+ ${rest} leg${rest === 1 ? '' : 's'} on other games` : ''}</div>`;
  };
  ws.sort((a, b) => (STO[a.status] ?? 9) - (STO[b.status] ?? 9) || b.stake - a.stake || (b.ts || 0) - (a.ts || 0));
  // Filters: which team a bet backs (spread/ML side, or team total) and what kind of bet it is. A parlay goes by its leg(s) on this game.
  const legsHere = w => w.market === 'parlay' ? (w.legs || []).filter(l => l.gameId === g.id) : [w];
  const sideOf = l => l.market === 'ml' || l.market === 'spread' ? l.pick : l.market === 'tth' ? 'home' : l.market === 'tta' ? 'away' : '';
  const typeOf = l => l.market === 'tth' || l.market === 'tta' ? 'tt' : l.market === 'total' ? 'total' : l.market;
  const TYPES = [['spread', 'Spread'], ['ml', 'ML'], ['total', 'O/U'], ['tt', 'Team Total'], ['parlay', 'Parlays']];
  const F = (UI.gbf || {})[g.id] || {}, fTeam = F.team || '', fType = F.type || '';
  const teamOk = (w, t) => !t || legsHere(w).some(l => sideOf(l) === t);
  const typeOk = (w, k) => !k || (k === 'parlay' ? w.market === 'parlay' : w.market !== 'parlay' && typeOf(w) === k);
  const shown = ws.filter(w => teamOk(w, fTeam) && typeOk(w, fType));
  const chip = (kind, val, label, on, sw) => `<button type="button" class="chipbtn${on ? ' on' : ''}" data-gbf="${kind}" data-gbv="${val}" data-gbg="${esc(g.id)}">${sw ? `<i class="sw" style="background:${esc(sw)}"></i>` : ''}${label}</button>`;
  const teamChips = ['away', 'home'].filter(sd => ws.some(w => teamOk(w, sd))).map(sd => { const t = team(g[sd]); return chip('team', sd, esc(t.abbr || t.name), fTeam === sd, teamColor(t)); });
  const typeChips = TYPES.filter(([k]) => ws.some(w => typeOk(w, k) && teamOk(w, fTeam))).map(([k, n]) => chip('type', k, n, fType === k));
  const filters = ws.length < 2 ? '' : `<div class="betfilt">${teamChips.length > 1 ? `<div>${chip('team', '', 'Both teams', !fTeam)}${teamChips.join('')}</div>` : ''}${typeChips.length > 1 || fType ? `<div>${chip('type', '', 'All bets', !fType)}${typeChips.join('')}</div>` : ''}</div>`;
  const total = shown.reduce((t, w) => t + (+w.stake || 0), 0), filtered = shown.length !== ws.length;
  return `<div class="card"><h3 style="margin-top:0">Bets on this game</h3><p class="muted small" style="margin-top:0">${filtered ? `${shown.length} of ${ws.length}` : ws.length} bet${ws.length === 1 ? '' : 's'} · ${total.toLocaleString()} Crackers wagered</p>
    ${filters}${shown.length ? '' : '<p class="muted small">No bets match these filters.</p>'}
    <div class="tablewrap"${shown.length ? '' : ' hidden'}><table class="bets"><tr><th>Coach</th><th>Bet</th><th class="num">Stake</th><th class="num">Payout</th><th class="num hide-xs">Status</th></tr>
    ${shown.map(w => `<tr><td>${coachCell(w)}</td><td class="wrap">${bet(w)}</td><td class="num">${(+w.stake || 0).toLocaleString()}</td><td class="num">${pay(w)}</td><td class="num hide-xs">${statusPill(w)}</td></tr>`).join('')}</table></div></div>`;
}
PAGES.game = function (id) {
  const g = D.games.find(x => x.id === id); if (!g) return '<div class="card empty">Game not found.</div>';
  const L = D.league, s = g.season, A = team(g.away), H = team(g.home), done = played(g), l = lineOf(g), p = winPct(g, l);
  const rk = t => rankOf(t.id, s, g.week), rn = t => (rk(t) ? '#' + rk(t) + ' ' : '') + t.name;
  const recs = records(s, g.week), ra = recs[A.id], rh = recs[H.id];   // record and rank both as of kickoff
  const ca = isUserTeam(A) ? A.coach : (g.awayCoach || 'CPU'), ch = isUserTeam(H) ? H.coach : (g.homeCoach || 'CPU');
  const coachA = done ? coachOf(g, 'away') : ca, coachH = done ? coachOf(g, 'home') : ch;
  const pbA = playbookOf(A, s, coachA), pbH = playbookOf(H, s, coachH);
  // A finished game shows both teams as they were going in (stats from earlier weeks only).
  const upto = done ? g.week : Infinity, recs0 = done ? records(s, upto) : recs;
  const PA = teamProfile(A.id, s, upto), PH = teamProfile(H.id, s, upto);
  const R = ratings(s, done ? g.week : nowUpto()), formOf = t => { const r = R[t.id]; if (!r || !r.perf.length) return null; const x = r.perf.slice(-3); return x.reduce((a, b) => a + b.v, 0) / x.length; };
  const fav = l ? (l.spread <= 0 ? H : A) : null, dog = fav ? (fav === H ? A : H) : null;
  // A finished game is written as of the day it went final: only meetings played before it count.
  const meets = coachMeetings(coachA, coachH, g.id).filter(x => !done || x.season < s || (x.season === s && x.week < g.week));
  const mw = meets.reduce((o, m) => { const w = meetingWinner(m).coach; o[w] = (o[w] || 0) + 1; return o; }, {});
  const isGotw = gotwTally(s, g.week).game?.id === g.id;
  const dA = divOf(A, s), dH = divOf(H, s);
  const same = A.conf === L.conference && H.conf === L.conference && dA && dA === dH && divisions(s).length > 1;
  const divOrder = same ? orderGroup(leagueTeams().filter(t => divOf(t, s) === dA).map(t => t.id), s) : [];
  const where = g.neutral ? 'at a neutral site' : `at ${H.name}`;

  // ----- headline + story -----
  // Each game gets its own mix: a pool of true facts is built from the data, every fact has a few phrasings,
  // and a random generator seeded by the game id picks which facts and wordings appear. The same game always
  // reads the same way (no reshuffling on reload), but no two games read alike.
  const rng = (() => { let h = 2166136261; for (const c of String(g.id) + (done ? 'r' : 'p')) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } let a = h >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; })();
  const pick = arr => arr[Math.floor(rng() * arr.length)];
  // Across a week: the stock lines (coach banter, "one play away"...) rotate by the game's place in its week, so the
  // games of one week don't all read alike, and the banter shows up in only some of them. Neither uses rng(), so the
  // rest of each story is unchanged.
  const wkIds = D.games.filter(x => x.season === g.season && x.week === g.week && (x.type || 'reg') === (g.type || 'reg') && (played(x) === done)).map(x => x.id).sort();
  const slot = Math.max(0, wkIds.indexOf(g.id)), hsh = k => { let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
  const rot = (k, arr) => arr[(hsh(k) + slot) % arr.length], sometimes = (k, n) => (hsh(k) + slot) % n === 0;
  const shuffle = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const coachOfT = t => t === H ? coachH : coachA, hasCoach = t => coachOfT(t) && coachOfT(t) !== 'CPU';
  const who = t => hasCoach(t) ? `${possN(coachOfT(t))} ${t.name}` : t.name;          // "Kahuna's FIU"
  const nick = t => { const m = mascotOf(t); return m ? `the ${m}` : t.name; };       // "the Panthers"
  const Cap = x => x.charAt(0).toUpperCase() + x.slice(1);
  const ord = n => n + (n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
  const lt = leagueTeams(), ppgRank = {}, papgRank = {};
  (() => { const pr = lt.map(t => ({ id: t.id, P: teamProfile(t.id, s, upto) })).filter(x => x.P.gp);
    pr.slice().sort((a, b) => b.P.pf / b.P.gp - a.P.pf / a.P.gp).forEach((x, i) => ppgRank[x.id] = i + 1);
    pr.slice().sort((a, b) => a.P.pa / a.P.gp - b.P.pa / b.P.gp).forEach((x, i) => papgRank[x.id] = i + 1); })();
  const nT = Object.keys(ppgRank).length;
  const seasonGames = t => D.games.filter(x => x.season === s && played(x) && !x.forfeit && (x.home === t.id || x.away === t.id)).sort((a, b) => a.week - b.week);
  const scoreOf = (x, t) => x.home === t.id ? +x.homeScore : +x.awayScore, oppScore = (x, t) => x.home === t.id ? +x.awayScore : +x.homeScore;
  const lastGame = t => seasonGames(t).filter(x => x.week < g.week).pop();
  const careerWins = (coach, beforeThis) => coach && coach !== 'CPU' ? D.games.filter(x => played(x) && !x.forfeit && (!beforeThis || x.season < s || (x.season === s && x.week < g.week)) && (coachOf(x, 'home') === coach || coachOf(x, 'away') === coach))
    .filter(x => { const hw = +x.homeScore > +x.awayScore; return coachOf(x, hw ? 'home' : 'away') === coach; }).length : 0;

  let title;
  const paras = []; let stake = null;
  const divRec = t => { let w = 0, l = 0; D.games.filter(x => x.season === s && played(x) && (x.type || 'reg') === 'reg' && (x.home === t.id || x.away === t.id)).forEach(x => {
    const o = team(x.home === t.id ? x.away : x.home); if (!divOf(t, s) || divOf(o, s) !== divOf(t, s) || o.conf !== t.conf) return; const won = (x.home === t.id) === (+x.homeScore > +x.awayScore); won ? w++ : l++; }); return `${w}-${l}`; };
  const recTxt = t => { const r = recs[t.id]; if (tiered(s)) return tierOfTeam(t) ? `${r.w}-${r.l}, ${r.cw}-${r.cl} ${t.conf}` : 'CPU team'; if (t.conf !== L.conference) return `${r.w}-${r.l}`; return `${r.cw}-${r.cl} ${L.conference}${divOf(t, s) ? `, ${divRec(t)} ${divOf(t, s)}` : ''}`; };
  const cTxt = c => c && c !== 'CPU' ? `${possN(c)} ` : '';
  // ----- voice: what each team is about, from its playbook and its season so far -----
  // Playbooks give the scheme ("Air Raid", "Spread Option", "3-3-5 Tite"); scoring gives the identity. Lines built
  // from these are hedged ("by the look of the scoreboard") because box scores aren't tracked, only final scores.
  const pbOf = t => (t === A ? pbA : pbH) || {};
  const sch = t => String(pbOf(t).off || '').trim(), dsch = t => { const d = String(pbOf(t).def || '').trim(); return /^multiple$/i.test(d) ? '' : d; };
  const styleOf = t => { const o = sch(t).toLowerCase(); if (!o) return null; if (/option|flexbone|wing|power|i-form|pistol|ground|smash|run(?!\s*(and|&|n')\s*shoot)/.test(o)) return 'ground'; if (/air|shoot|west coast|spread|pass|pro/.test(o)) return 'air'; return 'bal'; };
  const cName = t => hasCoach(t) ? coachOfT(t) : null;
  const theirO = t => sch(t) ? `${cName(t) ? possN(cName(t)) : possN(t.name)} ${sch(t)}` : `the ${t.name} offense`;
  const theirD = t => dsch(t) ? `${possN(t.name)} ${dsch(t)} defense` : `the ${t.name} defense`;
  const idOf = (t, P) => { if (!P || !P.gp) return null; const ppg = P.pf / P.gp, pag = P.pa / P.gp;
    return { ppg, pag, o: ppg >= 40 || ppgRank[t.id] === 1 ? 'elite' : ppg >= 31 ? 'good' : ppg <= 20 ? 'weak' : 'avg', d: pag <= 17 || papgRank[t.id] === 1 ? 'elite' : pag <= 23 ? 'good' : pag >= 34 ? 'leaky' : 'avg' }; };

  if (done && g.forfeit) {
    const w = +g.homeScore > +g.awayScore ? H : A, lo = w === H ? A : H;
    title = `${w.name} Takes a Forfeit Win Over ${lo.name}`;
    paras.push(`${who(w)} was awarded a forfeit win over ${lo.name} in ${wkOf(g)}. All bets on this game were refunded.`);
  } else if (done) {
    const w = +g.homeScore > +g.awayScore ? H : A, lo = w === H ? A : H, ws = Math.max(+g.homeScore, +g.awayScore), ls = Math.min(+g.homeScore, +g.awayScore);
    const mar = ws - ls, tot = ws + ls, pw = p ? (w === H ? p.h : p.a) : 50, upset = pw < 42;
    const cw = coachOfT(w), cl = coachOfT(lo);
    // Headline: the most striking angle, worded one of several ways.
    const T = [];
    if (g.type === 'ccg') T.push([100, [`${w.name} Wins the League Championship`, `${rn(w)} Are Your Champions`, `Crowned: ${w.name} Takes the Title, ${ws}-${ls}`]]);
    if (ls === 0) T.push([90, [`${w.name} Pitches a Shutout`, `Zero: ${w.name} Blanks ${lo.name}`, `${w.name} Doesn't Allow a Point`]]);
    if (upset) T.push([88, [`Shock in ${wkOf(g)}: ${rn(w)} Stuns ${rn(lo)}`, `Nobody Saw It Coming: ${w.name} Topples ${lo.name}`, `Upset! ${w.name} Takes Down ${rn(lo)}`]]);
    if (mar <= 3) T.push([80, [`${w.name} Survives ${lo.name} in a Thriller`, `Down to the Wire: ${w.name} Edges ${lo.name}`, `By a Hair: ${w.name} ${ws}, ${lo.name} ${ls}`]]);
    if (mar >= 28) T.push([70, [`${w.name} Rolls Past ${lo.name}`, `${w.name} Runs ${lo.name} Off the Field`, `No Contest: ${w.name} ${ws}, ${lo.name} ${ls}`]]);
    if (tot >= 80) T.push([65, [`Shootout: ${w.name} Outlasts ${lo.name}, ${ws}-${ls}`, `Points Galore as ${w.name} Beats ${lo.name}`]]);
    if (cw !== 'CPU' && cl !== 'CPU' && meets.length && meetingWinner(meets[0]).coach === cl) T.push([60, [`Payback: ${cw} Gets Even With ${cl}`, `${cw} Settles the Score With ${cl}`]]);
    // Coach-vs-coach challenge on this game: a headline option, and a line right after the lead.
    const chx = challengeOf(g.id), chr = chx && chx.status === 'accepted' ? challengeResult(chx) : null;
    const chW = chr && (chr.winner === chx.from ? chx.fromName : chx.toName), chL = chr && (chr.winner === chx.from ? chx.toName : chx.fromName), chA = chr && Number(chx.amount).toLocaleString();
    if (chr) T.push([84, [`${chW} Wins the Game and ${chA} Crackers`, `Pay Up, ${chL}: ${chW} Cashes the Challenge`, `${chW} Collects ${chA} Crackers From ${chL}`]]);
    T.push([0, [`${w.name} Handles ${lo.name}`, `${w.name} Takes Care of Business Against ${lo.name}`, `${w.name} Beats ${lo.name}, ${ws}-${ls}`]]);
    title = pick(T.sort((x, y) => y[0] - x[0])[0][1]);
    // Lead paragraph.
    const lead = [];
    if (ls === 0) lead.push(`${Cap(who(w))} didn't give up a single point. ${pick([`The final read ${ws}-0`, `${ws}-0, and it was never in doubt`, `${lo.name} left ${wkOf(g)} without a point on the board`])}.`);
    else if (mar <= 3) lead.push(pick([`This one came down to the last possession. ${Cap(who(w))} held on to beat ${who(lo)} ${ws}-${ls} in ${wkOf(g)}.`, `${Cap(who(w))} and ${who(lo)} traded punches all night, and when it was over ${w.name} had it, ${ws}-${ls}.`, `Three points or fewer decided it: ${who(w)} ${ws}, ${who(lo)} ${ls}.`]));
    else if (mar >= 28) lead.push(pick([`It got out of hand quickly. ${Cap(who(w))} beat ${who(lo)} ${ws}-${ls}.`, `${Cap(who(w))} put up ${ws} and won by ${mar}, leaving ${who(lo)} with nothing to show for ${wkOf(g)}.`, `${ws}-${ls}. ${Cap(who(w))} made a statement against ${who(lo)}.`]));
    else lead.push(pick([`${Cap(who(w))} beat ${who(lo)} ${ws}-${ls} in ${wkOf(g)}.`, `${wkOf(g)} went to ${who(w)}, ${ws}-${ls} over ${who(lo)}.`, `${Cap(who(w))} took care of ${who(lo)}, ${ws}-${ls}.`,
      `${Cap(who(w))} handled its business, ${ws}-${ls} over ${who(lo)}.`, `Final from ${wkOf(g)}: ${w.name} ${ws}, ${lo.name} ${ls}.${cw !== 'CPU' ? ` ${cw} will take it.` : ''}`, `${Cap(who(w))} got the job done against ${who(lo)}, ${ws}-${ls}.`]));
    if (g.type === 'ccg') lead.push(`That makes ${w.name} the Season ${seasonNum(s)} league champion${cw !== 'CPU' ? ` and puts ${cw} in the record books` : ''}.`);
    if (upset) lead.push(rot('upset', [`The model gave ${w.name} just a ${pw}% chance before kickoff.`, `Going in, ${w.name} had a ${pw}% shot according to the model. So much for that.`, `Only ${pw}% of simulations had ${w.name} winning this one.`, `${w.name} won at ${pw}% odds. That's why they play the games.`]));
    // Color: what the score says about how it went, in the voice of someone who watched the scoreboard all night.
    {
      const sw_ = styleOf(w), cwN = cName(w), clN = cName(lo);
      let c = '';
      if (ws >= 42 && ls > 0) c = sw_ === 'air' ? pick([`${Cap(theirO(w))} was dialed in. You don't hang ${ws} by accident, and ${nick(lo)} spent most of the night chasing receivers.`, `By the look of the scoreboard, ${lo.name} never found an answer for ${theirO(w)}. ${ws} points is a long day for any secondary.`, `${Cap(theirO(w))} did exactly what it was built to do: spread ${lo.name} out and make it pay, ${ws} points' worth.`])
        : sw_ === 'ground' ? pick([`${Cap(nick(w))} leaned on ${theirO(w)} and ${lo.name} couldn't get off the field. ${ws} points later, it's safe to say the trenches belonged to ${w.name}.`, `You don't score ${ws} out of ${theirO(w)} unless you're moving people up front. ${lo.name} is going to feel this one tomorrow.`, `${Cap(theirO(w))} kept pounding, and eventually ${lo.name} stopped being able to do anything about it.`])
        : pick([`${ws} points tells you most of what you need to know: ${lo.name} just couldn't get stops.`, `${w.name} scored seemingly whenever it wanted to, ${ws} in all.`, `The ${w.name} offense was rolling from start to finish.`]);
      else if (ls <= 10 && ls > 0) c = pick([`${Cap(theirD(w))} set the tone all night, holding ${lo.name} to ${ls}.`, `${lo.name} managed just ${ls} points${clN ? `, and ${clN} is going to have some tough questions for that offense this week` : ''}.`, `Points were hard to find for ${lo.name}. ${Cap(theirD(w))} made sure of that.`]);
      else if (tot >= 80) c = pick([`Defense was optional in this one. ${tot} combined points, and the scoreboard operator earned some overtime.`, `If you like offense, this was your game: ${tot} points between them.`, `Both defenses would probably like to burn this film. ${tot} points went up.`]);
      else if (tot <= 30) c = pick([`This one was a rock fight. ${tot} total points, and every yard was earned.`, `Old-school football: ${tot} combined points and plenty of punting.`, `Nobody's putting this one on a highlight reel, but ${w.name} won't care.`]);
      else if (ws >= 28 && mar >= 8) c = sw_ === 'air' ? pick([`${Cap(theirO(w))} made enough plays to keep ${lo.name} at arm's length.`, `${Cap(theirO(w))} did its thing, and ${nick(lo)} never quite caught up.`, `${Cap(theirO(w))} kept stretching the field, and ${lo.name} kept running out of answers.`])
        : sw_ === 'ground' ? pick([`${Cap(theirO(w))} kept the chains moving and the clock running, exactly how it's drawn up.`, `${Cap(theirO(w))} wore ${lo.name} down. Not flashy, just effective.`])
        : pick([`It was a steady, professional win for ${w.name}.`, `${w.name} never really let ${lo.name} get comfortable.`, `Solid all around for ${w.name}: score when you need to, get stops when it counts.`]);
      else if (mar <= 7 && clN) c = rot('close', [`${clN} was one play away.`, `${Cap(who(lo))} had its chances. It just couldn't close.`, `${lo.name} had it within reach and couldn't finish.`, `A play or two the other way and this one flips.`]);
      if (c) lead.push(c);
    }
    paras.push(lead.join(' '));
    // Top performers from the broadcast's player ratings (published ratings only). The wording is picked from the game
    // id, not the story's random draw, so the rest of the story stays the same once the ratings load.
    { const rr = aiLive(g) ? aiRecap(g) : null, rp = side => (rr?.pl || []).filter(p => p.s === side && p.g).sort((a, b) => b.g - a.g);
      if (rr) { const wS = g.home === w.id ? 'home' : 'away', lS = wS === 'home' ? 'away' : 'home', bw = rp(wS)[0], bl = rp(lS)[0];
        const dw = rp(wS).find(p => p !== bw && p.u === 'D' && p.g >= 7.5), bits = [], hp = gpick(g);
        if (bw) bits.push(hp([`${rName(bw)} led ${w.name} with ${aR(bw.g)} ${fmtRate(bw.g)} rating.`, `${w.name}'s best player on the field was ${rName(bw)}, rated ${fmtRate(bw.g)}.`, `${rName(bw)} graded out at ${fmtRate(bw.g)}, tops for ${w.name}.`]));
        if (dw) bits.push(hp([`On defense, ${rName(dw)} earned ${aR(dw.g)} ${fmtRate(dw.g)}.`, `${rName(dw)} anchored the defense at ${fmtRate(dw.g)}.`]));
        if (bl) bits.push(hp([`For ${lo.name}, ${rName(bl)} was the bright spot at ${fmtRate(bl.g)}.`, `${rName(bl)} did what he could for ${lo.name}, rated ${fmtRate(bl.g)}.`]));
        if (bits.length) paras.push(bits.join(' ')); } }
    if (chr) paras.push(chr.winner === chx.from
      ? pick([`⚔️ ${chx.fromName} put ${chA} Crackers on this one before kickoff and challenged ${chx.toName} to match it. ${chx.toName} did, and now ${chx.toName} is paying up.`, `⚔️ The side bet: ${chx.fromName} challenged ${chx.toName} for ${chA} Crackers, and called it. That's ${chA} Crackers changing hands.`])
      : pick([`⚔️ ${chx.fromName} challenged ${chx.toName} for ${chA} Crackers before this one. ${chx.toName} accepted, won, and gets to collect.`, `⚔️ ${chx.fromName} picked the wrong coach to challenge. ${chx.toName} took the ${chA}-Cracker bet and cashed it.`]));
    // Everything else true about this game, scored by how interesting it is; a random handful makes the cut.
    const F = [];
    if (l) {
      const m = +g.homeScore - +g.awayScore + l.spread, cov = m === 0 ? null : (m > 0 ? H : A), favWon = fav && fav === w;
      const ats = m === 0 ? `The spread pushed right on ${fmtLine(-Math.abs(l.spread))}.` : !fav ? `It closed as a pick'em, so ${w.name} cashed for anyone holding it.` : favWon && cov === fav ? (Math.abs(m) <= 3 ? pick([`${fav.name} covered the ${Math.abs(l.spread)}, barely. Anyone laying the points can exhale now.`, `${fav.name} squeaked past the ${Math.abs(l.spread)}-point spread.`]) : pick([`${fav.name} covered the ${Math.abs(l.spread)} points comfortably.`, `Anyone laying ${Math.abs(l.spread)} with ${fav.name} got paid.`])) : favWon ? pick([`${fav.name} won but didn't cover the ${Math.abs(l.spread)}, a frustrating finish for anyone laying the points.`, `The ${dog.name} backers got the last laugh: ${fav.name} won, but not by ${Math.abs(l.spread)}.`]) : `${dog.name} didn't just cover as a ${Math.abs(l.spread)}-point underdog, it won outright.`;
      const od = Math.abs(tot - l.total);
      const ou = tot === l.total ? `The total landed exactly on ${l.total}.` : od <= 3.5 ? (tot > l.total ? pick([`The over squeaked home: ${tot} points against a ${l.total} total.`, `Over bettors were sweating until the end, but ${tot} points just cleared the ${l.total}.`]) : pick([`The under (${l.total}) survived by a whisker with ${tot} points scored.`, `Under bettors held their breath: ${tot} points, just under the ${l.total}.`]))
        : tot > l.total ? pick([`The ${tot} combined points flew over the ${l.total} total.`, `Over bettors had an easy night: ${tot} points against a total of ${l.total}.`]) : pick([`The under (${l.total}) never felt in danger with only ${tot} points scored.`, `Just ${tot} points went up, well under the ${l.total} total.`]);
      F.push([40 + rng() * 30, ats + ' ' + ou]);
    }
    const sw = streak(records(s, g.week + 1)[w.id]), sl0 = streak(records(s, g.week)[lo.id]), sw0 = streak(records(s, g.week)[w.id]), sl = streak(records(s, g.week + 1)[lo.id]);
    if (/^W\d+$/.test(sw) && +sw.slice(1) >= 3) F.push([60, pick([`That's ${sw.slice(1)} straight wins for ${w.name}.`, `${Cap(nick(w))} have now won ${sw.slice(1)} in a row.`, `The streak is up to ${sw.slice(1)} for ${w.name}.`])]);
    if (/^W\d+$/.test(sl0) && +sl0.slice(1) >= 3) F.push([70, `It also ended a ${sl0.slice(1)}-game winning streak for ${lo.name}.`]);
    if (/^L\d+$/.test(sw0) && +sw0.slice(1) >= 2) F.push([65, `For ${w.name}, it snapped a ${sw0.slice(1)}-game losing skid.`]);
    if (/^L\d+$/.test(sl) && +sl.slice(1) >= 3) F.push([55, pick([`${lo.name} has now dropped ${sl.slice(1)} straight.`, `The skid reaches ${sl.slice(1)} games for ${nick(lo)}.`])]);
    const prevW = seasonGames(w).filter(x => x.id !== g.id && x.week <= g.week);
    if (prevW.length >= 2 && ws > Math.max(...prevW.map(x => scoreOf(x, w)))) F.push([58, `The ${ws} points are a season high for ${w.name}.`]);
    const PWp = teamProfile(w.id, s, g.week); if (PWp.gp >= 2 && ws - PWp.pf / PWp.gp >= 10) F.push([45, `${w.name} came in averaging ${(PWp.pf / PWp.gp).toFixed(1)} points and blew right past it.`]);
    const PLp = teamProfile(lo.id, s, g.week); if (PLp.gp >= 2 && ws - PLp.pa / PLp.gp >= 12) F.push([42, `${lo.name} had been allowing ${(PLp.pa / PLp.gp).toFixed(1)} a game before this. Not this week.`]);
    const sTot = D.games.filter(x => x.season === s && played(x) && !x.forfeit && x.id !== g.id && x.week <= g.week).map(x => +x.homeScore + +x.awayScore);
    if (sTot.length >= 5 && tot > Math.max(...sTot)) F.push([62, `The ${tot} combined points make it the highest-scoring game of the season.`]);
    if (rk(lo) && !rk(w)) F.push([60, `${w.name} took down a ranked opponent in #${rk(lo)} ${lo.name}.`]);
    if (cw !== 'CPU') { const n = careerWins(cw, true) + 1; if (n && (n % 5 === 0 || n === 1)) F.push([50, `It's career win No. ${n} for ${cw} in the league.`]); }
    if (same && lastPlayedWeek(s) === g.week) { const ord2 = orderGroup(leagueTeams().filter(t => divOf(t, s) === dA).map(t => t.id), s); const pos = ord2.indexOf(w.id) + 1; if (pos) F.push([48, pos === 1 ? `${w.name} sits atop the ${dA} after this one.` : `${w.name} is ${ord(pos)} in the ${dA} now.`]); }
    // A little personality: the two coaches, the rosters on paper.
    if (cw !== 'CPU' && cl !== 'CPU' && sometimes('banter', 2)) F.push([52 + rng() * 20, mar >= 21 ? rot('b1', [`${cw} gets the bragging rights in the group chat this week, and it isn't close.`, `Somebody check on ${cl}. That one's going to sting for a few days.`, `${cl} will be studying the film and the schedule, probably in that order.`])
      : mar <= 7 ? rot('b2', [`${cw} survives, ${cl} stews. Expect this one to come up again.`, `${cw} gets to talk a little trash this week. ${cl} gets to plan the rematch.`, `Tip of the cap to both coaches. ${cw} just made one more play than ${cl}.`])
      : rot('b3', [`Tip of the cap to ${cw}, who had ${w.name} ready to go.`, `${cw} earned the right to talk a little trash this week. Don't be surprised if it shows up in the group chat.`, `${cl} will want this one back.`])]);
    else if (cw !== 'CPU' && cl === 'CPU' && sometimes('cpuw', 2)) F.push([40 + rng() * 15, rot('b4', [`Not a bad day at the office for ${cw}.`, `${cw} will take that and move on.`, `Business handled for ${cw}.`])]);
    else if (cl !== 'CPU' && cw === 'CPU' && sometimes('cpul', 2)) F.push([45 + rng() * 15, rot('b5', [`Tough one for ${cl}. The computer doesn't care about feelings.`, `${cl} lost to the CPU, and the group chat will not let that go quietly.`])]);
    if (w.ovr && lo.ovr && lo.ovr - w.ovr >= 3) F.push([50, pick([`On paper, ${lo.name} had the better roster (${lo.ovr} overall to ${w.ovr}). Games aren't played on paper.`, `${w.name} won with less talent on paper, ${w.ovr} overall against ${possN(lo.name)} ${lo.ovr}. That's coaching.`])]);
    // Always-true background facts so every recap has some depth.
    const rAfter = records(s, g.week + 1), rw = rAfter[w.id], rl = rAfter[lo.id];
    const recLine = (t, r) => tiered(s) ? (tierOfTeam(t) ? `${r.w}-${r.l} (${r.cw}-${r.cl} ${t.conf})` : 'CPU') : t.conf === L.conference && (r.cw !== r.w || r.cl !== r.l) ? `${r.w}-${r.l} (${r.cw}-${r.cl} ${L.conference})` : `${r.w}-${r.l}`;
    F.push([30 + rng() * 25, pick([`${w.name} moves to ${recLine(w, rw)}, while ${lo.name} falls to ${recLine(lo, rl)}.`, `The win puts ${w.name} at ${recLine(w, rw)}. ${lo.name} drops to ${recLine(lo, rl)}.`])]);
    // What the model expected, said in a way that fits how the game went: a near coin flip that turned into a blowout
    // isn't "close to the script".
    const anW = /^8/.test(String(pw)) ? 'an' : 'a';
    if (p && !upset) F.push([25 + rng() * 25, pick(pw >= 60
      ? [`${w.name} went in with ${pw >= 80 ? 'a commanding' : 'a'} ${pw}% chance to win${mar >= 10 ? ', and played like it' : ''}.`, `The model liked ${w.name} at ${pw}% before kickoff.`, pw >= 70 ? `No surprise here: the model had ${w.name} winning ${pw}% of the time.` : `The model leaned ${w.name}, at ${pw}%.`]
      : mar >= 17 ? [`The model saw this one as close to even, with ${w.name} at ${pw}%. It wasn't close.`, `Before kickoff it looked like a toss-up, ${w.name} at ${pw}%. ${w.name} settled that in a hurry.`, `The model didn't see this margin coming: ${w.name} went in with ${anW} ${pw}% chance.`]
      : [`The model had it near even, with ${w.name} at ${pw}%.`, `On paper this was close to a toss-up: ${w.name} went in with ${anW} ${pw}% chance to win.`, `${w.name} went in at ${pw}%, about as even as these get.`])]);
    if (PWp.gp) F.push([22 + rng() * 25, ws >= PWp.pf / PWp.gp ? `${w.name} scored ${ws}, ${(ws - PWp.pf / PWp.gp).toFixed(1)} more than its season average going in.` : `${w.name} won without its best offensive day, scoring ${ws} against a season average of ${(PWp.pf / PWp.gp).toFixed(1)}.`]);
    if (PLp.gp) F.push([22 + rng() * 25, ls <= PLp.pf / PLp.gp ? pick([`${lo.name} was held to ${ls}, ${(PLp.pf / PLp.gp - ls).toFixed(1)} below its average.`, `The ${w.name} defense kept ${lo.name} to ${ls} points, well under its ${(PLp.pf / PLp.gp).toFixed(1)} average.`]) : `${lo.name} put up ${ls}, actually above its ${(PLp.pf / PLp.gp).toFixed(1)}-point average. It just wasn't enough.`]);
    const nextOf = t => D.games.filter(x => x.season === s && x.week > g.week && (x.home === t.id || x.away === t.id)).sort((a, b) => a.week - b.week)[0];
    const nw = nextOf(w), nl = nextOf(lo), vsT = (x, t) => `${x.home === t.id ? 'hosts' : 'visits'} ${team(x.home === t.id ? x.away : x.home).name}`;
    if (nw || nl) F.push([18 + rng() * 20, `Up next: ${[nw ? `${w.name} ${vsT(nw, w)}${nw.type === 'ccg' ? ' in the title game' : ` in ${wkOf(nw)}`}` : '', nl ? `${lo.name} ${vsT(nl, lo)}${nl.type === 'ccg' ? ' in the title game' : ` in ${wkOf(nl)}`}` : ''].filter(Boolean).join('; ')}.`]);
    const picked = shuffle(F.map(f => [f[0] + rng() * 25, f[1]])).sort((x, y) => y[0] - x[0]).slice(0, 5 + Math.floor(rng() * 2)).map(f => f[1]);
    const half = Math.ceil(picked.length / 2);
    if (picked.length) { paras.push(picked.slice(0, half).join(' ')); if (picked.length > half) paras.push(picked.slice(half).join(' ')); }
  } else {
    // ----- preview -----
    const T = [];
    if (g.type === 'ccg') T.push([100, [`For All the Marbles: ${rn(A)} vs. ${rn(H)}`, `Title on the Line: ${A.name} vs. ${H.name}`, `One Game for the Crown`]]);
    if (rk(A) && rk(H)) T.push([90, [`Top-25 Clash: ${rn(A)} at ${rn(H)}`, `Ranked vs. Ranked in ${wkOf(g)}`]]);
    if (same && divOrder.indexOf(A.id) < 2 && divOrder.indexOf(H.id) < 2) T.push([86, [`Showdown for the ${dA} Crown`, `The ${dA} Runs Through This Game`, `${A.name}, ${H.name} and the ${dA} Title`]]);
    const lead0 = Object.entries(mw).sort((x, y) => y[1] - x[1])[0];
    if (lead0 && meets.length >= 3 && lead0[1] === meets.length) { const loser = lead0[0] === coachA ? coachH : coachA; T.push([80, [`Can ${loser} Finally Solve ${lead0[0]}?`, `${lead0[0]} Is ${meets.length}-0 Against ${loser}. Again?`]]); }
    if (meets.length) { const lm = meetingWinner(meets[0]), fresh = meets[0].season >= s - 1 && lm.ws - lm.ls >= 14; T.push([(fresh ? 62 : 40) + rng() * 15, [`Revenge Game: ${lm.lcoach} Gets Another Shot at ${lm.coach}`, `${lm.lcoach} Hasn't Forgotten Last Time`, `Round ${meets.length + 1}: ${coachA} vs. ${coachH}`, `${lm.lcoach} Wants This One Back`, `The Rematch: ${coachA} and ${coachH} Meet Again`]]); }
    if (l && Math.abs(l.spread) <= 2.5) T.push([60 + rng() * 15, [`Coin Flip: ${A.name} and ${H.name} Are Dead Even`, `Pick Your Side: Nothing Separates ${A.name} and ${H.name}`, `Too Close to Call in ${wkOf(g)}`]]);
    if (l && Math.abs(l.spread) >= 17) T.push([58, [`Upset Alert? ${dog.name} Tries to Shock ${rn(fav)}`, `${Math.abs(l.spread)} Points: Can ${dog.name} Hang With ${fav.name}?`]]);
    const sa = streak(ra), sh = streak(rh);
    [[A, sa], [H, sh]].forEach(([t, st]) => { if (/^W\d+$/.test(st) && +st.slice(1) >= 3) T.push([55 + rng() * 10, [`Can Anyone Stop ${t.name}?`, `${t.name} Goes for ${+st.slice(1) + 1} Straight`, `Red-Hot ${t.name} Rolls Into ${wkOf(g)}`]]); if (/^L\d+$/.test(st) && +st.slice(1) >= 3) T.push([50, [`Desperation Time for ${t.name}`, `${t.name} Needs to Stop the Bleeding`]]); });
    const chx = challengeOf(g.id), chOn = chx && chx.status === 'accepted', chA = chx && Number(chx.amount).toLocaleString();
    if (chOn) T.push([78, [`${chA} Crackers on the Line: ${chx.fromName} vs. ${chx.toName}`, `Side Bet: ${chx.fromName} and ${chx.toName} Put ${chA} Crackers on It`, `It's Personal: ${chx.fromName} Challenges ${chx.toName}`]]);
    T.push([0, [`${A.name} at ${H.name}: What to Watch`, `${wkOf(g)}: ${A.name} at ${H.name}`, `${A.name} Heads to ${H.name}`]]);
    title = pick(T.sort((x, y) => y[0] - x[0])[0][1]);
    // Lead.
    const ko = kickoffOf(g), v = venueOf(g);
    const opener = pick([
      `${Cap(who(A))} (${recTxt(A)}) ${g.neutral ? 'meets' : 'travels to face'} ${who(H)} (${recTxt(H)})${g.type === 'ccg' ? ' in the league title game' : ` in ${wkOf(g)}`}${v && !g.neutral ? ` at ${v.nick ? `${v.name}, better known as ${v.nick}` : v.name}` : g.neutral ? ' at a neutral site' : ''}.`,
      `${g.type === 'ccg' ? 'The league title game' : `${wkOf(g)}`} brings ${who(A)} (${recTxt(A)}) ${g.neutral ? 'and' : 'to'} ${who(H)} (${recTxt(H)})${v && !g.neutral ? ` at ${v.name}` : ''}.`,
      `${Cap(who(H))} (${recTxt(H)}) ${g.neutral ? 'meets' : 'welcomes'} ${who(A)} (${recTxt(A)})${g.type === 'ccg' ? ' in the league title game' : ` in ${wkOf(g)}`}.`]);
    let line = '';
    const an = n => (/^(8|11|18)/.test(String(n)) ? 'an' : 'a');
    if (l && p) line = !fav || l.spread === 0 ? `The books can't separate them: it's a pick'em with a total of ${l.total}.` : pick([`${fav.name} is laying ${Math.abs(l.spread)} with ${an(Math.max(p.a, p.h))} ${Math.max(p.a, p.h)}% chance to win, and the total sits at ${l.total}.`, `The line has ${fav.name} by ${Math.abs(l.spread)} (${Math.max(p.a, p.h)}% to win), total ${l.total}.`, `${dog.name} is getting ${Math.abs(l.spread)} points. The model gives it ${an(Math.min(p.a, p.h))} ${Math.min(p.a, p.h)}% shot at the outright win, and the total is ${l.total}.`]);
    const tag = g.type === 'ccg' ? ` It's the league championship, and bets on it get a +${Math.round((CCG_BOOST - 1) * 100)}% profit boost.` : isOpener(g) ? ` It's a Week 0 game, and moneyline bets on either side get a +${Math.round((OPENER_BOOST - 1) * 100)}% profit boost.` : isGotw ? pick([` The league voted it Game of the Week, so bets on it get a +${Math.round((GOTW_BOOST - 1) * 100)}% profit boost.`, ` It's the Game of the Week, which means a +${Math.round((GOTW_BOOST - 1) * 100)}% profit boost on bets.`]) : '';
    paras.push(`${opener} ${line}${tag}${ko ? ` Kickoff is set for ${fmtKick(ko)}.` : ''}`.trim());
    // Each team's top-rated healthy player this season, from the broadcasts' player ratings.
    if (AI.moms) { const st = t => teamPlayers(t.id, s).filter(x => x.grade && !isOut(t.id, x.name))[0], sa = st(A), sh = st(H), hp = gpick(g);
      const avg = x => `${aR(x.grade)} ${fmtRate(x.grade)} average rating${x.games > 1 ? ` over ${x.games} games` : ''}`, nm = x => rName({ n: x.name, pos: x.pos });
      const bits = [sa && hp([`${A.name} runs through ${nm(sa)}, who carries ${avg(sa)}.`, `${nm(sa)} has been ${possN(A.name)} top performer, with ${avg(sa)}.`]),
        sh && hp([`${H.name} leans on ${nm(sh)}, at ${avg(sh)}.`, `For ${H.name}, it's ${nm(sh)}: ${avg(sh)}.`])].filter(Boolean);
      if (bits.length) paras.push(hp(['Players to watch: ', 'Keep an eye on the playmakers. ', '']) + bits.join(' ')); }
    if (chOn) { const fT = team(chx.fromTeam), favSide = l && l.spread ? (l.spread < 0 ? g.home : g.away) : null;
      paras.push(`⚔️ ${pick([`There's more than pride on this one.`, `This one's personal.`, `Side action:`])} ${chx.fromName} challenged ${chx.toName} to a ${chA}-Cracker bet on the game, and ${chx.toName} accepted. Winner takes the pot.${favSide ? ` The books ${favSide === fT.id ? `back ${chx.fromName}` : `say ${chx.fromName} might regret it`}.` : ''}`); }
    else if (chx && chx.status === 'pending') paras.push(`⚔️ ${chx.fromName} has challenged ${chx.toName} to a ${chA}-Cracker bet on this game. Still waiting on an answer.`);
    // Stakes (title odds swing), only when it matters for someone.
    // Tiered seasons: the swing in each coach's Tier Champion odds (user vs user conference and Cracker Clash games).
    const TRs = tiered(s), PK = TRs ? 'tierPct' : 'titlePct';
    if (L.phase === PHASES.REG && s === L.season && (g.type || 'reg') === 'reg' && (TRs ? isUU(g) && tierOfTeam(A) && tierOfTeam(H) : A.conf === L.conference && H.conf === L.conference)) {
      const u = nowUpto(), base = simulate(s, u), hW = simulate(s, u, 1500, { [g.id]: true }), aW = simulate(s, u, 1500, { [g.id]: false });
      stake = { a: [base[A.id][PK], aW[A.id][PK], hW[A.id][PK]], h: [base[H.id][PK], hW[H.id][PK], aW[H.id][PK]] };
      const outA = !base[A.id][PK] && !aW[A.id][PK], outH = !base[H.id][PK] && !hW[H.id][PK], cn = clinchNote(g);
      const swing = t => { const b = base[t.id][PK], w = (t === H ? hW : aW)[t.id][PK], lo = (t === H ? aW : hW)[t.id][PK]; return { b, w, lo, d: w - lo }; };
      if (!(outA && outH)) {
        const big = [A, H].filter(t => !(t === A ? outA : outH)).map(t => ({ t, ...swing(t) })).sort((x, y) => y.d - x.d)[0];
        const other = (big.t === A ? H : A), otherOut = big.t === A ? outH : outA;
        paras.push(`${pick([`The stakes are real for ${big.t.name}.`, `This one matters most to ${big.t.name}.`, `Here's what's riding on it for ${big.t.name}:`])} ${pick([`Win, and the ${TRs ? 'Tier Champion odds' : 'title odds'} climb to ${pctStr(big.w)}. Lose, and they ${big.lo < big.b - 0.005 ? 'fall to' : 'stay at'} ${pctStr(big.lo)}.`, `The model has the title chances at ${pctStr(big.b)} today: ${pctStr(big.w)} with a win, ${pctStr(big.lo)} with a loss.`])}${otherOut ? ` ${other.name} is out of the title race, which makes it the most dangerous kind of opponent: one with nothing to lose.` : ''}${cn ? ' ' + cn : ''}`);
      } else if (rng() < 0.5) paras.push(pick([`Neither team can reach the title game anymore, so this is about pride, bragging rights and wrecking someone's betting slip.`, `The title race has moved on without both of these teams. What's left is pride, and pride can make for a strange football game.`]));
    }
    // Pool of preview facts.
    const F = [];
    [[A, PA], [H, PH]].forEach(([t, P]) => {
      const o = t === A ? H : A;
      if (P.gp && ppgRank[t.id] && papgRank[o.id] && ppgRank[t.id] <= 3 && papgRank[o.id] >= nT - 2) F.push([75, `Mismatch alert: ${t.name} scores ${(P.pf / P.gp).toFixed(1)} a game (${ord(ppgRank[t.id])} in the league), and ${o.name} gives up ${((t === A ? PH : PA).pa / (t === A ? PH : PA).gp).toFixed(1)} (${ord(papgRank[o.id])}).`]);
      if (P.gp && ppgRank[t.id] && papgRank[o.id] && ppgRank[t.id] <= 3 && papgRank[o.id] <= 3) F.push([78, `Strength on strength: ${possN(t.name)} offense (${ord(ppgRank[t.id])} in scoring) against ${possN(o.name)} defense (${ord(papgRank[o.id])} in points allowed).`]);
      const f = formOf(t); if (f != null && Math.abs(f) >= 5) F.push([50, f > 0 ? pick([`${Cap(nick(t))} have been playing ${f.toFixed(1)} points a game better than expected over their last three.`, `Nobody's been hotter than ${t.name} lately: ${f.toFixed(1)} points a game better than the model expected over three weeks.`]) : `${t.name} has been ${Math.abs(f).toFixed(1)} points a game worse than expected over its last three.`]);
      if (P.ats[0] + P.ats[1] >= 4 && Math.abs(P.ats[0] - P.ats[1]) >= 2) F.push([40, P.ats[0] > P.ats[1] ? `${t.name} has been a bettor's friend at ${P.ats[0]}-${P.ats[1]} against the spread.` : `${t.name} is ${P.ats[0]}-${P.ats[1]} against the spread, which bettors have noticed.`]);
      if (P.ou[0] + P.ou[1] >= 4 && Math.abs(P.ou[0] - P.ou[1]) >= 3) F.push([38, `${possN(t.name)} games have gone ${P.ou[0] > P.ou[1] ? 'over' : 'under'} the total in ${Math.max(P.ou[0], P.ou[1])} of ${P.ou[0] + P.ou[1] + (P.ou[2] || 0)}.`]);
      if (dog === t && P.dog[0] + P.dog[1] >= 2) F.push([45, `As an underdog, ${t.name} is ${P.dog[0]}-${P.dog[1]} straight up this season.`]);
      if (hasCoach(t)) { const n = careerWins(coachOfT(t), true); if (n >= 5) F.push([28, `${coachOfT(t)} has ${n} career wins in the league${(n + 1) % 5 === 0 ? `, so a win here would be No. ${n + 1}` : ''}.`]); }
    });
    // What each team is about: the scheme, how the season has gone, and how the two fit together.
    const IA = idOf(A, PA), IH = idOf(H, PH);
    [[A, IA], [H, IH]].forEach(([t, I]) => {
      const o = t === A ? H : A, st = styleOf(t), cN = cName(t);
      if (I && I.o === 'elite') F.push([62 + rng() * 15, st === 'air' ? pick([`${Cap(theirO(t))} has been lighting up scoreboards at ${I.ppg.toFixed(1)} points a game. Expect the ball in the air early and often.`, `Nobody wants to see ${theirO(t)} right now: ${I.ppg.toFixed(1)} points a game, and it isn't slowing down.`])
        : st === 'ground' ? pick([`${Cap(theirO(t))} is grinding out ${I.ppg.toFixed(1)} points a game. The longer the drives, the shorter the night for ${o.name}.`, `${t.name} wants to lean on people, and it's working: ${theirO(t)} is putting up ${I.ppg.toFixed(1)} a game.`])
        : pick([`${t.name} can flat-out score: ${I.ppg.toFixed(1)} points a game.`, `The ${t.name} offense is humming at ${I.ppg.toFixed(1)} points a game.`])]);
      else if (I && I.o === 'weak') F.push([48 + rng() * 15, pick([`Points have been hard to come by for ${t.name} (${I.ppg.toFixed(1)} a game). ${cN ? `${cN} might need to dig deep into the playbook.` : 'Something has to give.'}`, `${t.name} is averaging just ${I.ppg.toFixed(1)} points, so ${cN ? `${cN} is probably drawing up something new this week` : 'the offense needs a spark'}.`])]);
      if (I && I.d === 'elite') F.push([58 + rng() * 15, pick([`Good luck scoring on ${t.name}: ${theirD(t)} is allowing just ${I.pag.toFixed(1)} a game.`, `${Cap(theirD(t))} has been the real story, giving up only ${I.pag.toFixed(1)} points a game.`])]);
      else if (I && I.d === 'leaky') F.push([46 + rng() * 15, pick([`${Cap(theirD(t))} has been giving up ${I.pag.toFixed(1)} a game. Somebody on that staff isn't sleeping much.`, `${t.name} is allowing ${I.pag.toFixed(1)} points a game, which is an open invitation for ${o.name}.`])]);
      if (!I && t.off && o.def && sch(t)) F.push([44 + rng() * 15, `On paper, ${theirO(t)} brings ${an(t.off)} ${t.off}-rated offense into this one against ${possN(o.name)} ${o.def}-rated defense.`]);
    });
    {
      const sa_ = styleOf(A), sh_ = styleOf(H);
      let gs = '';
      if (sa_ && sh_ && sa_ !== sh_ && sa_ !== 'bal' && sh_ !== 'bal') { const G = sa_ === 'ground' ? A : H, Ai = G === A ? H : A; gs = pick([`Classic contrast in styles: ${theirO(G)} wants to shorten the game and keep ${theirO(Ai)} on the sideline. Whoever controls the clock probably controls the game.`, `It's ground against air. ${Cap(theirO(G))} will try to keep the ball away from ${theirO(Ai)}, and ${Ai.name} will try to make it a track meet.`]); }
      else if (sa_ === 'air' && sh_ === 'air' && l && l.total >= 58) gs = pick([`Two spread-'em-out offenses and a total of ${l.total}. Bring snacks, this could be a track meet.`, `Both of these teams like to throw it around, and the ${l.total} total says the books expect fireworks.`]);
      else if (sa_ === 'ground' && sh_ === 'ground') gs = pick([`Expect the clock to run. Both teams like to keep it on the ground, so every possession will matter.`, `Two run-first teams means shorter games and fewer chances. Don't fall behind early.`]);
      else if (l && l.total >= 64) gs = pick([`The books set the total at ${l.total}, which tells you they expect points. Lots of them.`, `A ${l.total} total? The books are bracing for a shootout.`]);
      else if (l && l.total && l.total <= 46) gs = pick([`A total of just ${l.total} says the books expect a grind. Points will be precious.`, `With the total at ${l.total}, this one could turn into a rock fight.`]);
      if (gs) F.push([66 + rng() * 15, gs]);
      if (l && fav && Math.abs(l.spread) >= 4 && sometimes('pull', 2)) { const ds = styleOf(dog); F.push([52 + rng() * 15, `For ${dog.name} to pull this off, it probably needs to ${ds === 'ground' ? `run the ball, eat the clock and keep ${theirO(fav)} on the bench` : ds === 'air' ? 'hit some big plays early and turn this into a shootout' : 'win the turnover battle and hang around into the fourth quarter'}.`]); }
      if (hasCoach(A) && hasCoach(H) && sometimes('chat', 3)) F.push([42 + rng() * 20, rot('b6', [`${coachA} and ${coachH} both know the group chat will be watching this one.`, `Bragging rights are on the line, and neither ${coachA} nor ${coachH} wants to hear about this one all week.`, `Somebody is going to be talking trash after this. ${coachA} and ${coachH} would both prefer it be them.`])]);
    }
    // Both teams' last results in one sentence.
    const lastTxt = t => { const lg = lastGame(t); if (!lg) return null; const my = scoreOf(lg, t), th = oppScore(lg, t), op = team(lg.home === t.id ? lg.away : lg.home); return { won: my > th, txt: my > th ? `${my}-${th} win over ${op.name}` : `${th}-${my} loss to ${op.name}` }; };
    const la = lastTxt(A), lh = lastTxt(H);
    if (la && lh) F.push([35 + rng() * 30, la.won === lh.won ? pick([`Both teams are coming off ${la.won ? 'wins' : 'losses'}: ${A.name} a ${la.txt}, ${H.name} a ${lh.txt}.`, `${A.name} enters off a ${la.txt}; ${H.name} off a ${lh.txt}.`]) : pick([`They arrive in opposite moods. ${A.name} is coming off a ${la.txt}, ${H.name} a ${lh.txt}.`, `${A.name} (fresh off a ${la.txt}) meets a ${H.name} team coming off a ${lh.txt}.`])]);
    if (rk(A) || rk(H)) { const r = rk(A) ? A : H; if (!(rk(A) && rk(H))) F.push([40, `${r.name} comes in ranked #${rk(r)}, which puts a target on its back.`]); }
    // Always-true background facts so every preview has some depth.
    [[A, PA], [H, PH]].forEach(([t, P]) => { if (P.gp && ppgRank[t.id]) F.push([24 + rng() * 25, pick([`${t.name} averages ${(P.pf / P.gp).toFixed(1)} points (${ord(ppgRank[t.id])} in the league) and allows ${(P.pa / P.gp).toFixed(1)} (${ord(papgRank[t.id])}).`, `On the season, ${t.name} is scoring ${(P.pf / P.gp).toFixed(1)} a game and giving up ${(P.pa / P.gp).toFixed(1)}.`])]); });
    // (No projected score here: the Hub's take below gives one.)
    if (same) { const pa = divOrder.indexOf(A.id) + 1, ph = divOrder.indexOf(H.id) + 1; if (pa && ph) F.push([26 + rng() * 25, `In the ${dA} standings, ${A.name} sits ${ord(pa)} and ${H.name} ${ord(ph)}.`]); }
    const after = t => D.games.filter(x => x.season === s && x.week > g.week && (x.type || 'reg') === 'reg' && (x.home === t.id || x.away === t.id)).length;
    [A, H].forEach(t => { const n = after(t); if (n <= 1) F.push([20 + rng() * 20, n === 0 ? `It's the regular-season finale for ${t.name}.` : `${t.name} has just one game left after this one.`]); });
    const picked = shuffle(F.map(f => [f[0] + rng() * 30, f[1]])).sort((x, y) => y[0] - x[0]).slice(0, 5 + Math.floor(rng() * 2)).map(f => f[1]);
    const half = Math.ceil(picked.length / 2);
    if (picked.length) { paras.push(picked.slice(0, half).join(' ')); if (picked.length > half) paras.push(picked.slice(half).join(' ')); }
    // The Hub's take: a light, clearly-opinion pick based on the line, with a little personality.
    if (l && p && l.total) {
      const hs = Math.round((l.total - l.spread) / 2), as = Math.round((l.total + l.spread) / 2), sp = Math.abs(l.spread);
      const fs = fav ? (fav === H ? hs : as) : Math.max(hs, as), ds = fav ? (fav === H ? as : hs) : Math.min(hs, as), dc = dog && cName(dog);
      const t2 = !fav || sp <= 3 ? pick([`Coin flip. If you need a tiebreaker, ${g.neutral ? 'flip an actual coin' : `${H.name} has home field`}.`, `Too close to call, so go with whoever makes fewer mistakes. ${p.h >= p.a ? H.name : A.name} by a field goal, maybe.`, `Honestly? Grab some snacks and enjoy it. Lean ${p.h >= p.a ? H.name : A.name}, but not with any confidence.`])
        : sp >= 17 ? pick([`${fav.name} should roll, but ${sp} is a lot of points to lay. ${fav.name}, ${fs}-${ds}.`, `This has blowout written all over it. ${fav.name} ${fs}, ${dog.name} ${ds}${dc ? `, and ${dc} would love to prove us wrong` : ''}.`])
        : pick([`${fav.name} should get this done, ${fs}-${ds}, but ${dog.name}${dc ? ` and ${dc}` : ''} ${dc ? 'have' : 'has'} enough to make it uncomfortable.`, `${fav.name}, ${fs}-${ds}. ${dog.name} hangs around longer than people think.`, `We like ${fav.name} here, something like ${fs}-${ds}. Just don't be shocked if ${dog.name} makes it interesting.`]);
      paras.push(`The Hub's take: ${t2}`);
    }
  }
  // Series history between the two coaches, worded a few ways.
  if (coachA !== 'CPU' && coachH !== 'CPU') {
    if (!meets.length) paras.push(pick([`Believe it or not, ${coachA} and ${coachH} ${done ? 'had' : 'have'} never played each other before ${done ? 'this' : 'now'}.`, `This ${done ? 'was' : 'is'} the first-ever meeting between ${coachA} and ${coachH}${done ? '' : ', so there are no bragging rights to defend yet'}.`, `First time ${coachA} and ${coachH} ${done ? 'met' : 'meet'}. ${done ? `${coachOfT(+g.homeScore > +g.awayScore ? H : A)} draws first blood.` : 'Somebody draws first blood.'}`]));
    else {
      const lm = meetingWinner(meets[0]), wa = mw[coachA] || 0, wh = mw[coachH] || 0;
      const lead = wa === wh ? pick([`The series is tied ${wa}-${wh}`, `${wa}-${wh}, dead even`]) : `${wa > wh ? coachA : coachH} ${pick(['leads the all-time series', 'owns the series', 'has the edge in the series'])} ${Math.max(wa, wh)}-${Math.min(wa, wh)}`;
      const tg = meets.slice(1).filter(m => m.type === 'ccg').map(m => { const w = meetingWinner(m); return `the Season ${seasonNum(m.season)} title game, won by ${w.coach} ${w.ws}-${w.ls}`; });
      const last = meets[0].type === 'ccg' ? `the Season ${seasonNum(meets[0].season)} title game` : `Season ${seasonNum(meets[0].season)}, ${wkOf(meets[0])}`;
      paras.push(pick([
        `${lead}${done ? ' going into this one' : ''}${tg.length ? `, including ${tg.join(' and ')}` : ''}. Last time (${last}), ${possN(lm.coach)} ${team(lm.team).name} won ${lm.ws}-${lm.ls}.`,
        `${coachA} vs. ${coachH}, meeting No. ${meets.length + 1}. ${lead}${tg.length ? `, and they've already met in ${tg.join(' and ')}` : ''}. ${lm.coach} won the last one, ${lm.ws}-${lm.ls} (${last}).`,
        `History: ${lead}. The most recent meeting went to ${lm.coach}, ${lm.ws}-${lm.ls}, in ${last}${tg.length ? `; they've also met in ${tg.join(' and ')}` : ''}.`]));
    }
  }

  // ----- trends to watch -----
  const trends = [];
  const is = done ? 'was' : 'is', has = done ? 'had' : 'has';
  [[A, PA], [H, PH]].forEach(([t, P]) => {
    if (P.ats[0] + P.ats[1] >= 3) trends.push(`${t.name} ${is} <b>${P.ats[0]}-${P.ats[1]}${P.ats[2] ? '-' + P.ats[2] : ''}</b> against the spread this season${done ? ' going in' : ''}.`);
    if (P.ou[0] + P.ou[1] >= 3 && Math.abs(P.ou[0] - P.ou[1]) >= 2) { const ov = P.ou[0] > P.ou[1], k = Math.max(P.ou[0], P.ou[1]), n = P.ou[0] + P.ou[1] + (P.ou[2] || 0);
      trends.push(`${t.name} games ${done ? 'had gone' : 'have gone'} <b>${ov ? 'over' : 'under'}</b> the total ${k === n ? `in all ${n}` : `${k} of ${n} times`}.`); }
    if (P.dog[0] + P.dog[1] >= 2) trends.push(`${t.name} ${is} <b>${P.dog[0]}-${P.dog[1]}</b> straight up as an underdog.`);
    const st = streak(recs0[t.id]); if (/^[WL]\d+$/.test(st) && +st.slice(1) >= 3) trends.push(`${t.name} ${has} ${st[0] === 'W' ? 'won' : 'lost'} <b>${st.slice(1)} straight</b>.`);
  });
  // A preseason-picks tidbit on most games (same one each time the page opens), once picks are public.
  if (s === L.season && rng() < 0.65) { const f = [...pickFacts(A.id, s), ...pickFacts(H.id, s)]; if (f.length) trends.splice(Math.min(2, trends.length), 0, '🔮 ' + esc(pick(f))); }
  if (meets.length >= 2) { const wa = mw[coachA] || 0, wh = mw[coachH] || 0; trends.push(`${coachA} ${is} <b>${wa}-${wh}</b> all-time against ${coachH}${done ? ' going in' : ''}.`); }
  // A trend the story already told (the series, a streak, the underdog record, the spread record) isn't repeated.
  { const told = paras.join(' '), dup = x => (/all-time against/.test(x) && /series|meeting|met in|first time/i.test(told)) || (/ straight\.$/.test(x) && /in a row|straight|streak/i.test(told))
      || (/underdog/.test(x) && /underdog/i.test(told)) || (/against the spread/.test(x) && /against the spread/i.test(told));
    for (let i = trends.length - 1; i >= 0; i--) if (dup(trends[i].replace(/<[^>]+>/g, ''))) trends.splice(i, 1); }

  // ----- render -----
  const pr = done ? powerRankings(s, g.week) : currentPower(s), prOf = t => pr.find(x => x.id === t.id)?.rank;
  const sim = L.phase === PHASES.REG && s === L.season ? simulate(s, nowUpto()) : null;
  // dir: +1 higher is better, -1 lower is better, 0 no comparison. Green = edge, red = behind.
  const tape = [];
  const row = (label, fa, fh, va, vh, dir = 0) => {
    let ca = '', ch = '';
    if (dir && va != null && vh != null && isFinite(va) && isFinite(vh) && va !== vh) { const aBetter = (va - vh) * dir > 0; ca = aBetter ? 'tb' : 'tw'; ch = aBetter ? 'tw' : 'tb'; }
    tape.push({ label, a: String(fa), h: String(fh), edge: ca === 'tb' ? 'a' : ch === 'tb' ? 'h' : '' });
    const ck = '<span class="ck" aria-label="edge">✓</span>';
    return `<tr><td class="num ${ca}">${ca === 'tb' ? ck : ''}${fa}</td><th style="text-align:center">${label}</th><td class="${ch}">${fh}${ch === 'tb' ? ck : ''}</td></tr>`;
  };
  const wpct = r => r && r.w + r.l ? r.w / (r.w + r.l) : null, ap = a => a[0] + a[1] ? a[0] / (a[0] + a[1]) : null;
  const stv = r => { const x = streak(r); return /^[WL]\d+$/.test(x) ? (x[0] === 'W' ? 1 : -1) * +x.slice(1) : null; };
  const num = (P, k) => P.gp ? P[k] / P.gp : null, rkv = v => v || 999, nz = v => +v || null;
  const ppg = P => P.gp ? (P.pf / P.gp).toFixed(1) : '–', papg = P => P.gp ? (P.pa / P.gp).toFixed(1) : '–', rec3 = a => a[0] + a[1] + a[2] ? `${a[0]}-${a[1]}${a[2] ? '-' + a[2] : ''}` : '–';
  const side = (t, coach, scr, won) => `<div class="gp-team ${done && !won ? 'l' : ''}">${sideLbl(g, t.id === g.home ? 'home' : 'away')}${teamPlate(t, 'gp')}<div><div class="gp-name">${rk(t) ? `<span class="rk">#${rk(t)}</span>` : ''}<a href="#team/${esc(t.id)}${s === L.season ? '' : '/' + s}">${esc(t.name)}</a></div>
    <div class="muted small">${rec(recs[t.id])}${coach && coach !== 'CPU' ? ` · <a href="#coach/${slug(coach)}">${esc(coach)}</a>` : ' · CPU'}</div></div>${done ? `<div class="gp-score">${g.forfeit ? (won ? 'FW' : 'FL') : scr}</div>` : ''}</div>`;
  const hw = +g.homeScore > +g.awayScore;
  const ko = kickoffCard(g);
  const canBet = !done && s === L.season && g.week >= L.week && L.bettingOpen && (L.phase !== PHASES.POST || g.type === 'bowl') && !ownGame(g);
  // Everything the broadcast cheat sheet needs, gathered from what this page already worked out.
  UI.cheat = { g, A, H, coachA, coachH, done, l, p, fav, isGotw, title, tape, stake, clinch: !done ? clinchNote(g) : '', rk: { a: rk(A), h: rk(H) },
    rec: { a: recTxt(A), h: recTxt(H) }, paras: (() => { const vs = {}; return paras.map(t => vary(t, vs)); })(),
    trends: trends.slice(0, 6).map(t => t.replace(/<[^>]+>/g, '')),
    series: coachA !== 'CPU' && coachH !== 'CPU' && meets.length ? `${coachA} vs. ${coachH}: ${mw[coachA] || 0}-${mw[coachH] || 0} all-time` + (() => { const w = meetingWinner(meets[0]); return `. Last: S${seasonNum(meets[0].season)} ${meets[0].type === 'ccg' ? 'title game' : wkShort(meets[0].week, meets[0].season)}, ${w.coach} won ${w.ws}-${w.ls}.`; })() : (coachA !== 'CPU' && coachH !== 'CPU' ? `First-ever meeting between ${coachA} and ${coachH}.` : '') };
  return `<p><a href="#schedule/${g.week}">← ${esc(gWeek(g))} schedule</a></p>
    <div class="card gp-head${isGotw || g.type === 'ccg' ? ' gotw' : ''}">${g.type === 'ccg' ? `<span class="ribbon">${champRibbon()}</span>` : isGotw ? '<span class="ribbon">★ Game of the Week</span>' : ''}
      <div class="muted small" style="text-transform:uppercase;letter-spacing:.8px;font-weight:800">Season ${seasonNum(s)} · ${g.type === 'ccg' ? 'League Championship' : g.type === 'bowl' ? esc(g.note || 'Bowl Season') : wkName(g.week, g.season)}${done ? ' · Final' : ''}</div>
      ${(() => { const tg = gameTags(g, { noRv: true }), rv = rivalryOf(g); return tg || rv ? `<div class="gp-tags">${tg}${rv ? `<span class="gp-rv">${esc(rv === 'Rivalry' ? 'Rivalry game' : rv)}</span>` : ''}</div>` : ''; })()}
      <div class="gp-vs">${side(A, coachA, g.awayScore, !hw)}<div class="gp-at">${g.neutral ? 'vs' : '@'}</div>${side(H, coachH, g.homeScore, hw)}</div>
      ${ko.meta}
      ${l && !g.forfeit ? (done ? probBar(g, l, done) + finalLines(g, l, A, H) : `<div class="gp-odds"><div><span>Spread</span><b>${l.spread === 0 ? 'PK' : esc(fav.abbr || fav.name) + ' ' + fmtLine(-Math.abs(l.spread))}</b></div><div><span>Total</span><b>O/U ${l.total}</b></div>
        <div><span>Moneyline</span><b>${esc(A.abbr)} ${fmtOdds(l.mlAway)}</b><b>${esc(H.abbr)} ${fmtOdds(l.mlHome)}</b></div></div>${l.ttHome != null ? `<p class="muted small" style="margin:6px 0 0;text-align:center">Team totals: <b>${esc(A.abbr)} ${l.ttAway}</b> · <b>${esc(H.abbr)} ${l.ttHome}</b></p>` : ''}`) + (done ? '' : probBar(g, l, done)) : ''}
      ${canBet ? `<button class="gold" data-betgame="${g.week}" style="margin-top:12px">Bet this game${g.type === 'ccg' ? ` · +${boostPct(withPromo(CCG_BOOST))}% boost` : isOpener(g) ? ` · +${boostPct(withPromo(OPENER_BOOST))}% ML boost` : isGotw || promoOn() ? ` · +${boostPct(withPromo(isGotw ? GOTW_BOOST : 1))}% boost` : ''} →</button>` : ''}${ko.ctl}</div>
    ${reportCard(g)}
    ${challengeCard(g)}
    ${done ? broadcastCard(g) : ''}
    ${l && !g.forfeit ? winChart(g, A, H) : ''}
    ${(() => { const air = done ? aiRecap(g) : null; if (done && !AI.moms) loadMoments();
      const extras = done && !g.forfeit ? aiExtras(g, A, H) : '', edited = aiEditOf(g)?.p?.length;
      const rv = done ? aiReview(g) : '', rate = extras || rv ? `<div class="card gp-rate">${rv}<h3 style="margin-top:0">Player ratings</h3>${extras.startsWith('<div class="rt-grid">') ? extras : `<p class="muted small" style="margin:0">No ratings yet for this game.</p>${extras}`}</div>` : '';
      return `<div class="card gp-story"><h2 class="gp-title">${esc(title)}</h2>${(() => { const vs = {}, ps = paras.map(t => `<p>${esc(vary(t, vs))}</p>`);
        // Long stories show the first three paragraphs; the rest opens with "Keep reading".
        return ps.length > 4 ? ps.slice(0, 3).join('') + `<details class="gp-more"><summary>Keep reading</summary>${ps.slice(3).join('')}</details>` : ps.join(''); })()}</div>${done ? rate : playersWatchCard(A, H, g.season) + injuryCard(g)}`; })()}

    ${trends.length ? `<div class="card"><h3 style="margin-top:0">${done ? 'Trends going in' : 'Trends to watch'}</h3><ul class="clean gp-trends">${trends.slice(0, 6).map(t => `<li>${t}</li>`).join('')}</ul></div>` : ''}
    <div class="card"><h3 style="margin-top:0">Tale of the tape</h3><p class="muted small" style="margin-top:0">${done ? 'How the teams stacked up going in. ' : ''}<span class="tb">✓ Green</span> = the edge in that category, <span class="tw">red</span> = behind.</p><div class="tablewrap"><table class="gp-tape">
      <tr><td class="num"><b>${esc(A.abbr || A.name)}</b></td><th></th><td><b>${esc(H.abbr || H.name)}</b></td></tr>
      ${row('Record', rec(recs0[A.id]), rec(recs0[H.id]), wpct(recs0[A.id]), wpct(recs0[H.id]), 1)}${row('Points / game', ppg(PA), ppg(PH), num(PA, 'pf'), num(PH, 'pf'), 1)}${row('Allowed / game', papg(PA), papg(PH), num(PA, 'pa'), num(PH, 'pa'), -1)}
      ${row('Against the spread', rec3(PA.ats), rec3(PH.ats), ap(PA.ats), ap(PH.ats), 1)}${row('Over-Under', fmtOU(PA.ou), fmtOU(PH.ou))}${row('Streak', streak(recs0[A.id]), streak(recs0[H.id]), stv(recs0[A.id]), stv(recs0[H.id]), 1)}
      ${rk(A) || rk(H) ? row('Top 25', rk(A) ? '#' + rk(A) : '–', rk(H) ? '#' + rk(H) : '–', rkv(rk(A)), rkv(rk(H)), -1) : ''}${row('Power rank', prOf(A) ? '#' + prOf(A) : '–', prOf(H) ? '#' + prOf(H) : '–', prOf(A), prOf(H), -1)}
      ${row('Overall', A.ovr || '–', H.ovr || '–', nz(A.ovr), nz(H.ovr), 1)}${row('Offense', A.off || '–', H.off || '–', nz(A.off), nz(H.off), 1)}${row('Defense', A.def || '–', H.def || '–', nz(A.def), nz(H.def), 1)}${pbA || pbH ? row('Offense playbook', esc(pbA?.off || '–'), esc(pbH?.off || '–')) + row('Defense playbook', esc(pbA?.def || '–'), esc(pbH?.def || '–')) : ''}
      ${!done && sim && sim[A.id] && sim[H.id] ? row('Title odds', pctStr(sim[A.id].titlePct), pctStr(sim[H.id].titlePct), sim[A.id].titlePct, sim[H.id].titlePct, 1) : ''}
    </table></div></div>
    ${coachA !== 'CPU' && coachH !== 'CPU' ? `<div class="card"><h3 style="margin-top:0">Past meetings: ${esc(coachA)} vs. ${esc(coachH)}</h3>${meets.length ? `<p class="muted small" style="margin-top:0">${mw[coachA] || 0}-${mw[coachH] || 0} all-time${done ? ' before this game' : ''}. Coaches' records follow them from team to team.</p><div class="tablewrap"><table>
      <tr><th>When</th><th>Result</th></tr>${meets.map(m => { const w = meetingWinner(m); return `<tr class="clickable" data-game="${esc(m.id)}"><td class="muted">S${seasonNum(m.season)} · ${m.type === 'ccg' ? '<b class="win">Title game</b>' : wkShort(m.week, m.season)}</td><td class="wrap"><b>${esc(w.coach)}</b> (${esc(team(w.team).name)}) ${m.forfeit ? 'by forfeit over' : `${w.ws}-${w.ls} over`} ${esc(w.lcoach)} (${esc(team(w.lteam).name)})</td></tr>`; }).join('')}</table></div>` : `<p class="muted">${done ? 'This was the first meeting between these two coaches.' : 'First meeting ever between these two coaches.'}</p>`}</div>` : ''}
    ${gameBets(g)}
    ${done ? '' : `<p class="cheatlink"><a href="javascript:void 0" data-act="cheat">📺 Broadcast cheat sheet ›</a></p>`}`;
};

/* ---------- shell ---------- */
function header() {
  const L = D.league;
  $('#bSeason').textContent = seasonNum();
  $('#bSeasonLbl').textContent = 'Season';
  const wl = weekLabel();
  // Title week and bowl season keep their week number on the label; the name sits in plain text so it reads cleanly.
  const reg = L.phase === PHASES.REG;
  $('#bWeek').textContent = reg ? L.week : wl;
  $('#bWeek').classList.toggle('word', !reg);
  $('#bWeekLbl').textContent = reg ? 'Week' : '';
  const adv = projectedAdvance();
  $('#bAdv').hidden = !adv;
  if (adv) { $('#bAdvT').textContent = new Date(adv).setHours(23, 59, 59, 999) < Date.now() ? 'Any day now' : fmtAdvance(adv); const hol = L.advancedAt ? advanceDue(L.advancedAt).holidays : []; $('#bAdv').title = `Advances are 3 days apart${hol.length ? `, +${hol.length} day${hol.length > 1 ? 's' : ''} for ${hol.join(' and ')}` : ''}.`; }
  $('#sub').textContent = `College Football 27 Online Dynasty · ${tiered(L.season) ? 'Tiered conferences' : L.conference} · ${phaseName()}${DEMO ? ' · DEMO DATA' : ''}`;
  const p = auth.profile;
  $('#acct').innerHTML = auth.user ? acctHtml(p) : `<div class="acctbtns"><button class="btn ghost icon" data-search aria-label="Search teams, coaches and games">${SEARCH_SVG}</button><a class="btn" href="#account">Log In</a></div>`;
  miniBar();
  $('#footAdmin').innerHTML = isCommish() ? ' · <a href="admin.html">Commissioner Tools</a>' : '';
  const fa = $('#ftApp'); if (fa) fa.hidden = isStandalone();
  const dc = $('#ftDiscord'); if (dc) { const u = L.discord; dc.hidden = !u; if (u && dc.getAttribute('href') !== u) dc.href = u; }   // invite link set in Commissioner Tools   // already on the Home Screen: no need to offer it
}
// Header greeting: time of day on the viewer's device, their balance and next game.
const SEARCH_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';
function greeting() { const h = new Date().getHours(); return h >= 4 && h < 12 ? 'Good morning' : h >= 12 && h < 17 ? 'Good afternoon' : 'Good evening'; }
function nextGameOf(tid) {
  const L = D.league;
  return D.games.filter(g => g.season === L.season && !played(g) && (g.home === tid || g.away === tid) && g.week >= L.week).sort((a, b) => a.week - b.week)[0] || null;
}
function acctHtml(p) {
  const T = p?.teamId ? team(p.teamId) : null, name = (T && T.coach) || p?.name || '';
  const hello = `${greeting()}${name ? `, <b>Coach ${esc(name)}</b>` : ''}`;
  const bits = [];
  if (T) bits.push(`<span class="bal"><i class="ccoin" aria-hidden="true"></i><b>${bankroll(p.id).balance.toLocaleString()}</b> Crackers</span>`);
  const g = T && nextGameOf(T.id);
  if (g) {
    const home = g.home === T.id, opp = team(home ? g.away : g.home);
    const wk = g.type === 'ccg' ? 'Title game' : g.type === 'bowl' ? (g.note || 'Bowl Season') : wkOf(g);
    const ko = kickoffOf(g);
    bits.push(`<a class="nextg" href="#game/${esc(g.id)}">Next: ${wk} ${g.neutral ? 'vs' : home ? 'vs' : '@'} ${esc(opp.abbr || opp.name)}${ko ? ` · 🕗 ${esc(fmtKick(ko, true))}` : ''} ›</a>`);
  }
  const bal = openBallots();
  // Balance first (it's cut off last on narrow phones), then anything waiting on a vote.
  if (bal.length) bits.splice(T ? 1 : 0, 0, `<a class="nextg votepill" href="${esc(bal[0].href)}">🗳️ ${bal.length === 1 ? 'Vote: ' + esc(bal[0].label) : bal.length + ' votes open'} ›</a>`);
  const chs = p ? challengesFor(p.id) : [];
  if (chs.length) bits.splice(T ? 1 : 0, 0, `<a class="nextg chalpill" href="#game/${esc(chs[0].gameId)}">⚔️ Challenge from ${esc(chs[0].fromName)} ›</a>`);
  const inv = p ? invitesFor(p.id) : [];
  if (inv.length) bits.splice(T ? 1 : 0, 0, `<a class="nextg kinvpill" href="#game/${esc(inv[0].gameId)}">📅 ${inv.length === 1 ? 'Kickoff invite' : inv.length + ' kickoff invites'} ›</a>`);
  return `<div class="greet"><div class="hello">${hello}</div>${bits.length ? `<div class="gsub">${bits.join('')}</div>` : ''}</div>
    <div class="acctbtns"><button class="btn ghost icon" data-search aria-label="Search teams, coaches and games">${SEARCH_SVG}</button>${isCommish() ? '<a class="btn gold" href="admin.html"><span class="cm-ic" aria-hidden="true">⚙︎</span><span class="cm-t">Commissioner</span></a>' : ''}<a class="btn ghost acct-btn" href="#account">Account</a></div>`;
}
// Screen readers need a name for every input and menu. Fields without a <label> get one from the nearest
// visible caption (a preceding label/heading/span), falling back to their placeholder or first option.
function nameFields(root) {
  if (!root) return;
  root.querySelectorAll('input:not([type=hidden]),select,textarea').forEach(el => {
    if (el.labels?.length || el.getAttribute('aria-label')) return;
    let cap = '', p = el.previousElementSibling;
    while (p && !cap) { if (!p.matches('input,select,button')) cap = p.textContent.trim(); p = p.previousElementSibling; }
    cap = cap || el.getAttribute('placeholder') || el.getAttribute('title') || (el.tagName === 'SELECT' ? el.options[0]?.textContent : '') || el.dataset.k || el.name || '';
    if (cap) el.setAttribute('aria-label', cap.slice(0, 60));
  });
}
window.nameFields = nameFields;
function route() {
  // A shared tail link (#tail/<betId>) opens the sportsbook with that bet's slip in a pop-up, not a separate page.
  // Links now carry it as ?tail=<betId>; the older #tail/ links still work.
  const q = new URLSearchParams(location.search), tid = q.get('tail') || (location.hash.startsWith('#tail/') ? decodeURIComponent(location.hash.slice(6)) : '');
  if (tid) {
    q.delete('tail'); const rest = q.toString();
    history.replaceState(null, '', location.pathname + (rest ? '?' + rest : '') + '#betting');
    UI.tail = tid; route(); showTailModal(tid); return;
  }
  let [page, arg] = (location.hash.slice(1) || 'home').split('/');
  if (page === 'league') page = 'schedule';   // the League tab opens on its first page, the Schedule
  document.body.dataset.page = page;   // lets phones show the greeting only on Home
  const hub = HUB_OF[page] || (HUBS.some(h => h[0] === page) ? page : 'home');
  const nBal = openBallots().length, dot = k => k === 'league' && nBal ? `<i class="tdot" aria-label="${nBal} vote${nBal > 1 ? 's' : ''} waiting on you">${nBal}</i>` : '';
  $('#nav').innerHTML = HUBS.map(([k, label, icon]) => `<a href="#${k}" class="${k === hub ? 'on' : ''}${k === 'pass' ? ' mid' : ''}"${k === hub ? ' aria-current="page"' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icon}"/></svg><span>${label}</span>${dot(k)}</a>`).join('');
  // Page title, description and the hub's sub-tabs (gold underline). Home skips this: it has its own top section.
  const meta = page === 'standings' && tiered(D.league.season) ? ['Standings', 'Four tiered conferences, records against users and the promotion race.'] : PAGE_META[page], subs = hubSubs(hub);
  $('#pagehead').hidden = !meta;
  if (meta) {
    $('#pageTitle').textContent = meta[0]; $('#pageSub').textContent = meta[1];
    const subOn = page === 'team' || page === 'teams' ? 'history' : page === 'coach' ? 'history' : page === 'game' ? 'schedule' : page;
    $('#subnav').innerHTML = subs.length > 1 ? subs.map(([k, l]) => `<a role="tab" href="#${k}" class="${k === subOn ? 'on' : ''}" aria-selected="${k === subOn}">${l}${k === 'vote' && nBal ? '<i class="sdot" aria-hidden="true"></i>' : ''}</a>`).join('') : '';
    $('#subnav').hidden = subs.length <= 1;
  }
  // Keep the selected tab in view when the tab bar scrolls sideways (phones).
  requestAnimationFrame(() => { const n = $('.ap-row .ap-it.next'), r = $('.ap-row'); if (n && r && r.scrollWidth > r.clientWidth) r.scrollLeft = Math.max(0, n.offsetLeft - r.clientWidth + n.offsetWidth + 8); });
  requestAnimationFrame(() => { const wp = $('.wp-row .wp.on'), wr = $('.wp-row'); if (wp && wr && wr.scrollWidth > wr.clientWidth) wr.scrollLeft = Math.max(0, wp.offsetLeft - (wr.clientWidth - wp.offsetWidth) / 2); });
  requestAnimationFrame(() => { const hn = $('.histnav'), on = hn && hn.querySelector('.on'); if (on && hn.scrollWidth > hn.clientWidth) hn.scrollLeft = Math.max(0, on.offsetLeft - hn.offsetLeft - (hn.clientWidth - on.offsetWidth) / 2); });
  requestAnimationFrame(() => { const on = $('#subnav a.on'), n = $('#subnav'); if (on && n.scrollWidth > n.clientWidth) n.scrollLeft = Math.max(0, on.offsetLeft - (n.clientWidth - on.offsetWidth) / 2); edgeHint(n); });
  header();
  try { $('#view').innerHTML = (PAGES[page] || PAGES.home)(decodeURIComponent(arg || '')); parlayBar(); nameFields($('#view')); }
  catch (e) { console.error(e); $('#view').innerHTML = `<div class="card err">Something went wrong rendering this page: ${esc(e.message)}</div>`; }
  if (!UI.tail && !heldTail()) { promoPopup(); awardsPopup(); artifactPopup(); }   // a shared bet comes first; these wait for the next page
  // New page: start at the top, or at the row a storyline pointed to.
  if (route.last !== location.hash) {
    // Going back (the hash two steps ago) returns to where you were on that page; anything else starts at the top.
    const st = route.stack || (route.stack = []), mem = route.mem || (route.mem = {});
    if (route.last != null) mem[route.last] = route.leaveY ?? scrollY;
    route.leaveY = null;
    const back = st.length >= 2 && st[st.length - 2] === location.hash;
    if (back) st.pop(); else st.push(location.hash);
    if (st.length > 40) st.splice(0, st.length - 40);
    const first = route.last == null; route.last = location.hash;
    const f = page === 'odds' && arg && document.getElementById('odds-' + arg) || page === 'vote' && arg === 'awards' && document.getElementById('awards-ballot') || page === 'vote' && arg === 'picks' && document.getElementById('picks') || page === 'vote' && arg === 'potw' && document.getElementById('potw') || page === 'stats' && arg === 'players' && document.getElementById('plBoard');
    if (page === 'postseason') requestAnimationFrame(focusBracket);
    if (f) requestAnimationFrame(() => f.scrollIntoView({ block: page === 'vote' || page === 'stats' ? 'start' : 'center' }));
    else if (back && mem[location.hash] != null) { const y = mem[location.hash]; window.scrollTo(0, y); requestAnimationFrame(() => window.scrollTo(0, y)); }
    else if (!first) window.scrollTo(0, 0);
  }
}
// Sideways-scrolling tab rows show a fade and a › on the edge that has more tabs hidden past it.
function edgeHint(n) {
  if (!n) return;
  const set = () => { const more = n.scrollWidth - n.clientWidth > 4; n.classList.toggle('more-r', more && n.scrollLeft + n.clientWidth < n.scrollWidth - 4); n.classList.toggle('more-l', more && n.scrollLeft > 4); };
  if (!n.dataset.hint) { n.dataset.hint = '1'; n.addEventListener('scroll', set, { passive: true }); addEventListener('resize', set); }
  set();
}
// Phones and tablets: once the big header scrolls away, a slim bar with the week, your Crackers and search slides in.
function miniBar() {
  const L = D.league, p = auth.profile, T = p?.teamId ? team(p.teamId) : null;
  const wk = $('#mbWk'); if (wk) wk.textContent = `S${seasonNum()} · ${L.phase === PHASES.REG ? 'Week ' + L.week : weekLabel()}`;
  const b = $('#mbBal'); if (b) { b.hidden = !T; if (T) b.innerHTML = `<i class="ccoin" aria-hidden="true"></i><b>${bankroll(p.id).balance.toLocaleString()}</b>`; }
  if (!miniBar.obs && 'IntersectionObserver' in window && $('.hero')) {
    miniBar.obs = new IntersectionObserver(es => document.body.classList.toggle('mini-on', !es[0].isIntersecting), { rootMargin: '-40px 0px 0px 0px' });
    miniBar.obs.observe($('.hero'));
  }
}
// Quick search: teams (name, abbreviation, coach), coaches and this season's games, all from data already loaded.
function openSearch() {
  $('#modal').innerHTML = `<div class="modal" data-close="1"><div class="card qsearch" role="dialog" aria-label="Search the league"><div class="qs-row"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="qsIn" type="search" placeholder="Team, coach or game (Purdue vs FIU)" autocomplete="off" enterkeyhint="go"><button class="ghost sm" data-close="1" aria-label="Close search">✕</button></div><div id="qsOut" class="qs-out"></div></div></div>`;
  const inp = $('#qsIn'); inp.addEventListener('input', () => { $('#qsOut').innerHTML = searchResults(inp.value); }); $('#qsOut').innerHTML = searchResults('');
  inp.addEventListener('keydown', e => { if (e.key === 'Enter') { const a = $('#qsOut a'); if (a) { a.click(); } } });
  setTimeout(() => inp.focus(), 50);
}
const gOrd = g => g.season * 1000 + (g.type === 'ccg' ? 900 : g.type === 'bowl' ? 950 : +g.week || 0);
function searchResults(q) {
  const L = D.league, n = String(q || '').trim().toLowerCase();
  const norm = x => String(x || '').toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();
  const teams = leagueTeams();
  const tItem = t => `<a class="qs-it" href="#team/${esc(t.id)}">${teamPlate(t)}<span><b>${esc(t.name)}</b><small>${esc(isUserTeam(t) ? 'Coach ' + t.coach : 'CPU')}</small></span></a>`;
  if (!n) return `<div class="qs-h">League teams</div>` + teams.slice().sort((a, b) => a.name.localeCompare(b.name)).map(tItem).join('');
  // Pull out the filters people type: a season ("2028", "S3"), a week ("week 3", "wk3"), the title game or bowls.
  let rest = ` ${norm(n)} `, season = null, week = null, kind = null;
  rest = rest.replace(/\b(20\d\d)\b/, (_, y) => { season = +y; return ' '; });
  rest = rest.replace(/\bs(?:eason)?\s*(\d{1,2})\b/, (_, k) => { const y = D.games.map(g => g.season).find(se => seasonNum(se) === +k); if (y) season = y; return ' '; });
  rest = rest.replace(/\b(?:week|wk|w)\s*(\d{1,2})\b/, (_, w) => { week = +w; return ' '; });
  rest = rest.replace(/\b(title game|title|championship|ccg)\b/, () => { kind = 'ccg'; return ' '; });
  rest = rest.replace(/\b(bowls?|playoffs?|cfp)\b/, () => { kind = kind || 'bowl'; return ' '; });
  // What's left is one or two teams or coaches ("Purdue vs FIU", "PUR FIU", "Chunky Boss"). Coaches are matched on
  // the coach of record in each game, so a coach's games with an earlier team count too.
  const allCoaches = [...new Set([...D.games.flatMap(g => [coachOf(g, 'home'), coachOf(g, 'away')]), ...userTeams().map(t => canonCoach(t.coach))])].filter(c => c && c !== 'CPU');
  const resolve = x => { const k = norm(x); if (!k) return null;
    const teams = D.teams.filter(t => { const nm = norm(t.name), ab = norm(t.abbr); return nm === k || ab === k || (k.length >= 3 && (nm.startsWith(k) || nm.includes(' ' + k) || ab.startsWith(k))) || (k.length >= 4 && nm.includes(k)); });
    const coaches = allCoaches.filter(c => { const n2 = norm(c); return n2 === k || (k.length >= 3 && n2.startsWith(k)); });
    return teams.length || coaches.length ? { teams: new Set(teams.map(t => t.id)), coaches: new Set(coaches), k } : null; };
  let sides = rest.split(/\s(?:vs|versus|v|at|and)\s|\s*@\s*/).map(x => x.trim()).filter(Boolean);
  if (sides.length === 1 && !resolve(sides[0])) {   // "pur fiu", "chunky boss": try each word on its own
    const ws = sides[0].split(/\s+/).filter(w => resolve(w)); if (ws.length >= 2) sides = ws.slice(0, 2);
  }
  let S1 = sides[0] ? resolve(sides[0]) : null, S2 = sides[1] ? resolve(sides[1]) : null;
  // Words that aren't a team or coach ("first round", "rose") are matched against bowl and playoff names instead.
  const words = sides.length && !S1 ? norm(sides.join(' ')) : ''; if (words) S2 = null;
  const hitSide = (g, side, S) => S.teams.has(g[side]) || S.coaches.has(coachOf(g, side));
  const hitGame = g => !S1 ? true : !S2 ? hitSide(g, 'home', S1) || hitSide(g, 'away', S1) : (hitSide(g, 'home', S1) && hitSide(g, 'away', S2)) || (hitSide(g, 'away', S1) && hitSide(g, 'home', S2));
  let gs = D.games.filter(g => !g.deleted).filter(g => hitGame(g) &&
    (season == null || g.season === season) && (week == null || (g.type || 'reg') === 'reg' && +g.week === week) &&
    (!kind || g.type === kind) && (!words || norm(g.note).includes(words)));
  // A single team with no other filter: just this season. A matchup or a filter: every season, newest first.
  const narrow = S1 && !S2 && season == null && week == null && !kind;
  if (narrow) gs = gs.filter(g => g.season === L.season);
  gs = gs.sort((a, b) => b.season - a.season || (narrow ? a.week - b.week : gOrd(b) - gOrd(a)));
  // A matchup gets its all-time record up top ("Chunky leads 5-1"), counted over every meeting found.
  let rec = '';
  if (S1 && S2) { let w = 0, l = 0; gs.filter(played).forEach(g => { const s1home = hitSide(g, 'home', S1) && hitSide(g, 'away', S2), hs = +g.homeScore, as = +g.awayScore; if (hs === as) return; ((hs > as) === s1home) ? w++ : l++; });
    const nm = x => { const c = [...x.coaches][0], t = x.teams.size === 1 ? team([...x.teams][0]) : null; return c || (t && (t.abbr || t.name)) || x.k.toUpperCase(); };
    if (w + l) rec = w === l ? ` · tied ${w}-${l}` : ` · ${esc(w > l ? nm(S1) : nm(S2))} leads ${Math.max(w, l)}-${Math.min(w, l)}`; }
  gs = gs.slice(0, S1 && S2 ? 30 : 12);
  const tm = S1 && !S2 && !week && !kind ? D.teams.filter(t => S1.teams.has(t.id)).sort((a, b) => (isUserTeam(b) - isUserTeam(a)) || a.name.localeCompare(b.name)).slice(0, 6) : [];
  const co = S1 && !S2 && !week && !kind ? userTeams().filter(t => S1.coaches.has(canonCoach(t.coach))) : [];
  let html = '';
  if (co.length) html += `<div class="qs-h">Coaches</div>` + co.map(t => `<a class="qs-it" href="#coach/${esc(slug(t.coach))}">${teamPlate(t)}<span><b>Coach ${esc(t.coach)}</b><small>${esc(t.name)}</small></span></a>`).join('');
  if (tm.length) html += `<div class="qs-h">Teams</div>` + tm.map(tItem).join('');
  if (gs.length) html += `<div class="qs-h">${narrow ? `${SN(L.season)} games` : S2 ? `All meetings${rec}` : 'Games'}</div>` + gs.map(g => { const A = team(g.away), H = team(g.home), done = played(g);
    return `<a class="qs-it" href="#game/${esc(g.id)}"><span class="qs-wk">${g.season !== L.season ? `S${seasonNum(g.season)}<br>` : ''}${esc(g.type === 'reg' || !g.type ? 'Wk ' + g.week : gWeek(g))}</span><span><b>${esc(A.abbr || A.name)}${done ? ' ' + g.awayScore : ''} @ ${esc(H.abbr || H.name)}${done ? ' ' + g.homeScore : ''}</b><small>${done ? (g.forfeit ? 'Final · forfeit' : 'Final') : 'Upcoming'}${g.season !== L.season ? ' · ' + g.season : ''}</small></span></a>`; }).join('');
  return html || `<p class="muted" style="padding:6px 4px">Nothing matches "${esc(q)}". Try a team, coach or abbreviation, like "Purdue vs FIU" or "week 3".</p>`;
}
// Reloading on purpose (pull to refresh, Try again, a stalled load, a new version) sweeps a giant saltine across the
// screen first, and the loading screen that follows says why (a fresh sleeve, a new batch from the oven).
function runItBack(label = 'FRESH SLEEVE', after = 'FRESH SLEEVE OPENED') {
  if (document.getElementById('replay')) return;
  try { sessionStorage.setItem('oecReplay', after); } catch (e) { }
  const r = document.createElement('div'); r.id = 'replay'; r.setAttribute('aria-hidden', 'true');
  // Just the red-and-gold wipe across the screen, then the normal loading screen.
  // A giant saltine with a bitten leading edge sweeps across, then the normal loading screen.
  const H = Math.max(innerHeight, 400), bites = [];
  // Bites of different sizes along the front edge, each with tooth marks on its rim.
  for (let y = 10, k = 0; y < H + 60; k++) { const r = 30 + (k * 7 % 15), cx = -r * 0.3; bites.push(`<circle cx="${cx}" cy="${y}" r="${r}"/>`);
    for (let t = -3; t <= 3; t++) { const a = t * 0.36; bites.push(`<circle cx="${(cx + r * Math.cos(a)).toFixed(1)}" cy="${(y + r * Math.sin(a)).toFixed(1)}" r="${(r * 0.17).toFixed(1)}"/>`); }
    y += r * 2 + 18 + (k * 11 % 30); }
  r.innerHTML = `<div class="rp-wipe"><svg class="rp-ck" width="150" height="${H}" viewBox="0 0 150 ${H}" preserveAspectRatio="none"><defs><pattern id="rpHoles" width="34" height="34" patternUnits="userSpaceOnUse" x="20" y="6"><circle cx="17" cy="17" r="3.4" fill="#8a5414" opacity=".55"/></pattern><mask id="rpBites" maskUnits="userSpaceOnUse" x="0" y="0" width="150" height="${H}"><rect width="150" height="${H}" fill="#fff"/><g fill="#000">${bites.join('')}</g></mask></defs><g mask="url(#rpBites)"><rect width="150" height="${H}" fill="#e7c27c"/><rect width="150" height="${H}" fill="url(#rpHoles)"/><rect x="138" width="12" height="${H}" fill="#b98634"/></g></svg><div class="rp-dark"></div></div>`;
  document.body.appendChild(r);
  setTimeout(() => location.reload(), matchMedia('(prefers-reduced-motion: reduce)').matches ? 150 : 520);
}
window.runItBack = runItBack;
// Keep pop-ups inside the part of the screen you can actually see: when the phone keyboard opens, the visible area
// shrinks (and iOS may shift it), so the sheet is sized to it and sits right above the keyboard.
(function trackViewport() {
  const vv = window.visualViewport; if (!vv) return;
  const set = () => { const s = document.documentElement.style; s.setProperty('--vvh', vv.height + 'px'); s.setProperty('--vvt', vv.offsetTop + 'px'); };
  vv.addEventListener('resize', set); vv.addEventListener('scroll', set); set();
})();
// Bottom sheets (every pop-up on phones): drag the grab bar, or anywhere once the sheet is scrolled to its top, down
// to dismiss. A short drag springs back. Sliders and text boxes keep their own touches.
(function sheetSwipe() {
  let card = null, y0 = 0, x0 = 0, t0 = 0, dy = 0, mode = 0, vert = false;   // mode: 0 undecided, 1 dragging, -1 not ours
  const reset = c => { c.style.transition = 'transform .22s ease'; c.style.transform = ''; const m = c.closest('.modal'); if (m) { m.style.transition = 'background-color .22s'; m.style.backgroundColor = ''; } setTimeout(() => { c.style.transition = ''; }, 240); };
  addEventListener('touchstart', e => {
    const c = e.target.closest('#modal .modal > .card'); card = null; mode = 0; vert = false;
    if (!c || e.touches.length !== 1 || innerWidth > 767 || e.target.closest('input,select,textarea,[contenteditable]')) return;
    card = c; y0 = e.touches[0].clientY; x0 = e.touches[0].clientX; t0 = Date.now(); dy = 0;
    mode = y0 - c.getBoundingClientRect().top < 48 ? 1 : 0;   // the grab bar area always drags
  }, { passive: true });
  addEventListener('touchmove', e => {
    // The dimmed area around a pop-up never scrolls the page behind it.
    if (e.target.classList && e.target.classList.contains('modal') && e.cancelable) { e.preventDefault(); return; }
    // Inside a sheet that has nothing to scroll, don't let the drag pass through to the page either.
    const c0 = e.target.closest && e.target.closest('#modal .modal > .card');
    // A list inside the sheet that scrolls on its own (search results) keeps its scrolling.
    const innerScroll = () => { for (let el = e.target; el && el !== c0; el = el.parentElement) { if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY)) return true; } return false; };
    const stuck = () => { if (c0 && c0.scrollHeight <= c0.clientHeight + 1 && e.cancelable && !e.target.closest('input[type=range]') && !innerScroll()) e.preventDefault(); };
    if (!card) { if (vert) stuck(); return; }
    const ny = e.touches[0].clientY - y0, nx = e.touches[0].clientX - x0;
    if (mode === 0) { if (Math.abs(ny) < 8 && Math.abs(nx) < 8) return; vert = Math.abs(ny) > Math.abs(nx);
      // A list inside the sheet that's scrolled down scrolls back up first (e.g. search results).
      let inner = false; for (let el = e.target; el && el !== card; el = el.parentElement) if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight) { inner = true; break; }
      mode = ny > 0 && vert && card.scrollTop <= 0 && !inner ? 1 : -1; }
    if (mode < 0) { if (vert) stuck(); return; }
    dy = Math.max(0, ny); e.preventDefault();
    card.style.transition = 'none'; card.style.transform = `translateY(${dy}px)`;
    const m = card.closest('.modal'); if (m) m.style.backgroundColor = `rgba(6,4,5,${(0.74 * Math.max(0, 1 - dy / 400)).toFixed(3)})`;
  }, { passive: false });
  addEventListener('touchend', () => {
    if (!card || mode !== 1) { card = null; return; }
    const c = card, v = dy / Math.max(1, Date.now() - t0); card = null;
    if (dy > 110 || (dy > 40 && v > 0.6)) {
      c.style.transition = 'transform .2s ease-in'; c.style.transform = 'translateY(105%)';
      setTimeout(() => { if (c.isConnected) $('#modal').innerHTML = ''; }, 190);
    } else if (dy > 0) reset(c);
  });
  addEventListener('touchcancel', () => { if (card) reset(card); card = null; });
})();
// Pull down to refresh: Home Screen apps on iPhone don't have it, so pulling down at the top of a page reloads.
function pullToRefresh() {
  if (pullToRefresh.on || !(isStandalone() || window.__forcePTR)) return; pullToRefresh.on = true;
  const ind = document.createElement('div'); ind.id = 'ptr'; ind.innerHTML = '<span class="ptr-ic" aria-hidden="true"><i class="ccoin"></i></span><span class="ptr-t">Pull to refresh</span>'; document.body.appendChild(ind);
  let y0 = null, dy = 0;
  addEventListener('touchstart', e => { y0 = scrollY <= 0 && !$('#modal .modal') && e.touches.length === 1 ? e.touches[0].clientY : null; dy = 0; }, { passive: true });
  addEventListener('touchmove', e => { if (y0 == null) return; dy = Math.max(0, e.touches[0].clientY - y0); if (scrollY > 0) { dy = 0; y0 = null; }
    const k = Math.min(dy, 120); ind.style.transform = `translate(-50%, ${k - 50}px)`; ind.style.opacity = Math.min(1, k / 60); ind.classList.toggle('go', dy > 80); ind.querySelector('.ptr-t').textContent = dy > 80 ? 'Let go for a fresh one' : 'Pull to refresh'; ind.querySelector('.ptr-ic').style.transform = `rotate(${Math.min(dy, 120) * 3}deg)`; }, { passive: true });
  addEventListener('touchend', () => { if (y0 != null && dy > 80) { ind.classList.add('spin'); ind.querySelector('.ptr-t').textContent = 'Opening a fresh sleeve…'; setTimeout(() => runItBack('FRESH SLEEVE', 'FRESH SLEEVE OPENED'), 120); } else { ind.style.transform = ''; ind.style.opacity = 0; } y0 = null; dy = 0; }, { passive: true });
}
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList?.contains('chal-other')) { e.preventDefault(); const b = e.target.parentElement.querySelector('[data-other]'); if (b) challengeAct(b); } });
document.addEventListener('click', e => { const ch = e.target.closest('[data-chal]'); if (ch) { e.preventDefault(); e.stopPropagation(); challengeAct(ch); return; } route.leaveY = scrollY; if (e.target.closest('[data-search]')) { e.preventDefault(); openSearch(); } else if (e.target.closest('.qs-it')) setTimeout(() => { $('#modal').innerHTML = ''; }, 0); }, true);
async function reload() { await loadAll(); refreshProfile(); if (D.league.awards?.open && auth.user) await loadBallots(false); if (picksOpen() && auth.user) await loadPicks(); route(); }

document.addEventListener('click', async e => {
  const vl = e.target.closest('[data-vidlist]'); if (vl) { e.preventDefault(); showVideoList(vl.dataset.vidlist); return; }
  const rf = e.target.closest('[data-rofocus]'); if (rf) UI.roFocus = rf.dataset.rofocus;
  const pr = e.target.closest('[data-potwpick]');
  if (pr && !e.target.closest('a')) { const sel = $('#potwSel'); if (!sel || sel.disabled) return; const k = pr.dataset.potwpick;
    if ([...sel.options].some(o => o.value === k)) { sel.value = k; potwSync(); } return; }
  const tg = e.target.closest('[data-tailgo]'); if (tg) { $('#modal').innerHTML = ''; UI.tail = 'done'; if (!auth.profile) { holdTail(tg.dataset.tailgo); location.hash = '#account'; return; } tailBet(tg.dataset.tailgo); return; }
  const bfl = e.target.closest('[data-bfilter]'); if (bfl) { UI.betFilter = bfl.dataset.bfilter; route(); return; }
  const rdv = e.target.closest('[data-racediv]');
  if (rdv) { UI.raceDiv = UI.raceDiv === rdv.dataset.racediv ? null : rdv.dataset.racediv; const box = $('#race'); if (box) box.innerHTML = raceSection(); return; }
  const rp = e.target.closest('[data-rpick]'), rr = e.target.closest('[data-rreset]');
  if (rp || rr) {
    if (rp) { const [gid, side] = rp.dataset.rpick.split('|'); if (racePicks[gid] === side) delete racePicks[gid]; else racePicks[gid] = side; }
    else { const div = rr.dataset.rreset; D.games.forEach(g => { if (divOf(team(g.home)) === div || divOf(team(g.away)) === div) delete racePicks[g.id]; }); }
    saveRacePicks();
    const box = $('#race'), y = scrollY; if (box) { box.innerHTML = raceSection(); scrollTo(0, y); }
    return;
  }
  if (e.target.closest('[data-a2hsx]')) { try { localStorage.setItem('oecA2HS', '1'); } catch (x) { } e.target.closest('.a2hs')?.remove(); return; }
  const bg = e.target.closest('[data-betgame]');
  if (bg) { UI.betWeek = +bg.dataset.betgame; location.hash = '#betting'; return; }
  const gc = e.target.closest('[data-game]');
  if (gc && !e.target.closest('a,button,input,select,label')) { location.hash = '#game/' + gc.dataset.game; window.scrollTo(0, 0); return; }
  const lx = e.target.closest('[data-livex]');
  if (lx) { try { localStorage.setItem('oecLiveDismissed', lx.dataset.livex); } catch (err) { /* ignore */ } showLive(); return; }
  const tf = e.target.closest('[data-tsflip]'); if (tf) { UI.tsFlip = !UI.tsFlip; route(); return; }
  const tsT = e.target.closest('[data-tstier]'); if (tsT) { UI.tsTier = tsT.dataset.tstier; route(); return; }
  const bk = e.target.closest('[data-brk]'); if (bk) { e.preventDefault(); const bw = document.querySelector('.bk-wrap'); if (bw) UI.brkLeft = bw.scrollLeft; UI.brkTeam = UI.brkTeam === bk.dataset.brk ? '' : bk.dataset.brk; route(); return; }
  const plb = e.target.closest('[data-plpos],[data-plsort],[data-plall]');
  if (plb && $('#plBoard')) { const st = UI.pl ||= { team: '', pos: '', sort: 'avg', all: false };
    if (plb.dataset.plpos != null) { st.pos = plb.dataset.plpos; st.all = false; } else if (plb.dataset.plsort) st.sort = plb.dataset.plsort; else st.all = !st.all;
    $('#plBoard').outerHTML = ratingsBoard(S()); return; }
  const tt = e.target.closest('[data-tt]'); if (tt) { const id = tt.dataset.tt; UI.tt = { ...(UI.tt || {}), [id]: tt.getAttribute('aria-expanded') !== 'true' }; const y = scrollY; route(); scrollTo(0, y); return; }
  const lm = e.target.closest('[data-more]'); if (lm) { UI.more = { ...(UI.more || {}), [lm.dataset.more]: true }; const y = scrollY; route(); scrollTo(0, y); return; }
  const gb = e.target.closest('[data-gbf]'); if (gb) { const id = gb.dataset.gbg, f = { ...((UI.gbf || {})[id] || {}), [gb.dataset.gbf]: gb.dataset.gbv }; if (gb.dataset.gbf === 'team' && f.type === 'total') f.type = ''; UI.gbf = { ...(UI.gbf || {}), [id]: f }; const y = scrollY; route(); scrollTo(0, y); return; }
  const hh = e.target.closest('[data-h2h]'); if (hh && !e.target.closest('a')) { const k = hh.dataset.h2h; UI.h2h = { ...(UI.h2h || {}), [k]: !(UI.h2h || {})[k] }; const y = scrollY; route(); scrollTo(0, y); return; }
  const ct = e.target.closest('[data-cbtrend]'); if (ct) { const v = ct.dataset.cbtrend; UI.cbTrend = UI.cbTrend === v && v !== 'all' ? 'all' : v; const y = scrollY; route(); scrollTo(0, y); return; }
  const cf = e.target.closest('[data-cbflip]'); if (cf) { UI.cbFlip = !UI.cbFlip; route(); return; }
  const cb = e.target.closest('[data-cbspan]'); if (cb) { UI.cbSpan = cb.dataset.cbspan; route(); return; }
  const tr = e.target.closest('tr[data-team]'); if (tr && !e.target.closest('a')) { location.hash = '#team/' + tr.dataset.team; return; }
  const t = e.target.closest('[data-finteam],[data-pname],[data-momhide],[data-sort],[data-metric],[data-trend],[data-pr],[data-prsort],[data-bet],[data-fut],[data-tierfut],[data-wins],[data-mode],[data-betwk],[data-slip],[data-popular],[data-res],[data-act],[data-close],[data-stake],[data-acct],[data-cancel],[data-cashout],[data-value],[data-kinv],[data-kacc],[data-kdec],[data-kcan],[data-alt],[data-altpick],[data-altstep],[data-altgo]');
  if (!t) return;
  const page = (location.hash.slice(1) || 'home').split('/')[0];
  if (t.dataset.sort) {
    const st = t.dataset.st && UI[t.dataset.st] ? UI[t.dataset.st] : page === 'rankings' ? UI.prSort : page === 'odds' ? UI.oddsSort : UI.stSort;
    if (st.key === t.dataset.sort) st.dir *= -1; else { st.key = t.dataset.sort; st.dir = ['place', 'rank', 'name', 'coach', 'bet', 'status'].includes(st.key) ? 1 : -1; }
    route();
  } else if (t.dataset.metric) { UI.metric = t.dataset.metric; route(); }
  else if (t.dataset.trend) { UI.trendTeam = t.dataset.trend; route(); }
  else if (t.dataset.pr) { UI.prUsers = t.dataset.pr === 'users'; route(); }
  else if (t.dataset.prsort) { UI.prSort = { key: t.dataset.prsort, dir: t.dataset.prsort === 'rank' ? 1 : -1 }; route(); }
  else if (t.dataset.acct) { UI.acct = t.dataset.acct; UI.msg = ''; route(); }
  else if (t.dataset.tierfut) showTierFutureSlip(t.dataset.tierfut);
  else if (t.dataset.fut) { if (UI.mode === 'parlay') toggleLeg('', 'future', t.dataset.fut); else showFutureSlip(t.dataset.fut); }
  else if (t.dataset.alt) showAlt(t.dataset.alt);
  else if (t.dataset.altpick) showAlt(UI.alt.gid, t.dataset.altpick);
  else if (t.dataset.altstep) altShow(Math.max(0, Math.min(UI.alt.st.length - 1, (UI.alt.i || 0) + +t.dataset.altstep)));
  else if (t.dataset.altgo) altGo();
  else if (t.dataset.bet) { const [g, m, p] = t.dataset.bet.split('|'); if (UI.mode === 'parlay') toggleLeg(g, m, p); else showSlip(g, m, p); }
  else if (t.dataset.wins) { const [tid, pk] = t.dataset.wins.split('|'); if (UI.mode === 'parlay') toggleLeg('', 'wins', pk, tid); else showWinsSlip(tid, pk); }
  else if (t.dataset.popular) betPopular();
  else if (t.dataset.res) { UI.results.i = Math.max(0, Math.min(UI.results.wins.length - 1, UI.results.i + +t.dataset.res)); renderResult(); }
  else if (t.dataset.mode) { UI.mode = t.dataset.mode; route(); }
  else if (t.dataset.betwk) { UI.betWeek = +t.dataset.betwk; route(); }
  else if (t.dataset.stake) { $('#stake').value = t.dataset.stake; updToWin(); }
  else if (t.dataset.close && e.target === t) { $('#modal').innerHTML = ''; UI.tail = ''; }
  else if (t.dataset.cashout) {
    const w = D.wagers.find(x => x.id === t.dataset.cashout), co = cashOutValue(w);
    if (!co) { alert('This parlay can no longer be cashed out.'); return; }
    if (!confirm(`Cash out now for ${co.total.toLocaleString()} Crackers (+${co.profit.toLocaleString()})?\n\nIf every leg hits, it would pay ${(w.stake + winProfit(w)).toLocaleString()}. Cashing out can't be undone.`)) return;
    try { const now = Date.now(); await put('wagers', w.id, { status: 'cashed', payout: co.profit, cashedAt: now, settledAt: now }); await reload(); showSlipImage(D.wagers.find(x => x.id === w.id)); }
    catch (err) { alert(friendlyError(err)); }
  }
  else if (t.dataset.cancel) { if (confirm('Cancel this wager and refund the stake?')) { try { await del('wagers', t.dataset.cancel); await reload(); } catch (err) { alert(err.message); } } }
  else if (t.dataset.value) { const [gid, market, pick] = t.dataset.value.split('|'); if (UI.mode === 'parlay') toggleLeg(gid, market, pick); else showSlip(gid, market, pick); }
  else if (t.dataset.kinv || t.dataset.kacc || t.dataset.kdec || t.dataset.kcan) kickAction(t);
  else if (t.dataset.act === 'place') placeBet();
  else if (t.dataset.act === 'saveSlip') saveSlip();
  else if (t.dataset.act === 'copyTail') copyTail();
  else if (t.dataset.act === 'hardReload') { sessionStorage.removeItem('oecReloaded'); runItBack('FRESH SLEEVE', 'FRESH SLEEVE OPENED'); }
  else if (t.dataset.act === 'cheat') showCheat();
  else if (t.dataset.pname) {
    const [tid, cur] = t.dataset.pname.split('|');
    const nv = prompt(`Correct name for ${cur} (${team(tid).name}). Leave it blank to undo a fix.`, cur);
    if (nv == null) return;
    const F = { ...((D.league.pnames || {})[tid] || {}) }, orig = Object.keys(F).find(k => F[k] === cur) || cur.toLowerCase();
    F[orig] = nv.trim() === cur && !F[orig] ? '' : nv.trim();   // '' = no fix (saved merges can't remove a key)
    await put('meta', 'league', { pnames: { ...(D.league.pnames || {}), [tid]: F } }); route();
  }
  else if (t.dataset.finteam != null && t.matches('.chipbtn')) {
    const prefs = { ...pushDefaults(), ...(pushLocal()?.prefs || {}) }, id = t.dataset.finteam, cur = prefs.finalTeams || [];
    prefs.finalTeams = !id ? [] : cur.includes(id) ? cur.filter(x => x !== id) : [...cur, id];
    try { await pushPrefs(prefs); } catch (err) { alert(err.message || String(err)); }
    route();
  }
  else if (t.dataset.act === 'aiEdit') showAiEdit(t.dataset.gid);
  else if (t.dataset.act === 'aiPub') { const on = t.dataset.on === '1'; if (!on && !confirm('Hide the AI write-up for this game from everyone again?')) return; await put('games', t.dataset.gid, on ? { aiOk: true, aiPubAt: Date.now() } : { aiOk: false }); route(); }
  else if (t.dataset.act === 'rfDel') t.closest('.rf-row')?.remove();
  else if (t.dataset.act === 'roAdd') { $('#roAdd').insertAdjacentHTML('beforeend', roRow('', {}, false)); $('#roAdd .ro-row:last-child .ro-n').focus(); }
  else if (t.dataset.act === 'roDel') t.closest('.ro-row')?.remove();
  else if (t.dataset.act === 'roUndo') { const el = t.closest('.ro-g'); el.dataset.undo = '1'; el.style.textDecoration = 'line-through'; t.remove(); }
  else if (t.dataset.act === 'roSave') {
    const box = t.closest('.ro'), tid = box.dataset.tid, gid = box.dataset.gid, review = !!t.dataset.review, old = rosterOf(tid);
    const out = review ? { ...old } : {};   // a game review changes only its own players; the roster page saves the whole list
    const nm = v => v.replace(/\s+/g, ' ').trim().slice(0, 40);
    for (const el of box.querySelectorAll('.ro-row')) {
      const n = nm(el.querySelector('.ro-n').value), pos = el.querySelector('.ro-pos').value, num = el.querySelector('.ro-num').value.replace(/\D/g, '').slice(0, 2);
      if (!n || n.length < 2 || !/[a-z]/i.test(n)) { if (el.classList.contains('ro-new') || review) continue; else { if (n) return alert(`“${n}” doesn't look like a name.`); continue; } }
      const key = el.dataset.key || '+' + n.toLowerCase();
      if (el.querySelector('.ro-x input')?.checked) { out[key] = { n, x: 1 }; continue; }
      const is = el.querySelector('.ro-is')?.value || '', back = +(el.querySelector('.ro-back')?.value || 0), was = old[key] || {};
      const inj = is ? { inj: is, injS: D.league.season, injWk: injuryOf(was) === is ? was.injWk ?? D.league.week : D.league.week, ...(is === 'out' && back ? { back } : {}) } : {};
      out[key] = { n, ...(pos ? { pos } : {}), ...(num !== '' ? { num: +num } : {}), ...inj };
    }
    if (!review) box.querySelectorAll('.ro-g').forEach(el => { if (!el.dataset.undo && old[el.dataset.key]) out[el.dataset.key] = old[el.dataset.key]; });
    if (Object.keys(out).length > 80) return alert('That\'s more than 80 players. Remove a few first.');
    const data = { roster: out };
    if (review) {   // check the game off (kept to this season's games, so the list stays small)
      const T = D.teams.find(x => x.id === tid) || {}, ids = new Set(D.games.filter(x => x.season === D.league.season).map(x => x.id)), rev = {};
      Object.entries(T.rosterRev || {}).forEach(([k, v]) => { if (ids.has(k)) rev[k] = v; });
      rev[gid] = Date.now(); data.rosterRev = rev;
    }
    t.disabled = true;
    try {
      await batch([{ op: 'update', col: 'teams', id: tid, data }]);
      if (review) { const nx = coachReviews(tid)[0]; location.hash = nx ? '#review/' + nx.id : '#home'; } else route();
    } catch (err) { t.disabled = false; alert('Couldn\'t save: ' + (err.message || err)); }
  }
  else if (t.dataset.act === 'rfAdd') { t.insertAdjacentHTML('beforebegin', rfRow({ g: 6 })); t.previousElementSibling.querySelector('.rf-n').focus(); }
  else if (t.dataset.act === 'rfStep') {
    const b = t.closest('.rf-row').querySelector('.rf-v'), v = rateNum((rateNum(parseFloat(b.value.replace(',', '.'))) || 6) + +t.dataset.d);
    b.value = v.toFixed(1); b.className = `rt rt-${rateBand(v)} rf-v`;
  }
  else if (t.dataset.act === 'rfOpen') { const g = D.games.find(x => x.id === t.dataset.gid); if (g) t.outerHTML = ratingsForm(g, { open: false }); }
  else if (t.dataset.act === 'rfSave') {
    const root = t.closest('.rf'), gid = root.dataset.gid;
    try {
      const { data, pfix } = readRatings(root), lg = {};
      // merged into the league's name fixes (each team's whole list, so the copy on this page stays complete too)
      if (Object.keys(pfix).length) lg.pnames = Object.fromEntries(Object.entries(pfix).map(([tid, F]) => [tid, { ...((D.league.pnames || {})[tid] || {}), ...F }]));
      t.disabled = true;
      await batch([{ op: 'update', col: 'games', id: gid, data: { ...data, ...(t.dataset.pub === '1' ? { aiOk: true, aiPubAt: Date.now() } : {}) } },
        ...(Object.keys(lg).length ? [{ op: 'set', col: 'meta', id: 'league', data: lg }] : [])]);
      if (root.closest('#modal')) $('#modal').innerHTML = '';
      route();
    } catch (err) { t.disabled = false; alert(err.message || String(err)); }
  }
  else if (t.dataset.act === 'rfReset') { if (!confirm('Throw away your edits to this game and go back to the AI\'s ratings? (Game notes stay.)')) return; const gid = t.closest('.rf').dataset.gid; await put('games', gid, { aiEdit: null }); if (t.closest('#modal')) $('#modal').innerHTML = ''; route(); }
  else if (t.dataset.act === 'momRedo') {
    if (!confirm('Redo this game from the video? The AI watches it again from the start (usually within a few hours, depending on the daily video allowance).\n\nYour edits to this game are cleared and the write-up stays hidden until you publish the new one. Game notes and name fixes stay: add the names of players who stood out to the notes to help it.')) return;
    await batch([{ op: 'set', col: 'games', id: t.dataset.gid, data: { aiEdit: null, aiOk: null } }, { op: 'set', col: 'meta', id: 'league', data: { momRedo: { [t.dataset.gid]: Date.now() } } }]); route();
  }
  else if (t.dataset.momhide) {
    const [gid, k] = t.dataset.momhide.split('|'), cur = (D.league.momHide || {})[gid] || [];
    await put('meta', 'league', { momHide: { [gid]: cur.includes(k) ? cur.filter(x => x !== k) : [...cur, k] } }); route();
  }
  else if (t.dataset.act === 'saveCheat') { const C = UI.cheat; saveCanvas(UI.cheatCanvas, `oec-${slug((C?.A.abbr || 'away') + '-at-' + (C?.H.abbr || 'home'))}-cheat-sheet.png`, 'OEC broadcast cheat sheet'); }
  else if (t.dataset.slip) showSlipImage(D.wagers.find(x => x.id === t.dataset.slip));
  else if (t.dataset.act === 'clearLegs') { UI.legs = []; route(); }
  else if (t.dataset.act === 'reviewParlay') showParlaySlip();
  else if (t.dataset.act === 'logout') logout();
  else if (t.dataset.act === 'reportFinal') { t.disabled = true; await reportFinal(t.dataset.gid); t.disabled = false; }
  else if (t.dataset.act === 'reportEdit') { UI.rptOpen = t.dataset.gid; route(); }
  else if (t.dataset.act === 'reportCancel') { UI.rptOpen = null; route(); }
  else if (t.dataset.act === 'pushOn' || t.dataset.act === 'pushOff') {
    t.disabled = true;
    try { if (t.dataset.act === 'pushOn') await pushEnable(); else await pushDisable(); } catch (err) { alert(err.message || String(err)); }
    route();
  }
  else if (t.dataset.act === 'gotw') {
    const v = $('input[name=gotw]:checked'); if (!v) return alert('Pick a game first.');
    const s = S(), w = D.league.week + 1, uid = auth.profile.id;
    try { await put('gotw', `${s}_${w}_${uid}`, { season: s, week: w, uid, gameId: v.value }, false); await reload(); } catch (err) { alert('Vote failed: ' + err.message); }
  } else if (t.dataset.act === 'potw') {
    const sel = $('#potwSel'), o = sel?.selectedOptions[0]; if (!o || !o.value) return alert('Pick a player first.');
    const pick = o.value, name = o.dataset.name, tm = o.dataset.team;
    const s = S(), w = potwWeek(), uid = auth.profile.id; if (w == null) return alert('Player of the Week voting is closed.');
    try { await put('gotw', `p_${s}_${w}_${uid}`, { kind: 'potw', season: s, week: w, uid, pick, name, team: tm }, false); await reload(); } catch (err) { alert('Vote failed: ' + err.message); }
  } else if (t.dataset.act === 'prepicks') {
    if (!picksOpen()) return alert('Preseason picks are closed: the season has started.');
    const picks = {}; PICK_DEFS.forEach(d => { const v = $(`[data-pk="${d.key}"]`)?.value; if (v) picks[d.key] = v; });
    if (!Object.keys(picks).length) return alert('Make at least one pick.');
    const s = S(), uid = auth.profile.id;
    try { await put('picks', `${s}_${uid}`, { season: s, uid, coach: auth.profile.name, picks, ts: Date.now() }, false); await loadPicks(); route(); const m = $('#pkmsg'); if (m) m.textContent = 'Picks saved ✓'; }
    catch (err) { alert('Could not save picks: ' + err.message); }
  } else if (t.dataset.act === 'ballot') {
    const picks = {};
    for (const d of AWARD_DEFS) {
      if (d.type === 'player') { const n = $(`[data-aw="${d.key}"][data-awf="name"]`).value.trim().replace(/\s+/g, ' '), tm = $(`[data-aw="${d.key}"][data-awf="team"]`).value;
        if (n && !tm) return alert(`Pick ${n}'s team for ${d.label}.`); if (n) picks[d.key] = { name: n, team: tm }; }
      else { const v = $(`[data-aw="${d.key}"]`).value; if (v) picks[d.key] = v; }
    }
    if (!Object.keys(picks).length) return alert('Fill in at least one award.');
    const s = S(), uid = auth.profile.id;
    try { await put('ballots', `${s}_${uid}`, { season: s, uid, coach: auth.profile.name, picks, ts: Date.now() }, false); await reload(); $('#bmsg').textContent = 'Ballot saved ✓'; }
    catch (err) { alert('Could not save ballot: ' + err.message); }
  }
});
document.addEventListener('input', e => { if (e.target.id === 'stake') updToWin(); });
// Team draft: search the teams left, pick one, and tick the clock down once a minute.
document.addEventListener('input', e => { if (e.target.id === 'draftQ') { const q = e.target.value.trim().toLowerCase(); $$('.draftteams .dteam').forEach(b => { b.hidden = !!q && !b.dataset.name.includes(q); }); } });
document.addEventListener('click', e => { const b = e.target.closest('[data-dpick]'); if (!b) return; e.preventDefault(); draftPick(b.dataset.dpick).catch(err => alert(friendlyError(err))); });
setInterval(() => { if (document.body.dataset.page === 'draft' && document.visibilityState === 'visible' && !document.querySelector('#draftQ:focus')) route(); }, 60000);
function potwSync() { const sel = $('#potwSel'); if (!sel) return; potwRow(sel.value);
  $$('.potw-board .potw-row').forEach(r => r.classList.toggle('on', r.dataset.potwpick === sel.value)); }
document.addEventListener('change', e => {
  if (e.target.id === 'potwSel') potwSync();
  if (e.target.matches('[data-awpick]')) { const k = e.target.dataset.awpick, v = e.target.value, box = e.target.parentNode.querySelector('.aw-other'),
      nm = $(`[data-aw="${k}"][data-awf="name"]`), tm = $(`[data-aw="${k}"][data-awf="team"]`);
    box.hidden = v !== '__other';
    if (v === '__other') { nm.value = ''; tm.value = ''; nm.focus(); }
    else if (!v) { nm.value = ''; tm.value = ''; }
    else { const i = v.indexOf('|'); tm.value = v.slice(0, i); nm.value = v.slice(i + 1); } }
  if (e.target.matches('[data-plteam]')) { const st = UI.pl ||= { team: '', pos: '', sort: 'avg', all: false }; st.team = e.target.value; st.all = false; $('#plBoard').outerHTML = ratingsBoard(S()); }
  if (e.target.matches('.ro-is')) { const b = e.target.parentNode.querySelector('.ro-back'); b.hidden = e.target.value !== 'out'; e.target.closest('.ro-row').classList.toggle('ro-hurt', !!e.target.value); }
  if (e.target.matches('.kslot .kw')) { const x = e.target.parentNode.querySelector('.kx'); x.hidden = e.target.value !== 'exact'; if (!x.hidden) x.focus(); return; }
  if (e.target.matches('[data-pushpref]')) {
    const prefs = { ...pushDefaults(), ...(pushLocal()?.prefs || {}) };
    $$('[data-pushpref]').forEach(c => { prefs[c.dataset.pushpref] = c.checked; });
    pushPrefs(prefs).then(() => { if (e.target.dataset.pushpref === 'finals') route(); }).catch(err => alert(err.message || String(err)));
    return;
  }
  if (e.target.dataset.betweek) { UI.betWeek = +e.target.value; route(); }
  if (e.target.dataset.nav) location.hash = '#' + e.target.dataset.nav + '/' + e.target.value;
  if (e.target.matches('[data-awseason]')) { UI.awSeason = e.target.value; route(); }
  if (e.target.matches('[data-cbstat]')) { UI.cbKey = e.target.value; UI.cbFlip = false; route(); }
  if (e.target.matches('[data-tstat]')) { UI.tsKey = e.target.value; UI.tsFlip = false; route(); }
  if (e.target.type === 'radio') { const grp = $$(`input[name="${e.target.name}"]`); grp.forEach(r => r.closest('.vote-opt')?.classList.toggle('on', r.checked)); }
});
document.addEventListener('submit', async e => {
  if (e.target.id !== 'acctForm') return;
  e.preventDefault();
  const f = new FormData(e.target), m = UI.acct, msg = $('#amsg');
  msg.textContent = 'Working…';
  try {
    if (m === 'login') await login(f.get('email'), f.get('pw'));
    else if (m === 'signup') await signup(f.get('name'), f.get('email'), f.get('pw'));
    else { await resetPassword(f.get('email')); UI.msg = 'Reset email sent.'; }
    if (m !== 'reset') location.hash = '#home'; else route();
  } catch (err) { msg.textContent = (err.code || err.message || 'Error').replace('auth/', '').replace(/-/g, ' '); }
});

// Field backdrop: yard lines, hash marks and yard numbers that drift up a little slower than the page as you scroll,
// so scrolling feels like moving down the field (10, 20 … 50 … 20, 10, then the next field).
// Kept light for phones: the moving layer is only one screen plus ten yards tall, shifted with a GPU transform, and
// the yard numbers are relabeled as each ten-yard stripe scrolls past. People who turn off motion get it standing still.
(function fieldBackdrop() {
  if (!document.body.classList.contains('hub')) return;
  const TEN = 240, RATE = 0.4;
  const f = document.createElement('div'); f.id = 'field'; f.setAttribute('aria-hidden', 'true');
  f.innerHTML = '<div class="fl-in"></div>';
  document.body.prepend(f); document.documentElement.classList.add('fieldbg');
  const inner = f.firstChild, still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let slots = [], base = null, ticking = false;
  const build = () => {
    const n = Math.ceil(innerHeight / TEN) + 2;
    inner.style.height = (n * TEN) + 'px';
    inner.innerHTML = Array.from({ length: n }, (_, k) => `<span class="fl-n l" style="top:${k * TEN}px"></span><span class="fl-n r" style="top:${k * TEN}px"></span>`).join('');
    slots = [...inner.children]; base = null;
  };
  const label = idx => { const yd = (((idx % 10) + 10) % 10) * 10; return yd ? String(yd <= 50 ? yd : 100 - yd) : ''; };
  const move = () => {
    ticking = false;
    const off = scrollY * RATE, b = Math.floor(off / TEN);
    inner.style.transform = `translate3d(0,${-(off - b * TEN)}px,0)`;
    if (b !== base) { base = b; for (let k = 0; k < slots.length; k += 2) { const t = label(b + k / 2); slots[k].textContent = t; slots[k + 1].textContent = t; } }
  };
  build(); move();
  if (!still) addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(move); } }, { passive: true });
  // Phones fire a resize whenever the address bar slides in or out; only rebuild when the screen got taller than the field.
  let rt; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (Math.ceil(innerHeight / TEN) + 2 > slots.length / 2) { build(); move(); } }, 200); });
})();
// Loading screen: the cracker gets bitten while data loads, then the last bite and the logo run-out clear it (a plain
// fade for people who turn off motion). It stays at least a moment so it never just flickers.
const SPLASH_T0 = Date.now();
function hideSplash() {
  const sp = $('#splash'); if (!sp || sp.classList.contains('out')) return;
  setTimeout(() => { sp.classList.add('out'); setTimeout(() => sp.remove(), 1000); }, Math.max(0, 700 - (Date.now() - SPLASH_T0)));
}
setTimeout(hideSplash, 9000);   // never trap anyone behind it
document.addEventListener('toggle', e => { const d = e.target; if (d && d.dataset && d.dataset.todo) UI.todoOpen = { sig: d.dataset.todo, open: d.open }; }, true);
// If loading stalls (it can happen when an iPhone reopens the Home Screen app and its connection is stuck), reload
// the page once on its own, the same as closing and reopening the app. If it stalls again, offer a button.
let loadWatch = setTimeout(function stuck() {
  hideSplash();
  let last = 0; try { last = +sessionStorage.getItem('oecStuck') || 0; } catch (e) { }
  // Fix what it was waiting on before reloading: the database connection, or the Firebase code itself.
  try { const s = DIAG.step; if (s === 'league' || s === 'listeners' || s === 'season.json') localStorage.setItem('oecLP', Date.now()); if (s === 'firebase' || s === 'start') sessionStorage.setItem('oecFresh', '1'); localStorage.setItem('oecLastStall', s + ' ' + new Date().toISOString()); } catch (e) { }
  if (Date.now() - last > 120e3) { try { sessionStorage.setItem('oecStuck', Date.now()); } catch (e) { } runItBack('SECOND HELPING', 'SECOND HELPING'); return; }
  $('#view').innerHTML = `<div class="card review"><div class="rv-ball" aria-hidden="true"><i class="ccoin bitten"></i></div><div class="rv-tag">STILL IN THE OVEN</div><p>The connection is slow right now, so the league is taking a while to load.</p><button onclick="runItBack('FRESH SLEEVE', 'OUT OF THE OVEN')">Try again</button><p class="muted small" style="margin:10px 0 0">Stuck at: ${esc(DIAG.step || '?')}</p></div>`;
}, 12000);
(async function init() {
  try {
    await loadAll();
    clearTimeout(loadWatch);
    pullToRefresh();
    window.addEventListener('hashchange', () => { if (UI.tail && !/^#(betting|account)/.test(location.hash)) UI.tail = ''; route(); });
    route(); hideSplash();
    checkVersion(); document.addEventListener('visibilitychange', () => { if (!document.hidden) checkVersion(); });
    loadVideos().then(() => { if (VIDS && /^#(game|schedule|home|team)/.test(location.hash || '#home')) route(); });
    loadMoments();
    checkLive();
    await watchAuth(async () => { if (D.league.awards?.open && auth.user) await loadBallots(false); if (picksOpen() && auth.user) await loadPicks(); try { await ensureFutures(); } catch (e) { console.warn('futures post failed', e); } route();
      // A shared bet was opened before the login check finished, or was waiting on a login: show it (again) as this coach.
      const held = auth.profile && heldTail(), id = held || (UI.tail && UI.tail !== 'done' && ($('#modal [data-tailid]') || !$('#modal').innerHTML.trim()) ? UI.tail : '');
      if (held) holdTail('');
      if (id) { UI.tail = id; showTailModal(id); } else showResultsPopup(); });
  } catch (e) {
    clearTimeout(loadWatch); console.error(e); hideSplash();
    $('#view').innerHTML = `<div class="card"><b>Couldn't load league data.</b><p class="muted">${esc(e.message)}. If you opened index.html straight from your computer, publish it with GitHub Pages (or run a local server).</p></div>`;
  }
})();

// Final game: show which side of each line hit. l.spread is the home line (negative = home favored).
function finalLines(g, l, A, H) {
  // How every line finished, as a compact list: market · the line · result.
  const hs = +g.homeScore, as = +g.awayScore, ab = t => esc(t.abbr || t.name), win = hs > as ? H : A;
  const row = (k, v, res, cls = 'hit') => `<div class="lf-row"><span class="lf-k">${k}</span><span class="lf-v">${v}</span><span class="lf-r ${cls}">${res}</span></div>`;
  const m = hs - as + l.spread, fav = l.spread < 0 ? H : A;
  const spLine = l.spread === 0 ? 'PK' : `${ab(fav)} ${fmtLine(-Math.abs(l.spread))}`;
  const sp = m === 0 ? row('Spread', spLine, 'Push', 'push') : row('Spread', spLine, `✓ ${ab(m > 0 ? H : A)} covered`);
  const ml = row('Moneyline', `${ab(A)} ${fmtOdds(l.mlAway)} · ${ab(H)} ${fmtOdds(l.mlHome)}`, `✓ ${ab(win)} won`);
  const ou = (k, line, pts) => line == null ? '' : pts === line ? row(k, `${line}`, `Push · ${pts}`, 'push') : row(k, `O/U ${line}`, `✓ ${pts > line ? 'Over' : 'Under'} · ${pts}`);
  return `<div class="linesfinal"><div class="lf-head"><span>Line</span><span></span><span>Result</span></div>${sp}${ml}${ou('Total', l.total, hs + as)}${ou(ab(A) + ' total', l.ttAway, as)}${ou(ab(H) + ' total', l.ttHome, hs)}</div>`;
}
