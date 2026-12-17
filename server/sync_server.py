#!/usr/bin/env python3
"""Musik: private LAN profile sync. Stdlib only; append-only events and reserved credits."""
import contextlib
import argparse
import datetime as dt
import hashlib
import json
import re
import secrets
import sqlite3
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

MAX_BODY = 2_500_000
MAX_PROFILE = 2_000_000
MAX_GROUPS = 100
PROFILE_KEYS = {'config','records','mcRecords','testResults','history','stickers','badges','streak','lastCompletedDate','today','reward'}
SCORE_KEYS = {'best'+name+'Score' for name in ['Dino','Flappy','Tower','Gravity','Brick','Snake','Snow','Runner','Doodle','Tiles','Maze','Asteroid','Golf','Grab','Pinball','PinballFair','PinballClock','PinballDeep','Merge','Harbor','Frog','Kiosk']}
# Which version of a game a child has played last (badges in the game list).
SCORE_KEYS |= {'seen'+name for name in ['Dino','Flappy','Tower','Gravity','Brick','Snake','Snow','Runner','Doodle','Tiles','Maze','Asteroid','Golf','Grab','Pinball','Merge','Harbor','Frog','Chicken','Kiosk']}
ARCADE_BOARDS = {'pinballFairLeaderboard':'pinball','pinballClockLeaderboard':'pinball','pinballDeepLeaderboard':'pinball','dinoLeaderboard':'dino','flappyLeaderboard':'flappy','towerLeaderboard':'tower','gravityLeaderboard':'gravity','brickLeaderboard':'brick','snakeLeaderboard':'snake','snowLeaderboard':'snow','runnerLeaderboard':'runner','doodleLeaderboard':'doodle','tilesLeaderboard':'tiles','mazeLeaderboard':'maze','asteroidLeaderboard':'asteroid','golfLeaderboard':'golf','grabLeaderboard':'grab','pinballLeaderboard':'pinball','mergeLeaderboard':'merge','harborLeaderboard':'harbor','kioskLeaderboard':'kiosk'}
WIN_PRIZE = 3  # credits for a flawless hard round of Tierische Leckerbude, once per day and profile
CONFIG_KEYS = {'direction','childName','avatar','accentTheme','tasksPerDay','newFactsPerRound','rewardEvery','sound','topics','caseSensitive'}

def digest(value):
    return hashlib.sha256(value.encode()).hexdigest()

def integer(value, lo, hi):
    return type(value) is int and lo <= value <= hi

def valid_day(value):
    try:
        return isinstance(value,str) and dt.date.fromisoformat(value).isoformat() == value
    except ValueError:
        return False

def validate_event(e):
    if not isinstance(e,dict) or not re.fullmatch(r'[a-f0-9]{32}',str(e.get('id',''))):
        raise ValueError('Ungültige Ereignis-ID.')
    kind=e.get('type')
    if kind=='answer':
        if not re.fullmatch(r'[A-Za-z0-9_-]{1,150}',str(e.get('card',''))) or type(e.get('correct')) is not bool or not integer(e.get('elapsed'),0,86400000) or not valid_day(e.get('day')) or not integer(e.get('learn'),0,60) or e.get('direction') not in ['mc','write']:
            raise ValueError('Ungültige Antwort.')
    elif kind=='miss':
        # A wrong or skipped answer in the test: it counts for the day and its learning time.
        if not valid_day(e.get('day')) or not integer(e.get('learn'),0,60):
            raise ValueError('Ungültige Lernzeit.')
    elif kind=='complete':
        if not valid_day(e.get('day')) or not isinstance(e.get('sticker'),str) or len(e['sticker'])>20:
            raise ValueError('Ungültiger Rundenabschluss.')
    elif kind=='config':
        changes=e.get('changes')
        if not isinstance(changes,dict) or not changes or not set(changes)<=CONFIG_KEYS or len(json.dumps(changes))>20000:
            raise ValueError('Ungültige Einstellungen.')
        if 'rewardEvery' in changes and not integer(changes['rewardEvery'],1,100):
            raise ValueError('Ungültiges Belohnungsintervall.')
    elif kind=='score':
        if e.get('key') not in SCORE_KEYS or not integer(e.get('value'),0,10000000):
            raise ValueError('Ungültiger Rekord.')
    elif kind=='frog-leaderboard':
        entries=e.get('entries')
        if not isinstance(entries,list) or not 1<=len(entries)<=5 or any(not isinstance(row,dict) or not re.fullmatch(r'frog-[a-z0-9-]{1,64}',str(row.get('id',''))) or not integer(row.get('score'),0,10000000) or not isinstance(row.get('at'),(int,float)) or isinstance(row['at'],bool) or not 0<=row['at']<=8640000000000000 for row in entries):
            raise ValueError('Ungültige Frosch-Bestenliste.')
    elif kind=='chicken-leaderboard':
        entries=e.get('entries')
        if not isinstance(entries,list) or not 1<=len(entries)<=5 or any(not isinstance(row,dict) or not re.fullmatch(r'chicken-[a-z0-9-]{1,64}',str(row.get('id',''))) or not integer(row.get('score'),-9007199254740991,9007199254740991) or not isinstance(row.get('at'),(int,float)) or isinstance(row['at'],bool) or not 0<=row['at']<=8640000000000000 for row in entries):
            raise ValueError('Ungültige Hühner-Bestenliste.')
    elif kind=='arcade-leaderboard':
        board=e.get('board');entries=e.get('entries')
        prefix=ARCADE_BOARDS.get(board) if isinstance(board,str) else None
        if not prefix or not isinstance(entries,list) or not 1<=len(entries)<=5 or any(not isinstance(row,dict) or not re.fullmatch(prefix+r'-[a-z0-9-]{1,64}',str(row.get('id',''))) or not integer(row.get('score'),0,10000000) or not isinstance(row.get('at'),(int,float)) or isinstance(row['at'],bool) or not 0<=row['at']<=8640000000000000 for row in entries):
            raise ValueError('Ungültige Spiele-Bestenliste.')
    elif kind=='win':
        if not valid_day(e.get('day')):
            raise ValueError('Ungültiger Spielgewinn.')
    elif kind!='spend':
        raise ValueError('Unbekanntes Ereignis.')
    return e

