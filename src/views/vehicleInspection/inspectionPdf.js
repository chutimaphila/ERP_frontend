import { PDFDocument } from 'pdf-lib';
import { getPublicAssetPath } from 'src/config';
import { downloadWorkbook as downloadBlob } from 'src/utils/xlsxExport';
import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';
import { formatThaiInspectionDate } from './vehicleInspectionDateUtils';

/*
 * F-MA-003 and F-MA-008 as downloadable PDFs. Each page is drawn on a canvas, so the device
 * shapes the Thai text, then placed in an A4 page. No font file or extra library is needed.
 * shortcut: PDF text is an image (not selectable); embed a Thai font if search is needed.
 */
export const PAGE = {
  width: 794, height: 1123, margin: 38, scale: 2
};
export const FONT = '"Sarabun", "Leelawadee UI", "Noto Sans Thai", "Sukhumvit Set", "Thonburi", '
  + 'Tahoma, sans-serif';
const LINE = 14;
export const BOTTOM = PAGE.height - PAGE.margin;

// Thai vowels and tone marks stay with their consonant when a long word is cut
const CLUSTERS = /[\u0E40-\u0E44]?[\s\S][\u0E31\u0E33-\u0E3A\u0E47-\u0E4E]*/g;

const words = (text) => (typeof Intl !== 'undefined' && Intl.Segmenter
  ? Array.from(new Intl.Segmenter('th', { granularity: 'word' }).segment(text), (part) => part.segment)
  : text.split(/(\s+)/));

function wrap(ctx, value, width) {
  const lines = [];
  String(value == null ? '' : value).split('\n').forEach((paragraph) => {
    let line = '';
    words(paragraph).forEach((word) => {
      const pieces = ctx.measureText(word).width > width ? word.match(CLUSTERS) : [word];
      pieces.forEach((piece) => {
        if (line && ctx.measureText(line + piece).width > width) {
          lines.push(line.trim());
          line = piece.trim() ? piece : '';
        } else {
          line += piece;
        }
      });
    });
    lines.push(line.trim());
  });
  return lines;
}

