#!/usr/bin/env python3
"""
KJC 차트용 미국주식 일봉 데이터 수집기
─────────────────────────────────────────────
tickers.txt 를 읽어 yfinance 로 6년치 일봉을 받아
data/<TICKER>.json 과 data/index.json 을 만든다.

- API 키 불필요 (yfinance)
- 6년치인 이유: 일봉 240선(1년), 주봉 240선(4.6년), 월봉 72선(6년)을
  모두 계산할 수 있는 최소 길이
- OHLC 는 액면분할 반영(수정주가), 배당 미반영 — 일반 HTS 차트와 같은 기준
"""

import json
import os
import sys
import time
from datetime import datetime, timezone
from zoneinfo import ZoneInfo

import yfinance as yf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
TICKER_FILE = os.path.join(ROOT, "tickers.txt")

PERIOD = "max"   # 상장 이후 전체 (2026-11-08 변경, 기존 6y)
MAX_RETRY = 3
SLEEP = 1.2
DIVS = {}        # 티커 → 최근 배당 [[배당락일, 주당 배당금], ...] (천기누설 차트의 배당 조정용 — rows 는 그대로)


def read_tickers():
    if not os.path.exists(TICKER_FILE):
        print(f"[!] {TICKER_FILE} 이 없습니다.", file=sys.stderr)
        return []
    out = []
    with open(TICKER_FILE, encoding="utf-8") as f:
        for line in f:
            s = line.split("#")[0].strip().upper()
            if s and s not in out:
                out.append(s)
    return out


def fetch(ticker):
    """일봉 OHLCV 를 [[date, o, h, l, c, v], ...] 로 반환. 실패하면 None."""
    for attempt in range(1, MAX_RETRY + 1):
        try:
            df = yf.Ticker(ticker).history(
                period=PERIOD, interval="1d", auto_adjust=False, raise_errors=False
            )
            if df is None or df.empty:
                raise ValueError("빈 응답")

            try:
                dv = df["Dividends"]
                DIVS[ticker] = [[i.strftime("%Y-%m-%d"), round(float(x), 6)] for i, x in dv[dv > 0].items()][-40:]
            except Exception as e:  # noqa: BLE001
                print(f"    · 배당 내역 없음(무시): {e}", file=sys.stderr)

            rows = []
            for idx, r in df.iterrows():
                try:
                    o, h, l, c = float(r["Open"]), float(r["High"]), float(r["Low"]), float(r["Close"])
                except (KeyError, TypeError, ValueError):
                    continue
                if not all(map(_finite, (o, h, l, c))):
                    continue
                v = r.get("Volume", 0)
                try:
                    v = int(v) if _finite(float(v)) else 0
                except (TypeError, ValueError):
                    v = 0
                rows.append([
                    idx.strftime("%Y-%m-%d"),
                    round(o, 4), round(h, 4), round(l, 4), round(c, 4), v,
                ])

            if len(rows) < 60:
                raise ValueError(f"행이 너무 적음 ({len(rows)})")
            return _fill_missing(ticker, _drop_partial(_merge_recent(ticker, rows)))

        except Exception as e:  # noqa: BLE001 - 어떤 실패든 재시도 대상
            print(f"    시도 {attempt}/{MAX_RETRY} 실패: {e}", file=sys.stderr)
            if attempt < MAX_RETRY:
                time.sleep(SLEEP * attempt * 2)
    return None


def _drop_partial(rows):
    """정규장 마감 전에 실행되면 오늘 일봉은 덜 채워진 값이므로 저장하지 않는다 (앱은 실시간 시세로 오늘 봉을 그림)."""
    ny = datetime.now(ZoneInfo("America/New_York"))
    if rows and rows[-1][0] == ny.strftime("%Y-%m-%d") and ny.hour * 60 + ny.minute < 16 * 60 + 5:
        return rows[:-1]
    return rows


