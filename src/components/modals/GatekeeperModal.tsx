'use client';

import { CheckCircle2, GitMerge, ShieldCheck, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import type { GatekeeperDecision, KnowledgeStage } from '@/lib/types';
import { useVaultStore } from '@/store/use-vault-store';

export function GatekeeperModal() {
  const open = useVaultStore((s) => s.ingestModalOpen);
  const setModal = useVaultStore((s) => s.setModal);
  const applyServerPayload = useVaultStore((s) => s.applyServerPayload);
  const selectNote = useVaultStore((s) => s.selectNote);

  const [rawContent, setRawContent] = useState('');
  const [sourceAgent, setSourceAgent] = useState('Antigravity Chat');
  const [sourceUrl, setSourceUrl] = useState('');
  const [forceStage, setForceStage] = useState<'' | KnowledgeStage>('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    decision: GatekeeperDecision;
    engine: string;
    persisted: boolean;
    noteId?: string;
  } | null>(null);

  if (!open) return null;

  const runTriage = async (dryRun: boolean) => {
    if (rawContent.trim().length < 10) {
      setError('Cole pelo menos 10 caracteres de nota, brainstorm ou log.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/ingest', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rawContent,
          sourceAgent,
          sourceUrl: sourceUrl.trim() || null,
          forceStage: forceStage || undefined,
          dryRun,
        }),
      });
      const text = await res.text();
      let data: {
        error?: string;
        state?: Parameters<typeof applyServerPayload>[0]['state'];
        contextPreview?: Parameters<typeof applyServerPayload>[0]['contextPreview'];
        decision?: GatekeeperDecision;
        engine?: string;
        persisted?: boolean;
        note?: { id: string };
      } = {};
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 140)}`);
      }
      if (!res.ok) throw new Error(data.error || 'Erro no Gatekeeper');

      if (data.state) {
        applyServerPayload({ state: data.state, contextPreview: data.contextPreview });
      }
      if (data.decision) {
        setResult({
          decision: data.decision,
          engine: data.engine ?? 'gatekeeper',
          persisted: Boolean(data.persisted),
          noteId: data.note?.id,
        });
      }

      if (data.persisted && data.note?.id) {
        selectNote(data.note.id, true);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro desconhecido');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={() => setModal('ingest', false)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0c1017] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Agente Filtro Gatekeeper (Triagem & Anti-Duplicidade)
              </h2>
              <p className="text-[11px] text-slate-400">
                Classifica taxonomia, evita duplicatas por hash/vetor e decide entre Buraco Negro ou Merge.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('ingest', false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[10px] font-mono uppercase text-slate-400">
                Agente / Origem
              </label>
              <input
                type="text"
                value={sourceAgent}
                onChange={(e) => setSourceAgent(e.target.value)}
                className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-2.5 py-1.5 text-xs text-white focus:border-sky-400/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-mono uppercase text-slate-400">
                Fonte URL (opcional)
              </label>
              <input
                type="text"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-2.5 py-1.5 text-xs text-white focus:border-sky-400/50 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[10px] font-mono uppercase text-slate-400">
                Estágio (Auto / Manual)
              </label>
              <select
                value={forceStage}
                onChange={(e) => setForceStage(e.target.value as '' | KnowledgeStage)}
                className="w-full rounded-lg border border-white/10 bg-[#070a0f] px-2.5 py-1.5 text-xs text-white focus:border-sky-400/50 focus:outline-none"
              >
                <option value="">Automático (Gatekeeper)</option>
                <option value="00_Inbox_Cru">00_Inbox_Cru (Buraco Negro)</option>
                <option value="01_Em_Estudo">01_Em_Estudo (Formação)</option>
                <option value="02_Vault_Validado">02_Vault_Validado (Verdade)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[10px] font-mono uppercase text-slate-400">
              Conteúdo Bruto (Conversa, Nota, Prompt ou Trecho Técnico)
            </label>
            <textarea
              rows={6}
              value={rawContent}
              onChange={(e) => setRawContent(e.target.value)}
              placeholder="Cole aqui qualquer trecho de conversa com o Antigravity, ideia solta ou resumo técnico..."
              className="w-full rounded-xl border border-white/10 bg-[#070a0f] p-3 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {result && (
            <div className="rounded-xl border border-sky-400/30 bg-[#070a0f] p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-sky-300">
                  {result.decision.action === 'MERGE_ENRICH' ? (
                    <GitMerge className="h-4 w-4 text-amber-400" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  )}
                  Decisão: {result.decision.action} · {result.decision.recommendedStage}
                </span>
                <span className="font-mono text-[10px] text-slate-400">
                  Engine: {result.engine} · Similaridade: {Math.round(result.decision.similarityScore * 100)}%
                </span>
              </div>
              <p className="mt-1.5 text-slate-300">{result.decision.reasoning}</p>
              <div className="mt-2 flex flex-wrap gap-1.5 font-mono text-[10px]">
                <span className="rounded bg-white/5 px-2 py-0.5 text-sky-300">
                  {result.decision.nicho} &gt; {result.decision.assunto} &gt; {result.decision.subtema}
                </span>
                {result.decision.tags.map((t) => (
                  <span key={t} className="rounded bg-white/5 px-1.5 py-0.5 text-slate-400">
                    #{t}
                  </span>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => runTriage(true)}
              className="rounded-lg border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/[0.08] disabled:opacity-50"
            >
              Simular Triagem (Dry-Run)
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => runTriage(false)}
              className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {busy ? 'Processando...' : 'Filtrar & Salvar no Universo'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
