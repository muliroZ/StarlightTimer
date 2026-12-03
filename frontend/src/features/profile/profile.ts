import type { InsigniaProgresso, PatchPerfil, Perfil, Progressao } from "./profileApi";

export type { PatchPerfil } from "./profileApi";

export const AVATARES_PRESET: readonly { valor: string; rotulo: string }[] = [
  { valor: "/progression/constelacoes/the-first-firmament.svg", rotulo: "The First Firmament" },
  { valor: "/progression/constelacoes/the-eternal-compass.svg", rotulo: "The Eternal Compass" },
  { valor: "/progression/constelacoes/the-night-sentinel.svg", rotulo: "The Night Sentinel" },
  { valor: "/progression/constelacoes/the-emberwing.svg", rotulo: "The Emberwing" },
  { valor: "/progression/constelacoes/the-starforge.svg", rotulo: "The Starforge" },
  { valor: "/progression/constelacoes/the-celestial-archive.svg", rotulo: "The Celestial Archive" },
];

const AVATARES_VALIDOS = new Set(AVATARES_PRESET.map((item) => item.valor));

export const LIMITE_NOME = 50;
export const LIMITE_BIO = 280;
export const CODIGO_PRIMEIRA_INSIGNIA = "BADGE_FIRST_LIGHT";

export function avatarPreset(valor: string | null | undefined): string | null {
  if (typeof valor !== "string") return null;
  return AVATARES_VALIDOS.has(valor) ? valor : null;
}

export function assetProgressaoSeguro(valor: string | null | undefined): string | null {
  if (typeof valor !== "string") return null;
  if (!valor.startsWith("/progression/") || valor.length <= "/progression/".length) return null;
  if (valor.includes("..") || valor.includes("\\")) return null;
  return valor;
}

export function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = Array.from(partes[0])[0] ?? "";
  if (partes.length === 1) return primeira.toLocaleUpperCase("pt-BR");
  const ultima = Array.from(partes[partes.length - 1])[0] ?? "";
  return `${primeira}${ultima}`.toLocaleUpperCase("pt-BR");
}

export type EstadoXp =
  | { teto: true; xpTotal: number }
  | { teto: false; atual: number; total: number; faltam: number; proximoNivel: number; fracao: number };

export function estadoXp(
  p: Pick<Progressao, "nivel" | "xpTotal" | "xpAtual" | "xpDoProximoNivel" | "xpParaProximoNivel">,
): EstadoXp {
  if (p.xpDoProximoNivel === null || p.xpParaProximoNivel === null) {
    return { teto: true, xpTotal: Math.max(0, p.xpTotal) };
  }
  const atual = Math.max(0, p.xpAtual);
  const faltam = Math.max(0, p.xpParaProximoNivel);
  const total = Math.max(0, p.xpAtual + p.xpParaProximoNivel);
  const fracao = total > 0 ? Math.min(1, Math.max(0, p.xpAtual / total)) : 0;
  return {
    teto: false,
    atual,
    total,
    faltam,
    proximoNivel: p.nivel + 1,
    fracao,
  };
}

export function rotuloProgressoInsignia(i: Pick<InsigniaProgresso, "progresso" | "alvo">): string {
  const alvo = Number.isFinite(i.alvo) ? Math.max(0, i.alvo) : 0;
  const progresso = Number.isFinite(i.progresso) ? i.progresso : 0;
  const atual = Math.min(Math.max(progresso, 0), alvo);
  return `${atual} / ${alvo}`;
}

export function fracaoInsignia(i: Pick<InsigniaProgresso, "progresso" | "alvo">): number {
  if (!Number.isFinite(i.alvo) || i.alvo <= 0 || !Number.isFinite(i.progresso)) return 0;
  return Math.min(1, Math.max(0, i.progresso / i.alvo));
}

export function ordenarInsigniasPrimeiroDia(insignias: InsigniaProgresso[]): InsigniaProgresso[] {
  const copia = [...insignias];
  if (copia.some((item) => item.desbloqueada)) {
    return copia;
  }
  const indice = copia.findIndex((item) => item.codigo === CODIGO_PRIMEIRA_INSIGNIA);
  if (indice <= 0) {
    return copia;
  }
  const [primeira] = copia.splice(indice, 1);
  copia.unshift(primeira);
  return copia;
}

export function formatarDataDesbloqueio(iso: string, fuso?: string): string {
  if (!iso.trim()) return "—";
  const data = new Date(iso);
  if (Number.isNaN(data.getTime())) return "—";

  const fusoLimpo = fuso?.trim();
  if (fusoLimpo) {
    try {
      return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeZone: fusoLimpo }).format(data);
    } catch {
      return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(data);
    }
  }
  return new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" }).format(data);
}

export function formatarTempoOrbit(segundos: number): string {
  if (!Number.isFinite(segundos) || segundos <= 0) return "0h 00min";
  const totalMinutos = Math.floor(segundos / 60);
  const horas = Math.floor(totalMinutos / 60);
  const minutos = totalMinutos % 60;
  return `${horas}h ${String(minutos).padStart(2, "0")}min`;
}

export function formatarOrbit(dias: number): string {
  if (!Number.isFinite(dias) || dias <= 0) return "Sem orbit ativa";
  const inteiro = Math.floor(dias);
  return inteiro === 1 ? "1 dia" : `${inteiro} dias`;
}

export function formatarNumero(n: number): string {
  return (Number.isFinite(n) ? n : 0).toLocaleString("pt-BR");
}

export type RascunhoPerfil = {
  nomeExibido: string;
  bio: string;
  avatar: string;
};

export function validarPerfil(r: RascunhoPerfil): Partial<Record<keyof RascunhoPerfil, string>> {
  const erros: Partial<Record<keyof RascunhoPerfil, string>> = {};
  const nome = r.nomeExibido.trim();

  if (!nome) erros.nomeExibido = "Informe o nome exibido.";
  else if (nome.length > LIMITE_NOME) erros.nomeExibido = "Use um nome de até 50 caracteres.";

  if (r.bio.length > LIMITE_BIO) erros.bio = "Use uma bio de até 280 caracteres.";

  if (r.avatar !== "" && avatarPreset(r.avatar) === null) {
    erros.avatar = "Escolha um avatar da lista.";
  }

  return erros;
}

export function montarPatchPerfil(original: Perfil, r: RascunhoPerfil): PatchPerfil {
  const patch: PatchPerfil = {};
  const nomeNovo = r.nomeExibido.trim();
  const bioOriginal = original.bio ?? "";
  const bioNova = r.bio.trim();
  const avatarOriginal = avatarPreset(original.avatar) ?? "";

  if (nomeNovo !== original.nomeExibido) patch.nomeExibido = nomeNovo;
  if (bioNova !== bioOriginal) patch.bio = bioNova;
  if (r.avatar !== avatarOriginal) patch.avatar = r.avatar;

  return patch;
}
