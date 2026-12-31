import { sqliteTable, integer, text, real, index } from 'drizzle-orm/sqlite-core';

export const profiles = sqliteTable(
  'profiles',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    linkedinHandle: text('linkedin_handle').notNull().unique(),
    fullName: text('full_name').notNull(),
    headline: text('headline').notNull().default(''),
    location: text('location').notNull().default(''),
    connectionsText: text('connections_text').notNull().default(''),
    avatarPath: text('avatar_path'),
    bannerPath: text('banner_path'),
    lastScannedAt: text('last_scanned_at'),
  },
  (t) => [index('idx_profiles_handle').on(t.linkedinHandle)]
);

export const captureRuns = sqliteTable(
  'capture_runs',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    profileId: integer('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    mode: text('mode').notNull().default('auto_scan'),
    status: text('status').notNull().default('running'),
    startedAt: text('started_at').notNull(),
    completedAt: text('completed_at'),
    extractedDomJson: text('extracted_dom_json').notNull().default('{}'),
  },
  (t) => [
    index('idx_capture_runs_profile').on(t.profileId),
    index('idx_capture_runs_started').on(t.startedAt),
  ]
);

export const capturedScreenshots = sqliteTable(
  'captured_screenshots',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runId: integer('run_id')
      .notNull()
      .references(() => captureRuns.id, { onDelete: 'cascade' }),
    sectionType: text('section_type').notNull(),
    pageUrl: text('page_url').notNull(),
    filePath: text('file_path').notNull(),
    domTextExcerpt: text('dom_text_excerpt').notNull().default(''),
    capturedAt: text('captured_at').notNull(),
  },
  (t) => [index('idx_screenshots_run').on(t.runId)]
);

export const experienceAudits = sqliteTable(
  'experience_audits',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runId: integer('run_id')
      .notNull()
      .references(() => captureRuns.id, { onDelete: 'cascade' }),
    companyName: text('company_name').notNull(),
    roleTitle: text('role_title').notNull(),
    dateRange: text('date_range').notNull().default(''),
    hasCompanyLogo: integer('has_company_logo').notNull().default(0),
    credibilityStatus: text('credibility_status').notNull().default('needs_proof'),
    redFlagsJson: text('red_flags_json').notNull().default('[]'),
    credibilityFixFa: text('credibility_fix_fa').notNull().default(''),
    rewriteSuggestion: text('rewrite_suggestion').notNull().default(''),
  },
  (t) => [index('idx_exp_audits_run').on(t.runId)]
);

export const postAudits = sqliteTable(
  'post_audits',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    runId: integer('run_id')
      .notNull()
      .references(() => captureRuns.id, { onDelete: 'cascade' }),
    postExcerpt: text('post_excerpt').notNull(),
    reactionsCount: integer('reactions_count').notNull().default(0),
    commentsCount: integer('comments_count').notNull().default(0),
    hookScore: integer('hook_score').notNull().default(0),
    critiqueMd: text('critique_md').notNull().default(''),
    capturedAt: text('captured_at').notNull(),
  },
  (t) => [index('idx_post_audits_run').on(t.runId)]
);

export const aiReports = sqliteTable(
  'ai_reports',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    profileId: integer('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    runId: integer('run_id')
      .notNull()
      .references(() => captureRuns.id, { onDelete: 'cascade' }),
    overallScore: integer('overall_score').notNull().default(0),
    credibilityScore: integer('credibility_score').notNull().default(0),
    scoresBreakdownJson: text('scores_breakdown_json').notNull().default('{}'),
    visualAuditJson: text('visual_audit_json'),
    strengthsJson: text('strengths_json').notNull().default('[]'),
    fixesJson: text('fixes_json').notNull().default('[]'),
    rewritesJson: text('rewrites_json').notNull().default('[]'),
    actionPlanJson: text('action_plan_json').notNull().default('[]'),
    algorithmAuditJson: text('algorithm_audit_json'),
    modelUsed: text('model_used').notNull().default('antigravity'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_ai_reports_profile').on(t.profileId),
    index('idx_ai_reports_run').on(t.runId),
  ]
);

export const contentIdeas = sqliteTable(
  'content_ideas',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    profileId: integer('profile_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    hook: text('hook').notNull(),
    outlineMd: text('outline_md').notNull().default(''),
    formatType: text('format_type').notNull().default('carousel'),
    targetGoal: text('target_goal').notNull().default(''),
    status: text('status').notNull().default('backlog'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_content_ideas_profile').on(t.profileId),
    index('idx_content_ideas_status').on(t.status),
  ]
);

export const appSettings = sqliteTable('app_settings', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});

export const memoryNeurons = sqliteTable(
  'memory_neurons',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    accountId: integer('account_id')
      .notNull()
      .references(() => profiles.id, { onDelete: 'cascade' }),
    nodeType: text('node_type').notNull(),
    label: text('label').notNull(),
    content: text('content').notNull(),
    activationWeight: real('activation_weight').notNull().default(1.0),
    accessCount: integer('access_count').notNull().default(1),
    keywordsJson: text('keywords_json').notNull().default('[]'),
    sourceRef: text('source_ref'),
    lastActivatedAt: text('last_activated_at').notNull(),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_neurons_account').on(t.accountId),
    index('idx_neurons_type').on(t.nodeType),
    index('idx_neurons_source').on(t.sourceRef),
  ]
);

export const memorySynapses = sqliteTable(
  'memory_synapses',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    fromNeuronId: integer('from_neuron_id')
      .notNull()
      .references(() => memoryNeurons.id, { onDelete: 'cascade' }),
    toNeuronId: integer('to_neuron_id')
      .notNull()
      .references(() => memoryNeurons.id, { onDelete: 'cascade' }),
    relationType: text('relation_type').notNull().default('relates_to'),
    weight: real('weight').notNull().default(0.65),
    createdAt: text('created_at').notNull(),
  },
  (t) => [
    index('idx_synapses_from').on(t.fromNeuronId),
    index('idx_synapses_to').on(t.toNeuronId),
  ]
);

export const chatMessages = sqliteTable(
  'chat_messages',
  {
    id: integer('id').primaryKey({ autoIncrement: true }),
    sessionId: integer('session_id').notNull().default(1),
    role: text('role').notNull(),
    content: text('content').notNull(),
    activatedNeuronIdsJson: text('activated_neuron_ids_json').notNull().default('[]'),
    modelUsed: text('model_used'),
    createdAt: text('created_at').notNull(),
  },
  (t) => [index('idx_chat_session').on(t.sessionId)]
);

export const cloudBackups = sqliteTable('cloud_backups', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  provider: text('provider').notNull(),
  destination: text('destination').notNull(),
  fileName: text('file_name').notNull(),
  remoteUrl: text('remote_url'),
  status: text('status').notNull().default('completed'),
  createdAt: text('created_at').notNull(),
});
