# CONTEXTO.md — Handoff do Projeto LootLedger

> **Para continuar em outro PC (ex.: no notebook em casa):** abra esta pasta no Antigravity CLI (`agy`) e peça:
> *"Leia o `README.md` e o `CONTEXTO.md` para continuar de onde paramos."*

**Última atualização:** 31/12/2026
**Repositório privado:** `https://github.com/Roberto-Vinicius/Gestor-de-Lucro` (branch `main`)
**Projeto EAS / Expo:** `@robertovinicius0/estoque-app` (`projectId: ce5a4cc2-3ef7-4fb3-89b0-150b00bd61ce`)
**Projeto Supabase:** `https://xaxlonddtvqokunprnso.supabase.co`
**URLs Web (Cloudflare):**
- Cloudflare Pages (principal): `https://lootledger-br.pages.dev`
- Cloudflare Workers (anterior): `https://lootledger.rbt-negocios.workers.dev`

---

## 1. Resumo do App

**LootLedger** (*"Comprou, registrou, lucrou."*) é um aplicativo Expo SDK 58 / React Native 0.88 / Expo Router 58 / Zustand / Supabase (Web + Android + iOS) para gestão de compras, estoque desmembrado (lotes/acessórios), anúncios em lote (combos), vendas, emissão de comprovante/nota de venda e relatórios financeiros imprimíveis — com suporte offline-first.

---

## 2. Identidade Visual e Regras de UI (decisões firmadas)

- **Tema padrão:** **Claro** (`claro`), com suporte a **Escuro** e **Automático** (transição circular originada no botão pressionado via View Transitions API na Web e Reanimated no Nativo, além de deslize suave nos seletores de tema e menu).
- **Paleta base:**
  - Azul principal: `#2563EB` | Azul escuro: `#1E40AF` | Azul claro: `#60A5FA` | Azul suave: `#EFF6FF`
  - Fundo geral (claro): `#F8FAFC` | Cards: `#FFFFFF` | Bordas: `#E2E8F0`
  - Texto principal: `#0F172A` | Secundário: `#64748B` (mobile/app) e `#475569` (desktop claro `>= 1024px`)
  - Lucro realizado / Vendido: `#16A34A` (**verde estritamente reservado para lucro realizado e status Vendido — nunca usar verde em lucro potencial, badges decorativos ou status Anunciado**)
  - Prejuízo / confirmação destrutiva: `#DC2626`
  - Atenção / estoque parado: `#D97706` (mobile/app) e `#B45309` (desktop claro `>= 1024px`)
- **Tema escuro e mobile `< 1024px`:** mantêm seus próprios tokens e tamanhos originais — ajustes visuais desktop ficam estritamente isolados por `useIsDesktop()` (`Platform.OS === 'web' && width >= 1024`) e `@media (min-width: 1024px)`.
- **Sem degradês, sem neon, sem vidro fosco** nas telas internas do app. Cantos moderados (`8px` campos/botões, `12px` cards) e sombra leve (`SOMBRA_CARD`).
- **Exceção na tela de Login:** fundo animado azul estilo **PS3 XMB** com ondas de seda e partículas/brilhos (`src/components/XmbBackground.web.tsx` em Canvas 60fps + fallback nativo `src/components/XmbBackground.tsx`), botão de tema apenas com ícone de sol/lua e logo `BrandLogo` (`sobreAzul`) em branco com alto contraste.
- **Tipografia:** **Plus Jakarta Sans** na Web (carregada em `app/+html.tsx` com seletor seguro que não sobrescreve `Ionicons`) e `tabular-nums` nos valores numéricos. Porcentagens sempre formatadas em `pt-BR` com vírgula via `formatarPorcentagem` (`src/utils/format.ts`).
- **Ícones da interface:** **Phosphor Icons (`weight="bold"`)** via `phosphor-react-native` + `react-native-svg` centralizados em `src/components/AppIcon.tsx` (100% SVG vetorial, zero dependência de `.ttf` externo — funciona sem falhas no Cloudflare Pages, Vercel, Android e iOS).
- **Ícones do app:** Caixa de estoque aberta branca com seta de gráfico subindo azul claro (`#60A5FA`) sobre fundo `#2563EB`, gerados em `assets/` e `public/icons/` (`1024`, `512`, `192`, `180`, `64`, `32`, `16` + `favicon.svg`).
- **Status ativos do estoque (decisão explícita do usuário):** apenas **`Em estoque`** (`disponível`) e **`Anunciado`** (`anunciado`). *(Não exibir `Reservado` nos seletores/filtros.)*
- **Filtros:** botão compacto **"Filtros"** (com badge de ativos) que abre modal/lista (`src/components/FiltrosEstoqueModal.tsx`). Estado vazio com filtro ativo mostra *"Nenhum item neste filtro"* + botão *"Limpar filtros"*.
- **Navegação e Layout Responsivo:**
  - **Desktop Web (`>= 1024px`):** sidebar fixa permanente com indicador deslizante (Reanimated), **sem barra superior duplicada** (`headerShown: !isDesktop`), área de conteúdo centralizada em `max-width: 1100px` (`720px` no formulário de Nova compra), lista de itens em **2 colunas** no Início e no Estoque (com anúncios em lote ocupando a largura toda) e botão primário azul sempre à direita do secundário.
  - **Mobile (`< 1024px`):** barra inferior fixa (`MobileBottomBar.tsx` com Início, Estoque, botão central `+` para Nova compra / Registrar venda, Histórico e Relatórios) + Drawer no header, mantendo os tamanhos originais (`conteudo: 880`, `formulario: 620`, lista em 1 coluna).