class Store:
    def __init__(self,path):
        self.path=path
        with self.connect() as db:
            db.executescript('''
            PRAGMA journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS groups(id TEXT PRIMARY KEY, baseline TEXT NOT NULL, correct INTEGER NOT NULL, earned INTEGER NOT NULL, every INTEGER NOT NULL, pool INTEGER NOT NULL, catalog TEXT NOT NULL);
            CREATE TABLE IF NOT EXISTS devices(token TEXT PRIMARY KEY, id TEXT UNIQUE NOT NULL, group_id TEXT NOT NULL, name TEXT NOT NULL, balance INTEGER NOT NULL DEFAULT 0, revoked INTEGER NOT NULL DEFAULT 0);
            CREATE TABLE IF NOT EXISTS events(seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT UNIQUE NOT NULL, group_id TEXT NOT NULL, device_id TEXT NOT NULL, body TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS events_group ON events(group_id,seq);
            CREATE TABLE IF NOT EXISTS pairs(code TEXT PRIMARY KEY, group_id TEXT NOT NULL, expires REAL NOT NULL);
            ''')
    @contextlib.contextmanager
    def connect(self):
        db=sqlite3.connect(self.path,timeout=15,isolation_level=None)
        db.row_factory=sqlite3.Row
        try:
            yield db
        finally:
            db.close()
    def device(self,db,token):
        row=db.execute('SELECT * FROM devices WHERE token=? AND revoked=0',(digest(token),)).fetchone()
        if row is None: raise PermissionError('Gerät nicht mehr verbunden. Bitte neu koppeln.')
        return row
    def add_device(self,db,group,name):
        token=secrets.token_hex(32);device=secrets.token_hex(16)
        db.execute('INSERT INTO devices(token,id,group_id,name) VALUES(?,?,?,?)',(digest(token),device,group,str(name or 'Gerät')[:60]))
        return token
    def response(self,db,device,since):
        group=db.execute('SELECT * FROM groups WHERE id=?',(device['group_id'],)).fetchone()
        events=[dict(seq=r['seq'],event=json.loads(r['body'])) for r in db.execute('SELECT seq,body FROM events WHERE group_id=? AND seq>? ORDER BY seq',(device['group_id'],since))]
        others=[dict(id=r['id'],name=r['name'],balance=r['balance']) for r in db.execute('SELECT id,name,balance FROM devices WHERE group_id=? AND revoked=0',(device['group_id'],))]
        result={'events':events,'cursor':events[-1]['seq'] if events else since,'wallet':device['balance'],'pool':group['pool'],'devices':others,'deviceId':device['id'],'catalog':group['catalog']}
        if since==0:result['baseline']=json.loads(group['baseline'])
        return result
    def call(self,path,body,token=''):
        with self.connect() as db:
            db.execute('BEGIN IMMEDIATE')
            try:
                if path=='create':
                    p=body.get('profile');catalog=str(body.get('catalog',''))[:100]
                    if not isinstance(p,dict) or not isinstance(p.get('config'),dict) or not isinstance(p.get('reward'),dict) or p.get('today') is not None:
                        raise ValueError('Ungültiger Ausgangsstand.')
                    # 'correct' counts learned seconds; a game costs 'every' minutes of it.
                    reward=p['reward'];correct=reward.get('learnedSeconds',0);every=p['config'].get('rewardEvery')
                    if not integer(correct,0,100000000) or not integer(every,1,100) or any(not integer(reward.get(k),0,10000000) for k in ['totalEarned','availablePlays']):raise ValueError('Ungültiger Ausgangsstand.')
                    # 'create' needs no credential: bound what it can store.
                    p={k:v for k,v in p.items() if k in PROFILE_KEYS};baseline=json.dumps(p)
                    if len(baseline)>MAX_PROFILE:raise ValueError('Ausgangsstand zu groß.')
                    if db.execute('SELECT COUNT(*) FROM groups').fetchone()[0]>=MAX_GROUPS:raise ValueError('Zu viele Profile auf dem Sync-Dienst.')
                    group=secrets.token_hex(16)
                    db.execute('INSERT INTO groups VALUES(?,?,?,?,?,?,?)',(group,baseline,correct,reward['totalEarned'],every,reward['availablePlays'],catalog))
                    token=self.add_device(db,group,body.get('name'))
                elif path=='join':
                    code=digest(str(body.get('code','')).upper().replace(' ', '').replace('-',''))
                    pair=db.execute('SELECT * FROM pairs WHERE code=? AND expires>?',(code,time.time())).fetchone()
                    if pair is None:raise ValueError('Kopplungscode ungültig oder abgelaufen.')
                    token=self.add_device(db,pair['group_id'],body.get('name'));db.execute('DELETE FROM pairs WHERE code=?',(code,))
                device=self.device(db,token)
                if path=='pair':
                    code=''.join(secrets.choice('ABCDEFGHJKLMNPQRSTUVWXYZ23456789') for _ in range(10))
                    db.execute('DELETE FROM pairs WHERE group_id=? OR expires<?',(device['group_id'],time.time()))
                    db.execute('INSERT INTO pairs VALUES(?,?,?)',(digest(code),device['group_id'],time.time()+600))
                    result={'code':code[:5]+'-'+code[5:],'expiresIn':600}
                elif path in ['create','join','sync']:
                    pending=body.get('events',[]) if path=='sync' else []
                    if not isinstance(pending,list) or len(pending)>200:raise ValueError('Zu viele Ereignisse auf einmal.')
                    for e in pending:
                        validate_event(e)
                        duplicate=db.execute('SELECT group_id,body FROM events WHERE id=?',(e['id'],)).fetchone()
                        if duplicate:
                            # After a restored backup another device of the group may hand the same event back.
                            if duplicate['group_id']!=device['group_id'] or json.loads(duplicate['body'])!=e:raise ValueError('Ereignis-ID bereits anders verwendet.')
                            continue
                        group=db.execute('SELECT * FROM groups WHERE id=?',(device['group_id'],)).fetchone()
                        if e['type'] in ('answer','miss'):
                            correct=group['correct']+e['learn'];delta=max(0,correct//(group['every']*60)-group['earned'])
                            db.execute('UPDATE groups SET correct=?,earned=earned+?,pool=pool+? WHERE id=?',(correct,delta,delta,device['group_id']))
                        elif e['type']=='config' and 'rewardEvery' in e['changes']:
                            every=e['changes']['rewardEvery'];db.execute('UPDATE groups SET every=?,earned=? WHERE id=?',(every,group['correct']//(every*60),device['group_id']))
                        elif e['type']=='spend':
                            # Normally a device-reserved credit. A game without one (e.g. the answer
                            # to a release got lost) is already played: never reject the batch for it,
                            # or the device could not sync again. Charge the pool if it still can.
                            if device['balance']>0:db.execute('UPDATE devices SET balance=balance-1 WHERE id=?',(device['id'],));device=self.device(db,token)
                            else:db.execute('UPDATE groups SET pool=pool-1 WHERE id=? AND pool>0',(device['group_id'],))
                        elif e['type']=='win':
                            # A second device may have won offline on the same day: keep the event, pay once.
                            paid=json.loads(group['baseline']).get('reward',{}).get('kioskWonDay')==e['day'] or any(json.loads(r['body']).get('day')==e['day'] for r in db.execute("SELECT body FROM events WHERE group_id=? AND body LIKE '%\"win\"%'",(device['group_id'],)) if json.loads(r['body']).get('type')=='win')
                            if not paid:db.execute('UPDATE groups SET pool=pool+? WHERE id=?',(WIN_PRIZE,device['group_id']))
                        db.execute('INSERT INTO events(id,group_id,device_id,body) VALUES(?,?,?,?)',(e['id'],device['group_id'],device['id'],json.dumps(e)))
                    if body.get('release'):
                        db.execute('UPDATE groups SET pool=pool+? WHERE id=?',(device['balance'],device['group_id']))
                        db.execute('UPDATE devices SET balance=0 WHERE id=?',(device['id'],));device=self.device(db,token)
                    if body.get('reserve',True) and not body.get('release') and device['balance']==0:
                        pool=db.execute('SELECT pool FROM groups WHERE id=?',(device['group_id'],)).fetchone()[0]
                        if pool>0:
                            db.execute('UPDATE groups SET pool=pool-1 WHERE id=?',(device['group_id'],));db.execute('UPDATE devices SET balance=1 WHERE id=?',(device['id'],))
                    since=body.get('since',0) if path=='sync' else 0
                    if not integer(since,0,2**53-1):raise ValueError('Ungültiger Synchronisationsstand.')
                    # The device names the event it knows at this position. If it is not there, the
                    # database is older than the device (restored backup): start over.
                    known=body.get('known') if path=='sync' else None
                    restart=bool(known) and since>0 and db.execute('SELECT 1 FROM events WHERE seq=? AND id=? AND group_id=?',(since,str(known),device['group_id'])).fetchone() is None
                    result=self.response(db,self.device(db,token),0 if restart else since)
                    if restart:result['restart']=True
                    result['accepted']=[e['id'] for e in pending]
                    if path in ['create','join']:result['token']=token
                elif path=='revoke':
                    # Reserved credits are deliberately NOT reclaimed: an offline
                    # revoked device might already have spent them before revocation.
                    target=body.get('deviceId',device['id'])
                    row=db.execute('SELECT * FROM devices WHERE id=? AND group_id=? AND revoked=0',(target,device['group_id'])).fetchone()
                    if row is None:raise ValueError('Gerät nicht gefunden.')
                    db.execute('UPDATE devices SET revoked=1 WHERE id=?',(target,));result={'ok':True}
                else:raise ValueError('Unbekannte Schnittstelle.')
                db.execute('COMMIT');return result
            except Exception:
                db.execute('ROLLBACK');raise

class Handler(BaseHTTPRequestHandler):
    def log_message(self,*args):
        pass  # No profile, bearer token, pairing code or request body in access logs.
    def send(self,status,data):
        raw=json.dumps(data,ensure_ascii=False).encode()
        self.send_response(status);self.send_header('Content-Type','application/json; charset=utf-8');self.send_header('Cache-Control','no-store');self.send_header('X-Content-Type-Options','nosniff');self.send_header('Content-Length',str(len(raw)));self.end_headers();self.wfile.write(raw)
    def do_GET(self):
        if self.path=='/health':self.send(200,{'ok':True,'protocol':1})
        else:self.send(404,{'error':'Nicht gefunden.'})
    def do_POST(self):
        # API is same-origin only. Apache additionally restricts the endpoint to LAN.
        if self.headers.get('Sec-Fetch-Site')=='cross-site':self.send(403,{'error':'Fremder Ursprung.'});return
        origin=self.headers.get('Origin')
        if origin and origin.split('://')[-1]!=self.headers.get('Host'):self.send(403,{'error':'Fremder Ursprung.'});return
        try:
            length=int(self.headers.get('Content-Length','0'))
            if not 0<length<=MAX_BODY:raise ValueError('Anfrage zu groß oder leer.')
            if not self.headers.get('Content-Type','').startswith('application/json'):raise ValueError('JSON erforderlich.')
            path=self.path.strip('/')
            if path in ['create','join']:
                address=self.headers.get('X-Forwarded-For',self.client_address[0]).split(',')[-1].strip()
                with self.server.rate_lock:
                    now=time.time();attempts=[t for t in self.server.rates.get(address,[]) if t>now-60]
                    if len(attempts)>=10:self.send(429,{'error':'Bitte eine Minute warten.'});return
                    self.server.rates[address]=attempts+[now]
            body=json.loads(self.rfile.read(length));token=self.headers.get('Authorization','').removeprefix('Bearer ')
            if not isinstance(body,dict):raise ValueError('JSON-Objekt erforderlich.')
            self.send(200,self.server.store.call(path,body,token))
        except PermissionError as e:self.send(401,{'error':str(e)})
        except (ValueError,TypeError,KeyError,AttributeError) as e:self.send(400,{'error':str(e) if isinstance(e,ValueError) else 'Ungültige Anfrage.'})
        except Exception:self.send(500,{'error':'Synchronisierung vorübergehend nicht verfügbar.'})

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--database',required=True);parser.add_argument('--port',type=int,default=8771);args=parser.parse_args()
    server=ThreadingHTTPServer(('127.0.0.1',args.port),Handler);server.store=Store(args.database);server.rates={};server.rate_lock=threading.Lock();server.serve_forever()
