import { jsPDF } from "jspdf";
import type { DiffSpan } from "./diff";
import type { Clause } from "./clauses";
import type { ChangeSummary } from "./summary";

/**
 * Client-side PDF redline report. Zero server dependency (Vercel-safe).
 * Renders: header, plain-language summary, structured change table, and a
 * word-level redline (added = green, removed = red strikethrough).
 */

interface ReportInput {
  title: string;
  summaryText: string;
  summaryEngine: "deterministic" | "llm";
  change: ChangeSummary;
  spans: DiffSpan[];
  clausesV1: Clause[];
  clausesV2: Clause[];
}

const MARGIN = 40;
const LINE = 15;

export function buildRedlinePdf(input: ReportInput): jsPDF {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  let y = MARGIN;

  const newPageIfNeeded = (needed = LINE) => {
    if (y + needed > pageH - MARGIN) {
      doc.addPage();
      y = MARGIN;
    }
  };

  // Header
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text("RedlineDoc — Change Report", MARGIN, y);
  y += LINE + 4;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(120);
  doc.text(`${input.title}  ·  generated ${new Date().toISOString().slice(0, 10)}`, MARGIN, y);
  y += LINE;
  doc.setTextColor(0);

  // Summary
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  y += 6;
  doc.text(`Summary (${input.summaryEngine})`, MARGIN, y);
  y += LINE;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  for (const line of doc.splitTextToSize(input.summaryText, pageW - 2 * MARGIN)) {
    newPageIfNeeded();
    doc.text(line, MARGIN, y);
    y += LINE - 2;
  }
  y += 8;

  // Change table
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  newPageIfNeeded();
  doc.text("Clause Changes", MARGIN, y);
  y += LINE;
  doc.setFontSize(9);
  if (input.change.changes.length === 0) {
    doc.setFont("helvetica", "italic");
    doc.text("No clause-level changes detected.", MARGIN, y);
    y += LINE;
  } else {
    for (const c of input.change.changes) {
      newPageIfNeeded();
      doc.setFont("helvetica", "bold");
      doc.text(`${c.label}:`, MARGIN, y);
      doc.setFont("helvetica", "normal");
      let val = "";
      if (c.kind === "changed") val = `${c.before}  ->  ${c.after}`;
      else if (c.kind === "removed") val = `REMOVED (was ${c.before})`;
      else val = `ADDED (${c.after})`;
      for (const line of doc.splitTextToSize(val, pageW - 2 * MARGIN - 120)) {
        doc.text(line, MARGIN + 120, y);
        y += LINE - 3;
      }
      y += 3;
    }
  }
  y += 8;

  // Redline (word-level)
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  newPageIfNeeded();
  doc.text("Redline (word-level)", MARGIN, y);
  y += LINE;
  doc.setFontSize(9);
  doc.setFont("courier", "normal");

  let x = MARGIN;
  const maxX = pageW - MARGIN;
  for (const span of input.spans) {
    // color by type
    if (span.type === "added") doc.setTextColor(22, 101, 52);
    else if (span.type === "removed") doc.setTextColor(153, 27, 27);
    else doc.setTextColor(30);

    const words = span.text.split(/(\s+)/);
    for (const w of words) {
      if (w === "") continue;
      if (w === "\n") {
        x = MARGIN;
        y += LINE - 3;
        newPageIfNeeded();
        continue;
      }
      const wWidth = doc.getTextWidth(w);
      if (x + wWidth > maxX) {
        x = MARGIN;
        y += LINE - 3;
        newPageIfNeeded();
      }
      doc.text(w, x, y);
      if (span.type === "removed") {
        // strikethrough
        doc.setDrawColor(153, 27, 27);
        doc.line(x, y - 3, x + wWidth, y - 3);
      }
      x += wWidth;
    }
  }
  doc.setTextColor(0);

  return doc;
}
