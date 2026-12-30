/**
 * @file useEstoqueStore.ts
 * @description Store Zustand de Compras, Lotes e Vendas (simples e combos) com suporte offline-first.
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
  type CompraJson,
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
import {
  obterCompraIdsDaVenda,
  obterComprasDaVenda,
  somarCustoCompras,
} from '../utils/lote';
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
  adicionarLote: (itens: NovaCompra[]) => Promise<{ offline: boolean; loteId: string }>;
  editarCompra: (
    id: string,
    dados: Partial<NovaCompra>
  ) => Promise<{ offline: boolean }>;
  excluirCompra: (id: string) => Promise<{ offline: boolean }>;
  registrarVenda: (dados: NovaVenda) => Promise<{ offline: boolean; venda: Venda }>;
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

function compraParaJson(dados: NovaCompra): CompraJson {
  return {
    nomeProduto: dados.nomeProduto,
    valorCompra: dados.valorCompra,
    detalhes: dados.detalhes,
    observacao: dados.observacao,
    dataCompra: dados.dataCompra.toISOString(),
    status: dados.status ?? 'disponível',
    tipo: dados.tipo ?? 'outro',
    categoria: dados.categoria ?? '',
    precoAnunciado: dados.precoAnunciado ?? null,
    fotoUrl: dados.fotoUrl ?? '',
    loteId: dados.loteId ?? null,
    loteNome: dados.loteNome ?? '',
  };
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

  /** Enfileira uma ou mais operações otimistas e tenta sincronizar imediatamente. */
  const enfileirarESincronizar = async (
    uid: string,
    novasOps: NovaOp[]
  ): Promise<{ offline: boolean }> => {
    const completas: Op[] = novasOps.map((op) => ({ ...op, opId: novoId() }) as Op);
    const fila = await modificarFila(uid, (ops) => [...ops, ...completas]);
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

      const [cache, fila] = await Promise.all([lerCache(uid), lerFila(uid)]);
      set({ pendentes: fila.length });

      if (cache && get().compras.length === 0 && get().vendas.length === 0) {
        aplicar(cache.compras, cache.vendas, null, 'sucesso');
      }

      if (fila.length > 0) {
        const ok = await get().sincronizar();
        if (ok) return;
      }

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
      const nova: Compra = {
        ...dados,
        id,
        status: dados.status ?? 'disponível',
        tipo: dados.tipo ?? 'outro',
        categoria: dados.categoria ?? '',
        precoAnunciado: dados.precoAnunciado ?? null,
        fotoUrl: dados.fotoUrl ?? '',
        loteId: dados.loteId ?? null,
        loteNome: dados.loteNome ?? '',
      };

      aplicar([nova, ...get().compras], get().vendas, uid);

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, [
        {
          tipo: 'addCompra',
          id,
          dados: compraParaJson(nova),
        },
      ]);
    },

    adicionarLote: async (itens) => {
      if (itens.length === 0) {
        throw new Error('Adicione pelo menos um item ao lote.');
      }

      const uid = await obterUid();
      const loteId = novoId();
      const novasCompras: Compra[] = itens.map((item) => ({
        ...item,
        id: novoId(),
        status: item.status ?? 'disponível',
        tipo: item.tipo ?? 'outro',
        categoria: item.categoria ?? '',
        precoAnunciado: item.precoAnunciado ?? null,
        fotoUrl: item.fotoUrl ?? '',
        loteId,
        loteNome: item.loteNome ?? '',
      }));

      aplicar([...novasCompras, ...get().compras], get().vendas, uid);

      if (!uid) return { offline: true, loteId };

      const ops: NovaOp[] = novasCompras.map((c) => ({
        tipo: 'addCompra',
        id: c.id,
        dados: compraParaJson(c),
      }));

      const { offline } = await enfileirarESincronizar(uid, ops);
      return { offline, loteId };
    },

    editarCompra: async (id, dados) => {
      const uid = await obterUid();
      const atualizadas = get().compras.map((c) => (c.id === id ? { ...c, ...dados } : c));
      aplicar(atualizadas, get().vendas, uid);

      if (!uid) return { offline: true };

      const dadosJson: Partial<CompraJson> = {};
      if (dados.nomeProduto !== undefined) dadosJson.nomeProduto = dados.nomeProduto;
      if (dados.valorCompra !== undefined) dadosJson.valorCompra = dados.valorCompra;
      if (dados.detalhes !== undefined) dadosJson.detalhes = dados.detalhes;
      if (dados.observacao !== undefined) dadosJson.observacao = dados.observacao;
      if (dados.dataCompra !== undefined) dadosJson.dataCompra = dados.dataCompra.toISOString();
      if (dados.status !== undefined) dadosJson.status = dados.status;
      if (dados.tipo !== undefined) dadosJson.tipo = dados.tipo;
      if (dados.categoria !== undefined) dadosJson.categoria = dados.categoria;
      if (dados.precoAnunciado !== undefined) dadosJson.precoAnunciado = dados.precoAnunciado;
      if (dados.fotoUrl !== undefined) dadosJson.fotoUrl = dados.fotoUrl;
      if (dados.loteNome !== undefined) dadosJson.loteNome = dados.loteNome;

      return enfileirarESincronizar(uid, [
        {
          tipo: 'editCompra',
          id,
          dados: dadosJson,
        },
      ]);
    },

    excluirCompra: async (id) => {
      const uid = await obterUid();
      aplicar(
        get().compras.filter((c) => c.id !== id),
        get().vendas,
        uid
      );

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, [
        {
          tipo: 'excluirCompra',
          id,
        },
      ]);
    },

    registrarVenda: async (dados) => {
      const uid = await obterUid();
      const ids = obterCompraIdsDaVenda(dados);
      if (ids.length === 0) throw new Error('Selecione pelo menos um produto para vender.');

      const mapa = new Map(get().compras.map((c) => [c.id, c]));
      const itensSelecionados: Compra[] = [];
      for (const cid of ids) {
        const compra = mapa.get(cid);
        if (!compra) throw new Error('Um dos produtos selecionados não foi encontrado.');
        if (compra.status === 'vendido') {
          throw new Error(`"${compra.nomeProduto}" já foi vendido.`);
        }
        itensSelecionados.push(compra);
      }

      const id = novoId();
      const custoTotal = somarCustoCompras(itensSelecionados);
      const custosExtras = dados.custosVenda ?? 0;
      const { lucro, margem } = calcularLucro(custoTotal, dados.valorVenda, custosExtras);

      const novaVenda: Venda = {
        ...dados,
        id,
        compraId: ids[0],
        compraIds: ids,
        custosVenda: custosExtras,
        canalVenda: dados.canalVenda ?? '',
        lucroReais: Math.round(lucro * 100) / 100,
        margemLucroPorcentagem: Math.round(margem * 100) / 100,
      };

      const conjuntoIds = new Set(ids);
      aplicar(
        get().compras.map((c) =>
          conjuntoIds.has(c.id) ? { ...c, status: 'vendido' as const } : c
        ),
        [novaVenda, ...get().vendas],
        uid
      );

      if (!uid) return { offline: true, venda: novaVenda };

      const res = await enfileirarESincronizar(uid, [
        {
          tipo: 'addVenda',
          id,
          dados: {
            compraId: ids[0],
            compraIds: ids,
            valorVenda: dados.valorVenda,
            custosVenda: custosExtras,
            canalVenda: dados.canalVenda ?? '',
            compradorNome: dados.compradorNome,
            compradorTelefone: dados.compradorTelefone,
            observacaoVenda: dados.observacaoVenda,
            detalhesFinaisProduto: dados.detalhesFinaisProduto,
            dataVenda: dados.dataVenda.toISOString(),
          },
        },
      ]);
      return { ...res, venda: novaVenda };
    },

    editarVenda: async (id, dados) => {
      const uid = await obterUid();
      const vendaAtual = get().vendas.find((v) => v.id === id);
      const itensOrigem = vendaAtual ? obterComprasDaVenda(vendaAtual, get().compras) : [];
      const custo = somarCustoCompras(itensOrigem);
      const custosExtras = dados.custosVenda ?? vendaAtual?.custosVenda ?? 0;
      const { lucro, margem } = calcularLucro(custo, dados.valorVenda, custosExtras);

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

      return enfileirarESincronizar(uid, [
        {
          tipo: 'editVenda',
          id,
          dados,
        },
      ]);
    },

    estornarVenda: async (id) => {
      const uid = await obterUid();
      const venda = get().vendas.find((v) => v.id === id);
      const conjuntoIds = new Set(venda ? obterCompraIdsDaVenda(venda) : []);

      aplicar(
        get().compras.map((c) =>
          conjuntoIds.has(c.id) ? { ...c, status: 'disponível' as const } : c
        ),
        get().vendas.filter((v) => v.id !== id),
        uid
      );

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, [
        {
          tipo: 'estornarVenda',
          id,
        },
      ]);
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
