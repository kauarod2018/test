# ASTRALIS — Sistema Operacional de Conhecimento Pessoal (PKM) + Universo 3D

Aplicação web full-stack construída em **Next.js 16 (App Router)**, **React Three Fiber / Three.js**, **Vercel AI SDK**, **Model Context Protocol (MCP)** e **Vercel Blob / Neon pgvector**, 100% baseada em bibliotecas open source gratuitas (MIT / Apache 2.0) e otimizada para o plano gratuito/Hobby da Vercel.

## Pilares Arquiteturais

1. **Agente Filtro Gatekeeper (`/api/ingest`, `src/lib/gatekeeper.ts`)**:
   - Classificação automática (`Nicho > Assunto > Subtema`, `Tags`, `Fonte`, `Agente de Origem`).
   - Sanitização contra *prompt injection* em textos externos.
   - Anti-duplicidade em 2 estágios (Hash normalizado + Similaridade Semântica) com **Merge Inteligente** e histórico em `note_revisions`.
2. **Ciclo de Vida em 3 Estágios**:
   - `00_Inbox_Cru` (Buraco Negro no espaço 3D)
   - `01_Em_Estudo` (Protoplaneta rochoso/vulcânico)
   - `02_Vault_Validado` (Planeta maduro com atmosfera, anéis e luas — Fonte da Verdade para agentes)
   - Promoção direta pela interface ou via MCP (`promote_note`).
3. **Chave de Foco Ativo & Busca Híbrida RRF (`src/lib/search.ts`, `/api/context`)**:
   - Combina similaridade vetorial + busca lexical + expansão de 1 salto por `[[wikilinks]]`.
   - Entrega injeção cirúrgica apenas de notas validadas do Foco Ativo, reduzindo consumo de tokens.
4. **Integração Multi-IA (MCP Streamable HTTP + Web Researcher)**:
   - Servidor MCP oficial em `/api/mcp` (`@modelcontextprotocol/sdk`).
   - Agente Pesquisador Web gratuito (`/api/research`) usando Jina Reader (`r.jina.ai`), Cheerio + Turndown e Wikipedia OpenSearch.
5. **Workspace Obsidian + Mapa Estelar 3D Determinístico**:
   - Painéis redimensionáveis (`react-resizable-panels`), editor Tiptap + Markdown + `[[wikilinks]]` clicáveis, Command Palette (`Ctrl+K` / `Cmd+K`) e exportação `.zip` compatível com Obsidian Desktop (`/api/export`).
   - Motor WebGL 60 FPS com RNG determinístico (FNV-1a + Mulberry32), `InstancedMesh` para 2.200 estrelas, shaders GLSL para disco de acreção dos Buracos Negros, Bloom seletivo e câmera Fly-To.

## Stack Open Source Utilizada

- `vercel/ai` + `@ai-sdk/google` — Vercel AI SDK (Apache-2.0)
- `modelcontextprotocol/typescript-sdk` — Servidor MCP Streamable HTTP (MIT / Apache-2.0)
- `pmndrs/react-three-fiber`, `pmndrs/drei`, `pmndrs/react-postprocessing`, `mrdoob/three.js` — Motor 3D WebGL (MIT)
- `bvaughn/react-resizable-panels`, `ueberdosis/tiptap`, `pacocoursey/cmdk`, `motiondivision/motion`, `pmndrs/zustand` — Workspace Obsidian & Motion (MIT)
- `jina-ai/reader`, `cheeriojs/cheerio`, `mixmark-io/turndown` — Pesquisa & Extração Web Gratuita (MIT / Apache-2.0)
- `drizzle-team/drizzle-orm` + `@neondatabase/serverless` + `@vercel/blob` — Persistência Cloud & Schema pgvector (Apache-2.0 / MIT)