export function createDocument(createCanvas) {
  const pages = [];
  let ctx;
  const font = (size = 11, bold = false) => { ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`; };
  const addPage = () => {
    const canvas = createCanvas();
    canvas.width = PAGE.width * PAGE.scale;
    canvas.height = PAGE.height * PAGE.scale;
    ctx = canvas.getContext('2d');
    ctx.scale(PAGE.scale, PAGE.scale);
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, PAGE.width, PAGE.height);
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 0.8;
    ctx.textBaseline = 'middle';
    pages.push(canvas);
  };
  const text = (value, x, y, options = {}) => {
    const {
      size = 11, bold = false, align = 'left', underline = false
    } = options;
    font(size, bold);
    ctx.fillStyle = '#111';
    ctx.textAlign = align;
    ctx.fillText(value, x, y);
    if (underline && value) {
      const { width } = ctx.measureText(value);
      const shift = { left: 0, center: width / 2, right: width }[align];
      ctx.beginPath();
      ctx.moveTo(x - shift, y + 7);
      ctx.lineTo(x - shift + width, y + 7);
      ctx.stroke();
    }
  };
  const cellLines = (cell, width) => {
    font(cell.size, cell.bold);
    return wrap(ctx, cell.text, width - 8);
  };
  // fonts differ in width between devices: shrink text until it fits the box
  const fitSize = (cell, size, fits) => {
    let fitted = size;
    font(fitted, cell.bold);
    while (fitted > 7 && !fits()) {
      fitted -= 0.5;
      font(fitted, cell.bold);
    }
    return fitted;
  };
  const box = (x, y, width, height, cell = {}) => {
    if (cell.fill) {
      ctx.fillStyle = cell.fill;
      ctx.fillRect(x, y, width, height);
    }
    ctx.strokeRect(x, y, width, height);
    if (cell.vertical) {
      const size = fitSize(
        cell, cell.size || 10, () => ctx.measureText(cell.text).width <= height - 6
      );
      ctx.save();
      ctx.translate(x + width / 2, y + height / 2);
      ctx.rotate(-Math.PI / 2);
      text(cell.text, 0, 0, { size, align: 'center' });
      ctx.restore();
      return;
    }
    const base = cell.size || 11;
    const size = fitSize(cell, base, () => {
      const lineCount = wrap(ctx, cell.text, width - 8).length;
      return lineCount * LINE + 6 <= height;
    });
    const lines = wrap(ctx, cell.text, width - 8);
    const align = cell.align || 'center';
    const anchor = align === 'left' ? x + 4 : x + width / 2;
    const top = y + (height - (lines.length - 1) * LINE) / 2;
    lines.forEach((line, index) => {
      text(line, anchor, top + index * LINE, { ...cell, size, align });
    });
  };
  const rowHeight = (cells, widths, min) => Math.max(
    min, ...cells.map((cell, index) => cellLines(cell, widths[index]).length * LINE + 6)
  );
  const row = (cells, widths, y, height) => {
    cells.reduce((x, cell, index) => {
      box(x, y, widths[index], height, cell);
      return x + widths[index];
    }, PAGE.margin);
  };
  const checkbox = (x, y, checked, label) => {
    ctx.strokeRect(x, y - 7, 14, 14);
    if (checked) text('✓', x + 7, y, { size: 13, bold: true, align: 'center' });
    text(label, x + 20, y, { size: 12 });
  };
  const rule = (x1, x2, y, dotted) => {
    ctx.setLineDash(dotted ? [1.5, 2.5] : []);
    ctx.beginPath();
    ctx.moveTo(x1, y);
    ctx.lineTo(x2, y);
    ctx.stroke();
    ctx.setLineDash([]);
  };
  const logo = (image) => {
    const right = PAGE.width - PAGE.margin;
    if (image) {
      ctx.drawImage(image, right - 90, PAGE.margin - 8, 90, (90 * image.height) / image.width);
    } else text('K-PATT', right, PAGE.margin + 8, { size: 16, bold: true, align: 'right' });
  };
  // a signature image fitted into the given area, keeping its shape
  const signature = (image, x, y, width, height) => {
    if (!image) return;
    const scale = Math.min(width / image.width, height / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.drawImage(image, x + (width - w) / 2, y + (height - h) / 2, w, h);
  };
  return {
    pages, addPage, text, box, row, rowHeight, checkbox, rule, logo, signature
  };
}

export const HEAD = { bold: true, fill: '#f1f5f9' };

/** "นางสาวสมใจ ใจดี (HR)": the signer's name with the position they typed, if any. */
export const signerLine = (name, position) => [name, position && `(${position})`].filter(Boolean).join(' ');
const F008_WIDTHS = [42, 84, 46, 24, 24, 24, 30, 30, 324, 90];

function f008Header(doc, sheet, image) {
  const { margin } = PAGE;
  doc.addPage();
  doc.logo(image);
  doc.text(sheet.title, PAGE.width / 2, 66, { size: 16, bold: true, align: 'center' });
  doc.text(`ตรวจประจำเดือน ${sheet.monthText}`, margin, 98, { size: 12 });
  doc.text(`ครั้งที่ ${sheet.roundNumber}`, 420, 98, { size: 12 });
  doc.text(`วันที่เข้าตรวจ ${sheet.dateText}`, margin, 118, { size: 12 });
  doc.text(`บริษัท ${sheet.factory}`, 420, 118, { size: 12 });
  const y = 134;
  let x = margin;
  const column = (label, width) => {
    doc.box(x, y, width, 76, { ...HEAD, text: label });
    x += width;
  };
  const group = (label, subs, width) => {
    doc.box(x, y, subs.length * width, 20, { ...HEAD, text: label, size: 9 });
    subs.forEach((sub) => {
      doc.box(x, y + 20, width, 56, { text: sub, vertical: true });
      x += width;
    });
  };
  column('ลำดับที่', 42);
  column('ทะเบียน', 84);
  column('No.', 46);
  group('ประเภทรถ', ['BUS', 'MINIBUS', 'VAN'], 24);
  group('ผลการตรวจ', ['ผ่าน', 'ไม่ผ่าน'], 30);
  column('รายการที่ต้องแก้ไข', 324);
  column('กำหนดเข้าตรวจใหม่', 90);
  return y + 76;
}

/**
 * F-MA-008 pages for buildCorrectionSheets() output; each factory and date starts a new page.
 * signatures: { checker?, acknowledger?, approver? } as loaded images, put on every sheet;
 * signers: the same keys with { name, position } typed in the signing window.
 */
export function drawF008(sheets, createCanvas, image, signatures = {}, signers = {}) {
  const doc = createDocument(createCanvas);
  const tick = (on) => ({ text: on ? '/' : '', size: 14 });
  sheets.forEach((sheet) => {
    let y = f008Header(doc, sheet, image);
    sheet.rows.forEach((item) => {
      const findings = item.fixed ? `${item.findings} (แก้ไขแล้ว)` : item.findings;
      const cells = [
        { text: item.no }, { text: item.plate }, { text: item.vehicleCode },
        tick(item.formType === 'BUS'), tick(item.formType === 'MINIBUS'), tick(item.formType === 'VAN'),
        tick(item.passed), tick(!item.passed),
        { text: findings, align: 'left', underline: item.fixed },
        { text: item.reinspectionDate }
      ];
      const height = doc.rowHeight(cells, F008_WIDTHS, 24);
      if (y + height > BOTTOM) y = f008Header(doc, sheet, image);
      doc.row(cells, F008_WIDTHS, y, height);
      y += height;
    });
    if (y + 150 > BOTTOM) y = f008Header(doc, sheet, image);
    const x = PAGE.width - PAGE.margin - 390 - 62;
    // each row is as tall as its longest label, so a wider font never spills out of the box
    let top = y + 16;
    [
      { min: 56, labels: ['', '', ''] },
      { min: 20, labels: ['ผู้ตรวจสอบ', 'ผู้รับทราบ', 'ผู้อนุมัติ'] },
      { min: 22, labels: ['Maintenance', 'OP', 'หัวหน้าแผนก Maintenance'] }
    ].forEach(({ min, labels }) => {
      const cells = labels.map((label) => ({ text: label }));
      const height = doc.rowHeight(cells, [130, 130, 130], min);
      cells.forEach((cell, index) => doc.box(x + index * 130, top, 130, height, cell));
      top += height;
    });
    ['checker', 'acknowledger', 'approver'].forEach((key, index) => {
      const signer = signers[key] || {};
      const line = signerLine(signer.name, signer.position);
      doc.signature(signatures[key], x + index * 130 + 4, y + 18, 122, line ? 40 : 52);
      if (line) doc.text(line, x + index * 130 + 65, y + 64, { size: 9, align: 'center' });
    });
    doc.text('F-MA-008', PAGE.width - PAGE.margin, y + 24, { align: 'right' });
  });
  return doc.pages;
}

const F003_WIDTHS = [38, 300, 40, 46, 294];
// limits printed on the paper form that the on-screen checklist labels leave out
const F003_LIMITS = {
  14: '<อายุการใช้งานไม่เกิน 2 ปี>',
  15: '<bus 120-130psi> <van 40-50psi>',
  18: '<อายุการใช้งานไม่เกิน 2 ปี>',
  25: '<bus 6>, <van 2>',
  26: '<bus 8 จุด>',
  29: '<bus 2 (10 lbs)> <van 2 (5 lbs)>',
  32: '<van 10 ปี, bus 20 ปี>'
};
const F003_HEADER = ['ที่', 'รายการ', 'ผ่าน', 'ไม่ผ่าน', 'หมายเหตุ']
  .map((label) => ({ ...HEAD, text: label }));

const fixedNote = ({ fixedOn }) => (fixedOn
  ? `(แก้ไขแล้วเมื่อวันที่ ${formatThaiInspectionDate(fixedOn)})` : '');

function f003Rows(entry) {
  const results = new Map((entry.items || []).map((item) => [item.itemNo, item]));
  return INSPECTION_CHECKLIST_ITEMS.map((item) => {
    const result = results.get(item.id) || {};
    const problem = [result.problemType, result.description].filter(Boolean).join(': ');
    return {
      no: item.id,
      label: [item.label, F003_LIMITS[item.id]].filter(Boolean).join(' '),
      result: result.result,
      note: [problem, fixedNote(result)].filter(Boolean).join(' ')
    };
  });
}

/**
 * F-MA-003 Rev.05 of one entry (GET /inspection). Driver name and licence type are the vehicle's
 * current ones: the entry does not record them. fixedOn on items and Additions comes from
 * f003Entry.js, as do the rows and formCode of a driver's daily check.
 */
export function drawF003(entry, createCanvas, image, signatures = {}, signers = {}) {
  const doc = createDocument(createCanvas);
  const { margin } = PAGE;
  doc.addPage();
  doc.logo(image);
  doc.text('ตารางตรวจเช็คยานพาหนะ', PAGE.width / 2, 58, { size: 16, bold: true, align: 'center' });
  const field = (label, value, x, y) => {
    doc.text(label, x + 100, y, { bold: true, align: 'right' });
    doc.text(value, x + 110, y - 1);
    doc.rule(x + 106, x + 340, y + 8, true);
  };
  const company = entry.customerShortName || entry.customerFactory || entry.customerCode || '';
  const mileage = entry.mileage === null || entry.mileage === undefined ? '' : String(entry.mileage);
  field('ชื่อ พขร.', entry.driverName || '', margin, 92);
  field('วันที่', formatThaiInspectionDate(entry.inspectionDate), 414, 92);
  field('ชื่อบริษัทที่วิ่งงาน', company, margin, 114);
  field('ทะเบียน', entry.registrationPlate, 414, 114);
  field('ประเภทใบขับขี่', entry.drivingLicenseType || '', margin, 136);
  field('เลขไมล์', mileage, 414, 136);
  [['BUS', 'Bus'], ['VAN', 'Van'], ['MINIBUS', 'Minibus']].forEach(([type, label], index) => {
    doc.checkbox(margin + 20 + index * 100, 166, entry.formType === type, label);
  });

  let y = 184;
  const table = (cells, widths, min) => {
    const height = doc.rowHeight(cells, widths, min);
    if (y + height > BOTTOM) {
      doc.addPage();
      doc.row(F003_HEADER, F003_WIDTHS, margin, 22);
      y = margin + 22;
    }
    doc.row(cells, widths, y, height);
    y += height;
  };
  table(F003_HEADER, F003_WIDTHS, 22);
  (entry.rows || f003Rows(entry)).forEach((item) => {
    table([
      { text: item.no },
      { text: item.label, align: 'left' },
      { text: item.result === 'PASS' ? '✓' : '' },
      { text: item.result === 'FAIL' ? '✓' : '' },
      { text: item.note, align: 'left' }
    ], F003_WIDTHS, 20);
  });
  // the Addition block is one labelled cell beside its lines, kept on one page
  const additions = entry.additions || [];
  const lineCount = Math.max(entry.rows ? 1 : 4, additions.length);
  const lines = Array.from({ length: lineCount }, (_, index) => {
    const addition = additions[index];
    const text = addition ? [
      [addition.name, addition.description].filter(Boolean).join(' — '), fixedNote(addition)
    ].filter(Boolean).join(' ') : '';
    const cell = { text, align: 'left' };
    return { cell, height: doc.rowHeight([cell], [658], 20) };
  });
  const blockHeight = lines.reduce((sum, line) => sum + line.height, 0);
  if (y + blockHeight > BOTTOM) {
    doc.addPage();
    y = margin;
  }
  doc.box(margin, y, 60, blockHeight, { text: 'Addition' });
  lines.forEach(({ cell, height }) => {
    doc.box(margin + 60, y, 658, height, cell);
    y += height;
  });

  if (y + 150 > BOTTOM) {
    doc.addPage();
    y = margin;
  }
  doc.checkbox(margin + 4, y + 22, entry.status === 'PASSED', 'ผ่าน');
  doc.checkbox(margin + 150, y + 22, entry.status !== 'PASSED', 'ไม่ผ่าน');
  if (entry.reinspectionDate) {
    const due = `นัดตรวจใหม่ ${formatThaiInspectionDate(entry.reinspectionDate)}`;
    doc.text(due, margin + 300, y + 22, { size: 12 });
  }
  if (entry.remarks) doc.text(`หมายเหตุ: ${entry.remarks}`, margin, y + 46);
  [
    [margin + 60, 'ผู้ตรวจ', entry.recordedBy || '', signatures.checker, signers.checker],
    [480, 'ผู้รับทราบ/อนุมัติ', '', signatures.approver, signers.approver]
  ]
    .forEach(([x, label, name, signed, signer = {}]) => {
      doc.signature(signed, x + 20, y + 52, 170, 36);
      doc.rule(x, x + 210, y + 90);
      doc.text(signerLine(signer.name || name, signer.position), x + 105, y + 104, { align: 'center' });
      doc.text(label, x + 105, y + 120, { bold: true, align: 'center' });
    });
  doc.text(entry.formCode || 'F-MA-003 Rev.05', PAGE.width - margin, y + 144, { align: 'right' });
  return doc.pages;
}

/** Resolves to the loaded image, or null. asset: the source is a file under public/. */
export const loadImage = (source, asset = true) => new Promise((resolve) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => resolve(null);
  image.src = asset ? getPublicAssetPath(source) : source;
});

/** pages: A4 page images as JPEG data URLs. */
export async function savePdf(pages, fileName) {
  const pdf = await PDFDocument.create();
  for (let index = 0; index < pages.length; index += 1) {
    // eslint-disable-next-line no-await-in-loop
    const jpeg = await pdf.embedJpg(pages[index]);
    pdf.addPage([595.28, 841.89]).drawImage(jpeg, {
      x: 0, y: 0, width: 595.28, height: 841.89
    });
  }
  downloadBlob(new Blob([await pdf.save()], { type: 'application/pdf' }), fileName);
}

/** The two forms and their signature boxes, for SignDocumentDialog. */
export const DOCUMENTS = {
  f003: {
    title: 'F-MA-003',
    draw: drawF003,
    slots: [{ key: 'checker', label: 'ผู้ตรวจ' }, { key: 'approver', label: 'ผู้รับทราบ/อนุมัติ' }]
  },
  f008: {
    title: 'F-MA-008',
    draw: drawF008,
    slots: [
      { key: 'checker', label: 'ผู้ตรวจสอบ (Maintenance)' },
      { key: 'acknowledger', label: 'ผู้รับทราบ (OP)' },
      { key: 'approver', label: 'ผู้อนุมัติ (หัวหน้าแผนก Maintenance)' }
    ]
  }
};
