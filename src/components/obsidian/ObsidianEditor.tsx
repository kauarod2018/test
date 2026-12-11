'use client';

import Link from '@tiptap/extension-link';
import Placeholder from '@tiptap/extension-placeholder';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  CheckCircle2,
  Code2,
  Eye,
  FileText,
  FlaskConical,
  Link2,
  Navigation,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { slugify } from '@/lib/cosmic-rng';
import { extractWikilinks } from '@/lib/search';
import type { KnowledgeStage } from '@/lib/types';
import { useVaultStore } from '@/store/use-vault-store';

type EditorTab = 'preview' | 'raw' | 'rich';

function markdownToSimpleHtml(md: string): string {
  const lines = md.split('\n');
  const html: string[] = [];
  for (const line of lines) {
    if (line.startsWith('### ')) html.push(`<h3>${line.slice(4)}</h3>`);
    else if (line.startsWith('## ')) html.push(`<h2>${line.slice(3)}</h2>`);
    else if (line.startsWith('# ')) html.push(`<h1>${line.slice(2)}</h1>`);
    else if (line.startsWith('- ')) html.push(`<p>• ${line.slice(2)}</p>`);
    else if (line.trim() === '') html.push('<p></p>');
    else html.push(`<p>${line}</p>`);
  }
  return html.join('');
}

