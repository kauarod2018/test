'use client';

import { Bot, Check, Copy, Terminal, X } from 'lucide-react';
import { useState } from 'react';
import { useVaultStore } from '@/store/use-vault-store';

export function McpConnectModal() {
  const open = useVaultStore((s) => s.mcpModalOpen);
  const setModal = useVaultStore((s) => s.setModal);
  const contextPreview = useVaultStore((s) => s.contextPreview);

  const [copiedId, setCopiedId] = useState<string | null>(null);

  if (!open) return null;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://astralis-pkm.vercel.app';

  const mcpJson = JSON.stringify(
    {
      mcpServers: {
        'astralis-pkm': {
          url: `${origin}/api/mcp`,
          transport: 'streamable-http',
        },
      },
    },
    null,
    2
  );

  const curlContext = `curl -s "${origin}/api/context?format=xml&maxTokens=3200"`;
  const curlIngest = `curl -X POST "${origin}/api/ingest" \\
  -H "Content-Type: application/json" \\
  -d '{"rawContent":"Nota enviada por agente externo...","sourceAgent":"Antigravity"}'`;

  const copy = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      onClick={() => setModal('mcp', false)}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#0c1017] p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <Bot className="h-5 w-5 text-emerald-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Conexão Universal Multi-IA (MCP & REST API)
              </h2>
              <p className="text-[11px] text-slate-400">
                Conecte o Antigravity, Cursor ou Claude Desktop diretamente ao Foco Ativo e Gatekeeper.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('mcp', false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 space-y-4 text-xs">
          <div className="rounded-xl border border-emerald-400/25 bg-[#070a0f] p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold text-emerald-300">
                1. Configuração MCP Streamable HTTP (/api/mcp)
              </span>
              <button
                type="button"
                onClick={() => copy('mcp', mcpJson)}
                className="flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[10px] text-slate-300 hover:text-white"
              >
                {copiedId === 'mcp' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copiar JSON
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-slate-300">{mcpJson}</pre>
            <p className="mt-2 text-[11px] text-slate-400">
              Tools expostas: <code>get_active_focus_context</code>, <code>search_vault</code>,{' '}
              <code>ingest_knowledge</code>, <code>research_url</code>, <code>promote_note</code>,{' '}
              <code>list_black_holes</code>.
            </p>
          </div>

          <div className="rounded-xl border border-white/10 bg-[#070a0f] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[11px] font-semibold text-sky-300">
                <Terminal className="h-3.5 w-3.5" />
                2. Injeção Cirúrgica REST (/api/context)
              </span>
              <button
                type="button"
                onClick={() => copy('ctx', curlContext)}
                className="flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[10px] text-slate-300 hover:text-white"
              >
                {copiedId === 'ctx' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copiar curl
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-slate-300">{curlContext}</pre>
            {contextPreview && (
              <p className="mt-1.5 text-[11px] text-slate-400">
                Foco atual (<strong>{contextPreview.focus?.name}</strong>) entrega{' '}
                <strong>{contextPreview.selectedNotes.length} notas validadas</strong> (
                {contextPreview.totalTokensUsed} tokens · economia de {contextPreview.savingsPercent}%).
              </p>
            )}
          </div>

          <div className="rounded-xl border border-white/10 bg-[#070a0f] p-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-semibold text-amber-300">
                3. Ingestão Externa via Gatekeeper (/api/ingest)
              </span>
              <button
                type="button"
                onClick={() => copy('ing', curlIngest)}
                className="flex items-center gap-1 rounded border border-white/10 px-2 py-1 text-[10px] text-slate-300 hover:text-white"
              >
                {copiedId === 'ing' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                Copiar curl
              </button>
            </div>
            <pre className="mt-2 overflow-x-auto font-mono text-[11px] text-slate-300">{curlIngest}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
