/**
 * @file utils/relatorioImpressao.ts
 * @description Monta os dados filtrados, o HTML A4 imprimível (com escape estrito + CSP contra XSS)
 * e o texto estruturado do Relatório Mensal do LootLedger:
 * - Lucro líquido e faturamento do mês
 * - Compras do mês
 * - Vendas do mês
 * - Itens no estoque com filtros funcionais (status, tipo e categoria)
 */

import type { Compra, Venda } from '../types';
import { calcularDiasEntre, formatarDataBr, formatarMoeda, formatarPorcentagem } from './format';
import {
  formatarTituloVenda,
  infoTipoItem,
  itemEmEstoque,
  labelCanalVenda,
  labelStatusItem,
  tipoCanonicoDoItem,
  type TipoItemCanonico,
} from './lote';

export type FiltroStatusRelatorio = 'todos' | 'disponível' | 'anunciado';
export type FiltroTipoRelatorio = 'todos' | TipoItemCanonico;

export interface FiltrosEstoqueRelatorio {
  status: FiltroStatusRelatorio;
  tipo: FiltroTipoRelatorio;
  categoria: string; // '' = todas
}

export interface DadosRelatorioMensal {
  ano: number;
  mes: number; // 0..11
  labelMesAno: string;
  faturamentoMes: number;
  lucroMes: number;
  margemMediaMes: number | null;
  ticketMedioMes: number;
  totalComprasMes: number;
  comprasMes: Compra[];
  vendasMes: Venda[];
  estoqueFiltrado: Compra[];
  capitalEstoqueFiltrado: number;
  potencialAnunciadoFiltrado: number;
  filtrosEstoque: FiltrosEstoqueRelatorio;
  descricaoFiltrosEstoque: string;
}

const MESES_EXTENSO = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

export function formatarMesAno(ano: number, mes: number): string {
  const nome = MESES_EXTENSO[mes] ?? '';
  return `${nome} de ${ano}`;
}

export function descreverFiltrosEstoque(filtros: FiltrosEstoqueRelatorio): string {
  const partes: string[] = [];
  if (filtros.status === 'disponível') partes.push('Status: Em estoque');
  else if (filtros.status === 'anunciado') partes.push('Status: Anunciado');

  if (filtros.tipo !== 'todos') {
    partes.push(`Tipo: ${infoTipoItem({ tipo: filtros.tipo }).label}`);
  }

  if (filtros.categoria.trim()) {
    partes.push(`Categoria: ${filtros.categoria.trim()}`);
  }

  return partes.length > 0 ? partes.join(' · ') : 'Todos os itens ativos no estoque';
}

export function filtrarItensEstoque(
  compras: Compra[],
  filtros: FiltrosEstoqueRelatorio
): Compra[] {
  const catNorm = filtros.categoria.trim().toLowerCase();

  return compras
    .filter((c) => {
      if (!itemEmEstoque(c)) return false;
      if (filtros.status !== 'todos' && c.status !== filtros.status) return false;
      if (filtros.tipo !== 'todos' && tipoCanonicoDoItem(c) !== filtros.tipo) return false;
      if (catNorm && (c.categoria ?? '').trim().toLowerCase() !== catNorm) return false;
      return true;
    })
    .sort((a, b) => b.dataCompra.getTime() - a.dataCompra.getTime());
}

