import { useEffect, useLayoutEffect, useRef } from "react";
import { Link } from "react-router";
import { recarregarCeu } from "../../app/ceu/ceuStore";
import SequenciaRecompensas from "../rewards/SequenciaRecompensas";
import type { ResumoRecompensa } from "../rewards/recompensas";
import { formatRemaining } from "./deriveStage";
import StellarTimer from "./StellarTimer";
import TonightPanel from "./TonightPanel";
import type { TipoSessao } from "./sessionApi";
import {
  LIMITE_PAUSA_SEGUNDOS,
  modoDoTimer,
  segundosDecorridos,
  segundosDePausaAcumulados,
} from "./timerClock";
import { useActiveSession } from "./useActiveSession";
import type { Conclusao, EstadoSessao } from "./useActiveSession";
import "./timer-page.css";

function formatarMinutos(segundos: number): number {
  return Math.max(1, Math.round(segundos / 60));
}

function ModePill({ texto }: { texto: string }) {
  return <span className="timer-mode-pill">{texto}</span>;
}

function AvisoRecompensa({
  sessaoId,
  diaLocal,
  tipoSessao,
  resumo,
  origem,
  descansoEmAndamento,
  onContinuar,
}: {
  sessaoId: string;
  diaLocal: string;
  tipoSessao: TipoSessao;
  resumo: ResumoRecompensa | null;
  origem: "ao-vivo" | "ausente";
  descansoEmAndamento: boolean;
  onContinuar: () => void;
}) {
  const ehDescanso = tipoSessao !== "FOCUS";
  const titulo = origem === "ausente"
    ? (ehDescanso
      ? "Descanso concluído enquanto você estava fora"
      : "Estrela forjada enquanto você estava fora")
    : (ehDescanso ? "Descanso concluído" : "Ciclo concluído");

  return (
    <div className="timer-reward" role="status">
      <h2 className="timer-reward__title">{titulo}</h2>
      {descansoEmAndamento && (
        <p className="timer-reward__note">Pausa curta iniciada automaticamente.</p>
      )}

      {resumo !== null && (
        <SequenciaRecompensas
          key={sessaoId}
          resumo={resumo}
          tipoSessao={tipoSessao}
        />
      )}

      <div className="timer-reward__actions">
        <button type="button" className="timer-btn timer-btn--primary" onClick={onContinuar}>
          {descansoEmAndamento ? "Fechar" : "Continuar"}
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
  onResetar: () => boolean;
}) {
  const controles = useRef<HTMLDivElement>(null);
  const ultimoAcionamento = useRef<{ botao: HTMLElement; reset: boolean } | null>(null);

  useLayoutEffect(() => {
    if (emVoo || !ultimoAcionamento.current) return;

    const { botao, reset } = ultimoAcionamento.current;
    ultimoAcionamento.current = null;
    if (document.activeElement !== document.body) return;

    const mudouParaInicio = reset && estado.tipo === "ocioso";
    const destino = botao.isConnected && !mudouParaInicio
      ? botao
      : controles.current?.querySelector<HTMLButtonElement>("button:not(:disabled)");
    destino?.focus();
  }, [emVoo, estado]);

  function executar(acao: () => void | boolean) {
    const atual = document.activeElement;
    const manterFoco = atual instanceof HTMLElement
      && atual.matches(":focus-visible")
      && controles.current?.contains(atual);

    if (acao() !== false && manterFoco) {
      ultimoAcionamento.current = { botao: atual, reset: acao === onResetar };
    }
  }

  if (estado.tipo === "ocioso") {
    return (
      <div className="timer-controls" ref={controles}>
        <button
          type="button"
          className="timer-btn timer-btn--primary"
          disabled={emVoo}
          onClick={() => executar(onIniciarFoco)}
        >
          Ignite
        </button>
        <button
          type="button"
          className="timer-btn"
          disabled={emVoo}
          onClick={() => executar(onIniciarDescanso)}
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
      <div className="timer-controls" ref={controles}>
        <button
          type="button"
          className="timer-btn timer-btn--danger"
          disabled={emVoo}
          onClick={() => executar(onResetar)}
        >
          Skip
        </button>
      </div>
    );
  }

  return (
    <div className="timer-controls" ref={controles}>
      {sessao.status === "RUNNING" ? (
        <button
          type="button"
          className="timer-btn timer-btn--primary"
          disabled={emVoo}
          onClick={() => executar(onPausar)}
        >
          Pause
        </button>
      ) : (
        <button
          type="button"
          className="timer-btn timer-btn--primary"
          disabled={emVoo}
          onClick={() => executar(onRetomar)}
        >
          Resume
        </button>
      )}
      <button
        type="button"
        className="timer-btn timer-btn--danger"
        disabled={emVoo}
        onClick={() => executar(onResetar)}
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
    semConexao,
    aviso,
    versaoResumo,
    recompensaDuranteDescanso,
    iniciarFoco,
    iniciarDescanso,
    pausar,
    retomar,
    resetar,
    continuar,
    tentarNovamente,
    tentarConcluirAgora,
    dispensarRecompensa,
  } = useActiveSession();

  useEffect(() => {
    if (versaoResumo > 0) {
      recarregarCeu();
    }
  }, [versaoResumo]);

  const confirmarReset = () => {
    const ehDescanso = estado.tipo === "ativo" && estado.ancora.sessao.tipo !== "FOCUS";
    const pergunta = ehDescanso
      ? "Pular este descanso agora?"
      : "Encerrar este ciclo agora? O progresso atual será perdido e não contará XP.";
    if (!window.confirm(pergunta)) return false;

    void resetar();
    return true;
  };

  const descansoComRecompensa = estado.tipo === "ativo"
    && recompensaDuranteDescanso !== null
    && recompensaDuranteDescanso.descansoSessaoId === estado.ancora.sessao.id;
  const recompensaVisivel: Conclusao | null = estado.tipo === "concluido"
    ? estado
    : descansoComRecompensa
      ? recompensaDuranteDescanso
      : null;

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
              Tentar de novo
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

            {semConexao && estado.tipo === "ativo" && (
              <p className="timer-offline" role="status">
                Sem conexão com o servidor. O timer continua contando.
              </p>
            )}

            {semConexao && estado.tipo === "ocioso" && (
              <p className="timer-offline" role="status">
                Sem conexão com o servidor. Tente de novo em instantes.
              </p>
            )}

            {semConexao && estado.tipo === "finalizando" && (
              <div className="timer-offline timer-offline--box" role="status">
                <p className="timer-offline__text">
                  {estado.ancora.sessao.tipo === "FOCUS"
                    ? "Sem conexão com o servidor. Sua estrela será registrada assim que a conexão voltar."
                    : "Sem conexão com o servidor. Seu descanso será registrado assim que a conexão voltar."}
                </p>
                <button
                  type="button"
                  className="timer-btn timer-btn--primary"
                  disabled={emVoo}
                  onClick={tentarConcluirAgora}
                >
                  Tentar agora
                </button>
              </div>
            )}

            {aviso && (
              <p className="timer-notice" role="status">{aviso}</p>
            )}

            <TimerControls
              estado={estado}
              emVoo={emVoo}
              onIniciarFoco={() => void iniciarFoco()}
              onIniciarDescanso={() => void iniciarDescanso()}
              onPausar={() => void pausar()}
              onRetomar={() => void retomar()}
              onResetar={confirmarReset}
            />

            {recompensaVisivel !== null && (
              <AvisoRecompensa
                sessaoId={recompensaVisivel.sessaoId}
                diaLocal={recompensaVisivel.diaLocal}
                tipoSessao={recompensaVisivel.tipoSessao}
                resumo={recompensaVisivel.resumo}
                origem={recompensaVisivel.origem}
                descansoEmAndamento={descansoComRecompensa}
                onContinuar={descansoComRecompensa ? dispensarRecompensa : continuar}
              />
            )}
          </>
        )}
      </section>

      <TonightPanel versaoResumo={versaoResumo} />
    </div>
  );
}
