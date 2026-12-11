export type KnowledgeStage =
  | '00_Inbox_Cru'
  | '01_Em_Estudo'
  | '02_Vault_Validado';

export type CelestialType =
  | 'galaxy'
  | 'star'
  | 'planet_forming'
  | 'planet_validated'
  | 'moon'
  | 'black_hole';

export interface Coordinates3D {
  x: number;
  y: number;
  z: number;
}

export interface CelestialVisualParams {
  seed: number;
  celestialType: CelestialType;
  coords: Coordinates3D;
  radius: number;
  orbitRadius: number;
  orbitSpeed: number;
  orbitPhase: number;
  orbitInclination: number;
  axialTilt: number;
  primaryColor: string;
  secondaryColor: string;
  atmosphereColor: string;
  hasRings: boolean;
  ringTilt: number;
  moonCount: number;
  luminosity: number;
}

export interface VaultNote {
  id: string;
  slug: string;
  title: string;
  summary: string;
  contentMd: string;
  nicho: string;
  assunto: string;
  subtema: string;
  stage: KnowledgeStage;
  tags: string[];
  wikilinks: string[];
  sourceUrl?: string | null;
  sourceAgent: string;
  confidence: number;
  contentHash: string;
  version: number;
  focusIds: string[];
  visual: CelestialVisualParams;
  embedding?: number[];
  createdAt: string;
  updatedAt: string;
  validatedAt?: string | null;
}

export interface NoteRevision {
  id: string;
  noteId: string;
  version: number;
  previousContentMd: string;
  changeReason: string;
  agentOrigin: string;
  createdAt: string;
}

export interface ActiveFocusProfile {
  id: string;
  slug: string;
  name: string;
  description: string;
  nichoFilter: string[];
  assuntoFilter: string[];
  tagFilter: string[];
  accentColor: string;
  isActive: boolean;
  maxContextTokens: number;
  updatedAt: string;
}

export interface AgentLogEntry {
  id: string;
  agentName: string;
  action: 'GATEKEEPER_CREATE' | 'GATEKEEPER_MERGE' | 'PROMOTE_STAGE' | 'WEB_RESEARCH' | 'CONTEXT_INJECT' | 'MCP_TOOL';
  noteId?: string;
  noteTitle?: string;
  details: string;
  tokensSaved?: number;
  createdAt: string;
}

export interface VaultState {
  notes: VaultNote[];
  revisions: NoteRevision[];
  focusProfiles: ActiveFocusProfile[];
  agentLogs: AgentLogEntry[];
  lastSyncedAt: string;
}

export interface GatekeeperDecision {
  action: 'CREATE' | 'MERGE_ENRICH' | 'SKIP_DUPLICATE';
  matchedNoteSlug?: string | null;
  similarityScore: number;
  title: string;
  slug: string;
  summary: string;
  nicho: string;
  assunto: string;
  subtema: string;
  recommendedStage: KnowledgeStage;
  tags: string[];
  wikilinks: string[];
  cleanContentMd: string;
  reasoning: string;
  confidence: number;
}

export interface ContextInjectionResult {
  focus: ActiveFocusProfile;
  totalNotesInVault: number;
  validatedNotesCount: number;
  selectedNotes: Array<{
    id: string;
    slug: string;
    title: string;
    nicho: string;
    assunto: string;
    subtema: string;
    tags: string[];
    wikilinks: string[];
    score: number;
    estimatedTokens: number;
    contentMd: string;
  }>;
  totalTokensUsed: number;
  estimatedFullVaultTokens: number;
  tokensSaved: number;
  savingsPercent: number;
  formattedContextXml: string;
}
