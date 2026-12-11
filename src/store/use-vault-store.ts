'use client';

import { create } from 'zustand';
import { slugify } from '@/lib/cosmic-rng';
import type {
  ActiveFocusProfile,
  AgentLogEntry,
  ContextInjectionResult,
  Coordinates3D,
  KnowledgeStage,
  NoteRevision,
  VaultNote,
  VaultState,
} from '@/lib/types';

export type WorkspaceViewMode = 'split' | 'universe' | 'editor';

interface VaultStoreState {
  notes: VaultNote[];
  revisions: NoteRevision[];
  focusProfiles: ActiveFocusProfile[];
  agentLogs: AgentLogEntry[];
  contextPreview: ContextInjectionResult | null;
  storageMode: string;
  loading: boolean;
  saving: boolean;
  error: string | null;

  selectedNoteId: string | null;
  hoveredNoteId: string | null;
  cameraTarget: Coordinates3D | null;
  flyToSeq: number;

  viewMode: WorkspaceViewMode;
  stageFilter: 'ALL' | KnowledgeStage;
  searchQuery: string;
  leftSidebarOpen: boolean;
  rightSidebarOpen: boolean;
  bloomEnabled: boolean;

  commandOpen: boolean;
  ingestModalOpen: boolean;
  researchModalOpen: boolean;
  mcpModalOpen: boolean;
  architectureModalOpen: boolean;

  loadVault: () => Promise<void>;
  applyServerPayload: (payload: {
    state: VaultState;
    contextPreview?: ContextInjectionResult;
    storageMode?: string;
  }) => void;
  selectNote: (idOrSlug: string | null, flyTo?: boolean) => void;
  setHoveredNoteId: (id: string | null) => void;
  resetCamera: () => void;
  setViewMode: (mode: WorkspaceViewMode) => void;
  setStageFilter: (filter: 'ALL' | KnowledgeStage) => void;
  setSearchQuery: (q: string) => void;
  toggleLeftSidebar: () => void;
  toggleRightSidebar: () => void;
  toggleBloom: () => void;
  setModal: (
    modal: 'command' | 'ingest' | 'research' | 'mcp' | 'architecture',
    open: boolean
  ) => void;

  saveNote: (input: {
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
  }) => Promise<VaultNote | null>;
  promoteNote: (idOrSlug: string, targetStage: KnowledgeStage) => Promise<VaultNote | null>;
  deleteNote: (idOrSlug: string) => Promise<void>;
  switchFocus: (focusIdOrSlug: string) => Promise<void>;
  createFocus: (input: {
    name: string;
    description?: string;
    nichoFilter: string[];
    tagFilter: string[];
    accentColor?: string;
  }) => Promise<void>;
}

