# Finds the big plays and standout players in each game's broadcast with Google Gemini (Flash-Lite), for the game
# recaps, the team pages, storylines and the OEC 𝕏 feed. Run by the "Game moments" workflow. Needs GEMINI_API_KEY.
#
# What it watches: this season's finished USER vs USER games that have a linked broadcast (games against CPU teams
# and past seasons are skipped). Newest games first, then the rest of this season.
#
# How (version 6):
# - The stream goes to Gemini Flash-Lite in 10-minute pieces (never smaller) at medium resolution (so the on-screen name banners
#   are readable), one frame every 2 seconds. Most of a stream is downtime (huddles, replays, menus, quarter
#   breaks), so the prompt says to skip it and read only play results, the scoreboard and the stat graphics.
# - Score check: the scoring plays it found must add up to the real final score. Where a team's score jumps
#   without a play to explain it, that stretch of the stream is watched again closely (up to 3 times a game).
# - Names are always "F. Last" (like the game's own graphics), and players the commissioner already confirmed
#   for these teams are given to it, so the same player keeps the same name all season.
# - The commissioner's game notes (entered with the score) are passed along as trusted facts.
# - Stays inside Google's free limits: Flash-Lite only (about 500 requests a day), and at most 7.5 hours of
#   YouTube video a day (Google's free cap is 8). The OEC 𝕏 bot shares the same key but uses very little.
#
# Database: 1 read for the league doc (Redo requests and name fixes) plus the few games changed since season.json
# was built (so fresh scores, notes and links count right away). It never writes to the database: everything goes
# into moments.json, which the site loads for free. The commissioner's edits live on the game and always win.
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
VER = 7                  # records from older versions aren't shown on the site any more; every game gets redone
DAILY_HOURS = float(os.environ.get('MOMENTS_DAILY_HOURS') or 7.5)   # Google's free YouTube allowance is 8 hours a day
CHUNK = 10 * 60          # 10-minute pieces (about 6 per game): small enough to watch closely, and a missed score
                         # gets a closer second look. Fixed size: a slow piece goes to another model, it's never cut smaller.
FPS = 0.5                # one frame every 2 seconds: result banners stay up longer than that
RUN_BUDGET = 20 * 60     # stop starting new pieces after this long; the next run picks up where this one left off
REQ_TIMEOUT = 420        # a piece can take Gemini a few minutes; past 7, another model gets it
MAX_RESCANS = 8          # close second looks (6-minute windows) at stretches where a score went missing
RESCAN_MAX = 6 * 60      # longest stretch watched again in one go
START = time.time()
MAX_MOMENTS = 16
KINDS = {'td': '🏈', 'fg': '🥅', 'safety': '🛡️', 'turnover': '🔄', 'big': '💥', 'stop': '🧱', 'twopt': '✌️', 'final': '🏁', 'other': '⭐'}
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


NAME_RULES = ("NAMES: write every player as first initial + last name, exactly like the game's on-screen graphics: \"J. Williams\". "
              "Only use names you can actually read on screen (or that a commentator clearly says). If you can't read a name, "
              "leave the player out or describe the play without a name; never guess. This is a video game dynasty several seasons in: "
              "the rosters are made-up players, NOT the real-life players at these schools, so never use a real player's name you know.")


def chunk_prompt(ctx, start, end, extra):
    return f"""This is a {round((end - start) / 60)}-minute clip of a livestream of a College Football 27 video game (an online dynasty league).
The clip starts at 00:00.
{ctx}
{extra}
Most of a stream is downtime: huddles, play calling, pre-snap, replays, cut-scenes, menus, timeouts, quarter breaks, two-minute
warnings and talk between plays. Skip all of it. The stream may also show pregame, menus or another game: only report this game.
Report each play ONCE, at the moment it happens live. Replays, slow-motion, highlight packages and halftime recaps are not new plays.
Report ONLY these:
- touchdowns, field goals, safeties and two-point tries, with the score on the scoreboard right after the play
- turnovers: interceptions, lost fumbles, turnovers on downs
- the end of the GAME (the final whistle or final score screen). Not the end of a quarter or half.
Nothing else: no punts, no ordinary gains, no quarter or half endings.
For each one, read the scoreboard: the quarter and game clock shown, and the score. If you can't read the score, use null; never guess it.
{NAME_RULES}
Players: list the ones who made a big play here: touchdowns (scored or thrown), gains of 40+ yards, sacks, tackles for loss,
interceptions, forced or recovered fumbles. Only those plays, no completions, passing yards or other totals.
Reply with JSON only:
{{"moments": [{{"time": "<MM:SS into this clip when the play happened>", "kind": "td|fg|safety|twopt|turnover|final",
"team": "<home|away: the team that made the play (for a turnover, the team that got the ball)>", "q": <quarter on the scoreboard 1-4, 5 for OT, or null>,
"clock": "<game clock on the scoreboard, e.g. 4:12, or null>", "score": "<away>-<home> after the play, or null",
"yards": <yards on the play or null>, "who": ["<F. Last>", ...], "text": "<one short sentence under 14 words, e.g. 'J. Williams 45-yd TD pass to K. Riley'>"}}],
"players": [{{"name": "<F. Last>", "team": "home|away", "pos": "QB|RB|WR|TE|OL|DL|LB|CB|S|K|P|?", "did": "<only the plays above, e.g. '2 TD runs' or 'sack, forced fumble'>"}}],
"notes": "<2-3 sentences on how this part went>"}}
If nothing from this game happens in this clip, reply {{"moments": [], "players": [], "notes": ""}}."""


