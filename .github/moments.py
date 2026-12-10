# Rates the players in each game's broadcast with Google Gemini (Flash-Lite first), for the game recaps, team pages,
# previews, Player of the Week, storylines and OEC 𝕏. Run by the "Game moments" workflow. Needs GEMINI_API_KEY.
#
# What it watches: this season's finished USER vs USER games with a linked broadcast (CPU games and past seasons skipped).
# The YouTube video must be Public (Google can't open unlisted or private videos).
#
# How (version 9, "ratings only"; no stats, scores or timestamped plays any more, since those were too often wrong):
# 1. Watch: the stream goes to Gemini in 10-minute clips. For each clip it lists the players who stood out, for good or
#    bad, with a short note on each play (no numbers), using the on-screen name graphics and the commentators.
# 2. Merge: one entry per player across the clips (names spelled like the commissioner's fixes and the players he
#    already confirmed this season). Good plays count +1 (+2 if game-changing), bad ones -1 (-2).
# 3. Rate and write: Gemini rates each team's top five (plus anyone who really hurt his team) from 1 to 10 with a short
#    note, and writes a recap about who played well and who missed the mark, with no score or stats in it.
# 4. Checks: a name on both teams, or a team with fewer than two players rated, is flagged for the commissioner.
#    Nothing shows on the site until he publishes it (or, with automatic publishing on, until it passes every check).
#    He fixes names and ratings on the site's Player ratings page; the top-rated player from each team that played in a
#    week is on that week's Player of the Week ballot.
# Stays inside Google's free limits (at most 7.5 hours of video a day). Database: reads only (the league doc and games
# changed since season.json was built); results go to moments.json (the bot's notes) and ai.json (what the site shows).
import json, os, re, sys, time, urllib.request, urllib.parse, urllib.error

NOW = time.time()
KEY = os.environ.get('GEMINI_API_KEY', '').strip()
# Every model that might work, in our starting order of preference. Each run tries them best-first by how they've
# actually done lately (kept in moments.json), so one that's down or refusing quietly drops back and a working one
# moves up. Flash-Lite models first (big free allowance); regular Flash only as a last resort (about 20 requests a day).
CANDIDATES = list(dict.fromkeys(m for m in [os.environ.get('GEMINI_MODEL', '').strip(), 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite',
                                            'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-flash-latest'] if m))
LAST_RESORT = {'gemini-flash-latest'}
# Request settings, best first. A model that rejects one ("invalid argument") gets the next; the one that worked is remembered.
# (resolution, no-thinking, frame rate setting). At medium resolution a frame is about 258 tokens (+32 a second for audio),
# so a 10-minute scan clip at one frame every 2 seconds is about 100k tokens: under the free 250k-a-minute limit.
CONFIGS = [('MEDIA_RESOLUTION_MEDIUM', True, True), ('MEDIA_RESOLUTION_MEDIUM', False, True), ('MEDIA_RESOLUTION_LOW', True, True),
           ('MEDIA_RESOLUTION_LOW', False, True), (None, False, True), (None, False, False)]
MS = {}   # per-model track record, loaded from / saved to moments.json


def ranked():
    """Models in the order to try now: recent successes first, ones that are failing or busy pushed down."""
    now, out = time.time(), []
    for i, m in enumerate(CANDIDATES):
        r = MS.get(m) or {}
        if r.get('gone', 0) > now: continue                       # said "no such model": skip for a week
        score = (r.get('ok', 0) + 1) / (r.get('ok', 0) + r.get('bad', 0) + 2)
        if r.get('busy', 0) > now: score -= 0.5                     # busy or out of quota just now
        if m in LAST_RESORT: score -= 0.4
        out.append((-score, i, m))
    return [m for _, _, m in sorted(out)]


def note(m, **k):
    r = MS.setdefault(m, {})
    for key, v in k.items():
        r[key] = r.get(key, 0) + v if key in ('ok', 'bad') else v
BUSY = (429, 500, 502, 503, 504)
VER = 9                  # records from older versions aren't shown on the site any more; every game gets redone
DAILY_HOURS = float(os.environ.get('MOMENTS_DAILY_HOURS') or 7.5)   # Google's free YouTube allowance is 8 hours a day
CHUNK = 10 * 60          # 10-minute clips; fixed size (a slow one goes to another model)
FPS = 0.5                # one frame every 2 seconds: name graphics stay up longer than that (the audio is always heard)
RUN_BUDGET = 20 * 60     # stop starting new clips after this long; the next run picks up where this one left off
REQ_TIMEOUT = 420        # a clip can take Gemini a few minutes; past 7, another model gets it
START = time.time()
TEXT_PER_RUN = 3         # recap rewrites per run (text only, no video)

def load(path, default):
    try:
        return json.load(open(path))
    except Exception:
        return default


class NotWatched(Exception):
    """The model answered without the video (so anything it said is made up)."""


class NotReady(Exception):
    """Google can't use this YouTube video (yet): a stream that just ended is often still processing for hours."""


class ApiErr(Exception):
    def __init__(self, code, body):
        self.code, self.body = code, body
        super().__init__(f'{code} {body}')


WATCHED = {'tokens': 0}


def http(url, body=None, headers=None, timeout=300):
    rq = urllib.request.Request(url, data=json.dumps(body).encode() if body is not None else None,
                                headers={'Content-Type': 'application/json', **(headers or {})})
    with urllib.request.urlopen(rq, timeout=timeout) as r:
        return json.load(r)


