import type {
  CapturedScreenshotRecord,
  ExtractedDomPayload,
} from '@shared/types';

function formatDomContext(
  dom: ExtractedDomPayload,
  screenshots: CapturedScreenshotRecord[],
  targetRole: string,
  targetIndustry: string
): string {
  const goalBlock =
    targetRole || targetIndustry
      ? `TARGET POSITIONING:\n- Target Role: ${targetRole || 'Not specified'}\n- Target Industry: ${targetIndustry || 'Not specified'}\n`
      : '';

  const expSummary = (dom.experiences || [])
    .map(
      (e, idx) =>
        `${idx + 1}. ${e.roleTitle} @ ${e.companyName} | Dates: ${e.dateRange} | Real Company Logo: ${
          e.hasCompanyLogo ? 'YES' : 'NO (GRAY PLACEHOLDER WARNING)'
        }\n   Description: ${e.description}`
    )
    .join('\n');

  const postSummary = (dom.posts || [])
    .map(
      (p, idx) =>
        `${idx + 1}. [${p.mediaType}${p.hasExternalLink ? ' + EXTERNAL_LINK' : ''}] ${p.publishedHint} | ${p.reactionsCount} reactions, ${p.commentsCount} comments, ${p.repostsCount} reposts\n   Excerpt: ${p.excerpt}`
    )
    .join('\n');

  const domExcerpts = screenshots
    .map((s) => `--- [${s.sectionType}] ${s.pageUrl} ---\n${s.domTextExcerpt.slice(0, 1400)}`)
    .join('\n\n');

  return `${goalBlock}
EXTRACTED PROFILE IDENTITY:
- Name: ${dom.fullName || 'Unknown'}
- Handle: ${dom.profileHandle || 'Unknown'}
- Headline: ${dom.headline || 'Missing'}
- Location: ${dom.location || 'Missing'}
- Connections/Followers: ${dom.connectionsText || 'Unknown'}
- Badges: ${(dom.badges || []).join(', ') || 'None'}
- Analytics: views=${dom.analytics?.profileViews || 'N/A'}, impressions=${dom.analytics?.postImpressions || 'N/A'}, searches=${dom.analytics?.searchAppearances || 'N/A'}

ABOUT SECTION:
${dom.aboutText || '(Not captured / empty)'}

FEATURED ITEMS:
${(dom.featuredItems || []).join('\n- ') || '(None captured)'}

EXPERIENCES (${(dom.experiences || []).length}):
${expSummary || '(See screenshots)'}

EDUCATION: ${(dom.educations || []).join(' | ') || '(See screenshots)'}
CERTIFICATIONS: ${(dom.certifications || []).join(' | ') || '(See screenshots)'}
SKILLS: ${(dom.skills || []).slice(0, 30).join(', ') || '(See screenshots)'}
RECOMMENDATIONS COUNT: ${dom.recommendationsCount ?? 0}

RECENT POSTS (${(dom.posts || []).length}):
${postSummary || '(See recent_activity screenshot)'}

RAW DOM EXCERPTS:
${domExcerpts.slice(0, 8000)}`;
}

const BILINGUAL_RULE = `
CRITICAL LANGUAGE RULE (STRICT):
1. Write ALL critiques, visual feedback, red-flag explanations, algorithm diagnostics, strengths, fixes, notes, and action plan items in natural, fluent, executive **Persian (Farsi)** (using Markdown where appropriate).
2. Write ALL LinkedIn profile **Before vs. After rewrites** (\`beforeEn\`, \`afterEn\`, \`headlineOptionsEn\`, and experience \`rewriteSuggestion\`) in natural, high-converting, recruiter-optimized **professional English**!
3. Keep \`hook\`, \`outlineMd\`, and post suggestions crisp and practical (English hook + Persian explanation/outline, or natural English post outline if it directly matches the user's English profile language — default: crisp Persian outline with ready-to-copy English hook).
4. Return ONLY valid JSON matching the requested schema. No extra prose outside JSON.`;

