import { ApiError } from "../../app/shared/api/client";
import { problemMessage } from "../../app/shared/api/problem";
import type { ProblemDetail } from "../../app/shared/api/problem";
import type {
  Amigo,
  AmizadeCriada,
  PedidoPendente,
  PedidosPendentes,
  PerfilAmigo,
  UsuarioResumo,
} from "./friendsApi";

export type EstadoCirculoSocial = {
  amigos: Amigo[];
  pedidos: PedidosPendentes;
  bloqueados: UsuarioResumo[];
};

export type ContextoValidacaoCodigo = {
  meuId: string | null;
  amigos: readonly Amigo[];
  pedidos: PedidosPendentes;
  bloqueados: readonly UsuarioResumo[];
};

export type ContextoErroSocial =
  | "carregar"
  | "enviar"
  | "responder"
  | "desfazer"
  | "bloquear"
  | "desbloquear"
  | "perfil";

export type PerfilAmigoVista = {
  id: string;
  nomeExibido: string;
  avatar: string | null;
  bio: string | null;
  nivel: number;
  patente: {
    codigo: string;
    nome: string;
    imagemTitulo: string | null;
  };
  xpTotal: number;
  estrelasForjadas: number;
  segundosEmOrbit: number;
  orbitAtual: number;
  insignias: {
    codigo: string;
    nome: string;
    descricao: string | null;
    icone: string | null;
  }[];
  constelacoes: {
    codigo: string;
    nome: string;
    descricao: string | null;
    assetSvg: string | null;
    insignias: number;
    insigniasAlvo: number;
    perfeita: boolean;
  }[];
};

const REGEX_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export function normalizarCodigo(texto: string): string | null {
  const limpo = texto.trim().toLowerCase();
  if (!REGEX_UUID.test(limpo)) return null;
  return limpo;
}

export function validarCodigoAmigo(
  texto: string,
  contexto: ContextoValidacaoCodigo,
): string | null {
  const codigo = normalizarCodigo(texto);
  if (codigo === null) {
    return "Informe um código de amigo válido.";
  }

  if (contexto.meuId !== null && normalizarCodigo(contexto.meuId) === codigo) {
    return "Este é o seu próprio código.";
  }

  if (contexto.bloqueados.some((usuario) => normalizarCodigo(usuario.id) === codigo)) {
    return "Esta pessoa está bloqueada. Desbloqueie antes de enviar um pedido.";
  }

  if (contexto.amigos.some((amigo) => normalizarCodigo(amigo.id) === codigo)) {
    return "Esta pessoa já está na sua lista de amigos.";
  }

  const pendenteRecebido = contexto.pedidos.recebidos.some(
    (pedido) => normalizarCodigo(pedido.outroUsuario.id) === codigo,
  );
  const pendenteEnviado = contexto.pedidos.enviados.some(
    (pedido) => normalizarCodigo(pedido.outroUsuario.id) === codigo,
  );
  if (pendenteRecebido || pendenteEnviado) {
    return "Já existe um pedido pendente com esta pessoa.";
  }

  return null;
}

export function aplicarAceite(
  estado: EstadoCirculoSocial,
  pedido: PedidoPendente,
  amizade: AmizadeCriada,
): EstadoCirculoSocial {
  const novoAmigo: Amigo = {
    id: pedido.outroUsuario.id,
    amizadeId: amizade.id,
    nomeExibido: pedido.outroUsuario.nomeExibido,
    avatar: pedido.outroUsuario.avatar,
  };

  return {
    amigos: [novoAmigo, ...estado.amigos.filter((amigo) => amigo.id !== novoAmigo.id)],
    pedidos: {
      recebidos: estado.pedidos.recebidos.filter((item) => item.id !== pedido.id),
      enviados: estado.pedidos.enviados.filter((item) => item.id !== pedido.id),
    },
    bloqueados: estado.bloqueados,
  };
}

export function removerPedido(
  estado: EstadoCirculoSocial,
  pedidoId: string,
): EstadoCirculoSocial {
  return {
    amigos: estado.amigos,
    pedidos: {
      recebidos: estado.pedidos.recebidos.filter((item) => item.id !== pedidoId),
      enviados: estado.pedidos.enviados.filter((item) => item.id !== pedidoId),
    },
    bloqueados: estado.bloqueados,
  };
}

export function removerAmigo(
  estado: EstadoCirculoSocial,
  amizadeId: string,
): EstadoCirculoSocial {
  return {
    amigos: estado.amigos.filter((amigo) => amigo.amizadeId !== amizadeId),
    pedidos: estado.pedidos,
    bloqueados: estado.bloqueados,
  };
}