def gemini(model, body, timeout):
    try:
        return http(f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent', body, {'x-goog-api-key': KEY}, timeout=timeout)
    except urllib.error.HTTPError as x:
        try: raw = x.read().decode()
        except Exception: raw = ''
        try: msg = json.loads(raw)['error']['message']
        except Exception: msg = raw
        raise ApiErr(x.code, re.sub(r'\s+', ' ', msg or str(x.reason or ''))[:300])


def iso_secs(d):
    m = re.match(r'P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?', d or '')
    if not m: return 0
    dd, h, mi, s = (int(x or 0) for x in m.groups())
    return dd * 86400 + h * 3600 + mi * 60 + s


def durations(ids):
    k = os.environ.get('YT_API_KEY')
    if not k or not ids: return {}
    try:
        r = http('https://www.googleapis.com/youtube/v3/videos?' + urllib.parse.urlencode({'part': 'contentDetails', 'id': ','.join(ids), 'key': k}))
        return {it['id']: iso_secs(it['contentDetails'].get('duration')) for it in r.get('items', [])}
    except Exception as e:
        print('moments: video lengths unavailable:', repr(e)[:120]); return {}


# ---------------- database (read only) ----------------
def fb():
    try:
        cfg = open('firebase-config.js').read()
        api = re.search(r'apiKey\s*:\s*["\']([^"\']+)', cfg).group(1); pid = re.search(r'projectId\s*:\s*["\']([^"\']+)', cfg).group(1)
        return (api, pid) if 'PASTE' not in api and pid else (None, None)
    except Exception:
        return None, None


def fval(v):
    if 'stringValue' in v: return v['stringValue']
    if 'integerValue' in v: return int(v['integerValue'])
    if 'doubleValue' in v: return float(v['doubleValue'])
    if 'booleanValue' in v: return v['booleanValue']
    if 'nullValue' in v: return None
    if 'timestampValue' in v: return v['timestampValue']
    if 'arrayValue' in v: return [fval(x) for x in v['arrayValue'].get('values', [])]
    if 'mapValue' in v: return {k: fval(x) for k, x in v['mapValue'].get('fields', {}).items()}
    return None


def league_doc():
    """Redo and recap-rewrite requests, name fixes and the season live on the league doc (1 read)."""
    api, pid = fb()
    if not api: return {}
    try:
        d = http(f'https://firestore.googleapis.com/v1/projects/{pid}/databases/(default)/documents/meta/league?key={api}'
                 '&mask.fieldPaths=momRedo&mask.fieldPaths=momRecap&mask.fieldPaths=pnames&mask.fieldPaths=season', timeout=30)
        F = {k: fval(v) for k, v in (d.get('fields') or {}).items()}
        ts = lambda o: {k: int(v or 0) for k, v in (o or {}).items() if isinstance(v, (int, float))}
        return {'momRedo': ts(F.get('momRedo')), 'momRecap': ts(F.get('momRecap')), 'pnames': F.get('pnames') or {}, 'season': F.get('season')}
    except Exception as e:
        print('moments: league doc skipped:', repr(e)[:150]); return {}


def fresh_games(since_ms):
    """Games changed since season.json was built (new scores, notes, links): usually a handful of reads."""
    api, pid = fb()
    if not api or not since_ms: return []
    try:
        iso = time.strftime('%Y-%m-%dT%H:%M:%S', time.gmtime(since_ms / 1000)) + 'Z'
        res = http(f'https://firestore.googleapis.com/v1/projects/{pid}/databases/(default)/documents:runQuery?key={api}',
                   {'structuredQuery': {'from': [{'collectionId': 'games'}], 'where': {'fieldFilter': {'field': {'fieldPath': 'upd'}, 'op': 'GREATER_THAN', 'value': {'timestampValue': iso}}}}}, timeout=60)
        out = []
        for row in res:
            x = row.get('document')
            if not x: continue
            f = {k: fval(v) for k, v in x.get('fields', {}).items()}; f['id'] = x['name'].rsplit('/', 1)[1]; out.append(f)
        return out
    except Exception as e:
        print('moments: fresh games skipped:', repr(e)[:150]); return []


# ---------------- names ----------------
def fl(n):
    """'Jonas Williams' -> 'J. Williams'; 'J Williams' -> 'J. Williams'; a last name alone stays as it is."""
    n = re.sub(r'\s+', ' ', re.sub(r"[^A-Za-z.'\- ]", '', str(n or ''))).strip()
    if not n: return ''
    w = n.split(' ')
    if len(w) == 1: return w[0][:1].upper() + w[0][1:]
    last = ' '.join(w[1:])
    if re.match(r'^(jr|sr|ii|iii|iv)\.?$', w[-1], re.I) and len(w) > 2: last = ' '.join(w[1:])
    return f'{w[0][0].upper()}. {last[:1].upper()}{last[1:]}'


def pkey(n):
    n = fl(n).lower(); w = n.split(' ')
    return (w[0][0] + ' ' + w[-1]) if len(w) > 1 else w[0]


# ---------------- talking to Gemini ----------------
def parse_json(txt):
    dec, out, i = json.JSONDecoder(), {}, 0
    txt = re.sub(r'```(?:json)?', ' ', txt or '')
    while True:
        i = txt.find('{', i)
        if i < 0: break
        try:
            obj, end = dec.raw_decode(txt, i)
        except ValueError:
            i += 1; continue
        if isinstance(obj, dict):
            for k, v in obj.items():
                if isinstance(v, list) and isinstance(out.get(k), list): out[k] += v
                elif k not in out or not out[k]: out[k] = v
        i = end
    return out


def video_call(model, url, start, end, prompt, fps, cfg):
    res, nothink, use_fps = CONFIGS[cfg]
    vm = {'start_offset': f'{start}s', 'end_offset': f'{end}s'}
    if use_fps: vm['fps'] = fps
    body = {'contents': [{'parts': [{'file_data': {'file_uri': url, 'mime_type': 'video/*'}, 'video_metadata': vm}, {'text': prompt}]}],
            'generationConfig': {'responseMimeType': 'application/json', 'temperature': 0.2}}
    if res: body['generationConfig']['mediaResolution'] = res
    if nothink: body['generationConfig']['thinkingConfig'] = {'thinkingBudget': 0}
    try:
        r = gemini(model, body, REQ_TIMEOUT)
    except ApiErr as x:
        b = x.body.lower()
        if x.code in (400, 403, 404) and ('youtube' in b or 'video format' in b or 'cannot be processed' in b or 'private' in b):
            raise NotReady(x.body)   # the video itself, not our settings: try this game again later
        raise
    um = r.get('usageMetadata') or {}
    det = um.get('promptTokensDetails') or []
    media = sum(int(d.get('tokenCount') or 0) for d in det if d.get('modality') in ('VIDEO', 'AUDIO', 'IMAGE')) if det \
        else max(0, int(um.get('promptTokenCount') or 0) - 3000)
    if media < max(800, (end - start) * 8):
        raise NotWatched(f'{model} did not receive the video ({media} video/audio tokens for a {(end - start) // 60}-min piece)')
    WATCHED['tokens'] = media
    return parse_json(''.join(p.get('text', '') for c in r.get('candidates', []) for p in (c.get('content') or {}).get('parts', [])))


def text_call(prompt):
    err = None
    for rnd in range(2):
        for model in ranked():
            try:
                r = gemini(model, {'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseMimeType': 'application/json', 'temperature': 0.5}}, 180)
                return parse_json(''.join(p.get('text', '') for c in r.get('candidates', []) for p in (c.get('content') or {}).get('parts', [])))
            except ApiErr as x:
                err = str(x)
                if x.code == 404: note(model, gone=time.time() + 7 * 86400); continue
                if x.code in BUSY: note(model, busy=time.time() + (3600 if x.code == 429 else 600)); continue
                continue
        time.sleep(20)
    raise RuntimeError(err or 'no model available')


