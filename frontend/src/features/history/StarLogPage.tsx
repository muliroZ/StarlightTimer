import { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link } from "react-router";
import { ApiError } from "../../app/shared/api/client";
import EstadoVazio from "../../app/shared/ui/EstadoVazio";
import { listarHistorico } from "./historyApi";
import type { FiltroDatas, SessaoHistorico, TipoSessao } from "./historyApi";
import {
  acrescentarPagina,
  agruparPorDia,
  classificarSessao,
  filtroValido,
  formatarDiaLocal,
  resumoTempos,
} from "./starLog";
import type { CategoriaSessao } from "./starLog";
import "./star-log.css";

const ROTULO_TIPO: Record<TipoSessao, string> = {
  FOCUS: "Foco",
  SHORT_BREAK: "Pausa curta",
  LONG_BREAK: "Pausa longa",
};

function textoStatus(sessao: SessaoHistorico, categoria: CategoriaSessao): string {
  switch (categoria) {
    case "estrela":
      return "estrela · concluído";
    case "abandonada":
      return "abandonado · sem XP";
    case "descanso":
      return "descanso · concluído";
    case "em-andamento":
      return sessao.status === "PAUSED" ? "em andamento · pausado" : "em andamento";
  }
}

function IconeCategoria({ categoria }: { categoria: CategoriaSessao }) {
  switch (categoria) {
    case "estrela":
      return (
        <svg className="star-log-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="currentColor"
            d="M12 2.5 14.7 9.3 21.5 12l-6.8 2.7L12 21.5l-2.7-6.8L2.5 12l6.8-2.7Z"
          />
        </svg>
      );
    case "abandonada":
      return (
        <svg className="star-log-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="7.5" fill="none" stroke="currentColor" strokeWidth="1.75" strokeDasharray="3 3" />
          <path d="M8.5 8.5 15.5 15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        </svg>
      );
    case "descanso":
      return (
        <svg className="star-log-icon" viewBox="0 0 24 24" aria-hidden="true">
          <path
            fill="none"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M18.5 14.5A7 7 0 0 1 9.5 5.5a7.2 7.2 0 1 0 9 9Z"
          />
        </svg>
      );
    case "em-andamento":
      return (
        <svg className="star-log-icon" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="1.75" />
          <circle cx="12" cy="12" r="3" fill="currentColor" />
        </svg>
      );
  }
}

