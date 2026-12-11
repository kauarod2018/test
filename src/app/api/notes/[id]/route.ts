import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  buildContextInjection,
  deleteVaultNote,
  getVaultState,
  promoteNoteStage,
  upsertVaultNote,
} from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const state = await getVaultState();
  const note = state.notes.find((n) => n.id === id || n.slug === id);
  if (!note) {
    return NextResponse.json({ error: 'Nota não encontrada' }, { status: 404 });
  }
  const revisions = state.revisions.filter((r) => r.noteId === note.id);
  return NextResponse.json({ note, revisions });
}

const PatchSchema = z.object({
  title: z.string().optional(),
  summary: z.string().optional(),
  contentMd: z.string().optional(),
  nicho: z.string().optional(),
  assunto: z.string().optional(),
  subtema: z.string().optional(),
  tags: z.array(z.string()).optional(),
  focusIds: z.array(z.string()).optional(),
  promoteTo: z.enum(['00_Inbox_Cru', '01_Em_Estudo', '02_Vault_Validado']).optional(),
  agentName: z.string().optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const parsed = PatchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Payload inválido', issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.promoteTo && !data.contentMd && !data.title) {
      const promoted = await promoteNoteStage(id, data.promoteTo, data.agentName);
      if (!promoted.note) {
        return NextResponse.json({ error: 'Nota não encontrada' }, { status: 404 });
      }
      return NextResponse.json({
        ...promoted,
        contextPreview: buildContextInjection(promoted.state),
      });
    }

    const current = await getVaultState();
    const existing = current.notes.find((n) => n.id === id || n.slug === id);
    if (!existing) {
      return NextResponse.json({ error: 'Nota não encontrada' }, { status: 404 });
    }

    const result = await upsertVaultNote({
      id: existing.id,
      slug: existing.slug,
      title: data.title ?? existing.title,
      summary: data.summary ?? existing.summary,
      contentMd: data.contentMd ?? existing.contentMd,
      nicho: data.nicho ?? existing.nicho,
      assunto: data.assunto ?? existing.assunto,
      subtema: data.subtema ?? existing.subtema,
      stage: data.promoteTo ?? existing.stage,
      tags: data.tags ?? existing.tags,
      focusIds: data.focusIds ?? existing.focusIds,
      sourceAgent: data.agentName ?? 'Obsidian Editor',
    });

    return NextResponse.json({
      ...result,
      contextPreview: buildContextInjection(result.state),
    });
  } catch (err) {
    console.error('[api/notes PATCH]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao atualizar nota' },
      { status: 500 }
    );
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const state = await deleteVaultNote(id);
  return NextResponse.json({
    deleted: id,
    state,
    contextPreview: buildContextInjection(state),
  });
}
