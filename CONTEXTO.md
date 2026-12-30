# CONTEXTO.md — Handoff do Projeto LootLedger

> **Para continuar em outro PC (ex.: no notebook em casa):** abra esta pasta no Antigravity CLI (`agy`) e peça:
> *"Leia o `README.md` e o `CONTEXTO.md` para continuar de onde paramos."*

**Última atualização:** 30/12/2026
**Repositório privado:** `https://github.com/Roberto-Vinicius/Gestor-de-Lucro` (branch `main`)
**Projeto EAS / Expo:** `@robertovinicius0/estoque-app` (`projectId: ce5a4cc2-3ef7-4fb3-89b0-150b00bd61ce`)
**Projeto Supabase:** `https://xaxlonddtvqokunprnso.supabase.co`

---

## 1. Resumo do App

**LootLedger** (*"Comprou, registrou, lucrou."*) é um aplicativo Expo SDK 58 / React Native 0.88 / Expo Router 58 / Zustand / Supabase (Web + Android + iOS) para gestão de compras, estoque desmembrado (lotes/acessórios), vendas (unitárias ou em combo), emissão de comprovante/nota de venda e relatórios financeiros — com suporte offline-first.

---

## 2. Identidade Visual e Regras de UI (decisões firmadas)

- **Tema padrão:** **Claro** (`claro`), com suporte a **Escuro** e **Automático** (transição circular originada no botão pressionado via View Transitions API na Web e Reanimated no Nativo).
- **Paleta base:**
  - Azul principal: `#2563EB` | Azul escuro: `#1E40AF` | Azul claro: `#60A5FA` | Azul suave: `#EFF6FF`
  - Fundo geral (claro): `#F8FAFC` | Cards: `#FFFFFF` | Bordas: `#E2E8F0`
  - Texto principal: `#0F172A` | Secundário: `#64748B`
  - Lucro realizado / Vendido: `#16A34A` (**verde estritamente reservado para lucro realizado e status Vendido — nunca usar verde em lucro potencial, badges decorativos ou status Anunciado**)
  - Prejuízo / confirmação destrutiva: `#DC2626`
  - Atenção / estoque parado: `#D97706`
- **Sem degradês, sem neon, sem vidro fosco.** Cantos moderados (`8px` campos/botões, `12px` cards) e sombra leve (`SOMBRA_CARD`).
- **Tipografia:** **Plus Jakarta Sans** na Web (carregada em `app/+html.tsx` com seletor seguro que não sobrescreve `Ionicons`) e `tabular-nums` nos valores numéricos.
- **Ícones do app:** Caixa de estoque aberta branca com seta de gráfico subindo azul claro (`#60A5FA`) sobre fundo `#2563EB`, gerados em `assets/` e `public/icons/` (`1024`, `512`, `192`, `180`, `64`, `32`, `16` + `favicon.svg`).
- **Status ativos do estoque (decisão explícita do usuário):** apenas **`Em estoque`** (`disponível`) e **`Anunciado`** (`anunciado`). *(Não exibir `Reservado` nos seletores/filtros.)*
- **Filtros:** botão compacto **"Filtros"** (com badge de ativos) que abre modal/lista (`src/components/FiltrosEstoqueModal.tsx`). Estado vazio com filtro ativo mostra *"Nenhum item neste filtro"* + botão *"Limpar filtros"*.
- **Navegação:**
  - Desktop Web (`>= 1024px`): sidebar fixa permanente.
  - Mobile (`< 1024px`): barra inferior fixa (`MobileBottomBar.tsx` com Início, Estoque, botão central `+` para Nova compra / Registrar venda, Histórico e Relatórios) + Drawer no header.
