import { useEffect, useMemo, useRef, useState } from "react";
import { ApiError } from "../../app/shared/api/client";
import EstadoVazio from "../../app/shared/ui/EstadoVazio";
import { usePerfil } from "../profile/perfilStore";
import { assetProgressaoSeguro, formatarDataDesbloqueio, formatarNumero } from "../profile/profile";
import ConstelacaoArte from "./ConstelacaoArte";
import { montarVisoes, resumoPrimeiraMeta, textoPrimeiraMeta } from "./constelacoes";
import type { VisaoConstelacao } from "./constelacoes";
import { buscarConstelacoes } from "./constellationsApi";
import type { ProgressaoConstelacoes } from "./constellationsApi";
import "./constelacoes.css";

function ConstelacaoCard({ visao, fusoHorario }: { visao: VisaoConstelacao; fusoHorario?: string }) {
  const { constelacao, estrelas, insignias, conjunto, pontosAcesos, perfeita, primeiraMeta } = visao;
  const porcentagemEstrelas = Math.round(estrelas.fracao * 100);
  const porcentagemInsignias = Math.round(insignias.fracao * 100);

  const classesCard = [
    "constelacao-card",
    constelacao.desbloqueada ? "constelacao-card--desbloqueada" : "constelacao-card--bloqueada",
    primeiraMeta ? "constelacao-card--primeira-meta" : "",
    perfeita ? "constelacao-card--perfeita" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const seloEstado = constelacao.desbloqueada
    ? constelacao.desbloqueadoEm
      ? `Desbloqueada em ${formatarDataDesbloqueio(constelacao.desbloqueadoEm, fusoHorario)}`
      : "Desbloqueada"
    : "Bloqueada";

  return (
    <li className={classesCard}>
      <ConstelacaoArte
        assetSvg={constelacao.assetSvg}
        pontosAcesos={pontosAcesos}
        desbloqueada={constelacao.desbloqueada}
        perfeita={perfeita}
      />

      <div className="constelacao-card__body">
        <div className="constelacao-card__selos">
          {primeiraMeta && (
            <span className="constelacao-selo constelacao-selo--primeira-meta">Primeira meta</span>
          )}
          <span
            className={`constelacao-selo ${
              constelacao.desbloqueada ? "constelacao-selo--desbloqueada" : "constelacao-selo--bloqueada"
            }`}
          >
            {seloEstado}
          </span>
          {perfeita && (
            <span className="constelacao-selo constelacao-selo--perfeita">Constelação perfeita</span>
          )}
        </div>

        <h3 className="constelacao-card__title">{constelacao.nome}</h3>

        {primeiraMeta && (
          <p className="constelacao-card__meta-note">
            Comece por aqui: esta é a primeira meta do seu mapa de constelações.
          </p>
        )}

        {constelacao.descricao && (
          <p className="constelacao-card__desc">{constelacao.descricao}</p>
        )}

        <div className="constelacao-requisitos">
          <div className={`constelacao-req${estrelas.cumprido ? " constelacao-req--cumprido" : ""}`}>
            <div className="constelacao-req__header">
              <span className="constelacao-req__label">Estrelas</span>
              <span className="constelacao-req__value">
                {formatarNumero(estrelas.atual)} / {formatarNumero(estrelas.alvo)}
              </span>
            </div>
            <div
              className="constelacao-req__bar"
              role="progressbar"
              aria-label={`Estrelas de ${constelacao.nome}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={porcentagemEstrelas}
            >
              <div
                className="constelacao-req__fill constelacao-req__fill--estrelas"
                style={{ inlineSize: `${porcentagemEstrelas}%` }}
              />
            </div>
          </div>

          <div className={`constelacao-req${insignias.cumprido ? " constelacao-req--cumprido" : ""}`}>
            <div className="constelacao-req__header">
              <span className="constelacao-req__label">Insígnias</span>
              <span className="constelacao-req__value">
                {formatarNumero(insignias.atual)} / {formatarNumero(insignias.alvo)}
              </span>
            </div>
            <div
              className="constelacao-req__bar"
              role="progressbar"
              aria-label={`Insígnias de ${constelacao.nome}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={porcentagemInsignias}
            >
              <div
                className="constelacao-req__fill constelacao-req__fill--insignias"
                style={{ inlineSize: `${porcentagemInsignias}%` }}
              />
            </div>
          </div>
        </div>

        <div className="constelacao-conjunto">
          <p className="constelacao-conjunto__label">Insígnias do conjunto</p>
          <ul className="constelacao-conjunto__list">
            {conjunto.map((insignia) => {
              const iconeSeguro = assetProgressaoSeguro(insignia.icone);
              return (
                <li
                  key={insignia.codigo}
                  className={`constelacao-insignia ${
                    insignia.desbloqueada ? "constelacao-insignia--acesa" : "constelacao-insignia--apagada"
                  }`}
                >
                  <span className="constelacao-insignia__icon" aria-hidden="true">
                    {iconeSeguro ? (
                      <img className="constelacao-insignia__img" src={iconeSeguro} alt="" />
                    ) : (
                      <span className="constelacao-insignia__placeholder">✦</span>
                    )}
                  </span>
                  <span className="constelacao-insignia__name">{insignia.nome}</span>
                  <span className="constelacao-insignia__estado">
                    {insignia.desbloqueada ? "Acesa" : "Apagada"}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </li>
  );
}

export default function ConstelacoesPage() {
  const perfilState = usePerfil();
  const [progressao, setProgressao] = useState<ProgressaoConstelacoes | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  function executarCarga() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setCarregando(true);
    setErro("");

    void buscarConstelacoes(controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setProgressao(dados);
        setErro("");
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setErro(
          falha instanceof ApiError ? falha.message : "Não foi possível carregar as constelações.",
        );
        setCarregando(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;

    void buscarConstelacoes(controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setProgressao(dados);
        setErro("");
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setErro(
          falha instanceof ApiError ? falha.message : "Não foi possível carregar as constelações.",
        );
        setCarregando(false);
      });

    return () => {
      controller.abort();
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  const visoes = useMemo(
    () => (progressao ? montarVisoes(progressao) : []),
    [progressao],
  );
  const desbloqueadas = useMemo(
    () => visoes.filter((item) => item.constelacao.desbloqueada).length,
    [visoes],
  );
  const primeiraMeta = useMemo(
    () => resumoPrimeiraMeta(visoes),
    [visoes],
  );
  const fusoHorario = perfilState.perfil?.fusoHorario;

  return (
    <section
      className="constelacoes-page"
      aria-labelledby="constelacoes-titulo"
      aria-busy={carregando}
    >
      <header className="constelacoes-page__header">
        <div>
          <p className="constelacoes-eyebrow">Mapa estelar</p>
          <h2 id="constelacoes-titulo" className="constelacoes-page__title">
            Constelações
          </h2>
        </div>
        {progressao !== null && (
          <span className="constelacoes-page__counter">
            {desbloqueadas} / {visoes.length} desbloqueadas
          </span>
        )}
      </header>

      {carregando && progressao === null && (
        <p className="constelacoes-status" role="status">
          Carregando constelações…
        </p>
      )}

      {!carregando && erro && progressao === null && (
        <div className="constelacoes-error-box" role="alert">
          <p className="constelacoes-error">{erro}</p>
          <button
            type="button"
            className="constelacoes-button constelacoes-button--primary"
            onClick={executarCarga}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {!carregando && !erro && progressao !== null && visoes.length === 0 && (
        <p className="constelacoes-empty" role="status">
          Nenhuma constelação disponível no momento.
        </p>
      )}

      {progressao !== null && progressao.estrelasForjadas === 0 && primeiraMeta !== null && (
        <EstadoVazio
          titulo="Seu céu ainda está escuro"
          acao={{ para: "/", rotulo: "Ir para o Timer" }}
        >
          {textoPrimeiraMeta(primeiraMeta)}
        </EstadoVazio>
      )}

      {visoes.length > 0 && (
        <ul className="constelacoes-grid">
          {visoes.map((visao) => (
            <ConstelacaoCard
              key={visao.constelacao.codigo}
              visao={visao}
              fusoHorario={fusoHorario}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
