import EstadoVazio from "../../app/shared/ui/EstadoVazio";
import type { Ref } from "react";
import Avatar from "./Avatar";
import XpBar from "./XpBar";
import {
  assetProgressaoSeguro,
  estadoXp,
  formatarNumero,
  formatarOrbit,
  formatarTempoOrbit,
} from "./profile";
import type { Perfil, Progressao } from "./profileApi";

type ProfileHeroProps = {
  perfil: Perfil;
  progressao: Progressao;
  editando: boolean;
  botaoEditar: Ref<HTMLButtonElement>;
  onEditar: () => void;
};

function StatTile({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="profile-stat-tile">
      <span className="profile-stat-tile__label">{rotulo}</span>
      <strong className="profile-stat-tile__value">{valor}</strong>
    </div>
  );
}

export default function ProfileHero({ perfil, progressao, editando, botaoEditar, onEditar }: ProfileHeroProps) {
  const xp = estadoXp(progressao);
  const imagemPatente = assetProgressaoSeguro(progressao.patente.imagemTitulo);
  const bioVisivel = perfil.bio?.trim() ?? "";
  const primeiroDia = progressao.estrelasForjadas === 0;

  return (
    <section className="profile-hero" aria-labelledby="profile-nome-titulo">
      <div className="profile-hero__top">
        <div className="profile-hero__identity">
          <Avatar nome={perfil.nomeExibido} avatar={perfil.avatar} tamanho="lg" />
          <div className="profile-hero__details">
            <div className="profile-hero__heading-row">
              <h2 id="profile-nome-titulo" className="profile-hero__name">
                {perfil.nomeExibido}
              </h2>
              <span className="profile-rank-chip">
                {imagemPatente ? (
                  <img className="profile-rank-chip__img" src={imagemPatente} alt="" />
                ) : (
                  <span className="profile-rank-chip__placeholder" aria-hidden="true">★</span>
                )}
                <span>{progressao.patente.nome}</span>
              </span>
            </div>

            {bioVisivel ? (
              <p className="profile-hero__bio">{bioVisivel}</p>
            ) : (
              <p className="profile-hero__bio profile-hero__bio--empty">
                Sem bio definida ainda.
              </p>
            )}
          </div>
        </div>

        {!editando && (
          <button
            type="button"
            ref={botaoEditar}
            className="profile-button profile-button--primary"
            onClick={onEditar}
          >
            Editar perfil
          </button>
        )}
      </div>

      <XpBar nivel={progressao.nivel} xp={xp} />

      {primeiroDia ? (
        <EstadoVazio
          titulo="Primeira missão: forjar a First Light"
          acao={{ para: "/", rotulo: "Ir para o Timer" }}
        >
          Conclua um ciclo de foco no Timer. Sua primeira estrela rende XP extra e acende o primeiro ponto da The First Firmament.
        </EstadoVazio>
      ) : (
        <div className="profile-stats">
          <StatTile
            rotulo="Estrelas forjadas"
            valor={formatarNumero(progressao.estrelasForjadas)}
          />
          <StatTile
            rotulo="Tempo em orbit"
            valor={formatarTempoOrbit(progressao.segundosEmOrbit)}
          />
          <StatTile
            rotulo="Orbit atual"
            valor={formatarOrbit(progressao.orbitAtual)}
          />
        </div>
      )}
    </section>
  );
}