- **Card de item (`CardCompra.tsx`):** destaca `Preço anunciado` em azul ou identifica `Custo` explicitamente; botão `Vender` limpo (sem seta, com hover na Web e alvo confortável), sem `<button>` aninhado (evita hydration error no Web).
- **Detalhe do item (bottom sheet no Início e Estoque):** quando o item possui foto, exibe a miniatura `88×88` arredondada à esquerda de `Custo alocado / Tipo / Preço anunciado`, deslocando os rótulos para a direita; oculta o bloco **Simulador de margem** quando o item tem custo zero (`valorCompra <= 0`).
- **Foto do item (`app/(drawer)/compra/novo.tsx`):** apenas upload por galeria/arquivo (e câmera no mobile) — **sem campo de URL manual**.
- **Confirmações destrutivas:** sempre via popup animado `ConfirmDialog.tsx` (nunca `Alert.alert` / `window.confirm`). No Histórico, ações secundárias agrupadas em menu `•••` separando `Editar` de `Excluir`/`Estornar`.

---

## 3. Funcionalidades Já Implementadas

1. **Login, Cadastro e Recuperação de Senha (`app/login.tsx`, `src/store/useAuthStore.ts`, `src/config/supabase.ts`):**
   - Fundo animado PS3 XMB com ondas azuis e brilhos (Web Canvas + Reanimated nativo, respeitando `prefers-reduced-motion`).
   - Cadastro exige confirmação de senha (`Repetir senha`) com validação em tempo real.
   - Recuperação de senha completa (`modo: 'recuperar'`, `detectSessionInUrl: Platform.OS === 'web'`, escuta do evento `PASSWORD_RECOVERY` e tela **Definir nova senha**).
2. **Início (Dashboard) e Estoque (`app/(drawer)/index.tsx`, `app/(drawer)/estoque.tsx`):**
   - KPIs (lucro mês com meta, lucro anual, margem média sobre faturamento calculada pelos totais, capital em estoque), alerta de itens parados, busca, botão de filtros, ordenação e bottom sheet de detalhes (com foto compacta e simulador de margem quando custo > 0).
   - Lucro potencial de itens anunciados exibido em azul (com label `custo zero` quando `valorCompra === 0`).
   - **Anúncio em Lote (Combo)** (`AnuncioLoteModal.tsx`, `CardAnuncioCombo.tsx`): botão `Anunciar em lote` na aba Estoque para escolher 2+ itens e anunciar com um único preço do combo (**sem ratear o valor nos itens**), exibindo card dedicado de combo anunciado (largura total no desktop), vínculo nos cards individuais e botão `Vender combo` que pré-preenche a tela de venda com todos os itens e o preço do combo.
3. **Compras & Desmembramento de Lotes (`app/(drawer)/compra/novo.tsx`):**
   - Formulário organizado em 4 cards (Dados, Valores e status, Foto, Extras), 1 coluna no mobile (`< 480px`), footer fixo de confirmação (`52px`), sugestões rápidas de categoria sem corte superior (`PS4`, `PS5`, `Xbox`, `Nintendo`, `Apple`, `PC` + existentes), atalhos `Hoje`/`Ontem` logo abaixo da data, título dinâmico na edição e retorno para a tela de origem (`origem`).
   - Modo **Desmembrar Lote** responsivo no mobile (chips de tipo com quebra de linha e campos empilhados sem overflow), com rateio igual ou *"Jogar restante no 1º item"* e conferência de soma.
   - Upload de foto (`src/utils/imagem.ts` → `escolherFotoItem`): otimiza a imagem e envia automaticamente para o **Supabase Storage** (`fotos-itens`), com fallback comprimido se offline ou sem bucket.
