import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import logoSrc from '../assets/student profile logo.jpeg';

// ── Palette ────────────────────────────────────────────────────────────────
const NAVY        = '#0F2044';
const NAVY2       = '#1E3A5F';
const ROYAL       = '#2A5298';
const CYAN_ACC    = '#0EA5E9';
const GOLD        = '#C9A84C';
const GOLD_LIGHT  = '#FDF6E3';
const WHITE       = '#FFFFFF';
const LIGHT       = '#F4F7FB';
const LIGHT2      = '#EBF0F7';
const BORDER      = '#CBD5E1';
const TEXT        = '#1E293B';
const MUTED       = '#64748B';
const SUCCESS     = '#059669';
const SUCCESS_LT  = '#D1FAE5';
const WARN        = '#D97706';
const WARN_LT     = '#FEF3C7';
const DANGER      = '#DC2626';
const DANGER_LT   = '#FEE2E2';

// Logo is 1536×1024 px → aspect ratio 1.5 : 1
const LOGO_ASPECT = 1536 / 1024;

const LEVEL_LABELS = { 1: 'Beginner', 2: 'Developing', 3: 'Proficient', 4: 'Advanced' };
const LEVEL_COLORS = {
  1: { fill: [254, 226, 226], text: [185, 28, 28] },
  2: { fill: [254, 243, 199], text: [146, 64, 14] },
  3: { fill: [219, 234, 254], text: [29, 78, 216] },
  4: { fill: [209, 250, 229], text: [6, 95, 70] },
};

// ── Tiny helpers ───────────────────────────────────────────────────────────
const fmt = (v) => (v == null || v === '' ? '—' : String(v));
const fmtDate = (d) => {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }); }
  catch { return String(d); }
};
function rgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0,2),16), parseInt(h.slice(2,4),16), parseInt(h.slice(4,6),16)];
}
function setFill(doc, hex)   { doc.setFillColor(...rgb(hex)); }
function setDraw(doc, hex)   { doc.setDrawColor(...rgb(hex)); }
function setTxt(doc, hex)    { doc.setTextColor(...rgb(hex)); }

async function toDataUrl(src) {
  if (!src) return null;
  if (src.startsWith('data:')) return src;
  try {
    const res = await fetch(src);
    if (!res.ok) return null;
    const blob = await res.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload  = () => resolve(reader.result);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch { return null; }
}

function pageBreak(doc, y, needed = 20) {
  const ph = doc.internal.pageSize.getHeight();
  if (y + needed > ph - 24) { doc.addPage(); return 20; }
  return y;
}

// ── Rounded rect helper ────────────────────────────────────────────────────
function roundRect(doc, x, y, w, h, r, style = 'F') {
  doc.roundedRect(x, y, w, h, r, r, style);
}

// ── Gradient band simulation (two-tone fill) ───────────────────────────────
function gradientBand(doc, x, y, w, h, hex1, hex2) {
  const steps = 8;
  const [r1,g1,b1] = rgb(hex1);
  const [r2,g2,b2] = rgb(hex2);
  const sw = w / steps;
  for (let i = 0; i < steps; i++) {
    const t = i / (steps - 1);
    doc.setFillColor(
      Math.round(r1 + (r2-r1)*t),
      Math.round(g1 + (g2-g1)*t),
      Math.round(b1 + (b2-b1)*t)
    );
    doc.rect(x + i*sw, y, sw + 0.5, h, 'F');
  }
}

// ── Footer stamp ───────────────────────────────────────────────────────────
function stampFooters(doc, studentName) {
  const total = doc.getNumberOfPages();
  const pw = doc.internal.pageSize.getWidth();
  const ph = doc.internal.pageSize.getHeight();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    // footer band
    setFill(doc, NAVY);
    doc.rect(0, ph - 12, pw, 12, 'F');
    // gold accent line
    setFill(doc, GOLD);
    doc.rect(0, ph - 13, pw, 1, 'F');
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    setTxt(doc, '#94A3B8');
    doc.text('Kanchi Sankara Schools — Confidential Student Report', 14, ph - 5);
    doc.text(`Page ${i} of ${total}`, pw - 14, ph - 5, { align: 'right' });
    doc.setFont('helvetica', 'bold');
    setTxt(doc, GOLD);
    doc.text(studentName || '', pw / 2, ph - 5, { align: 'center' });
  }
}

