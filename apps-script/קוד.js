/**
 * תפריט מותאם אישית למשפך ההמרה של אתר קדם
 */
function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('📊 משפך קדם')
    .addItem('✨ פתח תצוגת משפך ויזואלית', 'openFunnelModal')
    .addItem('📈 בנה / רענן גרפים בגיליון', 'rebuildFunnelCharts')
    .addToUi();
}

/**
 * קריאת הנתונים החיים מלשונית "תובנות"
 */
function getFunnelSnapshot_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const insights = ss.getSheetByName('תובנות');
  if (!insights) {
    throw new Error('לא נמצאה לשונית בשם "תובנות".');
  }

  const funnelRows = insights.getRange('A5:C9').getValues();
  const avgMinutes = Number(insights.getRange('F5').getValue()) || 0;

  const uniqueVisitors = Number(funnelRows[0][1]) || 0;
  const reachedContact = Number(funnelRows[1][1]) || 0;
  const startedForm    = Number(funnelRows[2][1]) || 0;
  const submittedForm  = Number(funnelRows[3][1]) || 0;
  const abandonedForm  = Number(funnelRows[4][1]) || 0;

  // המרות לפי מקור (A14:D40)
  const sources = insights.getRange('A14:D40').getValues()
    .filter(r => r[0] && String(r[0]).trim() !== '')
    .map(r => ({
      name: String(r[0]),
      visitors: Number(r[1]) || 0,
      leads: Number(r[2]) || 0,
      rate: Number(r[3]) || 0
    }));

  // שמלות מעניינות (F14:G30)
  const dresses = insights.getRange('F14:G30').getValues()
    .filter(r => r[0] && String(r[0]).trim() !== '' && !String(r[0]).includes('אין עדיין'))
    .map(r => ({
      label: String(r[0]).replace(/^אירוע:\s*/, ''),
      count: Number(r[1]) || 0
    }));

  return {
    uniqueVisitors,
    reachedContact,
    startedForm,
    submittedForm,
    abandonedForm,
    avgMinutes,
    sources,
    dresses
  };
}

/**
 * פתיחת חלון ויזואלי נקי של משפך ההמרה בתוך Google Sheets
 */
