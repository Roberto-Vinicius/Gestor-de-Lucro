/**
 * @file useEstoqueStore.ts
 * @description Store Zustand de Compras e Vendas com suporte offline-first (cache local + fila FIFO).
 */

import NetInfo from '@react-native-community/netinfo';
import { create } from 'zustand';
import { supabase } from '../config/supabase';
import * as svc from '../services/estoqueService';
import {
  ehDuplicidade,
  ehErroDeRede,
  executarOp,
  lerCache,
  lerFila,
  modificarFila,
  novoId,
  salvarCache,
  type NovaOp,
  type Op,
} from '../services/offline';
import type {
  Compra,
  NovaCompra,
  NovaVenda,
  ResumoEstoque,
  StatusCarregamento,
  Venda,
} from '../types';
import { calcularLucro, calcularResumo } from '../utils/resumo';

interface EstoqueState {
  compras: Compra[];
  vendas: Venda[];
  status: StatusCarregamento;
  erro: string | null;
  resumo: ResumoEstoque;

  /** Estado de conectividade e fila offline */
  online: boolean;
  pendentes: number;
  sincronizando: boolean;
  ultimaSincronizacao: Date | null;

  iniciarMonitoramentoRede: () => () => void;
  carregarDados: (opcoes?: { silencioso?: boolean }) => Promise<void>;
  sincronizar: () => Promise<boolean>;
  adicionarCompra: (dados: NovaCompra) => Promise<{ offline: boolean }>;
  editarCompra: (
    id: string,
    dados: Partial<Omit<NovaCompra, 'status'>>
  ) => Promise<{ offline: boolean }>;
  excluirCompra: (id: string) => Promise<{ offline: boolean }>;
  registrarVenda: (dados: NovaVenda) => Promise<{ offline: boolean }>;
  editarVenda: (
    id: string,
    dados: Parameters<typeof svc.editarVenda>[1]
  ) => Promise<{ offline: boolean }>;
  estornarVenda: (id: string) => Promise<{ offline: boolean }>;
  limparErro: () => void;
  /** Limpa tudo (logout). */
  resetar: () => void;
}

const RESUMO_VAZIO: ResumoEstoque = {
  valorInvestido: 0,
  lucroMes: 0,
  lucroAno: 0,
  mediaMargemLucro: 0,
};

async function obterUid(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.user.id ?? null;
}

