import { get as blobGet, put as blobPut } from '@vercel/blob';
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { computeNoteVisualParams, slugify } from './cosmic-rng';
import {
  computeContentHash,
  computeLocalEmbedding,
  estimateTokens,
  extractWikilinks,
  hybridSearchNotes,
} from './search';
import { createInitialSeedVault } from './seed-vault';
import type {
  ActiveFocusProfile,
  AgentLogEntry,
  ContextInjectionResult,
  KnowledgeStage,
  VaultNote,
  VaultState,
} from './types';

const BLOB_STATE_PATH = 'astralis/vault-state.json';
const LOCAL_STATE_PATH = path.join(process.cwd(), '.vault-data', 'vault-state.json');

let memoryCache: VaultState | null = null;

function hasBlobToken(): boolean {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

async function readFromBlob(): Promise<VaultState | null> {
  if (!hasBlobToken()) return null;
  try {
    const res = await blobGet(BLOB_STATE_PATH, { access: 'private', useCache: false });
    if (!res || res.statusCode !== 200 || !res.stream) return null;
    const text = await new Response(res.stream).text();
    return JSON.parse(text) as VaultState;
  } catch {
    return null;
  }
}

async function writeToBlob(state: VaultState): Promise<boolean> {
  if (!hasBlobToken()) return false;
  try {
    await blobPut(BLOB_STATE_PATH, JSON.stringify(state), {
      access: 'private',
      contentType: 'application/json',
      addRandomSuffix: false,
      allowOverwrite: true,
    });
    return true;
  } catch (err) {
    console.warn('[vault-store] Blob write failed, using fallback:', err);
    return false;
  }
}

async function readFromLocalFile(): Promise<VaultState | null> {
  try {
    const raw = await fs.readFile(LOCAL_STATE_PATH, 'utf8');
    return JSON.parse(raw) as VaultState;
  } catch {
    return null;
  }
}

async function writeToLocalFile(state: VaultState): Promise<void> {
  try {
    await fs.mkdir(path.dirname(LOCAL_STATE_PATH), { recursive: true });
    await fs.writeFile(LOCAL_STATE_PATH, JSON.stringify(state, null, 2), 'utf8');
  } catch {
    // Read-only filesystem in serverless when Blob is absent — ignore safely
  }
}

/**
 * Recomputes deterministic 3D coordinates & visual parameters across the entire galaxy hierarchy
 * whenever taxonomy or stage changes.
 */
export function recomputeUniverseVisuals(notes: VaultNote[]): VaultNote[] {
  const allNichos = Array.from(new Set(notes.map((n) => n.nicho)));
  const siblingCounters = new Map<string, number>();

  return notes.map((note) => {
    const assuntosInNicho = Array.from(
      new Set(notes.filter((n) => n.nicho === note.nicho).map((n) => n.assunto))
    );
    const key = `${note.nicho}::${note.assunto}`;
    const siblingIndex = siblingCounters.get(key) ?? 0;
    siblingCounters.set(key, siblingIndex + 1);

    const wikilinks = extractWikilinks(note.contentMd);
    const visual = computeNoteVisualParams({
      slug: note.slug,
      nicho: note.nicho,
      assunto: note.assunto,
      stage: note.stage,
      wikilinksCount: wikilinks.length,
      allNichos,
      assuntosInNicho,
      siblingIndex,
    });

    return {
      ...note,
      wikilinks,
      visual,
    };
  });
}

export async function getVaultState(): Promise<VaultState> {
  if (memoryCache) {
    return memoryCache;
  }

  const fromBlob = await readFromBlob();
  if (fromBlob && Array.isArray(fromBlob.notes) && fromBlob.notes.length > 0) {
    memoryCache = fromBlob;
    return fromBlob;
  }

  const fromLocal = await readFromLocalFile();
  if (fromLocal && Array.isArray(fromLocal.notes) && fromLocal.notes.length > 0) {
    memoryCache = fromLocal;
    return fromLocal;
  }

  const seeded = createInitialSeedVault();
  memoryCache = seeded;
  await persistVaultState(seeded);
  return seeded;
}

export async function persistVaultState(state: VaultState): Promise<VaultState> {
  const updated: VaultState = {
    ...state,
    notes: recomputeUniverseVisuals(state.notes),
    agentLogs: state.agentLogs.slice(0, 80),
    revisions: state.revisions.slice(0, 120),
    lastSyncedAt: new Date().toISOString(),
  };

  memoryCache = updated;
  const savedBlob = await writeToBlob(updated);
  if (!savedBlob) {
    await writeToLocalFile(updated);
  }
  return updated;
}

export function appendAgentLog(
  state: VaultState,
  entry: Omit<AgentLogEntry, 'id' | 'createdAt'>
): VaultState {
  const log: AgentLogEntry = {
    ...entry,
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: new Date().toISOString(),
  };
  return {
    ...state,
    agentLogs: [log, ...state.agentLogs].slice(0, 80),
  };
}

export async function upsertVaultNote(input: {
  id?: string;
  slug?: string;
  title: string;
  summary?: string;
  contentMd: string;
  nicho: string;
  assunto: string;
  subtema?: string;
  stage?: KnowledgeStage;
  tags?: string[];
  sourceUrl?: string | null;
  sourceAgent?: string;
  confidence?: number;
  focusIds?: string[];
  changeReason?: string;
}): Promise<{ state: VaultState; note: VaultNote; mode: 'created' | 'updated' | 'merged' }> {
  const current = await getVaultState();
  const now = new Date().toISOString();
  const targetSlug = input.slug ? slugify(input.slug) : slugify(input.title);

  const existingIdx = current.notes.findIndex(
    (n) => (input.id && n.id === input.id) || n.slug === targetSlug
  );

  const activeFocus = current.focusProfiles.find((f) => f.isActive);
  const wikilinks = extractWikilinks(input.contentMd);
  const embedding = computeLocalEmbedding(
    `${input.title} ${input.nicho} ${input.assunto} ${input.subtema ?? ''} ${(input.tags ?? []).join(' ')} ${input.contentMd}`
  );
  const contentHash = computeContentHash(input.contentMd);

  if (existingIdx >= 0) {
    const existing = current.notes[existingIdx];
    const nextStage = input.stage ?? existing.stage;
    const isContentChanged = existing.contentHash !== contentHash;

    const updatedNote: VaultNote = {
      ...existing,
      title: input.title || existing.title,
      summary: input.summary ?? existing.summary,
      contentMd: input.contentMd,
      nicho: input.nicho || existing.nicho,
      assunto: input.assunto || existing.assunto,
      subtema: input.subtema ?? existing.subtema,
      stage: nextStage,
      tags: Array.from(new Set([...(input.tags ?? existing.tags)])),
      wikilinks,
      sourceUrl: input.sourceUrl !== undefined ? input.sourceUrl : existing.sourceUrl,
      sourceAgent: input.sourceAgent ?? existing.sourceAgent,
      confidence: input.confidence ?? existing.confidence,
      contentHash,
      version: isContentChanged ? existing.version + 1 : existing.version,
      focusIds: input.focusIds ?? existing.focusIds,
      embedding,
      updatedAt: now,
      validatedAt:
        nextStage === '02_Vault_Validado'
          ? existing.validatedAt ?? now
          : existing.validatedAt,
    };

    const nextNotes = [...current.notes];
    nextNotes[existingIdx] = updatedNote;

    const nextRevisions = isContentChanged
      ? [
          {
            id: `rev-${Date.now()}`,
            noteId: existing.id,
            version: existing.version,
            previousContentMd: existing.contentMd,
            changeReason: input.changeReason ?? 'Edição / Enriquecimento no Workspace',
            agentOrigin: input.sourceAgent ?? 'human',
            createdAt: now,
          },
          ...current.revisions,
        ]
      : current.revisions;

    const mode = input.changeReason?.includes('Gatekeeper') ? 'merged' : 'updated';
    let nextState: VaultState = {
      ...current,
      notes: nextNotes,
      revisions: nextRevisions,
    };

    if (mode === 'merged') {
      nextState = appendAgentLog(nextState, {
        agentName: input.sourceAgent ?? 'Gatekeeper-v2',
        action: 'GATEKEEPER_MERGE',
        noteId: updatedNote.id,
        noteTitle: updatedNote.title,
        details: `Nota enriquecida (v${updatedNote.version}) sem duplicidade.`,
        tokensSaved: estimateTokens(existing.contentMd),
      });
    }

    const persisted = await persistVaultState(nextState);
    const finalNote = persisted.notes.find((n) => n.id === updatedNote.id) ?? updatedNote;
    return { state: persisted, note: finalNote, mode };
  }

  const stage: KnowledgeStage = input.stage ?? '00_Inbox_Cru';
  const focusIds =
    input.focusIds && input.focusIds.length > 0
      ? input.focusIds
      : activeFocus
      ? [activeFocus.id]
      : [];

  const newNote: VaultNote = {
    id: `note-${targetSlug}-${Date.now().toString(36).slice(-4)}`,
    slug: targetSlug,
    title: input.title,
    summary: input.summary ?? '',
    contentMd: input.contentMd,
    nicho: input.nicho,
    assunto: input.assunto,
    subtema: input.subtema ?? 'Geral',
    stage,
    tags: input.tags ?? [],
    wikilinks,
    sourceUrl: input.sourceUrl ?? null,
    sourceAgent: input.sourceAgent ?? 'human',
    confidence: input.confidence ?? 0.85,
    contentHash,
    version: 1,
    focusIds,
    visual: computeNoteVisualParams({
      slug: targetSlug,
      nicho: input.nicho,
      assunto: input.assunto,
      stage,
      wikilinksCount: wikilinks.length,
      allNichos: [input.nicho],
      assuntosInNicho: [input.assunto],
      siblingIndex: 0,
    }),
    embedding,
    createdAt: now,
    updatedAt: now,
    validatedAt: stage === '02_Vault_Validado' ? now : null,
  };

  let nextState: VaultState = {
    ...current,
    notes: [newNote, ...current.notes],
  };

  nextState = appendAgentLog(nextState, {
    agentName: input.sourceAgent ?? 'Gatekeeper-v2',
    action: 'GATEKEEPER_CREATE',
    noteId: newNote.id,
    noteTitle: newNote.title,
    details: `Criado como ${stage} em ${newNote.nicho} > ${newNote.assunto}.`,
  });

  const persisted = await persistVaultState(nextState);
  const finalNote = persisted.notes.find((n) => n.id === newNote.id) ?? newNote;
  return { state: persisted, note: finalNote, mode: 'created' };
}

export async function promoteNoteStage(
  idOrSlug: string,
  targetStage: KnowledgeStage,
  agentName = 'Human Curator'
): Promise<{ state: VaultState; note: VaultNote | null }> {
  const current = await getVaultState();
  const idx = current.notes.findIndex((n) => n.id === idOrSlug || n.slug === idOrSlug);
  if (idx < 0) return { state: current, note: null };

  const existing = current.notes[idx];
  const now = new Date().toISOString();
  const updated: VaultNote = {
    ...existing,
    stage: targetStage,
    confidence: targetStage === '02_Vault_Validado' ? Math.max(0.95, existing.confidence) : existing.confidence,
    validatedAt: targetStage === '02_Vault_Validado' ? now : existing.validatedAt,
    updatedAt: now,
  };

  const nextNotes = [...current.notes];
  nextNotes[idx] = updated;

  const nextState = appendAgentLog(
    { ...current, notes: nextNotes },
    {
      agentName,
      action: 'PROMOTE_STAGE',
      noteId: updated.id,
      noteTitle: updated.title,
      details: `Promovido de ${existing.stage} para ${targetStage}.`,
    }
  );

  const persisted = await persistVaultState(nextState);
  return {
    state: persisted,
    note: persisted.notes.find((n) => n.id === updated.id) ?? updated,
  };
}

export async function deleteVaultNote(idOrSlug: string): Promise<VaultState> {
  const current = await getVaultState();
  const nextNotes = current.notes.filter((n) => n.id !== idOrSlug && n.slug !== idOrSlug);
  return persistVaultState({ ...current, notes: nextNotes });
}

export async function switchActiveFocus(params: {
  focusIdOrSlug?: string;
  createFocus?: {
    name: string;
    description?: string;
    nichoFilter?: string[];
    assuntoFilter?: string[];
    tagFilter?: string[];
    accentColor?: string;
    maxContextTokens?: number;
  };
}): Promise<{ state: VaultState; activeFocus: ActiveFocusProfile }> {
  const current = await getVaultState();
  const now = new Date().toISOString();
  let profiles = [...current.focusProfiles];

  if (params.createFocus) {
    const slug = slugify(params.createFocus.name);
    const created: ActiveFocusProfile = {
      id: `focus-${slug}-${Date.now().toString(36).slice(-4)}`,
      slug,
      name: params.createFocus.name,
      description: params.createFocus.description ?? '',
      nichoFilter: params.createFocus.nichoFilter ?? [],
      assuntoFilter: params.createFocus.assuntoFilter ?? [],
      tagFilter: params.createFocus.tagFilter ?? [],
      accentColor: params.createFocus.accentColor ?? '#38bdf8',
      isActive: true,
      maxContextTokens: params.createFocus.maxContextTokens ?? 3200,
      updatedAt: now,
    };
    profiles = profiles.map((p) => ({ ...p, isActive: false }));
    profiles.unshift(created);
    const persisted = await persistVaultState({ ...current, focusProfiles: profiles });
    return { state: persisted, activeFocus: created };
  }

  const target =
    profiles.find(
      (p) => p.id === params.focusIdOrSlug || p.slug === params.focusIdOrSlug
    ) ?? profiles[0];

  profiles = profiles.map((p) => ({
    ...p,
    isActive: p.id === target.id,
    updatedAt: p.id === target.id ? now : p.updatedAt,
  }));

  const persisted = await persistVaultState({ ...current, focusProfiles: profiles });
  return {
    state: persisted,
    activeFocus: persisted.focusProfiles.find((p) => p.isActive) ?? target,
  };
}

/**
 * Builds surgical context injection payload for Antigravity & external AI/MCP agents.
 * Strictly prioritizes 02_Vault_Validado notes within the Active Focus up to maxTokens.
 */
export function buildContextInjection(
  state: VaultState,
  options?: {
    query?: string;
    focusIdOrSlug?: string;
    maxTokens?: number;
    includeStudyStage?: boolean;
  }
): ContextInjectionResult {
  const focus =
    (options?.focusIdOrSlug
      ? state.focusProfiles.find(
          (f) => f.id === options.focusIdOrSlug || f.slug === options.focusIdOrSlug
        )
      : undefined) ??
    state.focusProfiles.find((f) => f.isActive) ??
    state.focusProfiles[0];

  const maxTokens = options?.maxTokens ?? focus?.maxContextTokens ?? 3200;
  const onlyValidated = !options?.includeStudyStage;

  const ranked = hybridSearchNotes({
    notes: state.notes,
    query: options?.query ?? `${focus?.name ?? ''} ${focus?.tagFilter.join(' ') ?? ''}`,
    focus,
    onlyValidated,
    limit: 25,
  });

  const selectedNotes: ContextInjectionResult['selectedNotes'] = [];
  let usedTokens = 0;

  for (const item of ranked) {
    const tokens = estimateTokens(item.note.contentMd) + 35;
    if (selectedNotes.length > 0 && usedTokens + tokens > maxTokens) {
      continue;
    }
    usedTokens += tokens;
    selectedNotes.push({
      id: item.note.id,
      slug: item.note.slug,
      title: item.note.title,
      nicho: item.note.nicho,
      assunto: item.note.assunto,
      subtema: item.note.subtema,
      tags: item.note.tags,
      wikilinks: item.note.wikilinks,
      score: item.score,
      estimatedTokens: tokens,
      contentMd: item.note.contentMd,
    });
  }

  const fullTokens = state.notes.reduce((sum, n) => sum + estimateTokens(n.contentMd) + 35, 0);
  const tokensSaved = Math.max(0, fullTokens - usedTokens);
  const savingsPercent = fullTokens > 0 ? Math.round((tokensSaved / fullTokens) * 100) : 0;

  const xmlBody = selectedNotes
    .map(
      (n) => `  <note slug="${n.slug}" stage="02_Vault_Validado" nicho="${n.nicho}" assunto="${n.assunto}" relevance="${n.score}">
    <title>${n.title}</title>
    <tags>${n.tags.join(', ')}</tags>
    <wikilinks>${n.wikilinks.map((w) => `[[${w}]]`).join(', ')}</wikilinks>
    <content><![CDATA[
${n.contentMd}
    ]]></content>
  </note>`
    )
    .join('\n');

  const formattedContextXml = `<astralis_vault_context focus="${focus?.name ?? 'Default'}" focus_slug="${focus?.slug ?? 'default'}" selected="${selectedNotes.length}" total_vault="${state.notes.length}" tokens="${usedTokens}" savings_pct="${savingsPercent}%">
${xmlBody}
</astralis_vault_context>`;

  return {
    focus,
    totalNotesInVault: state.notes.length,
    validatedNotesCount: state.notes.filter((n) => n.stage === '02_Vault_Validado').length,
    selectedNotes,
    totalTokensUsed: usedTokens,
    estimatedFullVaultTokens: fullTokens,
    tokensSaved,
    savingsPercent,
    formattedContextXml,
  };
}
