# Finds the scoring plays, turnovers and standout players in each game's broadcast with Google Gemini (Flash-Lite), for
# the game recaps, team pages, storylines and OEC 𝕏. Run by the "Game moments" workflow. Needs GEMINI_API_KEY.
#
# What it watches: this season's finished USER vs USER games with a linked broadcast (CPU games and past seasons skipped).
#
# How (version 8, "scoreboard first"):
# 1. Scan: the stream goes to Gemini in 10-minute clips, and the ONLY thing it does is read the score bug: every time a
#    score changes, it writes down both scores by team abbreviation (e.g. PUR 7, WYO 0), plus possible turnovers and the end
#    of the game. Reading numbers is far more reliable than describing plays.
# 2. The plays come from the math: the score changes must climb to the real final score. +7 is a TD and its extra point,
#    +3 a field goal, +1 an extra point that belongs to the TD before it, and so on. Misread scores are thrown out, and
#    stretches where points went missing are watched again closely.
# 3. Check every play: each score gets a 2-minute second look, told which team scored, to read who scored and how off the
#    on-screen graphics. A possible turnover is only listed if a close second look confirms it.
# 4. Players come only from those confirmed plays (TDs, interceptions, fumble recoveries, field goals), always on the team
#    that made the play.
# 5. Nothing shows on the site until the commissioner publishes it (or, if he turns on automatic publishing, until the
#    game passes every check: the scores add up to the final and every scoring play was confirmed).
# Stays inside Google's free limits (Flash-Lite, at most 7.5 hours of video a day). Database: reads only (the league doc
# and games changed since season.json was built); results go to moments.json and ai.json.
import json, os, re, sys, time, urllib.request, urllib.parse, urllib.error

NOW = time.time()
KEY = os.environ.get('GEMINI_API_KEY', '').strip()
# Flash-Lite only: it has been the most reliable model for this, and its free daily allowance is far bigger.
# Every model that might work, in our starting order of preference. Each run tries them best-first by how they've
# actually done lately (kept in moments.json), so one that's down or refusing quietly drops back and a working one
# moves up. Flash-Lite models first (big free allowance); regular Flash only as a last resort (about 20 requests a day).
CANDIDATES = list(dict.fromkeys(m for m in [os.environ.get('GEMINI_MODEL', '').strip(), 'gemini-flash-lite-latest', 'gemini-3.1-flash-lite',
                                            'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-flash-latest'] if m))
LAST_RESORT = {'gemini-flash-latest'}
# Request settings, best first. A model that rejects one ("invalid argument") gets the next; the one that worked is remembered.
# (resolution, no-thinking, frame rate setting). Even the plainest keeps a frame every 2 seconds, so a 20-minute piece
# stays under the free per-minute token limit.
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
VER = 8                  # records from older versions aren't shown on the site any more; every game gets redone
DAILY_HOURS = float(os.environ.get('MOMENTS_DAILY_HOURS') or 7.5)   # Google's free YouTube allowance is 8 hours a day
CHUNK = 10 * 60          # 10-minute clips for the scoreboard scan; fixed size (a slow one goes to another model)
FPS = 0.5                # one frame every 2 seconds: result banners stay up longer than that
RUN_BUDGET = 20 * 60     # stop starting new pieces after this long; the next run picks up where this one left off
REQ_TIMEOUT = 420        # a piece can take Gemini a few minutes; past 7, another model gets it
MAX_RESCANS = 8          # close second looks (6-minute windows) at stretches where a score went missing
RESCAN_MAX = 6 * 60      # longest stretch watched again in one go
START = time.time()
MAX_MOMENTS = 16
KINDS = {'td': '🏈', 'fg': '🥅', 'miss': '❌', 'safety': '🛡️', 'turnover': '🔄', 'big': '💥', 'stop': '🧱', 'twopt': '✌️', 'final': '🏁', 'other': '⭐'}
PTS = {'td': 6, 'fg': 3, 'safety': 2}
KEEP = {'td', 'fg', 'safety', 'twopt', 'turnover', 'final'}   # the only plays listed: scores, turnovers and the end of the game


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
    """Redo requests and name fixes live on the league doc (1 read)."""
    api, pid = fb()
    if not api: return {}
    try:
        d = http(f'https://firestore.googleapis.com/v1/projects/{pid}/databases/(default)/documents/meta/league?key={api}'
                 '&mask.fieldPaths=momRedo&mask.fieldPaths=pnames&mask.fieldPaths=season', timeout=30)
        F = {k: fval(v) for k, v in (d.get('fields') or {}).items()}
        return {'momRedo': {k: int(v or 0) for k, v in (F.get('momRedo') or {}).items()}, 'pnames': F.get('pnames') or {}, 'season': F.get('season')}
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


NAME_RULES = ("NAMES: write players as first initial + last name, exactly like the game's on-screen graphics: \"J. Williams\". "
              "Only use a name you can clearly read on screen. If the graphic isn't clear, use null; a blank is much better than a wrong name. This is a video game "
              "dynasty several seasons in: the rosters are made-up players, NOT the real-life players at these schools.")
LEGAL = {1, 2, 3, 6, 7, 8}       # what one scoring play (with its try) can add to a team's score


def secs(v):
    """'4:12' / '1:04:12' / 252 -> seconds."""
    if v is None: return None
    if isinstance(v, (int, float)): return int(v)
    m = re.match(r'^\s*(?:(\d+):)?(\d{1,3}):(\d{2})\s*$', str(v))
    if m: return int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60 + int(m.group(3))
    try: return int(float(v))
    except Exception: return None


def at(rel, start, end, part_len):
    """A time Gemini gave (MM:SS into the clip) -> seconds into the stream, or None."""
    rel = secs(rel)
    if rel is None: return None
    clip = end - start
    t = start + rel if rel <= clip + 30 else rel if start <= rel <= end + 30 else None
    return t if t is not None and 0 <= t <= part_len + 30 else None


