import JSZip from 'jszip';
import { NextResponse } from 'next/server';
import { slugify } from '@/lib/cosmic-rng';
import { getVaultState } from '@/lib/vault-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const state = await getVaultState();
  const zip = new JSZip();

  for (const note of state.notes) {
    const frontmatter = [
      '---',
      `id: "${note.id}"`,
      `title: "${note.title.replace(/"/g, '\\"')}"`,
      `nicho: "${note.nicho}"`,
      `assunto: "${note.assunto}"`,
      `subtema: "${note.subtema}"`,
      `stage: "${note.stage}"`,
      `tags: [${note.tags.map((t) => `"${t}"`).join(', ')}]`,
      `source_agent: "${note.sourceAgent}"`,
      note.sourceUrl ? `source_url: "${note.sourceUrl}"` : null,
      `celestial_seed: ${note.visual.seed}`,
      `celestial_type: "${note.visual.celestialType}"`,
      `updated_at: "${note.updatedAt}"`,
      '---',
      '',
    ]
      .filter((line) => line !== null)
      .join('\n');

    const safeNicho = slugify(note.nicho);
    const safeAssunto = slugify(note.assunto);
    const filePath = `${note.stage}/${safeNicho}/${safeAssunto}/${note.slug}.md`;
    zip.file(filePath, `${frontmatter}${note.contentMd}\n`);
  }

  const buffer = await zip.generateAsync({ type: 'nodebuffer' });
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': 'attachment; filename="astralis-obsidian-vault.zip"',
    },
  });
}