export default function StarLogPage() {
  const [rascunhoInicio, setRascunhoInicio] = useState("");
  const [rascunhoFim, setRascunhoFim] = useState("");
  const [filtroAplicado, setFiltroAplicado] = useState<FiltroDatas>({});
  const [erroFiltro, setErroFiltro] = useState("");
  const [sessoes, setSessoes] = useState<SessaoHistorico[]>([]);
  const [proximaPagina, setProximaPagina] = useState(false);
  const [paginaCarregada, setPaginaCarregada] = useState(-1);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const [paginaFalha, setPaginaFalha] = useState<number | null>(null);
  const activeControllerRef = useRef<AbortController | null>(null);

  function executarCarga(pagina: number, filtro: FiltroDatas, modo: "substituir" | "acrescentar") {
    activeControllerRef.current?.abort();
    const controller = new AbortController();
    activeControllerRef.current = controller;

    setCarregando(true);
    setErro("");
    setPaginaFalha(null);
    if (modo === "substituir") {
      setSessoes([]);
      setProximaPagina(false);
      setPaginaCarregada(-1);
    }

    void listarHistorico(pagina, filtro, controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || activeControllerRef.current !== controller) return;
        setSessoes((atuais) => (modo === "acrescentar" ? acrescentarPagina(atuais, dados.itens) : dados.itens));
        setProximaPagina(dados.proximaPagina);
        setPaginaCarregada(dados.pagina);
        setErro("");
        setPaginaFalha(null);
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || activeControllerRef.current !== controller) return;
        setErro(falha instanceof ApiError ? falha.message : "Não foi possível carregar o histórico.");
        setPaginaFalha(pagina);
        setCarregando(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    activeControllerRef.current = controller;

    void listarHistorico(0, {}, controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || activeControllerRef.current !== controller) return;
        setSessoes(dados.itens);
        setProximaPagina(dados.proximaPagina);
        setPaginaCarregada(dados.pagina);
        setErro("");
        setPaginaFalha(null);
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || activeControllerRef.current !== controller) return;
        setErro(falha instanceof ApiError ? falha.message : "Não foi possível carregar o histórico.");
        setPaginaFalha(0);
        setCarregando(false);
      });

    return () => {
      controller.abort();
      activeControllerRef.current?.abort();
      activeControllerRef.current = null;
    };
  }, []);

  function handleAplicar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const proximoFiltro: FiltroDatas = {};
    if (rascunhoInicio.trim()) proximoFiltro.dataInicio = rascunhoInicio.trim();
    if (rascunhoFim.trim()) proximoFiltro.dataFim = rascunhoFim.trim();

    if (!filtroValido(proximoFiltro)) {
      setErroFiltro("A data inicial não pode ser posterior à data final.");
      return;
    }

    setErroFiltro("");
    setFiltroAplicado(proximoFiltro);
    executarCarga(0, proximoFiltro, "substituir");
  }

  function handleLimpar() {
    setRascunhoInicio("");
    setRascunhoFim("");
    setErroFiltro("");
    setFiltroAplicado({});
    executarCarga(0, {}, "substituir");
  }

  function handleCarregarMais() {
    if (carregando || !proximaPagina) return;
    executarCarga(paginaCarregada + 1, filtroAplicado, "acrescentar");
  }

  function handleTentarNovamente() {
    const alvo = paginaFalha ?? (sessoes.length > 0 ? paginaCarregada + 1 : 0);
    executarCarga(alvo, filtroAplicado, alvo === 0 ? "substituir" : "acrescentar");
  }

  const grupos = agruparPorDia(sessoes);
  const temFiltroAtivo = Boolean(filtroAplicado.dataInicio || filtroAplicado.dataFim);

  return (
    <section className="star-log-page" aria-labelledby="star-log-titulo" aria-busy={carregando}>
      <header className="star-log-header">
        <p className="star-log-eyebrow">Histórico de sessões</p>
        <h2 id="star-log-titulo" className="star-log-title">Star Log</h2>
      </header>

      <form className="star-log-filter" onSubmit={handleAplicar} noValidate>
        <div className="star-log-filter-fields">
          <div className="star-log-field">
            <label htmlFor="star-log-data-inicio">De</label>
            <input
              id="star-log-data-inicio"
              type="date"
              value={rascunhoInicio}
              onChange={(event) => {
                setRascunhoInicio(event.target.value);
                if (erroFiltro) setErroFiltro("");
              }}
              aria-invalid={erroFiltro ? "true" : undefined}
            />
          </div>

          <div className="star-log-field">
            <label htmlFor="star-log-data-fim">Até</label>
            <input
              id="star-log-data-fim"
              type="date"
              value={rascunhoFim}
              onChange={(event) => {
                setRascunhoFim(event.target.value);
                if (erroFiltro) setErroFiltro("");
              }}
              aria-invalid={erroFiltro ? "true" : undefined}
            />
          </div>

          <div className="star-log-filter-actions">
            <button className="star-log-button star-log-button--primary" type="submit" disabled={carregando}>
              Aplicar
            </button>
            <button className="star-log-button" type="button" onClick={handleLimpar} disabled={carregando}>
              Limpar
            </button>
          </div>
        </div>

        {erroFiltro && (
          <p className="star-log-error" role="alert">
            {erroFiltro}
          </p>
        )}
      </form>

      {carregando && grupos.length === 0 && (
        <p className="star-log-status" role="status">Carregando histórico…</p>
      )}

      {!carregando && !erro && grupos.length === 0 && (
        temFiltroAtivo ? (
          <EstadoVazio
            titulo="Nenhum ciclo neste período"
            acao={{ onClick: handleLimpar, rotulo: "Limpar filtro" }}
          >
            Tente outro intervalo de datas.
          </EstadoVazio>
        ) : (
          <EstadoVazio
            titulo="Seu Star Log está vazio"
            acao={{ para: "/", rotulo: "Ir para o Timer" }}
          >
            Cada ciclo que você acender aparece aqui, agrupado por dia. Conclua o primeiro foco para forjar a First Light.
          </EstadoVazio>
        )
      )}

      {grupos.length > 0 && (
        <div className="star-log-groups">
          {grupos.map((grupo) => (
            <section className="star-log-day" key={grupo.diaLocal} aria-labelledby={`star-log-dia-${grupo.diaLocal}`}>
              <div className="star-log-day-header">
                <h2 id={`star-log-dia-${grupo.diaLocal}`} className="star-log-day-heading">
                  {formatarDiaLocal(grupo.diaLocal)}
                </h2>
                <Link
                  className="star-log-notes-link"
                  to={`/anotacoes?data=${encodeURIComponent(grupo.diaLocal)}`}
                  aria-label={`Notas do dia ${formatarDiaLocal(grupo.diaLocal)}`}
                >
                  Notas do dia
                </Link>
              </div>
              <ol className="star-log-list">
                {grupo.sessoes.map((sessao) => {
                  const categoria = classificarSessao(sessao);
                  return (
                    <li className={`star-log-item star-log-item--${categoria}`} key={sessao.id}>
                      <span className="star-log-marker" aria-hidden="true">
                        <IconeCategoria categoria={categoria} />
                      </span>
                      <div className="star-log-item-body">
                        <div className="star-log-item-top">
                          <span className="star-log-type">{ROTULO_TIPO[sessao.tipo]}</span>
                          <span className="star-log-badge">{textoStatus(sessao, categoria)}</span>
                        </div>
                        <p className="star-log-metrics">{resumoTempos(sessao)}</p>
                      </div>
                      {sessao.status === "COMPLETED" && (
                        <Link
                          className="star-log-notes-link"
                          to={`/anotacoes?sessaoId=${encodeURIComponent(sessao.id)}&dia=${encodeURIComponent(sessao.diaLocal)}`}
                        >
                          Anotações
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      )}

      {erro && (
        <div className="star-log-error-box" role="alert">
          <p className="star-log-error">{erro}</p>
          <button className="star-log-button" type="button" onClick={handleTentarNovamente} disabled={carregando}>
            Tentar de novo
          </button>
        </div>
      )}

      {proximaPagina && !erro && (
        <div className="star-log-pagination">
          <button
            className="star-log-button star-log-load-more"
            type="button"
            onClick={handleCarregarMais}
            disabled={carregando}
          >
            {carregando ? "Carregando…" : "Carregar mais"}
          </button>
        </div>
      )}
    </section>
  );
}