def rescan_prompt(ctx, start, end, extra, side_name, before, after, gap):
    return f"""This is a {round((end - start) / 60)}-minute clip of a livestream of a College Football 27 video game. The clip starts at 00:00.
{ctx}
{extra}
Between these times the scoreboard should show {side_name} going from {before} to {after} points ({gap} points), but that scoring
play was missed the first time through. Watch closely, ignore replays and menus, and find the scoring play(s) for {side_name}
in this stretch: the kind (touchdown, field goal, safety, two-point try), who made it and the score right after.
Report the live play, not a replay of it.
{NAME_RULES}
Reply with JSON only:
{{"moments": [{{"time": "<MM:SS into this clip>", "kind": "td|fg|safety|twopt", "team": "home|away", "q": <quarter or null>, "clock": "<game clock or null>",
"score": "<away>-<home> after the play", "yards": <yards or null>, "who": ["<F. Last>"], "text": "<under 14 words>"}}]}}
If there's no such play in this stretch, reply {{"moments": []}}."""


def secs(v):
    """'4:12' / '1:04:12' / 252 -> seconds."""
    if v is None: return None
    if isinstance(v, (int, float)): return int(v)
    m = re.match(r'^\s*(?:(\d+):)?(\d{1,3}):(\d{2})\s*$', str(v))
    if m: return int(m.group(1) or 0) * 3600 + int(m.group(2)) * 60 + int(m.group(3))
    try: return int(float(v))
    except Exception: return None


def clean(raw, vid, start, end, part_len):
    out, clip = [], end - start
    for x in raw or []:
        if not isinstance(x, dict): continue
        rel = secs(x.get('time'))
        if rel is None:   # older answer style: seconds from the start of the stream
            t = secs(x.get('t'))
            if t is None: continue
        elif rel <= clip + 30: t = start + rel                                  # time into the clip (what we ask for)
        elif start <= rel <= end + 30: t = rel                                  # it counted from the start of the stream instead
        else: continue
        if t < 0 or t > part_len + 30: continue
        kind = x.get('kind')
        text = re.sub(r'\s+', ' ', str(x.get('text') or '')).strip()[:110]
        if kind not in KEEP or not text: continue
        if kind == 'final' and re.search(r'quarter|half|\b(1st|2nd|3rd|first|second|third)\b', text, re.I): continue   # end of a quarter, not the game
        side = x.get('team') if x.get('team') in ('home', 'away') else None
        q = x.get('q') if isinstance(x.get('q'), int) and 1 <= x.get('q') <= 9 else None
        sc = x.get('score') if isinstance(x.get('score'), str) and re.match(r'^\d+-\d+$', (x.get('score') or '').strip()) else None
        try: yd = int(x.get('yards')) if x.get('yards') is not None else None
        except Exception: yd = None
        who = [fl(n) for n in (x.get('who') or []) if isinstance(n, str) and fl(n)][:3]
        clock = str(x.get('clock') or '')[:6] if secs(x.get('clock')) is not None else None
        out.append({'v': vid, 't': max(0, t - 5), 'k': kind, 's': side, 'q': q, 'c': clock, 'sc': sc, 'y': yd, 'w': who, 'x': text})
    return out


