#!/usr/bin/env python3
"""Consistent daily SQLite snapshots, restricted service-owned destination."""
import argparse
import datetime
import sqlite3
from pathlib import Path
p=argparse.ArgumentParser();p.add_argument('--database',required=True);p.add_argument('--directory',required=True);args=p.parse_args()
folder=Path(args.directory);folder.mkdir(mode=0o700,parents=True,exist_ok=True)
source=sqlite3.connect(args.database);target=sqlite3.connect(folder/('sync-'+datetime.date.today().isoformat()+'.sqlite3'))
try:source.backup(target)
finally:target.close();source.close()
for file in sorted(folder.glob('sync-????-??-??.sqlite3'),reverse=True)[14:]:file.unlink()
