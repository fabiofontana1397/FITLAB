// ES build by explicit subpath: see the note at the top of lib/planning/pdf-export.web.ts.
import jsPDF from 'jspdf/dist/jspdf.es.min.js';
import autoTable from 'jspdf-autotable';

import { PDF_LOGO_ASPECT, PDF_LOGO_DATA_URI } from '@/lib/planning/pdf-logo';

import { dayShort, dayTitle, exportFileName, fmtInt, type FoodLogExport } from './food-log-export';

// Web build of the food-log PDF: a real .pdf built client-side and downloaded (expo-print's web shim only prints the
// screen). Same layout as the native HTML version in food-log-pdf.ts.

type RGB = [number, number, number];
const INK: RGB = [17, 18, 20];
const BODY: RGB = [63, 63, 70];
const MUTED: RGB = [113, 113, 122];
const FAINT: RGB = [161, 161, 170];
const RULE: RGB = [228, 228, 231];
const HAIR: RGB = [240, 240, 242];
const MACRO: Record<'P' | 'C' | 'G', RGB> = { P: [255, 154, 61], C: [34, 212, 110], G: [255, 201, 60] };
const M = 44;
/** The meal's heading row: a very light grey band with black bold text, so each meal stands apart. */
const MEAL_ROW = { fillColor: [244, 244, 245] as RGB, textColor: INK, fontStyle: 'bold' as const, lineWidth: 0 };

const g1 = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');

function tracked(doc: jsPDF, text: string, x: number, y: number, opts: { align?: 'right' } = {}) {
  // Small caps-like labels: uppercase with letter spacing.
  doc.text(text.toUpperCase(), x, y, { charSpace: 1.1, ...opts });
}

function dot(doc: jsPDF, color: RGB, x: number, y: number) {
  doc.setFillColor(...color);
  doc.circle(x, y, 2.4, 'F');
}

const numHead = ['Kcal', 'P', 'C', 'G'];

/** Shared look of every table: no fills, hairlines only, numbers right-aligned. */
function tableTheme(doc: jsPDF) {
  return {
    theme: 'plain' as const,
    margin: { left: M, right: M, bottom: 60 },
    styles: { font: 'helvetica', fontSize: 9, textColor: INK, cellPadding: { top: 6, bottom: 6, left: 8, right: 8 }, lineColor: HAIR, lineWidth: { bottom: 0.5 } },
    headStyles: { fontSize: 7, fontStyle: 'normal' as const, textColor: FAINT, lineColor: [212, 212, 216] as RGB, lineWidth: { bottom: 0.5 }, cellPadding: { top: 0, bottom: 7, left: 8, right: 8 } },
    // Coloured dot before the P / C / G headers.
    didDrawCell: (data: { section: string; cell: { raw: unknown; x: number; y: number; width: number; height: number; text: string[] } }) => {
      if (data.section !== 'head') return;
      const key = data.cell.raw as string;
      if (key === 'P' || key === 'C' || key === 'G') {
        doc.setFontSize(7);
        const w = doc.getTextWidth(key);
        dot(doc, MACRO[key], data.cell.x + data.cell.width - 8 - w - 5, data.cell.y + 3.6);
      }
    },
  };
}

