'use client';

import { BookOpen, ExternalLink, X } from 'lucide-react';
import { GATEKEEPER_SYSTEM_PROMPT } from '@/lib/gatekeeper';
import { useVaultStore } from '@/store/use-vault-store';

const CURATED_REPOS = [
  { layer: 'Agentes & IA', name: 'vercel/ai', url: 'https://github.com/vercel/ai', license: 'Apache-2.0' },
  { layer: 'Agentes & Orquestração', name: 'mastra-ai/mastra', url: 'https://github.com/mastra-ai/mastra', license: 'Apache-2.0' },
  { layer: 'Protocolo MCP', name: 'modelcontextprotocol/typescript-sdk', url: 'https://github.com/modelcontextprotocol/typescript-sdk', license: 'MIT / Apache-2.0' },
  { layer: 'Web Scraping Gratuito', name: 'jina-ai/reader', url: 'https://github.com/jina-ai/reader', license: 'Apache-2.0' },
  { layer: 'Web Scraping Python/Cloud', name: 'unclecode/crawl4ai', url: 'https://github.com/unclecode/crawl4ai', license: 'Apache-2.0' },
  { layer: 'Metabusca Privada', name: 'searxng/searxng', url: 'https://github.com/searxng/searxng', license: 'AGPL-3.0' },
  { layer: 'HTML Parser & Markdown', name: 'cheeriojs/cheerio + mixmark-io/turndown', url: 'https://github.com/cheeriojs/cheerio', license: 'MIT' },
  { layer: 'Layout Obsidian', name: 'bvaughn/react-resizable-panels', url: 'https://github.com/bvaughn/react-resizable-panels', license: 'MIT' },
  { layer: 'Editor Rico', name: 'ueberdosis/tiptap', url: 'https://github.com/ueberdosis/tiptap', license: 'MIT' },
  { layer: 'Command Palette', name: 'pacocoursey/cmdk', url: 'https://github.com/pacocoursey/cmdk', license: 'MIT' },
  { layer: 'Universo 3D', name: 'pmndrs/react-three-fiber + drei + postprocessing', url: 'https://github.com/pmndrs/react-three-fiber', license: 'MIT' },
  { layer: 'Motion & Estado', name: 'motiondivision/motion + pmndrs/zustand', url: 'https://github.com/motiondivision/motion', license: 'MIT' },
  { layer: 'ORM & pgvector', name: 'drizzle-team/drizzle-orm', url: 'https://github.com/drizzle-team/drizzle-orm', license: 'Apache-2.0' },
];

export function ArchitectureModal() {
  const open = useVaultStore((s) => s.architectureModalOpen);
  const setModal = useVaultStore((s) => s.setModal);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
      onClick={() => setModal('architecture', false)}
    >
      <div
        className="flex max-h-[86vh] w-full max-w-3xl flex-col rounded-2xl border border-white/15 bg-[#0c1017] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/[0.08] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-sky-400" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                Arquitetura ASTRALIS · 5 Pilares & Curadoria Open Source
              </h2>
              <p className="text-[11px] text-slate-400">
                Repositórios instalados, Schema pgvector e System Prompt do Gatekeeper ativos nesta aplicação.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setModal('architecture', false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-5 text-xs text-slate-300">
          <section>
            <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-sky-300">
              1. Curadoria Open Source (100% Gratuito / MIT & Apache 2.0)
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {CURATED_REPOS.map((repo) => (
                <a
                  key={repo.name}
                  href={repo.url}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center justify-between rounded-xl border border-white/[0.07] bg-[#070a0f] px-3 py-2 transition hover:border-sky-400/40"
                >
                  <div className="min-w-0">
                    <span className="block text-[10px] font-mono text-slate-500">{repo.layer}</span>
                    <span className="block truncate font-medium text-slate-100">{repo.name}</span>
                  </div>
                  <div className="ml-2 flex shrink-0 items-center gap-1.5">
                    <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                      {repo.license}
                    </span>
                    <ExternalLink className="h-3 w-3 text-slate-400" />
                  </div>
                </a>
              ))}
            </div>
          </section>

          <section>
            <h3 className="mb-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
              2. System Prompt Ativo do Gatekeeper (src/lib/gatekeeper.ts)
            </h3>
            <pre className="max-h-56 overflow-y-auto rounded-xl border border-white/[0.08] bg-[#06080c] p-3 font-mono text-[11px] leading-relaxed text-slate-300 whitespace-pre-wrap">
              {GATEKEEPER_SYSTEM_PROMPT}
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
}
