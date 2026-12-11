import { computeNoteVisualParams, slugify } from './cosmic-rng';
import { computeContentHash, computeLocalEmbedding, extractWikilinks } from './search';
import type { ActiveFocusProfile, AgentLogEntry, KnowledgeStage, VaultNote, VaultState } from './types';

interface SeedNoteInput {
  title: string;
  nicho: string;
  assunto: string;
  subtema: string;
  stage: KnowledgeStage;
  tags: string[];
  sourceUrl?: string;
  sourceAgent: string;
  focusIds: string[];
  summary: string;
  contentMd: string;
}

const FOCUS_PROFILES: ActiveFocusProfile[] = [
  {
    id: 'focus-ai-agents',
    slug: 'orquestracao-ia-mcp',
    name: 'Orquestração IA & MCP',
    description: 'Contexto cirúrgico para agentes autônomos, Gatekeeper, RAG híbrido e protocolo MCP.',
    nichoFilter: ['Engenharia de IA'],
    assuntoFilter: [],
    tagFilter: ['mcp', 'gatekeeper', 'rag', 'ai-sdk'],
    accentColor: '#38bdf8',
    isActive: true,
    maxContextTokens: 3200,
    updatedAt: '2026-12-11T12:00:00.000Z',
  },
  {
    id: 'focus-webgl-cosmos',
    slug: 'motor-3d-webgl',
    name: 'Motor 3D & Shaders 60 FPS',
    description: 'InstancedMesh, shaders GLSL, câmera Fly-To e geração procedural determinística.',
    nichoFilter: ['WebGL & Universo 3D'],
    assuntoFilter: [],
    tagFilter: ['threejs', 'r3f', 'shaders', 'lod'],
    accentColor: '#f59e0b',
    isActive: false,
    maxContextTokens: 3200,
    updatedAt: '2026-12-11T12:00:00.000Z',
  },
  {
    id: 'focus-full-system',
    slug: 'sistema-pkm-completo',
    name: 'Arquitetura PKM Full-Stack',
    description: 'Visão sistêmica combinando taxonomia, ciclo de vida e stack custo zero na Vercel.',
    nichoFilter: ['Arquitetura & Produto', 'Engenharia de IA'],
    assuntoFilter: [],
    tagFilter: ['vercel', 'pgvector', 'obsidian'],
    accentColor: '#34d399',
    isActive: false,
    maxContextTokens: 4000,
    updatedAt: '2026-12-11T12:00:00.000Z',
  },
];

