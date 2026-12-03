import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import type { NavigateFunction } from "react-router";
import { ApiError } from "../../app/shared/api/client";
import type { ErroDeCampo } from "../../app/shared/api/problem";
import { formatarDiaLocal } from "../history/starLog";
import { buscarResumoDia } from "../timer/sessionApi";
import {
  apagarAnotacao,
  criarAnotacao,
  editarAnotacao,
  listarAnotacoesDaSessao,
  listarAnotacoesDoDia,
} from "./annotationsApi";
import type { Anotacao } from "./annotationsApi";
import {
  diaValido,
  lerModo,
  mensagensDeErro,
  notasDoDia,
  ordenarAnotacoes,
  validarConteudo,
} from "./anotacoes";
import "./anotacoes.css";

const FORMATADOR_HORARIO = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
});

function formatarHorario(iso: string): string {
  const timestamp = Date.parse(iso);
  if (!Number.isFinite(timestamp)) return "";
  return FORMATADOR_HORARIO.format(new Date(timestamp));
}

type ModoAtivo =
  | { modo: "sessao"; sessaoId: string; dia: string }
  | { modo: "dia"; data: string };

type StatusCarga = "carregando" | "pronto" | "erro" | "nao-encontrada";

type RascunhoData = {
  origemUrl: string;
  valor: string;
};

function DiaAtualRedirect({ navigate }: { navigate: NavigateFunction }) {
  const [tentativa, setTentativa] = useState(0);
  const [falhaPorTentativa, setFalhaPorTentativa] = useState<{ tentativa: number; mensagem: string } | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    void buscarResumoDia(controller.signal)
      .then((resumo) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        const diaLocal = resumo?.diaLocal;
        if (typeof diaLocal === "string" && diaValido(diaLocal)) {
          navigate(`/anotacoes?data=${encodeURIComponent(diaLocal)}`, { replace: true });
          return;
        }
        setFalhaPorTentativa({ tentativa, mensagem: "Resposta inválida do servidor." });
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setFalhaPorTentativa({ tentativa, mensagem: mensagensDeErro(falha).geral });
      });

    return () => {
      controller.abort();
      if (controllerRef.current === controller) {
        controllerRef.current = null;
      }
    };
  }, [navigate, tentativa]);

  const erro = falhaPorTentativa !== null && falhaPorTentativa.tentativa === tentativa
    ? falhaPorTentativa.mensagem
    : null;
  const carregando = erro === null;

  return (
    <section className="anotacoes-page" aria-labelledby="anotacoes-titulo" aria-busy={carregando}>
      <header className="anotacoes-header">
        <p className="anotacoes-eyebrow">Diário privado</p>
        <h2 id="anotacoes-titulo" className="anotacoes-title">Anotações do dia</h2>
      </header>

      {carregando ? (
        <p className="anotacoes-status" role="status">Carregando dia atual…</p>
      ) : (
        <div className="anotacoes-error-box" role="alert">
          <p className="anotacoes-error">{erro}</p>
          <button
            type="button"
            className="anotacoes-button"
            onClick={() => setTentativa((valor) => valor + 1)}
          >
            Tentar novamente
          </button>
        </div>
      )}
    </section>
  );
}

