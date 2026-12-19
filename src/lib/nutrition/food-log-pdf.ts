import { sharePdf } from '@/lib/share/share-pdf';

import { PDF_LOGO_DATA_URI } from '@/lib/planning/pdf-logo';

import { dayShort, dayTitle, exportFileName, fmtInt, type FoodLogExport } from './food-log-export';

// Native build of the food-log PDF (the web build is food-log-pdf.web.ts: expo-print's web shim ignores `html`).
// Ink on paper: fixed colours, never the app theme. Restrained on purpose — white page, black type, grey hairlines;
// the macro colours appear only as small dots, the same ones the app uses.

const P = '#FF9A3D';
const C = '#22D46E';
const G = '#FFC93C';

function esc(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const g1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');

const STYLE = `
  @page { margin: 40px 0 44px; }
  * { box-sizing: border-box; }
  body { margin: 0; padding: 4px 44px 0; font-family: -apple-system, 'Helvetica Neue', Helvetica, Arial, sans-serif; color: #111214; font-size: 10px; -webkit-print-color-adjust: exact; }
  .brand { display: flex; align-items: center; justify-content: space-between; padding-bottom: 14px; border-bottom: 0.5px solid #E4E4E7; }
  .brand img { height: 20px; }
  .brand span { font-size: 8px; letter-spacing: 2px; color: #A1A1AA; }
  .eyebrow { margin: 30px 0 6px; font-size: 8px; letter-spacing: 2px; color: #A1A1AA; text-transform: uppercase; }
  h1 { margin: 0; font-size: 26px; font-weight: 700; letter-spacing: -0.6px; }
  .sub { margin: 6px 0 0; font-size: 11px; color: #71717A; }
  .kpis { display: flex; margin: 26px 0 8px; border-top: 0.5px solid #E4E4E7; border-bottom: 0.5px solid #E4E4E7; }
  .kpi { flex: 1; padding: 14px 0 14px 14px; border-left: 0.5px solid #E4E4E7; }
  .kpi:first-child { padding-left: 0; border-left: 0; }
  .kpi .l { font-size: 8px; letter-spacing: 1.4px; color: #A1A1AA; text-transform: uppercase; }
  .kpi .v { margin-top: 6px; font-size: 20px; font-weight: 600; letter-spacing: -0.4px; font-variant-numeric: tabular-nums; }
  .kpi .v small { font-size: 10px; font-weight: 500; color: #71717A; margin-left: 2px; }
  .dot { display: inline-block; width: 6px; height: 6px; border-radius: 3px; margin-right: 5px; vertical-align: 1px; }
  h2 { margin: 30px 0 10px; font-size: 13px; font-weight: 600; letter-spacing: -0.2px; }
  table { width: 100%; border-collapse: collapse; font-variant-numeric: tabular-nums; }
  th { padding: 0 8px 7px; font-size: 8px; font-weight: 500; letter-spacing: 1.2px; text-transform: uppercase; color: #A1A1AA; text-align: right; border-bottom: 0.5px solid #D4D4D8; }
  th.l, td.l { text-align: left; }
  td { padding: 7px 8px; text-align: right; border-bottom: 0.5px solid #F0F0F2; }
  td.meal, td.meal-k { padding: 8px; background: #F4F4F5; color: #111214; font-weight: 700; border-bottom: 0; }
  td.meal { font-size: 8.5px; letter-spacing: 1.2px; text-transform: uppercase; }
  tr.meal-gap td { padding: 0; height: 6px; border: 0; }
  td.muted { color: #A1A1AA; }
  tr.total td { padding-top: 10px; padding-bottom: 4px; font-weight: 700; border-bottom: 0; border-top: 0.5px solid #111214; }
  tr, .day-head { page-break-inside: avoid; }
  .day-head { page-break-after: avoid; }
  thead { display: table-header-group; }
  .day-head { display: flex; justify-content: space-between; align-items: baseline; margin: 30px 0 4px; }
  .single { margin-top: 30px; }
  .day-head h3 { margin: 0; font-size: 13px; font-weight: 600; letter-spacing: -0.2px; }
  .day-head span { font-size: 10px; color: #71717A; font-variant-numeric: tabular-nums; }
  .empty { margin: 4px 0 0; color: #A1A1AA; font-style: italic; }
  .foot { margin-top: 36px; padding-top: 12px; border-top: 0.5px solid #E4E4E7; display: flex; justify-content: space-between; font-size: 8px; color: #A1A1AA; }
  .break { page-break-before: always; }
`;

const NUM_HEAD = `<th>Kcal</th><th><span class="dot" style="background:${P}"></span>P</th><th><span class="dot" style="background:${C}"></span>C</th><th><span class="dot" style="background:${G}"></span>G</th>`;

export function foodLogHtml(data: FoodLogExport): string {
  const single = data.days.length === 1;
  const avgLabel = single ? '' : ' · media';
  const kpi = (label: string, value: string, unit: string, dot?: string) =>
    `<div class="kpi"><div class="l">${dot ? `<span class="dot" style="background:${dot}"></span>` : ''}${label}</div><div class="v">${value}<small>${unit}</small></div></div>`;

  const kpis = `<div class="kpis">
    ${kpi(`Calorie${avgLabel}`, fmtInt(data.average.kcal), 'kcal')}
    ${kpi('Proteine', fmtInt(data.average.protein), 'g', P)}
    ${kpi('Carboidrati', fmtInt(data.average.carbs), 'g', C)}
    ${kpi('Grassi', fmtInt(data.average.fats), 'g', G)}
    ${single ? '' : kpi('Giorni tracciati', `${data.trackedDays}`, `/ ${data.days.length}`)}
  </div>`;

  const overview = single
    ? ''
    : `<h2>Riepilogo giornaliero</h2>
  <table>
    <thead><tr><th class="l">Giorno</th><th>Obiettivo</th>${NUM_HEAD}</tr></thead>
    <tbody>
      ${data.days
        .map((d) => {
          const empty = d.meals.length === 0;
          const cell = (n: number) => (empty ? '<td class="muted">—</td>' : `<td>${fmtInt(n)}</td>`);
          return `<tr><td class="l">${esc(dayShort(d.date))}</td><td class="muted">${d.target ? fmtInt(d.target) : '—'}</td>${cell(d.totals.kcal)}${cell(d.totals.protein)}${cell(d.totals.carbs)}${cell(d.totals.fats)}</tr>`;
        })
        .join('')}
      <tr class="total"><td class="l">Media</td><td></td><td>${fmtInt(data.average.kcal)}</td><td>${fmtInt(data.average.protein)}</td><td>${fmtInt(data.average.carbs)}</td><td>${fmtInt(data.average.fats)}</td></tr>
    </tbody>
  </table>`;

  const details = data.days
    .filter((d) => single || d.meals.length > 0)
    .map((d) => {
      const head = single ? '' : `<div class="day-head"><h3>${esc(dayTitle(d.date))}</h3><span>${fmtInt(d.totals.kcal)}${d.target ? ` / ${fmtInt(d.target)}` : ''} kcal</span></div>`;
      if (d.meals.length === 0) return `<div class="day">${head}<p class="empty">Nessun alimento tracciato.</p></div>`;
      const rows = d.meals
        .map(
          (m) =>
            `<tr class="meal-gap"><td colspan="6"></td></tr><tr><td class="l meal">${esc(m.label)}</td><td class="meal-k"></td><td class="meal-k">${fmtInt(m.totals.kcal)}</td><td class="meal-k">${fmtInt(m.totals.protein)}</td><td class="meal-k">${fmtInt(m.totals.carbs)}</td><td class="meal-k">${fmtInt(m.totals.fats)}</td></tr>` +
            m.items
              .map(
                (i) =>
                  `<tr><td class="l">${esc(i.name)}</td><td class="muted">${fmtInt(i.grams)} g</td><td>${fmtInt(i.macros.kcal)}</td><td>${g1(i.macros.protein)}</td><td>${g1(i.macros.carbs)}</td><td>${g1(i.macros.fats)}</td></tr>`
              )
              .join('')
        )
        .join('');
      return `<div class="day${single ? ' single' : ''}">${head}<table>
        <thead><tr><th class="l">Alimento</th><th>Quantità</th>${NUM_HEAD}</tr></thead>
        <tbody>${rows}
          <tr class="total"><td class="l">Totale giorno</td><td></td><td>${fmtInt(d.totals.kcal)}</td><td>${fmtInt(d.totals.protein)}</td><td>${fmtInt(d.totals.carbs)}</td><td>${fmtInt(d.totals.fats)}</td></tr>
        </tbody></table></div>`;
    })
    .join('');

  const generated = new Date(data.generatedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });

  return `<!doctype html><html><head><meta charset="utf-8" /><title>Diario alimentare</title><style>${STYLE}</style></head><body>
  <div class="brand"><img src="${PDF_LOGO_DATA_URI}" alt="FitLab" /><span>BUILD YOUR BEST</span></div>
  <div class="eyebrow">Diario alimentare${data.userName ? ` · ${esc(data.userName)}` : ''}</div>
  <h1>${esc(single ? dayTitle(data.startDate) : data.rangeLabel)}</h1>
  <p class="sub">${single ? 'Pasti tracciati, calorie e macronutrienti' : `${data.days.length} giorni · valori medi sui giorni tracciati`}</p>
  ${kpis}
  ${overview}
  ${single ? '' : '<h2 style="margin-top:34px">Dettaglio pasti</h2>'}
  ${details}
  <div class="foot"><span>Generato da FitLab il ${generated}</span><span>Valori stimati dai dati nutrizionali degli alimenti</span></div>
</body></html>`;
}

export async function exportFoodLogPdf(data: FoodLogExport) {
  await sharePdf(foodLogHtml(data), exportFileName(data));
}
