import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { ApiError } from "../../app/shared/api/client";
import Avatar from "../profile/Avatar";
import {
  assetProgressaoSeguro,
  formatarNumero,
  formatarOrbit,
  formatarTempoOrbit,
} from "../profile/profile";
import {
  mensagemErroSocial,
  normalizarCodigo,
  paraPerfilAmigoVista,
} from "./amigos";
import type { PerfilAmigoVista } from "./amigos";
import { buscarPerfilAmigo } from "./friendsApi";
import "./amigos.css";

function PerfilIndisponivel() {
  return (
    <div className="amigos-page">
      <header className="amigos-page__header">
        <Link className="amigos-back-link" to="/amigos">
          Voltar para Amigos
        </Link>
        <p className="amigos-eyebrow">Perfil de amigo</p>
        <h2 className="amigos-page__title">Perfil indisponível</h2>
      </header>
      <div className="amigos-card" role="status">
        <p className="amigos-hint">
          Este perfil não está disponível para visualização.
        </p>
        <div className="amigos-item__actions">
          <Link className="amigos-link-btn amigos-button--primary" to="/amigos">
            Voltar para Amigos
          </Link>
        </div>
      </div>
    </div>
  );
}

function PerfilAmigoConteudo({ amigoId }: { amigoId: string }) {
  const [perfil, setPerfil] = useState<PerfilAmigoVista | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [indisponivel, setIndisponivel] = useState(false);
  const [erro, setErro] = useState("");
  const controllerRef = useRef<AbortController | null>(null);

  function carregarPerfilAmigo() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setCarregando(true);
    setIndisponivel(false);
    setErro("");

    void buscarPerfilAmigo(amigoId, controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setPerfil(paraPerfilAmigoVista(dados));
        setIndisponivel(false);
        setErro("");
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        if (falha instanceof ApiError && falha.status === 404) {
          setPerfil(null);
          setIndisponivel(true);
          setErro("");
        } else {
          setErro(mensagemErroSocial(falha, "perfil"));
        }
        setCarregando(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;

    void buscarPerfilAmigo(amigoId, controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setPerfil(paraPerfilAmigoVista(dados));
        setIndisponivel(false);
        setErro("");
        setCarregando(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        if (falha instanceof ApiError && falha.status === 404) {
          setPerfil(null);
          setIndisponivel(true);
          setErro("");
        } else {
          setErro(mensagemErroSocial(falha, "perfil"));
        }
        setCarregando(false);
      });

    return () => {
      controller.abort();
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, [amigoId]);

  if (!carregando && indisponivel) {
    return <PerfilIndisponivel />;
  }

  const patenteAsset = perfil ? assetProgressaoSeguro(perfil.patente.imagemTitulo) : null;

  return (
    <div className="amigos-page" aria-busy={carregando}>
      <header className="amigos-page__header">
        <Link className="amigos-back-link" to="/amigos">
          Voltar para Amigos
        </Link>
        <p className="amigos-eyebrow">Perfil de amigo</p>
        <h2 className="amigos-page__title">
          {perfil ? perfil.nomeExibido : "Carregando perfil"}
        </h2>
      </header>

      {carregando && (
        <p className="amigos-status" role="status">
          Carregando perfil do amigo…
        </p>
      )}

      {!carregando && erro && (
        <div className="amigos-error-box" role="alert">
          <p className="amigos-error">{erro}</p>
          <div className="amigos-item__actions">
            <button
              type="button"
              className="amigos-button amigos-button--primary"
              onClick={carregarPerfilAmigo}
            >
              Tentar novamente
            </button>
            <Link className="amigos-link-btn" to="/amigos">
              Voltar para Amigos
            </Link>
          </div>
        </div>
      )}

      {!carregando && perfil !== null && (
        <>
          <section className="amigo-hero" aria-labelledby="amigo-resumo-titulo">
            <h3 id="amigo-resumo-titulo" className="amigos-sr-only">
              Resumo de {perfil.nomeExibido}
            </h3>

            <div className="amigo-hero__identity">
              <Avatar nome={perfil.nomeExibido} avatar={perfil.avatar} tamanho="lg" />
              <div className="amigo-hero__details">
                <div className="amigo-hero__heading-row">
                  <span className="amigo-level-chip">Nível {perfil.nivel}</span>
                  <span className="amigo-rank-chip">
                    {patenteAsset ? (
                      <img className="amigo-rank-chip__img" src={patenteAsset} alt="" />
                    ) : (
                      <span className="amigo-rank-chip__placeholder" aria-hidden="true">
                        ★
                      </span>
                    )}
                    <span>{perfil.patente.nome}</span>
                  </span>
                </div>
                <p
                  className={
                    perfil.bio && perfil.bio.trim()
                      ? "amigo-hero__bio"
                      : "amigo-hero__bio amigo-hero__bio--empty"
                  }
                >
                  {perfil.bio && perfil.bio.trim() ? perfil.bio : "Sem bio."}
                </p>
              </div>
            </div>

            <div className="amigo-stats">
              <div className="amigo-stat-tile">
                <span className="amigo-stat-tile__label">XP total</span>
                <strong className="amigo-stat-tile__value">
                  {formatarNumero(perfil.xpTotal)}
                </strong>
              </div>
              <div className="amigo-stat-tile">
                <span className="amigo-stat-tile__label">Estrelas forjadas</span>
                <strong className="amigo-stat-tile__value">
                  {formatarNumero(perfil.estrelasForjadas)}
                </strong>
              </div>
              <div className="amigo-stat-tile">
                <span className="amigo-stat-tile__label">Tempo em órbita</span>
                <strong className="amigo-stat-tile__value">
                  {formatarTempoOrbit(perfil.segundosEmOrbit)}
                </strong>
              </div>
              <div className="amigo-stat-tile">
                <span className="amigo-stat-tile__label">Orbit atual</span>
                <strong className="amigo-stat-tile__value">
                  {formatarOrbit(perfil.orbitAtual)}
                </strong>
              </div>
            </div>
          </section>

          <section className="amigos-section" aria-labelledby="amigo-insignias-titulo">
            <div className="amigos-section__header">
              <h3 id="amigo-insignias-titulo" className="amigos-section__title">
                Insígnias desbloqueadas
              </h3>
              <span className="amigos-counter">{perfil.insignias.length}</span>
            </div>

            {perfil.insignias.length === 0 ? (
              <p className="amigos-empty">Nenhuma insígnia desbloqueada ainda.</p>
            ) : (
              <ul className="amigo-badges-grid">
                {perfil.insignias.map((insignia) => {
                  const iconeSeguro = assetProgressaoSeguro(insignia.icone);
                  return (
                    <li key={insignia.codigo} className="amigo-badge-card">
                      <span className="amigo-badge-card__icon" aria-hidden="true">
                        {iconeSeguro ? (
                          <img className="amigo-badge-card__img" src={iconeSeguro} alt="" />
                        ) : (
                          <span className="amigo-badge-card__placeholder">★</span>
                        )}
                      </span>
                      <div className="amigo-badge-card__body">
                        <h4 className="amigo-badge-card__title">{insignia.nome}</h4>
                        {insignia.descricao && (
                          <p className="amigo-badge-card__desc">{insignia.descricao}</p>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="amigos-section" aria-labelledby="amigo-constelacoes-titulo">
            <div className="amigos-section__header">
              <h3 id="amigo-constelacoes-titulo" className="amigos-section__title">
                Constelações desbloqueadas
              </h3>
              <span className="amigos-counter">{perfil.constelacoes.length}</span>
            </div>

            {perfil.constelacoes.length === 0 ? (
              <p className="amigos-empty">Nenhuma constelação desbloqueada ainda.</p>
            ) : (
              <ul className="amigo-constelacoes-grid">
                {perfil.constelacoes.map((constelacao) => {
                  const arteSegura = assetProgressaoSeguro(constelacao.assetSvg);
                  return (
                    <li
                      key={constelacao.codigo}
                      className={
                        constelacao.perfeita
                          ? "amigo-constelacao-card amigo-constelacao-card--perfeita"
                          : "amigo-constelacao-card"
                      }
                    >
                      <span className="amigo-constelacao-card__art" aria-hidden="true">
                        {arteSegura ? (
                          <img className="amigo-constelacao-card__img" src={arteSegura} alt="" />
                        ) : (
                          <span className="amigo-constelacao-card__placeholder">✦</span>
                        )}
                      </span>
                      <div className="amigo-constelacao-card__body">
                        <div className="amigo-constelacao-card__top">
                          <h4 className="amigo-constelacao-card__title">{constelacao.nome}</h4>
                          {constelacao.perfeita && (
                            <span className="amigo-constelacao-selo">Perfeita</span>
                          )}
                        </div>
                        <p className="amigo-constelacao-card__meta">
                          {constelacao.insignias}/{constelacao.insigniasAlvo} insígnias
                        </p>
                      </div>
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

export default function PerfilAmigoPage() {
  const { id } = useParams();
  const idNormalizado = id ? normalizarCodigo(id) : null;

  if (idNormalizado === null) {
    return <PerfilIndisponivel />;
  }

  return <PerfilAmigoConteudo key={idNormalizado} amigoId={idNormalizado} />;
}
