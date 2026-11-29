# 사용: python3 build_mail.py data.json  →  mail.html, subject.txt 생성
# 모바일(폭 360px) 한 화면에 맞춘 4열 표: 종목 · 종가 · 판단(천기누설/융합 + 신호) · 박스
import json, re, sys, html
D = json.load(open(sys.argv[1], encoding='utf-8'))
esc = lambda s: html.escape(str(s))

def num(x):
    if x is None: return '-'
    return f'{x:,.0f}' if abs(x) >= 1000 else (f'{x:,.1f}' if abs(x) >= 100 else f'{x:,.2f}')

def short(t):
    """'종가가 EMA8·EMA13 위로 — 80% 매수 · 3선 중 2개 위 → 비중 80%' → 'EMA8·13↑ 80% 매수 → 80%'"""
    m = re.match(r'종가가 (.+?) (위로|아래로) — (.*)', t)
    if m:
        lines = m.group(1).replace('EMA', '').replace('·', '·')
        arrow = '↑' if m.group(2) == '위로' else '↓'
        rest = m.group(3)
        w = re.search(r'비중 (\d+%)', rest)
        a = re.search(r'(\d+%) (매수|매도)', rest)
        if '전량 매도' in rest:
            return f'EMA{lines}{arrow} 전량 매도'
        return f'EMA{lines}{arrow} ' + (f'{a.group(1)} {a.group(2)}' if a else '') + (f' → {w.group(1)}' if w else '')
    t = re.sub(r'\s*\(이후 천기누설 532 관리\)', '', t)
    return t if len(t) <= 34 else t[:33] + '…'

C = {'buy': '#15803d', 'hold': '#0f766e', 'sell': '#b91c1c', 'part': '#b45309', 'out': '#6b7280'}
def kind(l):
    l = str(l)
    if l.startswith('매수'): return 'buy'
    if l.startswith('100%'): return 'hold'
    if l.startswith('전량'): return 'sell'
    if l.startswith('부분') or l.startswith('일부'): return 'part'
    return 'out'
BOXC = {'inside': '#64748b', 'near': '#b45309', 'breakout': '#15803d', 'extended': '#0f766e', 'breakdown': '#b91c1c', 'none': '#9ca3af'}
BOXS = {'박스 내부': '내부', '하단 근접': '하단근접', '상단 돌파': '상단돌파', '상단 위(추격 금지)': '상단 위', '하단 이탈': '하단이탈', '박스 없음': '없음'}

groups = {'buy': [], 'sell': [], 'part': [], 'hold': [], 'out': []}
errs = []
for r in D['rows']:
    if r.get('err'):
        errs.append(r['tk']); continue
    k = kind(r['fus']) if kind(r['fus']) in ('buy', 'sell') else kind(r['chun'])
    groups[k].append(r)

TD = 'style="padding:6px 4px;border-bottom:1px solid #e5e7eb;vertical-align:top"'
TDN = 'style="padding:6px 4px;border-bottom:1px solid #e5e7eb;vertical-align:top;white-space:nowrap"'
def row(r):
    hot = r['vol'] is not None and r['vol'] >= D.get('volLabel', 1.5)
    cc = '#15803d' if r['chg'] >= 0 else '#b91c1c'
    kc, kf = kind(r['chun']), kind(r['fus'])
    if r['chun'] == r['fus']:
        judge = f'<b style="color:{C[kc]}">{esc(r["chun"])}</b>'
    else:
        judge = f'<b style="color:{C[kc]}">천 {esc(r["chun"])}</b> · <b style="color:{C[kf]}">융 {esc(r["fus"])}</b>'
    sig = r['sigF'] if r['sigF'] else r['sigN']
    sigt = ''.join(f'<div style="font-size:11px;color:#374151">{esc(short(x))}</div>' for x in sig[:2])
    stale = f'<div style="font-size:10px;color:#b91c1c">데이터 {esc(r["stale"][5:])}</div>' if r.get('stale') else ''
    vol = f'<div><span style="font-size:10px;background:#fef3c7;color:#92400e;padding:0 3px">거래량 {r["vol"]:.1f}x</span></div>' if hot else ''
    stg = f'{r["stage"]}단계' if r['stage'] else '-'
    box = f'<span style="color:{BOXC.get(r["st"], "#64748b")}">{esc(BOXS.get(r["box"], r["box"]))}</span>'
    rng = f'<div style="font-size:10px;color:#9ca3af">{num(r["top"])}/{num(r["bot"])}</div>' if r['top'] is not None else ''
    return ('<tr>'
        f'<td {TD}><b style="font-size:13px">{esc(r["tk"])}</b><div style="font-size:10px;color:#6b7280">{stg}</div>{stale}{vol}</td>'
        f'<td {TDN} align="right">{num(r["c"])}<div style="font-size:11px;color:{cc}">{r["chg"]:+.1f}%</div></td>'
        f'<td {TD}>{judge}{sigt}</td>'
        f'<td {TDN}>{box}{rng}</td>'
        '</tr>')