export async function exportFoodLogPdf(data: FoodLogExport) {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const W = doc.internal.pageSize.getWidth();
  const single = data.days.length === 1;

  // Letterhead
  doc.addImage(PDF_LOGO_DATA_URI, 'PNG', M, 34, 20 * PDF_LOGO_ASPECT, 20);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7);
  doc.setTextColor(...FAINT);
  tracked(doc, 'Build your best', W - M, 49, { align: 'right' });
  doc.setDrawColor(...RULE);
  doc.setLineWidth(0.5);
  doc.line(M, 66, W - M, 66);

  // Title block
  let y = 100;
  tracked(doc, `Diario alimentare${data.userName ? ` · ${data.userName}` : ''}`, M, y);
  y += 26;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(24);
  doc.setTextColor(...INK);
  doc.text(single ? dayTitle(data.startDate) : data.rangeLabel, M, y);
  y += 18;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(...MUTED);
  doc.text(single ? 'Pasti tracciati, calorie e macronutrienti' : `${data.days.length} giorni · valori medi sui giorni tracciati`, M, y);

  // KPI strip
  y += 22;
  const kpis: { label: string; value: string; unit: string; color?: RGB }[] = [
    { label: single ? 'Calorie' : 'Calorie · media', value: fmtInt(data.average.kcal), unit: 'kcal' },
    { label: 'Proteine', value: fmtInt(data.average.protein), unit: 'g', color: MACRO.P },
    { label: 'Carboidrati', value: fmtInt(data.average.carbs), unit: 'g', color: MACRO.C },
    { label: 'Grassi', value: fmtInt(data.average.fats), unit: 'g', color: MACRO.G },
  ];
  if (!single) kpis.push({ label: 'Giorni tracciati', value: String(data.trackedDays), unit: `/ ${data.days.length}` });
  const colW = (W - M * 2) / kpis.length;
  const stripH = 56;
  doc.setDrawColor(...RULE);
  doc.line(M, y, W - M, y);
  doc.line(M, y + stripH, W - M, y + stripH);
  kpis.forEach((k, i) => {
    const x = M + i * colW + (i === 0 ? 0 : 12);
    if (i > 0) doc.line(M + i * colW, y, M + i * colW, y + stripH);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...FAINT);
    if (k.color) {
      dot(doc, k.color, x + 2.4, y + 17.6);
      tracked(doc, k.label, x + 8, y + 20);
    } else tracked(doc, k.label, x, y + 20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(17);
    doc.setTextColor(...INK);
    doc.text(k.value, x, y + 43);
    const vw = doc.getTextWidth(k.value);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(...MUTED);
    doc.text(k.unit, x + vw + 3, y + 43);
  });
  y += stripH + 32;

  const heading = (text: string) => {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...INK);
    doc.text(text, M, y);
    y += 12;
  };

  // Overview table (multi-day only)
  if (!single) {
    heading('Riepilogo giornaliero');
    const theme = tableTheme(doc);
    autoTable(doc, {
      ...theme,
      startY: y,
      head: [['Giorno', 'Obiettivo', ...numHead]],
      body: data.days.map((d) => {
        const empty = d.meals.length === 0;
        const n = (v: number) => (empty ? { content: '—', styles: { textColor: FAINT } } : fmtInt(v));
        return [dayShort(d.date), { content: d.target ? fmtInt(d.target) : '—', styles: { textColor: FAINT } }, n(d.totals.kcal), n(d.totals.protein), n(d.totals.carbs), n(d.totals.fats)];
      }),
      foot: [['Media', '', fmtInt(data.average.kcal), fmtInt(data.average.protein), fmtInt(data.average.carbs), fmtInt(data.average.fats)]],
      footStyles: { fontStyle: 'bold', textColor: INK, lineColor: INK, lineWidth: { top: 0.5 }, cellPadding: { top: 9, bottom: 4, left: 8, right: 8 } },
      showFoot: 'lastPage',
      columnStyles: { 0: { halign: 'left' }, 1: { halign: 'right' }, 2: { halign: 'right' }, 3: { halign: 'right' }, 4: { halign: 'right' }, 5: { halign: 'right' } },
      didParseCell: (cell) => {
        if (cell.column.index > 0) cell.cell.styles.halign = 'right';
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 40;
    heading('Dettaglio pasti');
    y += 18;
  }

  // One table per day
  const days = data.days.filter((d) => single || d.meals.length > 0);
  for (const d of days) {
    const pageH = doc.internal.pageSize.getHeight();
    if (y > pageH - 200) {
      doc.addPage();
      y = 60;
    }
    // A single day already has its date as the page title.
    if (!single) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(11.5);
      doc.setTextColor(...INK);
      doc.text(dayTitle(d.date), M, y);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(...MUTED);
      doc.text(`${fmtInt(d.totals.kcal)}${d.target ? ` / ${fmtInt(d.target)}` : ''} kcal`, W - M, y, { align: 'right' });
      y += 12;
    }

    if (d.meals.length === 0) {
      doc.setFont('helvetica', 'italic');
      doc.setTextColor(...FAINT);
      doc.text('Nessun alimento tracciato.', M, y + 6);
      y += 30;
      continue;
    }

    const body = d.meals.flatMap((m) => [
      [
        { content: m.label.toUpperCase(), styles: { ...MEAL_ROW, fontSize: 7.5, cellPadding: { top: 7, bottom: 7, left: 8, right: 8 } } },
        { content: '', styles: MEAL_ROW },
        ...[m.totals.kcal, m.totals.protein, m.totals.carbs, m.totals.fats].map((v) => ({
          content: fmtInt(v),
          styles: { ...MEAL_ROW, cellPadding: { top: 7, bottom: 7, left: 8, right: 8 } },
        })),
      ],
      ...m.items.map((i) => [
        { content: i.name, styles: { textColor: BODY } },
        { content: `${fmtInt(i.grams)} g`, styles: { textColor: FAINT } },
        fmtInt(i.macros.kcal),
        g1(i.macros.protein),
        g1(i.macros.carbs),
        g1(i.macros.fats),
      ]),
    ]);

    autoTable(doc, {
      ...tableTheme(doc),
      startY: y,
      head: [['Alimento', 'Quantità', ...numHead]],
      body,
      foot: [['Totale giorno', '', fmtInt(d.totals.kcal), fmtInt(d.totals.protein), fmtInt(d.totals.carbs), fmtInt(d.totals.fats)]],
      footStyles: { fontStyle: 'bold', textColor: INK, lineColor: INK, lineWidth: { top: 0.5 }, cellPadding: { top: 9, bottom: 4, left: 8, right: 8 } },
      showFoot: 'lastPage',
      showHead: 'everyPage',
      rowPageBreak: 'avoid',
      columnStyles: { 0: { cellWidth: 200 } },
      didParseCell: (cell) => {
        if (cell.column.index > 0) cell.cell.styles.halign = 'right';
      },
    });
    y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 34;
  }

  // Footer on every page
  const generated = new Date(data.generatedAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' });
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    const H = doc.internal.pageSize.getHeight();
    doc.setDrawColor(...RULE);
    doc.setLineWidth(0.5);
    doc.line(M, H - 40, W - M, H - 40);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...FAINT);
    doc.text(`Generato da FitLab il ${generated}`, M, H - 26);
    doc.text(`${p} / ${pages}`, W - M, H - 26, { align: 'right' });
  }

  doc.save(`${exportFileName(data)}.pdf`);
}