const SEED_INPUTS: SeedNoteInput[] = [
  // GALÁXIA 1: Engenharia de IA
  {
    title: 'Protocolo Gatekeeper e Anti-Duplicidade',
    nicho: 'Engenharia de IA',
    assunto: 'Pipelines de Ingestão',
    subtema: 'Triagem & Merge',
    stage: '02_Vault_Validado',
    tags: ['gatekeeper', 'anti-duplicidade', 'json-schema', 'triagem'],
    sourceAgent: 'Antigravity Architect',
    focusIds: ['focus-ai-agents', 'focus-full-system'],
    summary: 'Camada obrigatória de triagem que classifica taxonomia, bloqueia prompt injections e decide entre criação ou merge inteligente.',
    contentMd: `# Protocolo Gatekeeper e Anti-Duplicidade

Toda informação externa (conversas, web scraping ou notas rápidas) passa pelo **Agente Gatekeeper** antes de tocar o Vault.

## Regras Inegociáveis
1. **Classificação Automática**: Extrair \`nicho\`, \`assunto\`, \`subtema\`, \`tags\`, \`fonte\` e \`agente_origem\`.
2. **Detecção de Duplicidade em 2 Estágios**:
   - Hash exato do conteúdo normalizado (\`SHA-256 / FNV\`).
   - Similaridade semântica via [[Busca Híbrida RRF e pgvector]] acima de \`0.82\`.
3. **Merge Inteligente**: Se o tema já existe, o sistema cria um snapshot em \`note_revisions\` e enriquece o documento existente sem duplicar nós no [[Mapa Estelar Determinístico]].

## Conexões Relacionadas
- [[Injeção Cirúrgica de Contexto MCP]]
- [[Ciclo de Vida do Conhecimento]]`,
  },
  {
    title: 'Injeção Cirúrgica de Contexto MCP',
    nicho: 'Engenharia de IA',
    assunto: 'Model Context Protocol',
    subtema: 'Roteamento de Agentes',
    stage: '02_Vault_Validado',
    tags: ['mcp', 'ai-sdk', 'context-window', 'antigravity'],
    sourceAgent: 'Antigravity Architect',
    focusIds: ['focus-ai-agents'],
    summary: 'Contrato Streamable HTTP (/api/mcp) e REST (/api/context) que injeta apenas notas validadas do Foco Ativo.',
    contentMd: `# Injeção Cirúrgica de Contexto MCP

Para evitar desperdício de tokens e alucinações, agentes externos nunca recebem o Vault inteiro.

## Fluxo de Contexto
- **Filtro Primário**: Apenas documentos em \`02_Vault_Validado\` ganham prioridade máxima.
- **Chave de Foco Ativo**: Restringe o escopo espacial e semântico ao projeto selecionado no momento.
- **Transporte Padrão**: \`WebStandardStreamableHTTPServerTransport\` em \`/api/mcp\` expondo tools como \`get_active_focus_context\`, \`search_vault\` e \`ingest_knowledge\`.

## Conexões
- [[Protocolo Gatekeeper e Anti-Duplicidade]]
- [[Busca Híbrida RRF e pgvector]]`,
  },
  {
    title: 'Busca Híbrida RRF e pgvector',
    nicho: 'Engenharia de IA',
    assunto: 'Memória & Recuperação',
    subtema: 'RAG Híbrido',
    stage: '02_Vault_Validado',
    tags: ['pgvector', 'rag', 'rrf', 'embeddings'],
    sourceAgent: 'Antigravity Architect',
    focusIds: ['focus-ai-agents', 'focus-full-system'],
    summary: 'Fusão de similaridade vetorial (HNSW), busca lexical (TSVECTOR) e expansão de 1 salto por wikilinks.',
    contentMd: `# Busca Híbrida RRF e pgvector

Busca vetorial pura falha em identificadores exatos (nomes de APIs, flags, slugs). A combinação **Reciprocal Rank Fusion (RRF)** une:

1. **Vetor Denso (Cosine Similarity)**: Captura intenção semântica em Português e Inglês.
2. **Full-Text Search (GIN / TSVECTOR)**: Garante precisão em termos técnicos exatos.
3. **Expansão em Grafo (1-Hop Wikilinks)**: Notas ligadas via \`[[wikilinks]]\` aos top-3 resultados recebem boost contextual.

Veja também [[Injeção Cirúrgica de Contexto MCP]] e [[Schema PostgreSQL Custo Zero]].`,
  },
  {
    title: 'Agentes Pesquisadores com Jina Reader e Cheerio',
    nicho: 'Engenharia de IA',
    assunto: 'Pipelines de Ingestão',
    subtema: 'Web Scraping Gratuito',
    stage: '01_Em_Estudo',
    tags: ['jina-reader', 'cheerio', 'turndown', 'pesquisa-web'],
    sourceUrl: 'https://github.com/jina-ai/reader',
    sourceAgent: 'Web Researcher',
    focusIds: ['focus-ai-agents'],
    summary: 'Pipeline zero-cost para converter URLs e documentações técnicas em Markdown limpo antes da triagem Gatekeeper.',
    contentMd: `# Agentes Pesquisadores com Jina Reader e Cheerio

Em estudo para padronizar a leitura gratuita de páginas sem depender de APIs pagas:

- **Camada 1**: Prefixo \`https://r.jina.ai/<url>\` retorna Markdown limpo pronto para LLMs.
- **Camada 2 (Fallback)**: \`fetch\` nativo + \`cheerio\` removendo \`<script>\`, \`<nav>\`, \`<footer>\` + \`turndown\` para Markdown.
- **Sanitização**: Remoção de padrões de *prompt injection* antes de enviar ao [[Protocolo Gatekeeper e Anti-Duplicidade]].`,
  },

  // GALÁXIA 2: WebGL & Universo 3D
  {
    title: 'Mapa Estelar Determinístico',
    nicho: 'WebGL & Universo 3D',
    assunto: 'Geração Procedural',
    subtema: 'RNG por Seed',
    stage: '02_Vault_Validado',
    tags: ['threejs', 'r3f', 'rng', 'procedural'],
    sourceAgent: 'WebGL Specialist',
    focusIds: ['focus-webgl-cosmos'],
    summary: 'Mapeamento determinístico via FNV-1a + Mulberry32 garantindo que cada nota mantenha órbita, cor e estrutura consistentes.',
    contentMd: `# Mapa Estelar Determinístico

Cada nota gera uma semente imutável a partir do seu \`slug\` usando **FNV-1a 32-bit** alimentando um gerador **Mulberry32**.

## Mapeamento Lógico
- **Galáxias**: Nichos principais formam braços espirais distintos.
- **Estrelas**: Assuntos centrais cujo raio e temperatura espectral crescem conforme o número de \`[[wikilinks]]\`.
- **Planetas & Luas**: Notas em \`01_Em_Estudo\` (vulcânicos/rochosos) vs \`02_Vault_Validado\` (biosfera, atmosfera Fresnel, anéis e luas).
- **Buracos Negros**: Itens em \`00_Inbox_Cru\` aguardando revisão.

Conectado a [[Otimização 60 FPS com InstancedMesh e LOD]] e [[Shaders de Disco de Acreção e Atmosfera]].`,
  },
  {
    title: 'Otimização 60 FPS com InstancedMesh e LOD',
    nicho: 'WebGL & Universo 3D',
    assunto: 'Performance WebGL',
    subtema: 'Instancing & Culling',
    stage: '02_Vault_Validado',
    tags: ['threejs', 'instancedmesh', 'lod', '60fps'],
    sourceAgent: 'WebGL Specialist',
    focusIds: ['focus-webgl-cosmos'],
    summary: 'Estratégias de draw-call batching, campos estelares instanciados e controle adaptativo de pixel ratio.',
    contentMd: `# Otimização 60 FPS com InstancedMesh e LOD

Para escalar o universo para milhares de notas no navegador:

- **Field Stars**: 2.500+ estrelas de fundo e poeira galáctica em um único \`THREE.InstancedMesh\` (1 draw call).
- **DPR Adaptativo**: \`dpr={[1, 1.75]}\` evitando sobrecarga em telas Retina 4K.
- **Bloom Seletivo**: \`EffectComposer\` com \`mipmapBlur\` e \`luminanceThreshold={0.85}\` para acender apenas estrelas, filamentos e o Radar de Foco Ativo.

Relacionado: [[Mapa Estelar Determinístico]].`,
  },
  {
    title: 'Shaders de Disco de Acreção e Atmosfera',
    nicho: 'WebGL & Universo 3D',
    assunto: 'GLSL & Efeitos Visuais',
    subtema: 'Custom Shaders',
    stage: '01_Em_Estudo',
    tags: ['shaders', 'glsl', 'bloom', 'black-hole'],
    sourceAgent: 'WebGL Specialist',
    focusIds: ['focus-webgl-cosmos'],
    summary: 'Experimentos com efeito Fresnel para atmosferas de planetas validados e rotação diferencial em buracos negros.',
    contentMd: `# Shaders de Disco de Acreção e Atmosfera

Notas de laboratório WebGL:

- **Buraco Negro (00_Inbox_Cru)**: Núcleo preto absoluto com anel de acreção em shader aditivo e partículas orbitando em velocidade crescente perto do horizonte de eventos.
- **Planetas Validados (02_Vault_Validado)**: Halo atmosférico Fresnel + anéis translúcidos inclinados pelo \`ringTilt\` da seed.

Ver [[Mapa Estelar Determinístico]].`,
  },

  // GALÁXIA 3: Arquitetura & Produto
  {
    title: 'Ciclo de Vida do Conhecimento',
    nicho: 'Arquitetura & Produto',
    assunto: 'Metodologia PKM',
    subtema: 'Maturação em 3 Estágios',
    stage: '02_Vault_Validado',
    tags: ['obsidian', 'pkm', 'lifecycle', 'workflow'],
    sourceAgent: 'Product Architect',
    focusIds: ['focus-full-system', 'focus-ai-agents'],
    summary: 'Separação estrita entre 00_Inbox_Cru, 01_Em_Estudo e 02_Vault_Validado com botão de promoção na interface.',
    contentMd: `# Ciclo de Vida do Conhecimento

Nenhum rascunho entra diretamente como verdade absoluta para os agentes.

## Os 3 Estágios
1. **00_Inbox_Cru**: Matéria-prima bruta. Aparece no espaço como **Buraco Negro** atraindo fragmentos pendentes.
2. **01_Em_Estudo**: Laboratório ativo. Aparece como **Planeta em Formação** (rochoso/vulcânico).
3. **02_Vault_Validado**: Fonte da Verdade. Ao clicar em **Validar**, o astro ganha atmosfera, anéis/luas e prioridade máxima na [[Injeção Cirúrgica de Contexto MCP]].`,
  },
  {
    title: 'Schema PostgreSQL Custo Zero',
    nicho: 'Arquitetura & Produto',
    assunto: 'Infraestrutura Vercel',
    subtema: 'Neon + Vercel Blob',
    stage: '02_Vault_Validado',
    tags: ['vercel', 'neon', 'drizzle', 'pgvector', 'blob'],
    sourceAgent: 'Product Architect',
    focusIds: ['focus-full-system'],
    summary: 'Persistência gratuita combinando Vercel Blob Private Store, Drizzle ORM e Neon Postgres com pgvector.',
    contentMd: `# Schema PostgreSQL Custo Zero

Arquitetura desenhada para rodar **100% no plano Hobby gratuito da Vercel**:

- **Vercel Fluid Compute (Node.js 24/26)**: Substitui o antigo Edge runtime com timeout estendido de 300s para pipelines de pesquisa e streaming MCP.
- **Vercel Blob Private Store**: Armazena snapshots do Vault e arquivos Markdown exportáveis sem custo inicial.
- **Neon Postgres + pgvector**: Schema tipado com Drizzle ORM em \`src/db/schema.ts\` pronto para escala vetorial com índice HNSW.

Conectado a [[Busca Híbrida RRF e pgvector]] e [[Exportação Bidirecional Obsidian]].`,
  },
  {
    title: 'Exportação Bidirecional Obsidian',
    nicho: 'Arquitetura & Produto',
    assunto: 'Metodologia PKM',
    subtema: 'Zero Lock-in',
    stage: '01_Em_Estudo',
    tags: ['obsidian', 'markdown', 'yaml', 'export'],
    sourceAgent: 'Product Architect',
    focusIds: ['focus-full-system'],
    summary: 'Geração de pacote ZIP com pastas 00_Inbox_Cru / 01_Em_Estudo / 02_Vault_Validado e YAML Frontmatter padrão Obsidian.',
    contentMd: `# Exportação Bidirecional Obsidian

Para garantir soberania total dos dados, o endpoint \`/api/export\` empacota todo o Vault em arquivos \`.md\` puros com YAML Frontmatter compatíveis com o Obsidian Desktop.`,
  },

  // BURACOS NEGROS (00_Inbox_Cru) - prontos para o usuário revisar e validar!
  {
    title: 'Rascunho: Reranking com Cross-Encoder Local',
    nicho: 'Engenharia de IA',
    assunto: 'Memória & Recuperação',
    subtema: 'Reranking',
    stage: '00_Inbox_Cru',
    tags: ['rerank', 'rag', 'otimizacao'],
    sourceAgent: 'Chat Capture',
    focusIds: ['focus-ai-agents'],
    summary: 'Ideia bruta capturada de conversa sobre aplicar reranking nos top-20 chunks antes de injetar no MCP.',
    contentMd: `# Rascunho: Reranking com Cross-Encoder Local

Ideia rápida capturada durante brainstorming:
- Depois da [[Busca Híbrida RRF e pgvector]], aplicar um passo leve de reranking por cobertura de entidades e densidade de \`[[wikilinks]]\`.
- Validar se reduz ainda mais os tokens enviados para o Antigravity.`,
  },
  {
    title: 'Captura: Câmera Orbital com Curvas Catmull-Rom',
    nicho: 'WebGL & Universo 3D',
    assunto: 'Geração Procedural',
    subtema: 'Navegação Cinematográfica',
    stage: '00_Inbox_Cru',
    tags: ['camera', 'threejs', 'fly-to', 'ux'],
    sourceAgent: 'Brainstorm',
    focusIds: ['focus-webgl-cosmos'],
    summary: 'Nota crua sobre interpolar a câmera em arco orbital suave ao clicar em um planeta no mapa estelar.',
    contentMd: `# Captura: Câmera Orbital com Curvas Catmull-Rom

Ao clicar em um astro no [[Mapa Estelar Determinístico]]:
- Calcular ponto intermediário elevado acima do plano galáctico para evitar atravessar estrelas no caminho.
- Sincronizar abertura do painel Markdown lateral.`,
  },
  {
    title: 'Inbox: Conectar Claude Desktop e Cursor via MCP',
    nicho: 'Arquitetura & Produto',
    assunto: 'Infraestrutura Vercel',
    subtema: 'Clientes MCP',
    stage: '00_Inbox_Cru',
    tags: ['mcp', 'cursor', 'claude', 'integracao'],
    sourceAgent: 'Quick Capture',
    focusIds: ['focus-full-system', 'focus-ai-agents'],
    summary: 'Snippet de configuração JSON para apontar clientes MCP externos diretamente para /api/mcp.',
    contentMd: `# Inbox: Conectar Claude Desktop e Cursor via MCP

Testar a URL \`https://<seu-dominio>.vercel.app/api/mcp\` usando transporte **Streamable HTTP** para ler [[Injeção Cirúrgica de Contexto MCP]] diretamente do editor.`,
  },
];