TITLE = {'buy': '🟢 매수 신호', 'sell': '🔴 매도·손절 신호', 'part': '🟠 부분 보유', 'hold': '🔵 보유 중', 'out': '⚪ 관망'}
TH = 'style="padding:5px 4px;background:#f1f5f9;color:#475569;font-size:11px;font-weight:600;text-align:left"'
body = ''
for g in ('buy', 'sell', 'part', 'hold', 'out'):
    if not groups[g]: continue
    body += (f'<tr><td colspan="4" style="padding:10px 4px 4px;font-size:13px;font-weight:700;color:#111827">{TITLE[g]} ({len(groups[g])})</td></tr>'
             f'<tr><th {TH}>종목</th><th style="padding:5px 4px;background:#f1f5f9;color:#475569;font-size:11px;font-weight:600;text-align:right">종가</th><th {TH}>판단 · 신호</th><th {TH}>박스</th></tr>')
    body += ''.join(row(r) for r in groups[g])

stale = [r['tk'] + '(' + r['stale'][5:] + ')' for r in D['rows'] if r.get('stale')]
note = []
if errs: note.append('시세 오류: ' + ', '.join(errs))
if stale: note.append('수집 지연: ' + ', '.join(stale))
fs = D['fname'].split(' ', 1)
src = D.get('source') or 'GitHub 시세 수집(kjc-chart-data)으로 천기누설 StageBox 차트와 같은 엔진·설정을 계산'
out = ('<div style="font-family:\'Malgun Gothic\',Arial,sans-serif;color:#111827;max-width:480px">'
    f'<div style="font-size:16px;font-weight:700">천기누설 · Stage Box 종목 현황</div>'
    f'<div style="font-size:12px;color:#6b7280;margin:2px 0 6px">{esc(D.get("label") or D["date"])} 종가 기준 · 융합 = {esc(fs[0])}</div>'
    f'<div style="font-size:12px;background:#f8fafc;border:1px solid #e5e7eb;border-radius:6px;padding:6px 8px">'
    f'<b style="color:#15803d">매수 {len(groups["buy"])}</b> · <b style="color:#b91c1c">매도 {len(groups["sell"])}</b> · '
    f'<b style="color:#0f766e">보유 {len(groups["hold"]) + len(groups["part"])}</b> · <b style="color:#6b7280">관망 {len(groups["out"])}</b>'
    + (f'<div style="color:#b91c1c;margin-top:2px">{esc(" · ".join(note))}</div>' if note else '') + '</div>'
    '<table style="width:100%;border-collapse:collapse;font-size:12px;margin-top:4px">' + body + '</table>'
    '<div style="font-size:10px;color:#9ca3af;margin-top:8px;line-height:1.5">판단 = 천기누설·융합 상태 (다르면 천/융 따로 표시) · 신호 EMA8·13↑ = 종가가 그 선 위로 · '
    '박스 숫자 = 상단/하단 · 거래량은 50일 평균의 ' + str(D.get('volLabel', 1.5)) + '배 이상만 표시<br>'
    f'{esc(src)}한 자동 메일 · 교육·연구용 시뮬레이션이며 매매 판단과 책임은 본인에게 있습니다.</div></div>')
open('mail.html', 'w', encoding='utf-8').write(out)
n = len(D['rows'])
subj = f'[천기누설·StageBox] {D.get("label") or D["date"]} 종목 현황 ({n}종목' + (f' · 매수 {len(groups["buy"])}' if groups['buy'] else '') + (f' · 매도 {len(groups["sell"])}' if groups['sell'] else '') + ')'
open('subject.txt', 'w', encoding='utf-8').write(subj)
print(subj, len(out))