export const useVaultStore = create<VaultStoreState>((set, get) => ({
  notes: [],
  revisions: [],
  focusProfiles: [],
  agentLogs: [],
  contextPreview: null,
  storageMode: 'initializing',
  loading: true,
  saving: false,
  error: null,

  selectedNoteId: null,
  hoveredNoteId: null,
  cameraTarget: null,
  flyToSeq: 0,

  viewMode: 'split',
  stageFilter: 'ALL',
  searchQuery: '',
  leftSidebarOpen: true,
  rightSidebarOpen: true,
  bloomEnabled: true,

  commandOpen: false,
  ingestModalOpen: false,
  researchModalOpen: false,
  mcpModalOpen: false,
  architectureModalOpen: false,

  applyServerPayload: ({ state, contextPreview, storageMode }) => {
    set((prev) => {
      const stillExists = prev.selectedNoteId
        ? state.notes.some((n) => n.id === prev.selectedNoteId)
        : false;
      const nextSelected = stillExists
        ? prev.selectedNoteId
        : state.notes[0]?.id ?? null;

      return {
        notes: state.notes,
        revisions: state.revisions,
        focusProfiles: state.focusProfiles,
        agentLogs: state.agentLogs,
        contextPreview: contextPreview ?? prev.contextPreview,
        storageMode: storageMode ?? prev.storageMode,
        selectedNoteId: nextSelected,
        loading: false,
        error: null,
      };
    });
  },

  loadVault: async () => {
    set({ loading: true, error: null });
    try {
      const res = await fetch('/api/vault', { cache: 'no-store' });
      if (!res.ok) throw new Error('Falha ao carregar o Vault');
      const data = await res.json();
      get().applyServerPayload(data);
    } catch (err) {
      set({
        loading: false,
        error: err instanceof Error ? err.message : 'Erro desconhecido',
      });
    }
  },

  selectNote: (idOrSlug, flyTo = true) => {
    if (!idOrSlug) {
      set({ selectedNoteId: null });
      return;
    }
    const { notes, flyToSeq } = get();
    const found = notes.find(
      (n) =>
        n.id === idOrSlug ||
        n.slug === idOrSlug ||
        n.slug === slugify(idOrSlug) ||
        n.title.toLowerCase() === idOrSlug.toLowerCase()
    );
    if (!found) return;
    set({
      selectedNoteId: found.id,
      cameraTarget: flyTo ? found.visual.coords : get().cameraTarget,
      flyToSeq: flyTo ? flyToSeq + 1 : flyToSeq,
    });
  },

  setHoveredNoteId: (id) => set({ hoveredNoteId: id }),

  resetCamera: () =>
    set((s) => ({
      cameraTarget: { x: 0, y: 0, z: 0 },
      flyToSeq: s.flyToSeq + 1,
    })),

  setViewMode: (viewMode) => set({ viewMode }),
  setStageFilter: (stageFilter) => set({ stageFilter }),
  setSearchQuery: (searchQuery) => set({ searchQuery }),
  toggleLeftSidebar: () => set((s) => ({ leftSidebarOpen: !s.leftSidebarOpen })),
  toggleRightSidebar: () => set((s) => ({ rightSidebarOpen: !s.rightSidebarOpen })),
  toggleBloom: () => set((s) => ({ bloomEnabled: !s.bloomEnabled })),

  setModal: (modal, open) => {
    if (modal === 'command') set({ commandOpen: open });
    if (modal === 'ingest') set({ ingestModalOpen: open });
    if (modal === 'research') set({ researchModalOpen: open });
    if (modal === 'mcp') set({ mcpModalOpen: open });
    if (modal === 'architecture') set({ architectureModalOpen: open });
  },

  saveNote: async (input) => {
    set({ saving: true });
    try {
      const res = await fetch('/api/vault', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });
      if (!res.ok) throw new Error('Falha ao salvar nota');
      const data = await res.json();
      get().applyServerPayload(data);
      set({
        saving: false,
        selectedNoteId: data.note?.id ?? get().selectedNoteId,
        cameraTarget: data.note?.visual?.coords ?? get().cameraTarget,
        flyToSeq: get().flyToSeq + 1,
      });
      return data.note ?? null;
    } catch (err) {
      set({ saving: false, error: err instanceof Error ? err.message : 'Erro ao salvar' });
      return null;
    }
  },

  promoteNote: async (idOrSlug, targetStage) => {
    set({ saving: true });
    try {
      const res = await fetch(`/api/notes/${encodeURIComponent(idOrSlug)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ promoteTo: targetStage, agentName: 'Curador Humano' }),
      });
      if (!res.ok) throw new Error('Falha ao promover estágio');
      const data = await res.json();
      get().applyServerPayload(data);
      set({
        saving: false,
        cameraTarget: data.note?.visual?.coords ?? get().cameraTarget,
        flyToSeq: get().flyToSeq + 1,
      });
      return data.note ?? null;
    } catch (err) {
      set({ saving: false, error: err instanceof Error ? err.message : 'Erro ao promover' });
      return null;
    }
  },

  deleteNote: async (idOrSlug) => {
    set({ saving: true });
    try {
      const res = await fetch(`/api/notes/${encodeURIComponent(idOrSlug)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Falha ao remover nota');
      const data = await res.json();
      get().applyServerPayload(data);
      set({ saving: false });
    } catch (err) {
      set({ saving: false, error: err instanceof Error ? err.message : 'Erro ao remover' });
    }
  },

  switchFocus: async (focusIdOrSlug) => {
    try {
      const res = await fetch('/api/focus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ focusIdOrSlug }),
      });
      if (!res.ok) throw new Error('Falha ao alternar foco');
      const data = await res.json();
      get().applyServerPayload(data);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Erro ao alternar foco' });
    }
  },

  createFocus: async (createFocus) => {
    try {
      const res = await fetch('/api/focus', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ createFocus }),
      });
      if (!res.ok) throw new Error('Falha ao criar foco');
      const data = await res.json();
      get().applyServerPayload(data);
    } catch (err) {
      set({ error: err instanceof Error ? err.message : 'Erro ao criar foco' });
    }
  },
}));
