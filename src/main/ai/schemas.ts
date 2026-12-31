const VISUAL_AUDIT_OBJ = {
  type: 'object',
  required: [
    'profilePhotoScore',
    'profilePhotoBreakdown',
    'profilePhotoStrengths',
    'profilePhotoFixes',
    'bannerScore',
    'hasCustomBanner',
    'bannerStrengths',
    'bannerFixes',
    'overallVisualVerdict',
  ],
  properties: {
    profilePhotoScore: { type: 'number' },
    profilePhotoBreakdown: {
      type: 'object',
      required: ['lighting', 'framing', 'background', 'professionalism', 'eyeContactAndTrust'],
      properties: {
        lighting: { type: 'number' },
        framing: { type: 'number' },
        background: { type: 'number' },
        professionalism: { type: 'number' },
        eyeContactAndTrust: { type: 'number' },
      },
    },
    profilePhotoStrengths: { type: 'array', items: { type: 'string' } },
    profilePhotoFixes: { type: 'array', items: { type: 'string' } },
    bannerScore: { type: 'number' },
    hasCustomBanner: { type: 'boolean' },
    bannerStrengths: { type: 'array', items: { type: 'string' } },
    bannerFixes: { type: 'array', items: { type: 'string' } },
    overallVisualVerdict: { type: 'string' },
  },
};

const EXPERIENCE_ITEM_OBJ = {
  type: 'object',
  required: [
    'companyName',
    'roleTitle',
    'dateRange',
    'hasCompanyLogo',
    'credibilityStatus',
    'redFlags',
    'credibilityFixFa',
    'rewriteSuggestion',
  ],
  properties: {
    companyName: { type: 'string' },
    roleTitle: { type: 'string' },
    dateRange: { type: 'string' },
    hasCompanyLogo: { type: 'boolean' },
    credibilityStatus: { type: 'string', enum: ['solid', 'needs_proof', 'red_flag'] },
    redFlags: { type: 'array', items: { type: 'string' } },
    credibilityFixFa: { type: 'string' },
    rewriteSuggestion: { type: 'string' },
  },
};

const REWRITE_ITEM_OBJ = {
  type: 'object',
  required: [
    'section',
    'workingWellFa',
    'changeImmediatelyFa',
    'beforeEn',
    'afterEn',
    'recruiterSeoNotesFa',
  ],
  properties: {
    section: { type: 'string', enum: ['headline', 'about', 'experience', 'featured', 'skills'] },
    workingWellFa: { type: 'array', items: { type: 'string' } },
    changeImmediatelyFa: { type: 'array', items: { type: 'string' } },
    beforeEn: { type: 'string' },
    afterEn: { type: 'string' },
    headlineOptionsEn: { type: 'array', items: { type: 'string' } },
    recruiterSeoNotesFa: { type: 'string' },
  },
};

const ALGORITHM_AUDIT_OBJ = {
  type: 'object',
  required: ['postingFrequencyFa', 'contentMixSummaryFa', 'overallAlgorithmScore', 'signals'],
  properties: {
    postingFrequencyFa: { type: 'string' },
    contentMixSummaryFa: { type: 'string' },
    overallAlgorithmScore: { type: 'number' },
    signals: {
      type: 'array',
      items: {
        type: 'object',
        required: ['signalName', 'status', 'score', 'weightLabel', 'observationFa', 'actionFixFa'],
        properties: {
          signalName: { type: 'string' },
          status: { type: 'string', enum: ['strong', 'moderate', 'weak', 'missing'] },
          score: { type: 'number' },
          weightLabel: { type: 'string' },
          observationFa: { type: 'string' },
          actionFixFa: { type: 'string' },
        },
      },
    },
  },
};

const POST_AUDIT_ITEM_OBJ = {
  type: 'object',
  required: ['postExcerpt', 'reactionsCount', 'commentsCount', 'hookScore', 'critiqueMd'],
  properties: {
    postExcerpt: { type: 'string' },
    reactionsCount: { type: 'number' },
    commentsCount: { type: 'number' },
    hookScore: { type: 'number' },
    critiqueMd: { type: 'string' },
  },
};