def dedupe(ms):
    """Each play once: the same play seen twice (the 30-second overlap between pieces), and replays or highlight
    packages shown later (same kind of play by the same players or for the same yards) keep only the first, live one."""
    ms = sorted(ms, key=lambda m: (m.get('v_i', 0), m['t']))
    keep = []
    def same(k, m):
        if k['v'] != m['v'] or k['k'] != m['k']: return False
        gap = abs(k['t'] - m['t'])
        if gap < 45: return True
        if m['k'] in PTS and m.get('sc') and k.get('sc') == m['sc'] and m.get('s') == k.get('s') and gap < 900: return True   # a score already counted
        who = set(m.get('w') or []) & set(k.get('w') or [])
        if gap < 600 and m['k'] not in PTS and (who and (m.get('y') == k.get('y') or not m.get('y') or not k.get('y'))): return True   # a replay of the same big play
        if gap < 600 and m['k'] in PTS and who and not m.get('sc') and m.get('y') == k.get('y'): return True   # a replay of a score (no new scoreboard)
        return False
    for m in ms:
        dup = next((k for k in keep[-8:] if same(k, m)), None)
        if dup:
            if not dup.get('w') and m.get('w'): dup['w'] = m['w']
            if dup.get('y') is None and m.get('y') is not None: dup['y'] = m['y']
            continue
        keep.append(m)
    return keep


def combine(ms, mode):
    """Restarted games: when a coach disconnects, the league sometimes restarts the game and adds the scores of both
    parts for the final; the scoreboard then starts over at 0-0. Only believed when the game notes say so (mode
    'notes'), or at the start of a new part of a multi-part broadcast (mode 'parts'); never from a single misread score.
    Each play keeps what the scoreboard showed ('raw'); 'sc' becomes the running game score. Plays after a restart get 'rs'."""
    base, last, seg, vi = [0, 0], (0, 0), 0, None
    for m in sorted(ms, key=lambda m: (m.get('v_i', 0), m['t'])):
        new_part = vi is not None and m.get('v_i', 0) != vi
        vi = m.get('v_i', 0)
        sc = m.get('raw') or m.get('sc')
        if sc:
            a, h = (int(x) for x in sc.split('-'))
            drop = (a < last[0] or h < last[1]) and a + h <= last[0] + last[1] - 3 and a + h <= 8
            if drop and (mode == 'notes' or (mode == 'parts' and new_part)):
                base = [base[0] + last[0], base[1] + last[1]]; seg += 1
            if a >= last[0] and h >= last[1] or (seg and a + h <= 8): last = (a, h)
            m['raw'] = sc
            m['sc'] = f'{base[0] + a}-{base[1] + h}'
        m['_b'] = tuple(base)
        if seg: m['rs'] = seg
        else: m.pop('rs', None)
    return ms


def tidy(ms, final_a, final_h, mode):
    """Make the play list make sense: scores only ever go up and never past the recorded final (a reading that breaks
    that was a misread, so it's dropped rather than shown wrong), quarters only move forward, and only one end of game."""
    ms = combine(sorted(ms, key=lambda m: (m.get('v_i', 0), m['t'])), mode)
    if mode and any(m.get('rs') for m in ms) and any(m.get('sc') and (int(m['sc'].split('-')[0]) > final_a or int(m['sc'].split('-')[1]) > final_h) for m in ms):
        for m in ms: m['sc'] = m.pop('raw', m.get('sc')); m.pop('rs', None)
        ms = combine(ms, None)   # adding the parts overshoots the final: it wasn't a restart after all
    last, q_max = (0, 0), 0
    for m in ms:
        if m.get('sc'):
            a, h = (int(x) for x in m['sc'].split('-'))
            if a < last[0] or h < last[1] or a > final_a or h > final_h: m['sc'] = None; m.pop('raw', None)
            else: last = (a, h)
        if m.get('q'):
            if m['q'] < q_max and not m.get('rs'): m['q'] = None   # a quarter going backwards was misread
            else: q_max = max(q_max, m['q']) if not m.get('rs') else q_max
    finals = [m for m in ms if m['k'] == 'final']
    last_score_t = max((m['t'] for m in ms if m['k'] in PTS or m['k'] == 'twopt'), default=-1)
    keep_final = finals[-1] if finals and (finals[-1].get('v_i', 0), finals[-1]['t']) >= max(((m.get('v_i', 0), m['t']) for m in ms if m['k'] != 'final'), default=(0, 0)) else None
    ms = [m for m in ms if m['k'] != 'final' or m is keep_final]
    if keep_final: keep_final['sc'] = f'{final_a}-{final_h}'; keep_final.pop('raw', None)
    return ms