- **Card de item (`CardCompra.tsx`):** botão `Vender` limpo (sem seta, com hover na Web e alvo confortável), sem `<button>` aninhado (evita hydration error no Web).
- **Foto do item (`app/(drawer)/compra/novo.tsx`):** apenas upload por galeria/arquivo (e câmera no mobile) — **sem campo de URL manual**.
- **Confirmações destrutivas:** sempre via popup animado `ConfirmDialog.tsx` (nunca `Alert.alert` / `window.confirm`). No Histórico, ações secundárias agrupadas em menu `•••` separando `Editar` de `Excluir`/`Estornar`.

---

## 3. Funcionalidades Já Implementadas

1. **Início (Dashboard) e Estoque (`app/(drawer)/index.tsx`, `app/(drawer)/estoque.tsx`):**
   - KPIs (lucro mês com meta, lucro anual, margem média, capital em estoque), alerta de itens parados, busca, botão de filtros, ordenação e bottom sheet de detalhes com simulador de margem.
   - Lucro potencial de itens anunciados exibido em azul (com label `custo zero` quando `valorCompra === 0`).
   - **Anúncio em Lote (Combo)** (`AnuncioLoteModal.tsx`, `CardAnuncioCombo.tsx`): botão `Anunciar em lote` na aba Estoque para escolher 2+ itens e anunciar com um único preço do combo (**sem ratear o valor nos itens**), exibindo card dedicado de combo anunciado, vínculo nos cards individuais e botão `Vender combo` que pré-preenche a tela de venda com todos os itens e o preço do combo.
2. **Compras & Desmembramento de Lotes (`app/(drawer)/compra/novo.tsx`):**
   - Formulário organizado em 4 cards (Dados, Valores e status, Foto, Extras), 1 coluna no mobile (`< 480px`), footer fixo de confirmação (`52px`), sugestões rápidas de categoria (`PS4`, `PS5`, `Xbox`, `Nintendo`, `Apple`, `PC` + existentes), atalhos `Hoje`/`Ontem` logo abaixo da data, título dinâmico na edição e retorno para a tela de origem (`origem`).
   - Modo **Desmembrar Lote** com rateio igual ou *"Jogar restante no 1º item"* e conferência de soma.
   - Upload de foto (`src/utils/imagem.ts` → `escolherFotoItem`): otimiza a imagem e envia automaticamente para o **Supabase Storage** (`fotos-itens`), com fallback comprimido se offline ou sem bucket.
3. **Vendas em Combo, Pagamento & Comprovante (`app/(drawer)/venda/nova.tsx`, `src/components/NotaVendaModal.tsx`, `src/utils/notaVenda.ts`):**
   - Seleção múltipla de itens/acessórios na mesma venda, canal (`Marketplace`, `OLX`, `WhatsApp`, `Presencial`, `Outro`), custos extras (`lucro = venda - compra - custos`), forma de pagamento (`PIX`, `Dinheiro`, `Crédito`, `Débito`, `Parcelado`, `Transferência`, `Outro`).
   - Regra de custo zero na venda: se custo + custos extras = `0` e venda > `0`, lucro = 100%.
   - Geração de **Comprovante / Nota de Venda** (Imprimir/PDF protegido contra XSS com CSP, compartilhar no WhatsApp e copiar texto — nunca exibe custo ou lucro do vendedor).
4. **Histórico e Relatórios (`app/(drawer)/historico/index.tsx`, `app/(drawer)/relatorios.tsx`):**
   - Filtros por período, estorno/exclusão com `ConfirmDialog`, gráficos `3M`/`6M`/`12M`, lucro por categoria, top produtos, giro médio, formas de pagamento, exportação CSV protegida contra formula injection.
5. **Segurança (auditada com `claude-code-security-review`):**
   - RLS por `user_id = auth.uid()`, RPCs com `set search_path = public, pg_temp`, revogação de `anon`/`public`, escape HTML + CSP na nota, sanitização CSV, UUID CSPRNG (`novoId()`), limpeza de cache local PII no logout, sanitização de mensagens de erro.
6. **Assistente IA (oculto/guardado):**
   - Código preservado em `app/(drawer)/assistente.tsx`, `src/services/museService.ts` e `supabase/functions/muse-assistant/index.ts`, desligado por padrão via `RECURSOS.assistenteIA: false` em `src/constants/index.ts`.

