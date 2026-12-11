import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { runGatekeeperTriage } from '@/lib/gatekeeper';
import { fetchUrlAsMarkdown } from '@/lib/researcher';
import { hybridSearchNotes } from '@/lib/search';
import {
  appendAgentLog,
  buildContextInjection,
  getVaultState,
  persistVaultState,
  promoteNoteStage,
  upsertVaultNote,
} from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

function createAstralisMcpServer() {
  const server = new McpServer({
    name: 'astralis-pkm-vault',
    version: '1.0.0',
  });

  server.registerResource(
    'active-focus-context',
    'vault://focus/active',
    {
      title: 'Contexto Cirúrgico do Foco Ativo',
      description: 'Notas 02_Vault_Validado filtradas para o Foco Ativo atual.',
      mimeType: 'text/plain',
    },
    async (uri) => {
      const state = await getVaultState();
      const ctx = buildContextInjection(state);
      return {
        contents: [
          {
            uri: uri.href,
            mimeType: 'text/plain',
            text: ctx.formattedContextXml,
          },
        ],
      };
    }
  );

  server.registerTool(
    'get_active_focus_context',
    {
      description:
        'Retorna injeção cirúrgica apenas das notas validadas (02_Vault_Validado) relevantes para o Foco Ativo atual, economizando tokens.',
      inputSchema: z.object({
        query: z.string().optional().describe('Consulta semântica opcional dentro do foco atual'),
        maxTokens: z.number().optional().describe('Limite máximo de tokens (padrão 3200)'),
      }),
    },
    async ({ query, maxTokens }) => {
      let state = await getVaultState();
      const ctx = buildContextInjection(state, { query, maxTokens });
      state = appendAgentLog(state, {
        agentName: 'MCP Client',
        action: 'MCP_TOOL',
        details: `get_active_focus_context retornou ${ctx.selectedNotes.length} notas (${ctx.savingsPercent}% economia).`,
        tokensSaved: ctx.tokensSaved,
      });
      await persistVaultState(state);

      return {
        content: [{ type: 'text', text: ctx.formattedContextXml }],
      };
    }
  );

  server.registerTool(
    'search_vault',
    {
      description: 'Executa busca híbrida (semântica + lexical + grafo wikilinks) no Vault.',
      inputSchema: z.object({
        query: z.string().min(2),
        onlyValidated: z.boolean().optional(),
        limit: z.number().optional(),
      }),
    },
    async ({ query, onlyValidated, limit }) => {
      const state = await getVaultState();
      const results = hybridSearchNotes({
        notes: state.notes,
        query,
        onlyValidated: onlyValidated ?? false,
        limit: limit ?? 6,
      }).map((r) => ({
        slug: r.note.slug,
        title: r.note.title,
        stage: r.note.stage,
        nicho: r.note.nicho,
        assunto: r.note.assunto,
        score: r.score,
        summary: r.note.summary,
        wikilinks: r.note.wikilinks,
      }));

      return {
        content: [{ type: 'text', text: JSON.stringify(results, null, 2) }],
      };
    }
  );

  server.registerTool(
    'ingest_knowledge',
    {
      description:
        'Envia conteúdo bruto, resumo ou nota para o Filtro Gatekeeper (classifica, evita duplicidade e faz merge ou cria nota).',
      inputSchema: z.object({
        rawContent: z.string().min(10),
        sourceUrl: z.string().optional(),
        sourceAgent: z.string().optional(),
      }),
    },
    async ({ rawContent, sourceUrl, sourceAgent }) => {
      const state = await getVaultState();
      const { decision, engine } = await runGatekeeperTriage({
        rawContent,
        sourceUrl: sourceUrl ?? null,
        sourceAgent: sourceAgent ?? 'MCP Agent',
        existingNotes: state.notes,
      });

      if (decision.action === 'SKIP_DUPLICATE') {
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify({ status: 'skipped_duplicate', engine, decision }, null, 2),
            },
          ],
        };
      }

      const targetSlug =
        decision.action === 'MERGE_ENRICH' && decision.matchedNoteSlug
          ? decision.matchedNoteSlug
          : decision.slug;

      const res = await upsertVaultNote({
        slug: targetSlug,
        title: decision.title,
        summary: decision.summary,
        contentMd: decision.cleanContentMd,
        nicho: decision.nicho,
        assunto: decision.assunto,
        subtema: decision.subtema,
        stage: decision.recommendedStage,
        tags: decision.tags,
        sourceUrl: sourceUrl ?? null,
        sourceAgent: sourceAgent ?? 'MCP Agent',
        confidence: decision.confidence,
        changeReason: `MCP Gatekeeper (${decision.action})`,
      });

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify(
              { status: res.mode, engine, slug: res.note.slug, stage: res.note.stage, decision },
              null,
              2
            ),
          },
        ],
      };
    }
  );

  server.registerTool(
    'research_url',
    {
      description: 'Lê uma URL pública gratuitamente via Jina Reader/Cheerio e envia direto para o Gatekeeper.',
      inputSchema: z.object({
        url: z.string().url(),
      }),
    },
    async ({ url }) => {
      const extracted = await fetchUrlAsMarkdown(url);
      const state = await getVaultState();
      const { decision, engine } = await runGatekeeperTriage({
        rawContent: `# ${extracted.title}\n\nFonte: ${extracted.sourceUrl}\n\n${extracted.markdown}`,
        sourceUrl: extracted.sourceUrl,
        sourceAgent: `MCP Researcher (${extracted.provider})`,
        existingNotes: state.notes,
      });

      if (decision.action !== 'SKIP_DUPLICATE') {
        const targetSlug =
          decision.action === 'MERGE_ENRICH' && decision.matchedNoteSlug
            ? decision.matchedNoteSlug
            : decision.slug;
        await upsertVaultNote({
          slug: targetSlug,
          title: decision.title,
          summary: decision.summary,
          contentMd: decision.cleanContentMd,
          nicho: decision.nicho,
          assunto: decision.assunto,
          subtema: decision.subtema,
          stage: decision.recommendedStage,
          tags: decision.tags,
          sourceUrl: extracted.sourceUrl,
          sourceAgent: `MCP Researcher (${extracted.provider})`,
          confidence: decision.confidence,
          changeReason: `MCP Research -> Gatekeeper (${decision.action})`,
        });
      }

      return {
        content: [
          {
            type: 'text',
            text: JSON.stringify({ provider: extracted.provider, engine, decision }, null, 2),
          },
        ],
      };
    }
  );

  server.registerTool(
    'promote_note',
    {
      description: 'Promove uma nota entre 00_Inbox_Cru, 01_Em_Estudo e 02_Vault_Validado.',
      inputSchema: z.object({
        idOrSlug: z.string(),
        targetStage: z.enum(['00_Inbox_Cru', '01_Em_Estudo', '02_Vault_Validado']),
      }),
    },
    async ({ idOrSlug, targetStage }) => {
      const res = await promoteNoteStage(idOrSlug, targetStage, 'MCP Agent');
      if (!res.note) {
        return {
          content: [{ type: 'text', text: `Nota "${idOrSlug}" não encontrada.` }],
          isError: true,
        };
      }
      return {
        content: [
          {
            type: 'text',
            text: `Nota "${res.note.title}" promovida para ${res.note.stage}.`,
          },
        ],
      };
    }
  );

  server.registerTool(
    'list_black_holes',
    {
      description: 'Lista notas pendentes em 00_Inbox_Cru (Buracos Negros) aguardando revisão/validação.',
      inputSchema: z.object({}),
    },
    async () => {
      const state = await getVaultState();
      const blackHoles = state.notes
        .filter((n) => n.stage === '00_Inbox_Cru')
        .map((n) => ({
          id: n.id,
          slug: n.slug,
          title: n.title,
          nicho: n.nicho,
          assunto: n.assunto,
          sourceAgent: n.sourceAgent,
          createdAt: n.createdAt,
        }));
      return {
        content: [{ type: 'text', text: JSON.stringify(blackHoles, null, 2) }],
      };
    }
  );

  return server;
}

async function handleMcpRequest(req: NextRequest) {
  const configuredToken = process.env.ASTRALIS_API_TOKEN;
  if (configuredToken) {
    const auth = req.headers.get('authorization');
    if (auth !== `Bearer ${configuredToken}`) {
      return NextResponse.json({ error: 'Unauthorized MCP client' }, { status: 401 });
    }
  }

  const server = createAstralisMcpServer();
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });

  await server.connect(transport);
  return transport.handleRequest(req);
}

export async function POST(req: NextRequest) {
  return handleMcpRequest(req);
}

export async function GET(req: NextRequest) {
  const accept = req.headers.get('accept') || '';
  if (accept.includes('text/event-stream')) {
    return handleMcpRequest(req);
  }
  return NextResponse.json({
    name: 'astralis-pkm-vault',
    protocol: 'MCP Streamable HTTP (2025-03-26)',
    endpoint: '/api/mcp',
    tools: [
      'get_active_focus_context',
      'search_vault',
      'ingest_knowledge',
      'research_url',
      'promote_note',
      'list_black_holes',
    ],
    resources: ['vault://focus/active'],
  });
}

export async function DELETE(req: NextRequest) {
  return handleMcpRequest(req);
}