const CONTENT_IDEA_OBJ = {
  type: 'object',
  required: ['hook', 'outlineMd', 'formatType', 'targetGoal'],
  properties: {
    hook: { type: 'string' },
    outlineMd: { type: 'string' },
    formatType: {
      type: 'string',
      enum: ['carousel', 'text_story', 'technical_breakdown', 'poll', 'video'],
    },
    targetGoal: { type: 'string' },
  },
};

const INSIGHT_ITEM_OBJ = {
  type: 'object',
  required: ['title', 'evidence', 'impact'],
  properties: {
    title: { type: 'string' },
    evidence: { type: 'string' },
    impact: { type: 'string', enum: ['high', 'medium', 'low'] },
  },
};

const ACTION_ITEM_OBJ = {
  type: 'object',
  required: ['id', 'bucket', 'title', 'description', 'expectedImpact', 'estimatedTime', 'completed'],
  properties: {
    id: { type: 'string' },
    bucket: { type: 'string', enum: ['fix_today', 'this_week', 'ongoing'] },
    title: { type: 'string' },
    description: { type: 'string' },
    expectedImpact: { type: 'string' },
    estimatedTime: { type: 'string' },
    completed: { type: 'boolean' },
  },
};

export const VISUAL_AUDIT_JSON_SCHEMA = VISUAL_AUDIT_OBJ;

export const CREDIBILITY_AUDIT_JSON_SCHEMA = {
  type: 'object',
  required: ['credibilityScore', 'experienceAudits'],
  properties: {
    credibilityScore: { type: 'number' },
    experienceAudits: { type: 'array', items: EXPERIENCE_ITEM_OBJ },
  },
};

export const REWRITES_AUDIT_JSON_SCHEMA = {
  type: 'object',
  required: ['rewrites'],
  properties: {
    rewrites: { type: 'array', items: REWRITE_ITEM_OBJ },
  },
};

export const POSTS_ALGORITHM_JSON_SCHEMA = {
  type: 'object',
  required: ['algorithmAudit', 'postAudits'],
  properties: {
    algorithmAudit: ALGORITHM_AUDIT_OBJ,
    postAudits: { type: 'array', items: POST_AUDIT_ITEM_OBJ },
  },
};

export const CONTENT_IDEAS_JSON_SCHEMA = {
  type: 'object',
  required: ['ideas'],
  properties: {
    ideas: { type: 'array', items: CONTENT_IDEA_OBJ },
  },
};

export const FULL_AUDIT_JSON_SCHEMA = {
  type: 'object',
  required: [
    'overallScore',
    'credibilityScore',
    'scoresBreakdown',
    'visualAudit',
    'experienceAudits',
    'rewrites',
    'algorithmAudit',
    'postAudits',
    'strengths',
    'fixes',
    'actionPlan',
    'contentIdeas',
  ],
  properties: {
    overallScore: { type: 'number' },
    credibilityScore: { type: 'number' },
    scoresBreakdown: {
      type: 'object',
      required: [
        'visualFirstImpression',
        'recruiterCredibility',
        'seoPositioning',
        'contentAuthority',
        'profileCompleteness',
      ],
      properties: {
        visualFirstImpression: { type: 'number' },
        recruiterCredibility: { type: 'number' },
        seoPositioning: { type: 'number' },
        contentAuthority: { type: 'number' },
        profileCompleteness: { type: 'number' },
      },
    },
    visualAudit: VISUAL_AUDIT_OBJ,
    experienceAudits: { type: 'array', items: EXPERIENCE_ITEM_OBJ },
    rewrites: { type: 'array', items: REWRITE_ITEM_OBJ },
    algorithmAudit: ALGORITHM_AUDIT_OBJ,
    postAudits: { type: 'array', items: POST_AUDIT_ITEM_OBJ },
    strengths: { type: 'array', items: INSIGHT_ITEM_OBJ },
    fixes: { type: 'array', items: INSIGHT_ITEM_OBJ },
    actionPlan: { type: 'array', items: ACTION_ITEM_OBJ },
    contentIdeas: { type: 'array', items: CONTENT_IDEA_OBJ },
  },
};