def num(v):
    try: return int(str(v).strip())
    except Exception: return None


def clock(v):
    return str(v)[:6] if secs(v) is not None else None


# ---------------- prompts ----------------
def scan_prompt(ctx, ab_a, ab_h, start, end, extra):
    return f"""This is a {round((end - start) / 60)}-minute clip of a livestream of a College Football 27 video game. The clip starts at 00:00.
{ctx}
{extra}
Your ONLY job is to READ THE SCOREBOARD: the score bug on screen that shows {ab_a} and {ab_h}.
1. Every time either team's score on the scoreboard changes, report when (MM:SS into this clip) and both scores exactly as shown.
   A touchdown usually changes the score twice (+6, then +1 for the extra point or +2 for a two-point try): report each change.
2. Possible turnovers: when the ball changes hands on an interception, a fumble the other team recovers, or a turnover on downs,
   report when and which team GOT the ball.
3. Missed or blocked field goals: report when and which team KICKED it.
4. The end of the game (the final whistle or final score screen) if it's in this clip. Not the end of a quarter or half.
Ignore replays, highlight packages, menus and other games. If you can't read the score clearly, skip that moment; never guess.
Reply with JSON only:
{{"scores": [{{"time": "MM:SS", "q": <quarter on the scoreboard 1-4, 5 for OT, or null>, "clock": "<game clock or null>", "{ab_a}": <number>, "{ab_h}": <number>}}],
"turnovers": [{{"time": "MM:SS", "q": <quarter or null>, "clock": "<game clock or null>", "got_ball": "{ab_a}|{ab_h}", "how": "interception|fumble|downs"}}],
"missed_kicks": [{{"time": "MM:SS", "q": <quarter or null>, "clock": "<game clock or null>", "kicked_by": "{ab_a}|{ab_h}", "how": "missed|blocked"}}],
"end": {{"time": "MM:SS"}} or null}}
If the score never changes in this clip, reply {{"scores": [], "turnovers": [], "missed_kicks": [], "end": null}} (plus anything else above you see)."""


def score_check_prompt(ctx, ab_a, ab_h, start, end, extra, who, before, after):
    return scan_prompt(ctx, ab_a, ab_h, start, end, extra) + f"""
Look closely: somewhere in this clip {who}'s score should go from {before} to {after}. Report those scoreboard changes."""


def verify_prompt(ctx, team, ab, kind, before, after, n, roster=''):
    what = {'td': 'a touchdown', 'fg': 'a field goal', 'safety': 'a safety'}[kind]
    return f"""This is a {n}-second clip of a livestream of a College Football 27 video game. The clip starts at 00:00.
{ctx}
In this clip, {team} ({ab}) scores {what}: the scoreboard goes from {before} to {after}.
Find that play (the live play, not a replay) and read the on-screen graphics to say who did it.
{NAME_RULES}
{roster}
Reply with JSON only:
{{"found": true, "time": "<MM:SS into this clip when the play ended>", "how": "run|pass|kick return|punt return|interception return|fumble return|field goal|safety|other",
"scorer": "<F. Last of the {team} player who scored (ball carrier, receiver or kicker), or null>", "passer": "<F. Last of the {team} passer if it was a pass, else null>",
"yards": <yards on the play, or null>}}
On a pass, the passer and the receiver are always two DIFFERENT players: the passer threw it, the scorer caught it.
If you can't find the play, reply {{"found": false}}."""


def verify_to_prompt(ctx, team, ab, other, n, roster=''):
    return f"""This is a {n}-second clip of a livestream of a College Football 27 video game. The clip starts at 00:00.
{ctx}
Question: does {team} ({ab}) take the ball away from {other} in this clip, by an interception, a fumble recovery or a turnover on downs?
Only count the live play (not a replay), and only if you clearly see the ball change hands. Punts and kickoffs don't count.
{NAME_RULES}
{roster}
Reply with JSON only:
{{"happened": true, "time": "<MM:SS into this clip>", "how": "interception|fumble|downs", "by": "<F. Last of the {team} player who intercepted or recovered it, or null>",
"lost_by": "<F. Last of the {other} player who threw it or fumbled, or null>"}}
If it didn't clearly happen, reply {{"happened": false}}."""


def verify_miss_prompt(ctx, team, ab, n, roster=''):
    return f"""This is a {n}-second clip of a livestream of a College Football 27 video game. The clip starts at 00:00.
{ctx}
Question: does {team} ({ab}) MISS a field goal attempt in this clip (wide, short, off the upright) or have one BLOCKED?
Only count the live kick (not a replay), and only if you clearly see it fail. A made kick, an extra point or a punt doesn't count.
{NAME_RULES}
{roster}
Reply with JSON only:
{{"happened": true, "time": "<MM:SS into this clip>", "how": "missed|blocked", "kicker": "<F. Last of the {team} kicker, or null>", "yards": <length of the attempt, or null>}}
If it didn't clearly happen, reply {{"happened": false}}."""


# ---------------- turning scoreboard readings into plays ----------------
def combine(states, mode):
    """Restarted games (the league restarts after a disconnect and adds both parts for the final): the scoreboard starts
    over at 0-0. Believed only when the game notes say so ('notes') or at the start of a new part of a multi-part stream
    ('parts'). Returns the readings with 'A'/'H' = running game score and 'rs' = which restart they belong to."""
    base, last, seg, vi = [0, 0], (0, 0), 0, None
    out = []
    for s in sorted(states, key=lambda s: (s['vi'], s['t'])):
        new_part = vi is not None and s['vi'] != vi
        vi = s['vi']
        a, h = s['a'], s['h']
        drop = (a < last[0] or h < last[1]) and a + h <= last[0] + last[1] - 3 and a + h <= 8
        if drop and (mode == 'notes' or (mode == 'parts' and new_part)):
            base = [base[0] + last[0], base[1] + last[1]]; seg += 1
        if (a >= last[0] and h >= last[1]) or (seg and a + h <= 8): last = (a, h)
        out.append(dict(s, A=base[0] + a, H=base[1] + h, rs=seg))
    return out