def score_check(ms, final_a, final_h):
    """Do the scoring plays add up to the final? Returns (problems, gaps): a gap is a stretch where one team's score
    jumped with no play found to explain it, to be watched again."""
    sc = [m for m in ms if m.get('sc')]
    gaps, prev, prev_t, prev_v = [], (0, 0), 0, (sc[0]['v'] if sc else None)
    for m in sc:
        a, h = (int(x) for x in m['sc'].split('-'))
        if a > final_a + 2 or h > final_h + 2: continue   # misread scoreboard
        for side, before, after in (('away', prev[0], a), ('home', prev[1], h)):
            jump = after - before
            own = PTS.get(m['k'], 0) + 2 if m.get('s') == side else 0   # a TD plus its extra point(s)
            if jump >= 3 and jump > own:   # in a new part of the broadcast, the missing play is at the start of that part
                bs = m.get('_b', (0, 0))[0 if side == 'away' else 1]   # earlier parts of a restarted game: not on this scoreboard
                gaps.append({'side': side, 'v': m['v'], 'a': prev_t if m['v'] == prev_v else 0, 'b': m['t'] + 10, 'fwd': m['v'] != prev_v,
                             'before': max(0, before - bs), 'after': after - bs - (PTS.get(m['k'], 0) + 1 if m.get('s') == side else 0)})
        if a >= prev[0] and h >= prev[1]: prev, prev_t, prev_v = (a, h), m['t'], m['v']
    probs = []
    got = {'away': prev[0], 'home': prev[1]}
    lb = sc[-1].get('_b', (0, 0)) if sc else (0, 0)
    for side, fin in (('away', final_a), ('home', final_h)):
        if fin - got[side] >= 3:
            probs.append(f'{side} final {fin}, last seen {got[side]}')
            last = max((m['t'] for m in ms), default=0)
            bs = lb[0 if side == 'away' else 1]
            if sc: gaps.append({'side': side, 'v': sc[-1]['v'], 'a': prev_t, 'b': last + 600, 'before': got[side] - bs, 'after': fin - bs, 'end': True})
    return probs, [g for g in gaps if g['b'] > g['a']]


def pick(ms):
    keep = [m for m in ms]
    if len(keep) > MAX_MOMENTS:
        rank = {'td': 0, 'final': 0, 'turnover': 1, 'fg': 2, 'safety': 2, 'twopt': 3}
        top = sorted(keep, key=lambda m: (rank.get(m['k'], 5), -(m.get('y') or 0)))[:MAX_MOMENTS]
        keep = [m for m in keep if m in top]
    for m in keep: m.pop('v_i', None)
    return keep


UNIT = {'QB': 'O', 'RB': 'O', 'FB': 'O', 'WR': 'O', 'TE': 'O', 'OL': 'O', 'DL': 'D', 'DE': 'D', 'DT': 'D', 'LB': 'D', 'CB': 'D', 'S': 'D', 'K': 'ST', 'P': 'ST'}


