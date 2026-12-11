import { NextRequest, NextResponse } from 'next/server';
import {
  appendAgentLog,
  buildContextInjection,
  getVaultState,
  persistVaultState,
} from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

function isAuthorized(req: NextRequest): boolean {
  const configuredToken = process.env.ASTRALIS_API_TOKEN;
  if (!configuredToken) return true; // Open when user has not configured a bearer token yet
  const auth = req.headers.get('authorization');
  return auth === `Bearer ${configuredToken}`;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const query = searchParams.get('query') ?? undefined;
  const focus = searchParams.get('focus') ?? undefined;
  const maxTokensParam = searchParams.get('maxTokens');
  const maxTokens = maxTokensParam ? Number(maxTokensParam) : undefined;
  const format = searchParams.get('format') ?? 'json';
  const includeStudyStage = searchParams.get('includeStudy') === 'true';

  const state = await getVaultState();
  const payload = buildContextInjection(state, {
    query,
    focusIdOrSlug: focus,
    maxTokens: Number.isFinite(maxTokens) ? maxTokens : undefined,
    includeStudyStage,
  });

  if (format === 'xml' || format === 'markdown') {
    return new NextResponse(payload.formattedContextXml, {
      status: 200,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }

  return NextResponse.json(payload);
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    query?: string;
    focus?: string;
    maxTokens?: number;
    agentName?: string;
    includeStudyStage?: boolean;
  };

  let state = await getVaultState();
  const payload = buildContextInjection(state, {
    query: body.query,
    focusIdOrSlug: body.focus,
    maxTokens: body.maxTokens,
    includeStudyStage: body.includeStudyStage,
  });

  state = appendAgentLog(state, {
    agentName: body.agentName ?? 'External AI Agent',
    action: 'CONTEXT_INJECT',
    details: `Injetadas ${payload.selectedNotes.length} notas validadas do foco "${payload.focus?.name}" (${payload.totalTokensUsed} tokens, economia de ${payload.savingsPercent}%).`,
    tokensSaved: payload.tokensSaved,
  });
  await persistVaultState(state);

  return NextResponse.json(payload);
}