NAME_RULES = ("NAMES: write players as first initial + last name, the way the game's on-screen graphics show them: \"J. Williams\". "
              "Use a name only if you can read it in a graphic or clearly hear the commentators say it; if you're not sure who it was, leave "
              "that player out (a missing player is much better than a wrong name). This is a video game dynasty several seasons in: the "
              "rosters are made-up players, NOT the real-life players at these schools.")
POSITIONS = {'QB', 'RB', 'FB', 'WR', 'TE', 'OL', 'DL', 'DE', 'DT', 'LB', 'CB', 'S', 'K', 'P'}
UNIT_OF = {'QB': 'O', 'RB': 'O', 'FB': 'O', 'WR': 'O', 'TE': 'O', 'OL': 'O', 'DL': 'D', 'DE': 'D', 'DT': 'D', 'LB': 'D', 'CB': 'D', 'S': 'D', 'K': 'ST', 'P': 'ST'}
NUM = re.compile(r'\d')


def num(v):
    try: return int(str(v).strip())
    except Exception: return None


def clip_txt(v, n):
    return re.sub(r'\s+', ' ', str(v or '')).strip()[:n]


def no_numbers(t):
    """Ratings and recaps carry no stats or scores: drop any sentence with a number in it."""
    t = clip_txt(t, 2000)
    if not NUM.search(t): return t
    keep = [s for s in re.split(r'(?<=[.!?])\s+', t) if s and not NUM.search(s)]
    return ' '.join(keep)


# ---------------- prompts ----------------
def scan_prompt(ctx, ab_a, ab_h, start, end, extra, rosters, notes):
    return f"""This is a {round((end - start) / 60)}-minute clip of a livestream of a College Football 27 video game. The clip starts at 00:00.
{ctx}
{extra}
{rosters}
{notes}
Your job: notice the PLAYERS who stood out in this clip, for good or for bad, on either team ({ab_a} or {ab_h}).
Plays that matter: touchdowns, big runs and catches, great throws, sacks, tackles for loss, interceptions, forced fumbles, big stops,
blocked or made kicks; and the bad ones: interceptions thrown, fumbles lost, dropped passes, sacks given up, missed tackles or blown
coverage that gave up a big play, missed kicks, penalties that killed a drive.
Credit each play to the player(s) who made it happen or were at fault. Count each play once: replays show the same play again.
Ignore menus, loading screens, other games and the stream's overlay.
{NAME_RULES}
Write NO numbers anywhere: no yards, no scores, no stats, no times.
Reply with JSON only:
{{"players": [{{"name": "F. Last", "team": "{ab_a}|{ab_h}", "pos": "<QB, RB, WR, TE, OL, DL, LB, CB, S, K, P or null>",
"plays": [{{"good": true|false, "big": true|false, "what": "<what he did, under 12 words, no numbers>"}}]}}]}}
"big" = a play that changed the game (a touchdown, a turnover, a huge gain or stop). If nobody stood out, reply {{"players": []}}."""