def _fill_missing(ticker, rows, today=None):
    """Yahoo 일봉이 최근 하루를 통째로 빼고 오는 일이 있다 (2026-12-23 수집에서 전 종목 12-22 누락).
    전에 받아 둔 일봉 → 30분봉(정규장 13개)을 묶은 값 순으로 채운다. 가격 기준이 다르면(분할 등) 채우지 않는다."""
    have = {r[0]: r for r in rows}
    first = rows[-25][0] if len(rows) >= 25 else rows[0][0]
    today = today or datetime.now(ZoneInfo("America/New_York")).strftime("%Y-%m-%d")

    def load(folder):
        try:
            with open(os.path.join(ROOT, folder, ticker + ".json"), encoding="utf-8") as f:
                return json.load(f).get("rows", [])
        except (OSError, ValueError):
            return []

    days = {}
    for r in load("data30"):
        days.setdefault(r[0][:10], []).append(r)
    m30 = [[d, b[0][1], max(x[2] for x in b), min(x[3] for x in b), b[-1][4], sum(x[5] for x in b)]
           for d, b in days.items() if d < today and b[0][0].endswith("09:30") and len(b) in (7, 13)]
    for name, old in (("이전 일봉", load("data")[:-1]), ("30분봉", m30)):
        both = [r for r in old if r[0] in have and r[0] >= first][-10:]
        if len(both) < 3 or any(abs(r[4] / have[r[0]][4] - 1) > 0.01 for r in both):
            continue
        for r in old:
            if r[0] > first and r[0] not in have:
                have[r[0]] = r
                print(f"    · 빠진 날 보충: {ticker} {r[0]} ({name})")
    return [have[k] for k in sorted(have)]


def _merge_recent(ticker, rows):
    """period=max 응답이 최근 며칠을 빠뜨리는 경우(예: SNDK 11-19 이후 누락)가 있어
    최근 1개월을 따로 받아 더 새로운 날짜를 이어 붙인다 (같은 날짜는 최근 응답으로 덮어씀)."""
    try:
        df = yf.Ticker(ticker).history(period="1mo", interval="1d", auto_adjust=False, raise_errors=False)
        if df is None or df.empty:
            return rows
        recent = {}
        for idx, r in df.iterrows():
            try:
                o, h, l, c = float(r["Open"]), float(r["High"]), float(r["Low"]), float(r["Close"])
            except (KeyError, TypeError, ValueError):
                continue
            if not all(map(_finite, (o, h, l, c))):
                continue
            v = r.get("Volume", 0)
            try:
                v = int(v) if _finite(float(v)) else 0
            except (TypeError, ValueError):
                v = 0
            recent[idx.strftime("%Y-%m-%d")] = [idx.strftime("%Y-%m-%d"), round(o, 4), round(h, 4), round(l, 4), round(c, 4), v]
        if not recent:
            return rows
        first = min(recent)
        merged = [r for r in rows if r[0] < first] + [recent[k] for k in sorted(recent)]
        if merged[-1][0] != rows[-1][0]:
            print(f"    · 최근 구간 보정: {rows[-1][0]} → {merged[-1][0]}")
        return merged
    except Exception as e:  # noqa: BLE001
        print(f"    · 최근 구간 보정 실패(무시): {e}", file=sys.stderr)
        return rows


# ───────────── 무료 보조 출처 (Yahoo 가 특정 종목의 최근 날짜를 빠뜨릴 때만 사용)
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
      "Accept": "application/json, text/plain, */*", "Accept-Language": "en-US,en;q=0.9"}


def _num(x):
    return float(str(x).replace("$", "").replace(",", "").strip())


def _from_nasdaq(ticker, since):
    """api.nasdaq.com 무료 일봉 (최근 3개월) → [[date,o,h,l,c,v], ...]"""
    import urllib.request
    url = (f"https://api.nasdaq.com/api/quote/{ticker}/historical?assetclass=stocks"
           f"&fromdate={since}&limit=120")
    for cls in ("stocks", "etf"):
        req = urllib.request.Request(url.replace("assetclass=stocks", f"assetclass={cls}"), headers=UA)
        with urllib.request.urlopen(req, timeout=12) as r:
            j = json.loads(r.read().decode("utf-8"))
        rows = (((j or {}).get("data") or {}).get("tradesTable") or {}).get("rows") or []
        out = []
        for r in rows:
            try:
                m, d, y = r["date"].split("/")
                out.append([f"{y}-{m}-{d}", _num(r["open"]), _num(r["high"]), _num(r["low"]), _num(r["close"]),
                            int(_num(r.get("volume") or 0))])
            except (KeyError, ValueError, AttributeError):
                continue
        if out:
            return sorted(out)
    return []


def _get_json(url):
    import urllib.request
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=12) as r:
        return json.loads(r.read().decode("utf-8"))


