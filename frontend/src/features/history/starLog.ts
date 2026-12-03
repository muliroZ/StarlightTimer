import type { FiltroDatas, SessaoHistorico } from "./historyApi";

export type CategoriaSessao = "estrela" | "abandonada" | "descanso" | "em-andamento";

export type GrupoDia = {
  diaLocal: string;
  sessoes: SessaoHistorico[];
};

const PADRAO_DIA_LOCAL = /^(\d{4})-(\d{2})-(\d{2})$/;

const FORMATADOR_DIA_LOCAL = new Intl.DateTimeFormat("pt-BR", {
  weekday: "short",
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

export function classificarSessao(s: SessaoHistorico): CategoriaSessao {
  if (s.status === "RUNNING" || s.status === "PAUSED") return "em-andamento";
  if (s.status === "ABANDONED") return "abandonada";
  if (s.tipo === "FOCUS") return "estrela";
  return "descanso";
}

export function agruparPorDia(sessoes: readonly SessaoHistorico[]): GrupoDia[] {
  const grupos = new Map<string, SessaoHistorico[]>();
  for (const sessao of sessoes) {
    const existentes = grupos.get(sessao.diaLocal);
    if (existentes) {
      existentes.push(sessao);
    } else {
      grupos.set(sessao.diaLocal, [sessao]);
    }
  }
  return Array.from(grupos, ([diaLocal, itens]) => ({ diaLocal, sessoes: itens }));
}

export function acrescentarPagina(
  atuais: readonly SessaoHistorico[],
  novas: readonly SessaoHistorico[],
): SessaoHistorico[] {
  const vistos = new Set(atuais.map((item) => item.id));
  const resultado = [...atuais];
  for (const item of novas) {
    if (!vistos.has(item.id)) {
      vistos.add(item.id);
      resultado.push(item);
    }
  }
  return resultado;
}

export function formatarDuracao(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos <= 0) return "0 s";
  const total = Math.floor(segundos);
  if (total === 0) return "0 s";

  if (total >= 3600) {
    const horas = Math.floor(total / 3600);
    const minutos = Math.floor((total % 3600) / 60);
    return minutos === 0 ? `${horas} h` : `${horas} h ${minutos} min`;
  }

  if (total < 60) return `${total} s`;

  const minutos = Math.floor(total / 60);
  const resto = total % 60;
  return resto === 0 ? `${minutos} min` : `${minutos} min ${resto} s`;
}

export function formatarDiaLocal(diaLocal: string): string {
  const partes = PADRAO_DIA_LOCAL.exec(diaLocal);
  if (!partes) return diaLocal;

  const ano = Number(partes[1]);
  const mes = Number(partes[2]);
  const dia = Number(partes[3]);
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return diaLocal;

  const data = new Date(Date.UTC(ano, mes - 1, dia));
  if (
    data.getUTCFullYear() !== ano
    || data.getUTCMonth() !== mes - 1
    || data.getUTCDate() !== dia
  ) {
    return diaLocal;
  }

  return FORMATADOR_DIA_LOCAL.format(data);
}

export function filtroValido(filtro: FiltroDatas): boolean {
  const inicio = filtro.dataInicio?.trim() ?? "";
  const fim = filtro.dataFim?.trim() ?? "";
  if (!inicio || !fim) return true;
  return inicio <= fim;
}

export function resumoTempos(s: SessaoHistorico): string {
  const categoria = classificarSessao(s);
  const planejado = formatarDuracao(s.duracaoPlanejada);

  if (categoria === "em-andamento") {
    return `planejado ${planejado}`;
  }

  if (categoria === "descanso") {
    return `planejado ${planejado} · duração ${formatarDuracao(s.tempoDeFoco)}`;
  }

  return `planejado ${planejado} · foco ${formatarDuracao(s.tempoDeFoco)} · pausa ${formatarDuracao(s.tempoDePausa)}`;
}
