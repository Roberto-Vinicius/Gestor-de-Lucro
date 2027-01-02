/**
 * @file offline.ts
 * @description Infra do modo offline: cache local, fila de operações pendentes e UUID CSPRNG.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import type {
  AnuncioCombo,
  CanalVenda,
  Compra,
  StatusItemEstoque,
  TipoItemEstoque,
  Venda,
} from '../types';
import { tipoDoItem } from '../utils/lote';
import * as svc from './estoqueService';

// ─── Utilidades ──────────────────────────────────────────────────────────────

/** UUID v4 com CSPRNG (crypto.randomUUID / crypto.getRandomValues). */
export function novoId(): string {
  const c = globalThis.crypto as
    | { randomUUID?: () => string; getRandomValues?: (arr: Uint8Array) => Uint8Array }
    | undefined;

  if (typeof c?.randomUUID === 'function') {
    return c.randomUUID();
  }

  if (typeof c?.getRandomValues === 'function') {
    const bytes = new Uint8Array(16);
    c.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }

  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function ehErroDeRede(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /failed to fetch|network request failed|network error|networkerror|fetch failed|load failed|timeout|timed out|offline|internet/i.test(
    msg
  );
}

// ─── Operações enfileiráveis (serializáveis em JSON) ─────────────────────────

export interface CompraJson {
  nomeProduto: string;
  valorCompra: number;
  detalhes: string;
  observacao: string;
  dataCompra: string; // ISO
  status?: StatusItemEstoque;
  tipo?: TipoItemEstoque;
  categoria?: string;
  precoAnunciado?: number | null;
  fotoUrl?: string;
  loteId?: string | null;
  loteNome?: string;
}

export interface VendaJson {
  compraId: string;
  compraIds?: string[];
  valorVenda: number;
  custosVenda?: number;
  canalVenda?: CanalVenda | '';
  compradorNome: string;
  compradorTelefone: string;
  observacaoVenda: string;
  detalhesFinaisProduto: string;
  dataVenda: string; // ISO
}

export type VendaEdicaoJson = Pick<
  VendaJson,
  | 'valorVenda'
  | 'custosVenda'
  | 'canalVenda'
  | 'compradorNome'
  | 'compradorTelefone'
  | 'observacaoVenda'
  | 'detalhesFinaisProduto'
> & { compraIds?: string[] };

export interface AnuncioComboJson {
  titulo: string;
  precoAnunciado: number;
  compraIds: string[];
  observacao: string;
  fotoUrl?: string;
}

export type Op = { opId: string } & (
  | { tipo: 'addCompra'; id: string; dados: CompraJson }
  | { tipo: 'editCompra'; id: string; dados: Partial<CompraJson> }
  | { tipo: 'excluirCompra'; id: string }
  | { tipo: 'addVenda'; id: string; dados: VendaJson }
  | { tipo: 'editVenda'; id: string; dados: VendaEdicaoJson }
  | { tipo: 'estornarVenda'; id: string }
  | { tipo: 'salvarAnuncioCombo'; id: string; dados: AnuncioComboJson }
  | { tipo: 'excluirAnuncioCombo'; id: string }
);

/** Distribui `Omit` sobre a união (Omit normal colapsaria os tipos). */
export type NovaOp = Op extends infer O ? (O extends Op ? Omit<O, 'opId'> : never) : never;

/** Executa uma operação no servidor. Lança em caso de erro. */
export async function executarOp(op: Op): Promise<void> {
  switch (op.tipo) {
    case 'addCompra':
      await svc.adicionarCompra(
        {
          ...op.dados,
          dataCompra: new Date(op.dados.dataCompra),
          status: op.dados.status ?? 'disponível',
        },
        op.id
      );
      return;
    case 'editCompra': {
      const { dataCompra, ...resto } = op.dados;
      await svc.editarCompra(op.id, {
        ...resto,
        ...(dataCompra ? { dataCompra: new Date(dataCompra) } : {}),
      });
      return;
    }
    case 'excluirCompra':
      await svc.excluirCompra(op.id);
      return;
    case 'addVenda':
      await svc.registrarVenda({ ...op.dados, dataVenda: new Date(op.dados.dataVenda) }, op.id);
      return;
    case 'editVenda':
      await svc.editarVenda(op.id, op.dados);
      return;
    case 'estornarVenda':
      await svc.estornarVenda(op.id);
      return;
    case 'salvarAnuncioCombo':
      await svc.salvarAnuncioCombo(op.dados, op.id);
      return;
    case 'excluirAnuncioCombo':
      await svc.excluirAnuncioCombo(op.id);
      return;
  }
}

/** Reenvios de "criar" que já tinham chegado ao servidor contam como sucesso. */
export function ehDuplicidade(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /duplicate key|already exists/i.test(msg);
}

// ─── Persistência (por usuário — chaves mantidas para preservar cache local) ─

const kFila = (uid: string) => `@gestorlucro/fila/${uid}`;
const kCache = (uid: string) => `@gestorlucro/cache/${uid}`;

export async function lerFila(uid: string): Promise<Op[]> {
  try {
    const raw = await AsyncStorage.getItem(kFila(uid));
    return raw ? (JSON.parse(raw) as Op[]) : [];
  } catch {
    return [];
  }
}

let trava: Promise<unknown> = Promise.resolve();

export function modificarFila(uid: string, fn: (ops: Op[]) => Op[]): Promise<Op[]> {
  const proxima = trava.then(async () => {
    const novas = fn(await lerFila(uid));
    await AsyncStorage.setItem(kFila(uid), JSON.stringify(novas));
    return novas;
  });
  trava = proxima.catch(() => undefined);
  return proxima;
}

export async function salvarCache(
  uid: string,
  compras: Compra[],
  vendas: Venda[],
  anunciosCombo: AnuncioCombo[] = []
): Promise<void> {
  try {
    await AsyncStorage.setItem(
      kCache(uid),
      JSON.stringify({ compras, vendas, anunciosCombo })
    );
  } catch {
    // cache é best-effort
  }
}

/** Remove o cache financeiro/PII local ao encerrar a sessão (protege dispositivos compartilhados). */
export async function limparCacheUsuario(uid: string): Promise<void> {
  try {
    await AsyncStorage.removeItem(kCache(uid));
  } catch {
    // best-effort
  }
}

export async function lerCache(
  uid: string
): Promise<{ compras: Compra[]; vendas: Venda[]; anunciosCombo: AnuncioCombo[] } | null> {
  try {
    const raw = await AsyncStorage.getItem(kCache(uid));
    if (!raw) return null;
    const p = JSON.parse(raw);
    return {
      compras: p.compras.map((c: Compra) => ({
        ...c,
        tipo: tipoDoItem(c),
        categoria: c.categoria ?? '',
        precoAnunciado: c.precoAnunciado ?? null,
        fotoUrl: c.fotoUrl ?? '',
        dataCompra: new Date(c.dataCompra),
      })),
      vendas: p.vendas.map((v: Venda) => ({
        ...v,
        compraIds: v.compraIds && v.compraIds.length > 0 ? v.compraIds : [v.compraId],
        custosVenda: v.custosVenda ?? 0,
        canalVenda: v.canalVenda ?? '',
        dataVenda: new Date(v.dataVenda),
      })),
      anunciosCombo: Array.isArray(p.anunciosCombo)
        ? p.anunciosCombo.map((a: AnuncioCombo) => ({
            ...a,
            compraIds: Array.isArray(a.compraIds) ? a.compraIds : [],
            observacao: a.observacao ?? '',
            fotoUrl: a.fotoUrl ?? '',
            criadoEm: new Date(a.criadoEm),
          }))
        : [],
    };
  } catch {
    return null;
  }
}