// ── Section heading ────────────────────────────────────────────────────────
function sectionHead(doc, label, y, icon = '') {
  const pw = doc.internal.pageSize.getWidth();
  // background pill
  setFill(doc, LIGHT2);
  roundRect(doc, 14, y, pw - 28, 9, 2);
  // left accent bar
  setFill(doc, ROYAL);
  doc.rect(14, y, 3.5, 9, 'F');
  // gold dot accent
  setFill(doc, GOLD);
  roundRect(doc, 19, y + 2.5, 4, 4, 1);
  doc.setFontSize(9);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, NAVY);
  doc.text((icon ? icon + '  ' : '') + label.toUpperCase(), 26, y + 6.2);
  setTxt(doc, TEXT);
  doc.setFont('helvetica', 'normal');
  return y + 14;
}

// ── Sub-heading ────────────────────────────────────────────────────────────
function subHead(doc, label, y) {
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, NAVY2);
  doc.text(label, 16, y);
  setDraw(doc, GOLD);
  doc.setLineWidth(0.5);
  doc.line(16, y + 1.5, 16 + doc.getTextWidth(label), y + 1.5);
  doc.setFont('helvetica', 'normal');
  setTxt(doc, TEXT);
  return y + 7;
}

// ── Info pill (key + value inline) ────────────────────────────────────────
function infoPill(doc, x, y, w, label, value, accent = ROYAL) {
  setFill(doc, WHITE);
  setDraw(doc, BORDER);
  doc.setLineWidth(0.3);
  roundRect(doc, x, y, w, 11, 2, 'FD');
  // left accent
  setFill(doc, accent);
  roundRect(doc, x, y, 2.5, 11, 1);
  doc.setFontSize(6.5);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, MUTED);
  doc.text(label.toUpperCase(), x + 5, y + 4.2);
  doc.setFontSize(8);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, TEXT);
  const lines = doc.splitTextToSize(fmt(value), w - 7);
  doc.text(lines[0] || '—', x + 5, y + 8.5);
}

// ── Level badge ────────────────────────────────────────────────────────────
function levelBadge(doc, x, y, level) {
  const lc = LEVEL_COLORS[level] || { fill: [241,245,249], text: [100,116,139] };
  const label = level ? `L${level}  ${LEVEL_LABELS[level]}` : '—';
  const bw = 36;
  doc.setFillColor(...lc.fill);
  roundRect(doc, x, y - 3.5, bw, 6, 2);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...lc.text);
  doc.text(label, x + bw / 2, y + 0.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  setTxt(doc, TEXT);
}

// ── Page 1 premium header ──────────────────────────────────────────────────
async function drawHeader(doc, student, logoDataUrl, photoDataUrl) {
  const pw = doc.internal.pageSize.getWidth();

  // Deep navy-to-royal gradient header band
  gradientBand(doc, 0, 0, pw, 44, NAVY, ROYAL);

  // Gold bottom stripe
  setFill(doc, GOLD);
  doc.rect(0, 44, pw, 1.5, 'F');

  // Cyan thin stripe
  setFill(doc, CYAN_ACC);
  doc.rect(0, 45.5, pw, 0.8, 'F');

  // Logo — centred in header, correct 3:2 aspect ratio
  if (logoDataUrl) {
    try {
      const logoH = 30;
      const logoW = logoH * LOGO_ASPECT;
      const logoX = (pw - logoW) / 2;
      doc.addImage(logoDataUrl, 'JPEG', logoX, 7, logoW, logoH, undefined, 'FAST');
    } catch {
      doc.setFontSize(15);
      doc.setFont('helvetica', 'bold');
      setTxt(doc, WHITE);
      doc.text('KANCHI SANKARA SCHOOLS', pw / 2, 26, { align: 'center' });
    }
  } else {
    doc.setFontSize(15);
    doc.setFont('helvetica', 'bold');
    setTxt(doc, WHITE);
    doc.text('KANCHI SANKARA SCHOOLS', pw / 2, 26, { align: 'center' });
  }

  // Report title ribbon
  setFill(doc, LIGHT);
  doc.rect(0, 46.3, pw, 11, 'F');
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, NAVY);
  doc.text('STUDENT SKILL DEVELOPMENT REPORT', pw / 2, 53.5, { align: 'center' });
  // decorative dots either side of title
  setFill(doc, GOLD);
  roundRect(doc, pw/2 - 62, 51, 3, 3, 1);
  roundRect(doc, pw/2 + 59, 51, 3, 3, 1);

  // ── Profile card ──────────────────────────────────────────────────────
  const cardY = 58;
  const cardH = 46;
  setFill(doc, WHITE);
  setDraw(doc, BORDER);
  doc.setLineWidth(0.4);
  roundRect(doc, 10, cardY, pw - 20, cardH, 3, 'FD');

  // left accent bar on card
  setFill(doc, ROYAL);
  doc.rect(10, cardY, 3, cardH, 'F');

  // Student photo
  const photoSize = 34;
  const photoX = 17;
  const photoY = cardY + 6;
  if (photoDataUrl) {
    try {
      roundRect(doc, photoX, photoY, photoSize, photoSize, 2, 'F');
      doc.addImage(photoDataUrl, 'JPEG', photoX, photoY, photoSize, photoSize, undefined, 'FAST');
      setDraw(doc, ROYAL);
      doc.setLineWidth(0.6);
      roundRect(doc, photoX, photoY, photoSize, photoSize, 2, 'S');
    } catch { _drawPhotoBox(doc, photoX, photoY, photoSize); }
  } else {
    _drawPhotoBox(doc, photoX, photoY, photoSize);
  }

  // Student name
  const tx = photoX + photoSize + 7;
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, NAVY);
  doc.text(fmt(student.name), tx, cardY + 12);

  // Admission badge
  const admW = 44;
  setFill(doc, LIGHT2);
  roundRect(doc, tx, cardY + 14, admW, 6, 2);
  doc.setFontSize(7);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, ROYAL);
  doc.text(fmt(student.admissionNumber), tx + admW / 2, cardY + 18.5, { align: 'center' });

  // Info pills — 3 per row × 2 rows
  const pillW = (pw - tx - 16) / 3 - 2;
  const pillData = [
    ['Class & Section', `${student.class?.name || '—'}  ${student.section || ''}`],
    ['Academic Year',   student.academicYear?.label],
    ['Gender',          student.gender ? student.gender[0].toUpperCase() + student.gender.slice(1) : '—'],
    ['Date of Birth',   fmtDate(student.dateOfBirth)],
    ['Roll Number',     student.rollNumber],
    ['Report Date',     new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'long', year: 'numeric' })],
  ];
  const accents = [ROYAL, ROYAL, CYAN_ACC, CYAN_ACC, GOLD, GOLD];
  pillData.forEach(([lbl, val], i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const px = tx + col * (pillW + 2);
    const py = cardY + 22 + row * 13;
    infoPill(doc, px, py, pillW, lbl, val, accents[i]);
  });

  return cardY + cardH + 6;
}