4. **Vendas em Combo, Pagamento & Comprovante (`app/(drawer)/venda/nova.tsx`, `src/components/NotaVendaModal.tsx`, `src/utils/notaVenda.ts`):**
   - Seleção múltipla de itens/acessórios na mesma venda, canal (`Marketplace`, `OLX`, `WhatsApp`, `Presencial`, `Outro`), custos extras (`lucro = venda - compra - custos`), forma de pagamento (`PIX`, `Dinheiro`, `Crédito`, `Débito`, `Parcelado`, `Transferência`, `Outro`).
   - Regra de custo zero na venda: se custo + custos extras = `0` e venda > `0`, lucro = 100%.
   - Geração de **Comprovante / Nota de Venda** (Imprimir/PDF protegido contra XSS com CSP, compartilhar no WhatsApp e copiar texto — nunca exibe custo ou lucro do vendedor).
5. **Histórico e Relatórios (`app/(drawer)/historico/index.tsx`, `app/(drawer)/relatorios/index.tsx`, `src/components/RelatorioImprimirModal.tsx`, `src/utils/relatorioImpressao.ts`):**
   - Filtros por período, estorno/exclusão com `ConfirmDialog`, gráficos `3M`/`6M`/`12M`, lucro por categoria (margem sobre faturamento pelos totais), top produtos, giro médio, formas de pagamento, exportação CSV protegida contra formula injection.
   - **Imprimir Relatório Mensal:** modal com seleção de mês, filtros funcionais para os itens em estoque (Status, Tipo e Categoria), prévia de KPIs e geração de relatório A4 organizado (faturamento, lucro líquido do mês, compras do mês, vendas do mês e estoque filtrado) via `iframe.srcdoc` seguro (Web) ou `Share.share` em texto (Mobile).
6. **Ajustes (`app/(drawer)/configuracoes.tsx`):**
   - Seletor de tema (`Claro | Escuro | Automático`) com destaque deslizante suave (Reanimated), meta mensal de lucro, alerta de item parado, status de sincronização offline e conta.
7. **Segurança (auditada com `claude-code-security-review`):**
   - RLS por `user_id = auth.uid()`, RPCs com `set search_path = public, pg_temp`, revogação de `anon`/`public`, escape HTML + CSP na nota e no relatório imprimível, sanitização CSV, UUID CSPRNG (`novoId()`), limpeza de cache local PII no logout, sanitização de mensagens de erro.
8. **Assistente IA (oculto/guardado):**
   - Código preservado em `app/(drawer)/assistente.tsx`, `src/services/museService.ts` e `supabase/functions/muse-assistant/index.ts`, desligado por padrão via `RECURSOS.assistenteIA: false` em `src/constants/index.ts`.

---

## 4. Registro do que foi feito em 31/12/2026

- **`d740186`** — Fundo animado PS3 XMB azul com brilhos no login, confirmação de senha no cadastro, recuperação de senha completa, botão de tema só com ícone e logo legível no modo claro; miniatura da foto no modal de detalhes do item; relatório mensal imprimível com compras/vendas do mês, faturamento, lucro e estoque com filtros funcionais.
- **`6b5650c`** — Ajustes de design exclusivamente para desktop (`>= 1024px`) preservando os tamanhos do mobile/app; cores de alto contraste no claro desktop; remoção do header duplicado no desktop; grid em 2 colunas no Início/Estoque; botão primário sempre à direita; deslize suave (Reanimated) no menu lateral e nos seletores de tema; correção de overflow mobile no modo Desmembrar lote e chips de categoria; margem média calculada sobre o faturamento pelos totais; ocultação do simulador com custo zero; formatação de porcentagens com vírgula (`pt-BR`).
- **`b9d0c78` e `3ff3ff8`** — Adição de `wrangler.jsonc` e remoção de `public/_redirects` (que causava erro `100324` de loop infinito com SPA fallback) para deploy na Cloudflare.
- **Migração para Phosphor Icons (`weight="bold"`):** todos os ícones da interface foram migrados de `@expo/vector-icons` (`.ttf`) para `phosphor-react-native` + `react-native-svg` em `src/components/AppIcon.tsx`, eliminando ~4 MB de fontes não usadas e qualquer risco de ícones quebrados no Cloudflare Pages.
- **Publicação Web (Cloudflare + Supabase):**
  - Deploy Web concluído na Cloudflare (`lootledger.rbt-negocios.workers.dev`) e configurado no **Cloudflare Pages** com URL limpa **`https://lootledger-br.pages.dev`** (`Build command: npx expo export --platform web`, `Build output directory: dist`, `NODE_VERSION=22`, `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY`).
  - Configuração de `Site URL` e `Redirect URLs` no **Supabase → Authentication → URL Configuration**.