export function aplicarBloqueio(
  estado: EstadoCirculoSocial,
  usuario: UsuarioResumo,
): EstadoCirculoSocial {
  const jaBloqueado = estado.bloqueados.some((item) => item.id === usuario.id);
  return {
    amigos: estado.amigos.filter((amigo) => amigo.id !== usuario.id),
    pedidos: {
      recebidos: estado.pedidos.recebidos.filter((item) => item.outroUsuario.id !== usuario.id),
      enviados: estado.pedidos.enviados.filter((item) => item.outroUsuario.id !== usuario.id),
    },
    bloqueados: jaBloqueado ? estado.bloqueados : [...estado.bloqueados, usuario],
  };
}

export function removerBloqueado(
  estado: EstadoCirculoSocial,
  usuarioId: string,
): EstadoCirculoSocial {
  return {
    amigos: estado.amigos,
    pedidos: estado.pedidos,
    bloqueados: estado.bloqueados.filter((item) => item.id !== usuarioId),
  };
}

function detalheDoProblema(problem: ProblemDetail | null): string | null {
  for (const texto of [problem?.detail, problem?.title]) {
    if (typeof texto === "string" && texto.trim()) {
      return texto.trim();
    }
  }
  return null;
}

export function mensagemErroSocial(erro: unknown, contexto: ContextoErroSocial): string {
  if (erro instanceof ApiError) {
    const status = erro.status;

    if (contexto === "enviar") {
      if (status === 404 || status === 422) {
        return "Não foi possível enviar um pedido para este código.";
      }
      if (status === 409) {
        return detalheDoProblema(erro.problem) ?? "Já existe pedido ou amizade com esta pessoa.";
      }
      if (status === 400) {
        return "Informe um código de amigo válido.";
      }
    }

    if (contexto === "responder") {
      if (status === 404 || status === 409) {
        return "Este pedido não está mais pendente.";
      }
      if (status === 422) {
        return "Não foi possível concluir esta ação.";
      }
    }

    if (contexto === "desfazer" && status === 404) {
      return "Esta amizade não existe mais.";
    }

    if (contexto === "bloquear") {
      if (status === 404) {
        return "Usuário indisponível.";
      }
      if (status === 422) {
        return detalheDoProblema(erro.problem) ?? "Não foi possível bloquear este usuário.";
      }
    }

    if (contexto === "desbloquear" && status === 422) {
      return detalheDoProblema(erro.problem) ?? "Não foi possível desbloquear este usuário.";
    }

    if (contexto === "perfil" && status === 404) {
      return "Perfil indisponível.";
    }

    if (status === 0) {
      return erro.message.trim() || problemMessage(erro.problem, 0);
    }

    return problemMessage(erro.problem, status);
  }

  switch (contexto) {
    case "carregar":
      return "Não foi possível carregar sua rede de amigos.";
    case "enviar":
      return "Não foi possível enviar o pedido de amizade.";
    case "responder":
      return "Não foi possível responder ao pedido.";
    case "desfazer":
      return "Não foi possível desfazer a amizade.";
    case "bloquear":
      return "Não foi possível bloquear este usuário.";
    case "desbloquear":
      return "Não foi possível desbloquear este usuário.";
    case "perfil":
      return "Não foi possível carregar o perfil do amigo.";
  }
}

export function paraPerfilAmigoVista(resposta: PerfilAmigo): PerfilAmigoVista {
  return {
    id: resposta.id,
    nomeExibido: resposta.nomeExibido,
    avatar: resposta.avatar,
    bio: resposta.bio,
    nivel: resposta.nivel,
    patente: {
      codigo: resposta.patente.codigo,
      nome: resposta.patente.nome,
      imagemTitulo: resposta.patente.imagemTitulo,
    },
    xpTotal: resposta.xpTotal,
    estrelasForjadas: resposta.estrelasForjadas,
    segundosEmOrbit: resposta.segundosEmOrbit,
    orbitAtual: resposta.orbitAtual,
    insignias: resposta.insignias.map((insignia) => ({
      codigo: insignia.codigo,
      nome: insignia.nome,
      descricao: insignia.descricao,
      icone: insignia.icone,
    })),
    constelacoes: resposta.constelacoes.map((constelacao) => ({
      codigo: constelacao.codigo,
      nome: constelacao.nome,
      descricao: constelacao.descricao,
      assetSvg: constelacao.assetSvg,
      insignias: constelacao.insignias,
      insigniasAlvo: constelacao.insigniasAlvo,
      perfeita: constelacao.perfeita,
    })),
  };
}