function _drawPhotoBox(doc, x, y, size) {
  setFill(doc, LIGHT2);
  roundRect(doc, x, y, size, size, 2);
  doc.setFontSize(6.5);
  setTxt(doc, MUTED);
  doc.text('No Photo', x + size / 2, y + size / 2 + 1, { align: 'center' });
  setDraw(doc, BORDER);
  doc.setLineWidth(0.4);
  roundRect(doc, x, y, size, size, 2, 'S');
}

// ── Compact page header for pages 2+ ──────────────────────────────────────
function drawPageHeader(doc, studentName, logoDataUrl) {
  const pw = doc.internal.pageSize.getWidth();
  gradientBand(doc, 0, 0, pw, 14, NAVY, ROYAL);
  setFill(doc, GOLD);
  doc.rect(0, 14, pw, 0.8, 'F');
  // logo small
  if (logoDataUrl) {
    try {
      const lh = 10, lw = lh * LOGO_ASPECT;
      doc.addImage(logoDataUrl, 'JPEG', 14, 2, lw, lh, undefined, 'FAST');
    } catch {}
  }
  doc.setFontSize(7.5);
  doc.setFont('helvetica', 'bold');
  setTxt(doc, WHITE);
  doc.text('STUDENT SKILL DEVELOPMENT REPORT', pw / 2, 9.5, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  setTxt(doc, '#94A3B8');
  doc.text(studentName || '', pw - 14, 9.5, { align: 'right' });
  return 20;
}

// ── Section 1: Student Information ────────────────────────────────────────
function drawStudentInfo(doc, student, startY, logoDataUrl) {
  let y = pageBreak(doc, startY, 30);
  if (y === 20) y = drawPageHeader(doc, student.name, logoDataUrl);
  y = sectionHead(doc, '1. Student Information', y);

  const pw = doc.internal.pageSize.getWidth();
  const half = (pw - 30) / 2;

  const left = [
    ['Full Name',        student.name],
    ['Admission Number', student.admissionNumber],
    ['Roll Number',      student.rollNumber],
    ['Date of Birth',    fmtDate(student.dateOfBirth)],
    ['Gender',           student.gender ? student.gender[0].toUpperCase() + student.gender.slice(1) : null],
    ['Status',           student.isActive ? 'Active' : 'Inactive'],
  ];
  const right = [
    ['Class',          student.class?.name],
    ['Section',        student.section],
    ['Academic Year',  student.academicYear?.label],
    ['User Account',   student.userAccount ? 'Linked' : 'Not linked'],
    ['Created',        fmtDate(student.createdAt)],
    ['Last Updated',   fmtDate(student.updatedAt)],
  ];

  const tblBase = {
    styles: { fontSize: 8, cellPadding: 2.8, lineColor: rgb(BORDER), lineWidth: 0.25 },
    headStyles: { fillColor: rgb(NAVY2), textColor: [255,255,255], fontStyle: 'bold', fontSize: 7.5 },
    alternateRowStyles: { fillColor: rgb(LIGHT) },
    columnStyles: { 0: { fontStyle: 'bold', textColor: rgb(MUTED), cellWidth: 40 } },
    theme: 'grid',
  };

  autoTable(doc, { ...tblBase, startY: y, margin: { left: 14, right: 14 }, tableWidth: half,
    head: [['Field', 'Value']], body: left.map(([l,v]) => [l, fmt(v)]) });
  const leftEnd = doc.lastAutoTable.finalY;
  autoTable(doc, { ...tblBase, startY: y, margin: { left: 16 + half, right: 14 }, tableWidth: half,
    head: [['Field', 'Value']], body: right.map(([l,v]) => [l, fmt(v)]) });
  const rightEnd = doc.lastAutoTable.finalY;
  y = Math.max(leftEnd, rightEnd) + 5;

  const g = student.guardian || {};
  if (g.name || g.phone || g.email) {
    y = pageBreak(doc, y, 20);
    autoTable(doc, { ...tblBase, startY: y, margin: { left: 14, right: 14 },
      head: [['Guardian Name', 'Relation', 'Phone', 'Email']],
      body: [[fmt(g.name), fmt(g.relation), fmt(g.phone), fmt(g.email)]],
      headStyles: { fillColor: rgb(ROYAL), textColor: [255,255,255], fontStyle: 'bold', fontSize: 7.5 },
    });
    y = doc.lastAutoTable.finalY + 5;
  }
  return y;
}

// ── Section 2: Skill Assessments ──────────────────────────────────────────
function drawSkills(doc, assessments, startY, logoDataUrl, studentName) {
  let y = pageBreak(doc, startY, 24);
  if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
  y = sectionHead(doc, '2. Skill Assessments', y);

  const pw = doc.internal.pageSize.getWidth();

  if (!assessments.length) {
    setFill(doc, LIGHT);
    roundRect(doc, 14, y, pw - 28, 14, 3);
    doc.setFontSize(8); setTxt(doc, MUTED);
    doc.text('No approved skill assessments recorded.', pw / 2, y + 9, { align: 'center' });
    return y + 18;
  }

  const areaMap = {};
  assessments.forEach((a) => {
    const k = a.skillArea?.name || 'Other';
    (areaMap[k] = areaMap[k] || []).push(a);
  });

  for (const [areaName, list] of Object.entries(areaMap)) {
    y = pageBreak(doc, y, 28);
    if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
    y = subHead(doc, areaName, y);

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      head: [['Sub-Skill', 'Level', 'Term', 'Academic Year', 'Remarks']],
      body: list.map((a) => [
        fmt(a.subSkill?.name),
        a.level ? `L${a.level} — ${LEVEL_LABELS[a.level] || ''}` : '—',
        fmt(a.term?.name),
        fmt(a.academicYear?.label),
        fmt(a.remarks),
      ]),
      styles: { fontSize: 7.5, cellPadding: 2.5, lineColor: rgb(BORDER), lineWidth: 0.25 },
      headStyles: { fillColor: rgb(NAVY2), textColor: [255,255,255], fontStyle: 'bold', fontSize: 7.5 },
      alternateRowStyles: { fillColor: rgb(LIGHT) },
      columnStyles: {
        0: { cellWidth: 44 },
        1: { cellWidth: 34 },
        2: { cellWidth: 22 },
        3: { cellWidth: 28 },
        4: { cellWidth: 'auto' },
      },
      didParseCell(data) {
        if (data.section === 'body' && data.column.index === 1) {
          const lvl = list[data.row.index]?.level;
          if (lvl && LEVEL_COLORS[lvl]) {
            data.cell.styles.fillColor = LEVEL_COLORS[lvl].fill;
            data.cell.styles.textColor = LEVEL_COLORS[lvl].text;
          }
          data.cell.styles.fontStyle = 'bold';
        }
      },
      theme: 'grid',
    });
    y = doc.lastAutoTable.finalY + 6;
  }
  return y;
}

