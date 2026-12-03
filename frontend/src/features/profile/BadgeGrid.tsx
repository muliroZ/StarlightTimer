import {
  assetProgressaoSeguro,
  formatarDataDesbloqueio,
  fracaoInsignia,
  rotuloProgressoInsignia,
} from "./profile";
import type { InsigniaProgresso } from "./profileApi";

type BadgeGridProps = {
  insignias: InsigniaProgresso[];
  fusoHorario?: string;
};

function BadgeMedal({ insignia, fusoHorario }: { insignia: InsigniaProgresso; fusoHorario?: string }) {
  const iconeSeguro = assetProgressaoSeguro(insignia.icone);
  const fracao = fracaoInsignia(insignia);
  const porcentagem = Math.round(fracao * 100);

  return (
    <li className={`badge-medal${insignia.desbloqueada ? " badge-medal--unlocked" : " badge-medal--locked"}`}>
      <div className="badge-medal__icon-wrap" aria-hidden="true">
        {iconeSeguro ? (
          <img className="badge-medal__img" src={iconeSeguro} alt="" />
        ) : (
          <span className="badge-medal__placeholder">✦</span>
        )}
      </div>

      <div className="badge-medal__body">
        <h4 className="badge-medal__title">{insignia.nome}</h4>
        {insignia.descricao && (
          <p className="badge-medal__desc">{insignia.descricao}</p>
        )}

        {insignia.desbloqueada ? (
          <p className="badge-medal__date">
            {insignia.desbloqueadoEm
              ? `Desbloqueada em ${formatarDataDesbloqueio(insignia.desbloqueadoEm, fusoHorario)}`
              : "Desbloqueada"}
          </p>
        ) : (
          <div className="badge-medal__progress">
            <div
              className="badge-medal__bar"
              role="progressbar"
              aria-label={`Progresso de ${insignia.nome}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={porcentagem}
            >
              <div
                className="badge-medal__bar-fill"
                style={{ inlineSize: `${porcentagem}%` }}
              />
            </div>
            <span className="badge-medal__count">{rotuloProgressoInsignia(insignia)}</span>
          </div>
        )}
      </div>
    </li>
  );
}

export default function BadgeGrid({ insignias, fusoHorario }: BadgeGridProps) {
  const total = insignias.length;
  const desbloqueadas = insignias.filter((item) => item.desbloqueada).length;

  return (
    <section className="badge-section" aria-labelledby="profile-badges-titulo">
      <header className="badge-section__header">
        <div>
          <p className="profile-eyebrow">Conquistas</p>
          <h3 id="profile-badges-titulo" className="badge-section__title">
            Insígnias
          </h3>
        </div>
        <span className="badge-section__counter">
          {desbloqueadas} / {total} desbloqueadas
        </span>
      </header>

      {total === 0 ? (
        <p className="profile-empty" role="status">
          Nenhuma insígnia disponível no momento.
        </p>
      ) : (
        <ul className="badge-grid">
          {insignias.map((insignia) => (
            <BadgeMedal
              key={insignia.codigo}
              insignia={insignia}
              fusoHorario={fusoHorario}
            />
          ))}
        </ul>
      )}
    </section>
  );
}