---

## 4. Banco de Dados (Supabase Migrations)

Todas as migrations estão em `supabase/migrations/` (idempotentes):
- `0001_init.sql` → `0005_margem_custo_zero.sql` *(anteriores)*
- `0006_security_hardening.sql` *(hardening RLS/RPC + margem 100% custo zero)*
- `0007_lootledger.sql` *(6 tipos de item, `categoria`, `preco_anunciado`, `foto_url`, status, `canal_venda`, `custos_venda`)*
- **`0008_storage_fotos.sql`** *(cria o bucket `fotos-itens` no Supabase Storage com limite 5 MB, JPEG/PNG/WebP e RLS por pasta `auth.uid()`)* ← **rodar no SQL Editor do Supabase se ainda não rodou**.
- **`0009_anuncios_combo.sql`** *(tabelas `anuncios_combo` + `anuncio_combo_itens` com RLS e RPCs `salvar_anuncio_combo` / `excluir_anuncio_combo` para anúncios em lote com preço único do combo)* ← **rodar no SQL Editor do Supabase**.

---

## 5. Deploy Web e APK Android

- **Web (Vercel — gratuito com HTTPS):**
  - `vercel.json` já está na raiz (`buildCommand: "npx expo export --platform web"`, `outputDirectory: "dist"`, rewrite SPA).
  - `public/_redirects` também está pronto para Netlify / Cloudflare Pages.
  - Configurar na Vercel as variáveis `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` (iguais ao `.env`).
- **APK Android (EAS Build):**
  - `eas.json` tem o perfil `preview` configurado com `android.buildType: "apk"`.
  - Último build disparado (commit `e318ff8`):
    `https://expo.dev/accounts/robertovinicius0/projects/estoque-app/builds/31892dd4-3af5-4a57-986b-61509c18fc53`
  - Para gerar novos APKs no futuro:
    ```bash
    npx eas-cli build -p android --profile preview
    ```

---

## 6. Cuidados Técnicos & Skills Locais

- **Skills instaladas no projeto (`.agents/skills/`):**
  - `frontend-design`, `ui-ux-pro-max`, `claude-code-security-review`, `gemini-api-dev`.
- **Armadilhas já resolvidas (não reintroduzir):**
  - **Não instalar `@react-navigation/drawer`** (conflita com `@react-navigation/native` no Expo SDK 58 — o Drawer customizado já funciona via `expo-router`).
  - `.npmrc` mantém `legacy-peer-deps=true` (necessário para o EAS Build e `npm install`).
  - `src/utils/flushSync.web.ts` + `src/utils/flushSync.ts` separados para não importar `react-dom` no bundle nativo.
  - RN 0.88 / TS 6: evitar `StyleSheet.absoluteFillObject` (usar `position: 'absolute', top: 0, right: 0, bottom: 0, left: 0`); não mutar `sharedValue.value` dentro de `useFocusEffect`.
  - Validação padrão antes de subir: `npm run typecheck`, `npm run lint`, `npm test` (7 suítes / 39 testes).

---

## 7. Próximos Passos Sugeridos em Casa

1. Rodar `supabase/migrations/0008_storage_fotos.sql` no SQL Editor do Supabase (para ativar o upload de fotos no Storage).
2. Conectar o repositório `Roberto-Vinicius/Gestor-de-Lucro` na **Vercel** (adicionar as 2 variáveis do `.env` e clicar em Deploy).
3. Baixar e testar o **APK** do link EAS acima no celular Android (incluindo upload de foto pela câmera/galeria).
4. Subir as fotos reais dos itens já cadastrados no estoque.
5. *(Opcional futuro)* Melhorias do backlog do relatório QA: rateio proporcional ao preço anunciado no modo lote, desfazer (undo) após exclusão/estorno, ações em massa no estoque, importação/backup CSV.