// ── Section 3: Classroom Performance ──────────────────────────────────────
async function drawClassroomPerformances(doc, records, startY, logoDataUrl, studentName) {
  let y = pageBreak(doc, startY, 24);
  if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
  y = sectionHead(doc, '3. Classroom Performance', y);

  const pw = doc.internal.pageSize.getWidth();

  if (!records.length) {
    setFill(doc, LIGHT);
    roundRect(doc, 14, y, pw - 28, 14, 3);
    doc.setFontSize(8); setTxt(doc, MUTED);
    doc.text('No classroom performance records found.', pw / 2, y + 9, { align: 'center' });
    return y + 18;
  }

  for (let i = 0; i < records.length; i++) {
    const rec = records[i];
    y = pageBreak(doc, y, 38);
    if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);

    // Card background
    setFill(doc, WHITE);
    setDraw(doc, BORDER);
    doc.setLineWidth(0.3);
    roundRect(doc, 14, y, pw - 28, 10, 2, 'FD');

    // Royal left accent
    setFill(doc, ROYAL);
    doc.rect(14, y, 3, 10, 'F');

    // Activity number badge
    setFill(doc, NAVY);
    roundRect(doc, 19, y + 2, 7, 6, 1);
    doc.setFontSize(7); doc.setFont('helvetica', 'bold'); setTxt(doc, WHITE);
    doc.text(String(i + 1), 22.5, y + 6.2, { align: 'center' });

    // Title
    doc.setFontSize(9); doc.setFont('helvetica', 'bold'); setTxt(doc, NAVY);
    doc.text(fmt(rec.activityTitle || rec.title), 29, y + 6.5);
    y += 12;

    // Meta row
    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      head: [['Skill Area', 'Sub-Skill', 'Level', 'Date', 'Teacher']],
      body: [[
        fmt(rec.skillArea?.name),
        fmt(rec.subSkill?.name),
        fmt(rec.performanceLevel || rec.level),
        fmtDate(rec.performanceDate || rec.activityDate),
        fmt(rec.teacherName),
      ]],
      styles: { fontSize: 7.5, cellPadding: 2.2, lineColor: rgb(BORDER), lineWidth: 0.25 },
      headStyles: { fillColor: rgb(LIGHT2), textColor: rgb(NAVY2), fontStyle: 'bold', fontSize: 7.5, lineColor: rgb(BORDER), lineWidth: 0.3 },
      theme: 'grid',
    });
    y = doc.lastAutoTable.finalY + 3;

    // Description
    const desc = rec.performanceDescription || rec.description || '';
    if (desc) {
      y = pageBreak(doc, y, 12);
      if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
      doc.setFontSize(7.5); doc.setFont('helvetica', 'italic'); setTxt(doc, MUTED);
      const lines = doc.splitTextToSize(desc, pw - 32);
      doc.text(lines, 16, y);
      y += lines.length * 3.8 + 2;
    }

    // Teacher observation box
    const obs = rec.teacherObservation || rec.observationNotes || '';
    if (obs) {
      y = pageBreak(doc, y, 16);
      if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
      const obsLines = doc.splitTextToSize(obs, pw - 42);
      const obsH = obsLines.length * 3.8 + 9;
      setFill(doc, LIGHT2);
      setDraw(doc, ROYAL);
      doc.setLineWidth(0.3);
      roundRect(doc, 14, y, pw - 28, obsH, 2, 'FD');
      setFill(doc, ROYAL);
      doc.rect(14, y, 2.5, obsH, 'F');
      doc.setFontSize(7); doc.setFont('helvetica', 'bold'); setTxt(doc, ROYAL);
      doc.text('Teacher Observation:', 19, y + 5);
      doc.setFont('helvetica', 'normal'); setTxt(doc, TEXT);
      doc.text(obsLines, 19, y + 9);
      y += obsH + 4;
    }

    if (rec.photos?.length) y = await _embedImages(doc, rec.photos, y, logoDataUrl, studentName);
    if (rec.supportingFiles?.length) y = await _embedFiles(doc, rec.supportingFiles, y, logoDataUrl, studentName);

    // separator
    setDraw(doc, BORDER);
    doc.setLineWidth(0.3);
    doc.line(14, y + 2, pw - 14, y + 2);
    y += 7;
  }
  return y;
}