---

## 5. Banco de Dados (Supabase Migrations)

Todas as migrations estão em `supabase/migrations/` (idempotentes):
- `0001_init.sql` → `0005_margem_custo_zero.sql` *(anteriores)*
- `0006_security_hardening.sql` *(hardening RLS/RPC + margem 100% custo zero)*
- `0007_lootledger.sql` *(6 tipos de item, `categoria`, `preco_anunciado`, `foto_url`, status, `canal_venda`, `custos_venda`)*
- `0008_storage_fotos.sql` *(bucket `fotos-itens` no Supabase Storage com limite 5 MB, JPEG/PNG/WebP e RLS por pasta `auth.uid()`)*
- `0009_anuncios_combo.sql` *(tabelas `anuncios_combo` + `anuncio_combo_itens` com RLS e RPCs `salvar_anuncio_combo` / `excluir_anuncio_combo` para anúncios em lote com preço único do combo)*
- `0010_anuncio_combo_foto.sql` *(coluna `foto_url` em `anuncios_combo` e atualização da RPC `salvar_anuncio_combo` para foto de capa no preview do combo)*

---

## 6. Deploy Web e APK Android

- **Web (Cloudflare Pages — principal, gratuito com HTTPS e deploy automático no push para `main`):**
  - URL: `https://lootledger-br.pages.dev`
  - **Build command:** `npx expo export --platform web`
  - **Build output directory:** `dist`
  - **Variáveis de ambiente:** `NODE_VERSION=22`, `EXPO_PUBLIC_SUPABASE_URL`, `EXPO_PUBLIC_SUPABASE_ANON_KEY`
  - *(Também existem `wrangler.jsonc` para Cloudflare Workers e `vercel.json` pronto caso queira usar Vercel no futuro. Não recriar `public/_redirects` com `/* /index.html 200`, pois gera erro `100324` no Cloudflare Workers).*
- **APK Android (EAS Build):**
  - `eas.json` tem o perfil `preview` configurado com `android.buildType: "apk"`.
  - Para gerar um novo APK atualizado com todas as mudanças de 31/12/2026:
    ```bash
    npx eas-cli build -p android --profile preview
    ```

---

## 7. Cuidados Técnicos & Skills Locais

- **Skills instaladas no projeto (`.agents/skills/`):**
  - `frontend-design`, `ui-ux-pro-max`, `claude-code-security-review`, `gemini-api-dev`.
- **Armadilhas já resolvidas (não reintroduzir):**
  - **Não instalar `@react-navigation/drawer`** (conflita com `@react-navigation/native` no Expo SDK 58 — o Drawer customizado já funciona via `expo-router`).
  - `.npmrc` mantém `legacy-peer-deps=true` (necessário para o EAS Build e `npm install`).
  - `src/utils/flushSync.web.ts` + `src/utils/flushSync.ts` separados para não importar `react-dom` no bundle nativo.
  - RN 0.88 / TS 6: evitar `StyleSheet.absoluteFillObject` (usar `position: 'absolute', top: 0, right: 0, bottom: 0, left: 0`); não mutar `sharedValue.value` dentro de `useFocusEffect`; evitar `setState` síncrono dentro de `useEffect` (regra React Compiler ESLint).
  - Validação padrão antes de subir: `npm run typecheck`, `npm run lint`, `npm test` (8 suítes / 45 testes) e `npx expo export --platform web`.

---

## 8. Próximos Passos Sugeridos

1. Confirmar que `https://lootledger-br.pages.dev` abriu corretamente após ajustar `Build output directory = dist` + **Retry deployment**, e atualizar o **Site URL** e **Redirect URLs** no Supabase para `https://lootledger-br.pages.dev` (e `https://lootledger-br.pages.dev/**`).
2. *(Opcional)* Remover o projeto antigo do Cloudflare Workers (`lootledger.rbt-negocios.workers.dev`) para evitar deploys duplicados.
3. Gerar um novo **APK Android** (`npx eas-cli build -p android --profile preview`) para levar ao celular todas as melhorias de hoje (XMB no login, recuperação de senha, foto no detalhe, relatório imprimível e fix mobile no desmembramento de lote).
4. Subir as fotos reais dos itens cadastrados direto pelo site publicado (`https://lootledger-br.pages.dev`).
5. *(Backlog opcional futuro)* Rateio proporcional ao preço anunciado no modo lote, desfazer (undo) após exclusão/estorno, ações em massa no estoque e importação/backup CSV.
