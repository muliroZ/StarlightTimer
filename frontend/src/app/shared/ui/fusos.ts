export type OpcaoFuso = {
  valor: string;
  rotulo: string;
};

export type GrupoFusos = {
  regiao: string;
  opcoes: OpcaoFuso[];
};

const NOMES_REGIOES: Record<string, string> = {
  Africa: "África",
  America: "América",
  Antarctica: "Antártida",
  Arctic: "Ártico",
  Asia: "Ásia",
  Atlantic: "Atlântico",
  Australia: "Austrália",
  Europe: "Europa",
  Indian: "Índico",
  Pacific: "Pacífico",
};

const REGIAO_OUTROS = "Outros";

export function deslocamentoUtc(fuso: string, data: Date): string | null {
  try {
    const partes = new Intl.DateTimeFormat("en-US", { timeZone: fuso, timeZoneName: "longOffset" })
      .formatToParts(data);
    const nome = partes.find((parte) => parte.type === "timeZoneName")?.value ?? "";
    const deslocamento = nome.replace(/^GMT/, "");
    if (deslocamento === "" || /^[+-]00:00$/.test(deslocamento)) return "UTC";
    return `UTC${deslocamento.replace("-", "−")}`;
  } catch {
    return null;
  }
}

function regiaoDe(fuso: string): string {
  const separador = fuso.indexOf("/");
  if (separador < 0) return REGIAO_OUTROS;
  return NOMES_REGIOES[fuso.slice(0, separador)] ?? REGIAO_OUTROS;
}

function localDe(fuso: string): string {
  const separador = fuso.indexOf("/");
  const local = separador < 0 || regiaoDe(fuso) === REGIAO_OUTROS ? fuso : fuso.slice(separador + 1);
  return local.replaceAll("_", " ").replaceAll("/", " / ");
}

export function rotuloFuso(fuso: string, data: Date): string {
  const deslocamento = deslocamentoUtc(fuso, data);
  return deslocamento === null ? localDe(fuso) : `${localDe(fuso)} (${deslocamento})`;
}

export function agruparFusos(fusos: readonly string[], valorAtual: string, data: Date): GrupoFusos[] {
  const unicos = new Set(fusos);
  const atual = valorAtual.trim();
  if (atual !== "") unicos.add(atual);

  const grupos = new Map<string, OpcaoFuso[]>();
  for (const fuso of unicos) {
    const regiao = regiaoDe(fuso);
    const opcoes = grupos.get(regiao) ?? [];
    opcoes.push({ valor: fuso, rotulo: rotuloFuso(fuso, data) });
    grupos.set(regiao, opcoes);
  }

  return [...grupos.entries()]
    .sort(([a], [b]) => {
      if (a === REGIAO_OUTROS) return 1;
      if (b === REGIAO_OUTROS) return -1;
      return a.localeCompare(b, "pt-BR");
    })
    .map(([regiao, opcoes]) => ({
      regiao,
      opcoes: opcoes.sort((a, b) => a.rotulo.localeCompare(b.rotulo, "pt-BR")),
    }));
}

export function fusosSuportados(): string[] {
  return typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];
}
