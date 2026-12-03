import { afterEach, describe, expect, mock, spyOn, test } from "bun:test";
import { ApiError } from "../../app/shared/api/client";
import { setAccessToken } from "../auth/tokenStore";
import {
  aplicarAceite,
  aplicarBloqueio,
  mensagemErroSocial,
  normalizarCodigo,
  paraPerfilAmigoVista,
  removerAmigo,
  removerBloqueado,
  removerPedido,
  validarCodigoAmigo,
} from "./amigos";
import type { EstadoCirculoSocial } from "./amigos";
import {
  buscarPerfilAmigo,
  enviarPedido,
  isAmigo,
  isAmizadeCriada,
  isPedidoAmizade,
  isPedidoPendente,
  isPedidosPendentes,
  isPerfilAmigo,
  isUsuarioResumo,
  listarAmigos,
  listarBloqueados,
  listarPedidos,
  responderPedido,
} from "./friendsApi";
import type {
  Amigo,
  AmizadeCriada,
  PedidoPendente,
  PerfilAmigo,
  UsuarioResumo,
} from "./friendsApi";

const UUID_LOCAL = "00000000-0000-0000-0000-000000000001";
const UUID_A = "11111111-1111-4111-8111-111111111111";
const UUID_B = "22222222-2222-4222-8222-222222222222";
const UUID_C = "33333333-3333-4333-8333-333333333333";
const UUID_D = "44444444-4444-4444-8444-444444444444";
const UUID_E = "55555555-5555-4555-8555-555555555555";
const UUID_AMIZADE_1 = "aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const UUID_AMIZADE_2 = "aaaaaaa2-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const UUID_PEDIDO_1 = "bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const UUID_PEDIDO_2 = "bbbbbbb2-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

function criarUsuario(parcial: Partial<UsuarioResumo> = {}): UsuarioResumo {
  return {
    id: UUID_B,
    nomeExibido: "Luna",
    avatar: "/progression/constelacoes/the-starforge.svg",
    ...parcial,
  };
}

function criarAmigo(parcial: Partial<Amigo> = {}): Amigo {
  return {
    id: UUID_C,
    amizadeId: UUID_AMIZADE_1,
    nomeExibido: "Orion",
    avatar: null,
    ...parcial,
  };
}

function criarPedidoPendente(parcial: Partial<PedidoPendente> = {}): PedidoPendente {
  return {
    id: UUID_PEDIDO_1,
    remetenteId: UUID_B,
    destinatarioId: UUID_A,
    status: "PENDENTE",
    enviadoEm: "2026-12-03T12:00:00Z",
    respondidoEm: null,
    outroUsuario: criarUsuario(),
    ...parcial,
  };
}

function criarPerfilAmigo(parcial: Partial<PerfilAmigo> = {}): PerfilAmigo {
  return {
    id: UUID_B,
    nomeExibido: "Luna",
    avatar: "/progression/constelacoes/the-starforge.svg",
    bio: "Foco constante",
    nivel: 7,
    patente: {
      codigo: "STAR_SEEKER",
      nome: "Star Seeker",
      imagemTitulo: "/progression/patentes/star-seeker.svg",
    },
    xpTotal: 920,
    estrelasForjadas: 18,
    segundosEmOrbit: 27000,
    horasEmOrbit: 7.5,
    orbitAtual: 5,
    insignias: [
      {
        codigo: "FIRST_LIGHT",
        nome: "First Light",
        descricao: "Complete sua primeira sessão.",
        icone: "/progression/insignias/badge-first-light.svg",
        desbloqueadoEm: "2026-12-01T10:00:00Z",
      },
    ],
    constelacoes: [
      {
        codigo: "THE_FIRST_FIRMAMENT",
        nome: "The First Firmament",
        descricao: "Primeira constelação.",
        assetSvg: "/progression/constelacoes/the-first-firmament.svg",
        insignias: 3,
        insigniasAlvo: 2,
        perfeita: true,
        desbloqueadoEm: "2026-12-02T10:00:00Z",
      },
    ],
    ...parcial,
  };
}

function criarEstadoInicial(): EstadoCirculoSocial {
  return {
    amigos: [criarAmigo()],
    pedidos: {
      recebidos: [criarPedidoPendente()],
      enviados: [
        criarPedidoPendente({
          id: UUID_PEDIDO_2,
          remetenteId: UUID_A,
          destinatarioId: UUID_D,
          outroUsuario: criarUsuario({ id: UUID_D, nomeExibido: "Vega", avatar: null }),
        }),
      ],
    },
    bloqueados: [criarUsuario({ id: UUID_E, nomeExibido: "Draco", avatar: null })],
  };
}