function AnotacoesAlvo({ modo }: { modo: ModoAtivo }) {
  const ehSessao = modo.modo === "sessao";
  const sessaoId = modo.modo === "sessao" ? modo.sessaoId : null;
  const dataAlvo = modo.modo === "sessao" ? modo.dia : modo.data;

  const [anotacoes, setAnotacoes] = useState<Anotacao[]>([]);
  const [statusCarga, setStatusCarga] = useState<StatusCarga>("carregando");
  const [erroCarga, setErroCarga] = useState("");
  const [tentativaCarga, setTentativaCarga] = useState(0);

  const [rascunhoCriar, setRascunhoCriar] = useState("");
  const [criando, setCriando] = useState(false);
  const [erroCriarValidacao, setErroCriarValidacao] = useState("");
  const [erroCriarGeral, setErroCriarGeral] = useState("");
  const [erroCriarCampos, setErroCriarCampos] = useState<ErroDeCampo[]>([]);

  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [rascunhoEditar, setRascunhoEditar] = useState("");
  const [erroEditarValidacao, setErroEditarValidacao] = useState("");
  const [erroEditarGeral, setErroEditarGeral] = useState("");
  const [erroEditarCampos, setErroEditarCampos] = useState<ErroDeCampo[]>([]);

  const [itensEmVoo, setItensEmVoo] = useState<Record<string, boolean>>({});
  const [erroItemPorId, setErroItemPorId] = useState<Record<string, string>>({});
  const [avisoStatus, setAvisoStatus] = useState("");

  const mountedRef = useRef(true);
  const loadControllerRef = useRef<AbortController | null>(null);
  const mutationControllersRef = useRef<Set<AbortController>>(new Set());
  const itensEmVooRef = useRef<Set<string>>(new Set());
  const criarTextareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    const controllers = mutationControllersRef.current;
    const emVoo = itensEmVooRef.current;

    return () => {
      mountedRef.current = false;
      loadControllerRef.current?.abort();
      loadControllerRef.current = null;
      for (const controller of controllers) {
        controller.abort();
      }
      controllers.clear();
      emVoo.clear();
    };
  }, []);

  useEffect(() => {
    loadControllerRef.current?.abort();
    const controller = new AbortController();
    loadControllerRef.current = controller;

    const requisicao = ehSessao && sessaoId !== null
      ? listarAnotacoesDaSessao(sessaoId, controller.signal)
      : listarAnotacoesDoDia(dataAlvo, controller.signal);

    void requisicao
      .then((lista) => {
        if (!mountedRef.current || controller.signal.aborted || loadControllerRef.current !== controller) return;
        const filtrada = ehSessao ? lista : notasDoDia(lista);
        setAnotacoes(ordenarAnotacoes(filtrada));
        setStatusCarga("pronto");
        setErroCarga("");
      })
      .catch((falha: unknown) => {
        if (!mountedRef.current || controller.signal.aborted || loadControllerRef.current !== controller) return;
        if (ehSessao && falha instanceof ApiError && falha.status === 404) {
          setStatusCarga("nao-encontrada");
          setErroCarga("");
          return;
        }
        setErroCarga(mensagensDeErro(falha).geral);
        setStatusCarga("erro");
      });

    return () => {
      controller.abort();
      if (loadControllerRef.current === controller) {
        loadControllerRef.current = null;
      }
    };
  }, [ehSessao, sessaoId, dataAlvo, tentativaCarga]);

  function marcarItemEmVoo(id: string, ativo: boolean) {
    if (ativo) {
      itensEmVooRef.current.add(id);
    } else {
      itensEmVooRef.current.delete(id);
    }
    setItensEmVoo((atual) => {
      if (ativo) return { ...atual, [id]: true };
      const proximo = { ...atual };
      delete proximo[id];
      return proximo;
    });
  }

  function limparErroItem(id: string) {
    setErroItemPorId((atual) => {
      if (!(id in atual)) return atual;
      const proximo = { ...atual };
      delete proximo[id];
      return proximo;
    });
  }

  function handleTentarNovamente() {
    setStatusCarga("carregando");
    setErroCarga("");
    setTentativaCarga((valor) => valor + 1);
  }

  async function handleCriar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (criando) return;

    const erroLocal = validarConteudo(rascunhoCriar);
    if (erroLocal !== null) {
      setErroCriarValidacao(erroLocal);
      setErroCriarGeral("");
      setErroCriarCampos([]);
      return;
    }

    setErroCriarValidacao("");
    setErroCriarGeral("");
    setErroCriarCampos([]);
    setCriando(true);

    const controller = new AbortController();
    mutationControllersRef.current.add(controller);

    try {
      const criada = await criarAnotacao(
        {
          sessaoId,
          conteudo: rascunhoCriar.trim(),
          dataAnotacao: dataAlvo,
        },
        controller.signal,
      );
      if (!mountedRef.current || controller.signal.aborted) return;

      setAnotacoes((atuais) => ordenarAnotacoes([...atuais, criada]));
      setRascunhoCriar("");
      setAvisoStatus("");
      requestAnimationFrame(() => {
        if (mountedRef.current) {
          criarTextareaRef.current?.focus();
        }
      });
    } catch (falha: unknown) {
      if (!mountedRef.current || controller.signal.aborted) return;
      if (ehSessao && falha instanceof ApiError && falha.status === 404) {
        setStatusCarga("nao-encontrada");
        return;
      }
      const detalhes = mensagensDeErro(falha);
      setErroCriarGeral(detalhes.geral);
      setErroCriarCampos(detalhes.campos);
    } finally {
      mutationControllersRef.current.delete(controller);
      if (mountedRef.current) {
        setCriando(false);
      }
    }
  }

  function handleIniciarEdicao(nota: Anotacao) {
    if (itensEmVooRef.current.has(nota.id)) return;
    if (editandoId !== null && itensEmVooRef.current.has(editandoId)) return;

    limparErroItem(nota.id);
    setEditandoId(nota.id);
    setRascunhoEditar(nota.conteudo);
    setErroEditarValidacao("");
    setErroEditarGeral("");
    setErroEditarCampos([]);
  }

  function handleCancelarEdicao() {
    if (editandoId !== null && itensEmVooRef.current.has(editandoId)) return;
    setEditandoId(null);
    setRascunhoEditar("");
    setErroEditarValidacao("");
    setErroEditarGeral("");
    setErroEditarCampos([]);
  }

  async function handleSalvarEdicao(event: FormEvent<HTMLFormElement>, id: string) {
    event.preventDefault();
    if (itensEmVooRef.current.has(id)) return;

    const erroLocal = validarConteudo(rascunhoEditar);
    if (erroLocal !== null) {
      setErroEditarValidacao(erroLocal);
      setErroEditarGeral("");
      setErroEditarCampos([]);
      return;
    }

    setErroEditarValidacao("");
    setErroEditarGeral("");
    setErroEditarCampos([]);
    marcarItemEmVoo(id, true);

    const controller = new AbortController();
    mutationControllersRef.current.add(controller);

    try {
      const atualizada = await editarAnotacao(id, rascunhoEditar.trim(), controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return;

      setAnotacoes((atuais) => ordenarAnotacoes(
        atuais.map((item) => (item.id === id ? atualizada : item)),
      ));
      setEditandoId((atual) => (atual === id ? null : atual));
      setRascunhoEditar("");
      setAvisoStatus("");
    } catch (falha: unknown) {
      if (!mountedRef.current || controller.signal.aborted) return;
      if (falha instanceof ApiError && falha.status === 404) {
        setAnotacoes((atuais) => atuais.filter((item) => item.id !== id));
        setEditandoId((atual) => (atual === id ? null : atual));
        setRascunhoEditar("");
        setErroEditarValidacao("");
        setErroEditarGeral("");
        setErroEditarCampos([]);
        limparErroItem(id);
        setAvisoStatus("Esta anotação não existe mais.");
        return;
      }
      const detalhes = mensagensDeErro(falha);
      setErroEditarGeral(detalhes.geral);
      setErroEditarCampos(detalhes.campos);
    } finally {
      mutationControllersRef.current.delete(controller);
      if (mountedRef.current) {
        marcarItemEmVoo(id, false);
      }
    }
  }

  async function handleExcluir(nota: Anotacao) {
    if (itensEmVooRef.current.has(nota.id)) return;
    if (!window.confirm("Excluir esta anotação?")) return;

    limparErroItem(nota.id);
    marcarItemEmVoo(nota.id, true);

    const controller = new AbortController();
    mutationControllersRef.current.add(controller);

    try {
      await apagarAnotacao(nota.id, controller.signal);
      if (!mountedRef.current || controller.signal.aborted) return;

      setAnotacoes((atuais) => atuais.filter((item) => item.id !== nota.id));
      setEditandoId((atual) => (atual === nota.id ? null : atual));
      setAvisoStatus("");
    } catch (falha: unknown) {
      if (!mountedRef.current || controller.signal.aborted) return;
      if (falha instanceof ApiError && falha.status === 404) {
        setAnotacoes((atuais) => atuais.filter((item) => item.id !== nota.id));
        setEditandoId((atual) => (atual === nota.id ? null : atual));
        limparErroItem(nota.id);
        setAvisoStatus("Esta anotação não existe mais.");
        return;
      }
      const detalhes = mensagensDeErro(falha);
      setErroItemPorId((atual) => ({ ...atual, [nota.id]: detalhes.geral }));
    } finally {
      mutationControllersRef.current.delete(controller);
      if (mountedRef.current) {
        marcarItemEmVoo(nota.id, false);
      }
    }
  }

  const temErroCriarCampo = Boolean(erroCriarValidacao) || erroCriarCampos.length > 0;
  const temErroEditarCampo = Boolean(erroEditarValidacao) || erroEditarCampos.length > 0;
  const edicaoEmVoo = editandoId !== null && Boolean(itensEmVoo[editandoId]);

  return (
    <div aria-busy={statusCarga === "carregando"}>
      {statusCarga === "carregando" && (
        <p className="anotacoes-status" role="status">Carregando anotações…</p>
      )}

      {statusCarga === "nao-encontrada" && (
        <div className="anotacoes-state-box" role="alert">
          <p className="anotacoes-error">Sessão não encontrada.</p>
          <Link className="anotacoes-link-btn" to="/star-log">
            Voltar ao Star Log
          </Link>
        </div>
      )}

      {statusCarga === "erro" && (
        <div className="anotacoes-error-box" role="alert">
          <p className="anotacoes-error">{erroCarga}</p>
          <button
            type="button"
            className="anotacoes-button"
            onClick={handleTentarNovamente}
          >
            Tentar novamente
          </button>
        </div>
      )}

      {statusCarga === "pronto" && (
        <>
          <form className="anotacoes-form" onSubmit={(event) => void handleCriar(event)} noValidate>
            <div className="anotacoes-field">
              <label htmlFor="anotacao-nova-conteudo">Nova anotação</label>
              <textarea
                id="anotacao-nova-conteudo"
                ref={criarTextareaRef}
                className="anotacoes-textarea"
                rows={4}
                value={rascunhoCriar}
                readOnly={criando}
                onChange={(event) => {
                  setRascunhoCriar(event.target.value);
                  if (erroCriarValidacao) setErroCriarValidacao("");
                }}
                placeholder="Registre o que você concluiu, aprendeu ou quer retomar…"
                aria-invalid={temErroCriarCampo ? "true" : undefined}
                aria-describedby={temErroCriarCampo ? "anotacao-nova-erros" : undefined}
              />
              {temErroCriarCampo && (
                <div id="anotacao-nova-erros" className="anotacoes-field-errors">
                  {erroCriarValidacao && (
                    <p className="anotacoes-error" role="alert">{erroCriarValidacao}</p>
                  )}
                  {erroCriarCampos.length > 0 && (
                    <ul className="anotacoes-field-error-list">
                      {erroCriarCampos.map((item, indice) => (
                        <li key={`${item.campo}-${indice}`}>
                          {item.campo}: {item.mensagem}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>

            {erroCriarGeral && (
              <p className="anotacoes-error" role="alert">{erroCriarGeral}</p>
            )}

            <div className="anotacoes-form-actions">
              <button
                type="submit"
                className="anotacoes-button anotacoes-button--primary"
                disabled={criando}
              >
                {criando ? "Salvando…" : "Salvar"}
              </button>
            </div>
          </form>

          {avisoStatus && (
            <p className="anotacoes-notice" role="status">{avisoStatus}</p>
          )}

          {anotacoes.length === 0 ? (
            <p className="anotacoes-empty" role="status">Nenhuma anotação ainda.</p>
          ) : (
            <ol className="anotacoes-list">
              {anotacoes.map((nota, indice) => {
                const horario = formatarHorario(nota.criadoEm);
                const editada = nota.atualizadoEm !== nota.criadoEm;
                const estaEditando = editandoId === nota.id;
                const itemEmVoo = Boolean(itensEmVoo[nota.id]);
                const erroItem = erroItemPorId[nota.id];
                const identificadorItem = horario
                  ? `anotação ${indice + 1} das ${horario}`
                  : `anotação ${indice + 1}`;
                const editarTextareaId = `anotacao-editar-${nota.id}`;
                const editarErrosId = `anotacao-editar-erros-${nota.id}`;

                return (
                  <li className="anotacoes-item" key={nota.id}>
                    <div className="anotacoes-item-meta">
                      {horario && (
                        <time className="anotacoes-time" dateTime={nota.criadoEm}>
                          {horario}
                        </time>
                      )}
                      {editada && (
                        <span className="anotacoes-edited">editada</span>
                      )}
                    </div>

                    {estaEditando ? (
                      <form
                        className="anotacoes-edit-form"
                        onSubmit={(event) => void handleSalvarEdicao(event, nota.id)}
                        noValidate
                      >
                        <div className="anotacoes-field">
                          <label htmlFor={editarTextareaId}>Editar anotação</label>
                          <textarea
                            id={editarTextareaId}
                            className="anotacoes-textarea"
                            rows={4}
                            value={rascunhoEditar}
                            readOnly={itemEmVoo}
                            onChange={(event) => {
                              setRascunhoEditar(event.target.value);
                              if (erroEditarValidacao) setErroEditarValidacao("");
                            }}
                            aria-invalid={temErroEditarCampo ? "true" : undefined}
                            aria-describedby={temErroEditarCampo ? editarErrosId : undefined}
                          />
                          {temErroEditarCampo && (
                            <div id={editarErrosId} className="anotacoes-field-errors">
                              {erroEditarValidacao && (
                                <p className="anotacoes-error" role="alert">{erroEditarValidacao}</p>
                              )}
                              {erroEditarCampos.length > 0 && (
                                <ul className="anotacoes-field-error-list">
                                  {erroEditarCampos.map((item, erroIndice) => (
                                    <li key={`${item.campo}-${erroIndice}`}>
                                      {item.campo}: {item.mensagem}
                                    </li>
                                  ))}
                                </ul>
                              )}
                            </div>
                          )}
                        </div>

                        {erroEditarGeral && (
                          <p className="anotacoes-error" role="alert">{erroEditarGeral}</p>
                        )}

                        <div className="anotacoes-item-actions">
                          <button
                            type="submit"
                            className="anotacoes-button anotacoes-button--primary"
                            disabled={itemEmVoo}
                            aria-label={`Salvar ${identificadorItem}`}
                          >
                            {itemEmVoo ? "Salvando…" : "Salvar"}
                          </button>
                          <button
                            type="button"
                            className="anotacoes-button"
                            disabled={itemEmVoo}
                            onClick={handleCancelarEdicao}
                            aria-label={`Cancelar edição da ${identificadorItem}`}
                          >
                            Cancelar
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <p className="anotacoes-content">{nota.conteudo}</p>

                        {erroItem && (
                          <p className="anotacoes-error" role="alert">{erroItem}</p>
                        )}

                        <div className="anotacoes-item-actions">
                          <button
                            type="button"
                            className="anotacoes-button"
                            disabled={itemEmVoo || edicaoEmVoo}
                            onClick={() => handleIniciarEdicao(nota)}
                            aria-label={`Editar ${identificadorItem}`}
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            className="anotacoes-button anotacoes-button--danger"
                            disabled={itemEmVoo}
                            onClick={() => void handleExcluir(nota)}
                            aria-label={`Excluir ${identificadorItem}`}
                          >
                            Excluir
                          </button>
                        </div>
                      </>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </>
      )}
    </div>
  );
}

export default function AnotacoesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const [rascunhoData, setRascunhoData] = useState<RascunhoData | null>(null);
  const modo = lerModo(searchParams);

  if (modo.modo === "invalido") {
    return (
      <section className="anotacoes-page" aria-labelledby="anotacoes-titulo">
        <header className="anotacoes-header">
          <p className="anotacoes-eyebrow">Diário privado</p>
          <h2 id="anotacoes-titulo" className="anotacoes-title">Anotações</h2>
        </header>

        <div className="anotacoes-state-box" role="alert">
          <p className="anotacoes-error">Link de anotações inválido.</p>
          <Link className="anotacoes-link-btn" to="/star-log">
            Ir para o Star Log
          </Link>
        </div>
      </section>
    );
  }

  if (modo.modo === "dia-atual") {
    return <DiaAtualRedirect navigate={navigate} />;
  }

  const ehSessao = modo.modo === "sessao";
  const dataUrl = modo.modo === "dia" ? modo.data : "";
  const valorData = rascunhoData !== null && rascunhoData.origemUrl === dataUrl
    ? rascunhoData.valor
    : dataUrl;

  const chaveAlvo = modo.modo === "sessao"
    ? `sessao:${modo.sessaoId}:${modo.dia}`
    : `dia:${modo.data}`;

  function handleAlterarData(novoValor: string) {
    setRascunhoData({ origemUrl: dataUrl, valor: novoValor });
    if (diaValido(novoValor)) {
      setSearchParams({ data: novoValor }, { replace: true });
    }
  }

  function handleSairData() {
    if (rascunhoData !== null) {
      setRascunhoData(null);
    }
  }

  return (
    <section className="anotacoes-page" aria-labelledby="anotacoes-titulo">
      <header className="anotacoes-header">
        <div className="anotacoes-header-top">
          <div>
            <p className="anotacoes-eyebrow">{ehSessao ? "Registro do ciclo" : "Diário privado"}</p>
            <h2 id="anotacoes-titulo" className="anotacoes-title">
              {ehSessao ? "Anotações do ciclo" : "Anotações do dia"}
            </h2>
            {modo.modo === "sessao" && (
              <p className="anotacoes-subtitle">{formatarDiaLocal(modo.dia)}</p>
            )}
          </div>

          {modo.modo === "dia" && (
            <div className="anotacoes-date-picker">
              <label htmlFor="anotacoes-data">Dia</label>
              <input
                id="anotacoes-data"
                type="date"
                value={valorData}
                onChange={(event) => handleAlterarData(event.target.value)}
                onBlur={handleSairData}
              />
            </div>
          )}
        </div>
      </header>

      <AnotacoesAlvo key={chaveAlvo} modo={modo} />
    </section>
  );
}
