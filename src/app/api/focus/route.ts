import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { buildContextInjection, getVaultState, switchActiveFocus } from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const state = await getVaultState();
  const activeFocus = state.focusProfiles.find((f) => f.isActive) ?? state.focusProfiles[0];
  return NextResponse.json({
    activeFocus,
    focusProfiles: state.focusProfiles,
    contextPreview: buildContextInjection(state),
  });
}

const FocusBodySchema = z.object({
  focusIdOrSlug: z.string().optional(),
  createFocus: z
    .object({
      name: z.string().min(2),
      description: z.string().optional(),
      nichoFilter: z.array(z.string()).optional(),
      assuntoFilter: z.array(z.string()).optional(),
      tagFilter: z.array(z.string()).optional(),
      accentColor: z.string().optional(),
      maxContextTokens: z.number().min(400).max(16000).optional(),
    })
    .optional(),
});

export async function POST(req: NextRequest) {
  try {
    const json = await req.json();
    const parsed = FocusBodySchema.safeParse(json);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Payload inválido', issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const result = await switchActiveFocus(parsed.data);
    return NextResponse.json({
      ...result,
      contextPreview: buildContextInjection(result.state),
    });
  } catch (err) {
    console.error('[api/focus POST]', err);
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Erro ao trocar Foco Ativo' },
      { status: 500 }
    );
  }
}
