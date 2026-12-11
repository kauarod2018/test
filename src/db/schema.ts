import {
  pgTable,
  uuid,
  text,
  integer,
  doublePrecision,
  boolean,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
  pgEnum,
  customType,
} from 'drizzle-orm/pg-core';

// Custom pgvector type for Drizzle ORM (Neon / Supabase free tier compatible)
export const vector = customType<{ data: number[]; driverData: string }>({
  dataType() {
    return 'vector(768)';
  },
  toDriver(value: number[]) {
    return `[${value.join(',')}]`;
  },
  fromDriver(value: string) {
    return value
      .replace(/^\[|\]$/g, '')
      .split(',')
      .filter(Boolean)
      .map(Number);
  },
});

export const knowledgeStageEnum = pgEnum('knowledge_stage', [
  '00_Inbox_Cru',
  '01_Em_Estudo',
  '02_Vault_Validado',
]);

export const celestialTypeEnum = pgEnum('celestial_type', [
  'galaxy',
  'star',
  'planet_forming',
  'planet_validated',
  'moon',
  'black_hole',
]);

export const focusProfiles = pgTable('active_focus_profiles', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull().default(''),
  nichoFilter: text('nicho_filter').array().notNull().default([]),
  assuntoFilter: text('assunto_filter').array().notNull().default([]),
  tagFilter: text('tag_filter').array().notNull().default([]),
  accentColor: text('accent_color').notNull().default('#38bdf8'),
  isActive: boolean('is_active').notNull().default(false),
  maxContextTokens: integer('max_context_tokens').notNull().default(4000),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const notes = pgTable(
  'notes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    summary: text('summary').notNull().default(''),
    contentMd: text('content_md').notNull(),
    frontmatterYaml: jsonb('frontmatter_yaml').$type<Record<string, unknown>>().notNull().default({}),

    // Taxonomia (Nicho > Assunto > Subtema)
    nicho: text('nicho').notNull(),
    assunto: text('assunto').notNull(),
    subtema: text('subtema').notNull().default('Geral'),
    stage: knowledgeStageEnum('stage').notNull().default('00_Inbox_Cru'),
    tags: text('tags').array().notNull().default([]),
    wikilinks: text('wikilinks').array().notNull().default([]),

    // Proveniencia & Anti-Duplicidade
    sourceUrl: text('source_url'),
    sourceAgent: text('source_agent').notNull().default('human'),
    confidence: doublePrecision('confidence').notNull().default(0.85),
    contentHash: text('content_hash').notNull(),
    version: integer('version').notNull().default(1),

    // Foco Ativo & RNG Visual 3D Deterministico
    focoAtivoId: uuid('foco_ativo_id').references(() => focusProfiles.id, { onDelete: 'set null' }),
    celestialType: celestialTypeEnum('celestial_type').notNull().default('black_hole'),
    seed: integer('seed').notNull(),
    coordsX: doublePrecision('coords_x').notNull().default(0),
    coordsY: doublePrecision('coords_y').notNull().default(0),
    coordsZ: doublePrecision('coords_z').notNull().default(0),
    visualParams: jsonb('visual_params').$type<Record<string, unknown>>().notNull().default({}),

    // Busca Vetorial (pgvector)
    embedding: vector('embedding'),

    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    validatedAt: timestamp('validated_at', { withTimezone: true }),
  },
  (table) => [
    index('notes_stage_idx').on(table.stage),
    index('notes_taxonomy_idx').on(table.nicho, table.assunto, table.subtema),
    index('notes_focus_idx').on(table.focoAtivoId),
    uniqueIndex('notes_slug_uidx').on(table.slug),
  ]
);

export const noteLinks = pgTable(
  'note_links',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sourceNoteId: uuid('source_note_id')
      .notNull()
      .references(() => notes.id, { onDelete: 'cascade' }),
    targetSlug: text('target_slug').notNull(),
    targetNoteId: uuid('target_note_id').references(() => notes.id, { onDelete: 'set null' }),
    weight: doublePrecision('weight').notNull().default(1.0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('note_links_pair_uidx').on(table.sourceNoteId, table.targetSlug),
    index('note_links_target_idx').on(table.targetNoteId),
  ]
);

export const noteRevisions = pgTable('note_revisions', {
  id: uuid('id').defaultRandom().primaryKey(),
  noteId: uuid('note_id')
    .notNull()
    .references(() => notes.id, { onDelete: 'cascade' }),
  version: integer('version').notNull(),
  previousContentMd: text('previous_content_md').notNull(),
  changeReason: text('change_reason').notNull(),
  agentOrigin: text('agent_origin').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const agentLogs = pgTable('agent_logs', {
  id: uuid('id').defaultRandom().primaryKey(),
  agentName: text('agent_name').notNull(),
  action: text('action').notNull(),
  noteId: uuid('note_id').references(() => notes.id, { onDelete: 'set null' }),
  details: text('details').notNull(),
  tokensSaved: integer('tokens_saved').default(0),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});