export function ObsidianEditor() {
  const notes = useVaultStore((s) => s.notes);
  const selectedNoteId = useVaultStore((s) => s.selectedNoteId);
  const saving = useVaultStore((s) => s.saving);
  const selectNote = useVaultStore((s) => s.selectNote);
  const saveNote = useVaultStore((s) => s.saveNote);
  const promoteNote = useVaultStore((s) => s.promoteNote);
  const deleteNote = useVaultStore((s) => s.deleteNote);

  const note = useMemo(
    () => notes.find((n) => n.id === selectedNoteId) ?? null,
    [notes, selectedNoteId]
  );

  const [tab, setTab] = useState<EditorTab>('preview');
  const [titleDraft, setTitleDraft] = useState('');
  const [contentDraft, setContentDraft] = useState('');
  const [showFrontmatter, setShowFrontmatter] = useState(false);
  const [dirty, setDirty] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit,
      Placeholder.configure({
        placeholder: 'Escreva conhecimento estruturado com [[wikilinks]]...',
      }),
      Link.configure({ openOnClick: false }),
    ],
    content: '',
    onUpdate: ({ editor: ed }) => {
      const text = ed.getText({ blockSeparator: '\n\n' });
      setContentDraft(text);
      setDirty(true);
    },
  });

  useEffect(() => {
    if (!note) return;
    setTitleDraft(note.title);
    setContentDraft(note.contentMd);
    setDirty(false);
    if (editor) {
      editor.commands.setContent(markdownToSimpleHtml(note.contentMd));
    }
  }, [note?.id, note?.version, editor]);

  const detectedWikilinks = useMemo(
    () => extractWikilinks(contentDraft),
    [contentDraft]
  );

  if (!note) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#090c12] p-6 text-center text-slate-400">
        <Sparkles className="mb-3 h-8 w-8 text-sky-400/60" />
        <p className="text-sm font-medium text-slate-200">
          Selecione um astro no Universo 3D ou uma nota à esquerda
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Use Ctrl+K / Cmd+K para navegar rapidamente pelo Vault.
        </p>
      </div>
    );
  }

  const handleSave = async () => {
    await saveNote({
      id: note.id,
      slug: note.slug,
      title: titleDraft.trim() || note.title,
      summary: note.summary,
      contentMd: contentDraft,
      nicho: note.nicho,
      assunto: note.assunto,
      subtema: note.subtema,
      stage: note.stage,
      tags: note.tags,
    });
    setDirty(false);
  };

  const handlePromote = async (target: KnowledgeStage) => {
    if (dirty) {
      await handleSave();
    }
    await promoteNote(note.id, target);
  };

  const handleOpenWikilink = async (targetTitle: string) => {
    const match = notes.find(
      (n) =>
        n.slug === slugify(targetTitle) ||
        n.title.toLowerCase() === targetTitle.toLowerCase()
    );
    if (match) {
      selectNote(match.id, true);
      return;
    }
    // Create linked note in 00_Inbox_Cru if missing (Obsidian-style)
    await saveNote({
      title: targetTitle,
      summary: `Nota criada a partir de wikilink em "${note.title}".`,
      contentMd: `# ${targetTitle}\n\nConectado a [[${note.title}]].\n\nAdicione observações ou valide para transformar este Buraco Negro em Planeta.`,
      nicho: note.nicho,
      assunto: note.assunto,
      subtema: note.subtema,
      stage: '00_Inbox_Cru',
      tags: ['wikilink', ...note.tags.slice(0, 2)],
    });
  };

  const nextStageAction =
    note.stage === '00_Inbox_Cru'
      ? {
          target: '01_Em_Estudo' as KnowledgeStage,
          label: 'Mover p/ Estudo',
          secondaryValidate: true,
        }
      : note.stage === '01_Em_Estudo'
      ? {
          target: '02_Vault_Validado' as KnowledgeStage,
          label: 'Validar p/ Vault',
          secondaryValidate: false,
        }
      : null;

  return (
    <div className="flex h-full flex-col bg-[#090c12]">
      {/* Editor Header Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#0c1017] px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2 text-[11px] text-slate-400">
          <span className="truncate font-medium text-sky-300">{note.nicho}</span>
          <span>/</span>
          <span className="truncate text-amber-300/90">{note.assunto}</span>
          <span>/</span>
          <span className="truncate font-mono text-slate-300">{note.subtema}</span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* View Tabs */}
          <div className="flex rounded-lg border border-white/10 bg-[#070a0f] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setTab('preview')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${
                tab === 'preview' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Eye className="h-3 w-3" />
              Leitura
            </button>
            <button
              type="button"
              onClick={() => setTab('raw')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${
                tab === 'raw' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code2 className="h-3 w-3" />
              Markdown
            </button>
            <button
              type="button"
              onClick={() => setTab('rich')}
              className={`flex items-center gap-1 rounded-md px-2 py-1 transition ${
                tab === 'rich' ? 'bg-white/10 text-white' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <FileText className="h-3 w-3" />
              Tiptap
            </button>
          </div>

          <button
            type="button"
            onClick={() => selectNote(note.id, true)}
            title="Voar câmera 3D até este astro"
            className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.03] px-2 py-1 text-[11px] text-slate-300 transition hover:border-sky-400/50 hover:text-sky-200"
          >
            <Navigation className="h-3 w-3" />
            Voar 3D
          </button>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || !dirty}
            className={`flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
              dirty
                ? 'border-sky-400/50 bg-sky-500/20 text-sky-100 hover:bg-sky-500/30'
                : 'border-white/10 bg-white/[0.02] text-slate-500'
            }`}
          >
            <Save className="h-3 w-3" />
            {saving ? 'Salvando...' : dirty ? 'Salvar' : 'Salvo'}
          </button>

          {/* Lifecycle Promotion Buttons */}
          {nextStageAction && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handlePromote(nextStageAction.target)}
              className="flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 transition hover:bg-amber-500/25"
            >
              {nextStageAction.target === '01_Em_Estudo' ? (
                <FlaskConical className="h-3 w-3" />
              ) : (
                <CheckCircle2 className="h-3 w-3" />
              )}
              {nextStageAction.label}
            </button>
          )}

          {note.stage === '00_Inbox_Cru' && (
            <button
              type="button"
              disabled={saving}
              onClick={() => handlePromote('02_Vault_Validado')}
              className="flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 transition hover:bg-emerald-500/30"
            >
              <CheckCircle2 className="h-3 w-3" />
              Validar Direto
            </button>
          )}
        </div>
      </div>

      {/* Note Title & Frontmatter */}
      <div className="border-b border-white/[0.05] px-5 pt-4 pb-3">
        <div className="flex items-start justify-between gap-3">
          <input
            type="text"
            value={titleDraft}
            onChange={(e) => {
              setTitleDraft(e.target.value);
              setDirty(true);
            }}
            className="w-full bg-transparent text-lg font-semibold tracking-tight text-white focus:outline-none"
          />
          <button
            type="button"
            onClick={() => deleteNote(note.id)}
            title="Excluir nota"
            className="rounded p-1 text-slate-500 transition hover:bg-rose-500/10 hover:text-rose-400"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px]">
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
              note.stage === '02_Vault_Validado'
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-400/30'
                : note.stage === '01_Em_Estudo'
                ? 'bg-orange-500/15 text-orange-300 ring-1 ring-orange-400/30'
                : 'bg-amber-500/10 text-amber-200 ring-1 ring-amber-400/30'
            }`}
          >
            {note.stage}
          </span>
          {note.tags.map((tag) => (
            <span
              key={tag}
              className="rounded bg-white/[0.04] px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
            >
              #{tag}
            </span>
          ))}
          <button
            type="button"
            onClick={() => setShowFrontmatter((v) => !v)}
            className="ml-auto font-mono text-[10px] text-slate-500 hover:text-sky-300"
          >
            {showFrontmatter ? 'Ocultar YAML' : 'YAML Frontmatter'}
          </button>
        </div>

        {showFrontmatter && (
          <pre className="mt-2.5 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#06080c] p-2.5 font-mono text-[11px] text-sky-200/85">
{`---
id: "${note.id}"
slug: "${note.slug}"
nicho: "${note.nicho}"
assunto: "${note.assunto}"
subtema: "${note.subtema}"
stage: "${note.stage}"
source_agent: "${note.sourceAgent}"
celestial_seed: ${note.visual.seed}
celestial_type: "${note.visual.celestialType}"
version: ${note.version}
---`}
          </pre>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto px-5 py-4">
        {tab === 'raw' && (
          <textarea
            value={contentDraft}
            onChange={(e) => {
              setContentDraft(e.target.value);
              setDirty(true);
            }}
            spellCheck={false}
            className="h-full min-h-[320px] w-full resize-none bg-transparent font-mono text-xs leading-6 text-slate-200 focus:outline-none"
          />
        )}

        {tab === 'rich' && (
          <div className="rounded-xl border border-white/[0.06] bg-[#0b0f16]/60 p-4">
            <EditorContent editor={editor} />
          </div>
        )}

        {tab === 'preview' && (
          <div className="prose prose-invert prose-sm max-w-none prose-headings:text-slate-100 prose-p:text-slate-300 prose-a:text-sky-400 prose-code:text-sky-300 prose-pre:bg-[#06080c] prose-pre:border prose-pre:border-white/10">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                p: ({ children }) => <p className="leading-7 text-slate-300">{children}</p>,
                h1: ({ children }) => (
                  <h1 className="mb-3 text-xl font-semibold text-white">{children}</h1>
                ),
                h2: ({ children }) => (
                  <h2 className="mt-5 mb-2 text-base font-semibold text-slate-100">{children}</h2>
                ),
                li: ({ children }) => <li className="text-slate-300">{children}</li>,
              }}
            >
              {contentDraft}
            </ReactMarkdown>
          </div>
        )}
      </div>

      {/* Interactive [[Wikilinks]] Bar */}
      <div className="border-t border-white/[0.07] bg-[#0b0f16] px-4 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="flex items-center gap-1 text-[10px] font-mono uppercase tracking-wider text-slate-500">
            <Link2 className="h-3 w-3 text-sky-400" />
            Wikilinks ({detectedWikilinks.length}):
          </span>
          {detectedWikilinks.length === 0 ? (
            <span className="text-[11px] text-slate-500">
              Use [[Nome da Nota]] no Markdown para criar filamentos 3D.
            </span>
          ) : (
            detectedWikilinks.map((wl) => {
              const exists = notes.some(
                (n) => n.slug === slugify(wl) || n.title.toLowerCase() === wl.toLowerCase()
              );
              return (
                <button
                  key={wl}
                  type="button"
                  onClick={() => handleOpenWikilink(wl)}
                  className={`rounded-md border px-2 py-0.5 font-mono text-[11px] transition ${
                    exists
                      ? 'border-sky-400/30 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
                      : 'border-dashed border-amber-400/35 bg-amber-500/5 text-amber-200 hover:bg-amber-500/15'
                  }`}
                >
                  [[{wl}]] {!exists && '+ criar'}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
