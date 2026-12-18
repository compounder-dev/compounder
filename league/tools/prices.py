"""Build a dated snapshot of adjusted US closes and split-adjusted prices for the game.
The same script exports a small data file for an existing offline league.
"""
from datetime import datetime, date, timezone, timedelta
from pathlib import Path
from zoneinfo import ZoneInfo
import argparse, json, time
from urllib.request import Request, urlopen

HERE=Path(__file__).resolve().parent.parent
SYMS="NVDA AMD PLTR TSLA RKLB MU TSM GOOGL MSFT AMZN META COIN CEG COST SPOT GLD SPY AVGO ASML NFLX".split()
NY=ZoneInfo("America/New_York")
def quote_days(sym,day,folder):
    start=datetime(2024,6,1,tzinfo=timezone.utc)
    end=datetime.combine(day+timedelta(days=1),datetime.min.time(),timezone.utc)
    cached=folder/f"{sym}-{day}.json"
    if not cached.exists():
        uri=f"https://query1.finance.yahoo.com/v8/finance/chart/{sym}?period1={int(start.timestamp())}&period2={int(end.timestamp())}&interval=1d"
        r=Request(uri,headers={'User-Agent':'Mozilla/5.0'})
        with urlopen(r,timeout=18) as conn: raw=conn.read()
        if json.loads(raw)["chart"]["error"]: raise ValueError(sym)
        cached.write_bytes(raw)
        time.sleep(.38)
    data=json.loads(cached.read_text())["chart"]["result"][0]
    if data['meta']['currency']!='USD' or data['meta']['symbol']!=sym: raise ValueError(sym)
    adj,raw=data["indicators"]["adjclose"][0]["adjclose"],data["indicators"]["quote"][0]["close"]
    values={datetime.fromtimestamp(t,NY).date().isoformat():[round(a,6),round(r,6)] for t,a,r in zip(data["timestamp"],adj,raw,strict=True) if a and r and a>0 and r>0}
    return values

def collect(day):
    if day>=datetime.now(NY).date(): raise ValueError('Use a finished New York trading day')
    out={}
    folder=HERE/'cache'/'prices'
    folder.mkdir(parents=True,exist_ok=True)
    for sym in SYMS:
        out[sym]=quote_days(sym,day,folder)
        print(sym,max(out[sym]),len(out[sym]),flush=True)
    last={max(a) for a in out.values()}
    if len(last)!=1: raise ValueError(f'Conflicting dates {last}')
    days=sorted(set.intersection(*(set(v) for v in out.values())))
    if last!={day.isoformat()} or len(days)<520: raise ValueError('Choose a common trading day')
    return {'through':day.isoformat(),'days':days,'series':{s:[marks[d] for d in days] for s,marks in out.items()}}
if __name__=='__main__':
    p=argparse.ArgumentParser()
    p.add_argument('through',type=date.fromisoformat)
    p.add_argument('destination',type=Path)
    args=p.parse_args()
    if args.destination.exists():raise FileExistsError(args.destination)
    snap=collect(args.through)
    args.destination.write_text(json.dumps(snap,separators=(',',':'))+'\n')