// ── Section 4: Competition Records ────────────────────────────────────────
async function drawCompetitions(doc, records, startY, logoDataUrl, studentName) {
  let y = pageBreak(doc, startY, 24);
  if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
  y = sectionHead(doc, '4. Competition Records', y);

  const pw = doc.internal.pageSize.getWidth();

  if (!records.length) {
    setFill(doc, LIGHT);
    roundRect(doc, 14, y, pw - 28, 14, 3);
    doc.setFontSize(8); setTxt(doc, MUTED);
    doc.text('No competition records found.', pw / 2, y + 9, { align: 'center' });
    return y + 18;
  }

  for (let i = 0; i < records.length; i++) {
    const comp = records[i];
    const isWinner = comp.participationStatus === 'Winner';
    y = pageBreak(doc, y, 38);
    if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);

    // Card
    setFill(doc, isWinner ? GOLD_LIGHT : WHITE);
    setDraw(doc, isWinner ? GOLD : BORDER);
    doc.setLineWidth(0.4);
    roundRect(doc, 14, y, pw - 28, 10, 2, 'FD');
    setFill(doc, isWinner ? GOLD : ROYAL);
    doc.rect(14, y, 3, 10, 'F');

    // Number badge
    setFill(doc, isWinner ? WARN : NAVY);
    roundRect(doc, 19, y + 2, 7, 6, 1);
    doc.setFontSize(7); doc.setFont('helvetica', 'bold'); setTxt(doc, WHITE);
    doc.text(String(i + 1), 22.5, y + 6.2, { align: 'center' });

    // Winner star
    if (isWinner) {
      doc.setFontSize(9); setTxt(doc, GOLD);
      doc.text('\u2605', pw - 20, y + 6.5);
    }

    doc.setFontSize(9); doc.setFont('helvetica', 'bold');
    setTxt(doc, isWinner ? WARN : NAVY);
    doc.text(fmt(comp.competitionName), 29, y + 6.5);
    y += 12;

    autoTable(doc, {
      startY: y,
      margin: { left: 14, right: 14 },
      head: [['Skill Area', 'Type', 'Date', 'Organizer', 'Status', 'Achievement']],
      body: [[
        fmt(comp.skillArea?.name),
        fmt(comp.competitionType),
        fmtDate(comp.competitionDate),
        fmt(comp.organizer),
        fmt(comp.participationStatus),
        fmt(comp.achievement),
      ]],
      styles: { fontSize: 7.5, cellPadding: 2.2, lineColor: rgb(BORDER), lineWidth: 0.25 },
      headStyles: { fillColor: rgb(isWinner ? GOLD_LIGHT : LIGHT2), textColor: rgb(NAVY2), fontStyle: 'bold', fontSize: 7.5, lineColor: rgb(BORDER), lineWidth: 0.3 },
      didParseCell(data) {
        if (data.section === 'body' && data.column.index === 4 && isWinner) {
          data.cell.styles.fillColor = rgb(GOLD_LIGHT);
          data.cell.styles.fontStyle = 'bold';
          data.cell.styles.textColor = rgb(WARN);
        }
      },
      theme: 'grid',
    });
    y = doc.lastAutoTable.finalY + 3;

    if (comp.awardDetails) {
      y = pageBreak(doc, y, 10);
      setFill(doc, GOLD_LIGHT);
      setDraw(doc, GOLD);
      doc.setLineWidth(0.3);
      roundRect(doc, 14, y, pw - 28, 8, 2, 'FD');
      doc.setFontSize(7.5); doc.setFont('helvetica', 'bold'); setTxt(doc, WARN);
      doc.text('\u2605  Award: ', 17, y + 5.2);
      doc.setFont('helvetica', 'normal'); setTxt(doc, TEXT);
      doc.text(fmt(comp.awardDetails), 17 + doc.getTextWidth('\u2605  Award: '), y + 5.2);
      y += 11;
    }

    if (comp.description) {
      y = pageBreak(doc, y, 10);
      doc.setFontSize(7.5); doc.setFont('helvetica', 'italic'); setTxt(doc, MUTED);
      const lines = doc.splitTextToSize(comp.description, pw - 28);
      doc.text(lines, 16, y);
      y += lines.length * 3.8 + 2;
    }

    if (comp.photos?.length) y = await _embedImages(doc, comp.photos, y, logoDataUrl, studentName);
    if (comp.supportingFiles?.length) y = await _embedFiles(doc, comp.supportingFiles, y, logoDataUrl, studentName);

    setDraw(doc, BORDER);
    doc.setLineWidth(0.3);
    doc.line(14, y + 2, pw - 14, y + 2);
    y += 7;
  }
  return y;
}