def write_recap(ctx, moments, notes, seen, stats, known, gnotes):
    plays = '\n'.join(f"- {m['x']} ({m['k']}{', Q' + str(m['q']) if m.get('q') else ''}{', score away-home ' + m['sc'] if m.get('sc') else ''}{', by ' + ', '.join(m['w']) if m.get('w') else ''})" for m in moments)
    seen_t = '\n'.join(f"- {p.get('name')} ({p.get('team')}, {p.get('pos') or '?'}): {p.get('did') or ''}" for p in seen)
    stats_t = '\n'.join(f"- {s.get('name')} ({s.get('team')}): {s.get('line')}" for s in stats)
    prompt = f"""You write game recaps for an online College Football 27 video game dynasty league's website.
{ctx}
{('Notes from the league about this game (trust these): ' + gnotes) if gnotes else ''}
Key plays, in order:
{plays or '(none found)'}
Players seen making plays:
{seen_t or '(none listed)'}
Notes from watching the broadcast:
{chr(10).join('- ' + n for n in notes if n) or '(none)'}
Players already confirmed on these teams (use these exact spellings for the same player):
{known or '(none yet)'}
Write a short sports-site recap: 2-3 paragraphs that tell the story of the game and mention only the moments that decided it.
Confident and fun. Use the coaches' names and the schools. Never mention AI, streams or video. The players are fictional video game
players: use ONLY the player names above, never real-life players. In the paragraphs, name players naturally like a sportswriter:
"J. Williams" or just "Williams" (once it's clear who he is). Don't put a number on anything except scores, touchdowns, sacks,
turnovers and plays of 40+ yards: no completions, passing or rushing yard totals.
Reply with JSON only:
{{"headline": "<under 70 characters, names the winner>",
"recap": ["<paragraph>", "<paragraph>", "<optional short paragraph>"],
"oneliner": "<one sentence recap, under 30 words>",
"potg_title": "<the single best play, under 45 characters>",
"potg": "<one sentence on the play of the game and why it mattered, under 35 words>",
"players": [{{"name": "<F. Last>", "team": "home|away", "unit": "O|D|ST", "pos": "QB|RB|WR|TE|OL|DL|LB|CB|S|K|P|?",
  "line": "<only TDs, 40+ yard plays, sacks, tackles for loss and turnovers, under 10 words: e.g. '3 TD passes, 1 INT' or '2 sacks, forced fumble'>", "grade": <1-10>}}],
"teams": {{"home": {{"good": "<what worked, under 20 words>", "bad": "<where they struggled, under 20 words>"}}, "away": {{"good": "...", "bad": "..."}}}},
"luck": <-10 to 10: how many points the final margin FLATTERED the home team versus how the game was played; 0 if fair>}}
List up to 3 offensive and 3 defensive players for EACH team who mattered most (fewer if you didn't see them), best first."""
    out = text_call(prompt)
    clip = lambda v, n: re.sub(r'\s+', ' ', str(v or '')).strip()[:n]
    paras = [clip(x, 900) for x in (out.get('recap') or []) if clip(x, 900)][:3]
    if not out.get('headline') or not paras: raise RuntimeError('recap came back empty')
    corpus = ' '.join([str(p.get('name') or '') for p in seen] + [str(s.get('name') or '') for s in stats] + [' '.join(m.get('w') or []) + ' ' + m.get('x', '') for m in moments] + list(notes) + [gnotes or '', known or '']).lower()
    pl = []
    for p in (out.get('players') or [])[:14]:
        if not isinstance(p, dict) or p.get('team') not in ('home', 'away'): continue
        n = fl(p.get('name'))
        if not n or n.split(' ')[-1].lower().strip('.') not in corpus: continue   # only players actually seen (never made-up names)
        pos = clip(p.get('pos'), 3).upper() or '?'
        u = p.get('unit') if p.get('unit') in ('O', 'D', 'ST') else UNIT.get(pos, 'O')
        try: gr = max(1, min(10, int(round(float(p.get('grade'))))))
        except Exception: gr = None
        pl.append({'n': n, 's': p['team'], 'u': u, 'pos': pos, 'l': clip(p.get('line'), 90), 'g': gr})
    tn = {}
    for side in ('home', 'away'):
        x = (out.get('teams') or {}).get(side) or {}
        if isinstance(x, dict): tn[side] = {'good': clip(x.get('good'), 140), 'bad': clip(x.get('bad'), 140)}
    try: lk = max(-10.0, min(10.0, float(out.get('luck') or 0)))
    except Exception: lk = 0.0
    return {'v': 3, 'h': clip(out.get('headline'), 90), 'p': paras, 'o': clip(out.get('oneliner'), 260), 'pt': clip(out.get('potg_title'), 60),
            'pp': clip(out.get('potg'), 300), 'pl': pl, 'tn': tn, 'lk': round(lk, 1)}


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
    state.pop('size', None)   # older versions shrank their pieces; this one never does
    if state.get('ver') != VER:
        state['ver'] = VER; fails.clear(); state['partials'] = {}
    def save():
        json.dump(state, open('moments.json', 'w'), separators=(',', ':'))
        # ai.json: just what the site shows (recap, big plays, players), so phones download as little as possible.
        pub = {gid: {'at': r['at'], 'm': [{k: v for k, v in m.items() if k != 'v_i'} for m in r.get('m') or []], **({'r': r['r']} if r.get('r') else {})}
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
        F, lo = PN.get(tid) or {}, str(n).strip().lower()
        if F.get(lo): return fl(F[lo])
        k = pkey(n)
        for orig, fixed in F.items():
            if fixed and pkey(orig) == k: return fl(fixed)
        return fl(n)

    nm = lambda tid: teams.get(tid, {}).get('name') or tid.replace('-', ' ').title()

    def make_ctx(g):
        A, H = teams.get(g['away'], {}), teams.get(g['home'], {})
        kind = {'ccg': ' This was the league championship game.', 'bowl': ' This was a postseason bowl game.'}.get(g.get('type'), '')
        return (f"The game: Week {g.get('week')}. AWAY team: {nm(g['away'])} (scoreboard: {A.get('abbr', '')}), coached by {coach(g, 'away')}. "
                f"HOME team: {nm(g['home'])} (scoreboard: {H.get('abbr', '')}), coached by {coach(g, 'home')}"
                f"{' (neutral site)' if g.get('neutral') else ''}. Final score: away {g['awayScore']}, home {g['homeScore']}.{kind}")

    def known(g):
        """Players on record for these two teams this season (commissioner edits first), so names stay consistent."""
        out = []
        for side in ('away', 'home'):
            tid, names = g[side], {}
            for og in games.values():
                if og['id'] == g['id'] or og.get('season') != cur or tid not in (og.get('home'), og.get('away')): continue
                side_of = 'home' if og['home'] == tid else 'away'
                edit = (og.get('aiEdit') or {}).get('pl')
                pls = edit if isinstance(edit, list) else ((done.get(og['id']) or {}).get('r') or {}).get('pl') or []
                for p in pls:
                    if isinstance(p, dict) and p.get('s') == side_of and p.get('n'): names.setdefault(fix_name(tid, p['n']), p.get('pos') or '?')
            if names: out.append(f"{nm(tid)} ({side}): " + ', '.join(f'{n} ({ps})' for n, ps in list(names.items())[:30]))
        return '\n'.join(out)

    EARLY = re.compile(r"\b(called|call(ed)? (it|the game)|lag(ged|s)?|disconnect(ed|s)?|dc'?d|ended early|cut short|quit|rage ?quit|mercy|didn'?t finish|unfinished)\b", re.I)
    early = lambda g: bool(EARLY.search(str(g.get('gameNotes') or ''))) and not RESTART.search(str(g.get('gameNotes') or ''))
    RESTART = re.compile(r"\b(restart(ed)?|started (it )?over|replay(ed)?|added (up|together)|combined|both halves|both parts)\b", re.I)

    def extra_for(g):
        x = []
        if RESTART.search(str(g.get('gameNotes') or '')): x.append('Per the league, this game was restarted after a disconnect: the scoreboard starts over at 0-0 in the restarted part, and the final score adds both parts together. Report the scoreboard exactly as shown.')
        if early(g): x.append('This game ended early (see the notes below): the final score above is what the league recorded when it was called. Do not report plays after the stream stops or invent an ending.')
        gn = str(g.get('gameNotes') or '').strip()
        if gn: x.append(f'Notes from the league about this game (trust these): {gn[:500]}')
        k = known(g)
        if k: x.append('Players already confirmed on these teams (use these exact spellings for the same player):\n' + k)
        return '\n'.join(x)

    def part_note(vl, v):
        if len(vl) < 2: return ''
        return (f'This game was streamed in {len(vl)} parts because of a disconnect; this is part {vl.index(v) + 1}. The game may have been resumed '
                '(the score carries over) or restarted from 0-0 (the league then adds the scores of both parts for the final). '
                'Report the scoreboard exactly as it shows on screen.')

    def recap_for(gid, rec):
        g = games[gid]
        rs = ' The game was restarted after a disconnect, and the final score adds both parts together (scores below are the combined game score).' if any(m.get('rs') for m in rec.get('m') or []) else ''
        return write_recap(make_ctx(g) + rs, rec.get('m') or [], rec.get('n') or [], rec.get('p') or [], rec.get('st') or [], known(g), str(g.get('gameNotes') or '').strip()[:500])

    # Recaps that failed to write earlier (text only, cheap): up to 3 a run.
    wrote = 0
    for gid, rec in sorted(done.items(), key=lambda kv: -kv[1].get('at', 0)):
        if wrote >= 3 or rec.get('ver') != VER or not rec.get('ok') or rec.get('r') or gid not in games or rec.get('rfail', 0) >= 3: continue
        try: rec['r'] = recap_for(gid, rec); wrote += 1; print(f'moments: wrote the recap for {gid}')
        except Exception as x:
            rec['rfail'] = rec.get('rfail', 0) + 1; print('moments: recap failed:', str(x)[:200])
            if '429' in str(x): break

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
            if NOW - f.get('last', 0) < wait or f.get('n', 0) >= 4 or f.get('nr', 0) >= 16: continue   # a video still unusable after 2 days: give up (Redo tries again)
        rank = 0 if want_redo or gid in (state.get('partials') or {}) else 1
        todo.append((rank, -(g.get('playedAt') or 0), -(g.get('week') or 0), gid, vl))
    if not todo:
        print('moments: up to date'); save(); return
    todo.sort()
    def do_game(gid, vl):
        """Works on one game. Returns 'done', 'stop' (out of time or allowance, or it failed) or 'skip' (its video isn't ready)."""
        g = games[gid]
        lens = durations(vl)
        total = sum(lens.get(v) or 3 * 3600 for v in vl)
        parts = state.setdefault('partials', {})
        part = parts.get(gid) or {}
        if part.get('vids') != vl: part = {'vids': vl, 'chunks': {}, 'pos': {}, 'rescans': 0}
        parts[gid] = part
        left = total - sum(min(lens.get(v) or 3 * 3600, int(part['pos'].get(v, 0))) for v in vl)
        if q['sec'] >= DAILY_HOURS * 3600:
            print(f'moments: today\'s video allowance is used ({q["sec"] / 3600:.1f}h); {len(todo)} game(s) waiting until midnight Pacific'); save(); return 'stop'
        ctx, extra = make_ctx(g), extra_for(g)
        rmode = 'notes' if RESTART.search(str(g.get('gameNotes') or '')) else 'parts' if len(vl) > 1 else None
        print(f"moments: {gid} — {nm(g['away'])} @ {nm(g['home'])} (week {g.get('week')}), {len(vl)} video(s), {total / 60:.0f} min, {left / 60:.0f} min left")
        used_model, size, good = part.get('model') or ranked()[0], CHUNK, 0

        def ask_video(url, s, e, prompt, fps):
            """One video request. Tries the models best-first; a model that refuses our settings steps down to simpler
            ones; busy ones get a second chance after a short wait. Raises only when nothing works right now."""
            nonlocal used_model
            err = None
            for rnd in range(3):
                any_busy = False
                for model in ranked():
                    cfg = int((MS.get(model) or {}).get('cfg', 0))
                    tried_busy = False
                    while cfg < len(CONFIGS):
                        try:
                            out = video_call(model, url, s, e, prompt, fps, cfg)
                            used_model = model; note(model, ok=1, cfg=cfg, busy=0)
                            return out
                        except ApiErr as x:
                            err = x
                            if x.code == 400:   # usually a setting this model doesn't take: try the next, simpler one
                                print(f'  {model}: refused settings #{cfg + 1} ({x.body[:90]}); trying simpler ones'); cfg += 1; continue
                            if x.code == 404: print(f'  {model}: not available'); note(model, gone=time.time() + 7 * 86400); break
                            if x.code == 429: print(f'  {model}: free limit reached for now'); note(model, busy=time.time() + 3600); any_busy = True; break
                            if x.code in BUSY:
                                if not tried_busy: print(f'  {model}: busy ({x.code}); one more try in 10s'); tried_busy = True; time.sleep(10); continue
                                print(f'  {model}: still busy; next model'); note(model, busy=time.time() + 600, bad=0.3); any_busy = True; break
                            print(f'  {model}: error {x.code}: {x.body[:150]}'); note(model, bad=1); break
                        except NotWatched as x:
                            err = x; print(f'  {x}: not using that answer'); note(model, bad=1); break
                        except (TimeoutError, OSError, urllib.error.URLError) as x:   # slow, not wrong: let another model try this piece
                            err = RuntimeError(f'timed out on a {(e - s) // 60}-min piece'); print(f'  {model}: no answer within {REQ_TIMEOUT // 60} min; next model')
                            note(model, busy=time.time() + 900, bad=0.3); any_busy = True; break
                    else:
                        note(model, bad=1, cfg=0)   # refused every setting: start from the top next time
                if not any_busy or time.time() - START > RUN_BUDGET - 120: break
                print('  every model is busy right now; waiting a minute and going through them again'); time.sleep(60)
            raise err or RuntimeError('no model available')

        try:
            for i, v in enumerate(vl):
                L = lens.get(v) or 3 * 3600
                url = f'https://www.youtube.com/watch?v={v}'
                pos = int(part['pos'].get(v, 0))
                while pos < L - 20:
                    if time.time() - START > RUN_BUDGET or q['sec'] >= DAILY_HOURS * 3600:
                        print(f'moments: stopping for now ({"time" if time.time() - START > RUN_BUDGET else "daily video allowance"}); {len(part["chunks"])} piece(s) saved')
                        save(); return 'stop'
                    e = min(L, pos + size + 30)
                    t0 = time.time()
                    out = ask_video(url, pos, e, chunk_prompt(ctx, pos, e, '\n'.join(x for x in (part_note(vl, v), extra) if x)), FPS)
                    ms = clean(out.get('moments'), v, pos, e, L)
                    pl = [p for p in (out.get('players') or []) if isinstance(p, dict) and fl(p.get('name'))][:20]
                    for p in pl: p['name'] = fl(p['name'])
                    st = []
                    part['chunks'][f'{v}@{pos}'] = {'i': i, 'm': ms, 'n': str(out.get('notes') or '')[:600], 'p': pl, 'st': st}
                    part['model'] = used_model
                    q['sec'] += e - pos
                    print(f'  video {i + 1}, {pos // 60}-{e // 60} min: {len(ms)} play(s) in {time.time() - t0:.0f}s ({used_model}, {WATCHED["tokens"]:,} video tokens)')
                    pos = e if e >= L else e - 30
                    part['pos'][v] = pos if e < L else L
                    good += 1
                    save()
                    time.sleep(8)   # stay well under the free per-minute token limit
            # ---- score check: watch again where a score went missing ----
            chunks = sorted(part['chunks'].values(), key=lambda c: c['i'])
            found = tidy(dedupe([dict(m, v_i=c['i']) for c in chunks for m in c['m']] + [dict(m, v_i=vl.index(m['v'])) for m in part.get('extra', [])]), int(g['awayScore']), int(g['homeScore']), rmode)
            probs, gaps = score_check(found, int(g['awayScore']), int(g['homeScore']))
            for gp in gaps:
                if gp.get('end') and early(g):
                    print(f"  score check: {nm(g[gp['side']])} ended at {gp['after']} but was last seen at {gp['before']}; the game was called early (notes), so no second look"); continue
                # Step through the gap in 6-minute windows, newest first (the missing play is usually closer to when the
                # new score was first seen), until a scoring play by that team turns up.
                a0, b0 = max(0, int(gp['a'])), min(int(gp['b']), lens.get(gp['v']) or int(gp['b']))
                side_name, hit = nm(g[gp['side']]), False
                print(f"  score check: {side_name} went {gp['before']}→{gp['after']} with no play found ({a0 // 60}-{b0 // 60} min); watching again")
                b = b0 if not gp.get('fwd') else min(b0, a0 + RESCAN_MAX)   # a new part: the missing play is near its start
                tries = 0
                while b > a0 and not hit and part['rescans'] < MAX_RESCANS and (not gp.get('end') or tries < 2) and time.time() - START < RUN_BUDGET and q['sec'] < DAILY_HOURS * 3600:
                    a = max(a0, b - RESCAN_MAX)
                    part['rescans'] += 1; tries += 1
                    try:
                        out = ask_video(f"https://www.youtube.com/watch?v={gp['v']}", a, b, rescan_prompt(ctx, a, b, extra, side_name, gp['before'], gp['after'], gp['after'] - gp['before']), 1)
                        add = [m for m in clean(out.get('moments'), gp['v'], a, b, lens.get(gp['v']) or 3 * 3600) if m.get('s') == gp['side'] and m['k'] in ('td', 'fg', 'safety', 'twopt')]
                        part.setdefault('extra', []).extend(add); q['sec'] += b - a; hit = bool(add)
                        print(f'    {a // 60}-{b // 60} min: {"found " + add[0]["x"] if add else "nothing"}')
                    except Exception as x:
                        print('    second look failed:', str(x)[:150]); break
                    if gp.get('fwd'):
                        if b >= b0: break
                        b = min(b0, b + RESCAN_MAX - 20)
                    else: b = a + 20
                    save()
            found = tidy(dedupe([dict(m, v_i=c['i']) for c in chunks for m in c['m']] + [dict(m, v_i=vl.index(m['v'])) for m in part.get('extra', [])]), int(g['awayScore']), int(g['homeScore']), rmode)
            probs, _ = score_check(found, int(g['awayScore']), int(g['homeScore']))
        except NotReady as x:
            f = fails.get(gid) or {}
            fails[gid] = {'n': f.get('n', 0), 'nr': f.get('nr', 0) + 1, 'last': int(NOW), 'err': f'YouTube video not ready: {str(x)[:200]}', 'notready': True}
            print(f'moments: {nm(g["away"])} @ {nm(g["home"])}: Google can\'t use its video yet ({str(x)[:120]}). A stream that just ended can take hours to process; trying again in 3 hours. Moving on to the next game.')
            save(); return 'skip'
        except Exception as x:
            f = fails.get(gid) or {}
            busy = str(x)[:3] in {str(c) for c in BUSY} or 'timed out' in str(x)
            fails[gid] = {'n': f.get('n', 0) + (0.5 if busy else 1), 'last': int(NOW), 'err': str(x)[:300], 'busy': busy}
            print('moments: failed:', str(x)[:300]); save(); return 'stop'
        notes = [c['n'] for c in chunks if c.get('n')]
        seen = [p for c in chunks for p in (c.get('p') or [])]
        stats = [s for c in chunks for s in (c.get('st') or [])]
        for m in found:   # names from the commissioner's fixes
            side_tid = g.get(m.get('s')) if m.get('s') in ('home', 'away') else None
            if side_tid: m['w'] = [fix_name(side_tid, n) for n in m.get('w') or []]
        for m in found: m.pop('_b', None)
        parts.pop(gid, None); fails.pop(gid, None)
        done[gid] = {'ver': VER, 'vids': vl, 'at': int(NOW), 'model': used_model, 'm': pick(found), 'n': notes, 'p': seen[:60], 'st': stats[:30],
                     'ok': 1, 'chk': {'probs': probs, 'rescans': part.get('rescans', 0)}}
        try:
            done[gid]['r'] = recap_for(gid, done[gid])
            for p in done[gid]['r']['pl']: p['n'] = fix_name(g[p['s']], p['n'])
        except Exception as x:
            print('moments: recap not written yet:', str(x)[:200])
        save()
        print(f'moments: saved {len(done[gid]["m"])} play(s) for {gid}' + (f' (score check: {"; ".join(probs)})' if probs else ' (score check passed)') + f'; {len(todo) - 1} game(s) left')
        return 'done'

    for _, _, _, gid, vl in todo:
        if do_game(gid, vl) != 'skip': break
    else:
        save()


if __name__ == '__main__':
    run()
