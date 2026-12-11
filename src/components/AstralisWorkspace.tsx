'use client';

import {
  BookOpen,
  Bot,
  Crosshair,
  Download,
  FileCode2,
  Globe,
  Orbit,
  PanelLeft,
  PanelRight,
  Plus,
  Search,
  Sparkles,
  SplitSquareHorizontal,
} from 'lucide-react';
import { motion } from 'motion/react';
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { Group, Panel, Separator } from 'react-resizable-panels';
import { useVaultStore, type WorkspaceViewMode } from '@/store/use-vault-store';
import { ArchitectureModal } from './modals/ArchitectureModal';
import { CommandPalette } from './modals/CommandPalette';
import { GatekeeperModal } from './modals/GatekeeperModal';
import { McpConnectModal } from './modals/McpConnectModal';
import { ResearcherModal } from './modals/ResearcherModal';
import { ObsidianEditor } from './obsidian/ObsidianEditor';
import { ObsidianSidebarLeft } from './obsidian/ObsidianSidebarLeft';
import { ObsidianSidebarRight } from './obsidian/ObsidianSidebarRight';

const UniverseCanvas = dynamic(() => import('./universe/UniverseCanvas'), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center bg-[#04060a] text-xs font-mono text-slate-400">
      Inicializando motor WebGL 3D...
    </div>
  ),
});