// ── Section 5: Kanchi Reads & Work Submissions ────────────────────────────
async function drawSubmissions(doc, submissions, startY, logoDataUrl, studentName) {
  let y = pageBreak(doc, startY, 24);
  if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
  y = sectionHead(doc, '5. Kanchi Reads & Work Submissions', y);

  const pw = doc.internal.pageSize.getWidth();

  if (!submissions.length) {
    setFill(doc, LIGHT);
    roundRect(doc, 14, y, pw - 28, 20, 3);
    setFill(doc, LIGHT2);
    roundRect(doc, pw/2 - 10, y + 3, 20, 8, 2);
    doc.setFontSize(8); setTxt(doc, MUTED);
    doc.text('No work submissions found.', pw / 2, y + 14, { align: 'center' });
    return y + 24;
  }

  const rows = submissions.map((sub, i) => {
    const files = sub.files?.length ? sub.files : [];
    const names = files.map((f) => f.originalName || f.fileName || 'File').join(', ') || '—';
    const types = files.map((f) => (f.mimeType || '').split('/')[0] || 'file').join(', ') || '—';
    return [String(i + 1), fmt(sub.class?.name), fmtDate(sub.createdAt), names, types, fmt(sub.submittedBy?.name || sub.submittedByName)];
  });

  autoTable(doc, {
    startY: y,
    margin: { left: 14, right: 14 },
    head: [['#', 'Class', 'Date', 'File(s)', 'Type', 'Uploaded By']],
    body: rows,
    styles: { fontSize: 7.5, cellPadding: 2.5, lineColor: rgb(BORDER), lineWidth: 0.25 },
    headStyles: { fillColor: rgb(NAVY2), textColor: [255,255,255], fontStyle: 'bold', fontSize: 7.5 },
    alternateRowStyles: { fillColor: rgb(LIGHT) },
    columnStyles: { 0: { cellWidth: 8 }, 1: { cellWidth: 22 }, 2: { cellWidth: 22 }, 3: { cellWidth: 'auto' }, 4: { cellWidth: 22 }, 5: { cellWidth: 32 } },
    theme: 'grid',
  });
  y = doc.lastAutoTable.finalY + 5;

  for (const sub of submissions) {
    const imgFiles = (sub.files || []).filter((f) => (f.mimeType || '').startsWith('image/') && (f.dataUrl || f.filePath));
    if (imgFiles.length) {
      const photos = imgFiles.map((f) => ({ previewUrl: f.dataUrl || (f.filePath ? `/${f.filePath}` : null), name: f.originalName || f.fileName }));
      y = await _embedImages(doc, photos, y, logoDataUrl, studentName);
    }
  }
  return y;
}

