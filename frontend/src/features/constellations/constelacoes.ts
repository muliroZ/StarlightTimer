import { assetProgressaoSeguro } from "../profile/profile";
import type { ConstelacaoProgresso, ProgressaoConstelacoes } from "./constellationsApi";

export const CODIGO_PRIMEIRA_META = "THE_FIRST_FIRMAMENT";

export type Requisito = {
  atual: number;
  alvo: number;
  fracao: number;
  cumprido: boolean;
};

export type InsigniaDoConjunto = {
  codigo: string;
  nome: string;
  icone: string | null;
  desbloqueada: boolean;
};

export type VisaoConstelacao = {
  constelacao: ConstelacaoProgresso;
  estrelas: Requisito;
  insignias: Requisito;
  conjunto: InsigniaDoConjunto[];
  pontosAcesos: ReadonlySet<string>;
  perfeita: boolean;
  primeiraMeta: boolean;
};

const PADRAO_CAMINHO_CONSTELACAO = /^\/progression\/constelacoes\/[a-z0-9-]+\.svg$/;
const PADRAO_INICIO_SVG = /^<svg(?=[\s>])/i;
const PADRAO_EVENTO_INLINE = /\bon[a-z]+\s*=/i;

export function requisito(atual: number, alvo: number): Requisito {
  const atualSeguro = Number.isFinite(atual) ? Math.max(0, atual) : 0;
  const alvoSeguro = Number.isFinite(alvo) ? Math.max(0, alvo) : 0;
  const fracao = alvoSeguro > 0 ? Math.min(1, Math.max(0, atualSeguro / alvoSeguro)) : 0;
  const cumprido = alvoSeguro > 0 && atualSeguro >= alvoSeguro;
  return {
    atual: atualSeguro,
    alvo: alvoSeguro,
    fracao,
    cumprido,
  };
}

export function montarVisoes(p: ProgressaoConstelacoes): VisaoConstelacao[] {
  const insigniasPorCodigo = new Map(p.insignias.map((item) => [item.codigo, item]));

  const visoes = p.constelacoes.map((constelacao): VisaoConstelacao => {
    const conjunto: InsigniaDoConjunto[] = constelacao.insigniasDoConjunto.map((codigo) => {
      const encontrada = insigniasPorCodigo.get(codigo);
      if (!encontrada) {
        return {
          codigo,
          nome: codigo,
          icone: null,
          desbloqueada: false,
        };
      }
      return {
        codigo: encontrada.codigo,
        nome: encontrada.nome,
        icone: encontrada.icone,
        desbloqueada: encontrada.desbloqueada,
      };
    });

    const pontosAcesos = new Set<string>();
    for (const insignia of conjunto) {
      if (insignia.desbloqueada) {
        pontosAcesos.add(insignia.codigo);
      }
    }

    return {
      constelacao,
      estrelas: requisito(constelacao.estrelas, constelacao.estrelasAlvo),
      insignias: requisito(constelacao.insignias, constelacao.insigniasAlvo),
      conjunto,
      pontosAcesos,
      perfeita: conjunto.length > 0 && conjunto.every((item) => item.desbloqueada),
      primeiraMeta: constelacao.codigo === CODIGO_PRIMEIRA_META && !constelacao.desbloqueada,
    };
  });

  return visoes.sort((a, b) => {
    if (a.primeiraMeta !== b.primeiraMeta) {
      return a.primeiraMeta ? -1 : 1;
    }
    return a.constelacao.estrelasAlvo - b.constelacao.estrelasAlvo;
  });
}

export type ResumoPrimeiraMeta = {
  nome: string;
  estrelasAlvo: number;
  insigniasAlvo: number;
  nomesConjunto: string[];
};

export function resumoPrimeiraMeta(visoes: VisaoConstelacao[]): ResumoPrimeiraMeta | null {
  const encontrada = visoes.find((visao) => visao.primeiraMeta);
  if (!encontrada) return null;
  return {
    nome: encontrada.constelacao.nome,
    estrelasAlvo: encontrada.estrelas.alvo,
    insigniasAlvo: encontrada.insignias.alvo,
    nomesConjunto: encontrada.conjunto.map((insignia) => insignia.nome),
  };
}

export function textoPrimeiraMeta(resumo: ResumoPrimeiraMeta): string {
  const estrelasTexto = resumo.estrelasAlvo === 1
    ? "1 estrela"
    : `${resumo.estrelasAlvo} estrelas`;
  const totalConjunto = resumo.nomesConjunto.length;

  if (totalConjunto === 0) {
    const insigniasTexto = resumo.insigniasAlvo === 1
      ? "1 insígnia"
      : `${resumo.insigniasAlvo} insígnias`;
    return `Cada estrela forjada acende um pouco do mapa. Comece pela ${resumo.nome}: forje ${estrelasTexto} e desbloqueie ${insigniasTexto} do conjunto.`;
  }

  const alvoTexto = totalConjunto === 1
    ? `${resumo.insigniasAlvo} de 1 insígnia`
    : `${resumo.insigniasAlvo} de ${totalConjunto} insígnias`;
  return `Cada estrela forjada acende um pouco do mapa. Comece pela ${resumo.nome}: forje ${estrelasTexto} e desbloqueie ${alvoTexto} do conjunto (${resumo.nomesConjunto.join(", ")}).`;
}

export function caminhoConstelacaoSeguro(valor: string | null | undefined): string | null {
  const seguro = assetProgressaoSeguro(valor);
  if (seguro === null) return null;
  return PADRAO_CAMINHO_CONSTELACAO.test(seguro) ? seguro : null;
}

export function svgSeguro(texto: string): boolean {
  const limpo = texto.trim();
  if (!PADRAO_INICIO_SVG.test(limpo)) return false;
  if (/<script/i.test(limpo)) return false;
  if (/<foreignobject/i.test(limpo)) return false;
  if (/href/i.test(limpo)) return false;
  if (/url\(/i.test(limpo)) return false;
  if (PADRAO_EVENTO_INLINE.test(limpo)) return false;
  return true;
}