export function AstralisWorkspace() {
  const loadVault = useVaultStore((s) => s.loadVault);
  const loading = useVaultStore((s) => s.loading);
  const notes = useVaultStore((s) => s.notes);
  const focusProfiles = useVaultStore((s) => s.focusProfiles);
  const viewMode = useVaultStore((s) => s.viewMode);
  const leftSidebarOpen = useVaultStore((s) => s.leftSidebarOpen);
  const rightSidebarOpen = useVaultStore((s) => s.rightSidebarOpen);
  const contextPreview = useVaultStore((s) => s.contextPreview);
  const storageMode = useVaultStore((s) => s.storageMode);

  const setViewMode = useVaultStore((s) => s.setViewMode);
  const toggleLeftSidebar = useVaultStore((s) => s.toggleLeftSidebar);
  const toggleRightSidebar = useVaultStore((s) => s.toggleRightSidebar);
  const switchFocus = useVaultStore((s) => s.switchFocus);
  const createFocus = useVaultStore((s) => s.createFocus);
  const setModal = useVaultStore((s) => s.setModal);

  const [focusMenuOpen, setFocusMenuOpen] = useState(false);
  const [newFocusName, setNewFocusName] = useState('');

  useEffect(() => {
    loadVault();
  }, [loadVault]);

  const activeFocus = focusProfiles.find((f) => f.isActive) ?? focusProfiles[0];
  const blackHolesCount = notes.filter((n) => n.stage === '00_Inbox_Cru').length;

  const handleCreateFocus = async () => {
    if (!newFocusName.trim()) return;
    await createFocus({
      name: newFocusName.trim(),
      nichoFilter: [],
      tagFilter: [newFocusName.trim().toLowerCase()],
      accentColor: '#38bdf8',
    });
    setNewFocusName('');
    setFocusMenuOpen(false);
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#07090d] text-slate-100">
      {/* Top Obsidian + Telemetry Header */}
      <header className="relative z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b border-white/[0.08] bg-[#0a0d14] px-3">
        {/* Left: Brand & Sidebars */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleLeftSidebar}
            title="Alternar Explorador"
            className={`rounded-lg border p-1.5 transition ${
              leftSidebarOpen
                ? 'border-sky-400/35 bg-sky-500/10 text-sky-300'
                : 'border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <PanelLeft className="h-4 w-4" />
          </button>

          <div className="flex items-center gap-2 pr-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-sky-400/30 bg-sky-500/10">
              <Orbit className="h-4 w-4 text-sky-400" />
            </div>
            <div className="leading-none">
              <span className="block text-xs font-bold tracking-widest text-white">
                ASTRALIS
              </span>
              <span className="block text-[9px] font-mono text-slate-500">
                PKM · {notes.length} ASTROS · {storageMode}
              </span>
            </div>
          </div>

          {/* Active Focus Switcher */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFocusMenuOpen((v) => !v)}
              className="flex items-center gap-2 rounded-lg border border-sky-400/30 bg-[#0f1622] px-2.5 py-1.5 text-xs transition hover:border-sky-400/60"
            >
              <Crosshair
                className="h-3.5 w-3.5"
                style={{ color: activeFocus?.accentColor ?? '#38bdf8' }}
              />
              <span className="hidden text-[10px] font-mono uppercase text-slate-400 sm:inline">
                Foco:
              </span>
              <span className="max-w-[150px] truncate font-medium text-sky-100">
                {activeFocus?.name ?? 'Geral'}
              </span>
              {contextPreview && (
                <span className="hidden rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300 md:inline">
                  -{contextPreview.savingsPercent}% tokens
                </span>
              )}
            </button>

            {focusMenuOpen && (
              <div className="absolute left-0 top-11 z-50 w-72 rounded-xl border border-white/15 bg-[#0c1017] p-2.5 shadow-2xl">
                <p className="px-2 pb-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Chave de Foco Ativo (RAG Cirúrgico)
                </p>
                <div className="space-y-1">
                  {focusProfiles.map((fp) => (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => {
                        switchFocus(fp.id);
                        setFocusMenuOpen(false);
                      }}
                      className={`flex w-full items-start justify-between rounded-lg px-2.5 py-2 text-left text-xs transition ${
                        fp.isActive
                          ? 'bg-sky-500/15 text-white ring-1 ring-sky-400/40'
                          : 'text-slate-300 hover:bg-white/[0.05]'
                      }`}
                    >
                      <div>
                        <span className="block font-medium">{fp.name}</span>
                        <span className="block text-[10px] text-slate-400">
                          {fp.description || fp.nichoFilter.join(', ')}
                        </span>
                      </div>
                      {fp.isActive && (
                        <span className="ml-2 rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                          ATIVO
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <div className="mt-2 flex gap-1.5 border-t border-white/[0.08] pt-2">
                  <input
                    type="text"
                    value={newFocusName}
                    onChange={(e) => setNewFocusName(e.target.value)}
                    placeholder="Novo foco (ex: Rust)..."
                    className="flex-1 rounded-lg border border-white/10 bg-[#070a0f] px-2 py-1 text-xs text-white focus:border-sky-400/50 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCreateFocus}
                    className="rounded-lg border border-sky-400/40 bg-sky-500/20 px-2 py-1 text-xs text-sky-200 hover:bg-sky-500/30"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Center: View Mode Switcher */}
        <div className="hidden shrink-0 items-center rounded-lg border border-white/10 bg-[#070a0f] p-0.5 text-[11px] lg:flex">
          {(
            [
              { id: 'split', label: 'Obsidian + 3D', icon: SplitSquareHorizontal },
              { id: 'universe', label: 'Universo 3D', icon: Orbit },
              { id: 'editor', label: 'Editor', icon: FileCode2 },
            ] as Array<{ id: WorkspaceViewMode; label: string; icon: typeof Orbit }>
          ).map((mode) => {
            const Icon = mode.icon;
            const active = viewMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => setViewMode(mode.id)}
                className={`flex items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 py-1 transition ${
                  active ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                {mode.label}
              </button>
            );
          })}
        </div>

        {/* Right: Actions & Skills */}
        <div className="flex shrink-0 items-center gap-1.5">
          {blackHolesCount > 0 && (
            <span className="hidden items-center gap-1 whitespace-nowrap rounded-full border border-orange-500/30 bg-orange-500/10 px-2 py-0.5 font-mono text-[10px] text-orange-200 2xl:flex">
              ● {blackHolesCount} Buracos Negros
            </span>
          )}

          <button
            type="button"
            onClick={() => setModal('ingest', true)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-400/35 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-medium text-amber-200 transition hover:bg-amber-500/25"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Gatekeeper</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('research', true)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 transition hover:bg-sky-500/25"
          >
            <Globe className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Pesquisar</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('mcp', true)}
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-medium text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <Bot className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden md:inline">MCP</span>
          </button>

          <button
            type="button"
            onClick={() => setModal('command', true)}
            title="Paleta de Comandos (Ctrl+K)"
            className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] text-slate-300 hover:border-white/25 hover:text-white"
          >
            <Search className="h-3.5 w-3.5 shrink-0" />
            <kbd className="hidden font-mono text-[9px] text-slate-400 md:inline">⌘K</kbd>
          </button>

          <button
            type="button"
            onClick={() => setModal('architecture', true)}
            title="Arquitetura & Repositórios Open Source"
            className="hidden rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-slate-300 hover:text-white sm:inline-flex"
          >
            <BookOpen className="h-4 w-4" />
          </button>

          <a
            href="/api/export"
            title="Exportar Vault Obsidian (.ZIP)"
            className="hidden rounded-lg border border-white/10 bg-white/[0.03] p-1.5 text-slate-300 hover:text-white sm:inline-flex"
          >
            <Download className="h-4 w-4" />
          </a>

          <button
            type="button"
            onClick={toggleRightSidebar}
            title="Alternar Inspetor & Contexto"
            className={`rounded-lg border p-1.5 transition ${
              rightSidebarOpen
                ? 'border-sky-400/35 bg-sky-500/10 text-sky-300'
                : 'border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <PanelRight className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Main Resizable Obsidian Workspace */}
      <main className="relative flex-1 overflow-hidden">
        {loading ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex h-full items-center justify-center bg-[#07090d] text-xs font-mono text-slate-400"
          >
            Sincronizando Universo de Conhecimento...
          </motion.div>
        ) : (
          <Group orientation="horizontal" className="h-full w-full">
            {leftSidebarOpen && (
              <>
                <Panel defaultSize="20%" minSize="14%" maxSize="34%">
                  <ObsidianSidebarLeft />
                </Panel>
                <Separator className="w-[3px]" />
              </>
            )}

            <Panel minSize="30%">
              {viewMode === 'universe' ? (
                <UniverseCanvas />
              ) : viewMode === 'editor' ? (
                <ObsidianEditor />
              ) : (
                <Group orientation="vertical" className="h-full w-full">
                  <Panel defaultSize="54%" minSize="25%">
                    <UniverseCanvas />
                  </Panel>
                  <Separator className="h-[3px]" />
                  <Panel defaultSize="46%" minSize="22%">
                    <ObsidianEditor />
                  </Panel>
                </Group>
              )}
            </Panel>

            {rightSidebarOpen && (
              <>
                <Separator className="w-[3px]" />
                <Panel defaultSize="23%" minSize="16%" maxSize="36%">
                  <ObsidianSidebarRight />
                </Panel>
              </>
            )}
          </Group>
        )}
      </main>

      {/* Modals */}
      <CommandPalette />
      <GatekeeperModal />
      <ResearcherModal />
      <McpConnectModal />
      <ArchitectureModal />
    </div>
  );
}
