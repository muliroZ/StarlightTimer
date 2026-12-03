import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { ApiError } from "../../app/shared/api/client";
import Avatar from "../profile/Avatar";
import { carregarPerfil, usePerfil } from "../profile/perfilStore";
import {
  aplicarAceite,
  aplicarBloqueio,
  mensagemErroSocial,
  normalizarCodigo,
  removerAmigo,
  removerBloqueado,
  removerPedido,
  validarCodigoAmigo,
} from "./amigos";
import type { EstadoCirculoSocial } from "./amigos";
import {
  bloquear,
  desbloquear,
  desfazerAmizade,
  enviarPedido,
  listarAmigos,
  listarBloqueados,
  listarPedidos,
  responderPedido,
} from "./friendsApi";
import type { Amigo, PedidoPendente, UsuarioResumo } from "./friendsApi";
import "./amigos.css";

const ESTADO_VAZIO: EstadoCirculoSocial = {
  amigos: [],
  pedidos: { recebidos: [], enviados: [] },
  bloqueados: [],
};

function adicionarChave(conjunto: Set<string>, chave: string): Set<string> {
  const proximo = new Set(conjunto);
  proximo.add(chave);
  return proximo;
}

function removerChave(conjunto: Set<string>, chave: string): Set<string> {
  const proximo = new Set(conjunto);
  proximo.delete(chave);
  return proximo;
}

