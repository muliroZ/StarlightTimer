import { Link } from "react-router";
import { formatRemaining } from "./deriveStage";
import StellarTimer from "./StellarTimer";
import TonightPanel from "./TonightPanel";
import type { Recompensa, TipoSessao } from "./sessionApi";
import {
  LIMITE_PAUSA_SEGUNDOS,
  modoDoTimer,
  segundosDecorridos,
  segundosDePausaAcumulados,
} from "./timerClock";
import { useActiveSession } from "./useActiveSession";
import type { EstadoSessao } from "./useActiveSession";
import "./timer-page.css";

function formatarMinutos(segundos: number): number {
  return Math.max(1, Math.round(segundos / 60));
}

function formatarCodigo(codigo: string): string {
  return codigo
    .replace(/^BADGE_/, "")
    .split("_")
    .filter(Boolean)
    .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase())
    .join(" ");
}

function ModePill({ texto }: { texto: string }) {
  return <span className="timer-mode-pill">{texto}</span>;
}

function AvisoRecompensa({
  sessaoId,
  diaLocal,
  tipoSessao,
  recompensa,
  onContinuar,
}: {
  sessaoId: string;
  diaLocal: string;
  tipoSessao: TipoSessao;
  recompensa: Recompensa | null;
  onContinuar: () => void;
}) {
  const ehDescanso = tipoSessao !== "FOCUS";
  const mostrarXp = recompensa !== null && (!ehDescanso || recompensa.xpGanho > 0);
  const mostrarNivel = recompensa !== null && recompensa.subiuDeNivel;
  const insignias = recompensa?.novasInsignias ?? [];
  const constelacoes = recompensa?.novasConstelacoes ?? [];

  return (
    <div className="timer-reward" role="status">
      <h2 className="timer-reward__title">
        {ehDescanso ? "Descanso concluído" : "Ciclo concluído"}
      </h2>

      {mostrarXp && (
        <p className="timer-reward__xp">+{recompensa.xpGanho} XP</p>
      )}

      {mostrarNivel && (
        <p className="timer-reward__level">Novo nível alcançado: {recompensa.novoNivel}</p>
      )}

      {insignias.length > 0 && (
        <div className="timer-reward__group">
          <span className="timer-reward__label">Insígnias desbloqueadas</span>
          <ul className="timer-reward__list">
            {insignias.map((codigo) => (
              <li key={codigo}>{formatarCodigo(codigo)}</li>
            ))}
          </ul>
        </div>
      )}

      {constelacoes.length > 0 && (
        <div className="timer-reward__group">
          <span className="timer-reward__label">Constelações desbloqueadas</span>
          <ul className="timer-reward__list">
            {constelacoes.map((codigo) => (
              <li key={codigo}>{formatarCodigo(codigo)}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="timer-reward__actions">
        <button type="button" className="timer-btn timer-btn--primary" onClick={onContinuar}>
          Continuar
        </button>
        <Link
          className="timer-reward__link"
          to={`/anotacoes?sessaoId=${encodeURIComponent(sessaoId)}&dia=${encodeURIComponent(diaLocal)}`}
        >
          Anotar este ciclo
        </Link>
      </div>
    </div>
  );
}

function TimerControls({
  estado,
  emVoo,
  onIniciarFoco,
  onIniciarDescanso,
  onPausar,
  onRetomar,
  onResetar,
}: {
  estado: EstadoSessao;
  emVoo: boolean;
  onIniciarFoco: () => void;
  onIniciarDescanso: () => void;
  onPausar: () => void;
  onRetomar: () => void;
  onResetar: () => void;
}) {
  if (estado.tipo === "ocioso") {
    return (
      <div className="timer-controls">
        <button
          type="button"
          className="timer-btn timer-btn--primary"
          disabled={emVoo}
          onClick={onIniciarFoco}
        >
          Ignite
        </button>
        <button
          type="button"
          className="timer-btn"
          disabled={emVoo}
          onClick={onIniciarDescanso}
        >
          Break
        </button>
      </div>
    );
  }

  if (estado.tipo !== "ativo") return null;

  const { sessao } = estado.ancora;
  const ehFoco = sessao.tipo === "FOCUS";

  if (!ehFoco) {
    return (
      <div className="timer-controls">
        <button
          type="button"
          className="timer-btn timer-btn--danger"
          disabled={emVoo}
          onClick={onResetar}
        >
          Skip
        </button>
      </div>
    );
  }

  return (
    <div className="timer-controls">
      {sessao.status === "RUNNING" ? (
        <button
          type="button"
          className="timer-btn timer-btn--primary"
          disabled={emVoo}
          onClick={onPausar}
        >
          Pause
        </button>
      ) : (
        <button
          type="button"
          className="timer-btn timer-btn--primary"
          disabled={emVoo}
          onClick={onRetomar}
        >
          Resume
        </button>
      )}
      <button
        type="button"
        className="timer-btn timer-btn--danger"
        disabled={emVoo}
        onClick={onResetar}
      >
        Reset
      </button>
    </div>
  );
}

export default function TimerPage() {
  const {
    estado,
    agoraMs,
    configuracoes,
    emVoo,
    aviso,
    versaoResumo,
    iniciarFoco,
    iniciarDescanso,
    pausar,
    retomar,
    resetar,
    continuar,
    tentarNovamente,
  } = useActiveSession();

  const confirmarReset = () => {
    const ehDescanso = estado.tipo === "ativo" && estado.ancora.sessao.tipo !== "FOCUS";
    const pergunta = ehDescanso
      ? "Pular este descanso agora?"
      : "Encerrar este ciclo agora? O progresso atual será perdido e não contará XP.";
    if (window.confirm(pergunta)) {
      void resetar();
    }
  };

  let textoPill = `focus cycle · ${formatarMinutos(configuracoes.focoEmSegundos)} min`;
  let elapsedSeconds = 0;
  let totalSeconds = configuracoes.focoEmSegundos;
  let mode: "focus" | "break" = "focus";
  let pausaRestante: string | null = null;
  let pausaExcedida = false;

  if (estado.tipo === "ativo") {
    const { sessao } = estado.ancora;
    const minutos = formatarMinutos(sessao.duracaoPlanejada);
    textoPill = sessao.tipo === "FOCUS"
      ? `focus cycle · ${minutos} min`
      : `short break · ${minutos} min`;
    elapsedSeconds = segundosDecorridos(estado.ancora, agoraMs);
    totalSeconds = sessao.duracaoPlanejada;
    mode = modoDoTimer(sessao.tipo);

    if (sessao.status === "PAUSED") {
      const pausaAcumulada = segundosDePausaAcumulados(estado.ancora, agoraMs);
      pausaRestante = formatRemaining(pausaAcumulada, LIMITE_PAUSA_SEGUNDOS);
      pausaExcedida = pausaAcumulada > LIMITE_PAUSA_SEGUNDOS;
    }
  } else if (estado.tipo === "finalizando") {
    const { sessao } = estado.ancora;
    const minutos = formatarMinutos(sessao.duracaoPlanejada);
    textoPill = sessao.tipo === "FOCUS"
      ? `focus cycle · ${minutos} min`
      : `short break · ${minutos} min`;
    elapsedSeconds = sessao.duracaoPlanejada;
    totalSeconds = sessao.duracaoPlanejada;
    mode = modoDoTimer(sessao.tipo);
  } else if (estado.tipo === "concluido") {
    textoPill = estado.tipoSessao === "FOCUS" ? "focus cycle" : "short break";
    totalSeconds = estado.tipoSessao === "FOCUS"
      ? configuracoes.focoEmSegundos
      : configuracoes.pausaEmSegundos;
    elapsedSeconds = totalSeconds;
    mode = modoDoTimer(estado.tipoSessao);
  }

  return (
    <div className="timer-page">
      <section className="timer-panel" aria-label="Temporizador">
        {estado.tipo === "carregando" && (
          <p className="timer-status" role="status">Carregando…</p>
        )}

        {estado.tipo === "erro" && (
          <div className="timer-error-box">
            <p className="timer-error" role="alert">{estado.mensagem}</p>
            <button
              type="button"
              className="timer-btn timer-btn--primary"
              onClick={() => void tentarNovamente()}
            >
              Tentar novamente
            </button>
          </div>
        )}

        {estado.tipo !== "carregando" && estado.tipo !== "erro" && (
          <>
            <ModePill texto={textoPill} />

            <StellarTimer
              elapsedSeconds={elapsedSeconds}
              totalSeconds={totalSeconds}
              mode={mode}
            />

            {pausaRestante !== null && !pausaExcedida && (
              <p className="timer-pause-info" aria-live="off">
                Em pausa · {pausaRestante} restantes
              </p>
            )}

            {pausaExcedida && (
              <p className="timer-pause-info" role="status">
                Pausa excedida (00:00)
              </p>
            )}

            {estado.tipo === "finalizando" && (
              <p className="timer-finalizing" role="status">Finalizando…</p>
            )}

            {aviso && (
              <p className="timer-notice" role="status">{aviso}</p>
            )}

            {estado.tipo === "concluido" ? (
              <AvisoRecompensa
                sessaoId={estado.sessaoId}
                diaLocal={estado.diaLocal}
                tipoSessao={estado.tipoSessao}
                recompensa={estado.recompensa}
                onContinuar={continuar}
              />
            ) : (
              <TimerControls
                estado={estado}
                emVoo={emVoo}
                onIniciarFoco={() => void iniciarFoco()}
                onIniciarDescanso={() => void iniciarDescanso()}
                onPausar={() => void pausar()}
                onRetomar={() => void retomar()}
                onResetar={confirmarReset}
              />
            )}
          </>
        )}
      </section>

      <TonightPanel versaoResumo={versaoResumo} />
    </div>
  );
}
