"""S&P500 · 나스닥100 · 다우30 거래량 급증 + 상승 종목 스캔
거래량 배수 = 그날 거래량 ÷ 직전 50거래일 평균 (차트와 같은 방식)"""
import io, json, datetime as dt
import urllib.request
import pandas as pd, yfinance as yf

UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0 Safari/537.36"}
def wiki(url):
    req = urllib.request.Request(url, headers=UA)
    return pd.read_html(io.StringIO(urllib.request.urlopen(req, timeout=60).read().decode("utf-8")))

idx = {}
def add(tks, name):
    for t in tks:
        t = str(t).strip().upper().replace(".", "-")
        if t and t != "NAN":
            idx.setdefault(t, []).append(name)

def pick(url, name, lo, hi):
    for tb in wiki(url):
        cols = [c for c in tb.columns if any(w in str(c) for w in ("Symbol", "Ticker"))]
        if cols and lo <= len(tb) <= hi:
            add(tb[cols[0]], name); return
    print("목록 못 읽음:", name)

pick("https://en.wikipedia.org/wiki/List_of_S%26P_500_companies", "S&P500", 480, 520)
pick("https://en.wikipedia.org/wiki/Nasdaq-100", "NASDAQ100", 95, 110)
if not any("NASDAQ100" in v for v in idx.values()): add("ADBE AMD ABNB ALNY GOOGL GOOG AMZN AEP AMGN ADI AAPL AMAT APP ARM ASML ALAB ADSK ADP AXON BKR BKNG AVGO CDNS CTAS CSCO CCEP CMCSA CEG CPRT CRWV COST CRWD CSX DDOG DXCM FANG DASH EA EXC FAST FER FTNT GEHC GILD HON IDXX INTC INTU ISRG KDP KLAC KHC LRCX LIN LITE MAR MRVL MELI META MCHP MU MSFT MSTR MDLZ MPWR MNST NBIS NFLX NVDA NXPI ORLY ODFL PCAR PLTR PANW PAYX PYPL PDD PEP QCOM REGN RKLB ROP ROST SNDK STX SHOP SBUX SNPS TMUS TTWO TER TSLA TXN TRI VRTX WMT WBD WDC WDAY XEL".split(), "NASDAQ100")
if not any("DOW30" in v for v in idx.values()): add("AAPL AMGN AMZN AXP BA CAT CRM CSCO CVX DIS GS HD HON IBM JNJ JPM KO MCD MMM MRK MSFT NKE NVDA PG SHW TRV UNH V VZ WMT".split(), "DOW30")
pick("https://en.wikipedia.org/wiki/Dow_Jones_Industrial_Average", "DOW30", 28, 32)
print({k: sum(k in v for v in idx.values()) for k in ("S&P500", "NASDAQ100", "DOW30")})

tks = sorted(idx)
df = yf.download(tks, period="6mo", interval="1d", auto_adjust=False, group_by="ticker", threads=True, progress=False)
rows = []
for t in tks:
    try:
        d = df[t].dropna(subset=["Close", "Volume"])
    except KeyError:
        continue
    if len(d) < 60: continue
    for k in range(1, 6):  # 최근 5거래일
        i = len(d) - k
        avg = d["Volume"].iloc[i-50:i].mean()
        if not avg: continue
        r = float(d["Volume"].iloc[i] / avg)
        c, pc, o = float(d["Close"].iloc[i]), float(d["Close"].iloc[i-1]), float(d["Open"].iloc[i])
        rows.append({"t": t, "idx": idx[t], "date": d.index[i].strftime("%Y-%m-%d"), "ratio": round(r, 2),
                     "close": round(c, 2), "chg": round((c/pc-1)*100, 2), "fromOpen": round((c/o-1)*100, 2),
                     "vol": int(d["Volume"].iloc[i]), "avg50": int(avg)})
out = {"generated": dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%MZ"), "universe": len(tks),
       "rows": [r for r in rows if r["ratio"] >= 1.5]}
json.dump(out, open("scan/volume_scan.json", "w"), ensure_ascii=False, indent=0)
print("saved", len(out["rows"]))