export function buildFullAuditPrompt(
  dom: ExtractedDomPayload,
  screenshots: CapturedScreenshotRecord[],
  targetRole: string,
  targetIndustry: string
): string {
  return `You are **LinkPulse AI**, a 2027-era Principal Personal Branding Strategist, Strict Senior Technical Recruiter / Hiring Manager, and LinkedIn Algorithm Analyst.

Inspect all attached LinkedIn screenshots visually (especially \`top_fold\` for photo & banner quality, \`experience\` for gray placeholder logos & layout, and \`recent_activity\` for post hooks & formatting) together with the extracted DOM data below.

Perform ALL 5 Modules in one cohesive audit:
1. **Visual Branding Audit (visualAudit):**
   - Score Profile Photo (0-100) across lighting, framing, background, professionalism, eyeContactAndTrust. List exact Persian strengths & specific fixes.
   - Score Banner/Cover Image (0-100): check if custom banner exists, visual hierarchy, text readability (especially avoiding overlap behind the profile photo circle!), brand alignment, and value proposition clarity.
2. **Experience Credibility & Recruiter Reality Check (credibilityScore + experienceAudits):**
   - Act like a strict skeptical hiring manager. Flag missing/generic gray company logos, overlapping dates, unexplained gaps, unrealistic title jumps, vague buzzword-heavy bullets vs concrete verifiable scope, and mismatches between titles, skills, and posts.
   - Label each role \`solid\`, \`needs_proof\`, or \`red_flag\`. Give Persian fix instructions (\`credibilityFixFa\`) AND a crisp English rewritten bullet block (\`rewriteSuggestion\`).
3. **Section-by-Section Rewrite & Optimization Studio (rewrites):**
   - Return entries for ALL 5 sections: \`headline\`, \`about\`, \`experience\`, \`featured\`, \`skills\`.
   - Separate \`workingWellFa\` vs \`changeImmediatelyFa\` in Persian.
   - Provide \`beforeEn\` and \`afterEn\` copy-pasteable professional English rewrites. For \`headline\`, include 3 distinct strong options in \`headlineOptionsEn\`. Include \`recruiterSeoNotesFa\`.
4. **Posts, Engagement & 2026/2027 LinkedIn Algorithm Audit (algorithmAudit + postAudits):**
   - Evaluate hooks (first 2 lines before "see more"), formatting, dwell time, meaningful comments vs likes, niche authority, and native carousels/documents vs external link penalties.
   - Audit captured recent posts individually in \`postAudits\` (hookScore 0-100 + Persian Markdown critique).
5. **Executive Scores, Action Plan & 5 Content Ideas:**
   - Compute realistic \`overallScore\` (0-100) and 5-axis \`scoresBreakdown\`.
   - Build prioritized \`actionPlan\` grouped strictly into \`fix_today\` (15 mins, high impact), \`this_week\` (rewrites & media), and \`ongoing\` (content rhythm). Give each item a unique \`id\` and \`completed: false\`.
   - Generate **5 Ready-to-Post Content Ideas** tailored to the user's real background & target audience in \`contentIdeas\`.

${BILINGUAL_RULE}

${formatDomContext(dom, screenshots, targetRole, targetIndustry)}`;
}

export function buildVisualAuditPrompt(
  dom: ExtractedDomPayload,
  screenshots: CapturedScreenshotRecord[],
  targetRole: string,
  targetIndustry: string
): string {
  return `You are a multimodal Visual Branding Director auditing a LinkedIn profile's Top Fold screenshot (Profile Photo + Banner/Cover Image).
Evaluate strictly:
- Profile Photo (0-100): lighting, face framing, background clutter, attire/professionalism, eye contact, resolution, trustworthiness.
- Banner (0-100): custom banner vs default LinkedIn gray, text readability behind the overlapping profile circle, visual hierarchy, brand alignment, value proposition clarity.
Provide all strengths, fixes, and overallVisualVerdict in clear Persian (Farsi).
${BILINGUAL_RULE}
${formatDomContext(dom, screenshots, targetRole, targetIndustry)}`;
}

