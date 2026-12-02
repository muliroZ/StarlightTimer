import { useEffect, useState } from "react";
import { Link } from "react-router";
import { fetchConfiguracoes, fetchPerfil } from "../features/profile/profileApi";
import StellarTimer from "../features/timer/StellarTimer";
import {
  applyTimerSettings,
  igniteBreak,
  igniteFocus,
  pauseTimer,
  resetTimer,
  resumeTimer,
  tickTimer,
} from "../features/timer/timerSession";
import { useTimerSession } from "../features/timer/useTimerSession";
import { ApiError } from "./shared/api/client";

export default function HomePage() {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState("");
  const timer = useTimerSession();

  useEffect(() => {
    const controller = new AbortController();
    void Promise.all([fetchPerfil(controller.signal), fetchConfiguracoes(controller.signal)])
      .then(([profile, config]) => {
        if (typeof profile?.nomeExibido !== "string") {
          throw new ApiError(0, null, "Resposta inválida do servidor.");
        }
        if (controller.signal.aborted) return;

        setName(profile.nomeExibido);
        applyTimerSettings({
          focoEmSegundos: config.focoEmSegundos,
          pausaEmSegundos: config.pausaEmSegundos,
          iniciarPausaAuto: config.iniciarPausaAuto,
          somHabilitado: config.somHabilitado,
        });
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(failure instanceof ApiError ? failure.message : "Falha ao carregar o perfil.");
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (timer.status !== "running") return;
    const intervalId = window.setInterval(() => tickTimer(1), 1000);
    return () => window.clearInterval(intervalId);
  }, [timer.status]);

  if (error) return <p className="auth-status auth-error" role="alert">{error}</p>;
  if (name === null) return <p className="auth-status" role="status">Carregando…</p>;

  return (
    <section style={{ display: "grid", justifyItems: "center", gap: "1.25rem", padding: "2rem 1rem" }}>
      <h2 className="auth-status" style={{ margin: 0 }}>Bem vindo(a), {name}!</h2>

      <StellarTimer
        elapsedSeconds={timer.elapsedSeconds}
        totalSeconds={timer.activeTotalSeconds}
        mode={timer.mode}
      />

      <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "0.75rem" }}>
        {timer.status === "idle" && (
          <>
            <button className="auth-button auth-submit" type="button" onClick={igniteFocus}>
              Ignite Foco ({Math.round(timer.settings.focoEmSegundos / 60)} min)
            </button>
            <button className="auth-button" type="button" onClick={igniteBreak}>
              Iniciar Pausa ({Math.round(timer.settings.pausaEmSegundos / 60)} min)
            </button>
          </>
        )}
        {timer.status === "running" && (
          <button className="auth-button" type="button" onClick={pauseTimer}>
            Pausar
          </button>
        )}
        {timer.status === "paused" && (
          <button className="auth-button auth-submit" type="button" onClick={resumeTimer}>
            Retomar
          </button>
        )}
        {timer.status !== "idle" && (
          <button className="auth-button" type="button" onClick={() => resetTimer("focus")}>
            Encerrar ciclo
          </button>
        )}
      </div>

      <p className="auth-alternate" style={{ margin: 0 }}>
        Quer ajustar durações ou fuso horário? <Link to="/perfil">Abrir configurações do perfil</Link>
      </p>
    </section>
  );
}