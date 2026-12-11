import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { runGatekeeperTriage } from '@/lib/gatekeeper';
import { fetchUrlAsMarkdown, searchTopicFree } from '@/lib/researcher';
import {
  appendAgentLog,
  buildContextInjection,
  getVaultState,
  persistVaultState,
  upsertVaultNote,
} from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

const ResearchSchema = z.object({
  url: z.string().optional(),
  query: z.string().optional(),
  autoIngest: z.boolean().default(true),
  sourceAgent: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = ResearchSchema.safeParse(json);
    if (!parsed.success || (!parsed.data.url && !parsed.data.query)) {
      return NextResponse.json(
        { error: 'Informe uma URL ou um termo de pesquisa (query).' },
        { status: 400 }
      );
    }

    const research = parsed.data.url
      ? await fetchUrlAsMarkdown(parsed.data.url.trim())
      : await searchTopicFree(parsed.data.query!.trim());

    let state = await getVaultState();
    state = appendAgentLog(state, {
      agentName: parsed.data.sourceAgent ?? 'Web Researcher',
      action: 'WEB_RESEARCH',
      details: `Extraiu "${research.title}" via ${research.provider} (${research.sourceUrl}).`,
    });
    state = await persistVaultState(state);

    if (!parsed.data.autoIngest) {
      return NextResponse.json({
        research,
        ingested: false,
        state,
      });
    }

    const { decision, engine } = await runGatekeeperTriage({
      rawContent: `# ${research.title}\n\nFonte: ${research.sourceUrl}\n\n${research.markdown}`,
      sourceUrl: research.sourceUrl,
      sourceAgent: `Web Researcher (${research.provider})`,
      existingNotes: state.notes,
    });

    if (decision.action === 'SKIP_DUPLICATE') {
      return NextResponse.json({
        research,
        decision,
        engine,
        ingested: false,
        state,
        contextPreview: buildContextInjection(state),
      });
    }

    const targetSlug =
      decision.action === 'MERGE_ENRICH' && decision.matchedNoteSlug
        ? decision.matchedNoteSlug
        : decision.slug;

    const upserted = await upsertVaultNote({
      slug: targetSlug,
      title: decision.title,
      summary: decision.summary,
      contentMd: decision.cleanContentMd,
      nicho: decision.nicho,
      assunto: decision.assunto,
      subtema: decision.subtema,
      stage: decision.recommendedStage,
      tags: decision.tags,
      sourceUrl: research.sourceUrl,
      sourceAgent: `Web Researcher (${research.provider})`,
      confidence: decision.confidence,
      changeReason: `Web Research -> Gatekeeper (${decision.action}): ${research.sourceUrl}`,
    });

    return NextResponse.json({
      research,
      decision,
      engine,
      ingested: true,
      mode: upserted.mode,
      note: upserted.note,
      state: upserted.state,
      contextPreview: buildContextInjection(upserted.state),
    });
  } catch (err) {
    console.error('[api/research POST]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro na pesquisa web gratuita' },
      { status: 500 }
    );
  }
}
