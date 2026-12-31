/**
 * @file components/XmbBackground.web.tsx
 * @description Fundo animado clássico estilo PS3 XMB (CrossMediaBar) em HTML5 Canvas:
 * gradiente azul celeste → cobalto profundo, véu de seda 3D translúcido em movimento
 * contínuo e brilhos/partículas cintilantes (glitter + bokeh) acompanhando a onda como no PS3.
 */

import React, { useEffect, useRef } from 'react';
import { useTheme } from '../store/useThemeStore';

interface CamadaSeda {
  /** Quantidade de faixas finas que compõem a malha de seda */
  fatias: number;
  /** Offset vertical relativo */
  yOffset: number;
  /** Escala vertical da amplitude */
  escalaY: number;
  /** Frequência longitudinal */
  freqU: number;
  /** Torção transversal */
  torcao: number;
  /** Velocidade temporal */
  vel: number;
  /** Fase inicial */
  fase: number;
  /** Opacidade do preenchimento de cada faixa */
  alfaFill: number;
  /** Opacidade da linha luminosa de crista */
  alfaStroke: number;
  /** Intensidade da paralaxe com o cursor */
  paralaxe: number;
}

interface BrilhoXmb {
  /** Índice da camada de seda que a partícula acompanha */
  camadaIdx: number;
  /** Posição longitudinal inicial (0..1) */
  u0: number;
  /** Posição transversal na largura da fita (-1.2..1.2) */
  v0: number;
  /** Desvio vertical sutil fora da fita (em fração da altura) */
  desvioY: number;
  /** Velocidade de deriva ao longo da onda */
  velU: number;
  /** Velocidade de flutuação suave em v */
  velV: number;
  /** Raio visual em px */
  raio: number;
  /** true = bokeh macio desfocado; false = ponto cintilante nítido */
  ehBokeh: boolean;
  /** Intensidade máxima */
  alfaMax: number;
  /** Frequência de cintilação */
  freqPisca: number;
  /** Fase inicial da cintilação */
  fase: number;
}

const CAMADAS: CamadaSeda[] = [
  // Véu principal amplo (forma o grande arco diagonal da esquerda para o centro-direita)
  {
    fatias: 18,
    yOffset: 0.0,
    escalaY: 1.0,
    freqU: 1.0,
    torcao: 1.55,
    vel: 0.42,
    fase: 0.35,
    alfaFill: 0.068,
    alfaStroke: 0.14,
    paralaxe: 18,
  },
  // Segundo véu entrelaçado (cria os cruzamentos luminosos característicos do PS3 XMB)
  {
    fatias: 14,
    yOffset: 0.035,
    escalaY: 0.84,
    freqU: 1.18,
    torcao: 2.05,
    vel: 0.34,
    fase: 2.15,
    alfaFill: 0.056,
    alfaStroke: 0.16,
    paralaxe: 28,
  },
  // Terceiro filamento fino de destaque (dá nitidez às bordas de seda)
  {
    fatias: 8,
    yOffset: -0.02,
    escalaY: 0.68,
    freqU: 0.92,
    torcao: 1.25,
    vel: 0.51,
    fase: 4.1,
    alfaFill: 0.042,
    alfaStroke: 0.22,
    paralaxe: 34,
  },
];

function hash01(seed: number): number {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
  return s - Math.floor(s);
}

/**
 * Gera partículas cintilantes (micro-brilhos + bokeh macio) presas ao fluxo das ondas XMB,
 * reproduzindo o efeito clássico de poeira de luz do PS3 (firmware 3.0+).
 */
