import { hashStringToSeed, slugify } from './cosmic-rng';
import type { ActiveFocusProfile, KnowledgeStage, VaultNote } from './types';

const EMBEDDING_DIMS = 192;

const STOPWORDS = new Set([
  'a', 'o', 'e', 'de', 'do', 'da', 'em', 'um', 'uma', 'para', 'com', 'por',
  'que', 'no', 'na', 'os', 'as', 'dos', 'das', 'se', 'ou', 'como', 'mais',
  'the', 'and', 'of', 'to', 'in', 'for', 'is', 'on', 'with', 'as', 'by', 'an',
]);

export function tokenizeText(text: string): string[] {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s_-]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

/**
 * Zero-cost deterministic semantic feature-hashing vector (192-D normalized)
 * Captures unigrams + bigrams + character trigrams so Portuguese/English morphological variants still match!
 */
export function computeLocalEmbedding(text: string): number[] {
  const vec = new Float64Array(EMBEDDING_DIMS);
  const tokens = tokenizeText(text);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const idx = hashStringToSeed(`u:${tok}`) % EMBEDDING_DIMS;
    const sign = (hashStringToSeed(`s:${tok}`) & 1) === 0 ? 1 : -1;
    vec[idx] += sign * 1.0;

    // Bigram
    if (i + 1 < tokens.length) {
      const bi = `${tok}_${tokens[i + 1]}`;
      const bIdx = hashStringToSeed(`b:${bi}`) % EMBEDDING_DIMS;
      vec[bIdx] += 0.65;
    }

    // Character trigrams for fuzzy morphological overlap
    if (tok.length >= 4) {
      for (let c = 0; c <= tok.length - 3; c++) {
        const tri = tok.slice(c, c + 3);
        const tIdx = hashStringToSeed(`c:${tri}`) % EMBEDDING_DIMS;
        vec[tIdx] += 0.25;
      }
    }
  }

  let norm = 0;
  for (let i = 0; i < EMBEDDING_DIMS; i++) {
    norm += vec[i] * vec[i];
  }
  norm = Math.sqrt(norm) || 1;
  return Array.from(vec, (v) => Number((v / norm).toFixed(5)));
}

export function cosineSimilarity(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  if (len === 0) return 0;
  let dot = 0;
  for (let i = 0; i < len; i++) {
    dot += a[i] * b[i];
  }
  return Math.max(0, Math.min(1, dot));
}

export function extractWikilinks(markdown: string): string[] {
  const withoutCode = markdown
    .replace(/```[\s\S]*?```/g, '')
    .replace(/`[^`]*`/g, '');
  const matches = withoutCode.match(/\[\[([^\]]+)\]\]/g) ?? [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of matches) {
    const inner = raw.slice(2, -2).split('|')[0].trim();
    if (inner && inner.toLowerCase() !== 'wikilinks' && !seen.has(inner)) {
      seen.add(inner);
      result.push(inner);
    }
  }
  return result;
}

export function computeContentHash(text: string): string {
  const normalized = text.trim().replace(/\s+/g, ' ').toLowerCase();
  const h1 = hashStringToSeed(normalized).toString(16).padStart(8, '0');
  const h2 = hashStringToSeed(normalized.split('').reverse().join('')).toString(16).padStart(8, '0');
  return `${h1}${h2}`;
}

export function estimateTokens(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

const STAGE_PRIORITY: Record<KnowledgeStage, number> = {
  '02_Vault_Validado': 1.45,
  '01_Em_Estudo': 0.85,
  '00_Inbox_Cru': 0.35,
};

export function noteMatchesFocus(note: VaultNote, focus?: ActiveFocusProfile | null): boolean {
  if (!focus) return true;
  if (note.focusIds.includes(focus.id) || note.focusIds.includes(focus.slug)) {
    return true;
  }
  const hasFilter =
    focus.nichoFilter.length > 0 ||
    focus.assuntoFilter.length > 0 ||
    focus.tagFilter.length > 0;
  if (!hasFilter) return true;

  const nichoMatch =
    focus.nichoFilter.length === 0 ||
    focus.nichoFilter.some((f) => slugify(f) === slugify(note.nicho));
  const assuntoMatch =
    focus.assuntoFilter.length === 0 ||
    focus.assuntoFilter.some((f) => slugify(f) === slugify(note.assunto));
  const tagMatch =
    focus.tagFilter.length === 0 ||
    note.tags.some((t) => focus.tagFilter.some((ft) => slugify(ft) === slugify(t)));

  return (nichoMatch && assuntoMatch) || (focus.tagFilter.length > 0 && tagMatch);
}

export interface ScoredNote {
  note: VaultNote;
  score: number;
  vectorScore: number;
  lexicalScore: number;
  graphBoost: number;
}

/**
 * Hybrid RRF Search (Vector Cosine + Lexical BM25-lite + 1-hop Wikilink Graph Boost)
 */
export function hybridSearchNotes(params: {
  notes: VaultNote[];
  query: string;
  focus?: ActiveFocusProfile | null;
  onlyValidated?: boolean;
  limit?: number;
}): ScoredNote[] {
  const { notes, query, focus, onlyValidated = false, limit = 12 } = params;
  const trimmed = query.trim();
  const queryVec = trimmed ? computeLocalEmbedding(trimmed) : [];
  const queryTokens = tokenizeText(trimmed);

  const candidates = notes.filter((n) => {
    if (onlyValidated && n.stage !== '02_Vault_Validado') return false;
    if (focus && !noteMatchesFocus(n, focus)) return false;
    return true;
  });

  // First pass: vector + lexical
  const baseScored = candidates.map((note) => {
    const docVec =
      note.embedding && note.embedding.length > 0
        ? note.embedding
        : computeLocalEmbedding(`${note.title} ${note.nicho} ${note.assunto} ${note.tags.join(' ')} ${note.contentMd}`);

    const vectorScore = trimmed ? cosineSimilarity(queryVec, docVec) : 0.5;

    let lexicalHits = 0;
    const haystack = `${note.title} ${note.nicho} ${note.assunto} ${note.subtema} ${note.tags.join(' ')} ${note.contentMd}`.toLowerCase();
    for (const tok of queryTokens) {
      if (note.title.toLowerCase().includes(tok)) lexicalHits += 2.0;
      else if (note.tags.some((t) => t.toLowerCase().includes(tok))) lexicalHits += 1.5;
      else if (haystack.includes(tok)) lexicalHits += 0.7;
    }
    const lexicalScore = queryTokens.length > 0 ? Math.min(1, lexicalHits / (queryTokens.length * 2)) : 0.5;

    return { note, vectorScore, lexicalScore };
  });

  // Second pass: 1-hop graph boost from top seeds
  const sortedSeeds = [...baseScored].sort(
    (a, b) => b.vectorScore + b.lexicalScore - (a.vectorScore + a.lexicalScore)
  );
  const topSeedLinks = new Set<string>();
  for (const s of sortedSeeds.slice(0, 3)) {
    for (const wl of s.note.wikilinks) {
      topSeedLinks.add(slugify(wl));
    }
  }

  return baseScored
    .map((item) => {
      const graphBoost =
        topSeedLinks.has(item.note.slug) || topSeedLinks.has(slugify(item.note.title))
          ? 0.18
          : 0;
      const stageMultiplier = STAGE_PRIORITY[item.note.stage];
      const rawScore = (item.vectorScore * 0.55 + item.lexicalScore * 0.45 + graphBoost) * stageMultiplier;
      return {
        ...item,
        graphBoost,
        score: Number(rawScore.toFixed(4)),
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
