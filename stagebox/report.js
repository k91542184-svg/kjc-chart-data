// 사용: node report.js <engine.js> <config.json> <데이터 폴더 또는 URL>  → data.json 출력
// 데이터: GitHub k91542184-svg/kjc-chart-data 의 data/<T>.json (fields t,o,h,l,c,v · 액면분할 반영 · 배당 미반영)
const fs = require('fs');
const [engPath, cfgPath, src] = process.argv.slice(2);
const module_ = { exports: {} };
new Function('module', fs.readFileSync(engPath, 'utf8'))(module_);
const E = module_.exports;
const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
const BARS = cfg.bars || 500;   // 차트 프로그램 = Yahoo 2년(약 500거래일)
const SL = { inside: '박스 내부', near: '하단 근접', breakout: '상단 돌파', extended: '상단 위(추격 금지)', breakdown: '하단 이탈', none: '박스 없음' };
async function load(tk) {
  if (/^https?:/.test(src)) {
    const r = await fetch(src.replace(/\/$/, '') + '/' + tk + '.json?n=' + Date.now());
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }
  return JSON.parse(fs.readFileSync(src + '/' + tk + '.json', 'utf8'));
}
(async () => {
  const S = E.normSettings(cfg.settings || {});
  let date = '', rows = [], dates = [];
  for (const tk of cfg.tickers) {
    try {
      const d = await load(tk);
      const all = d.rows.map(r => ({ t: r[0], o: r[1], h: Math.max(r[2], r[1], r[4]), l: Math.min(r[3], r[1], r[4]), c: r[4], v: r[5] || 0 }));
      const bars = E.applyDividends(all.slice(-BARS), d.div);   // 배당 조정 (영상 봇과 같은 기준)
      if (bars.length < 60) throw new Error('데이터 부족');
      const R = E.analyze(bars, S), s = R.summary, n = bars.length;
      dates.push(s.date);
      const tx = k => R.sims[k].events.filter(e => e.i === n - 1).map(e => e.text);
      rows.push({ tk, date: s.date, c: +s.price.toFixed(2), chg: +((bars[n - 1].c / bars[n - 2].c - 1) * 100).toFixed(2), stage: s.stage || 0,
        chun: R.csum.label, fus: R.fcsum.label, box: SL[s.status] || s.status, st: s.status,
        top: s.box ? +s.box.top.toFixed(2) : null, bot: s.box ? +s.box.bottom.toFixed(2) : null,
        vol: s.volRatio == null ? null : +s.volRatio.toFixed(2), sigN: tx('nova'), sigF: tx('f' + S.fusionVar),
        pnl: { nova: R.cmp.nova.pnl, f1: R.cmp.f1.pnl, f2: R.cmp.f2.pnl, f3: R.cmp.f3.pnl, classic: R.cmp.classic.pnl } });
    } catch (e) { rows.push({ tk, err: 1, msg: String(e.message || e) }); }
  }
  date = dates.sort().slice(-1)[0] || '';
  rows.forEach(r => { if (!r.err && r.date !== date) r.stale = r.date; });
  const out = { date, fv: S.fusionVar, fname: E.FUSION_VARS[S.fusionVar], live: false, volLabel: S.volLabel, rows };
  fs.writeFileSync('data.json', JSON.stringify(out));
  console.log('DATE', date, 'ROWS', rows.length, 'ERR', rows.filter(r => r.err).map(r => r.tk + ':' + r.msg).join(',') || '-', 'STALE', rows.filter(r => r.stale).map(r => r.tk + ':' + r.stale).join(',') || '-');
})();