function criarBrilhosPs3(qtd: number): BrilhoXmb[] {
  const lista: BrilhoXmb[] = [];
  for (let i = 0; i < qtd; i++) {
    const r1 = hash01(i * 1.37 + 0.1);
    const r2 = hash01(i * 2.91 + 5.7);
    const r3 = hash01(i * 4.13 + 11.3);
    const r4 = hash01(i * 6.73 + 23.9);
    const r5 = hash01(i * 9.19 + 41.2);

    const ehDisperso = i >= qtd - 18; // ~18 partículas levemente desgarradas perto da borda
    const ehBokeh = r3 > 0.64;

    lista.push({
      camadaIdx: i % 3 === 0 ? 1 : 0,
      u0: r1,
      v0: (r2 * 2 - 1) * (ehDisperso ? 1.35 : 0.92),
      desvioY: ehDisperso ? (r4 * 2 - 1) * 0.075 : (r4 * 2 - 1) * 0.014,
      velU: 0.008 + r5 * 0.018,
      velV: 0.16 + r3 * 0.28,
      raio: ehBokeh ? 2.4 + r4 * 3.4 : 0.85 + r4 * 1.35,
      ehBokeh,
      alfaMax: ehBokeh ? 0.34 + r5 * 0.34 : 0.45 + r5 * 0.5,
      freqPisca: 0.9 + r2 * 2.3,
      fase: r3 * Math.PI * 2,
    });
  }
  return lista;
}

/** Cria sprite radial em canvas offscreen para desenhar bokeh suave em 60fps. */
function criarSpriteBrilho(corCentro: string, corHalo: string): HTMLCanvasElement {
  const sprite = document.createElement('canvas');
  const tam = 32;
  sprite.width = tam;
  sprite.height = tam;
  const sctx = sprite.getContext('2d');
  if (sctx) {
    const metade = tam / 2;
    const grad = sctx.createRadialGradient(metade, metade, 0, metade, metade, metade);
    grad.addColorStop(0, corCentro);
    grad.addColorStop(0.28, corHalo);
    grad.addColorStop(0.68, 'rgba(190, 232, 255, 0.08)');
    grad.addColorStop(1, 'rgba(190, 232, 255, 0)');
    sctx.fillStyle = grad;
    sctx.fillRect(0, 0, tam, tam);
  }
  return sprite;
}

/**
 * Calcula a altura Y de um ponto (u, v) na superfície de seda 3D do XMB.
 * u ∈ [0, 1] (esquerda → direita), v ∈ [-1, 1] (largura transversal do véu).
 */
function pontoSedaY(
  u: number,
  v: number,
  t: number,
  altura: number,
  c: CamadaSeda,
  px: number,
  py: number
): number {
  // Arco principal clássico do XMB: sobe da esquerda inferior, faz crista no centro-direita e desce suavemente
  const arcoBase =
    0.72 -
    Math.sin(Math.pow(u, 0.88) * Math.PI * 0.96) * 0.34 -
    u * 0.16 +
    c.yOffset;

  // Ondulação longitudinal lenta
  const ondaLong =
    Math.sin(u * Math.PI * 1.9 * c.freqU - t * c.vel + c.fase + px * 0.35) * 0.068 +
    Math.cos(u * Math.PI * 3.1 * c.freqU + t * (c.vel * 0.68) + c.fase * 1.3) * 0.028;

  // Torção 3D (faz a fita dobrar sobre si mesma — onde dobra, a soma translúcida cria o brilho branco-ciano)
  const anguloTorcao =
    u * Math.PI * c.torcao +
    Math.sin(u * Math.PI * 1.4 - t * (c.vel * 0.72) + c.fase) * 1.35 +
    t * (c.vel * 0.52);

  const larguraLocal =
    (0.085 + 0.065 * Math.sin(u * Math.PI * 1.15 + 0.4 + t * 0.18)) * c.escalaY;

  const dobra =
    Math.sin(v * Math.PI * 0.62 + anguloTorcao) * larguraLocal +
    Math.cos(v * Math.PI * 0.95 - anguloTorcao * 0.7) * (larguraLocal * 0.36);

  return (arcoBase + (ondaLong + dobra) * c.escalaY) * altura + py * c.paralaxe;
}

