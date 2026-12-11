import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { runGatekeeperTriage } from '@/lib/gatekeeper';
import { buildContextInjection, getVaultState, upsertVaultNote } from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

const IngestSchema = z.object({
  rawContent: z.string().min(10, 'Conteúdo muito curto para triagem'),
  sourceUrl: z.string().nullable().optional(),
  sourceAgent: z.string().optional(),
  forceStage: z.enum(['00_Inbox_Cru', '01_Em_Estudo', '02_Vault_Validado']).optional(),
  dryRun: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = IngestSchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Entrada inválida', issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const state = await getVaultState();
    const { decision, engine } = await runGatekeeperTriage({
      rawContent: parsed.data.rawContent,
      sourceUrl: parsed.data.sourceUrl,
      sourceAgent: parsed.data.sourceAgent ?? 'User Capture',
      existingNotes: state.notes,
      forceStage: parsed.data.forceStage,
    });

    if (parsed.data.dryRun || decision.action === 'SKIP_DUPLICATE') {
      return NextResponse.json({
        decision,
        engine,
        persisted: false,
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
      sourceUrl: parsed.data.sourceUrl ?? null,
      sourceAgent: parsed.data.sourceAgent ?? 'Gatekeeper-v2',
      confidence: decision.confidence,
      changeReason:
        decision.action === 'MERGE_ENRICH'
          ? `Gatekeeper Merge: ${decision.reasoning}`
          : `Gatekeeper Create: ${decision.reasoning}`,
    });

    return NextResponse.json({
      decision,
      engine,
      persisted: true,
      mode: upserted.mode,
      note: upserted.note,
      state: upserted.state,
      contextPreview: buildContextInjection(upserted.state),
    });
  } catch (err) {
    console.error('[api/ingest POST]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro no pipeline Gatekeeper' },
      { status: 500 }
    );
  }
}