// ── Image grid helper ──────────────────────────────────────────────────────
async function _embedImages(doc, photos, startY, logoDataUrl, studentName) {
  const valid = [];
  for (const p of photos) {
    const src = p.previewUrl || p.dataUrl;
    if (!src) continue;
    const du = await toDataUrl(src);
    if (du?.startsWith('data:image')) valid.push({ du, name: p.name || p.description || '' });
  }
  if (!valid.length) return startY;

  const pw = doc.internal.pageSize.getWidth();
  const imgW = 56, imgH = 42, gap = 4;
  const perRow = Math.floor((pw - 28 + gap) / (imgW + gap));

  let y = pageBreak(doc, startY, imgH + 16);
  if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);

  doc.setFontSize(7); doc.setFont('helvetica', 'bold'); setTxt(doc, MUTED);
  doc.text('PHOTOS', 14, y);
  y += 5;

  let col = 0;
  for (const img of valid) {
    if (col === 0) {
      y = pageBreak(doc, y, imgH + 12);
      if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);
    }
    const x = 14 + col * (imgW + gap);
    // shadow effect
    setFill(doc, '#E2E8F0');
    roundRect(doc, x + 1, y + 1, imgW, imgH, 2);
    try {
      roundRect(doc, x, y, imgW, imgH, 2, 'F');
      doc.addImage(img.du, 'JPEG', x, y, imgW, imgH, undefined, 'FAST');
    } catch {
      setFill(doc, LIGHT2);
      roundRect(doc, x, y, imgW, imgH, 2);
      doc.setFontSize(6.5); setTxt(doc, MUTED);
      doc.text('Image unavailable', x + imgW / 2, y + imgH / 2, { align: 'center' });
    }
    setDraw(doc, ROYAL); doc.setLineWidth(0.4);
    roundRect(doc, x, y, imgW, imgH, 2, 'S');
    if (img.name) {
      doc.setFontSize(6); doc.setFont('helvetica', 'normal'); setTxt(doc, MUTED);
      doc.text(doc.splitTextToSize(img.name, imgW)[0], x, y + imgH + 3.5);
    }
    col++;
    if (col >= perRow) { col = 0; y += imgH + 9; }
  }
  if (col > 0) y += imgH + 9;
  return y + 2;
}