export function buildCredibilityAuditPrompt(
  dom: ExtractedDomPayload,
  screenshots: CapturedScreenshotRecord[],
  targetRole: string,
  targetIndustry: string
): string {
  return `You are a strict Senior Technical Recruiter / Hiring Manager auditing a LinkedIn Experience & Education history.
Inspect every role for legitimacy & red flags:
- Gray/generic placeholder company logos vs real linked company pages.
- Overlapping dates, unexplained employment gaps, unrealistic title jumps.
- Vague buzzwords vs concrete verifiable outcomes/metrics.
- Mismatches between claimed job titles, listed skills, and actual post/project evidence.
Output \`credibilityScore\` (0-100) and \`experienceAudits\` array with \`credibilityStatus\` (\`solid\` | \`needs_proof\` | \`red_flag\`), Persian \`redFlags\` + \`credibilityFixFa\`, and professional English \`rewriteSuggestion\`.
${BILINGUAL_RULE}
${formatDomContext(dom, screenshots, targetRole, targetIndustry)}`;
}

export function buildRewritesAuditPrompt(
  dom: ExtractedDomPayload,
  screenshots: CapturedScreenshotRecord[],
  targetRole: string,
  targetIndustry: string
): string {
  return `You are a top LinkedIn Recruiter SEO Copywriter & Executive Profile Ghostwriter.
Generate complete section-by-section optimization for ALL 5 sections: \`headline\`, \`about\`, \`experience\`, \`featured\`, \`skills\`.
For each section:
- \`workingWellFa\` (Persian) and \`changeImmediatelyFa\` (Persian)
- \`beforeEn\` (existing text excerpt or summary in English)
- \`afterEn\` (high-converting, copy-pasteable professional English rewrite)
- For \`headline\`, include 3 distinct strong English headline options in \`headlineOptionsEn\`
- \`recruiterSeoNotesFa\` (Persian explanation of keywords & recruiter search behavior)
${BILINGUAL_RULE}
${formatDomContext(dom, screenshots, targetRole, targetIndustry)}`;
}

export function buildPostsAlgorithmPrompt(
  dom: ExtractedDomPayload,
  screenshots: CapturedScreenshotRecord[],
  targetRole: string,
  targetIndustry: string
): string {
  return `You are a 2026/2027 LinkedIn Algorithm & Content Authority Strategist.
Analyze the captured recent posts & activity screenshots:
1. Map current posting habits against 2026/2027 LinkedIn Algorithm signals:
   - Dwell Time & Readability (short lines, scannable spacing)
   - Meaningful Comments vs Vanity Likes
   - Hook Strength (first 2 lines before "see more")
   - Niche Topical Authority & Consistency
   - Native Carousels / Documents vs External Link Penalties
   - Posting Frequency & Cadence (recommend optimal posting windows in **America/New_York ET** with converted **Tehran** time in parentheses, e.g. \`9:00 AM ET (16:30 Tehran)\`)
2. Audit each visible post individually in \`postAudits\` with \`hookScore\` (0-100) and concise Persian Markdown critique (\`critiqueMd\`).
${BILINGUAL_RULE}
${formatDomContext(dom, screenshots, targetRole, targetIndustry)}`;
}

export function buildContentIdeasPrompt(
  dom: ExtractedDomPayload,
  screenshots: CapturedScreenshotRecord[],
  targetRole: string,
  targetIndustry: string
): string {
  return `Generate **5 Ready-to-Post LinkedIn Content Ideas** tailored specifically to this user's real background, skills, and target audience.
Mix formats (\`carousel\`, \`text_story\`, \`technical_breakdown\`, \`poll\`, \`video\`).
Each idea must include:
- \`hook\`: punchy 1–2 line scroll-stopping English hook (before "see more")
- \`outlineMd\`: detailed Persian Markdown outline covering structure, key points, and a strong CTA
- \`formatType\`
- \`targetGoal\`: Persian goal (e.g., جذب ریکروتر، ساخت اقتدار تخصصی، افزایش کامنت عمیق)
${BILINGUAL_RULE}
${formatDomContext(dom, screenshots, targetRole, targetIndustry)}`;
}

export function buildQuickAskPrompt(
  screenshot: CapturedScreenshotRecord,
  question: string,
  targetRole: string
): string {
  return `Inspect the attached LinkedIn screenshot (${screenshot.sectionType} — ${screenshot.pageUrl}).
Target role context: ${targetRole || 'General professional positioning'}.
Visible DOM excerpt:
${screenshot.domTextExcerpt.slice(0, 2200)}

User question:
${question}

Answer clearly and directly in natural **Persian (Farsi)** using clean Markdown. If proposing English headline/bio/bullet copy, place the English rewrite inside a clean blockquote or code/bold section so it is easy to copy.`;
}
