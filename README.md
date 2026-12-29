# GestorLucro

App Expo / React Native para controlar estoque, compras, vendas e lucro. Backend: **Supabase** (Postgres + Auth + RLS).

## Setup

1. Crie um projeto em https://supabase.com.
2. No **SQL Editor**, execute `supabase/migrations/0001_init.sql`.
3. Em **Authentication → Providers**, mantenha Email habilitado (opcional: desative "Confirm email" em desenvolvimento).
4. Copie `.env.example` para `.env` e preencha URL e anon key (Project Settings → API).
5. `npm install --legacy-peer-deps && npx expo start`

## Scripts

| Comando             | O que faz         |
| ------------------- | ----------------- |
| `npm start`         | Expo dev server   |
| `npm test`          | Testes (Jest)     |
| `npm run lint`      | ESLint            |
| `npm run typecheck` | TypeScript        |

## Arquitetura

- `app/` rotas (Expo Router): login, dashboard, compra, venda, histórico.
- `src/services/` acesso ao Supabase. Vendas/estornos usam RPCs transacionais (`registrar_venda`, `estornar_venda`, `editar_venda`).
- `src/store/` Zustand (auth e estoque).
- Segurança: Row Level Security — cada usuário só acessa seus dados.
