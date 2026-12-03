import { ApiError } from "../../app/shared/api/client";
import { problemFieldErrors } from "../../app/shared/api/problem";
import type { ErroDeCampo } from "../../app/shared/api/problem";
import type { Anotacao } from "./annotationsApi";

export type ModoAnotacoes =
  | { modo: "sessao"; sessaoId: string; dia: string }
  | { modo: "dia"; data: string }
  | { modo: "dia-atual" }
  | { modo: "invalido" };

const PADRAO_DIA = /^(\d{4})-(\d{2})-(\d{2})$/;
const PADRAO_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PADRAO_FRACAO_SEGUNDOS = /\.(\d+)/;

export function diaValido(valor: string): boolean {
  const partes = PADRAO_DIA.exec(valor);
  if (!partes) return false;

  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return false;

  const data = new Date(Date.UTC(ano, mes - 1, dia));
  return (
    data.getUTCFullYear() === ano
    && data.getUTCMonth() === mes - 1
    && data.getUTCDate() === dia
  );
}

export function lerModo(params: URLSearchParams): ModoAnotacoes {
  const temSessaoId = params.has("sessaoId");
  const temData = params.has("data");
  const temDia = params.has("dia");

  if (!temSessaoId && !temData && !temDia) {
    return { modo: "dia-atual" };
  }

  if (temSessaoId) {
    if (temData || !temDia) return { modo: "invalido" };
    const sessaoId = params.get("sessaoId") ?? "";
    const dia = params.get("dia") ?? "";
    if (!PADRAO_UUID.test(sessaoId) || !diaValido(dia)) {
      return { modo: "invalido" };
    }
    return { modo: "sessao", sessaoId, dia };
  }

  if (temDia) {
    return { modo: "invalido" };
  }

  const data = params.get("data") ?? "";
  if (!diaValido(data)) {
    return { modo: "invalido" };
  }
  return { modo: "dia", data };
}

function extrairSubMilissegundos(iso: string): number {
  const match = PADRAO_FRACAO_SEGUNDOS.exec(iso);
  if (!match) return 0;
  const normalizado = match[1].slice(0, 9).padEnd(9, "0");
  return Number(normalizado.slice(3));
}

function compararInstantes(a: string, b: string): number {
  const msA = Date.parse(a);
  const msB = Date.parse(b);
  const aValido = Number.isFinite(msA);
  const bValido = Number.isFinite(msB);

  if (aValido && bValido) {
    if (msA !== msB) return msA - msB;
    const subA = extrairSubMilissegundos(a);
    const subB = extrairSubMilissegundos(b);
    if (subA !== subB) return subA - subB;
    return 0;
  }

  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

export function ordenarAnotacoes(lista: readonly Anotacao[]): Anotacao[] {
  return [...lista].sort((a, b) => {
    const porData = compararInstantes(a.criadoEm, b.criadoEm);
    if (porData !== 0) return porData;
    if (a.id < b.id) return -1;
    if (a.id > b.id) return 1;
    return 0;
  });
}

export function notasDoDia(lista: readonly Anotacao[]): Anotacao[] {
  return lista.filter((item) => item.sessaoId === null);
}

export function validarConteudo(conteudo: string): string | null {
  return conteudo.trim().length === 0 ? "Escreva algo antes de salvar." : null;
}

export function mensagensDeErro(erro: unknown): { geral: string; campos: ErroDeCampo[] } {
  if (erro instanceof ApiError) {
    return {
      geral: erro.message,
      campos: problemFieldErrors(erro.problem),
    };
  }
  return {
    geral: "Erro inesperado. Tente novamente.",
    campos: [],
  };
}
