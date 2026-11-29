# 사용: python3 build_mail.py data.json  →  mail.html, subject.txt 생성
import json, sys, html
D = json.load(open(sys.argv[1], encoding='utf-8'))
esc = lambda s: html.escape(str(s))
fmt = lambda x: '-' if x is None else f'{x:,.2f}'
SC = {'inside': '#475569', 'near': '#b45309', 'breakout': '#15803d', 'extended': '#0f766e', 'breakdown': '#b91c1c', 'none': '#6b7280'}
CC = [('매수', '#15803d'), ('100% 보유', '#0f766e'), ('부분 보유', '#b45309'), ('일부 매도', '#b45309'), ('전량', '#b91c1c'), ('관망', '#6b7280'), ('진입 대기', '#6b7280')]
def col(l):
    for k, c in CC:
        if str(l).startswith(k): return c
    return '#374151'
td = ''
tdw = 'class="w"'
th = ''
STYLE = '<style>.rp td{padding:5px 7px;border-bottom:1px solid #e5e7eb;white-space:nowrap}.rp td.w{white-space:normal;font-size:12px;color:#374151}.rp th{padding:6px 7px;background:#1f2937;color:#fff;text-align:left;white-space:nowrap}.rp .v{background:#fef3c7;color:#92400e;padding:1px 4px}</style>'
buys, sells, errs, body = [], [], [], ''
for r in D['rows']:
    if r.get('err'):
        errs.append(r['tk']); body += f'<tr><td{td}><b>{esc(r["tk"])}</b></td><td{td} colspan="8"><span style="color:#b91c1c">시세 오류</span></td></tr>'; continue
    if '매수' in r['chun'] or '매수' in r['fus']: buys.append(r['tk'])
    if any(w in r['chun'] + r['fus'] for w in ('매도', '손절')): sells.append(r['tk'])
    sig = []
    if r['sigN']: sig.append('천기: ' + ' / '.join(r['sigN']))
    if r['sigF'] and r['sigF'] != r['sigN']: sig.append('융합: ' + ' / '.join(r['sigF']))
    v = r['vol']; hot = v is not None and v >= D.get('volLabel', 1.5)
    vt = '-' if v is None else (f'<b class="v">{v:.1f}x</b>' if hot else f'{v:.1f}x')
    cc = '#15803d' if r['chg'] >= 0 else '#b91c1c'
    body += ('<tr>' + f'<td{td}><b>{esc(r["tk"])}</b>' + (f'<br><small style="color:#b91c1c">데이터 {esc(r["stale"])}</small>' if r.get('stale') else '') + '</td>'
        + f'<td{td} align="right">{fmt(r["c"])} <span style="color:{cc}">{r["chg"]:+.1f}%</span></td>'
        + f'<td{td}>{str(r["stage"]) + "단계" if r["stage"] else "-"}</td>'
        + f'<td{td}><b style="color:{col(r["chun"])}">{esc(r["chun"])}</b></td>'
        + f'<td{td}><b style="color:{col(r["fus"])}">{esc(r["fus"])}</b></td>'
        + f'<td{td}><span style="color:{SC.get(r["st"], "#374151")}">{esc(r["box"])}</span></td>'
        + f'<td{td} align="right">{fmt(r["top"])} / {fmt(r["bot"])}</td>'
        + f'<td{td} align="right">{vt}</td>'
        + f'<td {tdw}>{"<br>".join(esc(x) for x in sig) if sig else "-"}</td></tr>')
heads = ['종목', '종가 (등락)', '단계', '천기누설', '융합', 'Stage Box', '박스 상단 / 하단', '거래량', '오늘 신호']
out = (STYLE + '<div class="rp" style="font-family:\'Malgun Gothic\',Arial,sans-serif;font-size:13px;color:#111827">'
    f'<h2 style="margin:0 0 4px;font-size:17px">천기누설 · Stage Box 종목 현황 — {esc(D["date"])} 종가 기준{" (장중 미확정 포함)" if D.get("live") else ""}</h2>'
    f'<div style="color:#6b7280;margin-bottom:8px">융합 칸 = {esc(D["fname"])} · 거래량 = 50일 평균 대비 ({D.get("volLabel", 1.5)}배 이상 강조) · 오늘 신호 = 규칙 시뮬레이션</div>'
    f'<div style="margin-bottom:8px"><b>오늘 매수 신호:</b> {", ".join(buys) or "없음"} &nbsp; <b>매도·손절 신호:</b> {", ".join(sells) or "없음"}'
    + (f' &nbsp; <b style="color:#b91c1c">시세 오류:</b> {", ".join(errs)}' if errs else '')
    + (f' &nbsp; <b style="color:#b91c1c">수집 지연:</b> ' + ", ".join(r["tk"] + "(" + r["stale"] + ")" for r in D["rows"] if r.get("stale")) if any(r.get("stale") for r in D["rows"]) else '') + '</div>'
    '<table style="border-collapse:collapse;font-size:13px"><thead><tr>' + ''.join(f'<th{th}>{h}</th>' for h in heads) + '</tr></thead><tbody>'
    + body + '</tbody></table>'
    '<div style="color:#9ca3af;font-size:11px;margin-top:10px">GitHub 시세 수집(kjc-chart-data) 일봉으로 천기누설 StageBox 차트와 같은 엔진·설정을 계산한 자동 메일입니다. 교육·연구용 시뮬레이션이며 매매 판단과 책임은 본인에게 있습니다.</div></div>')
open('mail.html', 'w', encoding='utf-8').write(out)
subj = f'[천기누설·StageBox] {D["date"]} 종목 현황 ({len(D["rows"])}종목' + (f' · 매수 {len(buys)}' if buys else '') + (f' · 매도 {len(sells)}' if sells else '') + ')'
open('subject.txt', 'w', encoding='utf-8').write(subj)
print(subj, len(out))
