'use client';

import { Globe, Link2, Search, Sparkles, X } from 'lucide-react';
import { useState } from 'react';
import type { GatekeeperDecision } from '@/lib/types';
import { useVaultStore } from '@/store/use-vault-store';

export function ResearcherModal() {
  const open = useVaultStore((s) => s.researchModalOpen);
  const setModal = useVaultStore((s) => s.setModal);
  const applyServerPayload = useVaultStore((s) => s.applyServerPayload);
  const selectNote = useVaultStore((s) => s.selectNote);

  const [mode, setMode] = useState<'url' | 'query'>('url');
  const [url, setUrl] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [response, setResponse] = useState<{
    title: string;
    sourceUrl: string;
    provider: string;
    markdown: string;
    decision?: GatekeeperDecision;
    ingested: boolean;
  } | null>(null);

  if (!open) return null;

  const runResearch = async () => {
    const payload = mode === 'url' ? { url } : { query };
    if (mode === 'url' && !url.trim()) {
      setError('Informe uma URL válida (ex: https://github.com/pmndrs/react-three-fiber).');
      return;
    }
    if (mode === 'query' && !query.trim()) {
      setError('Informe um tema para pesquisar gratuitamente.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...payload, autoIngest: true }),
      });
      const text = await res.text();
      let data: {
        error?: string;
        state?: Parameters<typeof applyServerPayload>[0]['state'];
        contextPreview?: Parameters<typeof applyServerPayload>[0]['contextPreview'];
        note?: { id: string };
        research?: {
          title: string;
          sourceUrl: string;
          provider: string;
          markdown: string;
        };
        decision?: GatekeeperDecision;
        ingested?: boolean;
      } = {};
      try {
        data = JSON.parse(text);
      } catch {
        throw new Error(`HTTP ${res.status}: ${text.slice(0, 140)}`);
      }
      if (!res.ok) throw new Error(data.error || 'Erro ao pesquisar na web');

      if (data.state) {
        applyServerPayload({ state: data.state, contextPreview: data.contextPreview });
      }
      if (data.note?.id) {
        selectNote(data.note.id, true);
      }

      if (data.research) {
        setResponse({
          title: data.research.title,
          sourceUrl: data.research.sourceUrl,
          provider: data.research.provider,
          markdown: data.research.markdown,
          decision: data.decision,
          ingested: Boolean(data.ingested),
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro na pesquisa');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={() => setModal('research', false)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0c1017] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Agente Pesquisador Web (Custo Zero)
              </h2>
              <p className="text-[11px] text-slate-400">
                Extrai páginas/documentações via Jina Reader + Cheerio/Turndown e envia direto ao Gatekeeper.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('research', false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setMode('url')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium transition ${
                mode === 'url'
                  ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                  : 'border-white/10 bg-[#070a0f] text-slate-400'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              Ler URL / Documentação
            </button>
            <button
              type="button"
              onClick={() => setMode('query')}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-medium transition ${
                mode === 'query'
                  ? 'border-sky-400/50 bg-sky-500/15 text-sky-200'
                  : 'border-white/10 bg-[#070a0f] text-slate-400'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              Pesquisar Tema Aberto
            </button>
          </div>

          {mode === 'url' ? (
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://modelcontextprotocol.io/introduction"
              className="w-full rounded-xl border border-white/10 bg-[#070a0f] px-3 py-2.5 text-xs text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
            />
          ) : (
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ex: Retrieval-Augmented Generation ou WebGL Shaders"
              className="w-full rounded-xl border border-white/10 bg-[#070a0f] px-3 py-2.5 text-xs text-white placeholder:text-slate-600 focus:border-sky-400/50 focus:outline-none"
            />
          )}

          {error && (
            <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
              {error}
            </div>
          )}

          {response && (
            <div className="rounded-xl border border-emerald-400/25 bg-[#070a0f] p-3 text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-emerald-300">{response.title}</span>
                <span className="font-mono text-[10px] text-slate-400">
                  via {response.provider}
                </span>
              </div>
              {response.decision && (
                <p className="text-[11px] text-sky-200">
                  Gatekeeper: <strong>{response.decision.action}</strong> →{' '}
                  <span className="font-mono">{response.decision.recommendedStage}</span> (
                  {response.decision.nicho} / {response.decision.assunto})
                </p>
              )}
              <pre className="max-h-40 overflow-y-auto rounded-lg border border-white/[0.06] bg-[#040609] p-2 font-mono text-[10px] text-slate-400">
                {response.markdown.slice(0, 1800)}
              </pre>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={runResearch}
              className="flex items-center gap-1.5 rounded-lg border border-sky-400/40 bg-sky-500/20 px-4 py-2 text-xs font-semibold text-sky-100 hover:bg-sky-500/30 disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {busy ? 'Extraindo & Filtrando...' : 'Extrair e Enviar ao Gatekeeper'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