/** Agrega compras/vendas do mês selecionado, faturamento, lucro e estoque filtrado. */
export function montarDadosRelatorioMensal(params: {
  compras: Compra[];
  vendas: Venda[];
  ano: number;
  mes: number; // 0..11
  filtrosEstoque: FiltrosEstoqueRelatorio;
}): DadosRelatorioMensal {
  const { compras, vendas, ano, mes, filtrosEstoque } = params;

  const comprasMes = compras
    .filter((c) => c.dataCompra.getFullYear() === ano && c.dataCompra.getMonth() === mes)
    .sort((a, b) => b.dataCompra.getTime() - a.dataCompra.getTime());

  const vendasMes = vendas
    .filter((v) => v.dataVenda.getFullYear() === ano && v.dataVenda.getMonth() === mes)
    .sort((a, b) => b.dataVenda.getTime() - a.dataVenda.getTime());

  const faturamentoMes = vendasMes.reduce((acc, v) => acc + v.valorVenda, 0);
  const lucroMes = vendasMes.reduce((acc, v) => acc + v.lucroReais, 0);
  const totalComprasMes = comprasMes.reduce((acc, c) => acc + c.valorCompra, 0);
  const ticketMedioMes = vendasMes.length > 0 ? faturamentoMes / vendasMes.length : 0;

  // Margem sobre o faturamento total do mês (lucro do mês / faturamento do mês)
  const margemMediaMes =
    faturamentoMes > 0 ? (lucroMes / faturamentoMes) * 100 : null;

  const estoqueFiltrado = filtrarItensEstoque(compras, filtrosEstoque);
  const capitalEstoqueFiltrado = estoqueFiltrado.reduce((acc, c) => acc + c.valorCompra, 0);
  const potencialAnunciadoFiltrado = estoqueFiltrado.reduce(
    (acc, c) => acc + (c.precoAnunciado && c.precoAnunciado > 0 ? c.precoAnunciado : 0),
    0
  );

  return {
    ano,
    mes,
    labelMesAno: formatarMesAno(ano, mes),
    faturamentoMes,
    lucroMes,
    margemMediaMes,
    ticketMedioMes,
    totalComprasMes,
    comprasMes,
    vendasMes,
    estoqueFiltrado,
    capitalEstoqueFiltrado,
    potencialAnunciadoFiltrado,
    filtrosEstoque,
    descricaoFiltrosEstoque: descreverFiltrosEstoque(filtrosEstoque),
  };
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Gera HTML A4 organizado e seguro (escape HTML + CSP) para impressão / salvar em PDF. */
export function montarHtmlRelatorioMensal(
  dados: DadosRelatorioMensal,
  todasCompras: Compra[],
  agora: Date = new Date()
): string {
  const emitidoEm = `${formatarDataBr(agora)} às ${agora.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;

  const corLucro = dados.lucroMes >= 0 ? '#16A34A' : '#DC2626';

  const linhasVendas =
    dados.vendasMes.length === 0
      ? `<tr><td colspan="6" class="empty">Nenhuma venda registrada em ${escaparHtml(dados.labelMesAno)}.</td></tr>`
      : dados.vendasMes
          .map((v) => {
            const titulo = formatarTituloVenda(v, todasCompras);
            const canal = labelCanalVenda(v.canalVenda);
            const pagCanal = [v.observacaoVenda.trim(), canal].filter(Boolean).join(' · ') || '—';
            const corLucroLinha = v.lucroReais >= 0 ? 'pos' : 'neg';
            return `
              <tr>
                <td class="nowrap">${escaparHtml(formatarDataBr(v.dataVenda))}</td>
                <td>
                  <div class="cell-title">${escaparHtml(titulo)}</div>
                  ${v.compradorNome.trim() ? `<div class="cell-sub">Comprador: ${escaparHtml(v.compradorNome.trim())}</div>` : ''}
                </td>
                <td>${escaparHtml(pagCanal)}</td>
                <td class="num">${escaparHtml(formatarMoeda(v.valorVenda))}</td>
                <td class="num muted">${(v.custosVenda ?? 0) > 0 ? escaparHtml(formatarMoeda(v.custosVenda ?? 0)) : '—'}</td>
                <td class="num ${corLucroLinha}">${escaparHtml(formatarMoeda(v.lucroReais))}</td>
              </tr>`;
          })
          .join('');

  const linhasCompras =
    dados.comprasMes.length === 0
      ? `<tr><td colspan="5" class="empty">Nenhuma compra registrada em ${escaparHtml(dados.labelMesAno)}.</td></tr>`
      : dados.comprasMes
          .map((c) => {
            const tipoCat = [infoTipoItem(c).label, c.categoria?.trim()].filter(Boolean).join(' · ');
            return `
              <tr>
                <td class="nowrap">${escaparHtml(formatarDataBr(c.dataCompra))}</td>
                <td>
                  <div class="cell-title">${escaparHtml(c.nomeProduto)}</div>
                  ${c.loteNome?.trim() ? `<div class="cell-sub">Lote: ${escaparHtml(c.loteNome.trim())}</div>` : ''}
                </td>
                <td>${escaparHtml(tipoCat)}</td>
                <td><span class="badge badge-${c.status === 'vendido' ? 'vendido' : c.status === 'anunciado' ? 'anunciado' : 'estoque'}">${escaparHtml(labelStatusItem(c.status))}</span></td>
                <td class="num">${escaparHtml(formatarMoeda(c.valorCompra))}</td>
              </tr>`;
          })
          .join('');

  const linhasEstoque =
    dados.estoqueFiltrado.length === 0
      ? `<tr><td colspan="6" class="empty">Nenhum item no estoque para o filtro selecionado.</td></tr>`
      : dados.estoqueFiltrado
          .map((c) => {
            const tipoCat = [infoTipoItem(c).label, c.categoria?.trim()].filter(Boolean).join(' · ');
            const dias = calcularDiasEntre(c.dataCompra, agora);
            return `
              <tr>
                <td>
                  <div class="cell-title">${escaparHtml(c.nomeProduto)}</div>
                  ${c.loteNome?.trim() ? `<div class="cell-sub">Lote: ${escaparHtml(c.loteNome.trim())}</div>` : ''}
                </td>
                <td>${escaparHtml(tipoCat)}</td>
                <td><span class="badge badge-${c.status === 'anunciado' ? 'anunciado' : 'estoque'}">${escaparHtml(labelStatusItem(c.status))}</span></td>
                <td class="nowrap muted">${escaparHtml(formatarDataBr(c.dataCompra))} (${dias}d)</td>
                <td class="num">${escaparHtml(formatarMoeda(c.valorCompra))}</td>
                <td class="num blue">${c.precoAnunciado && c.precoAnunciado > 0 ? escaparHtml(formatarMoeda(c.precoAnunciado)) : '—'}</td>
              </tr>`;
          })
          .join('');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <title>Relatório Mensal — ${escaparHtml(dados.labelMesAno)} | LootLedger</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-weight: 500;
      color: #0F172A;
      background: #FFFFFF;
      font-size: 12px;
      line-height: 1.45;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .page { max-width: 820px; margin: 0 auto; padding: 12px; }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-bottom: 2px solid #2563EB;
      padding-bottom: 12px;
      margin-bottom: 18px;
    }
    .brand { font-size: 20px; font-weight: 800; letter-spacing: -0.3px; }
    .brand-loot { color: #2563EB; }
    .brand-ledger { color: #1E40AF; }
    .subtitle { font-size: 12px; color: #64748B; margin-top: 2px; }
    .meta { text-align: right; font-size: 11px; color: #64748B; }
    .meta strong { display: block; font-size: 14px; color: #0F172A; margin-bottom: 2px; }

    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 20px;
    }
    .kpi {
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 10px 12px;
      background: #F8FAFC;
      break-inside: avoid;
    }
    .kpi-label { font-size: 11px; color: #64748B; font-weight: 600; margin-bottom: 4px; }
    .kpi-value { font-size: 16px; font-weight: 800; font-variant-numeric: tabular-nums; }
    .kpi-sub { font-size: 10px; color: #64748B; margin-top: 3px; }

    .section { margin-bottom: 20px; }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      margin-bottom: 8px;
      gap: 10px;
    }
    .section-title { font-size: 14px; font-weight: 700; color: #0F172A; margin: 0; }
    .section-meta { font-size: 11px; color: #64748B; }

    table { width: 100%; border-collapse: collapse; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; }
    thead { display: table-header-group; background: #EFF6FF; }
    th {
      text-align: left;
      padding: 8px 10px;
      font-size: 11px;
      font-weight: 700;
      color: #1E40AF;
      border-bottom: 1px solid #BFDBFE;
    }
    td {
      padding: 7px 10px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: top;
      font-size: 11.5px;
    }
    tr { break-inside: avoid; }
    tbody tr:last-child td { border-bottom: none; }
    tfoot td {
      background: #F8FAFC;
      font-weight: 700;
      border-top: 1.5px solid #CBD5E1;
      padding: 8px 10px;
    }
    .num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
    .nowrap { white-space: nowrap; }
    .muted { color: #64748B; }
    .pos { color: #16A34A; font-weight: 700; }
    .neg { color: #DC2626; font-weight: 700; }
    .blue { color: #2563EB; font-weight: 600; }
    .cell-title { font-weight: 600; color: #0F172A; }
    .cell-sub { font-size: 10px; color: #64748B; margin-top: 1px; }
    .empty { text-align: center; color: #64748B; padding: 14px; font-style: italic; }

    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 600;
      white-space: nowrap;
    }
    .badge-estoque { background: #E2E8F0; color: #334155; border: 1px solid #94A3B8; }
    .badge-anunciado { background: #FEF3C7; color: #B45309; border: 1px solid #FDE68A; }
    .badge-vendido { background: #DCFCE7; color: #15803D; border: 1px solid #BBF7D0; }

    .footer {
      margin-top: 18px;
      padding-top: 10px;
      border-top: 1px solid #E2E8F0;
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      color: #64748B;
    }
    @media print {
      .page { padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header">
      <div>
        <div class="brand"><span class="brand-loot">Loot</span><span class="brand-ledger">Ledger</span></div>
        <div class="subtitle">Relatório financeiro e de estoque</div>
      </div>
      <div class="meta">
        <strong>${escaparHtml(dados.labelMesAno)}</strong>
        Emitido em ${escaparHtml(emitidoEm)}
      </div>
    </div>

    <div class="kpi-grid">
      <div class="kpi">
        <div class="kpi-label">Faturamento do mês</div>
        <div class="kpi-value" style="color: #2563EB;">${escaparHtml(formatarMoeda(dados.faturamentoMes))}</div>
        <div class="kpi-sub">${dados.vendasMes.length} ${dados.vendasMes.length === 1 ? 'venda' : 'vendas'} · Ticket ${escaparHtml(formatarMoeda(dados.ticketMedioMes))}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Lucro líquido do mês</div>
        <div class="kpi-value" style="color: ${corLucro};">${escaparHtml(formatarMoeda(dados.lucroMes))}</div>
        <div class="kpi-sub">${dados.margemMediaMes !== null ? `Margem s/ faturamento ${escaparHtml(formatarPorcentagem(dados.margemMediaMes, 1))}` : 'Sem vendas no mês'}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Compras no mês</div>
        <div class="kpi-value">${escaparHtml(formatarMoeda(dados.totalComprasMes))}</div>
        <div class="kpi-sub">${dados.comprasMes.length} ${dados.comprasMes.length === 1 ? 'item comprado' : 'itens comprados'}</div>
      </div>
      <div class="kpi">
        <div class="kpi-label">Estoque (filtrado)</div>
        <div class="kpi-value">${escaparHtml(formatarMoeda(dados.capitalEstoqueFiltrado))}</div>
        <div class="kpi-sub">${dados.estoqueFiltrado.length} ${dados.estoqueFiltrado.length === 1 ? 'item' : 'itens'}${dados.potencialAnunciadoFiltrado > 0 ? ` · Anunc. ${escaparHtml(formatarMoeda(dados.potencialAnunciadoFiltrado))}` : ''}</div>
      </div>
    </div>

    <div class="section">
      <div class="section-head">
        <h2 class="section-title">Vendas de ${escaparHtml(dados.labelMesAno)}</h2>
        <span class="section-meta">${dados.vendasMes.length} ${dados.vendasMes.length === 1 ? 'registro' : 'registros'}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Item / Combo</th>
            <th>Pagamento / Canal</th>
            <th class="num">Venda</th>
            <th class="num">Custos</th>
            <th class="num">Lucro</th>
          </tr>
        </thead>
        <tbody>${linhasVendas}</tbody>
        ${
          dados.vendasMes.length > 0
            ? `<tfoot>
                <tr>
                  <td colspan="3">Totais do mês (${dados.vendasMes.length} ${dados.vendasMes.length === 1 ? 'venda' : 'vendas'})</td>
                  <td class="num blue">${escaparHtml(formatarMoeda(dados.faturamentoMes))}</td>
                  <td class="num muted">${escaparHtml(formatarMoeda(dados.vendasMes.reduce((a, v) => a + (v.custosVenda ?? 0), 0)))}</td>
                  <td class="num ${dados.lucroMes >= 0 ? 'pos' : 'neg'}">${escaparHtml(formatarMoeda(dados.lucroMes))}</td>
                </tr>
              </tfoot>`
            : ''
        }
      </table>
    </div>

    <div class="section">
      <div class="section-head">
        <h2 class="section-title">Compras de ${escaparHtml(dados.labelMesAno)}</h2>
        <span class="section-meta">${dados.comprasMes.length} ${dados.comprasMes.length === 1 ? 'registro' : 'registros'}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Data</th>
            <th>Produto</th>
            <th>Tipo / Categoria</th>
            <th>Status</th>
            <th class="num">Valor compra</th>
          </tr>
        </thead>
        <tbody>${linhasCompras}</tbody>
        ${
          dados.comprasMes.length > 0
            ? `<tfoot>
                <tr>
                  <td colspan="4">Total comprado no mês (${dados.comprasMes.length} ${dados.comprasMes.length === 1 ? 'item' : 'itens'})</td>
                  <td class="num">${escaparHtml(formatarMoeda(dados.totalComprasMes))}</td>
                </tr>
              </tfoot>`
            : ''
        }
      </table>
    </div>

    <div class="section">
      <div class="section-head">
        <h2 class="section-title">Itens no Estoque</h2>
        <span class="section-meta">${escaparHtml(dados.descricaoFiltrosEstoque)}</span>
      </div>
      <table>
        <thead>
          <tr>
            <th>Produto</th>
            <th>Tipo / Categoria</th>
            <th>Status</th>
            <th>Entrada</th>
            <th class="num">Custo</th>
            <th class="num">Anunciado</th>
          </tr>
        </thead>
        <tbody>${linhasEstoque}</tbody>
        ${
          dados.estoqueFiltrado.length > 0
            ? `<tfoot>
                <tr>
                  <td colspan="4">Total em estoque (${dados.estoqueFiltrado.length} ${dados.estoqueFiltrado.length === 1 ? 'item' : 'itens'})</td>
                  <td class="num">${escaparHtml(formatarMoeda(dados.capitalEstoqueFiltrado))}</td>
                  <td class="num blue">${dados.potencialAnunciadoFiltrado > 0 ? escaparHtml(formatarMoeda(dados.potencialAnunciadoFiltrado)) : '—'}</td>
                </tr>
              </tfoot>`
            : ''
        }
      </table>
    </div>

    <div class="footer">
      <span>LootLedger — Comprou, registrou, lucrou.</span>
      <span>Relatório gerado em ${escaparHtml(emitidoEm)}</span>
    </div>
  </div>
</body>
</html>`;
}

/** Gera versão textual organizada para compartilhamento / impressão no mobile (Android/iOS). */
export function montarTextoRelatorioMensal(
  dados: DadosRelatorioMensal,
  todasCompras: Compra[],
  agora: Date = new Date()
): string {
  const linhas: string[] = [
    `LOOTLEDGER — RELATÓRIO DE ${dados.labelMesAno.toUpperCase()}`,
    `Emitido em: ${formatarDataBr(agora)}`,
    '',
    'RESUMO DO MÊS',
    `- Faturamento: ${formatarMoeda(dados.faturamentoMes)} (${dados.vendasMes.length} ${dados.vendasMes.length === 1 ? 'venda' : 'vendas'})`,
    `- Lucro líquido: ${formatarMoeda(dados.lucroMes)}`,
    `- Compras no mês: ${formatarMoeda(dados.totalComprasMes)} (${dados.comprasMes.length} ${dados.comprasMes.length === 1 ? 'item' : 'itens'})`,
    '',
    `VENDAS DO MÊS (${dados.vendasMes.length})`,
  ];

  if (dados.vendasMes.length === 0) {
    linhas.push('- Nenhuma venda neste mês.');
  } else {
    for (const v of dados.vendasMes) {
      const titulo = formatarTituloVenda(v, todasCompras);
      linhas.push(
        `- ${formatarDataBr(v.dataVenda)} | ${titulo} | Venda: ${formatarMoeda(v.valorVenda)} | Lucro: ${formatarMoeda(v.lucroReais)}`
      );
    }
  }

  linhas.push('', `COMPRAS DO MÊS (${dados.comprasMes.length})`);
  if (dados.comprasMes.length === 0) {
    linhas.push('- Nenhuma compra neste mês.');
  } else {
    for (const c of dados.comprasMes) {
      linhas.push(
        `- ${formatarDataBr(c.dataCompra)} | ${c.nomeProduto} (${labelStatusItem(c.status)}) | Custo: ${formatarMoeda(c.valorCompra)}`
      );
    }
  }

  linhas.push(
    '',
    `ITENS NO ESTOQUE (${dados.estoqueFiltrado.length}) — ${dados.descricaoFiltrosEstoque}`
  );
  if (dados.estoqueFiltrado.length === 0) {
    linhas.push('- Nenhum item no estoque para este filtro.');
  } else {
    for (const c of dados.estoqueFiltrado) {
      const anunc =
        c.precoAnunciado && c.precoAnunciado > 0
          ? ` | Anunc.: ${formatarMoeda(c.precoAnunciado)}`
          : '';
      linhas.push(
        `- ${c.nomeProduto} [${labelStatusItem(c.status)}] | Custo: ${formatarMoeda(c.valorCompra)}${anunc}`
      );
    }
    linhas.push(
      `Total investido no estoque filtrado: ${formatarMoeda(dados.capitalEstoqueFiltrado)}`
    );
  }

  return linhas.join('\n');
}
