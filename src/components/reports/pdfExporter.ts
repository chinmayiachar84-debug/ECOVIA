import { jsPDF } from 'jspdf';
import type { PersonalizedReport } from '@shared/types';

export function exportReportToPdf(
  report: PersonalizedReport,
  profile: { name: string; age: string; goal: string },
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const maxLineWidth = pageWidth - margin * 2;
  let y = 50;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 48) {
      doc.addPage();
      y = 50;
    }
  };

  // Header Banner
  doc.setFillColor(5, 10, 20);
  doc.rect(0, 0, pageWidth, 86, 'F');
  doc.setTextColor(0, 212, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('BODYVERSE AI  |  INTELLIGENT HUMAN DIGITAL TWIN', margin, 32);

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.text(report.title, margin, 56, { maxWidth: maxLineWidth });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(148, 163, 184);
  doc.text(
    `Window: ${report.startDate} to ${report.endDate}   |   Period: ${report.period.toUpperCase()}   |   Engine: ${
      report.mode === 'gemini_live' ? 'Gemini Multi-Agent AI' : 'Physiological Simulation'
    }   |   Sources: ${report.dataSourcesIncluded.join(', ')}`,
    margin,
    74,
  );

  y = 110;
  doc.setTextColor(15, 23, 42);

  // Saved user profile
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('User Profile', margin, y);
  y += 15;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(
    `Name: ${profile.name || 'Not saved'}   |   Age: ${profile.age ? `${profile.age} years` : 'Not provided'}   |   Wellness Goal: ${profile.goal || 'Not provided'}`,
    margin,
    y,
    { maxWidth: maxLineWidth },
  );
  y += 25;

  // Executive Summary
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('1. Executive Lifestyle Summary', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  const summaryLines = doc.splitTextToSize(report.executiveSummary, maxLineWidth) as string[];
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 14 + 14;

  // Lifestyle Averages Box
  ensureSpace(90);
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(margin, y, maxLineWidth, 62, 6, 6, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Lifestyle Metrics Summary (Averaged)', margin + 12, y + 18);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  const m = report.lifestyleMetricsSummary;
  doc.text(
    `Sleep: ${m.avgSleepHours}h   |   Hydration: ${m.avgWaterMl} ml   |   Nutrition Score: ${m.avgNutritionQuality}/100`,
    margin + 12,
    y + 36,
  );
  doc.text(
    `Exercise: ${m.avgExerciseMinutes} min/day   |   Sedentary: ${m.avgSedentaryHours}h/day   |   Stress: ${m.avgStressLevel}/10   |   Entries: ${m.entryCount}`,
    margin + 12,
    y + 51,
  );
  y += 82;

  // 6 Physiological System Insights
  ensureSpace(40);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('2. System Score Estimates (Rule-Based)', margin, y);
  y += 18;

  for (const sys of report.systemInsights) {
    const lines = doc.splitTextToSize(sys.narrative, maxLineWidth - 12) as string[];
    ensureSpace(lines.length * 13 + 24);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(2, 132, 199);
    doc.text(
      `${sys.systemName} — ${sys.avgVitality}/100 (${sys.trendDirection.toUpperCase()})`,
      margin,
      y,
    );
    y += 14;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text(lines, margin + 8, y);
    y += lines.length * 13 + 8;
  }

  // Top Causal Patterns
  ensureSpace(40);
  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(15, 23, 42);
  doc.text('3. Lifestyle Log Patterns (Not Causal Findings)', margin, y);
  y += 16;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const pattern of report.topCausalPatterns) {
    const lines = doc.splitTextToSize(`• ${pattern}`, maxLineWidth) as string[];
    ensureSpace(lines.length * 13 + 6);
    doc.text(lines, margin, y);
    y += lines.length * 13 + 6;
  }

  // Practical Recommendations
  ensureSpace(40);
  y += 8;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.text('4. Practical Recommendations', margin, y);
  y += 16;

  for (const rec of report.practicalRecommendations) {
    const actionLines = doc.splitTextToSize(
      `[${rec.priority.toUpperCase()}] ${rec.habitArea}: ${rec.action}`,
      maxLineWidth,
    ) as string[];
    const whyLines = doc.splitTextToSize(
      `Biological rationale: ${rec.biologicalRationale}`,
      maxLineWidth - 10,
    ) as string[];
    ensureSpace((actionLines.length + whyLines.length) * 13 + 12);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    doc.text(actionLines, margin, y);
    y += actionLines.length * 13;

    doc.setFont('helvetica', 'normal');
    doc.setTextColor(71, 85, 105);
    doc.text(whyLines, margin + 10, y);
    y += whyLines.length * 13 + 8;
  }

  // Disclaimer Footer
  ensureSpace(55);
  y += 8;
  doc.setDrawColor(203, 213, 225);
  doc.line(margin, y, pageWidth - margin, y);
  y += 14;
  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  const discLines = doc.splitTextToSize(report.disclaimer, maxLineWidth) as string[];
  doc.text(discLines, margin, y);

  doc.save(`BODYVERSE_AI_${report.period}_${report.endDate}.pdf`);
}