// ── Supporting files helper ────────────────────────────────────────────────
async function _embedFiles(doc, files, startY, logoDataUrl, studentName) {
  if (!files.length) return startY;
  const pw = doc.internal.pageSize.getWidth();
  let y = pageBreak(doc, startY, 12);
  if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);

  doc.setFontSize(7); doc.setFont('helvetica', 'bold'); setTxt(doc, MUTED);
  doc.text('ATTACHMENTS', 14, y);
  y += 5;

  for (const file of files) {
    const mime = file.type || file.mimeType || '';
    const name = file.name || file.originalName || 'Attachment';
    const isVideo = mime.startsWith('video/');
    const isPdf   = mime === 'application/pdf';
    const isImage = mime.startsWith('image/');

    y = pageBreak(doc, y, 10);
    if (y === 20) y = drawPageHeader(doc, studentName, logoDataUrl);

    if (isImage) {
      const src = file.dataUrl || file.previewUrl;
      if (src) { y = await _embedImages(doc, [{ previewUrl: src, name }], y, logoDataUrl, studentName); continue; }
    }

    if (isPdf) {
      setFill(doc, DANGER_LT);
      setDraw(doc, DANGER);
      doc.setLineWidth(0.3);
      roundRect(doc, 14, y, pw - 28, 9, 2, 'FD');
      doc.setFontSize(7.5); doc.setFont('helvetica', 'bold'); setTxt(doc, DANGER);
      doc.text('PDF', 18, y + 5.8);
      doc.setFont('helvetica', 'normal'); setTxt(doc, TEXT);
      doc.text(name, 18 + doc.getTextWidth('PDF') + 3, y + 5.8);
      if (file.dataUrl) {
        try { doc.link(14, y, pw - 28, 9, { url: file.dataUrl }); } catch {}
        doc.setFontSize(6.5); setTxt(doc, MUTED);
        doc.text('(click to open)', pw - 16, y + 5.8, { align: 'right' });
      }
      y += 12; continue;
    }

    if (isVideo) {
      setFill(doc, WARN_LT);
      setDraw(doc, WARN);
      doc.setLineWidth(0.3);
      roundRect(doc, 14, y, pw - 28, 9, 2, 'FD');
      doc.setFontSize(7.5); doc.setFont('helvetica', 'bold'); setTxt(doc, WARN);
      doc.text('\u25B6  VIDEO', 18, y + 5.8);
      doc.setFont('helvetica', 'normal'); setTxt(doc, TEXT);
      doc.text(name, 18 + doc.getTextWidth('\u25B6  VIDEO') + 3, y + 5.8);
      const videoSrc = file.dataUrl || file.url || file.filePath;
      if (videoSrc) {
        try { doc.link(14, y, pw - 28, 9, { url: videoSrc.startsWith('data:') ? videoSrc : `/${videoSrc}` }); } catch {}
        doc.setFontSize(6.5); setTxt(doc, MUTED);
        doc.text('(click to play)', pw - 16, y + 5.8, { align: 'right' });
      }
      y += 12; continue;
    }

    doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); setTxt(doc, MUTED);
    doc.text(`\u2022  ${name}`, 17, y + 4);
    y += 7;
  }
  return y + 2;
}

// ── Main export ────────────────────────────────────────────────────────────
export async function generateStudentPdf(student, assessments, submissions, classroomRecords, competitionRecords, skillAreas) {
  if (!student) return;

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  doc.setFont('helvetica', 'normal');

  const logoDataUrl = await toDataUrl(logoSrc);

  let photoDataUrl = null;
  if (student.photo) {
    const src = student.photo.startsWith('data:') ? student.photo : `/${student.photo}`;
    photoDataUrl = await toDataUrl(src);
  }

  // Page 1 — full premium header + student info
  let y = await drawHeader(doc, student, logoDataUrl, photoDataUrl);
  y = drawStudentInfo(doc, student, y, logoDataUrl);

  // Page 2 — skill assessments
  y = drawSkills(doc, assessments, y, logoDataUrl, student.name);

  // Page 3 — classroom performance
  y = await drawClassroomPerformances(doc, classroomRecords, y, logoDataUrl, student.name);

  // Page 4 — competitions + submissions
  y = await drawCompetitions(doc, competitionRecords, y, logoDataUrl, student.name);
  y = await drawSubmissions(doc, submissions, y, logoDataUrl, student.name);

  stampFooters(doc, student.name || 'Student');

  const safeName = (student.name || 'Student').replace(/[^a-zA-Z0-9]/g, '_');
  const admission = student.admissionNumber || student._id || 'export';
  doc.save(`${safeName}_${admission}_Report.pdf`);
}
