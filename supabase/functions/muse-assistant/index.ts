/**
 * @file supabase/functions/muse-assistant/index.ts
 * @description Supabase Edge Function (Deno) — proxy seguro para IA no GestorLucro.
 *
 * Provedores suportados automaticamente via Secrets do Supabase:
 *   1. Google Gemini (recomendado / camada gratuita — usa @google/genai + Interactions API):
 *        GEMINI_API_KEY=AIza...
 *      Modelos padrão: gemini-helium (análise/foto/chat) e gemini-3.5-flash-lite (extração texto).
 *   2. Meta Muse (Meta Model API):
 *        MODEL_API_KEY=LLM_...
 *      Modelos padrão: muse-spark-1.3 e muse-ember-1.1.
 *
 * Ações suportadas:
 *   - `extrair_compra`: extrai 1 compra estruturada de texto livre
 *   - `extrair_itens_foto`: lê foto (anúncio, nota, cupom, lista) e extrai 1 ou mais itens
 *   - `sugerir_preco`: sugere 3 faixas de preço para um produto em estoque
 *   - `consultar`: consultor financeiro + detecção de pedidos para adicionar itens no chat
 */

import { GoogleGenAI } from 'npm:@google/genai@^3.8.0';
import { createClient } from 'npm:@supabase/supabase-js@2';

const ALLOWED_ORIGIN = Deno.env.get('ALLOWED_ORIGIN')?.trim() || '*';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': ALLOWED_ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'X-Content-Type-Options': 'nosniff',
};

const MIME_IMAGENS_PERMITIDOS = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/heic',
  'image/heif',
]);
const MAX_TEXTO_CHARS = 4000;
const MAX_IMAGEM_DATAURL_CHARS = 8_000_000; // ~6 MB em base64

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
  });
}

type AcaoMuse = 'extrair_compra' | 'extrair_itens_foto' | 'sugerir_preco' | 'consultar';

interface MensagemChat {
  role: 'user' | 'assistant';
  content: string;
}

interface PayloadRequisicao {
  acao: AcaoMuse;
  texto?: string;
  imagemDataUrl?: string;
  mensagem?: string;
  historico?: MensagemChat[];
  produto?: {
    nomeProduto: string;
    valorCompra: number;
    diasEmEstoque: number;
    detalhes?: string;
  };
  contexto?: Record<string, unknown>;
}

// ─── JSON Schemas para saídas estruturadas (Gemini Interactions API) ─────────

const SCHEMA_ITEM_COMPRA = {
  type: 'object',
  properties: {
    nomeProduto: { type: 'string' },
    valorCompra: { type: 'number' },
    dataCompra: { type: 'string', description: 'Formato DD/MM/AAAA' },
    detalhes: { type: 'string' },
    observacao: { type: 'string' },
  },
  required: ['nomeProduto', 'valorCompra', 'dataCompra', 'detalhes', 'observacao'],
};

const SCHEMA_EXTRACAO_FOTO = {
  type: 'object',
  properties: {
    resumo: { type: 'string' },
    itens: { type: 'array', items: SCHEMA_ITEM_COMPRA },
  },
  required: ['resumo', 'itens'],
};

const SCHEMA_SUGESTAO_PRECO = {
  type: 'object',
  properties: {
    rapido: {
      type: 'object',
      properties: { preco: { type: 'number' }, rotulo: { type: 'string' } },
      required: ['preco', 'rotulo'],
    },
    recomendado: {
      type: 'object',
      properties: { preco: { type: 'number' }, rotulo: { type: 'string' } },
      required: ['preco', 'rotulo'],
    },
    margemAlta: {
      type: 'object',
      properties: { preco: { type: 'number' }, rotulo: { type: 'string' } },
      required: ['preco', 'rotulo'],
    },
    justificativa: { type: 'string' },
  },
  required: ['rapido', 'recomendado', 'margemAlta', 'justificativa'],
};