function openFunnelModal() {
  const data = getFunnelSnapshot_();
  const pct = (num, den) => den > 0 ? ((num / den) * 100).toFixed(1) + '%' : '0.0%';
  const widthPct = (val) => data.uniqueVisitors > 0 ? Math.max(18, Math.round((val / data.uniqueVisitors) * 100)) : 18;
  const esc = (s) => String(s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const steps = [
    { label: 'מבקרות ייחודיות',   count: data.uniqueVisitors, prev: data.uniqueVisitors, color: '#5C6B4A' },
    { label: 'הגיעו לצור קשר',    count: data.reachedContact, prev: data.uniqueVisitors, color: '#6E7C5A' },
    { label: 'התחילו למלא טופס',  count: data.startedForm,    prev: data.reachedContact, color: '#8B5E3C' },
    { label: 'שלחו טופס',         count: data.submittedForm,  prev: data.startedForm,    color: '#4A3426' }
  ];

  const funnelHtml = steps.map((step, i) => {
    const arrowHtml = i === 0 ? '' : (() => {
      const conv = step.prev > 0 ? (step.count / step.prev) * 100 : 0;
      const drop = step.prev > 0 ? Math.max(0, 100 - conv) : 0;
      return `
        <div class="arrow">
          <span>↓ השלמה מהשלב הקודם: <b>${conv.toFixed(1)}%</b></span>
          <span class="drop">נשירה: ${drop.toFixed(1)}%</span>
        </div>`;
    })();

    return `
      ${arrowHtml}
      <div class="stage-row">
        <div class="bar" style="width:${widthPct(step.count)}%;background:${step.color}">
          <span class="bar-label">${esc(step.label)}</span>
          <span class="bar-val">${step.count} (${pct(step.count, data.uniqueVisitors)})</span>
        </div>
      </div>`;
  }).join('');

  const sourcesHtml = data.sources.length
    ? data.sources.map(s => `
        <tr>
          <td>${esc(s.name)}</td>
          <td>${s.visitors}</td>
          <td>${s.leads}</td>
          <td><b>${(s.rate * 100).toFixed(1)}%</b></td>
        </tr>`).join('')
    : '<tr><td colspan="4" class="empty">אין עדיין נתוני מקורות</td></tr>';

  const dressesHtml = data.dresses.length
    ? data.dresses.map(d => `<li><span>${esc(d.label)}</span><b>${d.count}</b></li>`).join('')
    : '<li class="empty">אין עדיין אירועי שמלות</li>';

  const html = HtmlService.createHtmlOutput(`
<!doctype html>
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<style>
  * { box-sizing: border-box; margin: 0; font-family: Arial, sans-serif; }
  body { background: #FAF6EF; color: #4A3426; padding: 20px; }
  h2 { font-size: 20px; margin-bottom: 4px; color: #4A3426; }
  .sub { font-size: 13px; color: #8B5E3C; margin-bottom: 18px; }
  .card { background: #FFFDF9; border: 1px solid #E2D5C3; border-radius: 14px; padding: 16px; margin-bottom: 14px; }
  .stage-row { display: flex; justify-content: center; }
  .bar {
    color: #FAF6EF; border-radius: 10px; padding: 11px 16px;
    display: flex; justify-content: space-between; align-items: center;
    font-size: 14px; min-width: 240px; transition: width .3s;
  }
  .bar-val { font-weight: bold; white-space: nowrap; }
  .arrow {
    display: flex; justify-content: center; gap: 16px;
    font-size: 12px; color: #5C6B4A; padding: 6px 0;
  }
  .arrow .drop { color: #A64B3A; }
  .kpi-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 14px; }
  .kpi {
    background: #EFE6D6; border-radius: 12px; padding: 12px 14px;
    display: flex; justify-content: space-between; align-items: center;
  }
  .kpi.warn { background: #F7E4DF; color: #7C2D1E; }
  .kpi span { font-size: 13px; }
  .kpi b { font-size: 18px; }
  .two-col { display: grid; grid-template-columns: 1.15fr 1fr; gap: 14px; }
  h3 { font-size: 14px; color: #5C6B4A; margin-bottom: 10px; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th, td { text-align: right; padding: 6px 8px; border-bottom: 1px solid #EFE6D6; }
  th { color: #8B5E3C; font-weight: 600; }
  ul { list-style: none; padding: 0; font-size: 13px; }
  li { display: flex; justify-content: space-between; padding: 6px 0; border-bottom: 1px solid #EFE6D6; }
  .empty { color: #9C8A78; text-align: center; }
</style>
</head>
<body>
  <h2>משפך התהליך באתר קדם</h2>
  <div class="sub">מבקרות ייחודיות ← צור קשר ← התחלת טופס ← שליחה (מעודכן בזמן אמת מהגיליון)</div>

  <div class="card">${funnelHtml}</div>

  <div class="kpi-grid">
    <div class="kpi warn">
      <span>נטשו טופס (התחילו ולא שלחו)</span>
      <b>${data.abandonedForm} (${pct(data.abandonedForm, data.startedForm)})</b>
    </div>
    <div class="kpi">
      <span>זמן ממוצע באתר</span>
      <b>${data.avgMinutes.toFixed(1)} דק׳</b>
    </div>
  </div>

  <div class="two-col">
    <div class="card">
      <h3>המרה לפי מקור</h3>
      <table>
        <thead><tr><th>מקור</th><th>מבקרות</th><th>פניות</th><th>המרה</th></tr></thead>
        <tbody>${sourcesHtml}</tbody>
      </table>
    </div>
    <div class="card">
      <h3>השמלות הכי מעניינות</h3>
      <ul>${dressesHtml}</ul>
    </div>
  </div>
</body>
</html>`)
    .setWidth(760)
    .setHeight(620);

  SpreadsheetApp.getUi().showModalDialog(html, '📊 משפך ההמרה – אתר קדם');
}

/**
 * בנייה או רענון של גרף העמודות המובנה בלשוניות "אנשים" ו-"תובנות"
 */
function rebuildFunnelCharts() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  buildSheetFunnelChart_(ss.getSheetByName('אנשים'), 'U2:V7', 9, 21, 'משפך התהליך באתר – אתר קדם');
  buildSheetFunnelChart_(ss.getSheetByName('תובנות'), 'A4:B9', 3, 9, 'משפך המרה – אתר קדם');

  SpreadsheetApp.getActiveSpreadsheet().toast('גרפי המשפך רועננו בהצלחה', '📊 משפך קדם', 4);
}

function buildSheetFunnelChart_(sheet, rangeA1, anchorRow, anchorCol, title) {
  if (!sheet) return;

  // הסרת גרפי משפך ישנים כדי למנוע כפילויות
  sheet.getCharts().forEach(chart => {
    const t = chart.getOptions().get('title') || '';
    if (String(t).includes('משפך')) {
      sheet.removeChart(chart);
    }
  });

  const chart = sheet.newChart()
    .setChartType(Charts.ChartType.BAR)
    .addRange(sheet.getRange(rangeA1))
    .setPosition(anchorRow, anchorCol, 0, 0)
    .setNumHeaders(1)
    .setOption('title', title)
    .setOption('legend', { position: 'none' })
    .setOption('colors', ['#5C6B4A'])
    .setOption('backgroundColor', '#FAF6EF')
    .setOption('titleTextStyle', { color: '#4A3426', fontSize: 14, bold: true })
    .setOption('hAxis', { minValue: 0, format: '0', gridlines: { color: '#E2D5C3' } })
    .setOption('series', { 0: { dataLabel: 'value' } })
    .setOption('width', 520)
    .setOption('height', 300)
    .build();

  sheet.insertChart(chart);
}