export function createInitialSeedVault(): VaultState {
  const allNichos = Array.from(new Set(SEED_INPUTS.map((n) => n.nicho)));
  const now = new Date().toISOString();

  const notes: VaultNote[] = SEED_INPUTS.map((item, idx) => {
    const slug = slugify(item.title);
    const assuntosInNicho = Array.from(
      new Set(SEED_INPUTS.filter((s) => s.nicho === item.nicho).map((s) => s.assunto))
    );
    const siblingIndex = SEED_INPUTS.slice(0, idx).filter(
      (s) => s.nicho === item.nicho && s.assunto === item.assunto
    ).length;

    const wikilinks = extractWikilinks(item.contentMd);
    const visual = computeNoteVisualParams({
      slug,
      nicho: item.nicho,
      assunto: item.assunto,
      stage: item.stage,
      wikilinksCount: wikilinks.length,
      allNichos,
      assuntosInNicho,
      siblingIndex,
    });

    const embedding = computeLocalEmbedding(
      `${item.title} ${item.nicho} ${item.assunto} ${item.subtema} ${item.tags.join(' ')} ${item.contentMd}`
    );

    return {
      id: `note-${slug}`,
      slug,
      title: item.title,
      summary: item.summary,
      contentMd: item.contentMd,
      nicho: item.nicho,
      assunto: item.assunto,
      subtema: item.subtema,
      stage: item.stage,
      tags: item.tags,
      wikilinks,
      sourceUrl: item.sourceUrl ?? null,
      sourceAgent: item.sourceAgent,
      confidence: item.stage === '02_Vault_Validado' ? 0.96 : item.stage === '01_Em_Estudo' ? 0.82 : 0.65,
      contentHash: computeContentHash(item.contentMd),
      version: 1,
      focusIds: item.focusIds,
      visual,
      embedding,
      createdAt: now,
      updatedAt: now,
      validatedAt: item.stage === '02_Vault_Validado' ? now : null,
    };
  });

  const agentLogs: AgentLogEntry[] = [
    {
      id: 'log-seed-1',
      agentName: 'Gatekeeper-v2',
      action: 'GATEKEEPER_CREATE',
      noteId: notes[0]?.id,
      noteTitle: notes[0]?.title,
      details: 'Vault inicializado com 3 Galáxias, planetas validados, planetas em formação e 3 Buracos Negros na Inbox.',
      tokensSaved: 1840,
      createdAt: now,
    },
    {
      id: 'log-seed-2',
      agentName: 'Antigravity MCP',
      action: 'CONTEXT_INJECT',
      details: 'Foco Ativo "Orquestração IA & MCP" pronto para injeção cirúrgica via /api/context e /api/mcp.',
      tokensSaved: 2650,
      createdAt: now,
    },
  ];

  return {
    notes,
    revisions: [],
    focusProfiles: FOCUS_PROFILES,
    agentLogs,
    lastSyncedAt: now,
  };
}
