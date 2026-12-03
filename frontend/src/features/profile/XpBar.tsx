import { formatarNumero } from "./profile";
import type { EstadoXp } from "./profile";

type XpBarProps = {
  nivel: number;
  xp: EstadoXp;
};

export default function XpBar({ nivel, xp }: XpBarProps) {
  const porcentagem = xp.teto ? 100 : Math.round(xp.fracao * 100);
  const valorMaximo = xp.teto ? 100 : (xp.total > 0 ? xp.total : 100);
  const valorAtual = xp.teto ? 100 : (xp.total > 0 ? Math.min(xp.atual, xp.total) : 0);
  const ariaLabel = xp.teto
    ? "Nível máximo"
    : `Progresso de XP para o nível ${xp.proximoNivel}`;

  return (
    <div className="xp-bar">
      <div className="xp-bar__header">
        <span className="xp-bar__level">Nível {nivel}</span>
        {xp.teto ? (
          <span className="xp-bar__meta">Nível máximo · {formatarNumero(xp.xpTotal)} XP</span>
        ) : (
          <span className="xp-bar__meta">
            {formatarNumero(xp.atual)} / {formatarNumero(xp.total)} XP
          </span>
        )}
      </div>

      <div
        className="xp-bar__track"
        role="progressbar"
        aria-label={ariaLabel}
        aria-valuemin={0}
        aria-valuemax={valorMaximo}
        aria-valuenow={valorAtual}
      >
        <div
          className={`xp-bar__fill${xp.teto ? " xp-bar__fill--max" : ""}`}
          style={{ inlineSize: `${porcentagem}%` }}
        />
      </div>

      {!xp.teto && (
        <p className="xp-bar__hint">
          Faltam {formatarNumero(xp.faltam)} XP para o nível {xp.proximoNivel}
        </p>
      )}
    </div>
  );
}