def _from_jangwon(ticker):
    """장원 차트가 같은 Yahoo 기준으로 모은 일봉 (공개 저장소)"""
    return _get_json(f"https://raw.githubusercontent.com/k91542184-svg/jangwon-chart/main/data/daily/{ticker}.json")["rows"][-60:]


def _from_cnbc(ticker):
    """CNBC 1년 일봉 (거래량 0 = 미확정 값은 제외)"""
    pb = _get_json(f"https://ts-api.cnbc.com/harmony/app/charts/1Y.json?symbol={ticker.replace('-', '.')}")["barData"]["priceBars"]
    out = []
    for r in pb[-60:]:
        d, v = str(r["tradeTime"]), int(float(r.get("volume") or 0))
        o, h, l, c = (float(r[k]) for k in ("open", "high", "low", "close"))
        if v > 0 and min(o, h, l, c) > 0:
            out.append([f"{d[:4]}-{d[4:6]}-{d[6:8]}", o, h, l, c, v])
    return out


def _from_stooq(ticker):
    """stooq.com 무료 CSV 일봉 → [[date,o,h,l,c,v], ...]"""
    import urllib.request
    req = urllib.request.Request(f"https://stooq.com/q/d/l/?s={ticker.lower().replace('-', '.')}.us&i=d", headers=UA)
    with urllib.request.urlopen(req, timeout=30) as r:
        txt = r.read().decode("utf-8", "replace")
    out = []
    for line in txt.splitlines()[1:]:
        p = line.split(",")
        if len(p) < 6:
            continue
        try:
            out.append([p[0], float(p[1]), float(p[2]), float(p[3]), float(p[4]), int(float(p[5] or 0))])
        except ValueError:
            continue
    return out[-120:]