describe("normalizarCodigo", () => {
  test("normaliza maiusculas e espacos e aceita UUID padrao local", () => {
    expect(normalizarCodigo(`  ${UUID_B.toUpperCase()}  `)).toBe(UUID_B);
    expect(normalizarCodigo(UUID_LOCAL)).toBe(UUID_LOCAL);
    expect(normalizarCodigo(` ${UUID_LOCAL.toUpperCase()} `)).toBe(UUID_LOCAL);
  });

  test("retorna null para vazio ou formato invalido", () => {
    expect(normalizarCodigo("")).toBeNull();
    expect(normalizarCodigo("   ")).toBeNull();
    expect(normalizarCodigo("nao-e-um-uuid")).toBeNull();
    expect(normalizarCodigo("11111111-1111-4111-8111-11111111111g")).toBeNull();
  });
});

describe("validarCodigoAmigo", () => {
  const estado = criarEstadoInicial();
  const contexto = {
    meuId: UUID_A,
    amigos: estado.amigos,
    pedidos: estado.pedidos,
    bloqueados: estado.bloqueados,
  };

  test("rejeita codigo vazio ou invalido", () => {
    expect(validarCodigoAmigo("", contexto)).toBe("Informe um código de amigo válido.");
    expect(validarCodigoAmigo("abc", contexto)).toBe("Informe um código de amigo válido.");
  });

  test("rejeita o proprio codigo com maiusculas ou espacos", () => {
    expect(validarCodigoAmigo(`  ${UUID_A.toUpperCase()} `, contexto)).toBe(
      "Este é o seu próprio código.",
    );
  });

  test("rejeita codigo de usuario bloqueado", () => {
    expect(validarCodigoAmigo(UUID_E, contexto)).toBe(
      "Esta pessoa está bloqueada. Desbloqueie antes de enviar um pedido.",
    );
  });

  test("rejeita codigo de usuario que ja e amigo", () => {
    expect(validarCodigoAmigo(UUID_C, contexto)).toBe(
      "Esta pessoa já está na sua lista de amigos.",
    );
  });

  test("rejeita codigo com pedido pendente nas duas direcoes", () => {
    expect(validarCodigoAmigo(UUID_B, contexto)).toBe(
      "Já existe um pedido pendente com esta pessoa.",
    );
    expect(validarCodigoAmigo(UUID_D, contexto)).toBe(
      "Já existe um pedido pendente com esta pessoa.",
    );
  });

  test("aceita codigo valido e disponivel", () => {
    expect(validarCodigoAmigo(UUID_LOCAL, contexto)).toBeNull();
  });
});

describe("transicoes puras de estado social", () => {
  test("aplicarAceite move usuario para o topo de amigos com amizadeId sem duplicar", () => {
    const estado = criarEstadoInicial();
    const pedido = estado.pedidos.recebidos[0];
    const amizade: AmizadeCriada = {
      id: UUID_AMIZADE_2,
      usuario1Id: UUID_A,
      usuario2Id: UUID_B,
      estabelecidaEm: "2026-12-03T12:05:00Z",
    };

    const proximo = aplicarAceite(estado, pedido, amizade);

    expect(proximo.pedidos.recebidos).toHaveLength(0);
    expect(proximo.pedidos.enviados).toHaveLength(1);
    expect(proximo.amigos).toHaveLength(2);
    expect(proximo.amigos[0]).toEqual({
      id: UUID_B,
      amizadeId: UUID_AMIZADE_2,
      nomeExibido: "Luna",
      avatar: "/progression/constelacoes/the-starforge.svg",
    });

    const semDuplicar = aplicarAceite(proximo, pedido, amizade);
    expect(semDuplicar.amigos.filter((a) => a.id === UUID_B)).toHaveLength(1);
  });

  test("removerPedido remove de recebidos ou enviados", () => {
    const estado = criarEstadoInicial();
    const semRecebido = removerPedido(estado, UUID_PEDIDO_1);
    expect(semRecebido.pedidos.recebidos).toHaveLength(0);
    expect(semRecebido.pedidos.enviados).toHaveLength(1);

    const semEnviado = removerPedido(semRecebido, UUID_PEDIDO_2);
    expect(semEnviado.pedidos.enviados).toHaveLength(0);
  });

  test("removerAmigo remove pelo amizadeId", () => {
    const estado = criarEstadoInicial();
    const proximo = removerAmigo(estado, UUID_AMIZADE_1);
    expect(proximo.amigos).toHaveLength(0);
  });

  test("aplicarBloqueio remove de amigos e pedidos nas duas direcoes e adiciona em bloqueados sem duplicar", () => {
    const usuario = criarUsuario({ id: UUID_B, nomeExibido: "Luna", avatar: null });
    const estado: EstadoCirculoSocial = {
      amigos: [criarAmigo({ id: UUID_B, amizadeId: UUID_AMIZADE_1, nomeExibido: "Luna" })],
      pedidos: {
        recebidos: [criarPedidoPendente({ outroUsuario: usuario })],
        enviados: [
          criarPedidoPendente({
            id: UUID_PEDIDO_2,
            remetenteId: UUID_A,
            destinatarioId: UUID_B,
            outroUsuario: usuario,
          }),
        ],
      },
      bloqueados: [],
    };

    const bloqueado = aplicarBloqueio(estado, usuario);
    expect(bloqueado.amigos).toHaveLength(0);
    expect(bloqueado.pedidos.recebidos).toHaveLength(0);
    expect(bloqueado.pedidos.enviados).toHaveLength(0);
    expect(bloqueado.bloqueados).toEqual([usuario]);

    const repetido = aplicarBloqueio(bloqueado, usuario);
    expect(repetido.bloqueados).toHaveLength(1);
  });

  test("removerBloqueado remove pelo usuarioId", () => {
    const estado = criarEstadoInicial();
    const proximo = removerBloqueado(estado, UUID_E);
    expect(proximo.bloqueados).toHaveLength(0);
  });
});