def rate_prompt(g, ctx, nm, pls, notes, early, rated):
    side_name = lambda s: nm(g[s])
    def block(side):
        ps = [p for p in pls if p['s'] == side]
        if not ps: return f"{side_name(side)}: (no players noticed)"
        if rated:
            return f"{side_name(side)}:\n" + '\n'.join(f"- {p['n']}{' (' + p['pos'] + ')' if p.get('pos') and p['pos'] != '?' else ''}: rated {p['g']}/10"
                                                    + (f" — {p['d']}" if p.get('d') else '') for p in ps)
        return f"{side_name(side)}:\n" + '\n'.join(f"- {p['n']}{' (' + p['pos'] + ')' if p.get('pos') and p['pos'] != '?' else ''}: "
                                                + '; '.join(('[good] ' if w['good'] else '[bad] ') + ('BIG: ' if w['big'] else '') + w['what'] for w in p['w'][:8]) for p in ps)
    hs, as_ = int(g['homeScore']), int(g['awayScore'])
    rat = '' if rated else '"ratings": [{"name": "<as listed>", "rating": <1-10>, "note": "<what he did, under 14 words, no numbers>"}], '
    winner = nm(g['home']) if hs > as_ else nm(g['away']) if as_ > hs else ''
    task = ("The commissioner already rated these players (keep his ratings and notes exactly; just write about them)." if rated else
            "Rate every player listed from 1 to 10 for this game: 6 = solid, 8+ = a standout who swung the game, 4 or lower = missed the mark "
            "(turnovers, drops, big plays given up). Judge from the plays listed only.")
    return f"""You write game recaps for an online College Football 27 video game dynasty league's website.
{ctx}
{('The game was called early.' if early else '')}
{notes}
The players who stood out, from the broadcast (these are the ONLY facts you have about players):
{block('away')}
{block('home')}
{task}
Then write a short recap about the PERFORMERS: who played well and who missed the mark, and why it mattered. It can say who won
({winner or 'it was a tie'}), but it must NOT include any numbers: no score, no yards, no stats, no quarter or clock. Don't invent players,
plays or quotes. Confident and fun, like a sportswriter. Use the coaches' names and the schools. Never mention AI, streams or video.
Name players like "J. Williams", or just "Williams" once it's clear who he is.
Reply with JSON only:
{{{rat}"headline": "<under 70 characters, no numbers>",
"recap": ["<paragraph>", "<paragraph>"], "oneliner": "<one sentence, under 30 words, no numbers>",
"teams": {{"away": {{"good": "<what worked for {side_name('away')}, under 12 words>", "bad": "<where it struggled, under 12 words>"}},
           "home": {{"good": "<what worked for {side_name('home')}>", "bad": "<where it struggled>"}}}}}}"""


def write_text(g, ctx, nm, pls, notes, early, rated, fix=lambda t: t):
    """Ratings (unless the commissioner already set them), the recap and the team notes, from the players noticed. No numbers."""
    out = text_call(rate_prompt(g, ctx, nm, pls, notes, early, rated))
    paras = [no_numbers(fix(x)) for x in (out.get('recap') or [])]
    paras = [clip_txt(x, 900) for x in paras if len(x) > 40][:3]
    head = no_numbers(fix(out.get('headline')))
    if not head or not paras: raise RuntimeError('recap came back empty (or every line had a number in it)')
    if not rated:
        by = {}
        for x in out.get('ratings') or []:
            if isinstance(x, dict) and x.get('name'): by[pkey(x['name'])] = x
        for p in pls:
            x = by.get(pkey(p['n']))
            r = num((x or {}).get('rating'))
            if r is not None and 1 <= r <= 10: p['g'] = r
            nt = no_numbers((x or {}).get('note'))
            if nt: p['d'] = clip_txt(fix(nt), 90)
    tn = {}
    for side in ('away', 'home'):
        t = (out.get('teams') or {}).get(side) or {}
        tn[side] = {'good': clip_txt(no_numbers(t.get('good')), 120), 'bad': clip_txt(no_numbers(t.get('bad')), 120)}
    return {'v': 5, 'h': clip_txt(head, 90), 'p': paras, 'o': clip_txt(no_numbers(fix(out.get('oneliner'))), 260), 'tn': tn}


