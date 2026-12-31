/**
 * @file utils/format.ts
 * @description Utilitários de formatação de moeda, datas, tempo em estoque e telefone.
 */

/** Formata um número como moeda brasileira (ex: R$ 1.250,00). */
export function formatarMoeda(valor: number): string {
  const seguro = Number.isFinite(valor) ? valor : 0;
  return seguro.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/** Formata porcentagem no padrão brasileiro com vírgula (ex: 27,5%, 65%). */
export function formatarPorcentagem(valor: number, casasDecimais = 1): string {
  const seguro = Number.isFinite(valor) ? valor : 0;
  return `${new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: casasDecimais,
    maximumFractionDigits: casasDecimais,
  }).format(seguro)}%`;
}

/** Formata valor de forma compacta para gráficos (ex: 1,2k, -450). */
export function formatarMoedaCompacta(valor: number): string {
  if (!Number.isFinite(valor) || valor === 0) return '';
  const sinal = valor < 0 ? '-' : '';
  const abs = Math.abs(valor);
  if (abs >= 1_000_000) {
    return `${sinal}${(abs / 1_000_000).toFixed(1).replace('.', ',')}M`;
  }
  if (abs >= 1_000) {
    return `${sinal}${(abs / 1_000).toFixed(1).replace('.', ',')}k`;
  }
  return `${sinal}${Math.round(abs)}`;
}

/** Formata Date para DD/MM/AAAA. */
export function formatarDataBr(data: Date): string {
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = data.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

/** Calcula quantos dias inteiros se passaram entre duas datas (mínimo 0). */
export function calcularDiasEntre(inicio: Date, fim: Date = new Date()): number {
  const msPorDia = 86_400_000;
  const a = new Date(inicio.getFullYear(), inicio.getMonth(), inicio.getDate()).getTime();
  const b = new Date(fim.getFullYear(), fim.getMonth(), fim.getDate()).getTime();
  return Math.max(0, Math.floor((b - a) / msPorDia));
}

/** Texto legível para tempo em estoque (ex: "Hoje", "há 5 dias"). */
export function formatarTempoEstoque(dias: number): string {
  if (dias <= 0) return 'Hoje';
  if (dias === 1) return 'há 1 dia';
  if (dias < 30) return `há ${dias} dias`;
  const meses = Math.floor(dias / 30);
  if (meses === 1) return 'há 1 mês';
  return `há ${meses} meses`;
}

/**
 * Normaliza telefone brasileiro para link do WhatsApp (https://wa.me/55...).
 * Retorna null se não tiver DDD + número válidos.
 */
export function telefoneParaWhatsApp(telefone: string): string | null {
  const digitos = telefone.replace(/\D/g, '');
  if (digitos.length === 10 || digitos.length === 11) {
    return `55${digitos}`;
  }
  if ((digitos.length === 12 || digitos.length === 13) && digitos.startsWith('55')) {
    return digitos;
  }
  return null;
}

/** Calcula preço sugerido de venda dado o custo e a margem desejada (% sobre o custo). */
export function calcularPrecoPorMargem(custo: number, margemPercentual: number): number {
  if (!Number.isFinite(custo) || custo <= 0) return 0;
  return Math.round(custo * (1 + margemPercentual / 100) * 100) / 100;
}
