/**
 * @file useEstoqueStore.ts
 * @description Store Zustand de Compras, Lotes e Vendas (simples e combos) com suporte offline-first.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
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
  AnuncioCombo,
  Compra,
  NovaCompra,
  NovaVenda,
  NovoAnuncioCombo,
  ResumoEstoque,
  StatusCarregamento,
  Venda,
} from '../types';
import {
  itemDeveVoltarParaDisponivel,
  obterCompraIdsDaVenda,
  obterComprasAtivasDoAnuncioCombo,
  obterComprasDaVenda,
  somarCustoCompras,
} from '../utils/lote';
import { calcularLucro, calcularResumo } from '../utils/resumo';

const CHAVE_ORDEM_COMBO_VENDA = '@gestorlucro/ordem_combo_venda_v1:';

type MapaOrdemComboVenda = Record<string, string[]>;

async function lerOrdemComboVenda(uid: string): Promise<MapaOrdemComboVenda> {
  try {
    const raw = await AsyncStorage.getItem(`${CHAVE_ORDEM_COMBO_VENDA}${uid}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const limpo: MapaOrdemComboVenda = {};
    for (const [vendaId, ids] of Object.entries(parsed as Record<string, unknown>)) {
      if (Array.isArray(ids)) {
        const validos = ids.filter((x): x is string => typeof x === 'string' && x.length > 0);
        if (validos.length > 1) limpo[vendaId] = validos;
      }
    }
    return limpo;
  } catch {
    return {};
  }
}

async function salvarOrdemComboVenda(uid: string, mapa: MapaOrdemComboVenda): Promise<void> {
  try {
    await AsyncStorage.setItem(`${CHAVE_ORDEM_COMBO_VENDA}${uid}`, JSON.stringify(mapa));
  } catch {
    // Persistência best-effort
  }
}

function aplicarOrdemComboNasVendas(
  vendas: Venda[],
  mapa: MapaOrdemComboVenda
): Venda[] {
  if (Object.keys(mapa).length === 0) return vendas;
  return vendas.map((v) => {
    const ordem = mapa[v.id];
    const atualIds = obterCompraIdsDaVenda(v);
    if (!ordem || atualIds.length <= 1) return v;

    const conjuntoAtual = new Set(atualIds);
    const ordenados = ordem.filter((id) => conjuntoAtual.has(id));
    for (const id of atualIds) {
      if (!ordenados.includes(id)) ordenados.push(id);
    }
    if (ordenados.length === 0) return v;
    return {
      ...v,
      compraId: ordenados[0],
      compraIds: ordenados,
    };
  });
}

interface EstoqueState {
  compras: Compra[];
  vendas: Venda[];
  anunciosCombo: AnuncioCombo[];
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
  criarAnuncioCombo: (
    dados: NovoAnuncioCombo
  ) => Promise<{ offline: boolean; anuncio: AnuncioCombo }>;
  editarAnuncioCombo: (
    id: string,
    dados: NovoAnuncioCombo
  ) => Promise<{ offline: boolean }>;
  excluirAnuncioCombo: (id: string) => Promise<{ offline: boolean }>;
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
    status: StatusCarregamento = 'sucesso',
    anunciosCombo?: AnuncioCombo[]
  ) => {
    const combos = anunciosCombo ?? get().anunciosCombo;
    set({
      compras,
      vendas,
      anunciosCombo: combos,
      resumo: calcularResumo(compras, vendas),
      status,
    });
    if (uid) {
      void salvarCache(uid, compras, vendas, combos);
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
    anunciosCombo: [],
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
          const [compras, vendasRaw, anunciosCombo, ordemCombos] = await Promise.all([
            svc.buscarCompras(),
            svc.buscarVendas(),
            svc.buscarAnunciosCombo(),
            lerOrdemComboVenda(uid),
          ]);
          const vendas = aplicarOrdemComboNasVendas(vendasRaw, ordemCombos);
          aplicar(compras, vendas, uid, 'sucesso', anunciosCombo);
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

      const [cache, fila, ordemCombos] = await Promise.all([
        lerCache(uid),
        lerFila(uid),
        lerOrdemComboVenda(uid),
      ]);
      set({ pendentes: fila.length });

      if (cache && get().compras.length === 0 && get().vendas.length === 0) {
        aplicar(
          cache.compras,
          aplicarOrdemComboNasVendas(cache.vendas, ordemCombos),
          null,
          'sucesso',
          cache.anunciosCombo
        );
      }

      if (fila.length > 0) {
        const ok = await get().sincronizar();
        if (ok) return;
      }

      try {
        const [compras, vendasRaw, anunciosCombo] = await Promise.all([
          svc.buscarCompras(),
          svc.buscarVendas(),
          svc.buscarAnunciosCombo(),
        ]);
        const vendas = aplicarOrdemComboNasVendas(vendasRaw, ordemCombos);
        aplicar(compras, vendas, uid, 'sucesso', anunciosCombo);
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
      const comprasRestantes = get().compras.filter((c) => c.id !== id);
      const combosAtualizados = get()
        .anunciosCombo.map((a) => ({
          ...a,
          compraIds: a.compraIds.filter((cid) => cid !== id),
        }))
        .filter((a) => a.compraIds.length > 0);

      aplicar(comprasRestantes, get().vendas, uid, 'sucesso', combosAtualizados);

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
      const comprasAtualizadas = get().compras.map((c) =>
        conjuntoIds.has(c.id) ? { ...c, status: 'vendido' as const } : c
      );

      // Fecha combos que ficaram sem itens ativos após a venda
      const combosEncerradosIds = get()
        .anunciosCombo.filter(
          (a) => obterComprasAtivasDoAnuncioCombo(a, comprasAtualizadas).length === 0
        )
        .map((a) => a.id);
      const combosEncerradosSet = new Set(combosEncerradosIds);
      const combosRestantes = get().anunciosCombo.filter(
        (a) => !combosEncerradosSet.has(a.id)
      );

      aplicar(
        comprasAtualizadas,
        [novaVenda, ...get().vendas],
        uid,
        'sucesso',
        combosRestantes
      );

      if (!uid) return { offline: true, venda: novaVenda };

      if (ids.length > 1) {
        const mapaAtual = await lerOrdemComboVenda(uid);
        await salvarOrdemComboVenda(uid, { ...mapaAtual, [id]: ids });
      }

      const ops: NovaOp[] = [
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
        ...combosEncerradosIds.map((anuncioId) => ({
          tipo: 'excluirAnuncioCombo' as const,
          id: anuncioId,
        })),
      ];

      const res = await enfileirarESincronizar(uid, ops);
      return { ...res, venda: novaVenda };
    },

    editarVenda: async (id, dados) => {
      const uid = await obterUid();
      const vendaAtual = get().vendas.find((v) => v.id === id);
      const itensOrigem = vendaAtual ? obterComprasDaVenda(vendaAtual, get().compras) : [];
      const custo = somarCustoCompras(itensOrigem);
      const custosExtras = dados.custosVenda ?? vendaAtual?.custosVenda ?? 0;
      const { lucro, margem } = calcularLucro(custo, dados.valorVenda, custosExtras);

      const compraIdsOrdenados =
        dados.compraIds && dados.compraIds.length > 0
          ? Array.from(new Set(dados.compraIds.filter(Boolean)))
          : undefined;

      aplicar(
        get().compras,
        get().vendas.map((v) =>
          v.id === id
            ? {
                ...v,
                ...dados,
                ...(compraIdsOrdenados
                  ? { compraId: compraIdsOrdenados[0], compraIds: compraIdsOrdenados }
                  : {}),
                lucroReais: Math.round(lucro * 100) / 100,
                margemLucroPorcentagem: Math.round(margem * 100) / 100,
              }
            : v
        ),
        uid
      );

      if (!uid) return { offline: true };

      if (compraIdsOrdenados && compraIdsOrdenados.length > 1) {
        const mapaAtual = await lerOrdemComboVenda(uid);
        await salvarOrdemComboVenda(uid, { ...mapaAtual, [id]: compraIdsOrdenados });
      }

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

      const mapaAtual = await lerOrdemComboVenda(uid);
      if (mapaAtual[id]) {
        const { [id]: _removido, ...resto } = mapaAtual;
        await salvarOrdemComboVenda(uid, resto);
      }

      return enfileirarESincronizar(uid, [
        {
          tipo: 'estornarVenda',
          id,
        },
      ]);
    },

    criarAnuncioCombo: async (dados) => {
      const ids = Array.from(new Set(dados.compraIds.filter(Boolean)));
      if (ids.length < 2) {
        throw new Error('Selecione pelo menos 2 itens para anunciar em lote.');
      }
      if (!Number.isFinite(dados.precoAnunciado) || dados.precoAnunciado <= 0) {
        throw new Error('Informe um valor de anúncio maior que zero para o combo.');
      }

      const tituloLimpo = dados.titulo.trim();
      if (!tituloLimpo) {
        throw new Error('Informe um título para o anúncio em lote.');
      }

      const uid = await obterUid();
      const id = novoId();
      const anuncio: AnuncioCombo = {
        id,
        titulo: tituloLimpo,
        precoAnunciado: Math.round(dados.precoAnunciado * 100) / 100,
        compraIds: ids,
        observacao: (dados.observacao ?? '').trim(),
        fotoUrl: (dados.fotoUrl ?? '').trim(),
        criadoEm: new Date(),
      };

      const conjuntoIds = new Set(ids);
      // Atualiza apenas status dos itens para 'anunciado', SEM alterar precoAnunciado individual
      const comprasAtualizadas = get().compras.map((c) =>
        conjuntoIds.has(c.id) && c.status !== 'vendido'
          ? { ...c, status: 'anunciado' as const }
          : c
      );

      aplicar(
        comprasAtualizadas,
        get().vendas,
        uid,
        'sucesso',
        [anuncio, ...get().anunciosCombo]
      );

      if (!uid) return { offline: true, anuncio };

      const res = await enfileirarESincronizar(uid, [
        {
          tipo: 'salvarAnuncioCombo',
          id,
          dados: {
            titulo: anuncio.titulo,
            precoAnunciado: anuncio.precoAnunciado,
            compraIds: anuncio.compraIds,
            observacao: anuncio.observacao,
            fotoUrl: anuncio.fotoUrl,
          },
        },
      ]);
      return { ...res, anuncio };
    },

    editarAnuncioCombo: async (id, dados) => {
      const ids = Array.from(new Set(dados.compraIds.filter(Boolean)));
      if (ids.length < 2) {
        throw new Error('Selecione pelo menos 2 itens para anunciar em lote.');
      }
      if (!Number.isFinite(dados.precoAnunciado) || dados.precoAnunciado <= 0) {
        throw new Error('Informe um valor de anúncio maior que zero para o combo.');
      }

      const tituloLimpo = dados.titulo.trim();
      if (!tituloLimpo) {
        throw new Error('Informe um título para o anúncio em lote.');
      }

      const uid = await obterUid();
      const atual = get().anunciosCombo.find((a) => a.id === id);
      const antigos = new Set(atual?.compraIds ?? []);
      const novos = new Set(ids);

      const combosAtualizados = get().anunciosCombo.map((a) =>
        a.id === id
          ? {
              ...a,
              titulo: tituloLimpo,
              precoAnunciado: Math.round(dados.precoAnunciado * 100) / 100,
              compraIds: ids,
              observacao: (dados.observacao ?? '').trim(),
              fotoUrl: (dados.fotoUrl ?? '').trim(),
            }
          : a
      );

      const comprasAtualizadas = get().compras.map((c) => {
        if (novos.has(c.id) && c.status !== 'vendido') {
          return { ...c, status: 'anunciado' as const };
        }
        if (
          antigos.has(c.id) &&
          !novos.has(c.id) &&
          itemDeveVoltarParaDisponivel(c, combosAtualizados)
        ) {
          return { ...c, status: 'disponível' as const };
        }
        return c;
      });

      aplicar(comprasAtualizadas, get().vendas, uid, 'sucesso', combosAtualizados);

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, [
        {
          tipo: 'salvarAnuncioCombo',
          id,
          dados: {
            titulo: tituloLimpo,
            precoAnunciado: Math.round(dados.precoAnunciado * 100) / 100,
            compraIds: ids,
            observacao: (dados.observacao ?? '').trim(),
            fotoUrl: (dados.fotoUrl ?? '').trim(),
          },
        },
      ]);
    },

    excluirAnuncioCombo: async (id) => {
      const uid = await obterUid();
      const alvo = get().anunciosCombo.find((a) => a.id === id);
      const idsAfetados = new Set(alvo?.compraIds ?? []);
      const combosRestantes = get().anunciosCombo.filter((a) => a.id !== id);

      const comprasAtualizadas = get().compras.map((c) =>
        idsAfetados.has(c.id) && itemDeveVoltarParaDisponivel(c, combosRestantes)
          ? { ...c, status: 'disponível' as const }
          : c
      );

      aplicar(comprasAtualizadas, get().vendas, uid, 'sucesso', combosRestantes);

      if (!uid) return { offline: true };

      return enfileirarESincronizar(uid, [
        {
          tipo: 'excluirAnuncioCombo',
          id,
        },
      ]);
    },

    limparErro: () => set({ erro: null, status: 'idle' }),
    resetar: () =>
      set({
        compras: [],
        vendas: [],
        anunciosCombo: [],
        status: 'idle',
        erro: null,
        resumo: RESUMO_VAZIO,
        pendentes: 0,
        sincronizando: false,
        ultimaSincronizacao: null,
      }),
  };
});