def run():
    if not KEY:
        print('moments: no GEMINI_API_KEY secret yet; nothing to do'); return
    vids = load('videos.json', {})
    season = load('season.json', {})
    LD = league_doc()
    cur = int(LD.get('season') or season.get('season') or 0)
    teams = {t['id']: t for t in (season.get('teams') or []) if isinstance(t, dict) and t.get('id')}
    games = {g['id']: g for g in (season.get('games') or []) if not g.get('deleted')}
    for g in fresh_games(season.get('T')):   # newer copies of games changed since the snapshot
        if g.get('deleted'): games.pop(g['id'], None)
        else: games[g['id']] = {**games.get(g['id'], {}), **g}
    state = load('moments.json', {})
    done, fails = state.setdefault('games', {}), state.setdefault('fails', {})
    pday = time.strftime('%Y-%m-%d', time.gmtime(NOW - 8 * 3600))   # Google's daily limits reset at midnight Pacific
    q = state.get('quota') or {}
    if q.get('day') != pday: q = {'day': pday, 'sec': 0}
    state['quota'] = q
    redo, rcq, PN = LD.get('momRedo', {}), LD.get('momRecap', {}), LD.get('pnames', {})
    MS.clear(); MS.update(state.get('models') or {})
    state['models'] = MS
    state.pop('size', None)
    if state.get('ver') != VER:
        # a new version: start every game over (older write-ups drop off the site as soon as this saves)
        state['ver'] = VER; fails.clear(); state['partials'] = {}
        for gid in [k for k, r in done.items() if r.get('ver') != VER]: done.pop(gid)

    def save():
        json.dump(state, open('moments.json', 'w'), separators=(',', ':'))
        # ai.json: just what the site shows, so phones download as little as possible. 'clean' = passed every check.
        pub = {gid: {'at': r['at'], 'clean': bool(r.get('clean')), 'chk': r.get('chk') or {}, **({'r': r['r']} if r.get('r') else {})}
               for gid, r in done.items() if r.get('ver') == VER and r.get('ok')}
        json.dump({'ver': VER, 'games': pub}, open('ai.json', 'w'), separators=(',', ':'))

    def coach(g, side):
        c = str(g.get(side + 'Coach') or teams.get(g[side], {}).get('coach') or '').strip()
        return '' if c.upper() == 'CPU' else c

    def eligible(g):
        return (g.get('season') == cur and g.get('homeScore') is not None and g.get('awayScore') is not None and not g.get('forfeit')
                and coach(g, 'home') and coach(g, 'away'))

    def vlist(g):
        v = g.get('video')
        if v == 'none': return []
        raw = v or (vids.get('links') or {}).get(g['id']) or []
        raw = raw if isinstance(raw, list) else [raw]
        when = {x['id']: x.get('d', 0) for x in vids.get('videos', [])}
        return sorted([x for x in raw if x], key=lambda x: when.get(x, 0))

    def fix_name(tid, n):
        if not n: return n
        F, lo = PN.get(tid) or {}, str(n).strip().lower()
        if F.get(lo): return fl(F[lo])
        k = pkey(n)
        for orig, fixed in F.items():
            if fixed and pkey(orig) == k: return fl(fixed)
        return fl(n)

    def fix_text(tids, t):
        """The commissioner's name fixes, swapped into written text (full 'F. Last' names only)."""
        t = str(t or '')
        for tid in tids:
            for orig, fixed in (PN.get(tid) or {}).items():
                if not fixed or len(str(orig).split()) < 2: continue
                t = re.sub(r'\b' + re.escape(str(orig)) + r'\b', fl(fixed), t, flags=re.I)
                lo, lf = str(orig).split()[-1], fl(fixed).split()[-1]   # the last name alone follows the fix too
                if len(lo) >= 4 and lo.lower() != lf.lower(): t = re.sub(r'\b' + re.escape(lo) + r'\b', lf, t, flags=re.I)
        return t

    nm = lambda tid: teams.get(tid, {}).get('name') or tid.replace('-', ' ').title()

    def published(g, rec):
        """The commissioner published this write-up (a publish from before the bot last redid the game doesn't count)."""
        pa = num(g.get('aiPubAt')) if g.get('aiPubAt') is not None else None
        return g.get('aiOk') is True and (pa is None or pa >= int(rec.get('at') or 0) * 1000 - 300000)

    def edit_of(g):
        """The commissioner's edits for this version of the write-ups (older edits had stat lines and plays)."""
        e = g.get('aiEdit') if isinstance(g.get('aiEdit'), dict) else {}
        return e if e.get('v') == VER else {}

    RCACHE = {}

    def roster(tid, skip=None):
        """Players confirmed for a team this season, with how often each showed up: {name: (pos, count)}. Trusted sources
        only: the commissioner's name fixes, the players he entered or corrected on any game (older edits too), and games he published."""
        if (tid, skip) in RCACHE: return RCACHE[(tid, skip)]
        out = {}
        for fixed in (PN.get(tid) or {}).values():
            if fixed: n = fl(fixed); out[n] = (out.get(n, ('?', 0))[0], out.get(n, ('?', 0))[1] + 1)
        for og in games.values():
            if og['id'] == skip or og.get('season') != cur or tid not in (og.get('home'), og.get('away')): continue
            side_of = 'home' if og['home'] == tid else 'away'
            edit = og['aiEdit'].get('pl') if isinstance(og.get('aiEdit'), dict) else None
            rec = done.get(og['id']) or {}
            pls = edit if isinstance(edit, list) else ((rec.get('r') or {}).get('pl') or []) if rec and published(og, rec) else []
            for p in pls:
                if isinstance(p, dict) and p.get('s') == side_of and p.get('n'):
                    n = fix_name(tid, p['n']); pos, c = out.get(n, (p.get('pos') or '?', 0)); out[n] = (pos if pos != '?' else p.get('pos') or '?', c + 1)
        RCACHE[(tid, skip)] = out
        return out

    def roster_line(g, side):
        R = roster(g[side], g['id'])
        if not R: return ''
        names = sorted(R.items(), key=lambda kv: -kv[1][1])[:30]
        return f"{nm(g[side])} players already confirmed this season (use these exact spellings if it's one of them): " + ', '.join(f"{n} ({ps})" if ps and ps != '?' else n for n, (ps, c) in names)

    def notes_line(g):
        gn = re.sub(r'\s+', ' ', str(g.get('gameNotes') or '')).strip()[:400]
        return f'Notes from the league about this game (they may help with names): {gn}' if gn else ''

    def snap(tid, n, gid):
        """A name that's close to a confirmed player on that team (a misread) becomes that player."""
        if not n: return n
        import difflib
        R = roster(tid, gid)
        if not R or n in R: return n
        w = n.split(' '); last, ini = w[-1].lower(), (w[0][0].lower() if len(w) > 1 else None)
        best, score = None, 0
        for k in R:
            kw = k.split(' '); kl, ki = kw[-1].lower(), (kw[0][0].lower() if len(kw) > 1 else None)
            r = difflib.SequenceMatcher(None, last, kl).ratio()
            if ini and ki and ini != ki: r -= 0.25
            if r > score: best, score = k, r
        return best if score >= 0.8 else n

    def rname(tid, raw, gid):
        """A name Gemini read, cleaned up: 'F. Last', the commissioner's fixes, then the closest confirmed player."""
        return snap(tid, fix_name(tid, fl(raw)), gid) if raw and str(raw).strip().lower() not in ('null', 'none', 'unknown', 'n/a') else None

    def abbrs(g):
        a = str(teams.get(g['away'], {}).get('abbr') or '').strip().upper() or 'AWAY'
        h = str(teams.get(g['home'], {}).get('abbr') or '').strip().upper() or 'HOME'
        return (a, h) if a != h else ('AWAY', 'HOME')

    def make_ctx(g):
        ab_a, ab_h = abbrs(g)
        kind = {'ccg': ' This was the league championship game.', 'bowl': ' This was a postseason bowl game.'}.get(g.get('type'), '')
        return (f"The game: Week {g.get('week')}, {nm(g['away'])} ({ab_a} on the scoreboard, coached by {coach(g, 'away')}) at "
                f"{nm(g['home'])} ({ab_h}, coached by {coach(g, 'home')}){' (neutral site)' if g.get('neutral') else ''}.{kind}")

    EARLY = re.compile(r"\b(called|call(ed)? (it|the game)|lag(ged|s)?|disconnect(ed|s)?|dc'?d|ended early|cut short|quit|rage ?quit|mercy|didn'?t finish|unfinished)\b", re.I)
    RESTART = re.compile(r"\b(restart(ed)?|started (it )?over|replay(ed)?|added (up|together)|combined|both halves|both parts)\b", re.I)
    early = lambda g: bool(EARLY.search(str(g.get('gameNotes') or ''))) and not RESTART.search(str(g.get('gameNotes') or ''))

    def extra_for(g, vl, v):
        x = []
        if len(vl) > 1: x.append(f'This game was streamed in {len(vl)} parts because of a disconnect; this is part {vl.index(v) + 1}.')
        if early(g): x.append('This game ended early (it was called): the stream may stop before the end.')
        return '\n'.join(x)

    def ask_factory(gid_state):
        def ask_video(url, s, e, prompt, fps):
            """One video request: models best-first; a model that refuses our settings steps down to simpler ones; busy
            ones get a second chance. Raises only when nothing works right now."""
            err = None
            for rnd in range(3):
                any_busy = False
                for model in ranked():
                    cfg = int((MS.get(model) or {}).get('cfg', 0))
                    tried_busy = False
                    while cfg < len(CONFIGS):
                        try:
                            out = video_call(model, url, s, e, prompt, fps, cfg)
                            gid_state['model'] = model; note(model, ok=1, cfg=cfg, busy=0)
                            return out
                        except ApiErr as x:
                            err = x
                            if x.code == 400:
                                print(f'  {model}: refused settings #{cfg + 1} ({x.body[:90]}); trying simpler ones'); cfg += 1; continue
                            if x.code == 404: print(f'  {model}: not available'); note(model, gone=time.time() + 7 * 86400); break
                            if x.code == 429: print(f'  {model}: free limit reached for now'); note(model, busy=time.time() + 3600); any_busy = True; break
                            if x.code in BUSY:
                                if not tried_busy: print(f'  {model}: busy ({x.code}); one more try in 10s'); tried_busy = True; time.sleep(10); continue
                                print(f'  {model}: still busy; next model'); note(model, busy=time.time() + 600, bad=0.3); any_busy = True; break
                            print(f'  {model}: error {x.code}: {x.body[:150]}'); note(model, bad=1); break
                        except NotWatched as x:
                            err = x; print(f'  {x}: not using that answer'); note(model, bad=1); break
                        except (TimeoutError, OSError, urllib.error.URLError):
                            err = RuntimeError(f'timed out on a {(e - s) // 60}-min clip'); print(f'  {model}: no answer within {REQ_TIMEOUT // 60} min; next model')
                            note(model, busy=time.time() + 900, bad=0.3); any_busy = True; break
                    else:
                        note(model, bad=1, cfg=0)
                if not any_busy or time.time() - START > RUN_BUDGET - 120: break
                print('  every model is busy right now; waiting a minute and going through them again'); time.sleep(60)
            raise err or RuntimeError('no model available')
        return ask_video

    def out_of_budget():
        return time.time() - START > RUN_BUDGET or q['sec'] >= DAILY_HOURS * 3600

    todo = []
    for gid, g in games.items():
        if not eligible(g): continue
        vl = vlist(g)
        if not vl: continue
        have = done.get(gid)
        want_redo = redo.get(gid, 0) > (have or {}).get('at', 0) * 1000
        if have and have.get('ver') == VER and have.get('ok') and have.get('vids') == vl and not want_redo: continue
        f = fails.get(gid) or {}
        if f and not want_redo:
            wait = 3 * 3600 if f.get('notready') else 30 * 60 if f.get('busy') else 6 * 3600 * min(4, f.get('n', 1))
            if NOW - f.get('last', 0) < wait or f.get('n', 0) >= 4 or f.get('nr', 0) >= 16: continue
        rank = 0 if want_redo or gid in (state.get('partials') or {}) else 1
        todo.append((rank, -(g.get('playedAt') or 0), -(g.get('week') or 0), gid, vl))

    def checks(g, pl):
        """What keeps a write-up from passing every check: one name on both teams, or a team with fewer than two players rated."""
        k = {}
        for p in pl: k.setdefault(pkey(p['n']), set()).add(p['s'])
        names = [f"{n} is listed on both teams" for n, sides in k.items() if len(sides) > 1]
        few = [nm(g[s]) for s in ('away', 'home') if sum(1 for p in pl if p['s'] == s) < 2]
        return {'names': names, 'few': few}

    def retouch():
        """Work that needs no video: write a recap that failed, and rewrite one the commissioner asked for after fixing ratings."""
        n = 0
        for gid, rec in done.items():
            if rec.get('ver') != VER or not rec.get('ok') or gid not in games: continue
            g, why = games[gid], None
            if not (rec.get('r') or {}).get('h') and rec.get('rwn', 0) < 6: why = 'the recap was never written'
            if rcq.get(gid, 0) > (rec.get('rw') or 0) * 1000: why = 'the commissioner asked for a new one from his ratings'
            if not why or n >= TEXT_PER_RUN: continue
            e = edit_of(g)
            pl = e['pl'] if isinstance(e.get('pl'), list) else (rec.get('r') or {}).get('pl') or []
            pl = [dict(p, n=fix_name(g[p['s']], p['n'])) for p in pl if isinstance(p, dict) and p.get('n') and p.get('s') in ('home', 'away')]
            n += 1
            try:
                r = write_text(g, make_ctx(g), nm, pl, notes_line(g), early(g), True, lambda t: fix_text([g['home'], g['away']], t))
            except Exception as x:
                rec['rwn'] = rec.get('rwn', 0) + 1
                if rec['rwn'] >= 3 and rcq.get(gid, 0) > (rec.get('rw') or 0) * 1000: rec['rw'] = int(NOW)   # stop retrying that request
                print(f'moments: {gid}: recap not rewritten ({str(x)[:150]})'); continue
            rec['r'] = {**(rec.get('r') or {}), **{k: r[k] for k in ('h', 'p', 'o', 'tn')}}
            if not (rec['r'].get('h')): rec['r'].pop('h', None)
            rec['rw'] = int(NOW); rec.pop('rwn', None)
            print(f'moments: {gid}: new recap ({why})')

    before = json.dumps(state, sort_keys=True)
    retouch()
    if not todo:
        # nothing to watch: only save when something changed, so an idle run doesn't commit anything
        if json.dumps(state, sort_keys=True) != before or not os.path.exists('ai.json'): save()
        print('moments: up to date'); return
    for r in MS.values():   # older results count for less, so the order follows how models are doing lately
        r['ok'] = round(r.get('ok', 0) * 0.9, 2); r['bad'] = round(r.get('bad', 0) * 0.9, 2)
    print('moments: model order:', ', '.join(ranked()))
    todo.sort()

    def do_game(gid, vl):
        """One game: watch it in 10-minute clips for the players who stood out (saved as it goes, so the next run picks up
        where this one stopped), then rate them and write the recap. Returns 'done', 'stop' (out of time/allowance, or it
        failed) or 'skip' (its video isn't ready)."""
        g = games[gid]
        lens = durations(vl)
        total = sum(lens.get(v) or 3 * 3600 for v in vl)
        parts = state.setdefault('partials', {})
        part = parts.get(gid) or {}
        if part.get('vids') != vl or redo.get(gid, 0) > part.get('t0', NOW) * 1000 or part.get('v') != VER:
            part = {'v': VER, 'vids': vl, 'clips': {}, 'pos': {}, 't0': int(NOW)}   # new or redone
        parts[gid] = part
        if q['sec'] >= DAILY_HOURS * 3600:
            print(f'moments: today\'s video allowance is used ({q["sec"] / 3600:.1f}h); waiting until midnight Pacific'); save(); return 'stop'
        ctx = make_ctx(g); ab_a, ab_h = abbrs(g)
        ask_video = ask_factory(part)
        rosters = '\n'.join(x for x in (roster_line(g, 'away'), roster_line(g, 'home')) if x)
        print(f"moments: {gid} — {nm(g['away'])} @ {nm(g['home'])} (week {g.get('week')}), {len(vl)} video(s), {total / 60:.0f} min")

        def read(out):
            got = []
            for x in (out.get('players') or [])[:30]:
                if not isinstance(x, dict): continue
                tm = str(x.get('team') or '').strip().upper()
                side = 'away' if tm == ab_a else 'home' if tm == ab_h else None
                n = rname(g[side], x.get('name'), gid) if side else None
                if not n: continue
                pos = str(x.get('pos') or '').strip().upper()
                ws = []
                for w in (x.get('plays') or [])[:6]:
                    if not isinstance(w, dict): continue
                    what = no_numbers(w.get('what'))
                    if what: ws.append({'good': w.get('good') is not False, 'big': bool(w.get('big')), 'what': clip_txt(what, 90)})
                if ws: got.append({'n': n, 's': side, 'pos': pos if pos in POSITIONS else '', 'w': ws})
            return got

        try:
            for vi, v in enumerate(vl):
                L = lens.get(v) or 3 * 3600
                pos = int(part['pos'].get(v, 0))
                while pos < L - 20:
                    if out_of_budget():
                        print(f'moments: stopping for now; {len(part["clips"])} clip(s) watched, continuing next run'); save(); return 'stop'
                    e = min(L, pos + CHUNK + 20)
                    t0 = time.time()
                    out = ask_video(f'https://www.youtube.com/watch?v={v}', pos, e, scan_prompt(ctx, ab_a, ab_h, pos, e, extra_for(g, vl, v), rosters, notes_line(g)), FPS)
                    got = read(out)
                    part['clips'][f'{v}@{pos}'] = got
                    q['sec'] += e - pos
                    print(f"  video {vi + 1}, {pos // 60}-{e // 60} min: {len(got)} player(s) in {time.time() - t0:.0f}s ({part.get('model')})")
                    pos = e if e >= L else e - 20
                    part['pos'][v] = pos if e < L else L
                    save(); time.sleep(6)
        except NotReady as x:
            f = fails.get(gid) or {}
            fails[gid] = {'n': f.get('n', 0), 'nr': f.get('nr', 0) + 1, 'last': int(NOW), 'err': f'YouTube video not ready: {str(x)[:200]}', 'notready': True}
            print(f'moments: {nm(g["away"])} @ {nm(g["home"])}: Google can\'t use its video yet ({str(x)[:120]}); trying again in 3 hours. Moving on.')
            save(); return 'skip'
        except Exception as x:
            f = fails.get(gid) or {}
            busy = str(x)[:3] in {str(c) for c in BUSY} or 'timed out' in str(x)
            fails[gid] = {'n': f.get('n', 0) + (0.5 if busy else 1), 'last': int(NOW), 'err': str(x)[:300], 'busy': busy}
            print('moments: failed:', str(x)[:300]); save(); return 'stop'

        # ---- merge the clips: one entry per player, plays add up (+1 good, +2 big; -1 bad, -2 big) ----
        P = {}
        for clip in part['clips'].values():
            for x in clip:
                k = (x['s'], pkey(x['n']))
                p = P.setdefault(k, {'n': x['n'], 's': x['s'], 'pos': {}, 'w': [], 'sc': 0})
                if len(x['n']) > len(p['n']): p['n'] = x['n']
                if x['pos']: p['pos'][x['pos']] = p['pos'].get(x['pos'], 0) + 1
                for w in x['w']:
                    if any(o['what'].lower() == w['what'].lower() for o in p['w']): continue   # the clips overlap by 20 seconds
                    p['w'].append(w); p['sc'] += (1 if w['good'] else -1) * (2 if w['big'] else 1)
        pl = []
        for side in ('away', 'home'):
            mine = sorted([p for p in P.values() if p['s'] == side], key=lambda p: (-p['sc'], -len(p['w'])))
            keep = mine[:5] + [p for p in mine[5:] if p['sc'] < 0][-2:]   # the best five, plus anyone who really hurt his team
            for p in keep:
                ps = max(p['pos'].items(), key=lambda kv: kv[1])[0] if p['pos'] else ''
                good = next((w['what'] for w in p['w'] if w['good'] == (p['sc'] >= 0)), p['w'][0]['what'])
                pl.append({'n': p['n'], 's': side, 'u': UNIT_OF.get(ps, 'O'), 'pos': ps or '?', 'g': max(1, min(10, round(6 + 0.7 * p['sc']))),
                           'd': good[:1].upper() + good[1:], 'w': p['w']})
        rec = {'ver': VER, 'vids': vl, 'at': int(NOW), 'model': part.get('model'), 'ok': 1}
        try:
            rec['r'] = write_text(g, ctx, nm, pl, notes_line(g), early(g), False, lambda t: fix_text([g['home'], g['away']], t))
            rec['rw'] = int(NOW)
        except Exception as x:
            print('moments: recap not written yet (tries again next run):', str(x)[:200])
            rec['r'] = {'v': 5, 'tn': {}}
        for p in pl: p.pop('w', None)
        pl.sort(key=lambda p: (p['s'] != 'away', -p['g']))
        rec['r']['pl'] = pl
        rec['chk'] = checks(g, pl)
        rec['clean'] = bool(rec['r'].get('h')) and not rec['chk']['names'] and not rec['chk']['few']
        done[gid] = rec
        parts.pop(gid, None); fails.pop(gid, None)
        save()
        c = rec['chk']
        print(f"moments: rated {len(pl)} player(s) for {gid}; " + ('passed every check' if rec['clean'] else 'needs a look before publishing: ' +
              '; '.join(c['names'] + [f"few players for {t}" for t in c['few']] + ([] if rec['r'].get('h') else ['no recap yet']))))
        return 'done'

    for _, _, _, gid, vl in todo:   # next game in line once one is done (or its video isn't ready), until time runs out
        if do_game(gid, vl) == 'stop' or out_of_budget(): break
    save()


if __name__ == '__main__':
    run()
