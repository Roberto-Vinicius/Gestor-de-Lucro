/**
 * @file utils/notaVenda.ts
 * @description Geração segura de comprovante / nota de venda (texto WhatsApp e HTML imprimível).
 * Nunca expõe custo de compra, lucro ou margem do vendedor no documento do comprador.
 */

import type { Compra, Venda } from '../types';
import { formatarDataBr, formatarMoeda } from './format';

export interface DadosNotaVenda {
  venda: Venda;
  itens: Compra[];
  emitidoEm?: Date;
}

/** Escapa caracteres especiais HTML para impedir XSS na impressão/PDF. */
export function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Gera código curto e determinístico de identificação do comprovante a partir do UUID. */
export function numeroNotaVenda(vendaId: string): string {
  const limpo = vendaId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const sufixo = (limpo.slice(0, 6) || '000000').padEnd(6, '0');
  return `LL-${sufixo}`;
}

function formatarDataHoraBr(d: Date): string {
  const hora = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${formatarDataBr(d)} às ${hora}:${min}`;
}

/** Monta comprovante formatado em texto limpo para WhatsApp / área de transferência. */
export function montarTextoNotaVenda({
  venda,
  itens,
  emitidoEm = new Date(),
}: DadosNotaVenda): string {
  const codigo = numeroNotaVenda(venda.id);
  const linhas: string[] = [
    `*LOOTLEDGER — COMPROVANTE DE VENDA*`,
    `Nº ${codigo}`,
    `────────────────────`,
    `Data da venda: ${formatarDataBr(venda.dataVenda)}`,
  ];

  if (venda.compradorNome.trim()) {
    linhas.push(`Comprador: ${venda.compradorNome.trim()}`);
  }
  if (venda.compradorTelefone.trim()) {
    linhas.push(`Telefone: ${venda.compradorTelefone.trim()}`);
  }

  linhas.push('');
  linhas.push(itens.length > 1 ? `*Itens (${itens.length}):*` : `*Item:*`);

  if (itens.length > 0) {
    for (const item of itens) {
      linhas.push(`• 1x ${item.nomeProduto}`);
    }
  } else {
    linhas.push(`• 1x Produto`);
  }

  if (venda.detalhesFinaisProduto.trim()) {
    linhas.push('');
    linhas.push(`*Condição / detalhes na entrega:*`);
    linhas.push(venda.detalhesFinaisProduto.trim());
  }

  linhas.push('');
  if (venda.observacaoVenda.trim()) {
    linhas.push(`Pagamento: ${venda.observacaoVenda.trim()}`);
  } else {
    linhas.push(`Situação: Pago`);
  }
  linhas.push(`*Valor total: ${formatarMoeda(venda.valorVenda)}*`);
  linhas.push(`────────────────────`);
  linhas.push(`Emitido em ${formatarDataHoraBr(emitidoEm)}`);
  linhas.push(`Comprovante de venda · Sem valor fiscal · LootLedger`);

  return linhas.join('\n');
}

/** Monta HTML autocontido e escapado (com CSP restrita) pronto para impressão/PDF. */
export function montarHtmlNotaVenda({
  venda,
  itens,
  emitidoEm = new Date(),
}: DadosNotaVenda): string {
  const codigo = escaparHtml(numeroNotaVenda(venda.id));
  const dataVenda = escaparHtml(formatarDataBr(venda.dataVenda));
  const dataEmissao = escaparHtml(formatarDataHoraBr(emitidoEm));
  const valorTotal = escaparHtml(formatarMoeda(venda.valorVenda));
  const compradorNome = venda.compradorNome.trim() ? escaparHtml(venda.compradorNome.trim()) : '';
  const compradorTel = venda.compradorTelefone.trim()
    ? escaparHtml(venda.compradorTelefone.trim())
    : '';
  const formaPag = venda.observacaoVenda.trim() ? escaparHtml(venda.observacaoVenda.trim()) : '';
  const detalhes = venda.detalhesFinaisProduto.trim()
    ? escaparHtml(venda.detalhesFinaisProduto.trim()).replace(/\n/g, '<br/>')
    : '';

  const linhasItens =
    itens.length > 0
      ? itens
          .map(
            (item, idx) => `
          <tr>
            <td class="col-num">${idx + 1}</td>
            <td class="col-nome">${escaparHtml(item.nomeProduto)}</td>
            <td class="col-qtd">1</td>
          </tr>`
          )
          .join('')
      : `
          <tr>
            <td class="col-num">1</td>
            <td class="col-nome">Produto</td>
            <td class="col-qtd">1</td>
          </tr>`;

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline';" />
  <title>Comprovante ${codigo} — LootLedger</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-weight: 500;
      color: #0F172A;
      background: #FFFFFF;
      padding: 28px 20px;
    }
    .sheet {
      max-width: 560px;
      margin: 0 auto;
      border: 1px solid #E2E8F0;
      border-radius: 12px;
      overflow: hidden;
    }
    .top-bar {
      background: #2563EB;
      color: #FFFFFF;
      padding: 20px 24px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .brand { font-size: 20px; font-weight: 800; letter-spacing: -0.3px; }
    .sub { font-size: 12px; opacity: 0.9; margin-top: 2px; }
    .doc-num {
      font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-size: 13px;
      font-weight: 700;
      background: rgba(255, 255, 255, 0.16);
      padding: 6px 10px;
      border-radius: 6px;
    }
    .body { padding: 22px 24px; }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      padding-bottom: 16px;
      border-bottom: 1px dashed #CBD5E1;
    }
    .meta-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #64748B;
      font-weight: 600;
    }
    .meta-value {
      font-size: 14px;
      font-weight: 600;
      color: #0F172A;
      margin-top: 3px;
    }
    .section { margin-top: 18px; }
    .section-title {
      font-size: 12px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      color: #475569;
      font-weight: 700;
      margin-bottom: 8px;
    }
    table { width: 100%; border-collapse: collapse; }
    th {
      text-align: left;
      font-size: 11px;
      color: #64748B;
      padding: 8px 6px;
      border-bottom: 1px solid #CBD5E1;
    }
    td {
      font-size: 14px;
      padding: 10px 6px;
      border-bottom: 1px solid #E2E8F0;
    }
    .col-num { width: 36px; color: #64748B; font-family: ui-monospace, monospace; }
    .col-nome { font-weight: 600; }
    .col-qtd { width: 52px; text-align: right; font-family: ui-monospace, monospace; }
    .detalhes-box {
      background: #F8FAFC;
      border: 1px solid #E2E8F0;
      border-radius: 8px;
      padding: 12px;
      font-size: 13px;
      line-height: 1.5;
      color: #334155;
    }
    .total-box {
      margin-top: 20px;
      background: #EFF6FF;
      border: 1px solid #BFDBFE;
      border-radius: 10px;
      padding: 14px 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .total-label { font-size: 13px; font-weight: 700; color: #1E40AF; }
    .total-sub { font-size: 12px; color: #475569; margin-top: 2px; }
    .total-valor {
      font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Arial, sans-serif;
      font-weight: 500;
      font-size: 22px;
      font-weight: 700;
      color: #2563EB;
    }
    .footer {
      margin-top: 18px;
      padding-top: 14px;
      border-top: 1px dashed #CBD5E1;
      display: flex;
      justify-content: space-between;
      font-size: 11px;
      color: #64748B;
    }
    @media print {
      body { padding: 0; }
      .sheet { border: none; max-width: 100%; }
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="top-bar">
      <div>
        <div class="brand">Loot<span style="color:#60A5FA">Ledger</span></div>
        <div class="sub">Comprovante de Venda</div>
      </div>
      <div class="doc-num">#${codigo}</div>
    </div>

    <div class="body">
      <div class="meta-grid">
        <div>
          <div class="meta-label">Data da venda</div>
          <div class="meta-value">${dataVenda}</div>
        </div>
        <div>
          <div class="meta-label">Pagamento</div>
          <div class="meta-value">${formaPag || 'Pago'}</div>
        </div>
        ${
          compradorNome
            ? `<div>
          <div class="meta-label">Comprador</div>
          <div class="meta-value">${compradorNome}</div>
        </div>`
            : ''
        }
        ${
          compradorTel
            ? `<div>
          <div class="meta-label">Telefone</div>
          <div class="meta-value">${compradorTel}</div>
        </div>`
            : ''
        }
      </div>

      <div class="section">
        <div class="section-title">Itens (${Math.max(1, itens.length)})</div>
        <table>
          <thead>
            <tr>
              <th class="col-num">#</th>
              <th>Descrição</th>
              <th class="col-qtd">Qtd</th>
            </tr>
          </thead>
          <tbody>
            ${linhasItens}
          </tbody>
        </table>
      </div>

      ${
        detalhes
          ? `<div class="section">
        <div class="section-title">Condição e detalhes na entrega</div>
        <div class="detalhes-box">${detalhes}</div>
      </div>`
          : ''
      }

      <div class="total-box">
        <div>
          <div class="total-label">Valor total pago</div>
          ${formaPag ? `<div class="total-sub">Pagamento via ${formaPag}</div>` : ''}
        </div>
        <div class="total-valor">${valorTotal}</div>
      </div>

      <div class="footer">
        <span>Emitido em ${dataEmissao}</span>
        <span>Documento sem valor fiscal</span>
      </div>
    </div>
  </div>
</body>
</html>`;
}
