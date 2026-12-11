import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { buildContextInjection, getVaultState, upsertVaultNote } from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const state = await getVaultState();
    const contextPreview = buildContextInjection(state);
    return NextResponse.json({
      state,
      contextPreview,
      storageMode: process.env.BLOB_READ_WRITE_TOKEN
        ? 'vercel-blob-private'
        : process.env.DATABASE_URL
        ? 'neon-pgvector'
        : 'local-filesystem',
    });
  } catch (err) {
    console.error('[api/vault GET]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao carregar Vault' },
      { status: 500 }
    );
  }
}

const UpsertBodySchema = z.object({
  id: z.string().optional(),
  slug: z.string().optional(),
  title: z.string().min(1),
  summary: z.string().optional(),
  contentMd: z.string(),
  nicho: z.string().min(1),
  assunto: z.string().min(1),
  subtema: z.string().optional(),
  stage: z.enum(['00_Inbox_Cru', '01_Em_Estudo', '02_Vault_Validado']).optional(),
  tags: z.array(z.string()).optional(),
  sourceUrl: z.string().nullable().optional(),
  sourceAgent: z.string().optional(),
  focusIds: z.array(z.string()).optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = UpsertBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Payload inválido', issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await upsertVaultNote(parsed.data);
    const contextPreview = buildContextInjection(result.state);
    return NextResponse.json({
      ...result,
      contextPreview,
    });
  } catch (err) {
    console.error('[api/vault POST]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao salvar nota' },
      { status: 500 }
    );
  }
}
