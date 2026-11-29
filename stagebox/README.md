# 천기누설 · Stage Box 종목 현황 메일

매일 아침 Claude 예약 작업이 이 폴더의 파일로 관심 종목 현황 표를 만들어 Gmail로 보냅니다.

| 파일 | 역할 |
|---|---|
| `engine.js` | 천기누설 StageBox 차트(Windows 프로그램)의 계산 엔진 — 프로그램 index.html 에서 그대로 추출 |
| `config.json` | 메일 대상 종목(`tickers`)과 차트 설정(`settings`) — 차트 프로그램의 관심 종목·⚙ 설정과 맞춤 |
| `report.js` | `node report.js engine.js config.json <data 폴더 또는 raw URL>` → `data.json` |
| `build_mail.py` | `python3 build_mail.py data.json` → `mail.html`, `subject.txt` |

- 시세 = 이 저장소 `data/<티커>.json` (yfinance · 액면분할 반영 · 배당 미반영) 중 최근 500거래일 — 차트 프로그램(Yahoo 2년)과 같은 구간
- `config.json` 의 종목은 수집 워크플로가 `tickers.txt` 에 자동으로 합쳐 함께 수집합니다
- 차트 프로그램을 업그레이드하면 `engine.js` 도 새 index.html 에서 다시 추출해 바꿔 주세요
