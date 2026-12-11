-- ASTRALIS PKM & Context Orchestrator
-- PostgreSQL 16 + pgvector (Neon / Supabase Free Tier)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TYPE knowledge_stage AS ENUM (
  '00_Inbox_Cru',
  '01_Em_Estudo',
  '02_Vault_Validado'
);

CREATE TYPE celestial_type AS ENUM (
  'galaxy',
  'star',
  'planet_forming',
  'planet_validated',
  'moon',
  'black_hole'
);

CREATE TABLE active_focus_profiles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  nicho_filter TEXT[] NOT NULL DEFAULT '{}',
  assunto_filter TEXT[] NOT NULL DEFAULT '{}',
  tag_filter TEXT[] NOT NULL DEFAULT '{}',
  accent_color TEXT NOT NULL DEFAULT '#38bdf8',
  is_active BOOLEAN NOT NULL DEFAULT FALSE,
  max_context_tokens INTEGER NOT NULL DEFAULT 4000,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE notes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  content_md TEXT NOT NULL,
  frontmatter_yaml JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Hierarquia & Ciclo de Vida
  nicho TEXT NOT NULL,
  assunto TEXT NOT NULL,
  subtema TEXT NOT NULL DEFAULT 'Geral',
  stage knowledge_stage NOT NULL DEFAULT '00_Inbox_Cru',
  tags TEXT[] NOT NULL DEFAULT '{}',
  wikilinks TEXT[] NOT NULL DEFAULT '{}',

  -- Proveniencia & Anti-Duplicidade
  source_url TEXT,
  source_agent TEXT NOT NULL DEFAULT 'human',
  confidence DOUBLE PRECISION NOT NULL DEFAULT 0.85,
  content_hash TEXT NOT NULL,
  version INTEGER NOT NULL DEFAULT 1,

  -- Foco Ativo & RNG 3D Deterministico
  foco_ativo_id UUID REFERENCES active_focus_profiles(id) ON DELETE SET NULL,
  celestial_type celestial_type NOT NULL DEFAULT 'black_hole',
  seed BIGINT NOT NULL,
  coords_x DOUBLE PRECISION NOT NULL DEFAULT 0,
  coords_y DOUBLE PRECISION NOT NULL DEFAULT 0,
  coords_z DOUBLE PRECISION NOT NULL DEFAULT 0,
  visual_params JSONB NOT NULL DEFAULT '{}'::jsonb,

  -- Busca Hibrida (Semantica HNSW + Full-Text GIN)
  embedding vector(768),
  search_tsv TSVECTOR GENERATED ALWAYS AS (
    setweight(to_tsvector('portuguese', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('portuguese', coalesce(nicho || ' ' || assunto || ' ' || subtema, '')), 'B') ||
    setweight(to_tsvector('portuguese', coalesce(content_md, '')), 'C')
  ) STORED,

  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  validated_at TIMESTAMPTZ
);

CREATE INDEX notes_stage_idx ON notes (stage);
CREATE INDEX notes_taxonomy_idx ON notes (nicho, assunto, subtema);
CREATE INDEX notes_focus_idx ON notes (foco_ativo_id);
CREATE INDEX notes_tags_gin_idx ON notes USING GIN (tags);
CREATE INDEX notes_tsv_gin_idx ON notes USING GIN (search_tsv);
CREATE INDEX notes_embedding_hnsw_idx ON notes USING hnsw (embedding vector_cosine_ops) WITH (m = 16, ef_construction = 64);

CREATE TABLE note_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_note_id UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  target_slug TEXT NOT NULL,
  target_note_id UUID REFERENCES notes(id) ON DELETE SET NULL,
  weight DOUBLE PRECISION NOT NULL DEFAULT 1.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (source_note_id, target_slug)
);

CREATE TABLE note_revisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  note_id UUID NOT NULL REFERENCES notes(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  previous_content_md TEXT NOT NULL,
  change_reason TEXT NOT NULL,
  agent_origin TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE agent_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_name TEXT NOT NULL,
  action TEXT NOT NULL,
  note_id UUID REFERENCES notes(id) ON DELETE SET NULL,
  details TEXT NOT NULL,
  tokens_saved INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