def _done_days(n=15):
    """이미 끝난 최근 n 거래일 (NYSE 휴장일 제외, 마감 30분 뒤부터 그날 포함)"""
    from datetime import date, timedelta
    from zoneinfo import ZoneInfo

    def cal(y):
        def nth(m, wd, k):  # wd: 월=0
            f = date(y, m, 1)
            return f + timedelta(days=(wd - f.weekday()) % 7 + 7 * (k - 1))

        def obs(m, d):
            x = date(y, m, d)
            return x - timedelta(days=1) if x.weekday() == 5 else x + timedelta(days=1) if x.weekday() == 6 else x
        a, b, c = y % 19, y // 100, y % 100
        h = (19 * a + b - b // 4 - (b - (b + 8) // 25 + 1) // 3 + 15) % 30
        l = (32 + 2 * (b % 4) + 2 * (c // 4) - h - c % 4) % 7
        e = h + l - 7 * ((a + 11 * h + 22 * l) // 451) + 114
        may31 = date(y, 5, 31)
        off = {nth(1, 0, 3), nth(2, 0, 3), date(y, e // 31, e % 31 + 1) - timedelta(days=2),
               may31 - timedelta(days=may31.weekday()), obs(6, 19), obs(7, 4), nth(9, 0, 1), nth(11, 3, 4), obs(12, 25)}
        if date(y, 1, 1).weekday() != 5:
            off.add(obs(1, 1))
        return off
    now = datetime.now(ZoneInfo("America/New_York"))
    d, out = now.date(), []
    if now.hour * 60 + now.minute < 990:
        d -= timedelta(days=1)
    while len(out) < n:
        if d.weekday() < 5 and d not in cal(d.year):
            out.append(d.isoformat())
        d -= timedelta(days=1)
    return out


def patch_laggers(index):
    """끝난 거래일인데 Yahoo 가 빠뜨린 날짜(마감 뒤 몇 시간 동안 종가를 빈 값으로 보내는 일이 있음)를 무료 보조 출처로 채운다.
    겹치는 날짜의 종가가 Yahoo 값과 1% 넘게 다르면(분할·수정주가 차이) 쓰지 않는다."""
    if not index:
        return
    days = _done_days()
    latest = days[0]
    fails = {}   # 응답 없는 출처는 두 번 실패하면 이번 실행에서 더 쓰지 않음
    for t in index:
        tk, path = t["t"], os.path.join(DATA, f"{t['t']}.json")
        try:
            with open(path, encoding="utf-8") as f:
                doc = json.load(f)
        except Exception:  # noqa: BLE001
            continue
        rows = doc["rows"]
        have = {r[0]: r for r in rows}
        need = [d for d in days if d > rows[0][0] and d not in have]
        if not need:
            continue
        since = rows[-30][0] if len(rows) > 30 else rows[0][0]
        for name, getter in (("장원 차트", lambda: _from_jangwon(tk)), ("cnbc", lambda: _from_cnbc(tk)),
                             ("nasdaq", lambda: _from_nasdaq(tk, since)), ("stooq", lambda: _from_stooq(tk))):
            need = [d for d in need if d not in have]
            if not need or fails.get(name, 0) >= 2:
                continue
            try:
                ext = getter()
            except Exception as e:  # noqa: BLE001
                print(f"    · {tk} 보조 출처 {name} 실패: {e}", file=sys.stderr)
                fails[name] = fails.get(name, 0) + 1
                continue
            ext = [r for r in ext if r[0] <= latest]
            common = [r for r in ext if r[0] in have and r[0] >= since]
            if not common:
                print(f"    · {tk} {name}: 겹치는 날짜 없음 — 사용 안 함", file=sys.stderr)
                continue
            if any(abs(r[4] - have[r[0]][4]) / have[r[0]][4] > 0.01 for r in common[-5:]):
                print(f"    · {tk} {name}: 기존 종가와 1% 넘게 달라 사용 안 함", file=sys.stderr)
                continue
            new = [r for r in ext if r[0] in need]
            if not new:
                continue
            have.update({r[0]: r for r in new})
            doc["rows"] = [have[k] for k in sorted(have)]
            doc["source"] = doc.get("source", "") + f" · {new[0][0]}~{new[-1][0]} {name} 보완"
            write_json(path, doc)
            t.update({"n": len(doc["rows"]), "to": doc["rows"][-1][0], "last": doc["rows"][-1][4], "patched": name})
            print(f"    ✓ {tk} {name} 보완: {', '.join(r[0] for r in new)}")


def _finite(x):
    return x == x and x not in (float("inf"), float("-inf"))


def write_json(path, obj):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(obj, f, ensure_ascii=False, separators=(",", ":"))
    os.replace(tmp, path)


def main():
    tickers = read_tickers()
    if not tickers:
        print("[!] 수집할 티커가 없습니다.", file=sys.stderr)
        return 1

    os.makedirs(DATA, exist_ok=True)
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    index, failed = [], []

    print(f"[i] {len(tickers)}개 티커 · {PERIOD} 일봉 수집 시작")
    for i, tk in enumerate(tickers, 1):
        print(f"[{i}/{len(tickers)}] {tk}")
        rows = fetch(tk)
        if rows is None:
            failed.append(tk)
            print(f"    ✗ 실패 — 기존 파일을 유지합니다", file=sys.stderr)
            continue

        write_json(os.path.join(DATA, f"{tk}.json"), {
            "ticker": tk,
            "updated": now,
            "source": "yfinance (Yahoo Finance) · 액면분할 반영 · 배당 미반영",
            "fields": ["t", "o", "h", "l", "c", "v"],
            "div": DIVS.get(tk, []),
            "rows": rows,
        })
        index.append({
            "t": tk,
            "n": len(rows),
            "from": rows[0][0],
            "to": rows[-1][0],
            "last": rows[-1][4],
        })
        print(f"    ✓ {len(rows)}행 · {rows[0][0]} ~ {rows[-1][0]} · 종가 {rows[-1][4]}")
        time.sleep(SLEEP)

    # Yahoo 가 최근 날짜를 빠뜨린 종목만 무료 보조 출처(Nasdaq → Stooq)로 채움
    patch_laggers(index)

    # 목록에서 빠진 티커의 옛 파일은 남겨두되 index 에서는 제외한다
    write_json(os.path.join(DATA, "index.json"), {
        "updated": now,
        "period": PERIOD,
        "count": len(index),
        "failed": failed,
        "tickers": sorted(index, key=lambda x: x["t"]),
    })

    print(f"\n[i] 성공 {len(index)} · 실패 {len(failed)}")
    if failed:
        print(f"[!] 실패 목록: {', '.join(failed)}", file=sys.stderr)
    # 전부 실패했을 때만 워크플로를 실패로 표시한다
    return 1 if index == [] else 0


if __name__ == "__main__":
    sys.exit(main())
