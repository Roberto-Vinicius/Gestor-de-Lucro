# GestorLucro

App Expo / React Native para controlar estoque, compras, vendas e margem de lucro, com tema Claro/Escuro em base azul e suporte offline-first. Backend: **Supabase** (Postgres + Auth + RLS).

## Setup

1. Crie um projeto em https://supabase.com.
2. No **SQL Editor**, execute as migrações em ordem: `0001_init.sql`, `0002_offline.sql`, `0003_grants.sql` e `0004_lotes_e_combos.sql` (para lotes desmembrados e vendas em combo).
3. Em **Authentication → Providers**, mantenha Email habilitado (opcional: desative "Confirm email" em desenvolvimento).
4. Copie `.env.example` para `.env` e preencha URL e anon key (Project Settings → API).
5. `npm install --legacy-peer-deps && npx expo start`

## Funcionalidades

- **Dashboard Financeiro**: painel de lucro mensal com acompanhamento de meta, capital em estoque, lucro anual, margem média, busca/ordenação do estoque e detalhes do produto com simulador rápido de preço.
- **Modo Claro, Escuro e Automático**: paleta baseada em azul cobalto com troca instantânea no topo das telas, no menu lateral ou em Configurações.
- **Compras e Vendas**: formulários com máscaras monetárias/data/telefone, atalhos de data (`Hoje`/`Ontem`), atalhos de margem (`+20%`, `+30%`, `+50%`, `+100%`) e cálculo de lucro em tempo real.
- **Modo Offline + Sincronização**: cache local no dispositivo e fila FIFO persistente que sincroniza automaticamente quando a conexão retorna.
- **Histórico**: busca, filtros rápidos por período (`7 dias`, `30 dias`, `Este mês`, `Período`), resumo dinâmico do filtro, contato direto via WhatsApp, edição, exclusão e estorno.
- **Relatórios**: períodos de `3M`, `6M` e `12M`, KPIs (faturamento, lucro líquido, ticket médio, giro médio), gráfico interativo, melhores vendas, itens há mais tempo em estoque e exportação em CSV ou resumo de texto.
- **Configurações**: tema, meta mensal de lucro, alerta de dias em estoque parado e status de sincronização.
- **Assistente Meta Muse**: consultor financeiro conectado ao contexto do seu estoque, extração automática de compras por texto (`muse-ember-1.1`) e sugestão de faixas de preço (`muse-spark-1.3`) via Supabase Edge Function segura.

## Integração com o Meta Muse (Opcional)

A chave `MODEL_API_KEY` da Meta Model API (`https://api.meta.ai/v1`) fica protegida no servidor por meio da Edge Function `supabase/functions/muse-assistant/index.ts` (nunca exposta no app).

1. Instale e autentique a [Supabase CLI](https://supabase.com/docs/guides/cli) e vincule seu projeto (`supabase link --project-ref SEU_REF`).
2. Configure o secret da sua chave da Meta Model API:
   ```bash
   supabase secrets set MODEL_API_KEY=sua_chave_meta_ai
   ```
   *(Opcional: personalize `MUSE_BASE_URL`, `MUSE_MODEL_ANALISE` ou `MUSE_MODEL_EXTRACAO` via `supabase secrets set`.)*
3. Publique a Edge Function:
   ```bash
   supabase functions deploy muse-assistant
   ```

## Scripts

| Comando             | O que faz         |
| ------------------- | ----------------- |
| `npm start`         | Expo dev server   |
| `npm test`          | Testes (Jest)     |
| `npm run lint`      | ESLint            |
| `npm run typecheck` | TypeScript        |

## Arquitetura

- `app/` rotas (Expo Router): login, dashboard, nova compra, nova venda, histórico, relatórios e configurações.
- `src/services/` acesso ao Supabase + camada offline (`offline.ts`). Vendas/estornos usam RPCs transacionais (`registrar_venda`, `estornar_venda`, `editar_venda`).
- `src/store/` Zustand (autenticação, estoque offline-first, tema, preferências e UI).
- Segurança: Row Level Security — cada usuário só acessa os próprios dados.
