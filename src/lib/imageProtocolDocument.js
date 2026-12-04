import {
  Document, Paragraph, TextRun, AlignmentType,
  Table, TableRow, TableCell, WidthType, BorderStyle, TableLayoutType,
} from 'docx';

import { format } from 'date-fns';

const SINGLE = { style: BorderStyle.SINGLE, size: 4, color: '000000' };
const NONE   = { style: BorderStyle.NONE,   size: 0, color: 'FFFFFF' };

const allBorders = { top: SINGLE, bottom: SINGLE, left: SINGLE, right: SINGLE };
const noBorders  = { top: NONE,   bottom: NONE,   left: NONE,   right: NONE   };

const FONT = 'Arial';
const SZ   = 22; // 11 pt (half-points)

// Cell padding — increased for breathing room
const cellPad = { top: 100, bottom: 100, left: 140, right: 140 };

function run(text, bold = false) {
  return new TextRun({ text, bold, size: SZ, font: FONT });
}

function labelCell(text, widthPct, opts = {}) {
  return new TableCell({
    width: { size: Math.round(10466 * widthPct / 100), type: WidthType.DXA },
    columnSpan: opts.span,
    margins: cellPad,
    borders: opts.borders || allBorders,
    children: [
      new Paragraph({ children: [run(text, true)] }),
    ],
  });
}

function valueCell(text, widthPct, opts = {}) {
  const lines = (text || '').split('\n').filter(l => l.trim());
  const paragraphs = lines.length > 0
    ? lines.map(l => new Paragraph({ children: [run(l)] }))
    : [new Paragraph({ children: [run('')] })];
  return new TableCell({
    width: { size: Math.round(10466 * widthPct / 100), type: WidthType.DXA },
    columnSpan: opts.span,
    margins: cellPad,
    borders: opts.borders || allBorders,
    children: paragraphs,
  });
}

function emptyLines(n) {
  return Array.from({ length: n }, () =>
    new Paragraph({ children: [run('')] })
  );
}

export function buildImageProtocolDocx(formData) {
      const dateStr   = format(new Date(), 'dd/MM/yyyy');
      const birthStr  = formData.patientBirthDate
        ? format(new Date(formData.patientBirthDate + 'T00:00:00'), 'dd-MM-yyyy')
        : '';
      const ageStr    = formData.patientAge ? `${formData.patientAge} años` : '';
      const doctorUC  = formData.doctorName.toUpperCase();

      // ── Header table (title left, AISLAMIENTO/FECHA right) ──────────────
      const headerTable = new Table({
        columnWidths: [7326, 3140],
        width: { size: 10466, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: noBorders,
        rows: [
          new TableRow({
            children: [
              // Left: titles
              new TableCell({
                width: { size: 7326, type: WidthType.DXA },
                borders: noBorders,
                children: [
                  new Paragraph({
                    children: [run('ANEXO N°1 INTERCONSULTA.', true)],
                    spacing: { after: 80 },
                  }),
                  new Paragraph({
                    children: [run('INTERCONSULTA A UNIDAD DE IMAGENOLOGIA DEL HOSPITAL CLINICO HERMINDA MARTIN', true)],
                  }),
                ],
              }),
              // Right: AISLAMIENTO / FECHA box
              new TableCell({
                width: { size: 3140, type: WidthType.DXA },
                borders: noBorders,
                children: [
                  new Paragraph({ children: [run('AISLAMIENTO: ', true), run(formData.isolation)] }),
                  new Paragraph({ children: [run('FECHA: ', true), run(dateStr)] }),

                ],
              }),
            ],
          }),
        ],
      });

      // ── Main patient + exam table (4 logical columns: 20 | 45 | 18 | 17) ──
      // Most rows: col1 label + col2-4 value (span=3)
      // EDAD row: 4 separate cells

      const mainTable = new Table({
        columnWidths: [2093, 2826, 1884, 3663],
        width: { size: 10466, type: WidthType.DXA },
        layout: TableLayoutType.FIXED,
        borders: allBorders,
        rows: [
          // NOMBRE
          new TableRow({ children: [
            labelCell('NOMBRE', 20),
            valueCell(formData.patientName.toUpperCase(), 80, { span: 3 }),
          ]}),
          // RUT
          new TableRow({ children: [
            labelCell('RUT', 20),
            valueCell(formData.patientRut, 80, { span: 3 }),
          ]}),
          // EDAD | value | FECHA DE NACIMIENTO | value
          new TableRow({ children: [
            labelCell('EDAD', 20),
            valueCell(ageStr, 27),
            labelCell('FECHA DE\nNACIMIENTO:', 18),
            valueCell(birthStr, 35),
          ]}),
          // PROCEDENCIA
          new TableRow({ children: [
            labelCell('PROCEDENCIA', 20),
            valueCell('HOSPITAL DE BULNES', 80, { span: 3 }),
          ]}),
          // HIPOTESIS DIAGNÓSTICA
          new TableRow({ children: [
            labelCell('HIPOTESIS\nDIAGNÓSTICA', 20),
            valueCell(formData.diagnosis, 80, { span: 3 }),
          ]}),
          // EXAMEN SOLICITADO: label + exam name in same cell (full width)
          new TableRow({ children: [
            new TableCell({
              columnSpan: 4,
              width: { size: 10466, type: WidthType.DXA },
              margins: cellPad,
              borders: allBorders,
              children: [
                new Paragraph({
                  children: [
                    run('EXAMEN SOLICITADO: ', true),
                    run(formData.requestedExam.toUpperCase()),
                  ],
                }),
              ],
            }),
          ]}),
          // Clinical justification text — tall cell
          new TableRow({ children: [
            new TableCell({
              columnSpan: 4,
              width: { size: 10466, type: WidthType.DXA },
              margins: cellPad,
              borders: allBorders,
              children: [
                ...formData.clinicalText
                  .split('\n')
                  .filter(l => l.trim())
                  .map(l => new Paragraph({ children: [run(l)] })),
                // Ensure minimum height with blank lines
                ...emptyLines(Math.max(0, 6 - formData.clinicalText.split('\n').filter(l => l.trim()).length)),
              ],
            }),
          ]}),
        ],
      });

      // ── Doctor signature (centered, below table) ──────────────────────────
      const signatureBlock = [
        new Paragraph({ text: '', spacing: { before: 400 } }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [run('NOMBRE MEDICO SOLICITANTE', true)],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [run(`DR. ${doctorUC}${formData.doctorRut ? ` RUT ${formData.doctorRut}` : ''}`)],
        }),
        new Paragraph({
          alignment: AlignmentType.CENTER,
          children: [run('HCSF BULNES')],
        }),
      ];

      const doc = new Document({
        sections: [{
          properties: {
            page: { size: { width: 11906, height: 16838 }, margin: { top: 720, right: 720, bottom: 720, left: 720 } },
          },
          children: [
            headerTable,
            new Paragraph({ text: '', spacing: { after: 160 } }),
            mainTable,
            ...signatureBlock,
          ],
        }],
      });

return doc;
}
