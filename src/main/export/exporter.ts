import { BrowserWindow, dialog } from 'electron';
import fs from 'node:fs';
import { Marked } from 'marked';
import type {
  AiReportRecord,
  CaptureRunRecord,
  ContentIdeaRecord,
  ExperienceAuditRecord,
  PostAuditRecord,
  ProfileRecord,
} from '@shared/types';

export interface FullAuditExportBundle {
  profile: ProfileRecord | null;
  latestRun: CaptureRunRecord | null;
  latestReport: AiReportRecord | null;
  experienceAudits: ExperienceAuditRecord[];
  postAudits: PostAuditRecord[];
  contentIdeas: ContentIdeaRecord[];
}

function esc(str: string | null | undefined): string {
  return (str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

const pdfMarked = new Marked({
  gfm: true,
  breaks: true,
  renderer: {
    html(token) {
      return esc(token.text);
    },
  },
});

function mdToHtml(md: string): string {
  return pdfMarked.parse(md.replace(/\r\n/g, '\n')) as string;
}

function buildFullMarkdown(bundle: FullAuditExportBundle): string {
  const p = bundle.profile;
  const r = bundle.latestReport;
  const lines: string[] = [];

  lines.push(`# گزارش جامع ممیزی پروفایل لینکدین — ${p?.fullName || 'LinkPulse AI'}`);
  lines.push(
    `**پروفایل:** \`/in/${p?.linkedinHandle || 'me'}\` | **تاریخ:** ${new Date().toLocaleString()}`
  );
  if (p?.headline) lines.push(`**هدلاین فعلی:** ${p.headline}`);
  lines.push('');

  if (r) {
    lines.push(`## ۱. امتیاز کل پروفایل: ${r.overallScore}/100`);
    lines.push(
      `- برندینگ بصری: **${r.scoresBreakdown.visualFirstImpression}/100** | اعتبار نزد ریکروتر: **${r.scoresBreakdown.recruiterCredibility}/100** | سئو و جایگاه‌یابی: **${r.scoresBreakdown.seoPositioning}/100** | محتوا و اقتدار: **${r.scoresBreakdown.contentAuthority}/100** | تکمیل پروفایل: **${r.scoresBreakdown.profileCompleteness}/100**`
    );

    if (r.visualAudit) {
      lines.push('\n---\n## ۲. ممیزی برندینگ بصری (Visual Branding)');
      lines.push(`- **امتیاز عکس پروفایل:** ${r.visualAudit.profilePhotoScore}/100`);
      lines.push(`- **امتیاز بنر (Cover):** ${r.visualAudit.bannerScore}/100`);
      lines.push(`\n**جمع‌بندی بصری:** ${r.visualAudit.overallVisualVerdict}`);
      lines.push('\n### اصلاحات پیشنهادی عکس پروفایل');
      r.visualAudit.profilePhotoFixes.forEach((f) => lines.push(`- ${f}`));
      lines.push('\n### اصلاحات پیشنهادی بنر');
      r.visualAudit.bannerFixes.forEach((f) => lines.push(`- ${f}`));
    }

    if (bundle.experienceAudits.length > 0) {
      lines.push(`\n---\n## ۳. ممیزی اعتبار سوابق شغلی (امتیاز اعتبار: ${r.credibilityScore}/100)`);
      bundle.experienceAudits.forEach((e) => {
        lines.push(`\n### ${e.roleTitle} @ ${e.companyName} (${e.dateRange}) — [${e.credibilityStatus}]`);
        lines.push(`- لوگوی واقعی شرکت: ${e.hasCompanyLogo ? 'بله' : 'خیر (لوگوی خاکستری)'}`);
        if (e.redFlags.length) lines.push(`- **نکات حساس:** ${e.redFlags.join(' • ')}`);
        lines.push(`- **راهکار افزایش اعتبار:** ${e.credibilityFixFa}`);
        if (e.rewriteSuggestion) {
          lines.push(`\n> **Suggested English Rewrite:**\n> ${e.rewriteSuggestion.replace(/\n/g, '\n> ')}`);
        }
      });
    }

    if (r.rewrites.length > 0) {
      lines.push('\n---\n## ۴. بازنویسی بخش‌به‌بخش (Before vs. After)');
      r.rewrites.forEach((rw) => {
        lines.push(`\n### بخش: ${rw.section.toUpperCase()}`);
        lines.push('**نقاط قوت فعلی:**');
        rw.workingWellFa.forEach((w) => lines.push(`- ${w}`));
        lines.push('**تغییرات فوری:**');
        rw.changeImmediatelyFa.forEach((c) => lines.push(`- ${c}`));
        if (rw.headlineOptionsEn?.length) {
          lines.push('\n**Headline Options (English):**');
          rw.headlineOptionsEn.forEach((opt, i) => lines.push(`${i + 1}. \`${opt}\``));
        }
        lines.push('\n**Before (EN):**\n```text\n' + rw.beforeEn + '\n```');
        lines.push('\n**After (EN):**\n```text\n' + rw.afterEn + '\n```');
        lines.push(`\n**نکته سئو ریکروتر:** ${rw.recruiterSeoNotesFa}`);
      });
    }

    if (r.algorithmAudit) {
      lines.push(
        `\n---\n## ۵. ممیزی پست‌ها و الگوریتم ۲۰۲۶/۲۰۲۷ (امتیاز: ${r.algorithmAudit.overallAlgorithmScore}/100)`
      );
      lines.push(`- **ریتم انتشار:** ${r.algorithmAudit.postingFrequencyFa}`);
      lines.push(`- **ترکیب محتوا:** ${r.algorithmAudit.contentMixSummaryFa}`);
      r.algorithmAudit.signals.forEach((s) =>
        lines.push(
          `- **${s.signalName}** (${s.score}/100 - ${s.status}): ${s.observationFa} → *${s.actionFixFa}*`
        )
      );
    }

    if (bundle.postAudits.length > 0) {
      lines.push('\n### بررسی پست‌های اخیر');
      bundle.postAudits.forEach((pa, idx) => {
        lines.push(
          `\n#### پست #${idx + 1} (Hook Score: ${pa.hookScore}/100 | 👍 ${pa.reactionsCount} | 💬 ${pa.commentsCount})`
        );
        lines.push(`> ${pa.postExcerpt.slice(0, 260)}...`);
        lines.push('\n' + pa.critiqueMd);
      });
    }

    if (r.actionPlan.length > 0) {
      lines.push('\n---\n## ۶. چک‌لیست اقدام اولویت‌بندی‌شده');
      r.actionPlan.forEach((t) =>
        lines.push(
          `- [${t.completed ? 'x' : ' '}] **[${t.bucket}] ${t.title}** (${t.estimatedTime}) — ${t.description} *(${t.expectedImpact})*`
        )
      );
    }
  }

  if (bundle.contentIdeas.length > 0) {
    lines.push('\n---\n## ۷. ایده‌های پست آماده انتشار');
    bundle.contentIdeas.forEach((idea, i) => {
      lines.push(`\n### ایده #${i + 1} [${idea.formatType}] — هدف: ${idea.targetGoal}`);
      lines.push(`> **Hook:** ${idea.hook}`);
      lines.push('\n' + idea.outlineMd);
    });
  }

  return lines.join('\n');
}

function buildFullPdfHtml(bundle: FullAuditExportBundle): string {
  const p = bundle.profile;
  const r = bundle.latestReport;

  const axisRows = r
    ? [
        { label: 'برندینگ بصری', val: r.scoresBreakdown.visualFirstImpression, color: '#0A66C2' },
        { label: 'اعتبار ریکروتر', val: r.scoresBreakdown.recruiterCredibility, color: '#10B981' },
        { label: 'سئو و جایگاه‌یابی', val: r.scoresBreakdown.seoPositioning, color: '#38BDF8' },
        { label: 'محتوا و اقتدار', val: r.scoresBreakdown.contentAuthority, color: '#F59E0B' },
        { label: 'تکمیل پروفایل', val: r.scoresBreakdown.profileCompleteness, color: '#818CF8' },
      ]
    : [];

  const shotCards = (bundle.latestRun?.screenshots || [])
    .filter((s) => s.filePath && fs.existsSync(s.filePath))
    .slice(0, 6)
    .map((s) => {
      const b64 = fs.readFileSync(s.filePath).toString('base64');
      return `<div class="shot-card"><img src="data:image/png;base64,${b64}" /><div class="shot-cap">${esc(s.sectionType)}</div></div>`;
    })
    .join('');

  return `<!doctype html>
<html dir="rtl" lang="fa">
<head>
  <meta charset="UTF-8" />
  <title>LinkPulse AI — Executive LinkedIn Audit Report</title>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@500;700&family=Plus+Jakarta+Sans:wght@500;600;700&family=Vazirmatn:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 13mm 11mm; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Vazirmatn', 'Plus Jakarta Sans', 'Segoe UI', sans-serif;
      background: #f8fafc;
      color: #0f172a;
      margin: 0;
      font-size: 11px;
      line-height: 1.7;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .hero {
      background: linear-gradient(135deg, #07070a 0%, #0d1b2a 55%, #0a3d62 100%);
      color: #ffffff;
      border-radius: 16px;
      padding: 20px 22px;
      margin-bottom: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .hero-brand { font-size: 10px; letter-spacing: 0.1em; color: #38bdf8; font-weight: 800; }
    .hero-title { font-size: 20px; font-weight: 800; margin: 3px 0; }
    .hero-sub { font-size: 10.5px; color: #cbd5e1; direction: ltr; display: inline-block; font-family: 'JetBrains Mono', monospace; }
    .score-ring {
      background: rgba(16, 185, 129, 0.16);
      border: 2px solid #10b981;
      border-radius: 14px;
      padding: 10px 16px;
      text-align: center;
      min-width: 105px;
    }
    .score-num { font-family: 'JetBrains Mono', monospace; font-size: 26px; font-weight: 800; color: #34d399; line-height: 1.1; }
    .score-lbl { font-size: 9.5px; color: #e2e8f0; }
    .section {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 14px;
      padding: 14px 16px;
      margin-bottom: 12px;
    }
    .sec-title {
      font-size: 13.5px;
      font-weight: 800;
      color: #0f172a;
      margin: 0 0 10px;
      padding-bottom: 6px;
      border-bottom: 2px solid #f1f5f9;
      display: flex;
      align-items: center;
      gap: 7px;
    }
    .dot { width: 8px; height: 8px; border-radius: 99px; display: inline-block; }
    .bars { display: grid; grid-template-columns: repeat(5, 1fr); gap: 8px; }
    .bar-box { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 8px; }
    .bar-head { display: flex; justify-content: space-between; font-size: 9.5px; font-weight: 700; margin-bottom: 4px; }
    .bar-track { height: 6px; background: #e2e8f0; border-radius: 99px; overflow: hidden; }
    .bar-fill { height: 100%; border-radius: 99px; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .card { border-radius: 10px; padding: 9px 11px; margin-bottom: 8px; break-inside: avoid; }
    .card-green { background: #ecfdf5; border: 1px solid #a7f3d0; }
    .card-red { background: #fff1f2; border: 1px solid #fecdd3; }
    .card-amber { background: #fffbeb; border: 1px solid #fde68a; }
    .card-blue { background: #eff6ff; border: 1px solid #bfdbfe; }
    .card-slate { background: #f8fafc; border: 1px solid #e2e8f0; }
    .en-box {
      direction: ltr;
      text-align: left;
      font-family: 'Plus Jakarta Sans', sans-serif;
      white-space: pre-wrap;
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 8px 10px;
      font-size: 10px;
      line-height: 1.55;
      margin-top: 5px;
    }
    .en-after { background: #ecfdf5; border-color: #6ee7b7; }
    .badge { display: inline-block; font-size: 9px; font-weight: 700; padding: 2px 7px; border-radius: 99px; background: #e2e8f0; color: #334155; }
    .badge-solid { background: #d1fae5; color: #047857; }
    .badge-warn { background: #fef3c7; color: #b45309; }
    .badge-red { background: #ffe4e6; color: #be123c; }
    .shots-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .shot-card { border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; break-inside: avoid; }
    .shot-card img { width: 100%; height: 90px; object-fit: cover; display: block; }
    .shot-cap { padding: 3px 6px; font-size: 9px; font-family: 'JetBrains Mono', monospace; background: #f8fafc; color: #475569; text-align: center; }
    table { width: 100%; border-collapse: collapse; font-size: 10px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; vertical-align: top; }
    th { background: #f1f5f9; font-weight: 700; }
    .footer { text-align: center; font-size: 9.5px; color: #64748b; margin-top: 12px; padding-top: 8px; border-top: 1px solid #e2e8f0; }
  </style>
</head>
<body>
  <div class="hero">
    <div>
      <div class="hero-brand">LINKPULSE AI • EXECUTIVE LINKEDIN PROFILE AUDIT</div>
      <div class="hero-title">${esc(p?.fullName || 'LinkedIn Profile Audit')}</div>
      <div class="hero-sub">/in/${esc(p?.linkedinHandle || 'me')} • ${esc(new Date().toLocaleDateString())}</div>
    </div>
    <div class="score-ring">
      <div class="score-num">${r ? r.overallScore : '—'}<span style="font-size:12px;color:#94a3b8">/100</span></div>
      <div class="score-lbl">قدرت کل پروفایل</div>
    </div>
  </div>

  ${
    r
      ? `
  <div class="section">
    <div class="sec-title"><span class="dot" style="background:#0A66C2"></span> امتیاز ۵ محور کلیدی لینکدین</div>
    <div class="bars">
      ${axisRows
        .map(
          (ax) => `
        <div class="bar-box">
          <div class="bar-head"><span>${ax.label}</span><span style="font-family:'JetBrains Mono',monospace">${ax.val}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${ax.val}%;background:${ax.color}"></div></div>
        </div>`
        )
        .join('')}
    </div>
  </div>

  ${
    r.visualAudit
      ? `
  <div class="section">
    <div class="sec-title"><span class="dot" style="background:#38BDF8"></span> ۱. ممیزی برندینگ بصری (Visual Branding)</div>
    <div class="two-col">
      <div class="card card-blue">
        <strong>عکس پروفایل: ${r.visualAudit.profilePhotoScore}/100</strong>
        <ul>${r.visualAudit.profilePhotoFixes.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      </div>
      <div class="card card-slate">
        <strong>بنر پروفایل: ${r.visualAudit.bannerScore}/100</strong>
        <ul>${r.visualAudit.bannerFixes.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
      </div>
    </div>
    <div style="font-size:10.5px;color:#334155;">${esc(r.visualAudit.overallVisualVerdict)}</div>
  </div>`
      : ''
  }

  ${
    bundle.experienceAudits.length > 0
      ? `
  <div class="section">
    <div class="sec-title"><span class="dot" style="background:#10B981"></span> ۲. اعتبارسنجی سوابق شغلی (امتیاز اعتبار: ${r.credibilityScore}/100)</div>
    <table>
      <thead><tr><th>موقعیت شغلی</th><th>شرکت</th><th>لوگو</th><th>وضعیت</th><th>نکات و اصلاحات</th></tr></thead>
      <tbody>
        ${bundle.experienceAudits
          .map(
            (e) => `
          <tr>
            <td><strong>${esc(e.roleTitle)}</strong><br/><span style="color:#64748b">${esc(e.dateRange)}</span></td>
            <td>${esc(e.companyName)}</td>
            <td>${e.hasCompanyLogo ? '✓ واقعی' : '⚠ خاکستری'}</td>
            <td><span class="badge ${e.credibilityStatus === 'solid' ? 'badge-solid' : e.credibilityStatus === 'red_flag' ? 'badge-red' : 'badge-warn'}">${esc(e.credibilityStatus)}</span></td>
            <td>${esc(e.credibilityFixFa)}${e.rewriteSuggestion ? `<div class="en-box en-after">${esc(e.rewriteSuggestion)}</div>` : ''}</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
  </div>`
      : ''
  }

  ${
    r.rewrites.length > 0
      ? `
  <div class="section">
    <div class="sec-title"><span class="dot" style="background:#0A66C2"></span> ۳. بازنویسی حرفه‌ای بخش‌به‌بخش (English Before / After)</div>
    ${r.rewrites
      .map(
        (rw) => `
      <div class="card card-slate">
        <div style="font-weight:800;text-transform:uppercase;color:#0A66C2;margin-bottom:4px;">${esc(rw.section)}</div>
        <div style="font-size:10px;margin-bottom:4px;"><strong>نکته سئو:</strong> ${esc(rw.recruiterSeoNotesFa)}</div>
        <div class="two-col">
          <div><span class="badge">BEFORE (EN)</span><div class="en-box">${esc(rw.beforeEn)}</div></div>
          <div><span class="badge badge-solid">AFTER (EN)</span><div class="en-box en-after">${esc(rw.afterEn)}</div></div>
        </div>
      </div>`
      )
      .join('')}
  </div>`
      : ''
  }

  ${
    r.algorithmAudit
      ? `
  <div class="section">
    <div class="sec-title"><span class="dot" style="background:#F59E0B"></span> ۴. الگوریتم ۲۰۲۶/۲۰۲۷ و فعالیت محتوایی (${r.algorithmAudit.overallAlgorithmScore}/100)</div>
    <p style="margin:0 0 8px;">${esc(r.algorithmAudit.postingFrequencyFa)} — ${esc(r.algorithmAudit.contentMixSummaryFa)}</p>
    <div class="two-col">
      ${r.algorithmAudit.signals
        .map(
          (s) => `
        <div class="card card-slate">
          <strong>${esc(s.signalName)} (${s.score}/100)</strong>
          <div style="font-size:10px;color:#334155;">${esc(s.observationFa)}<br/><strong style="color:#047857">راه‌حل:</strong> ${esc(s.actionFixFa)}</div>
        </div>`
        )
        .join('')}
    </div>
  </div>`
      : ''
  }

  ${
    r.actionPlan.length > 0
      ? `
  <div class="section">
    <div class="sec-title"><span class="dot" style="background:#10B981"></span> ۵. برنامه اقدام اولویت‌بندی‌شده</div>
    ${r.actionPlan
      .map(
        (t) => `
      <div class="card ${t.bucket === 'fix_today' ? 'card-red' : t.bucket === 'this_week' ? 'card-amber' : 'card-blue'}">
        <strong>${t.completed ? '☑' : '☐'} ${esc(t.title)}</strong> <span class="badge">${esc(t.bucket)} • ${esc(t.estimatedTime)}</span>
        <div style="font-size:10px;">${esc(t.description)} — <strong>${esc(t.expectedImpact)}</strong></div>
      </div>`
      )
      .join('')}
  </div>`
      : ''
  }
  `
      : ''
  }

  ${
    bundle.contentIdeas.length > 0
      ? `
  <div class="section">
    <div class="sec-title"><span class="dot" style="background:#818CF8"></span> ۶. ایده‌های آماده انتشار</div>
    ${bundle.contentIdeas
      .map(
        (idea, idx) => `
      <div class="card card-slate">
        <strong>#${idx + 1} [${esc(idea.formatType)}] — ${esc(idea.targetGoal)}</strong>
        <div class="en-box">${esc(idea.hook)}</div>
        <div style="font-size:10px;margin-top:4px;">${mdToHtml(idea.outlineMd)}</div>
      </div>`
      )
      .join('')}
  </div>`
      : ''
  }

  ${
    shotCards
      ? `<div class="section"><div class="sec-title"><span class="dot" style="background:#F43F5E"></span> پیوست اسکرین‌شات‌های اسکن</div><div class="shots-grid">${shotCards}</div></div>`
      : ''
  }

  <div class="footer">Generated by LinkPulse AI • Local SQLite + Antigravity Multimodal Engine</div>
</body>
</html>`;
}

export const exporter = {
  async exportMarkdown(
    mainWindow: BrowserWindow,
    defaultFileName: string,
    markdownContent: string
  ): Promise<{ saved: boolean; filePath?: string }> {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Markdown Audit Report',
      defaultPath: defaultFileName.endsWith('.md') ? defaultFileName : `${defaultFileName}.md`,
      filters: [{ name: 'Markdown Files', extensions: ['md'] }],
    });
    if (result.canceled || !result.filePath) return { saved: false };
    fs.writeFileSync(result.filePath, markdownContent, 'utf-8');
    return { saved: true, filePath: result.filePath };
  },

  async exportPdf(
    mainWindow: BrowserWindow,
    defaultFileName: string,
    title: string,
    markdownContent: string,
    isRtl = true
  ): Promise<{ saved: boolean; filePath?: string }> {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export PDF Report',
      defaultPath: defaultFileName.endsWith('.pdf') ? defaultFileName : `${defaultFileName}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (result.canceled || !result.filePath) return { saved: false };

    const html = `<!doctype html>
<html dir="${isRtl ? 'rtl' : 'ltr'}" lang="${isRtl ? 'fa' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>${esc(title)}</title>
  <link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4; margin: 15mm 13mm; }
    body { font-family: 'Vazirmatn', 'Segoe UI', sans-serif; color: #0f172a; line-height: 1.85; font-size: 12px; }
    h1 { color: #0a66c2; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px; }
    h2 { color: #0284c7; margin-top: 18px; }
    blockquote { margin: 8px 0; padding: 6px 12px; border-right: 3px solid #0a66c2; background: #eff6ff; border-radius: 6px; }
    code { background: #f1f5f9; padding: 1px 4px; border-radius: 4px; direction: ltr; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 11px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: right; }
  </style>
</head>
<body>
  <h1>LinkPulse AI — ${esc(title)}</h1>
  <div>${mdToHtml(markdownContent)}</div>
</body>
</html>`;

    return this.renderHtmlToPdf(html, result.filePath);
  },

  async exportFullReport(
    mainWindow: BrowserWindow,
    format: 'md' | 'pdf',
    bundle: FullAuditExportBundle
  ): Promise<{ saved: boolean; filePath?: string }> {
    const slug = (bundle.profile?.linkedinHandle || 'linkedin-profile')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-');
    const dateTag = new Date().toISOString().slice(0, 10);

    if (format === 'md') {
      return this.exportMarkdown(
        mainWindow,
        `linkpulse-${slug}-audit-${dateTag}.md`,
        buildFullMarkdown(bundle)
      );
    }

    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'Export Full Executive PDF Report',
      defaultPath: `linkpulse-${slug}-audit-${dateTag}.pdf`,
      filters: [{ name: 'PDF Document', extensions: ['pdf'] }],
    });
    if (result.canceled || !result.filePath) return { saved: false };

    return this.renderHtmlToPdf(buildFullPdfHtml(bundle), result.filePath);
  },

  async renderHtmlToPdf(
    html: string,
    filePath: string
  ): Promise<{ saved: boolean; filePath?: string }> {
    const pdfWindow = new BrowserWindow({
      show: false,
      width: 1024,
      height: 1400,
      webPreferences: { sandbox: true },
    });

    try {
      await pdfWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`);
      await new Promise((r) => setTimeout(r, 650));
      const pdfBuffer = await pdfWindow.webContents.printToPDF({
        printBackground: true,
        pageSize: 'A4',
        margins: { top: 0, bottom: 0, left: 0, right: 0 },
      });
      fs.writeFileSync(filePath, pdfBuffer);
      return { saved: true, filePath };
    } finally {
      pdfWindow.destroy();
    }
  },
};
