/**
 * @file useEstoqueStore.ts
 * @description Store Zustand de Compras e Vendas. A UI só fala com esta store.
 */

import { create } from 'zustand';
import type {
  Compra,
  NovaCompra,
  NovaVenda,
  ResumoEstoque,
  StatusCarregamento,
  Venda,
} from '../types';
import * as svc from '../services/estoqueService';
import { calcularResumo } from '../utils/resumo';

interface EstoqueState {
  compras: Compra[];
  vendas: Venda[];
  status: StatusCarregamento;
  erro: string | null;
  resumo: ResumoEstoque;

  carregarDados: () => Promise<void>;
  adicionarCompra: (dados: NovaCompra) => Promise<void>;
  editarCompra: (id: string, dados: Partial<Omit<NovaCompra, 'status'>>) => Promise<void>;
  excluirCompra: (id: string) => Promise<void>;
  registrarVenda: (dados: NovaVenda) => Promise<void>;
  editarVenda: (id: string, dados: Parameters<typeof svc.editarVenda>[1]) => Promise<void>;
  estornarVenda: (id: string) => Promise<void>;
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

export const useEstoqueStore = create<EstoqueState>((set, get) => {
  /** Executa uma mutação: marca status, captura erro e relança. */
  const mutar = async (fn: () => Promise<void>, msgErro: string) => {
    set({ status: 'carregando', erro: null });
    try {
      await fn();
    } catch (e) {
      set({ status: 'erro', erro: e instanceof Error ? e.message : msgErro });
      throw e;
    }
  };

  const aplicar = (compras: Compra[], vendas: Venda[]) =>
    set({ compras, vendas, resumo: calcularResumo(compras, vendas), status: 'sucesso' });

  return {
    compras: [],
    vendas: [],
    status: 'idle',
    erro: null,
    resumo: RESUMO_VAZIO,

    carregarDados: async () => {
      set({ status: 'carregando', erro: null });
      try {
        const [compras, vendas] = await Promise.all([svc.buscarCompras(), svc.buscarVendas()]);
        aplicar(compras, vendas);
      } catch (e) {
        set({
          status: 'erro',
          erro: e instanceof Error ? e.message : 'Erro ao carregar os dados.',
        });
      }
    },

    adicionarCompra: (dados) =>
      mutar(async () => {
        const nova = await svc.adicionarCompra(dados);
        aplicar([nova, ...get().compras], get().vendas);
      }, 'Erro ao adicionar compra.'),

    editarCompra: (id, dados) =>
      mutar(async () => {
        const atualizada = await svc.editarCompra(id, dados);
        aplicar(
          get().compras.map((c) => (c.id === id ? atualizada : c)),
          get().vendas
        );
      }, 'Erro ao editar compra.'),

    excluirCompra: (id) =>
      mutar(async () => {
        await svc.excluirCompra(id);
        aplicar(
          get().compras.filter((c) => c.id !== id),
          get().vendas
        );
      }, 'Erro ao excluir compra.'),

    registrarVenda: (dados) =>
      mutar(async () => {
        const venda = await svc.registrarVenda(dados);
        aplicar(
          get().compras.map((c) =>
            c.id === dados.compraId ? { ...c, status: 'vendido' as const } : c
          ),
          [venda, ...get().vendas]
        );
      }, 'Erro ao registrar venda.'),

    editarVenda: (id, dados) =>
      mutar(async () => {
        const atualizada = await svc.editarVenda(id, dados);
        aplicar(
          get().compras,
          get().vendas.map((v) => (v.id === id ? atualizada : v))
        );
      }, 'Erro ao editar venda.'),

    estornarVenda: (id) =>
      mutar(async () => {
        const venda = get().vendas.find((v) => v.id === id);
        await svc.estornarVenda(id);
        aplicar(
          get().compras.map((c) =>
            venda && c.id === venda.compraId ? { ...c, status: 'disponível' as const } : c
          ),
          get().vendas.filter((v) => v.id !== id)
        );
      }, 'Erro ao estornar venda.'),

    limparErro: () => set({ erro: null, status: 'idle' }),
    resetar: () =>
      set({ compras: [], vendas: [], status: 'idle', erro: null, resumo: RESUMO_VAZIO }),
  };
});