describe("paraPerfilAmigoVista", () => {
  test("descarta chaves extras privadas como anotacoes, email, fusoHorario e progresso", () => {
    const payloadComExtras = {
      ...criarPerfilAmigo(),
      email: "privado@example.test",
      fusoHorario: "America/Recife",
      anotacoes: [{ id: "1", conteudo: "Segredo" }],
      insignias: [
        {
          codigo: "FIRST_LIGHT",
          nome: "First Light",
          descricao: "Desc",
          icone: "/progression/insignias/badge-first-light.svg",
          desbloqueadoEm: "2026-12-01T10:00:00Z",
          progresso: 1,
          alvo: 1,
        },
      ],
    } as unknown as PerfilAmigo;

    const vista = paraPerfilAmigoVista(payloadComExtras);

    expect("anotacoes" in vista).toBe(false);
    expect("email" in vista).toBe(false);
    expect("fusoHorario" in vista).toBe(false);
    expect("horasEmOrbit" in vista).toBe(false);
    expect("progresso" in vista.insignias[0]).toBe(false);
    expect("desbloqueadoEm" in vista.insignias[0]).toBe(false);
    expect(vista.nomeExibido).toBe("Luna");
    expect(vista.constelacoes[0].perfeita).toBe(true);
    expect(vista.constelacoes[0].insignias).toBe(3);
    expect(vista.constelacoes[0].insigniasAlvo).toBe(2);
  });
});

describe("mensagemErroSocial", () => {
  test("retorna a mesma mensagem neutra para 404 e 422 no envio", () => {
    const erro404 = new ApiError(404, { detail: "Destinatario nao encontrado" });
    const erro422 = new ApiError(422, { detail: "Acao de amizade indisponivel para este par" });

    expect(mensagemErroSocial(erro404, "enviar")).toBe(
      "Não foi possível enviar um pedido para este código.",
    );
    expect(mensagemErroSocial(erro422, "enviar")).toBe(
      mensagemErroSocial(erro404, "enviar"),
    );
  });

  test("trata 409 no envio e 404/409 ao responder", () => {
    expect(
      mensagemErroSocial(new ApiError(409, { detail: "A amizade ja existe" }), "enviar"),
    ).toBe("A amizade ja existe");
    expect(mensagemErroSocial(new ApiError(409, null), "enviar")).toBe(
      "Já existe pedido ou amizade com esta pessoa.",
    );
    expect(mensagemErroSocial(new ApiError(404, null), "responder")).toBe(
      "Este pedido não está mais pendente.",
    );
    expect(mensagemErroSocial(new ApiError(409, null), "responder")).toBe(
      "Este pedido não está mais pendente.",
    );
  });

  test("preserva mensagem de ApiError status 0 e usa problemMessage para 5xx", () => {
    const erroInvalido = new ApiError(0, null, "Resposta inválida do servidor.");
    expect(mensagemErroSocial(erroInvalido, "carregar")).toBe("Resposta inválida do servidor.");

    const erroRede = new ApiError(0, null);
    expect(mensagemErroSocial(erroRede, "carregar")).toBe(
      "Sem conexão com o servidor. Verifique sua internet e tente de novo.",
    );

    const erroServidor = new ApiError(503, null);
    expect(mensagemErroSocial(erroServidor, "perfil")).toBe(
      "Servidor indisponível no momento. Tente de novo em instantes.",
    );

    expect(mensagemErroSocial(new ApiError(404, null), "perfil")).toBe("Perfil indisponível.");
  });
});

