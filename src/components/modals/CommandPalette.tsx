'use client';

import { Command } from 'cmdk';
import {
  BookOpen,
  Bot,
  Crosshair,
  Download,
  Globe,
  Orbit,
  Search,
  Sparkles,
  SplitSquareHorizontal,
} from 'lucide-react';
import { useEffect } from 'react';
import { useVaultStore } from '@/store/use-vault-store';

export function CommandPalette() {
  const commandOpen = useVaultStore((s) => s.commandOpen);
  const notes = useVaultStore((s) => s.notes);
  const focusProfiles = useVaultStore((s) => s.focusProfiles);

  const setModal = useVaultStore((s) => s.setModal);
  const selectNote = useVaultStore((s) => s.selectNote);
  const switchFocus = useVaultStore((s) => s.switchFocus);
  const setViewMode = useVaultStore((s) => s.setViewMode);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setModal('command', !useVaultStore.getState().commandOpen);
      }
      if (e.key === 'Escape') {
        setModal('command', false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setModal]);

  if (!commandOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/70 pt-20 backdrop-blur-sm px-4"
      onClick={() => setModal('command', false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-[#0c1017] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="text-slate-200">
          <div className="flex items-center border-b border-white/[0.08] px-3.5">
            <Search className="mr-2.5 h-4 w-4 text-slate-400" />
            <Command.Input
              autoFocus
              placeholder="Navegar notas, trocar Foco Ativo, acionar Gatekeeper ou Pesquisa Web..."
              className="w-full bg-transparent py-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
            <kbd className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-96 overflow-y-auto p-2 space-y-2">
            <Command.Empty className="py-8 text-center text-xs text-slate-500">
              Nenhum comando ou astro encontrado.
            </Command.Empty>

            <Command.Group heading="Ações & Skills" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-2 py-1">
              <Command.Item
                onSelect={() => {
                  setModal('command', false);
                  setModal('ingest', true);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
              >
                <Sparkles className="h-4 w-4 text-amber-400" />
                Ingerir Conhecimento via Filtro Gatekeeper
              </Command.Item>

              <Command.Item
                onSelect={() => {
                  setModal('command', false);
                  setModal('research', true);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
              >
                <Globe className="h-4 w-4 text-sky-400" />
                Acionar Agente Pesquisador Web (Gratuito)
              </Command.Item>

              <Command.Item
                onSelect={() => {
                  setModal('command', false);
                  setModal('mcp', true);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
              >
                <Bot className="h-4 w-4 text-emerald-400" />
                Conectar Antigravity / IAs Externas (API & MCP)
              </Command.Item>

              <Command.Item
                onSelect={() => {
                  setModal('command', false);
                  setModal('architecture', true);
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
              >
                <BookOpen className="h-4 w-4 text-sky-300" />
                Ver Prompt Aprimorado & Arquitetura 5 Pilares
              </Command.Item>

              <Command.Item
                onSelect={() => {
                  setModal('command', false);
                  setViewMode('split');
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
              >
                <SplitSquareHorizontal className="h-4 w-4 text-slate-300" />
                Layout Dividido: Universo 3D + Obsidian Editor
              </Command.Item>

              <Command.Item
                onSelect={() => {
                  setModal('command', false);
                  window.location.href = '/api/export';
                }}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
              >
                <Download className="h-4 w-4 text-slate-300" />
                Exportar Vault Obsidian (.ZIP Markdown + YAML)
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Trocar Foco Ativo" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-2 py-1">
              {focusProfiles.map((fp) => (
                <Command.Item
                  key={fp.id}
                  onSelect={() => {
                    switchFocus(fp.id);
                    setModal('command', false);
                  }}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
                >
                  <span className="flex items-center gap-2">
                    <Crosshair className="h-3.5 w-3.5" style={{ color: fp.accentColor }} />
                    {fp.name}
                  </span>
                  {fp.isActive && (
                    <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">
                      ATIVO
                    </span>
                  )}
                </Command.Item>
              ))}
            </Command.Group>

            <Command.Group heading="Voar até Astro / Nota" className="text-[10px] font-mono uppercase tracking-wider text-slate-500 px-2 py-1">
              {notes.map((n) => (
                <Command.Item
                  key={n.id}
                  value={`${n.title} ${n.nicho} ${n.assunto} ${n.tags.join(' ')}`}
                  onSelect={() => {
                    selectNote(n.id, true);
                    setModal('command', false);
                  }}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-2.5 py-2 text-xs text-slate-200 aria-selected:bg-sky-500/20 aria-selected:text-white"
                >
                  <span className="flex items-center gap-2 truncate">
                    <Orbit className="h-3.5 w-3.5 shrink-0 text-sky-400" />
                    <span className="truncate">{n.title}</span>
                  </span>
                  <span className="ml-2 shrink-0 font-mono text-[10px] text-slate-400">
                    {n.stage}
                  </span>
                </Command.Item>
              ))}
            </Command.Group>
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
