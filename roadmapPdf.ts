import { jsPDF } from 'jspdf';
import { PlanAnswers, Roadmap } from './types';

// ==========================================
// Q1 ROADMAP PDF — text-based A4 export in the Yenko palette.
// (Replaces the KCL html2canvas Founder Profile export.)
// ==========================================

const TEAL: [number, number, number] = [16, 120, 139];
const INK: [number, number, number] = [15, 23, 42];
const MUTED: [number, number, number] = [100, 116, 139];
const LINE: [number, number, number] = [226, 232, 240];

/** jsPDF's built-in fonts can't draw emoji or curly quotes reliably — keep text plain. */
const plain = (s: string) =>
  s
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[–—]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\x00-\x7F£]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

export async function generateRoadmapPDF(answers: PlanAnswers, roadmap: Roadmap): Promise<Blob> {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210;
  const M = 18;
  const CW = W - M * 2;
  let y = 0;

  const ensure = (h: number) => {
    if (y + h > 280) {
      doc.addPage();
      y = 20;
    }
  };

  const heading = (label: string) => {
    ensure(14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...TEAL);
    doc.text(label.toUpperCase(), M, y);
    y += 5;
  };

  const para = (text: string, size = 10.5, color = INK, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(plain(text), CW);
    ensure(lines.length * size * 0.45 + 2);
    doc.text(lines, M, y);
    y += lines.length * size * 0.45 + 2;
  };

  const bullets = (items: string[]) => {
    items.forEach((t) => {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10.5);
      doc.setTextColor(...INK);
      const lines = doc.splitTextToSize(plain(t), CW - 6);
      ensure(lines.length * 4.8 + 1.5);
      doc.setTextColor(...TEAL);
      doc.text('-', M, y);
      doc.setTextColor(...INK);
      doc.text(lines, M + 5, y);
      y += lines.length * 4.8 + 1.5;
    });
  };

  const divider = () => {
    y += 2;
    doc.setDrawColor(...LINE);
    doc.line(M, y, W - M, y);
    y += 7;
  };

  // Header band
  doc.setFillColor(...TEAL);
  doc.rect(0, 0, W, 34, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('YENKO  ·  YLS3 THE 2027 PRE-LOCK IN', M, 12);
  doc.setFontSize(20);
  doc.text(plain(`${answers.name || 'Your'}${answers.name ? "'s" : ''} Q1 Roadmap`), M, 24);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(plain(`${answers.industry || ''}${answers.industry ? '  |  ' : ''}January - March 2027`), M, 30);
  y = 46;

  heading('What we heard');
  bullets(roadmap.heard);
  divider();

  heading('Your one bet for Q1 - by 31st March 2027');
  para(roadmap.focus, 14, INK, true);
  divider();

  heading('What has to be true');
  para(roadmap.assumption);
  y += 1;
  heading('Test it in January');
  para(roadmap.testThisJanuary);
  divider();

  heading('One number to watch');
  para(roadmap.metric.metric, 11, INK, true);
  para(`Keep it honest with: ${roadmap.metric.counter}`, 10, MUTED);
  divider();

  if (roadmap.watchOuts.length) {
    heading('Watch-outs');
    bullets(roadmap.watchOuts);
    divider();
  }

  heading(`First step this week (${roadmap.firstStep.timeEstimate})`);
  para(roadmap.firstStep.action);
  y += 1;
  heading('Your if-then plan');
  para(roadmap.ifThen);

  if (roadmap.checkInDate) {
    divider();
    para(`We'll check in on ${roadmap.checkInDate}.`, 10, MUTED);
  }

  // Footer
  doc.setFontSize(8);
  doc.setTextColor(...MUTED);
  doc.text('yenkoapp.com  ·  @yenkoapp', M, 289);

  const safeName = (answers.name || 'Founder').replace(/[^a-zA-Z0-9]/g, '-');
  doc.save(`${safeName}-Yenko-Q1-Roadmap.pdf`);
  return doc.output('blob');
}
