#!/usr/bin/env python3
"""Local app server; optional --sync-db enables a disposable/private sync backend."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys
import threading

parser = argparse.ArgumentParser()
parser.add_argument('--port', type=int, default=8080)
parser.add_argument('--bind', default='127.0.0.1')
parser.add_argument('--sync-db')
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'server'))
from sync_server import Handler as ApiHandler, Store


class Handler(SimpleHTTPRequestHandler):
    def do_POST(self):
        if args.sync_db and self.path.startswith('/api/'):
            self.path = self.path[4:]
            ApiHandler.do_POST(self)
        else:
            self.send_error(404)

    def do_GET(self):
        if self.path.startswith('/api/'):
            if args.sync_db:
                self.path = self.path[4:]
                ApiHandler.do_GET(self)
            else:
                self.send_error(404)
        else:
            super().do_GET()

    def send(self, status, data):
        ApiHandler.send(self, status, data)


server = ThreadingHTTPServer((args.bind, args.port), partial(Handler, directory=str(root)))
if args.sync_db:
    server.store = Store(args.sync_db)
    server.rates = {}
    server.rate_lock = threading.Lock()
print(f'Musik: http://{args.bind}:{args.port}/index.html', flush=True)
server.serve_forever()
