'use client';

import {
  ChevronDown,
  ChevronRight,
  CircleDot,
  FolderTree,
  Orbit,
  Plus,
  Search,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { noteMatchesFocus } from '@/lib/search';
import type { KnowledgeStage, VaultNote } from '@/lib/types';
import { useVaultStore } from '@/store/use-vault-store';

const STAGE_BADGE: Record<KnowledgeStage, { label: string; dotClass: string }> = {
  '00_Inbox_Cru': {
    label: '00 Cru',
    dotClass: 'bg-black ring-2 ring-orange-500',
  },
  '01_Em_Estudo': {
    label: '01 Estudo',
    dotClass: 'bg-orange-400',
  },
  '02_Vault_Validado': {
    label: '02 Vault',
    dotClass: 'bg-emerald-400 ring-2 ring-sky-400/40',
  },
};

export function ObsidianSidebarLeft() {
  const notes = useVaultStore((s) => s.notes);
  const focusProfiles = useVaultStore((s) => s.focusProfiles);
  const selectedNoteId = useVaultStore((s) => s.selectedNoteId);
  const stageFilter = useVaultStore((s) => s.stageFilter);
  const searchQuery = useVaultStore((s) => s.searchQuery);

  const selectNote = useVaultStore((s) => s.selectNote);
  const setStageFilter = useVaultStore((s) => s.setStageFilter);
  const setSearchQuery = useVaultStore((s) => s.setSearchQuery);
  const saveNote = useVaultStore((s) => s.saveNote);

  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  const activeFocus = useMemo(
    () => focusProfiles.find((f) => f.isActive) ?? null,
    [focusProfiles]
  );

  const counts = useMemo(() => {
    return {
      ALL: notes.length,
      '00_Inbox_Cru': notes.filter((n) => n.stage === '00_Inbox_Cru').length,
      '01_Em_Estudo': notes.filter((n) => n.stage === '01_Em_Estudo').length,
      '02_Vault_Validado': notes.filter((n) => n.stage === '02_Vault_Validado').length,
    };
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return notes.filter((n) => {
      if (stageFilter !== 'ALL' && n.stage !== stageFilter) return false;
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.nicho.toLowerCase().includes(q) ||
        n.assunto.toLowerCase().includes(q) ||
        n.tags.some((t) => t.toLowerCase().includes(q))
      );
    });
  }, [notes, stageFilter, searchQuery]);

  // Group by Nicho (Galaxy) > Assunto (Star)
  const hierarchy = useMemo(() => {
    const nichoMap = new Map<string, Map<string, VaultNote[]>>();
    for (const note of filteredNotes) {
      if (!nichoMap.has(note.nicho)) {
        nichoMap.set(note.nicho, new Map());
      }
      const assuntoMap = nichoMap.get(note.nicho)!;
      if (!assuntoMap.has(note.assunto)) {
        assuntoMap.set(note.assunto, []);
      }
      assuntoMap.get(note.assunto)!.push(note);
    }
    return Array.from(nichoMap.entries()).map(([nicho, assuntoMap]) => ({
      nicho,
      assuntos: Array.from(assuntoMap.entries()).map(([assunto, items]) => ({
        assunto,
        items,
      })),
    }));
  }, [filteredNotes]);

  const toggleGroup = (key: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleCreateQuickNote = async () => {
    await saveNote({
      title: `Nova Ideia ${new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`,
      summary: 'Captura rápida criada diretamente no explorador Obsidian.',
      contentMd: `# Nova Ideia\n\nEscreva seu rascunho aqui ou conecte usando [[Protocolo Gatekeeper e Anti-Duplicidade]].`,
      nicho: activeFocus?.nichoFilter[0] || 'Arquitetura & Produto',
      assunto: 'Capturas Rápidas',
      subtema: 'Brainstorm',
      stage: '00_Inbox_Cru',
      tags: ['rascunho', 'inbox'],
    });
  };

  return (
    <aside className="flex h-full flex-col bg-[#0b0f16] text-slate-200 select-none">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-white/[0.07] px-3 py-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-slate-200">
          <FolderTree className="h-3.5 w-3.5 text-sky-400" />
          <span>EXPLORADOR CÓSMICO</span>
        </div>
        <button
          type="button"
          onClick={handleCreateQuickNote}
          title="Criar rascunho em 00_Inbox_Cru"
          className="flex items-center gap-1 rounded-md border border-white/10 bg-white/[0.04] px-2 py-1 text-[11px] font-medium text-slate-200 transition hover:border-sky-400/50 hover:bg-sky-500/10 hover:text-sky-200"
        >
          <Plus className="h-3 w-3" />
          Nota
        </button>
      </div>

      {/* Search */}
      <div className="p-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filtrar galáxias, tags..."
            className="w-full rounded-lg border border-white/[0.08] bg-[#070a0f] py-1.5 pl-8 pr-2.5 text-xs text-slate-200 placeholder:text-slate-500 focus:border-sky-400/50 focus:outline-none"
          />
        </div>

        {/* Lifecycle Filter Pills */}
        <div className="mt-2 grid grid-cols-2 gap-1">
          {(
            [
              { id: 'ALL', label: 'Todos', count: counts.ALL },
              { id: '00_Inbox_Cru', label: 'Buracos Negros', count: counts['00_Inbox_Cru'] },
              { id: '01_Em_Estudo', label: 'Em Estudo', count: counts['01_Em_Estudo'] },
              { id: '02_Vault_Validado', label: 'Vault (Verdade)', count: counts['02_Vault_Validado'] },
            ] as const
          ).map((tab) => {
            const active = stageFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStageFilter(tab.id)}
                className={`flex items-center justify-between rounded-md border px-2 py-1 text-[10px] font-medium transition ${
                  active
                    ? 'border-sky-400/40 bg-sky-500/15 text-sky-200'
                    : 'border-white/[0.06] bg-white/[0.02] text-slate-400 hover:bg-white/[0.05] hover:text-slate-200'
                }`}
              >
                <span className="truncate">{tab.label}</span>
                <span className="ml-1 font-mono text-[9px] opacity-80">{tab.count}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Tree */}
      <div className="flex-1 overflow-y-auto px-2 pb-4">
        {hierarchy.length === 0 ? (
          <div className="px-3 py-8 text-center text-xs text-slate-500">
            Nenhuma nota encontrada para o filtro atual.
          </div>
        ) : (
          hierarchy.map((gal) => {
            const galKey = `gal:${gal.nicho}`;
            const galCollapsed = collapsedGroups[galKey];
            return (
              <div key={gal.nicho} className="mb-2">
                <button
                  type="button"
                  onClick={() => toggleGroup(galKey)}
                  className="flex w-full items-center gap-1.5 rounded-md px-1.5 py-1 text-left text-[11px] font-semibold uppercase tracking-wider text-slate-300 hover:bg-white/[0.04]"
                >
                  {galCollapsed ? (
                    <ChevronRight className="h-3.5 w-3.5 text-slate-500" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                  )}
                  <Orbit className="h-3.5 w-3.5 text-sky-400" />
                  <span className="truncate">{gal.nicho}</span>
                </button>

                {!galCollapsed && (
                  <div className="ml-2.5 mt-0.5 border-l border-white/[0.07] pl-2">
                    {gal.assuntos.map((star) => {
                      const starKey = `star:${gal.nicho}:${star.assunto}`;
                      const starCollapsed = collapsedGroups[starKey];
                      return (
                        <div key={star.assunto} className="mb-1">
                          <button
                            type="button"
                            onClick={() => toggleGroup(starKey)}
                            className="flex w-full items-center gap-1.5 rounded px-1.5 py-1 text-left text-[11px] font-medium text-amber-200/85 hover:bg-white/[0.04]"
                          >
                            {starCollapsed ? (
                              <ChevronRight className="h-3 w-3 text-slate-500" />
                            ) : (
                              <ChevronDown className="h-3 w-3 text-slate-500" />
                            )}
                            <Sparkles className="h-3 w-3 text-amber-400" />
                            <span className="truncate">{star.assunto}</span>
                          </button>

                          {!starCollapsed && (
                            <div className="ml-2 mt-0.5 space-y-0.5">
                              {star.items.map((note) => {
                                const isSelected = note.id === selectedNoteId;
                                const inFocus = activeFocus
                                  ? noteMatchesFocus(note, activeFocus)
                                  : false;
                                const badge = STAGE_BADGE[note.stage];
                                return (
                                  <button
                                    key={note.id}
                                    type="button"
                                    onClick={() => selectNote(note.id, true)}
                                    className={`group flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-xs transition ${
                                      isSelected
                                        ? 'bg-sky-500/15 text-white ring-1 ring-sky-400/40'
                                        : 'text-slate-300 hover:bg-white/[0.04] hover:text-white'
                                    }`}
                                  >
                                    <span
                                      className={`h-2 w-2 shrink-0 rounded-full ${badge.dotClass}`}
                                      title={note.stage}
                                    />
                                    <span className="flex-1 truncate">{note.title}</span>
                                    {inFocus && (
                                      <CircleDot
                                        className="h-3 w-3 shrink-0 text-sky-400"
                                        aria-label="No Foco Ativo"
                                      />
                                    )}
                                  </button>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
