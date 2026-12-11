'use client';

import {
  Activity,
  Bot,
  Check,
  Copy,
  Cpu,
  Link2,
  Network,
  Orbit,
  Sparkles,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { slugify } from '@/lib/cosmic-rng';
import { useVaultStore } from '@/store/use-vault-store';

export function ObsidianSidebarRight() {
  const notes = useVaultStore((s) => s.notes);
  const selectedNoteId = useVaultStore((s) => s.selectedNoteId);
  const contextPreview = useVaultStore((s) => s.contextPreview);
  const agentLogs = useVaultStore((s) => s.agentLogs);
  const revisions = useVaultStore((s) => s.revisions);
  const selectNote = useVaultStore((s) => s.selectNote);
  const setModal = useVaultStore((s) => s.setModal);

  const [tab, setTab] = useState<'inspector' | 'context'>('inspector');
  const [copiedXml, setCopiedXml] = useState(false);

  const note = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const backlinks = useMemo(() => {
    if (!note) return [];
    return notes.filter(
      (other) =>
        other.id !== note.id &&
        other.wikilinks.some(
          (w) => slugify(w) === note.slug || w.toLowerCase() === note.title.toLowerCase()
        )
    );
  }, [notes, note]);

  const noteRevisions = useMemo(() => {
    if (!note) return [];
    return revisions.filter((r) => r.noteId === note.id);
  }, [revisions, note]);

  const handleCopyContext = async () => {
    if (!contextPreview) return;
    await navigator.clipboard.writeText(contextPreview.formattedContextXml);
    setCopiedXml(true);
    setTimeout(() => setCopiedXml(false), 1800);
  };

  return (
    <aside className="flex h-full flex-col bg-[#0b0f16] text-slate-200">
      {/* Tabs */}
      <div className="flex border-b border-white/[0.07]">
        <button
          type="button"
          onClick={() => setTab('inspector')}
          className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider transition ${
            tab === 'inspector'
              ? 'border-b-2 border-sky-400 text-sky-200 bg-white/[0.03]'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          <Orbit className="h-3.5 w-3.5" />
          Inspetor
        </button>
        <button
          type="button"
          onClick={() => setTab('context')}
          className={`flex flex-1 items-center justify-center gap-1.5 py-2.5 text-[11px] font-semibold uppercase tracking-wider transition ${
            tab === 'context'
              ? 'border-b-2 border-sky-400 text-sky-200 bg-white/[0.03]'
              : 'text-slate-500 hover:text-slate-300'
          }`}
        >
          <Cpu className="h-3.5 w-3.5" />
          Contexto MCP
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
        {tab === 'inspector' ? (
          note ? (
            <>
              {/* Celestial Telemetry */}
              <section className="rounded-xl border border-white/[0.07] bg-[#070a0f] p-3">
                <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  <span>Telemetria Celestial</span>
                  <span className="text-sky-300">Seed #{note.visual.seed}</span>
                </div>
                <div className="mt-2.5 grid grid-cols-2 gap-2 text-[11px]">
                  <div className="rounded-lg bg-white/[0.03] p-2">
                    <span className="block text-[9px] uppercase text-slate-500">Astro</span>
                    <span className="font-mono text-slate-200">{note.visual.celestialType}</span>
                  </div>
                  <div className="rounded-lg bg-white/[0.03] p-2">
                    <span className="block text-[9px] uppercase text-slate-500">Confiança</span>
                    <span className="font-mono text-emerald-300">
                      {Math.round(note.confidence * 100)}%
                    </span>
                  </div>
                  <div className="col-span-2 rounded-lg bg-white/[0.03] p-2 font-mono text-[10px] text-slate-300">
                    X: {note.visual.coords.x} · Y: {note.visual.coords.y} · Z: {note.visual.coords.z}
                  </div>
                </div>
              </section>

              {/* Provenance */}
              <section className="rounded-xl border border-white/[0.07] bg-[#070a0f] p-3 text-xs">
                <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  Proveniência
                </span>
                <div className="mt-2 space-y-1.5 text-[11px]">
                  <div className="flex justify-between">
                    <span className="text-slate-500">Agente:</span>
                    <span className="font-mono text-slate-200">{note.sourceAgent}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">Versão:</span>
                    <span className="font-mono text-slate-200">v{note.version}</span>
                  </div>
                  {note.sourceUrl && (
                    <a
                      href={note.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="block truncate font-mono text-[10px] text-sky-400 hover:underline"
                    >
                      {note.sourceUrl}
                    </a>
                  )}
                </div>
              </section>

              {/* Backlinks */}
              <section className="rounded-xl border border-white/[0.07] bg-[#070a0f] p-3">
                <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                  <Network className="h-3 w-3 text-sky-400" />
                  <span>Backlinks Recebidos ({backlinks.length})</span>
                </div>
                <div className="mt-2 space-y-1.5">
                  {backlinks.length === 0 ? (
                    <p className="text-[11px] text-slate-500">
                      Nenhuma outra nota aponta para esta ainda.
                    </p>
                  ) : (
                    backlinks.map((bl) => (
                      <button
                        key={bl.id}
                        type="button"
                        onClick={() => selectNote(bl.id, true)}
                        className="flex w-full items-center gap-2 rounded-lg border border-white/[0.05] bg-white/[0.02] px-2.5 py-1.5 text-left text-[11px] text-slate-300 transition hover:border-sky-400/40 hover:text-white"
                      >
                        <Link2 className="h-3 w-3 shrink-0 text-sky-400" />
                        <span className="truncate">{bl.title}</span>
                      </button>
                    ))
                  )}
                </div>
              </section>

              {/* Revisions */}
              {noteRevisions.length > 0 && (
                <section className="rounded-xl border border-white/[0.07] bg-[#070a0f] p-3">
                  <span className="block text-[10px] font-mono uppercase tracking-wider text-slate-400">
                    Histórico de Merge ({noteRevisions.length})
                  </span>
                  <div className="mt-2 space-y-1.5">
                    {noteRevisions.map((rev) => (
                      <div
                        key={rev.id}
                        className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-2 text-[10px]"
                      >
                        <div className="flex justify-between font-mono text-slate-400">
                          <span>v{rev.version}</span>
                          <span>{rev.agentOrigin}</span>
                        </div>
                        <p className="mt-1 text-slate-300">{rev.changeReason}</p>
                      </div>
                    ))}
                  </div>
                </section>
              )}
            </>
          ) : (
            <p className="text-xs text-slate-500">Selecione uma nota para inspecionar.</p>
          )
        ) : (
          <>
            {/* Surgical Context Injection Preview */}
            {contextPreview && (
              <section className="rounded-xl border border-sky-400/25 bg-[#070a0f] p-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-sky-300">
                    <Sparkles className="h-3 w-3" />
                    Injeção Cirúrgica Ativa
                  </span>
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                    -{contextPreview.savingsPercent}% tokens
                  </span>
                </div>

                <p className="mt-1.5 text-[11px] text-slate-300">
                  Foco: <strong className="text-white">{contextPreview.focus?.name}</strong>
                </p>
                <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                  <div className="rounded bg-white/[0.03] p-1.5 text-slate-300">
                    Injetadas: {contextPreview.selectedNotes.length}/{contextPreview.validatedNotesCount} validadas
                  </div>
                  <div className="rounded bg-white/[0.03] p-1.5 text-sky-300">
                    {contextPreview.totalTokensUsed} tokens
                  </div>
                </div>

                <div className="mt-2.5 flex gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyContext}
                    className="flex flex-1 items-center justify-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] px-2 py-1.5 text-[11px] font-medium text-slate-200 transition hover:border-sky-400/40"
                  >
                    {copiedXml ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedXml ? 'Copiado XML' : 'Copiar Contexto'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setModal('mcp', true)}
                    className="flex items-center justify-center gap-1 rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1.5 text-[11px] font-medium text-sky-200 hover:bg-sky-500/25"
                  >
                    <Bot className="h-3 w-3" />
                    Conectar IA
                  </button>
                </div>

                <pre className="mt-2.5 max-h-44 overflow-auto rounded-lg border border-white/[0.06] bg-[#040609] p-2 font-mono text-[10px] text-slate-400">
                  {contextPreview.formattedContextXml}
                </pre>
              </section>
            )}

            {/* Agent Activity Feed */}
            <section className="rounded-xl border border-white/[0.07] bg-[#070a0f] p-3">
              <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-400">
                <Activity className="h-3 w-3 text-amber-400" />
                <span>Log de Agentes & Gatekeeper</span>
              </div>
              <div className="mt-2.5 space-y-2">
                {agentLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-white/[0.05] bg-white/[0.02] p-2 text-[11px]"
                  >
                    <div className="flex items-center justify-between font-mono text-[10px]">
                      <span className="text-sky-300">{log.agentName}</span>
                      <span className="text-slate-500">{log.action}</span>
                    </div>
                    <p className="mt-1 text-slate-300">{log.details}</p>
                  </div>
                ))}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
}