export default function AmigosPage() {
  const perfilState = usePerfil();
  const [estado, setEstado] = useState<EstadoCirculoSocial>(ESTADO_VAZIO);
  const [carregando, setCarregando] = useState(true);
  const [erroCarga, setErroCarga] = useState("");
  const [avisoSync, setAvisoSync] = useState("");
  const [avisoCopia, setAvisoCopia] = useState("");
  const [codigoEntrada, setCodigoEntrada] = useState("");
  const [enviandoPedido, setEnviandoPedido] = useState(false);
  const [erroEnvio, setErroEnvio] = useState("");
  const [avisoEnvio, setAvisoEnvio] = useState("");
  const [pendentes, setPendentes] = useState<Set<string>>(() => new Set());
  const [errosItem, setErrosItem] = useState<Record<string, string>>({});

  const cargaControllerRef = useRef<AbortController | null>(null);
  const syncControllerRef = useRef<AbortController | null>(null);

  function carregarListas() {
    cargaControllerRef.current?.abort();
    syncControllerRef.current?.abort();
    const controller = new AbortController();
    cargaControllerRef.current = controller;

    setCarregando(true);
    setErroCarga("");

    void Promise.all([
      listarAmigos(controller.signal),
      listarPedidos(controller.signal),
      listarBloqueados(controller.signal),
    ])
      .then(([amigos, pedidos, bloqueados]) => {
        if (controller.signal.aborted || cargaControllerRef.current !== controller) return;
        setEstado({ amigos, pedidos, bloqueados });
        setErroCarga("");
        setAvisoSync("");
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || cargaControllerRef.current !== controller) return;
        setErroCarga(mensagemErroSocial(falha, "carregar"));
        setCarregando(false);
      });
  }

  function sincronizarSilenciosamente() {
    syncControllerRef.current?.abort();
    const controller = new AbortController();
    syncControllerRef.current = controller;

    void Promise.all([
      listarAmigos(controller.signal),
      listarPedidos(controller.signal),
      listarBloqueados(controller.signal),
    ])
      .then(([amigos, pedidos, bloqueados]) => {
        if (controller.signal.aborted || syncControllerRef.current !== controller) return;
        setEstado({ amigos, pedidos, bloqueados });
        setAvisoSync("");
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || syncControllerRef.current !== controller) return;
        setAvisoSync(mensagemErroSocial(falha, "carregar"));
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    cargaControllerRef.current = controller;

    void Promise.all([
      listarAmigos(controller.signal),
      listarPedidos(controller.signal),
      listarBloqueados(controller.signal),
    ])
      .then(([amigos, pedidos, bloqueados]) => {
        if (controller.signal.aborted || cargaControllerRef.current !== controller) return;
        setEstado({ amigos, pedidos, bloqueados });
        setErroCarga("");
        setAvisoSync("");
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || cargaControllerRef.current !== controller) return;
        setErroCarga(mensagemErroSocial(falha, "carregar"));
        setCarregando(false);
      });

    return () => {
      controller.abort();
      cargaControllerRef.current?.abort();
      cargaControllerRef.current = null;
      syncControllerRef.current?.abort();
      syncControllerRef.current = null;
    };
  }, []);

  function definirErroItem(chave: string, mensagem: string) {
    setErrosItem((atual) => ({ ...atual, [chave]: mensagem }));
  }

  function limparErroItem(chave: string) {
    setErrosItem((atual) => {
      if (!(chave in atual)) return atual;
      const copia = { ...atual };
      delete copia[chave];
      return copia;
    });
  }

  async function handleCopiarCodigo() {
    const meuCodigo = perfilState.perfil?.usuarioId;
    if (!meuCodigo) return;
    if (typeof navigator === "undefined" || !navigator.clipboard?.writeText) {
      setAvisoCopia("Não foi possível copiar automaticamente. Selecione o código acima para copiar.");
      return;
    }
    try {
      await navigator.clipboard.writeText(meuCodigo);
      setAvisoCopia("Código copiado.");
    } catch {
      setAvisoCopia("Não foi possível copiar automaticamente. Selecione o código acima para copiar.");
    }
  }

  async function handleEnviarPedido(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviandoPedido) return;

    setErroEnvio("");
    setAvisoEnvio("");

    const erroValidacao = validarCodigoAmigo(codigoEntrada, {
      meuId: perfilState.perfil?.usuarioId ?? null,
      amigos: estado.amigos,
      pedidos: estado.pedidos,
      bloqueados: estado.bloqueados,
    });
    if (erroValidacao !== null) {
      setErroEnvio(erroValidacao);
      return;
    }

    const codigoNormalizado = normalizarCodigo(codigoEntrada);
    if (codigoNormalizado === null) {
      setErroEnvio("Informe um código de amigo válido.");
      return;
    }

    syncControllerRef.current?.abort();
    setEnviandoPedido(true);
    try {
      await enviarPedido(codigoNormalizado);
      setCodigoEntrada("");
      setAvisoEnvio("Pedido enviado.");
      sincronizarSilenciosamente();
    } catch (falha: unknown) {
      setErroEnvio(mensagemErroSocial(falha, "enviar"));
    } finally {
      setEnviandoPedido(false);
    }
  }

  async function handleAceitar(pedido: PedidoPendente) {
    const chave = `pedido:${pedido.id}`;
    if (pendentes.has(chave)) return;

    syncControllerRef.current?.abort();
    limparErroItem(chave);
    setPendentes((atual) => adicionarChave(atual, chave));
    try {
      const amizade = await responderPedido(pedido.id, "ACEITAR");
      setEstado((atual) => aplicarAceite(atual, pedido, amizade));
      sincronizarSilenciosamente();
    } catch (falha: unknown) {
      definirErroItem(chave, mensagemErroSocial(falha, "responder"));
      if (falha instanceof ApiError && (falha.status === 404 || falha.status === 409)) {
        sincronizarSilenciosamente();
      }
    } finally {
      setPendentes((atual) => removerChave(atual, chave));
    }
  }

  async function handleRecusarOuCancelar(pedido: PedidoPendente, acao: "RECUSAR" | "CANCELAR") {
    const chave = `pedido:${pedido.id}`;
    if (pendentes.has(chave)) return;

    syncControllerRef.current?.abort();
    limparErroItem(chave);
    setPendentes((atual) => adicionarChave(atual, chave));
    try {
      await responderPedido(pedido.id, acao);
      setEstado((atual) => removerPedido(atual, pedido.id));
      sincronizarSilenciosamente();
    } catch (falha: unknown) {
      definirErroItem(chave, mensagemErroSocial(falha, "responder"));
      if (falha instanceof ApiError && (falha.status === 404 || falha.status === 409)) {
        sincronizarSilenciosamente();
      }
    } finally {
      setPendentes((atual) => removerChave(atual, chave));
    }
  }

  async function handleDesfazerAmizade(amigo: Amigo) {
    const chave = `amigo:${amigo.amizadeId}`;
    if (pendentes.has(chave)) return;
    if (!window.confirm(`Desfazer amizade com ${amigo.nomeExibido}?`)) return;

    syncControllerRef.current?.abort();
    limparErroItem(chave);
    setPendentes((atual) => adicionarChave(atual, chave));
    try {
      await desfazerAmizade(amigo.amizadeId);
      setEstado((atual) => removerAmigo(atual, amigo.amizadeId));
      sincronizarSilenciosamente();
    } catch (falha: unknown) {
      definirErroItem(chave, mensagemErroSocial(falha, "desfazer"));
      if (falha instanceof ApiError && falha.status === 404) {
        sincronizarSilenciosamente();
      }
    } finally {
      setPendentes((atual) => removerChave(atual, chave));
    }
  }

  async function handleBloquear(usuario: UsuarioResumo, chave: string) {
    if (pendentes.has(chave)) return;
    if (!window.confirm(`Bloquear ${usuario.nomeExibido}? A pessoa não poderá enviar pedidos nem ver seu perfil.`)) {
      return;
    }

    syncControllerRef.current?.abort();
    limparErroItem(chave);
    setPendentes((atual) => adicionarChave(atual, chave));
    try {
      await bloquear(usuario.id);
      setEstado((atual) => aplicarBloqueio(atual, usuario));
      sincronizarSilenciosamente();
    } catch (falha: unknown) {
      definirErroItem(chave, mensagemErroSocial(falha, "bloquear"));
    } finally {
      setPendentes((atual) => removerChave(atual, chave));
    }
  }

  async function handleDesbloquear(usuario: UsuarioResumo) {
    const chave = `bloqueio:${usuario.id}`;
    if (pendentes.has(chave)) return;

    syncControllerRef.current?.abort();
    limparErroItem(chave);
    setPendentes((atual) => adicionarChave(atual, chave));
    try {
      await desbloquear(usuario.id);
      setEstado((atual) => removerBloqueado(atual, usuario.id));
      sincronizarSilenciosamente();
    } catch (falha: unknown) {
      definirErroItem(chave, mensagemErroSocial(falha, "desbloquear"));
    } finally {
      setPendentes((atual) => removerChave(atual, chave));
    }
  }

  const perfil = perfilState.perfil;
  const carregandoPerfil = perfilState.status === "idle" || perfilState.status === "loading";

  return (
    <div className="amigos-page" aria-busy={carregando}>
      <header className="amigos-page__header">
        <p className="amigos-eyebrow">Círculo social</p>
        <h2 className="amigos-page__title">Amigos</h2>
      </header>

      <div className="amigos-top-grid">
        <section className="amigos-card" aria-labelledby="meu-codigo-titulo">
          <h3 id="meu-codigo-titulo" className="amigos-card__title">
            Meu código de amigo
          </h3>
          {carregandoPerfil && perfil === null && (
            <p className="amigos-hint" role="status">
              Carregando seu código…
            </p>
          )}
          {!carregandoPerfil && perfil === null && (
            <div className="amigos-error-box" role="alert">
              <p className="amigos-error">
                {perfilState.erro ?? "Não foi possível carregar seu código de amigo."}
              </p>
              <button
                type="button"
                className="amigos-button amigos-button--primary"
                onClick={() => void carregarPerfil()}
              >
                Tentar novamente
              </button>
            </div>
          )}
          {perfil !== null && (
            <>
              <p className="amigos-hint">
                Compartilhe este código para receber pedidos de amizade.
              </p>
              <div className="amigos-codigo-row">
                <code className="amigos-codigo">{perfil.usuarioId}</code>
                <button
                  type="button"
                  className="amigos-button amigos-button--primary"
                  onClick={() => void handleCopiarCodigo()}
                >
                  Copiar código
                </button>
              </div>
              {avisoCopia && (
                <p className="amigos-notice" role="status">
                  {avisoCopia}
                </p>
              )}
            </>
          )}
        </section>

        <section className="amigos-card" aria-labelledby="enviar-pedido-titulo">
          <h3 id="enviar-pedido-titulo" className="amigos-card__title">
            Enviar pedido
          </h3>
          <form className="amigos-form" onSubmit={(evento) => void handleEnviarPedido(evento)} noValidate>
            <div className="amigos-field">
              <label htmlFor="codigo-amigo">Código do amigo</label>
              <input
                id="codigo-amigo"
                type="text"
                value={codigoEntrada}
                onChange={(evento) => {
                  setCodigoEntrada(evento.target.value);
                  if (erroEnvio) setErroEnvio("");
                  if (avisoEnvio) setAvisoEnvio("");
                }}
                placeholder="00000000-0000-0000-0000-000000000000"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={erroEnvio ? "true" : undefined}
                disabled={enviandoPedido}
              />
            </div>
            <div className="amigos-form__actions">
              <button
                type="submit"
                className="amigos-button amigos-button--primary"
                disabled={enviandoPedido}
              >
                {enviandoPedido ? "Enviando…" : "Enviar pedido"}
              </button>
            </div>
            {erroEnvio && (
              <p className="amigos-error" role="alert">
                {erroEnvio}
              </p>
            )}
            {avisoEnvio && (
              <p className="amigos-notice" role="status">
                {avisoEnvio}
              </p>
            )}
          </form>
        </section>
      </div>

      {carregando && (
        <p className="amigos-status" role="status">
          Carregando círculo social…
        </p>
      )}

      {!carregando && erroCarga && (
        <div className="amigos-error-box" role="alert">
          <p className="amigos-error">{erroCarga}</p>
          <button
            type="button"
            className="amigos-button amigos-button--primary"
            onClick={carregarListas}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {!carregando && !erroCarga && (
        <>
          {avisoSync && (
            <p className="amigos-notice" role="status">
              {avisoSync}
            </p>
          )}

          <section className="amigos-section" aria-labelledby="pedidos-recebidos-titulo">
            <div className="amigos-section__header">
              <h3 id="pedidos-recebidos-titulo" className="amigos-section__title">
                Pedidos recebidos
              </h3>
              <span className="amigos-counter">{estado.pedidos.recebidos.length}</span>
            </div>

            {estado.pedidos.recebidos.length === 0 ? (
              <p className="amigos-empty">Nenhum pedido recebido.</p>
            ) : (
              <ul className="amigos-list">
                {estado.pedidos.recebidos.map((pedido) => {
                  const chave = `pedido:${pedido.id}`;
                  const ocupado = pendentes.has(chave);
                  const erroItem = errosItem[chave];
                  return (
                    <li key={pedido.id} className="amigos-item">
                      <div className="amigos-item__main">
                        <div className="amigos-person">
                          <Avatar
                            nome={pedido.outroUsuario.nomeExibido}
                            avatar={pedido.outroUsuario.avatar}
                            tamanho="sm"
                          />
                          <span className="amigos-person__name">
                            {pedido.outroUsuario.nomeExibido}
                          </span>
                        </div>
                        <div className="amigos-item__actions">
                          <button
                            type="button"
                            className="amigos-button amigos-button--primary"
                            disabled={ocupado}
                            onClick={() => void handleAceitar(pedido)}
                          >
                            Aceitar
                          </button>
                          <button
                            type="button"
                            className="amigos-button"
                            disabled={ocupado}
                            onClick={() => void handleRecusarOuCancelar(pedido, "RECUSAR")}
                          >
                            Recusar
                          </button>
                          <button
                            type="button"
                            className="amigos-button amigos-button--danger"
                            disabled={ocupado}
                            onClick={() => void handleBloquear(pedido.outroUsuario, chave)}
                          >
                            Bloquear
                          </button>
                        </div>
                      </div>
                      {erroItem && (
                        <p className="amigos-error" role="alert">
                          {erroItem}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="amigos-section" aria-labelledby="pedidos-enviados-titulo">
            <div className="amigos-section__header">
              <h3 id="pedidos-enviados-titulo" className="amigos-section__title">
                Pedidos enviados
              </h3>
              <span className="amigos-counter">{estado.pedidos.enviados.length}</span>
            </div>

            {estado.pedidos.enviados.length === 0 ? (
              <p className="amigos-empty">Nenhum pedido enviado.</p>
            ) : (
              <ul className="amigos-list">
                {estado.pedidos.enviados.map((pedido) => {
                  const chave = `pedido:${pedido.id}`;
                  const ocupado = pendentes.has(chave);
                  const erroItem = errosItem[chave];
                  return (
                    <li key={pedido.id} className="amigos-item">
                      <div className="amigos-item__main">
                        <div className="amigos-person">
                          <Avatar
                            nome={pedido.outroUsuario.nomeExibido}
                            avatar={pedido.outroUsuario.avatar}
                            tamanho="sm"
                          />
                          <span className="amigos-person__name">
                            {pedido.outroUsuario.nomeExibido}
                          </span>
                        </div>
                        <div className="amigos-item__actions">
                          <button
                            type="button"
                            className="amigos-button"
                            disabled={ocupado}
                            onClick={() => void handleRecusarOuCancelar(pedido, "CANCELAR")}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                      {erroItem && (
                        <p className="amigos-error" role="alert">
                          {erroItem}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="amigos-section" aria-labelledby="lista-amigos-titulo">
            <div className="amigos-section__header">
              <h3 id="lista-amigos-titulo" className="amigos-section__title">
                Meus amigos
              </h3>
              <span className="amigos-counter">{estado.amigos.length}</span>
            </div>

            {estado.amigos.length === 0 ? (
              <p className="amigos-empty">Você ainda não adicionou amigos.</p>
            ) : (
              <ul className="amigos-list">
                {estado.amigos.map((amigo) => {
                  const chave = `amigo:${amigo.amizadeId}`;
                  const ocupado = pendentes.has(chave);
                  const erroItem = errosItem[chave];
                  return (
                    <li key={amigo.amizadeId} className="amigos-item">
                      <div className="amigos-item__main">
                        <div className="amigos-person">
                          <Avatar
                            nome={amigo.nomeExibido}
                            avatar={amigo.avatar}
                            tamanho="sm"
                          />
                          <span className="amigos-person__name">{amigo.nomeExibido}</span>
                        </div>
                        <div className="amigos-item__actions">
                          <Link
                            className="amigos-link-btn amigos-button--primary"
                            to={`/amigos/${amigo.id}`}
                          >
                            Ver perfil
                          </Link>
                          <button
                            type="button"
                            className="amigos-button"
                            disabled={ocupado}
                            onClick={() => void handleDesfazerAmizade(amigo)}
                          >
                            Desfazer
                          </button>
                          <button
                            type="button"
                            className="amigos-button amigos-button--danger"
                            disabled={ocupado}
                            onClick={() =>
                              void handleBloquear(
                                {
                                  id: amigo.id,
                                  nomeExibido: amigo.nomeExibido,
                                  avatar: amigo.avatar,
                                },
                                chave,
                              )
                            }
                          >
                            Bloquear
                          </button>
                        </div>
                      </div>
                      {erroItem && (
                        <p className="amigos-error" role="alert">
                          {erroItem}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="amigos-section" aria-labelledby="lista-bloqueados-titulo">
            <div className="amigos-section__header">
              <h3 id="lista-bloqueados-titulo" className="amigos-section__title">
                Bloqueados
              </h3>
              <span className="amigos-counter">{estado.bloqueados.length}</span>
            </div>

            {estado.bloqueados.length === 0 ? (
              <p className="amigos-empty">Nenhum usuário bloqueado.</p>
            ) : (
              <ul className="amigos-list">
                {estado.bloqueados.map((usuario) => {
                  const chave = `bloqueio:${usuario.id}`;
                  const ocupado = pendentes.has(chave);
                  const erroItem = errosItem[chave];
                  return (
                    <li key={usuario.id} className="amigos-item">
                      <div className="amigos-item__main">
                        <div className="amigos-person">
                          <Avatar
                            nome={usuario.nomeExibido}
                            avatar={usuario.avatar}
                            tamanho="sm"
                          />
                          <span className="amigos-person__name">{usuario.nomeExibido}</span>
                        </div>
                        <div className="amigos-item__actions">
                          <button
                            type="button"
                            className="amigos-button"
                            disabled={ocupado}
                            onClick={() => void handleDesbloquear(usuario)}
                          >
                            Desbloquear
                          </button>
                        </div>
                      </div>
                      {erroItem && (
                        <p className="amigos-error" role="alert">
                          {erroItem}
                        </p>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