def best_chain(states, fa, fh):
    """The most believable run of scoreboard readings: scores only go up, never past the final, and each step is what
    one scoring play adds (a misread reading breaks that, so it gets left out). Ends at the final score if it can."""
    S = [s for s in states if s['A'] <= fa and s['H'] <= fh]
    pen = lambda p, s: sum(0.6 for d in (s['A'] - p[0], s['H'] - p[1]) if d and d not in LEGAL) + (0.3 if s['A'] > p[0] and s['H'] > p[1] else 0)
    dp, prv = [], []
    for i, s in enumerate(S):
        if s['A'] == 0 and s['H'] == 0: dp.append(-1e9); prv.append(None); continue
        best, bj = 1 - pen((0, 0), s), None
        for j in range(i):
            p = S[j]
            if dp[j] > -1e8 and p['A'] <= s['A'] and p['H'] <= s['H'] and (p['A'], p['H']) != (s['A'], s['H']):
                v = dp[j] + 1 - pen((p['A'], p['H']), s)
                if v > best: best, bj = v, j
        dp.append(best); prv.append(bj)
    if not S or max(dp, default=-1e9) < -1e8: return []
    end = max(range(len(S)), key=lambda i: dp[i] + (2 if (S[i]['A'], S[i]['H']) == (fa, fh) else 0) + 0.01 * (S[i]['A'] + S[i]['H']))
    chain, i = [], end
    while i is not None: chain.append(S[i]); i = prv[i]
    return chain[::-1]


def plays_from(chain):
    """Score changes -> scoring plays. Extra points and two-point tries join the touchdown before them. Returns (plays,
    gaps): a gap is a jump that isn't one scoring play (something was missed), to be watched again."""
    plays, gaps, prev = [], [], {'A': 0, 'H': 0, 't': 0, 'vi': chain[0]['vi'] if chain else 0, 'v': chain[0]['v'] if chain else None}
    last_td = {}
    for s in chain:
        both = s['A'] > prev['A'] and s['H'] > prev['H']
        for side, key in (('away', 'A'), ('home', 'H')):
            d = s[key] - prev[key]
            if d <= 0: continue
            td = last_td.get(side)
            fresh_td = td and not td.get('try') and td['vi'] == s['vi'] and s['t'] - td['t'] < 300
            sc = f"{s['A']}-{s['H']}"
            if d == 1 and fresh_td: td['try'] = 'xp'; td['sc'] = sc; continue
            if d == 2 and fresh_td: td['try'] = '2pt'; td['sc'] = sc; continue
            off = s[key] - s[key.lower()]   # earlier parts of a restarted game, which aren't on this scoreboard
            base = dict(v=s['v'], vi=s['vi'], t=s['t'], q=s.get('q'), c=s.get('c'), s=side, sc=sc, rs=s.get('rs', 0),
                        before=max(0, prev[key] - off), after=s[key.lower()])
            if d in (6, 7, 8):
                p = dict(base, k='td', **({'try': 'xp'} if d == 7 else {'try': '2pt'} if d == 8 else {}))
                plays.append(p); last_td[side] = p
            elif d == 3: plays.append(dict(base, k='fg'))
            elif d == 2: plays.append(dict(base, k='safety'))
            else:   # 1 with no touchdown before it, or a jump that's more than one play: something was missed here
                gaps.append({'side': side, 'v': s['v'], 'vi': s['vi'], 'a': prev['t'] if prev['vi'] == s['vi'] else 0, 'b': s['t'] + 15,
                             'before': prev[key], 'after': s[key], 'fwd': prev['vi'] != s['vi']})
        if both: gaps.append({'side': 'both', 'v': s['v'], 'vi': s['vi'], 'a': prev['t'] if prev['vi'] == s['vi'] else 0, 'b': s['t'] + 15,
                              'before': f"{prev['A']}-{prev['H']}", 'after': f"{s['A']}-{s['H']}", 'fwd': prev['vi'] != s['vi']})
        prev = s
    # A touchdown whose extra point / two-point try never showed up on the scoreboard (and the game went on): it failed.
    end_t = {}
    for s in chain: end_t[s['vi']] = max(end_t.get(s['vi'], 0), s['t'])
    for p in plays:
        if p['k'] == 'td' and not p.get('try') and end_t.get(p['vi'], 0) > p['t'] + 120: p['try'] = 'fail'
    return plays, gaps


