'use client';

import { jsPDF } from 'jspdf';
import type { ClientPrompt, ReportRecord } from './types';

export interface AlbumPdfEntry {
  dayIndex: number;
  authorName: string;
  sealedAt: string | null;
  stampUrl: string | null;
  prompt: ClientPrompt | null;
  greeting: string | null;
  body: string | null;
  secretPlain: string | null;
  report: ReportRecord | null;
}

async function fetchImageDataUrl(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    return await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Failed to read image'));
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

/**
 * Generates a cosy downloadable PDF Album:
 * - Cover page
 * - One letter per page with stamp top-right
 * - Examiner's Report on the following page
 */
export async function downloadAlbumPdf(
  entries: AlbumPdfEntry[],
  meName: string,
  partnerName: string
): Promise<void> {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 48;

  const paintCreamPage = () => {
    doc.setFillColor(243, 235, 216);
    doc.rect(0, 0, pageW, pageH, 'F');
    doc.setDrawColor(43, 38, 34);
    doc.setLineWidth(1.5);
    doc.rect(24, 24, pageW - 48, pageH - 48);
  };

  // Cover Page
  doc.setFillColor(31, 53, 87);
  doc.rect(0, 0, pageW, pageH, 'F');
  doc.setDrawColor(232, 182, 74);
  doc.setLineWidth(2.5);
  doc.rect(32, 32, pageW - 64, pageH - 64);

  doc.setTextColor(232, 182, 74);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(34);
  doc.text('NIGHT POST', pageW / 2, 230, { align: 'center' });

  doc.setTextColor(243, 235, 216);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(18);
  doc.text('Advent Letter Calendar Album · 2026', pageW / 2, 270, { align: 'center' });

  doc.setFontSize(22);
  doc.text(`${meName} & ${partnerName}`, pageW / 2, 340, { align: 'center' });

  doc.setFontSize(13);
  doc.setTextColor(210, 218, 230);
  doc.text(
    `${entries.length} opened letters · IELTS Writing Task 1 memories`,
    pageW / 2,
    385,
    { align: 'center' }
  );

  for (const entry of entries) {
    if (!entry.body) continue;

    // Page A: Letter with stamp top-right
    doc.addPage();
    paintCreamPage();

    doc.setTextColor(184, 53, 46);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.text(
      `WRITING TASK 1 · DAY ${entry.dayIndex} (${entry.prompt?.dateLabel || ''})`,
      margin,
      62
    );

    doc.setTextColor(43, 38, 34);
    doc.setFontSize(18);
    doc.text(`From ${entry.authorName}`, margin, 86);

    if (entry.secretPlain) {
      doc.setFont('helvetica', 'italic');
      doc.setFontSize(11);
      doc.setTextColor(92, 82, 72);
      doc.text(`Stamp secret word: "${entry.secretPlain}"`, margin, 106);
    }

    // Stamp top-right
    if (entry.stampUrl) {
      const dataUrl = await fetchImageDataUrl(entry.stampUrl);
      if (dataUrl) {
        doc.addImage(dataUrl, 'PNG', pageW - margin - 108, 44, 105, 140);
      }
    }

    // Prompt summary box
    let cursorY = 130;
    if (entry.prompt) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(10);
      doc.setTextColor(92, 82, 72);
      const promptLines = doc.splitTextToSize(
        entry.prompt.situation.replace(/\n/g, ' '),
        pageW - margin * 2 - 125
      );
      doc.text(promptLines, margin, cursorY);
      cursorY += promptLines.length * 13 + 18;
    }

    cursorY = Math.max(cursorY, 198);
    doc.setDrawColor(138, 90, 59);
    doc.line(margin, cursorY - 10, pageW - margin, cursorY - 10);

    // Greeting + Letter Body
    doc.setTextColor(43, 38, 34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    if (entry.greeting) {
      doc.text(entry.greeting, margin, cursorY + 8);
      cursorY += 28;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(11.5);
    const bodyLines = doc.splitTextToSize(entry.body, pageW - margin * 2);
    const maxLines = Math.floor((pageH - cursorY - 56) / 16);
    doc.text(bodyLines.slice(0, maxLines), margin, cursorY);

    // Page B: Examiner's Report on the following page
    if (entry.report) {
      const rep = entry.report;
      doc.addPage();
      paintCreamPage();

      doc.setTextColor(184, 53, 46);
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text("EXAMINER'S REPORT", margin, 68);

      doc.setTextColor(47, 93, 70);
      doc.setFontSize(11);
      doc.text('APPROVED BY THE NORTH POLE', pageW - margin, 68, { align: 'right' });

      doc.setTextColor(43, 38, 34);
      doc.setFontSize(12);
      doc.text(`Day ${entry.dayIndex} · Letter by ${entry.authorName}`, margin, 94);

      // Band table
      doc.setFillColor(250, 244, 230);
      doc.roundedRect(margin, 112, pageW - margin * 2, 118, 8, 8, 'FD');

      doc.setFontSize(12);
      doc.text(`Task Achievement: ${rep.ta.toFixed(1)}`, margin + 18, 138);
      doc.text(`Coherence & Cohesion: ${rep.cc.toFixed(1)}`, margin + 18, 162);
      doc.text(`Lexical Resource: ${rep.lr.toFixed(1)}`, margin + 18, 186);
      doc.text(`Grammatical Range & Accuracy: ${rep.gra.toFixed(1)}`, margin + 18, 210);

      doc.setTextColor(184, 53, 46);
      doc.setFontSize(22);
      doc.text(`Band ${rep.overall.toFixed(1)}`, pageW - margin - 24, 178, { align: 'right' });

      let ry = 258;
      // Favourite line
      const favLine = entry.body.slice(rep.favourite_start, rep.favourite_end).trim();
      if (favLine) {
        doc.setTextColor(43, 38, 34);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(12);
        doc.text('Favourite line:', margin, ry);
        ry += 18;
        doc.setFont('helvetica', 'italic');
        const favLines = doc.splitTextToSize(`"${favLine}"`, pageW - margin * 2);
        doc.text(favLines, margin, ry);
        ry += favLines.length * 15 + 18;
      }

      // Examiner comment
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text("Examiner's comment:", margin, ry);
      ry += 18;
      doc.setFont('helvetica', 'normal');
      const commentLines = doc.splitTextToSize(rep.comment, pageW - margin * 2);
      doc.text(commentLines, margin, ry);
      ry += commentLines.length * 15 + 18;

      // Corrections
      if (rep.corrections && rep.corrections.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.text('Pencil margin notes:', margin, ry);
        ry += 18;
        doc.setFont('helvetica', 'normal');
        for (const c of rep.corrections) {
          const line = `• "${c.original}" -> "${c.suggestion}"${c.note ? ` (${c.note})` : ''}`;
          const wrapped = doc.splitTextToSize(line, pageW - margin * 2);
          doc.text(wrapped, margin, ry);
          ry += wrapped.length * 14 + 6;
        }
        ry += 10;
      }

      // Author Thank You
      if (rep.thanks_text) {
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(47, 93, 70);
        doc.text(`${entry.authorName}'s reply:`, margin, ry);
        ry += 18;
        doc.setFont('helvetica', 'normal');
        const tLines = doc.splitTextToSize(rep.thanks_text, pageW - margin * 2);
        doc.text(tLines, margin, ry);
      }
    }
  }

  doc.save(`night-post-album-2026.pdf`);
}