const SCHEMA_CONSULTA = {
  type: 'object',
  properties: {
    resposta: { type: 'string' },
    itensSugeridos: { type: 'array', items: SCHEMA_ITEM_COMPRA },
  },
  required: ['resposta', 'itensSugeridos'],
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function separarDataUrl(dataUrl: string): { mimeType: string; data: string } {
  if (dataUrl.length > MAX_IMAGEM_DATAURL_CHARS) {
    throw new Error('Imagem muito grande. Envie uma imagem menor que 6 MB.');
  }
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(dataUrl);
  if (!match) {
    throw new Error('Imagem inválida. Envie um data URL base64 válido.');
  }
  const mimeType = match[1].toLowerCase();
  if (!MIME_IMAGENS_PERMITIDOS.has(mimeType)) {
    throw new Error('Formato de imagem não suportado. Use JPG, PNG ou WebP.');
  }
  return { mimeType, data: match[2].replace(/\s+/g, '') };
}

function extrairBlocoJson(texto: string): Record<string, unknown> {
  const limpo = texto
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  try {
    return JSON.parse(limpo) as Record<string, unknown>;
  } catch {
    const inicio = limpo.indexOf('{');
    const fim = limpo.lastIndexOf('}');
    if (inicio !== -1 && fim > inicio) {
      return JSON.parse(limpo.slice(inicio, fim + 1)) as Record<string, unknown>;
    }
    throw new Error('Não foi possível interpretar o JSON retornado pelo modelo.');
  }
}

// ─── Provedor 1: Google Gemini (SDK @google/genai + Interactions API) ────────

async function chamarGemini(params: {
  apiKey: string;
  model: string;
  systemPrompt: string;
  input: unknown;
  schema?: Record<string, unknown>;
}): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: params.apiKey });

  const req: Record<string, unknown> = {
    model: params.model,
    system_instruction: params.systemPrompt,
    input: params.input,
    store: false,
  };

  if (params.schema) {
    req.response_format = {
      type: 'text',
      mime_type: 'application/json',
      schema: params.schema,
    };
  }

  // deno-lint-ignore no-explicit-any
  const interaction = await (ai.interactions as any).create(req);
  const texto = typeof interaction?.output_text === 'string' ? interaction.output_text.trim() : '';
  if (!texto) {
    throw new Error('O modelo Gemini retornou uma resposta vazia.');
  }
  return texto;
}

// ─── Provedor 2: Meta Model API / OpenAI-compatível ──────────────────────────

async function chamarMetaChat(params: {
  apiKey: string;
  baseUrl: string;
  model: string;
  systemPrompt: string;
  messages: { role: 'user' | 'assistant'; content: unknown }[];
  expectJson?: boolean;
}): Promise<string> {
  const url = `${params.baseUrl.replace(/\/$/, '')}/chat/completions`;

  const body: Record<string, unknown> = {
    model: params.model,
    messages: [{ role: 'system', content: params.systemPrompt }, ...params.messages],
  };

  if (params.expectJson) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`,
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const detalhe = await res.text().catch(() => '');
    console.error('[muse-assistant] chat/completions falhou:', res.status, detalhe.slice(0, 300));
    if (params.expectJson && res.status === 400 && /response_format/i.test(detalhe)) {
      return chamarMetaChat({ ...params, expectJson: false });
    }
    throw new Error(`Falha ao consultar o provedor de IA (HTTP ${res.status}).`);
  }

  const data = (await res.json()) as {
    choices?: { message?: { content?: string | null } }[];
  };

  const content = data.choices?.[0]?.message?.content?.trim();
  if (!content) {
    throw new Error('O modelo Muse retornou uma resposta vazia.');
  }
  return content;
}

async function chamarMetaVisao(params: {
  apiKey: string;
  baseUrl: string;
  model: string;
  systemPrompt: string;
  textoUsuario: string;
  imagemDataUrl: string;
}): Promise<string> {
  const base = params.baseUrl.replace(/\/$/, '');

  if (base.includes('api.meta.ai')) {
    const responsesRes = await fetch(`${base}/responses`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`,
      },
      body: JSON.stringify({
        model: params.model,
        instructions: params.systemPrompt,
        input: [
          {
            type: 'message',
            role: 'user',
            content: [
              { type: 'input_text', text: params.textoUsuario },
              { type: 'input_image', image_url: params.imagemDataUrl },
            ],
          },
        ],
      }),
    });

    if (responsesRes.ok) {
      const data = (await responsesRes.json()) as {
        output_text?: string;
        output?: { content?: { type?: string; text?: string }[] }[];
      };

      if (typeof data.output_text === 'string' && data.output_text.trim()) {
        return data.output_text.trim();
      }

      const partes: string[] = [];
      for (const bloco of data.output ?? []) {
        for (const item of bloco.content ?? []) {
          if (typeof item.text === 'string' && item.text.trim()) {
            partes.push(item.text.trim());
          }
        }
      }
      if (partes.length > 0) {
        return partes.join('\n');
      }
    } else {
      const errResp = await responsesRes.text().catch(() => '');
      console.error('[muse-assistant] /responses falhou:', responsesRes.status, errResp);
    }
  }

  return chamarMetaChat({
    apiKey: params.apiKey,
    baseUrl: params.baseUrl,
    model: params.model,
    systemPrompt: params.systemPrompt,
    messages: [
      {
        role: 'user',
        content: [
          { type: 'text', text: params.textoUsuario },
          { type: 'image_url', image_url: { url: params.imagemDataUrl } },
        ],
      },
    ],
    expectJson: true,
  });
}