export const useEstoqueStore = create<EstoqueState>((set, get) => {
  const aplicar = (
    compras: Compra[],
    vendas: Venda[],
    uid?: string | null,
    status: StatusCarregamento = 'sucesso'
  ) => {
    set({ compras, vendas, resumo: calcularResumo(compras, vendas), status });
    if (uid) {
      void salvarCache(uid, compras, vendas);
    }
  };

  /** Enfileira uma operação otimista e tenta sincronizar imediatamente. */
  const enfileirarESincronizar = async (
    uid: string,
    op: NovaOp
  ): Promise<{ offline: boolean }> => {
    const completa: Op = { ...op, opId: novoId() } as Op;
    const fila = await modificarFila(uid, (ops) => [...ops, completa]);
    set({ pendentes: fila.length });

    if (!get().online) {
      return { offline: true };
    }

    const sincronizado = await get().sincronizar();
    return { offline: !sincronizado };
  };

  return {
    compras: [],
    vendas: [],
    status: 'idle',
    erro: null,
    resumo: RESUMO_VAZIO,

    online: true,
    pendentes: 0,
    sincronizando: false,
    ultimaSincronizacao: null,

    iniciarMonitoramentoRede: () => {
      const unsub = NetInfo.addEventListener((state) => {
        const conectado = state.isConnected !== false && state.isInternetReachable !== false;
        const estavaOffline = !get().online;
        set({ online: conectado });

        if (conectado && (estavaOffline || get().pendentes > 0)) {
          void get().sincronizar();
        }
      });
      return unsub;
    },

    sincronizar: async () => {
      if (get().sincronizando) return false;
      const uid = await obterUid();
      if (!uid) return false;

      const filaInicial = await lerFila(uid);
      if (filaInicial.length === 0) {
        set({ pendentes: 0 });
        return true;
      }

      set({ sincronizando: true });
      let falhouRede = false;

      try {
        for (const op of filaInicial) {
          try {
            await executarOp(op);
            const restante = await modificarFila(uid, (ops) =>
              ops.filter((item) => item.opId !== op.opId)
            );
            set({ pendentes: restante.length, online: true });
          } catch (e) {
            if (ehDuplicidade(e)) {
              const restante = await modificarFila(uid, (ops) =>
                ops.filter((item) => item.opId !== op.opId)
              );
              set({ pendentes: restante.length });
              continue;
            }
            if (ehErroDeRede(e)) {
              falhouRede = true;
              set({ online: false });
              break;
            }
            // Erro definitivo de regra de negócio: descarta a operação inválida e recarrega o estado real
            const restante = await modificarFila(uid, (ops) =>
              ops.filter((item) => item.opId !== op.opId)
            );
            set({
              pendentes: restante.length,
              erro: e instanceof Error ? e.message : 'Erro ao sincronizar alteração.',
            });
          }
        }

        if (!falhouRede) {
          const [compras, vendas] = await Promise.all([svc.buscarCompras(), svc.buscarVendas()]);
          aplicar(compras, vendas, uid);
          set({ ultimaSincronizacao: new Date(), online: true });
          return true;
        }

        return false;
      } catch (e) {
        if (ehErroDeRede(e)) {
          set({ online: false });
          return false;
        }
        return false;
      } finally {
        set({ sincronizando: false });
      }
    },

    carregarDados: async (opcoes) => {
      const uid = await obterUid();
      if (!uid) return;

      const silencioso = opcoes?.silencioso ?? false;
      if (!silencioso && get().compras.length === 0) {
        set({ status: 'carregando', erro: null });
      }

      // 1. Hidrata imediatamente do cache local se ainda não há dados em memória
      const [cache, fila] = await Promise.all([lerCache(uid), lerFila(uid)]);
      set({ pendentes: fila.length });

      if (cache && get().compras.length === 0 && get().vendas.length === 0) {
        aplicar(cache.compras, cache.vendas, null, 'sucesso');
      }

      // 2. Se há fila pendente, tenta drenar antes de buscar do servidor
      if (fila.length > 0) {
        const ok = await get().sincronizar();
        if (ok) return;
      }

      // 3. Busca dados atualizados do servidor
      try {
        const [compras, vendas] = await Promise.all([svc.buscarCompras(), svc.buscarVendas()]);
        aplicar(compras, vendas, uid);
        set({ ultimaSincronizacao: new Date(), online: true, erro: null });
      } catch (e) {
        if (ehErroDeRede(e)) {
          set({ online: false, status: 'sucesso' });
          return;
        }
        set({
          status: 'erro',
          erro: e instanceof Error ? e.message : 'Erro ao carregar os dados.',
        });
      }
    },

    adicionarCompra: async (dados) => {
      const uid = await obterUid();
      const id = novoId();
      const nova: Compra = { ...dados, id, status: 'disponível' };

      aplicar([nova, ...get().compras], get().vendas, uid);

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, {
        tipo: 'addCompra',
        id,
        dados: {
          nomeProduto: dados.nomeProduto,
          valorCompra: dados.valorCompra,
          detalhes: dados.detalhes,
          observacao: dados.observacao,
          dataCompra: dados.dataCompra.toISOString(),
        },
      });
    },

    editarCompra: async (id, dados) => {
      const uid = await obterUid();
      const atualizadas = get().compras.map((c) => (c.id === id ? { ...c, ...dados } : c));
      aplicar(atualizadas, get().vendas, uid);

      if (!uid) return { offline: true };

      const dadosJson: Partial<{
        nomeProduto: string;
        valorCompra: number;
        detalhes: string;
        observacao: string;
        dataCompra: string;
      }> = {};
      if (dados.nomeProduto !== undefined) dadosJson.nomeProduto = dados.nomeProduto;
      if (dados.valorCompra !== undefined) dadosJson.valorCompra = dados.valorCompra;
      if (dados.detalhes !== undefined) dadosJson.detalhes = dados.detalhes;
      if (dados.observacao !== undefined) dadosJson.observacao = dados.observacao;
      if (dados.dataCompra !== undefined) dadosJson.dataCompra = dados.dataCompra.toISOString();

      return enfileirarESincronizar(uid, {
        tipo: 'editCompra',
        id,
        dados: dadosJson,
      });
    },

    excluirCompra: async (id) => {
      const uid = await obterUid();
      aplicar(
        get().compras.filter((c) => c.id !== id),
        get().vendas,
        uid
      );

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, {
        tipo: 'excluirCompra',
        id,
      });
    },

    registrarVenda: async (dados) => {
      const uid = await obterUid();
      const compra = get().compras.find((c) => c.id === dados.compraId);
      if (!compra) throw new Error('Produto não encontrado no estoque.');
      if (compra.status !== 'disponível') throw new Error('Este item já foi vendido.');

      const id = novoId();
      const { lucro, margem } = calcularLucro(compra.valorCompra, dados.valorVenda);

      const novaVenda: Venda = {
        ...dados,
        id,
        lucroReais: Math.round(lucro * 100) / 100,
        margemLucroPorcentagem: Math.round(margem * 100) / 100,
      };

      aplicar(
        get().compras.map((c) =>
          c.id === dados.compraId ? { ...c, status: 'vendido' as const } : c
        ),
        [novaVenda, ...get().vendas],
        uid
      );

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, {
        tipo: 'addVenda',
        id,
        dados: {
          compraId: dados.compraId,
          valorVenda: dados.valorVenda,
          compradorNome: dados.compradorNome,
          compradorTelefone: dados.compradorTelefone,
          observacaoVenda: dados.observacaoVenda,
          detalhesFinaisProduto: dados.detalhesFinaisProduto,
          dataVenda: dados.dataVenda.toISOString(),
        },
      });
    },

    editarVenda: async (id, dados) => {
      const uid = await obterUid();
      const vendaAtual = get().vendas.find((v) => v.id === id);
      const compraOrigem = vendaAtual
        ? get().compras.find((c) => c.id === vendaAtual.compraId)
        : undefined;
      const custo = compraOrigem?.valorCompra ?? 0;
      const { lucro, margem } = calcularLucro(custo, dados.valorVenda);

      aplicar(
        get().compras,
        get().vendas.map((v) =>
          v.id === id
            ? {
                ...v,
                ...dados,
                lucroReais: Math.round(lucro * 100) / 100,
                margemLucroPorcentagem: Math.round(margem * 100) / 100,
              }
            : v
        ),
        uid
      );

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, {
        tipo: 'editVenda',
        id,
        dados,
      });
    },

    estornarVenda: async (id) => {
      const uid = await obterUid();
      const venda = get().vendas.find((v) => v.id === id);

      aplicar(
        get().compras.map((c) =>
          venda && c.id === venda.compraId ? { ...c, status: 'disponível' as const } : c
        ),
        get().vendas.filter((v) => v.id !== id),
        uid
      );

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, {
        tipo: 'estornarVenda',
        id,
      });
    },

    limparErro: () => set({ erro: null, status: 'idle' }),
    resetar: () =>
      set({
        compras: [],
        vendas: [],
        status: 'idle',
        erro: null,
        resumo: RESUMO_VAZIO,
        pendentes: 0,
        sincronizando: false,
        ultimaSincronizacao: null,
      }),
  };
});