# ---------------- the run ----------------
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
    redo, PN = LD.get('momRedo', {}), LD.get('pnames', {})
    MS.clear(); MS.update(state.get('models') or {})
    for r in MS.values():   # older results count for less, so the order follows how models are doing lately
        r['ok'] = round(r.get('ok', 0) * 0.9, 2); r['bad'] = round(r.get('bad', 0) * 0.9, 2)
    state['models'] = MS
    print('moments: model order:', ', '.join(ranked()))
    state.pop('size', None)
    if state.get('ver') != VER:
        state['ver'] = VER; fails.clear(); state['partials'] = {}

    def save():
        json.dump(state, open('moments.json', 'w'), separators=(',', ':'))
        # ai.json: just what the site shows, so phones download as little as possible. 'clean' = passed every check.
        pub = {gid: {'at': r['at'], 'clean': bool(r.get('clean')), 'chk': r.get('chk') or {}, 'm': r.get('m') or [], **({'r': r['r']} if r.get('r') else {})}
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

    nm = lambda tid: teams.get(tid, {}).get('name') or tid.replace('-', ' ').title()

    def roster(tid, skip=None):
        """Players confirmed for a team this season: from games the commissioner published or edited (trusted), with how
        often each showed up. {name: (pos, count)}"""
        out = {}
        for og in games.values():
            if og['id'] == skip or og.get('season') != cur or tid not in (og.get('home'), og.get('away')): continue
            side_of = 'home' if og['home'] == tid else 'away'
            edit = (og.get('aiEdit') or {}).get('pl')
            rec = done.get(og['id']) or {}
            pls = edit if isinstance(edit, list) else ((rec.get('r') or {}).get('pl') or []) if og.get('aiOk') is True else []
            for p in pls:
                if isinstance(p, dict) and p.get('s') == side_of and p.get('n'):
                    n = fix_name(tid, p['n']); pos, c = out.get(n, (p.get('pos') or '?', 0)); out[n] = (pos if pos != '?' else p.get('pos') or '?', c + 1)
        return out

    def roster_line(g, side):
        R = roster(g[side], g['id'])
        if not R: return ''
        names = sorted(R.items(), key=lambda kv: -kv[1][1])[:30]
        return f"{nm(g[side])} players already confirmed this season (use these exact spellings if it's one of them): " + ', '.join(f"{n} ({ps})" if ps and ps != '?' else n for n, (ps, c) in names)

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

    def abbrs(g):
        a = str(teams.get(g['away'], {}).get('abbr') or '').strip().upper() or 'AWAY'
        h = str(teams.get(g['home'], {}).get('abbr') or '').strip().upper() or 'HOME'
        return (a, h) if a != h else ('AWAY', 'HOME')

    def make_ctx(g):
        ab_a, ab_h = abbrs(g)
        kind = {'ccg': ' This was the league championship game.', 'bowl': ' This was a postseason bowl game.'}.get(g.get('type'), '')
        return (f"The game: Week {g.get('week')}, {nm(g['away'])} ({ab_a} on the scoreboard, coached by {coach(g, 'away')}) at "
                f"{nm(g['home'])} ({ab_h}, coached by {coach(g, 'home')}){' (neutral site)' if g.get('neutral') else ''}. "
                f"Final score: {ab_a} {g['awayScore']}, {ab_h} {g['homeScore']}.{kind}")

    EARLY = re.compile(r"\b(called|call(ed)? (it|the game)|lag(ged|s)?|disconnect(ed|s)?|dc'?d|ended early|cut short|quit|rage ?quit|mercy|didn'?t finish|unfinished)\b", re.I)
    RESTART = re.compile(r"\b(restart(ed)?|started (it )?over|replay(ed)?|added (up|together)|combined|both halves|both parts)\b", re.I)
    early = lambda g: bool(EARLY.search(str(g.get('gameNotes') or ''))) and not RESTART.search(str(g.get('gameNotes') or ''))

    def extra_for(g, vl, v):
        x = []
        if len(vl) > 1: x.append(f'This game was streamed in {len(vl)} parts because of a disconnect; this is part {vl.index(v) + 1}. '
                                 'The score may carry over or start again from 0-0. Report the scoreboard exactly as shown.')
        if RESTART.search(str(g.get('gameNotes') or '')): x.append('Per the league, this game was restarted after a disconnect: the scoreboard starts over at 0-0 in the restarted part.')
        if early(g): x.append('This game ended early (it was called): the stream may stop before the recorded final score.')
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
    if not todo:
        print('moments: up to date'); save(); return
    todo.sort()

    def do_game(gid, vl):
        """One game, in stages (scan -> check -> confirm -> write up), saved as it goes so the next run picks up where this
        one stopped. Returns 'done', 'stop' (out of time/allowance, or it failed) or 'skip' (its video isn't ready)."""
        g = games[gid]
        lens = durations(vl)
        total = sum(lens.get(v) or 3 * 3600 for v in vl)
        parts = state.setdefault('partials', {})
        part = parts.get(gid) or {}
        if part.get('vids') != vl: part = {'vids': vl, 'scan': {}, 'pos': {}, 'extra': [], 'rescans': 0, 'stage': 'scan'}
        parts[gid] = part
        if q['sec'] >= DAILY_HOURS * 3600:
            print(f'moments: today\'s video allowance is used ({q["sec"] / 3600:.1f}h); waiting until midnight Pacific'); save(); return 'stop'
        ctx = make_ctx(g); ab_a, ab_h = abbrs(g)
        fa, fh = int(g['awayScore']), int(g['homeScore'])
        mode = 'notes' if RESTART.search(str(g.get('gameNotes') or '')) else 'parts' if len(vl) > 1 else None
        ask_video = ask_factory(part)
        print(f"moments: {gid} — {nm(g['away'])} @ {nm(g['home'])} (week {g.get('week')}, final {ab_a} {fa}-{ab_h} {fh}), {len(vl)} video(s), {total / 60:.0f} min, stage: {part['stage']}")

        def read_scan(out, v, vi, s, e, L):
            st, to, en = [], [], []
            for x in (out.get('missed_kicks') or []):
                if not isinstance(x, dict): continue
                t = at(x.get('time'), s, e, L); kb = str(x.get('kicked_by') or '').strip().upper()
                side = 'away' if kb == ab_a else 'home' if kb == ab_h else None
                if t is None or not side: continue
                to.append({'v': v, 'vi': vi, 't': t, 'kick': side, 'how': 'blocked' if 'block' in str(x.get('how') or '').lower() else 'missed', 'q': x.get('q') if isinstance(x.get('q'), int) else None, 'c': clock(x.get('clock'))})
            for x in (out.get('scores') or []):
                if not isinstance(x, dict): continue
                t = at(x.get('time'), s, e, L); a, h = num(x.get(ab_a)), num(x.get(ab_h))
                if t is None or a is None or h is None or a < 0 or h < 0 or a > 120 or h > 120: continue
                st.append({'v': v, 'vi': vi, 't': t, 'a': a, 'h': h, 'q': x.get('q') if isinstance(x.get('q'), int) and 1 <= x['q'] <= 9 else None, 'c': clock(x.get('clock'))})
            for x in (out.get('turnovers') or []):
                if not isinstance(x, dict): continue
                t = at(x.get('time'), s, e, L); gb = str(x.get('got_ball') or '').strip().upper()
                side = 'away' if gb == ab_a else 'home' if gb == ab_h else None
                if t is None or not side: continue
                to.append({'v': v, 'vi': vi, 't': t, 'got': side, 'how': str(x.get('how') or '')[:12], 'q': x.get('q') if isinstance(x.get('q'), int) else None, 'c': clock(x.get('clock'))})
            if isinstance(out.get('end'), dict):
                t = at(out['end'].get('time'), s, e, L)
                if t is not None: en.append({'v': v, 'vi': vi, 't': t})
            return st, to, en

        try:
            # ---- 1. scan: read the scoreboard, 10 minutes at a time ----
            if part['stage'] == 'scan':
                for vi, v in enumerate(vl):
                    L = lens.get(v) or 3 * 3600
                    pos = int(part['pos'].get(v, 0))
                    while pos < L - 20:
                        if out_of_budget():
                            print(f'moments: stopping for now; {len(part["scan"])} clip(s) read, continuing next run'); save(); return 'stop'
                        e = min(L, pos + CHUNK + 30)
                        t0 = time.time()
                        out = ask_video(f'https://www.youtube.com/watch?v={v}', pos, e, scan_prompt(ctx, ab_a, ab_h, pos, e, extra_for(g, vl, v)), FPS)
                        st, to, en = read_scan(out, v, vi, pos, e, L)
                        part['scan'][f'{v}@{pos}'] = {'st': st, 'to': to, 'en': en}
                        q['sec'] += e - pos
                        print(f'  video {vi + 1}, {pos // 60}-{e // 60} min: {len(st)} score change(s), {len(to)} possible turnover(s) in {time.time() - t0:.0f}s ({part.get("model")})')
                        pos = e if e >= L else e - 30
                        part['pos'][v] = pos if e < L else L
                        save(); time.sleep(6)
                part['stage'] = 'check'; save()

            def readings():
                return [s for c in part['scan'].values() for s in c['st']] + part['extra']

            # ---- 2. check: the score changes must climb to the final; watch again where points went missing ----
            if part['stage'] == 'check':
                while True:
                    chain = best_chain(combine(readings(), mode), fa, fh)
                    plays, gaps = plays_from(chain)
                    last = chain[-1] if chain else {'A': 0, 'H': 0, 't': 0, 'vi': len(vl) - 1, 'v': vl[-1]}
                    if not early(g):
                        for side, key, fin in (('away', 'A', fa), ('home', 'H', fh)):
                            if fin - last[key] >= 1:
                                gaps.append({'side': side, 'v': last['v'], 'vi': last['vi'], 'a': last['t'], 'b': (lens.get(last['v']) or last['t'] + 900), 'before': last[key], 'after': fin, 'fwd': True})
                    gaps = [gp for gp in gaps if f"{gp['v']}@{gp['a']}-{gp['b']}" not in part.setdefault('looked', [])]
                    if not gaps or part['rescans'] >= MAX_RESCANS or out_of_budget(): break
                    gp = gaps[0]; part['looked'].append(f"{gp['v']}@{gp['a']}-{gp['b']}")
                    L = lens.get(gp['v']) or 3 * 3600
                    a0, b0 = max(0, int(gp['a'])), min(int(gp['b']), L)
                    who = nm(g[gp['side']]) if gp['side'] in ('away', 'home') else 'either team'
                    print(f"  score check: {who} went {gp['before']} → {gp['after']} with a step that isn't one scoring play; watching {a0 // 60}-{b0 // 60} min again")
                    b = min(b0, a0 + RESCAN_MAX) if gp.get('fwd') else b0
                    while b > a0 and part['rescans'] < MAX_RESCANS and not out_of_budget():
                        a = max(a0, b - RESCAN_MAX)
                        part['rescans'] += 1
                        out = ask_video(f"https://www.youtube.com/watch?v={gp['v']}", a, b, score_check_prompt(ctx, ab_a, ab_h, a, b, extra_for(g, vl, gp['v']), who, gp['before'], gp['after']), 1)
                        st, _, _ = read_scan(out, gp['v'], gp['vi'], a, b, L)
                        part['extra'] += st; q['sec'] += b - a
                        print(f'    {a // 60}-{b // 60} min: {len(st)} score change(s)')
                        save()
                        _, still = plays_from(best_chain(combine(readings(), mode), fa, fh))
                        if not any(x['side'] == gp['side'] and x['vi'] == gp['vi'] and x['a'] <= b and x['b'] >= a for x in still): break   # gap filled
                        if gp.get('fwd'):
                            if b >= b0: break
                            b = min(b0, b + RESCAN_MAX - 20)
                        else:
                            if a <= a0: break
                            b = a + 20
                chain = best_chain(combine(readings(), mode), fa, fh)
                plays, gaps = plays_from(chain)
                last = chain[-1] if chain else {'A': 0, 'H': 0}
                # turnovers: one candidate per team per minute
                tos, mks = [], []
                for c in sorted([x for c in part['scan'].values() for x in c['to']], key=lambda x: (x['vi'], x['t'])):
                    if c.get('kick'):
                        if not any(o['kick'] == c['kick'] and o['vi'] == c['vi'] and abs(o['t'] - c['t']) < 60 for o in mks): mks.append(c)
                    elif not any(o['got'] == c['got'] and o['vi'] == c['vi'] and abs(o['t'] - c['t']) < 60 for o in tos): tos.append(c)
                part['mks'] = [dict(c, k='miss') for c in mks][:8]
                ends = sorted([x for c in part['scan'].values() for x in c['en']], key=lambda x: (x['vi'], x['t']))
                part['plays'] = plays
                part['tos'] = [dict(c, k='turnover') for c in tos][:12]
                part['end'] = ends[-1] if ends else None
                part['probs'] = ([f"scores reached {last['A']}-{last['H']}, final {fa}-{fh}"] if (last['A'], last['H']) != (fa, fh) and not early(g) else []) + \
                                ([f'{len(gaps)} step(s) that aren\'t one scoring play'] if gaps else [])
                part['stage'] = 'confirm'; save()
                print(f"  {len(plays)} scoring play(s) from the scoreboard, {len(part['tos'])} possible turnover(s), {len(part['mks'])} possible missed kick(s){'; ' + '; '.join(part['probs']) if part['probs'] else ''}")

            # ---- 3. confirm each play with a close second look (who did it; did a turnover really happen) ----
            if part['stage'] == 'confirm':
                for p in part['plays'] + part['tos'] + part.setdefault('mks', []):
                    if 'ok' in p: continue
                    if out_of_budget():
                        print('moments: stopping for now; confirming plays continues next run'); save(); return 'stop'
                    L = lens.get(p['v']) or 3 * 3600
                    side_ = p['got'] if p['k'] == 'turnover' else p['kick'] if p['k'] == 'miss' else p['s']
                    team, ab = nm(g[side_]), (ab_a if side_ == 'away' else ab_h)
                    if p['k'] == 'miss':
                        a, b = max(0, p['t'] - 60), min(L, p['t'] + 30)
                        out = ask_video(f"https://www.youtube.com/watch?v={p['v']}", a, b, verify_miss_prompt(ctx, team, ab, b - a, roster_line(g, side_)), 1)
                        p['ok'] = bool(out.get('happened'))
                        if p['ok']:
                            t = at(out.get('time'), a, b, L); p['t'] = t if t is not None else p['t']
                            p['how'] = 'blocked' if 'block' in str(out.get('how') or '').lower() else 'missed'
                            p['kicker'] = snap(g[p['kick']], fix_name(g[p['kick']], fl(out.get('kicker'))), gid) if out.get('kicker') else None
                            p['y'] = num(out.get('yards'))
                    elif p['k'] == 'turnover':
                        a, b = max(0, p['t'] - 60), min(L, p['t'] + 30)
                        other = nm(g['home' if p['got'] == 'away' else 'away'])
                        out = ask_video(f"https://www.youtube.com/watch?v={p['v']}", a, b, verify_to_prompt(ctx, team, ab, other, b - a, roster_line(g, side_)), 1)
                        p['ok'] = bool(out.get('happened')) and str(out.get('how') or '').lower() in ('interception', 'fumble', 'downs')
                        if p['ok']:
                            p['how'] = str(out['how']).lower(); t = at(out.get('time'), a, b, L); p['t'] = t if t is not None else p['t']
                            p['by'] = snap(g[p['got']], fix_name(g[p['got']], fl(out.get('by'))), gid) if out.get('by') else None
                            p['lost_by'] = snap(g['home' if p['got'] == 'away' else 'away'], fix_name(g['home' if p['got'] == 'away' else 'away'], fl(out.get('lost_by'))), gid) if out.get('lost_by') else None
                    else:
                        a, b = max(0, p['t'] - 120), min(L, p['t'] + 15)
                        before = f"{ab} {p['before']}" ; after = f"{ab} {p['after']}"
                        out = ask_video(f"https://www.youtube.com/watch?v={p['v']}", a, b, verify_prompt(ctx, team, ab, p['k'], before, after, b - a, roster_line(g, side_)), 1)
                        p['ok'] = bool(out.get('found'))
                        if p['ok']:
                            t = at(out.get('time'), a, b, L); p['t'] = t if t is not None else p['t']
                            p['how'] = str(out.get('how') or '')[:20].lower()
                            p['scorer'] = snap(g[p['s']], fix_name(g[p['s']], fl(out.get('scorer'))), gid) if out.get('scorer') else None
                            p['passer'] = snap(g[p['s']], fix_name(g[p['s']], fl(out.get('passer'))), gid) if out.get('passer') and 'pass' in p['how'] else None
                            p['y'] = num(out.get('yards'))
                            if p['passer'] and p.get('scorer') and pkey(p['passer']) == pkey(p['scorer']):
                                # A player can't throw a touchdown to himself: keep the passer, leave the catch unnamed, and flag it.
                                print(f"    passer and receiver came back as the same player ({p['passer']}); keeping the TD pass, receiver left blank")
                                p['scorer'], p['iffy'] = None, True
                    q['sec'] += b - a
                    print(f"  confirm {p['k']} ({team}) at {p['t'] // 60}:{p['t'] % 60:02d}: {'yes' if p['ok'] else 'not confirmed'}{(' — ' + str(p.get('scorer') or p.get('by') or p.get('kicker') or '')) if p['ok'] else ''}")
                    save(); time.sleep(3)
                part['stage'] = 'write'; save()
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

        # ---- 4. write it up: plays, players and the recap, only from what was confirmed ----
        m, P = [], {}
        def credit(side, name, what, unit, pos, pts):
            if not name: return
            x = P.setdefault((side, name), {'n': name, 's': side, 'u': unit, 'pos': pos, 'did': {}, 'pts': 0})
            x['did'][what] = x['did'].get(what, 0) + 1; x['pts'] += pts
        for p in part['plays']:
            team = nm(g[p['s']]); y = f"{p['y']}-yd " if p.get('y') else ''
            if p['k'] == 'td':
                how = p.get('how') or ''
                if p.get('ok') and p.get('passer') and not p.get('scorer') and 'pass' in how:
                    x = f"{p['passer']} {y}TD pass"; credit(p['s'], p['passer'], 'TD pass', 'O', 'QB', 1.5)
                elif p.get('ok') and p.get('scorer') and 'pass' in how:
                    x = f"{p['passer']} {y}TD pass to {p['scorer']}" if p.get('passer') else f"{p['scorer']} {y}TD catch"
                    credit(p['s'], p.get('passer'), 'TD pass', 'O', 'QB', 1.5); credit(p['s'], p['scorer'], 'TD catch', 'O', '?', 1.5)
                elif p.get('ok') and p.get('scorer') and 'return' in how:
                    x = f"{p['scorer']} {y}{how.replace('return', '').strip() or 'return'} return TD"
                    credit(p['s'], p['scorer'], 'return TD', 'D' if ('interception' in how or 'fumble' in how) else 'ST', '?', 2)
                elif p.get('ok') and p.get('scorer'):
                    x = f"{p['scorer']} {y}TD run"; credit(p['s'], p['scorer'], 'TD run', 'O', '?', 1.5)
                else: x = f'{team} touchdown'
                x += ' (two-point try good)' if p.get('try') == '2pt' else ' (try no good)' if p.get('try') == 'fail' else ''
            elif p['k'] == 'fg':
                x = f"{p['scorer']} {y}field goal" if p.get('ok') and p.get('scorer') else f'{team} field goal'
                if p.get('ok'): credit(p['s'], p.get('scorer'), 'FG', 'ST', 'K', 0.5)
            else: x = f'{team} safety'
            m.append({'v': p['v'], 't': max(0, p['t'] - 5), 'k': p['k'], 's': p['s'], 'q': p.get('q'), 'c': p.get('c'), 'sc': p['sc'], 'x': x[:110],
                      'w': [n for n in (p.get('scorer'), p.get('passer')) if n], **({'rs': p['rs']} if p.get('rs') else {}), 'vi': p['vi'], 'ok': bool(p.get('ok') and p.get('scorer') and not p.get('iffy'))})
        for p in part['tos']:
            if not p.get('ok'): continue
            team = nm(g[p['got']])
            x = {'interception': f"{p.get('by') or team} interception" + (f" off {p['lost_by']}" if p.get('lost_by') else ''),
                 'fumble': f"{p.get('by') or team} fumble recovery" + (f" ({p['lost_by']} fumble)" if p.get('lost_by') else ''),
                 'downs': f'{team} stop on downs'}[p['how']]
            if p['how'] != 'downs': credit(p['got'], p.get('by'), 'INT' if p['how'] == 'interception' else 'fumble recovery', 'D', '?', 2 if p['how'] == 'interception' else 1.5)
            m.append({'v': p['v'], 't': max(0, p['t'] - 5), 'k': 'turnover', 's': p['got'], 'q': p.get('q'), 'c': p.get('c'), 'sc': None, 'x': x[:110], 'w': [n for n in (p.get('by'),) if n], 'vi': p['vi'], 'ok': True})
        for p in part.get('mks', []):
            if not p.get('ok'): continue
            team = nm(g[p['kick']]); y = f"{p['y']}-yd " if p.get('y') else ''
            x = f"{p.get('kicker') or team} {y}field goal {'blocked' if p['how'] == 'blocked' else 'no good'}"
            m.append({'v': p['v'], 't': max(0, p['t'] - 5), 'k': 'miss', 's': p['kick'], 'q': p.get('q'), 'c': p.get('c'), 'sc': None, 'x': x[:110], 'w': [n for n in (p.get('kicker'),) if n], 'vi': p['vi'], 'ok': True})
        m.sort(key=lambda x: (x['vi'], x['t']))
        # score at turnovers and missed kicks: the last score before them
        cur_sc = '0-0'
        for x in m:
            if x.get('sc'): cur_sc = x['sc']
            elif x['k'] in ('turnover', 'miss'): x['sc'] = cur_sc
        if part.get('end') and (part['end']['vi'], part['end']['t']) >= max(((x['vi'], x['t']) for x in m), default=(0, 0)):
            w, ws, ls = (g['home'], fh, fa) if fh > fa else (g['away'], fa, fh)
            m.append({'v': part['end']['v'], 't': max(0, part['end']['t'] - 5), 'k': 'final', 's': None, 'q': None, 'c': None, 'sc': f'{fa}-{fh}', 'x': f'Final: {nm(w)} {ws}-{ls}', 'w': [], 'vi': part['end']['vi'], 'ok': True})
        for x in m: x.pop('vi', None)
        pl = []
        for (side, n), x in P.items():
            PL = {'TD pass': 'TD passes', 'TD catch': 'TD catches', 'TD run': 'TD runs', 'return TD': 'return TDs', 'FG': 'FGs', 'INT': 'INTs', 'fumble recovery': 'fumble recoveries'}
            did = ', '.join(f"{c} {PL.get(w, w) if c > 1 else w}" for w, c in x['did'].items())
            pl.append({'n': n, 's': side, 'u': x['u'], 'pos': x['pos'], 'l': did, 'g': min(10, round(5 + x['pts']))})
        pl.sort(key=lambda p: -p['g'])
        scoring = [x for x in m if x['k'] in ('td', 'fg', 'safety')]
        # Scouting notes for each team, built only from the confirmed plays (what worked / where it struggled).
        def scout(side):
            opp = 'home' if side == 'away' else 'away'
            pts, opts = (fa, fh) if side == 'away' else (fh, fa)
            mine = [p for p in part['plays'] if p['s'] == side]
            n = lambda f: sum(1 for p in mine if f(p))
            tdp = n(lambda p: p['k'] == 'td' and 'pass' in (p.get('how') or '')); tdr = n(lambda p: p['k'] == 'td' and (p.get('how') or '') == 'run')
            ret = n(lambda p: p['k'] == 'td' and 'return' in (p.get('how') or '')); fgs = n(lambda p: p['k'] == 'fg')
            take = sum(1 for p in part['tos'] if p.get('ok') and p['got'] == side); lost = sum(1 for p in part['tos'] if p.get('ok') and p['got'] == opp and p.get('how') != 'downs')
            ints = sum(1 for p in part['tos'] if p.get('ok') and p['got'] == opp and p.get('how') == 'interception')
            misses = sum(1 for p in part.get('mks', []) if p.get('ok') and p['kick'] == side)
            pl_ = lambda c, w, ws: f"{c} {w if c == 1 else ws}"
            good = [x for x in [pl_(tdp, 'TD pass', 'TD passes') if tdp else '', pl_(tdr, 'TD run', 'TD runs') if tdr else '', pl_(ret, 'return TD', 'return TDs') if ret else '',
                                pl_(take, 'takeaway', 'takeaways') if take else '', f'held {nm(g[opp])} to {opts}' if opts <= 10 else ''] if x]
            bad = [x for x in [f"threw {pl_(ints, 'interception', 'interceptions')}" if ints else '', pl_(lost - ints, 'lost fumble', 'lost fumbles') if lost - ints > 0 else '',
                               f'gave up {opts} points' if opts >= 35 else '', 'settled for field goals' if fgs >= 2 and fgs >= tdp + tdr else '',
                               pl_(misses, 'missed field goal', 'missed field goals') if misses else '', f'held to {pts} points' if pts <= 10 else ''] if x]
            cap = lambda a: (a[0][0].upper() + ', '.join(a)[1:])[:140] if a else ''
            return {'good': cap(good[:3]), 'bad': cap(bad[:3])}
        tn = {'away': scout('away'), 'home': scout('home')}
        clean = not part['probs'] and all(x['ok'] for x in scoring) and bool(scoring) and \
            all(p.get('ok') is not None for p in part['tos'] + part.get('mks', []))
        rec = {'ver': VER, 'vids': vl, 'at': int(NOW), 'model': part.get('model'), 'm': [{k: v for k, v in x.items() if k != 'ok'} for x in m][:MAX_MOMENTS + 6],
               'ok': 1, 'clean': clean, 'chk': {'probs': part['probs'], 'rescans': part['rescans'], 'unconfirmed': sum(1 for x in scoring if not x['ok'])}}
        try:
            rec['r'] = write_recap(g, ctx, rec['m'], pl, nm, ab_a, ab_h, any(x.get('rs') for x in m), early(g))
        except Exception as x:
            print('moments: recap not written yet:', str(x)[:200])
            rec['r'] = {'v': 4, 'pl': pl}
        rec['r']['pl'] = pl; rec['r']['tn'] = tn
        done[gid] = rec
        parts.pop(gid, None); fails.pop(gid, None)
        save()
        print(f"moments: saved {len(m)} play(s) for {gid}; {'passed every check' if clean else 'needs a look before publishing: ' + '; '.join(rec['chk']['probs'] + ([str(rec['chk']['unconfirmed']) + ' scoring play(s) not confirmed'] if rec['chk']['unconfirmed'] else []))}")
        return 'done'

    for _, _, _, gid, vl in todo:
        if do_game(gid, vl) != 'skip': break
    else:
        save()


def write_recap(g, ctx, m, pl, nm, ab_a, ab_h, restarted, early):
    """A short recap written only from the confirmed facts (no other plays, players or stats)."""
    side_name = lambda s: nm(g[s]) if s in ('home', 'away') else ''
    facts = '\n'.join(f"- {('Q' + str(x['q']) + ' ') if x.get('q') else ''}{x['x']} ({side_name(x['s'])}){', score ' + ab_a + ' ' + x['sc'].split('-')[0] + ', ' + ab_h + ' ' + x['sc'].split('-')[1] if x.get('sc') else ''}" for x in m)
    stars = '\n'.join(f"- {p['n']} ({side_name(p['s'])}): {p['l']}" for p in pl)
    gn = str(g.get('gameNotes') or '').strip()[:500]
    prompt = f"""You write game recaps for an online College Football 27 video game dynasty league's website.
{ctx}
{' The game was restarted after a disconnect, and the final adds both parts together.' if restarted else ''}{' The game was called early; the final is what the league recorded.' if early else ''}
{('Notes from the league about this game (trust these): ' + gn) if gn else ''}
The game's scoring plays and turnovers, in order (these are the ONLY facts you have):
{facts or '(none found)'}
Players who made those plays:
{stars or '(none named)'}
Write a short sports-site recap: 2-3 paragraphs that tell the story of the game using ONLY the facts above. Don't invent any other
plays, players, stats, yards or quotes. Confident and fun. Use the coaches' names and the schools. Never mention AI, streams or video.
Name players like a sportswriter: "J. Williams", or just "Williams" once it's clear who he is.
Reply with JSON only:
{{"headline": "<under 70 characters, names the winner>", "recap": ["<paragraph>", "<paragraph>", "<optional short paragraph>"],
"oneliner": "<one sentence recap, under 30 words>", "potg_title": "<the single best play from the list, under 45 characters>",
"potg": "<one sentence on that play and why it mattered, under 35 words>"}}"""
    out = text_call(prompt)
    clip = lambda v, n: re.sub(r'\s+', ' ', str(v or '')).strip()[:n]
    paras = [clip(x, 900) for x in (out.get('recap') or []) if clip(x, 900)][:3]
    if not out.get('headline') or not paras: raise RuntimeError('recap came back empty')
    return {'v': 4, 'h': clip(out.get('headline'), 90), 'p': paras, 'o': clip(out.get('oneliner'), 260), 'pt': clip(out.get('potg_title'), 60),
            'pp': clip(out.get('potg'), 300), 'pl': pl, 'tn': {}, 'lk': 0}


if __name__ == '__main__':
    run()