// ─── Handler Principal ───────────────────────────────────────────────────────

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Método não permitido.' }, 405);
  }

  // 1. Valida sessão autenticada do Supabase
  const authHeader = req.headers.get('Authorization');
  if (!authHeader) {
    return jsonResponse({ error: 'Sessão não autenticada.' }, 401);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    global: { headers: { Authorization: authHeader } },
  });

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return jsonResponse({ error: 'Token de usuário inválido ou expirado.' }, 401);
  }

  // 2. Seleciona provedor: Gemini (se GEMINI_API_KEY estiver configurada) ou Meta Muse
  const geminiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  const metaKey = (Deno.env.get('MODEL_API_KEY') ?? Deno.env.get('META_MUSE_API_KEY'))?.trim();
  const usandoGemini = Boolean(geminiKey);

  if (!geminiKey && !metaKey) {
    return jsonResponse(
      {
        error:
          'Configure GEMINI_API_KEY (gratuito no Google AI Studio) ou MODEL_API_KEY nos secrets do Supabase.',
        code: 'MUSE_NOT_CONFIGURED',
      },
      503
    );
  }

  const baseUrlRaw = (Deno.env.get('MUSE_BASE_URL') ?? 'https://api.meta.ai/v1').trim();
  if (!baseUrlRaw.startsWith('https://')) {
    return jsonResponse({ error: 'Configuração de endpoint inválida.' }, 500);
  }
  const baseUrl = baseUrlRaw;
  const modelAnalise =
    Deno.env.get('MUSE_MODEL_ANALISE') ?? (usandoGemini ? 'gemini-helium' : 'muse-spark-1.3');
  const modelExtracao =
    Deno.env.get('MUSE_MODEL_EXTRACAO') ??
    (usandoGemini ? 'gemini-3.5-flash-lite' : 'muse-ember-1.1');

  let payload: PayloadRequisicao;
  try {
    payload = (await req.json()) as PayloadRequisicao;
  } catch {
    return jsonResponse({ error: 'JSON da requisição inválido.' }, 400);
  }

  const hojeBr = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

  try {
    // ─── Ação 1: Extração estruturada de 1 compra por texto ────────────────
    if (payload.acao === 'extrair_compra') {
      const texto = payload.texto?.trim();
      if (!texto || texto.length > MAX_TEXTO_CHARS) {
        return jsonResponse(
          { error: `Informe um texto válido (até ${MAX_TEXTO_CHARS} caracteres).` },
          400
        );
      }

      const systemPrompt = [
        'Você é um extrator de dados estruturados para o app GestorLucro (português do Brasil).',
        `Data de referência de hoje: ${hojeBr}.`,
        'Extraia os campos de uma compra de estoque a partir do texto do usuário.',
        '- nomeProduto: nome conciso do produto',
        '- valorCompra: número em reais (ex: 2450.5) ou 0 se não informado',
        '- dataCompra: DD/MM/AAAA (se disser "ontem", calcule; sem data, use hoje)',
        '- detalhes: características como cor, capacidade, estado, acessórios',
        '- observacao: fornecedor, forma de pagamento ou notas internas',
      ].join('\n');

      const resposta = usandoGemini
        ? await chamarGemini({
            apiKey: geminiKey!,
            model: modelExtracao,
            systemPrompt,
            input: texto,
            schema: SCHEMA_ITEM_COMPRA,
          })
        : await chamarMetaChat({
            apiKey: metaKey!,
            baseUrl,
            model: modelExtracao,
            systemPrompt,
            messages: [{ role: 'user', content: texto }],
            expectJson: true,
          });

      const dados = extrairBlocoJson(resposta);
      return jsonResponse({ modelo: modelExtracao, dados });
    }

    // ─── Ação 2: Extração de 1 ou vários itens a partir de FOTO ────────────
    if (payload.acao === 'extrair_itens_foto') {
      const imagemDataUrl = payload.imagemDataUrl?.trim();
      if (!imagemDataUrl) {
        return jsonResponse({ error: 'Envie uma imagem válida em formato data URL.' }, 400);
      }
      const { mimeType, data } = separarDataUrl(imagemDataUrl);

      const textoLimpo = payload.texto?.trim().slice(0, MAX_TEXTO_CHARS);
      const instrucao =
        textoLimpo ||
        'Identifique todos os produtos e valores visíveis nesta imagem para cadastrar como compras no estoque.';

      const systemPrompt = [
        'Você é o extrator visual do app Lucrando (português do Brasil).',
        `Data de referência de hoje: ${hojeBr}.`,
        'Analise a imagem enviada (foto de produto, print de anúncio, nota fiscal, cupom, recibo ou lista) junto da instrução do usuário.',
        'Extraia TODOS os itens compráveis/anunciados identificados:',
        '- Se o usuário informou um valor pago na legenda (ex: "comprei por 1450"), priorize esse valor como valorCompra.',
        '- Se a imagem tiver vários itens (ex: nota fiscal), liste cada item separadamente em "itens".',
        '- Se algum preço não estiver visível, coloque 0 em valorCompra.',
        '- Se não houver data, use a data de hoje no formato DD/MM/AAAA.',
      ].join('\n');

      let resposta: string;
      if (usandoGemini) {
        resposta = await chamarGemini({
          apiKey: geminiKey!,
          model: modelAnalise,
          systemPrompt,
          input: [
            { type: 'image', data, mime_type: mimeType },
            { type: 'text', text: instrucao },
          ],
          schema: SCHEMA_EXTRACAO_FOTO,
        });
      } else {
        resposta = await chamarMetaVisao({
          apiKey: metaKey!,
          baseUrl,
          model: modelAnalise,
          systemPrompt,
          textoUsuario: instrucao,
          imagemDataUrl: `data:${mimeType};base64,${data}`,
        });
      }

      const dados = extrairBlocoJson(resposta);
      return jsonResponse({ modelo: modelAnalise, dados });
    }

    // ─── Ação 3: Sugestão de preço para item em estoque ────────────────────
    if (payload.acao === 'sugerir_preco') {
      if (!payload.produto) {
        return jsonResponse({ error: 'Informe os dados do produto.' }, 400);
      }

      const systemPrompt = [
        'Você é um especialista em precificação e giro de estoque do app GestorLucro (português do Brasil).',
        'Com base no custo, tempo parado em estoque e histórico do usuário, sugira 3 faixas de preço realistas (rapido, recomendado, margemAlta) e uma justificativa de 2 a 3 frases objetivas.',
      ].join('\n');

      const promptUsuario = JSON.stringify({
        produto: payload.produto,
        resumoNegocio: payload.contexto ?? {},
      });

      const resposta = usandoGemini
        ? await chamarGemini({
            apiKey: geminiKey!,
            model: modelAnalise,
            systemPrompt,
            input: promptUsuario,
            schema: SCHEMA_SUGESTAO_PRECO,
          })
        : await chamarMetaChat({
            apiKey: metaKey!,
            baseUrl,
            model: modelAnalise,
            systemPrompt,
            messages: [{ role: 'user', content: promptUsuario }],
            expectJson: true,
          });

      const dados = extrairBlocoJson(resposta);
      return jsonResponse({ modelo: modelAnalise, dados });
    }

    // ─── Ação 4: Consultor financeiro conversacional + cadastro pelo chat ──
    if (payload.acao === 'consultar') {
      const mensagem = payload.mensagem?.trim();
      if (!mensagem || mensagem.length > MAX_TEXTO_CHARS) {
        return jsonResponse(
          { error: `Digite uma pergunta válida (até ${MAX_TEXTO_CHARS} caracteres).` },
          400
        );
      }

      const systemPrompt = [
        'Você é o Assistente de IA do Lucrando, consultor prático de estoque, precificação e lucro líquido (português do Brasil).',
        `Data de referência de hoje: ${hojeBr}.`,
        'Quando preencher "itensSugeridos":',
        '- APENAS quando o usuário pedir explicitamente para adicionar/cadastrar/registrar compra(s) ou produto(s) no estoque (ex: "adicione o PS4 que comprei por 1450").',
        '- Se o usuário estiver apenas fazendo uma pergunta analítica ou pedindo conselho, deixe "itensSugeridos" como [].',
        '- Use apenas os números reais do contexto fornecido (R$ no padrão brasileiro). Nunca invente vendas ou estoque.',
        '',
        'Contexto atual do negócio do usuário (JSON):',
        JSON.stringify(payload.contexto ?? {}),
      ].join('\n');

      const historicoRecente = (Array.isArray(payload.historico) ? payload.historico : [])
        .filter(
          (m): m is MensagemChat =>
            Boolean(m) &&
            (m.role === 'user' || m.role === 'assistant') &&
            typeof m.content === 'string'
        )
        .slice(-8)
        .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_TEXTO_CHARS) }));

      const bruto = usandoGemini
        ? await chamarGemini({
            apiKey: geminiKey!,
            model: modelAnalise,
            systemPrompt,
            input: [
              ...historicoRecente.map((m) => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                content: m.content,
              })),
              { role: 'user', content: mensagem },
            ],
            schema: SCHEMA_CONSULTA,
          })
        : await chamarMetaChat({
            apiKey: metaKey!,
            baseUrl,
            model: modelAnalise,
            systemPrompt,
            messages: [
              ...historicoRecente.map((m) => ({ role: m.role, content: m.content })),
              { role: 'user', content: mensagem },
            ],
            expectJson: true,
          });

      try {
        const parsed = extrairBlocoJson(bruto);
        const textoResposta =
          typeof parsed.resposta === 'string' && parsed.resposta.trim()
            ? parsed.resposta.trim()
            : bruto;
        const itensSugeridos = Array.isArray(parsed.itensSugeridos)
          ? parsed.itensSugeridos
          : [];
        return jsonResponse({ modelo: modelAnalise, resposta: textoResposta, itensSugeridos });
      } catch {
        return jsonResponse({ modelo: modelAnalise, resposta: bruto, itensSugeridos: [] });
      }
    }

    return jsonResponse({ error: 'Ação desconhecida.' }, 400);
  } catch (e) {
    const detalheInterno = e instanceof Error ? e.message : 'Erro desconhecido';
    console.error('[muse-assistant] erro:', detalheInterno);
    const ehErroValidacao =
      /imagem inválida|imagem muito grande|formato de imagem/i.test(detalheInterno);
    return jsonResponse(
      {
        error: ehErroValidacao
          ? detalheInterno
          : 'Não foi possível processar a solicitação no momento.',
      },
      ehErroValidacao ? 400 : 502
    );
  }
});