export function XmbBackground() {
  const { isDark } = useTheme();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduzirMovimento =
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;

    const brilhos = criarBrilhosPs3(150);
    const spriteBokeh = criarSpriteBrilho(
      isDark ? 'rgba(240, 249, 255, 0.95)' : 'rgba(255, 255, 255, 0.98)',
      isDark ? 'rgba(186, 230, 253, 0.42)' : 'rgba(224, 242, 254, 0.52)'
    );

    let largura = 0;
    let altura = 0;
    let dpr = 1;
    let rafId = 0;
    const tempoInicial = performance.now();

    let alvoX = 0;
    let alvoY = 0;
    let atualX = 0;
    let atualY = 0;

    const redimensionar = () => {
      const rect = canvas.getBoundingClientRect();
      largura = Math.max(1, rect.width || window.innerWidth);
      altura = Math.max(1, rect.height || window.innerHeight);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(largura * dpr);
      canvas.height = Math.round(altura * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const aoMoverPonteiro = (e: PointerEvent) => {
      if (largura <= 0 || altura <= 0) return;
      alvoX = e.clientX / largura - 0.5;
      alvoY = e.clientY / altura - 0.5;
    };

    const desenharFrame = (agora: number) => {
      const t = reduzirMovimento ? 2.6 : (agora - tempoInicial) / 1000;

      atualX += (alvoX - atualX) * 0.035;
      atualY += (alvoY - atualY) * 0.035;

      // 1. Gradiente vertical azul clássico do PS3 XMB
      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      const bg = ctx.createLinearGradient(0, 0, 0, altura);
      if (isDark) {
        bg.addColorStop(0, '#133F7F');
        bg.addColorStop(0.36, '#0D295E');
        bg.addColorStop(0.72, '#091B42');
        bg.addColorStop(1, '#051029');
      } else {
        bg.addColorStop(0, '#44B4EB');
        bg.addColorStop(0.34, '#2E87D4');
        bg.addColorStop(0.70, '#1E54AD');
        bg.addColorStop(1, '#123182');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, largura, altura);

      // Leve luminosidade atmosférica atrás da crista da onda
      const halo = ctx.createRadialGradient(
        largura * (0.56 + atualX * 0.06),
        altura * (0.38 + atualY * 0.06),
        0,
        largura * 0.56,
        altura * 0.42,
        Math.max(largura, altura) * 0.62
      );
      if (isDark) {
        halo.addColorStop(0, 'rgba(56, 152, 236, 0.24)');
        halo.addColorStop(0.55, 'rgba(30, 84, 173, 0.08)');
        halo.addColorStop(1, 'rgba(5, 16, 41, 0)');
      } else {
        halo.addColorStop(0, 'rgba(135, 220, 255, 0.28)');
        halo.addColorStop(0.55, 'rgba(68, 180, 235, 0.08)');
        halo.addColorStop(1, 'rgba(18, 49, 130, 0)');
      }
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, largura, altura);

      // 2. Renderização da seda translúcida XMB com mistura aditiva suave ('screen')
      ctx.globalCompositeOperation = 'screen';
      const passos = Math.max(56, Math.min(120, Math.round(largura / 14)));
      const corRgbFill = isDark ? '130, 204, 255' : '188, 234, 255';
      const corRgbBorda = isDark ? '196, 234, 255' : '232, 248, 255';
      const fatorTema = isDark ? 0.84 : 1.0;

      for (const c of CAMADAS) {
        const n = c.fatias;
        const curvas: Float32Array[] = [];
        for (let k = 0; k <= n; k++) {
          const v = -1 + (2 * k) / n;
          const ys = new Float32Array(passos + 1);
          for (let i = 0; i <= passos; i++) {
            const u = i / passos;
            ys[i] = pontoSedaY(u, v, t, altura, c, atualX, atualY);
          }
          curvas.push(ys);
        }

        // Faixas finas adjacentes entre v_k e v_{k+1}
        for (let k = 0; k < n; k++) {
          const topo = curvas[k];
          const base = curvas[k + 1];
          const distCentro = Math.abs((k + 0.5) / n - 0.5) * 2;
          const peso = 1 - Math.pow(distCentro, 1.8) * 0.65;
          const alfa = c.alfaFill * peso * fatorTema;

          ctx.beginPath();
          ctx.moveTo(0, topo[0]);
          for (let i = 1; i <= passos; i++) {
            ctx.lineTo((i / passos) * largura, topo[i]);
          }
          for (let i = passos; i >= 0; i--) {
            ctx.lineTo((i / passos) * largura, base[i]);
          }
          ctx.closePath();
          ctx.fillStyle = `rgba(${corRgbFill}, ${alfa.toFixed(4)})`;
          ctx.fill();
        }

        // Filamentos sutis de brilho nas bordas e no eixo da seda
        const indicesDestaque = [0, Math.floor(n * 0.32), Math.floor(n * 0.68), n];
        for (let idx = 0; idx < indicesDestaque.length; idx++) {
          const k = indicesDestaque[idx];
          const ys = curvas[k];
          const ehBordaExterna = k === 0 || k === n;
          const alfaLinha = c.alfaStroke * (ehBordaExterna ? 1.0 : 0.72) * fatorTema;

          ctx.beginPath();
          ctx.moveTo(0, ys[0]);
          for (let i = 1; i <= passos; i++) {
            ctx.lineTo((i / passos) * largura, ys[i]);
          }
          ctx.strokeStyle = `rgba(${corRgbBorda}, ${alfaLinha.toFixed(4)})`;
          ctx.lineWidth = ehBordaExterna ? 1.35 : 0.95;
          ctx.stroke();
        }
      }

      // 3. Brilhos cintilantes do PS3 (poeira de luz + bokeh suave navegando dentro da onda)
      for (const b of brilhos) {
        const camada = CAMADAS[b.camadaIdx];
        const u = (b.u0 + t * b.velU) % 1;
        // Fade suave nas bordas laterais para as partículas entrarem/saírem sem corte
        const fadeBorda = Math.sin(u * Math.PI);
        const v = b.v0 + Math.sin(t * b.velV + b.fase) * 0.16;
        const px = u * largura;
        const py =
          pontoSedaY(u, v, t, altura, camada, atualX, atualY) + b.desvioY * altura;

        // Cintilação orgânica (picos curtos e suaves como glitter no PS3)
        const ondaPisca = 0.5 + 0.5 * Math.sin(t * b.freqPisca + b.fase);
        const brilho = Math.pow(ondaPisca, b.ehBokeh ? 1.6 : 2.8);
        const alfa = b.alfaMax * (0.18 + 0.82 * brilho) * Math.min(1, fadeBorda * 3.2) * fatorTema;

        if (alfa <= 0.01) continue;

        if (b.ehBokeh) {
          const tam = b.raio * (1.85 + 0.35 * brilho);
          ctx.globalAlpha = alfa;
          ctx.drawImage(spriteBokeh, px - tam, py - tam, tam * 2, tam * 2);
        } else {
          // Ponto de luz nítido + micro halo
          const haloTam = b.raio * 2.6;
          ctx.globalAlpha = alfa * 0.65;
          ctx.drawImage(spriteBokeh, px - haloTam, py - haloTam, haloTam * 2, haloTam * 2);

          ctx.globalAlpha = alfa;
          ctx.beginPath();
          ctx.arc(px, py, b.raio * (0.75 + 0.35 * brilho), 0, Math.PI * 2);
          ctx.fillStyle = '#FFFFFF';
          ctx.fill();
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (!reduzirMovimento) {
        rafId = window.requestAnimationFrame(desenharFrame);
      }
    };

    redimensionar();
    window.addEventListener('resize', redimensionar);
    if (!reduzirMovimento) {
      window.addEventListener('pointermove', aoMoverPonteiro, { passive: true });
    }
    rafId = window.requestAnimationFrame(desenharFrame);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', redimensionar);
      window.removeEventListener('pointermove', aoMoverPonteiro);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 0,
      }}
    />
  );
}