describe("guards e validacao de payload em friendsApi", () => {
  afterEach(() => {
    mock.restore();
    setAccessToken(null);
  });

  test("guards aceitam payloads validos com anulaveis e rejeitam malformados", () => {
    expect(isUsuarioResumo({ id: UUID_B, nomeExibido: "Luna", avatar: null })).toBe(true);
    expect(isUsuarioResumo({ id: UUID_B })).toBe(false);

    expect(isAmigo(criarAmigo())).toBe(true);
    expect(isAmigo({ id: UUID_C, nomeExibido: "Sem amizadeId", avatar: null })).toBe(false);

    expect(
      isPedidoAmizade({
        id: UUID_PEDIDO_1,
        remetenteId: UUID_B,
        destinatarioId: UUID_A,
        status: "PENDENTE",
        enviadoEm: "2026-12-03T12:00:00Z",
        respondidoEm: null,
      }),
    ).toBe(true);
    expect(
      isPedidoAmizade({
        id: UUID_PEDIDO_1,
        remetenteId: UUID_B,
        destinatarioId: UUID_A,
        status: "INVALIDO",
        enviadoEm: "2026-12-03T12:00:00Z",
        respondidoEm: null,
      }),
    ).toBe(false);

    expect(isPedidoPendente(criarPedidoPendente())).toBe(true);
    expect(
      isPedidoPendente({
        id: UUID_PEDIDO_1,
        remetenteId: UUID_B,
        destinatarioId: UUID_A,
        status: "PENDENTE",
        enviadoEm: "2026-12-03T12:00:00Z",
        respondidoEm: null,
      }),
    ).toBe(false);

    expect(isPedidosPendentes({ recebidos: [criarPedidoPendente()], enviados: [] })).toBe(true);
    expect(isPedidosPendentes({ recebidos: [] })).toBe(false);

    expect(
      isAmizadeCriada({
        id: UUID_AMIZADE_1,
        usuario1Id: UUID_A,
        usuario2Id: UUID_B,
        estabelecidaEm: "2026-12-03T12:00:00Z",
      }),
    ).toBe(true);
    expect(isAmizadeCriada({ id: UUID_AMIZADE_1 })).toBe(false);

    expect(
      isPerfilAmigo(
        criarPerfilAmigo({
          avatar: null,
          bio: null,
          patente: { codigo: "STARGAZER", nome: "Stargazer", imagemTitulo: null },
          insignias: [
            {
              codigo: "FIRST_LIGHT",
              nome: "First Light",
              descricao: null,
              icone: null,
              desbloqueadoEm: null,
            },
          ],
          constelacoes: [
            {
              codigo: "ORION",
              nome: "Orion",
              descricao: null,
              assetSvg: null,
              insignias: 2,
              insigniasAlvo: 2,
              perfeita: false,
              desbloqueadoEm: null,
            },
          ],
        }),
      ),
    ).toBe(true);

    const semNivel: Record<string, unknown> = { ...criarPerfilAmigo() };
    delete semNivel.nivel;
    expect(isPerfilAmigo(semNivel)).toBe(false);
    expect(isPerfilAmigo(criarPerfilAmigo({ horasEmOrbit: Number.NaN }))).toBe(false);
    expect(isPerfilAmigo(null)).toBe(false);
  });

  test("chamadas da API rejeitam payload malformado com ApiError de resposta invalida", async () => {
    setAccessToken("token-teste");
    spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(Response.json([{ id: UUID_B }]))
      .mockResolvedValueOnce(Response.json({ recebidos: "invalido", enviados: [] }))
      .mockResolvedValueOnce(Response.json([{ id: 123 }]))
      .mockResolvedValueOnce(Response.json({ id: UUID_PEDIDO_1 }))
      .mockResolvedValueOnce(Response.json({ id: UUID_AMIZADE_1 }))
      .mockResolvedValueOnce(Response.json({ id: UUID_PEDIDO_1 }))
      .mockResolvedValueOnce(Response.json({ id: UUID_B, nomeExibido: "Incompleto" }));

    for (const chamada of [
      () => listarAmigos(),
      () => listarPedidos(),
      () => listarBloqueados(),
      () => enviarPedido(UUID_B),
      () => responderPedido(UUID_PEDIDO_1, "ACEITAR"),
      () => responderPedido(UUID_PEDIDO_1, "RECUSAR"),
      () => buscarPerfilAmigo(UUID_B),
    ]) {
      let capturado: unknown;
      try {
        await chamada();
      } catch (erro) {
        capturado = erro;
      }
      expect(capturado).toBeInstanceOf(ApiError);
      expect((capturado as ApiError).status).toBe(0);
      expect((capturado as ApiError).message).toBe("Resposta inválida do servidor.");
    }
  });
});
