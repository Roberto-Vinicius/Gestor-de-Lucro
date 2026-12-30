# LootLedger

*Comprou, registrou, lucrou.*

App Expo (SDK 58) / React Native para organizar compras, estoque e vendas (consoles, jogos, acessórios, eletrônicos, veículos e qualquer item de revenda), com foco em custo, preço anunciado, canal, custos extras e lucro — tema Claro/Escuro em base azul (`#2563EB`), fonte **Sora** e suporte offline-first. Backend: **Supabase** (Postgres + Auth + RLS + RPCs transacionais).

---

## Continuar o desenvolvimento em casa (Setup rápido)

### Pré-requisitos
- **Node.js 20+** (com `npm`)
- **Git**
- *(Opcional celular)* App **Expo Go** compatível com **Expo SDK 58**

### 1. Clonar e rodar
```bash
git clone https://github.com/Roberto-Vinicius/Gestor-de-Lucro.git
cd Gestor-de-Lucro
npm install
npx expo start
```
> O arquivo `.env` já está incluído neste repositório privado (contém apenas `EXPO_PUBLIC_SUPABASE_URL` e a chave publishable `EXPO_PUBLIC_SUPABASE_ANON_KEY`, sem segredos administrativos). O `.npmrc` já configura `legacy-peer-deps=true` automaticamente.
> **Atenção:** caso um dia torne o repositório público, nunca adicione chaves privadas (`service_role`, `GEMINI_API_KEY`, `MODEL_API_KEY`) no `.env`.

- **Web:** abra o endereço exibido no terminal (ex.: `http://localhost:8081`) ou pressione `w`.
- **Android / iOS (Expo Go):** escaneie o QR Code no terminal.

### 2. Migrations do Supabase
No **SQL Editor** do projeto Supabase (`xaxlonddtvqokunprnso`), as migrations ficam em `supabase/migrations/` na seguinte ordem:
1. `0001_init.sql` *(já executada)*
2. `0002_offline.sql` *(já executada)*
3. `0003_grants.sql` *(já executada)*
4. `0004_lotes_e_combos.sql` *(já executada)*
5. `0005_margem_custo_zero.sql` *(englobada pela 0006)*
6. `0006_security_hardening.sql` *(hardening de segurança + margem 100% para custo zero)*
7. `0007_lootledger.sql` *(campos do LootLedger: tipos, categoria, preço anunciado, foto, status, canal e custos extras)*
8. `0008_storage_fotos.sql` *(Bucket `fotos-itens` no Supabase Storage com RLS por usuário para subir fotos direto na nuvem)*
9. **`0009_anuncios_combo.sql`** ← **Anúncio em lote (combos)** com preço único do combo (sem ratear nos itens), RLS por usuário e RPCs transacionais.

### 3. Publicar na Web (Vercel — gratuito com HTTPS)
O arquivo `vercel.json` já está configurado no repositório:
1. Acesse [vercel.com](https://vercel.com), entre com sua conta GitHub e importe o repositório `Gestor-de-Lucro`.
2. A Vercel detecta `vercel.json` automaticamente (`Build Command: npx expo export --platform web`, `Output Directory: dist`).
3. Em **Environment Variables**, adicione `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_ANON_KEY` (os mesmos valores do `.env`).
4. Clique em **Deploy**. Cada `git push` na `main` atualiza o site automaticamente com HTTPS.

### 4. Gerar APK Android (EAS Build)
O projeto já está vinculado ao EAS (`@robertovinicius0/estoque-app`, `projectId: ce5a4cc2-3ef7-4fb3-89b0-150b00bd61ce`) com o perfil `preview` configurado para gerar `.apk` em `eas.json`:

```bash
npx eas-cli login
npx eas-cli env:push --environment preview --path .env
npx eas-cli build -p android --profile preview
```

---

## Funcionalidades

- **Dashboard Financeiro**: lucro mensal com meta configurável, capital em estoque, lucro anual, margem média, alerta de itens parados, busca, filtro por tipo (Produtos/Acessórios), ordenação e gaveta de detalhes com simulador de margem.
- **Lotes Desmembrados & Combos**: cadastre uma compra única ou desmembre um lote (ex.: console + 2 controles + base + caixa) com rateio automático de custo (incluindo itens a `R$ 0,00` com lucro de `100%` na venda); na venda, selecione 1 item ou monte combos com vários itens/acessórios.
- **Forma de Pagamento & Comprovante/Nota de Venda**: seleção rápida (PIX, Dinheiro, Crédito, Débito, Parcelado, Transferência, Outro) e emissão de comprovante de venda logo após vender ou pelo Histórico (Imprimir/PDF seguro contra XSS, enviar no WhatsApp e copiar texto — sem exibir custo ou lucro do vendedor).
- **Tema Claro, Escuro e Automático**: paleta sólida azul royal (`#1D4ED8` / `#2563EB`) com transição circular originada exatamente no botão pressionado (View Transitions API na Web + Reanimated no Nativo).
- **Modo Offline + Sincronização**: cache local por usuário (limpo no logout) e fila FIFO idempotente com sincronização automática ao reconectar.
- **Histórico e Relatórios**: filtros de período (`7d`, `30d`, `Este mês`, `Período`), gráficos animados (`3M`, `6M`, `12M`), ranking de melhores vendas, estoque parado, resumo compartilhável e exportação CSV com proteção contra formula injection.
- **Assistente IA (oculto por padrão)**: código preservado em `app/(drawer)/assistente.tsx` e `supabase/functions/muse-assistant/index.ts` (suporte a Google Gemini `@google/genai` e Meta Muse), desativado via `RECURSOS.assistenteIA: false` em `src/constants/index.ts`.

---

## Scripts

| Comando             | O que faz                          |
| ------------------- | ---------------------------------- |
| `npm start`         | Inicia o Expo Dev Server           |
| `npm run web`       | Inicia diretamente na Web          |
| `npm test`          | Roda os testes unitários (Jest)    |
| `npm run lint`      | Valida ESLint                      |
| `npm run typecheck` | Valida TypeScript (`tsc --noEmit`) |

---

## Arquitetura e Segurança

- `app/` — Rotas Expo Router (`login`, `index`, `compra/novo`, `venda/nova`, `historico`, `relatorios`, `configuracoes`).
- `src/components/` — Componentes visuais e animações (`AnimatedSheetModal`, `ConfirmDialog`, `NotaVendaModal`, `ScreenTransition`, `ThemeTransitionOverlay`, `CardCompra`, `Snackbar`).
- `src/services/` — Camada Supabase (`estoqueService.ts`) e infraestrutura offline (`offline.ts` com UUID CSPRNG e limpeza de cache no logout).
- `src/store/` — Stores Zustand (`useAuthStore`, `useEstoqueStore`, `useThemeStore`, `usePreferenciasStore`, `useUIStore`).
- `src/utils/` — Cálculos puros, máscaras, relatórios CSV (protegido contra formula injection) e geração de comprovante/nota (escape HTML + CSP).
- **Segurança**: Row Level Security (`user_id = auth.uid()`), RPCs transacionais com `set search_path = public, pg_temp`, revogação de acesso `anon`/`public` e auditoria baseada em `anthropics/claude-code-security-review`.
