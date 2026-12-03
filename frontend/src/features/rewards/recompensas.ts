import { assetProgressaoSeguro } from "../profile/profile";
import type { Progressao } from "../profile/profileApi";
import type { Recompensa } from "../timer/sessionApi";

export type SnapshotProgressao = {
  xpTotal: number;
  nivel: number;
  patente: { codigo: string; nome: string };
  insignias: string[];
  constelacoes: string[];
};

export type Conquista =
  | { tipo: "nivel"; nivel: number }
  | { tipo: "patente"; codigo: string; nome: string }
  | { tipo: "insignia"; codigo: string; nome: string; icone: string | null }
  | { tipo: "constelacao"; codigo: string; nome: string; imagem: string | null };

export type ResumoRecompensa = {
  xpGanho: number;
  conquistas: Conquista[];
};

export function formatarCodigo(codigo: string): string {
  return codigo
    .replace(/^BADGE_/, "")
    .split("_")
    .filter(Boolean)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase())
    .join(" ");
}

export function snapshotDe(p: Progressao): SnapshotProgressao {
  return {
    xpTotal: p.xpTotal,
    nivel: p.nivel,
    patente: {
      codigo: p.patente.codigo,
      nome: p.patente.nome,
    },
    insignias: p.insignias.filter((item) => item.desbloqueada).map((item) => item.codigo),
    constelacoes: p.constelacoes.filter((item) => item.desbloqueada).map((item) => item.codigo),
  };
}

export function montarRecompensa(
  r: Recompensa,
  antes: SnapshotProgressao | null,
  depois: Progressao | null,
): ResumoRecompensa {
  const conquistas: Conquista[] = [];

  if (r.subiuDeNivel) {
    conquistas.push({ tipo: "nivel", nivel: r.novoNivel });
  }

  if (r.novaPatente) {
    conquistas.push({ tipo: "patente", ...r.novaPatente });
  } else if (r.novaPatente === undefined
    && antes !== null && depois !== null && antes.patente.codigo !== depois.patente.codigo) {
    conquistas.push({
      tipo: "patente",
      codigo: depois.patente.codigo,
      nome: depois.patente.nome,
    });
  }

  const insigniasPorCodigo = new Map(depois?.insignias.map((item) => [item.codigo, item]) ?? []);
  for (const codigo of r.novasInsignias) {
    const encontrada = insigniasPorCodigo.get(codigo);
    conquistas.push({
      tipo: "insignia",
      codigo,
      nome: encontrada?.nome ?? formatarCodigo(codigo),
      icone: assetProgressaoSeguro(encontrada?.icone),
    });
  }

  const constelacoesPorCodigo = new Map(depois?.constelacoes.map((item) => [item.codigo, item]) ?? []);
  for (const codigo of r.novasConstelacoes) {
    const encontrada = constelacoesPorCodigo.get(codigo);
    conquistas.push({
      tipo: "constelacao",
      codigo,
      nome: encontrada?.nome ?? formatarCodigo(codigo),
      imagem: assetProgressaoSeguro(encontrada?.assetSvg),
    });
  }

  return {
    xpGanho: Math.max(0, Number.isFinite(r.xpGanho) ? r.xpGanho : 0),
    conquistas,
  };
}

export function recompensaPorDiferenca(
  antes: SnapshotProgressao,
  depois: Progressao,
): ResumoRecompensa {
  const conquistas: Conquista[] = [];

  if (depois.nivel > antes.nivel) {
    conquistas.push({ tipo: "nivel", nivel: depois.nivel });
  }

  if (antes.patente.codigo !== depois.patente.codigo) {
    conquistas.push({
      tipo: "patente",
      codigo: depois.patente.codigo,
      nome: depois.patente.nome,
    });
  }

  const insigniasAntes = new Set(antes.insignias);
  for (const item of depois.insignias) {
    if (item.desbloqueada && !insigniasAntes.has(item.codigo)) {
      conquistas.push({
        tipo: "insignia",
        codigo: item.codigo,
        nome: item.nome,
        icone: assetProgressaoSeguro(item.icone),
      });
    }
  }

  const constelacoesAntes = new Set(antes.constelacoes);
  for (const item of depois.constelacoes) {
    if (item.desbloqueada && !constelacoesAntes.has(item.codigo)) {
      conquistas.push({
        tipo: "constelacao",
        codigo: item.codigo,
        nome: item.nome,
        imagem: assetProgressaoSeguro(item.assetSvg),
      });
    }
  }

  return {
    xpGanho: Math.max(0, depois.xpTotal - antes.xpTotal),
    conquistas,
  };
}
