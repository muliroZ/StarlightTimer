import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { ApiError } from "../../app/shared/api/client";
import { defaultTimeZone } from "../auth/validation";
import { applyTimerSettings } from "../timer/timerSession";
import {
  BREAK_MAX_MINUTES,
  BREAK_MIN_MINUTES,
  BREAK_STEP_MINUTES,
  clampBreakMinutes,
  clampFocusMinutes,
  FOCUS_MAX_MINUTES,
  FOCUS_MIN_MINUTES,
  FOCUS_STEP_MINUTES,
  validateConfigForm,
} from "./configValidation";
import type { ConfigFormErrors } from "./configValidation";
import { fetchConfiguracoes, fetchPerfil, updateConfiguracoes, updateFusoHorario } from "./profileApi";
import type { PerfilResponse } from "./profileApi";
import "./perfil-page.css";

const timeZones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];

export default function PerfilPage() {
  const [perfil, setPerfil] = useState<PerfilResponse | null>(null);
  const [focoMinutos, setFocoMinutos] = useState(25);
  const [pausaMinutos, setPausaMinutos] = useState(5);
  const [iniciarPausaAuto, setIniciarPausaAuto] = useState(true);
  const [somHabilitado, setSomHabilitado] = useState(true);
  const [fusoHorario, setFusoHorario] = useState(defaultTimeZone);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ConfigFormErrors>({});
  const [saveError, setSaveError] = useState("");
  const [saveSuccess, setSaveSuccess] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const controller = new AbortController();

    void Promise.all([fetchConfiguracoes(controller.signal), fetchPerfil(controller.signal)])
      .then(([config, perfilCarregado]) => {
        if (controller.signal.aborted) return;

        const focoAjustado = clampFocusMinutes(Math.round(config.focoEmSegundos / 60));
        const pausaAjustada = clampBreakMinutes(Math.round(config.pausaEmSegundos / 60));

        setPerfil(perfilCarregado);
        setFocoMinutos(focoAjustado);
        setPausaMinutos(pausaAjustada);
        setIniciarPausaAuto(config.iniciarPausaAuto);
        setSomHabilitado(config.somHabilitado);
        setFusoHorario(perfilCarregado.fusoHorario || defaultTimeZone());

        applyTimerSettings({
          focoEmSegundos: focoAjustado * 60,
          pausaEmSegundos: pausaAjustada * 60,
          iniciarPausaAuto: config.iniciarPausaAuto,
          somHabilitado: config.somHabilitado,
        });
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setLoadError(
            failure instanceof ApiError ? failure.message : "Não foi possível carregar suas configurações.",
          );
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !perfil) return;

    const fusoNormalizado = fusoHorario.trim();
    const errors = validateConfigForm({
      focoMinutos,
      pausaMinutos,
      iniciarPausaAuto,
      somHabilitado,
      fusoHorario: fusoNormalizado,
    });

    setFieldErrors(errors);
    setSaveError("");
    setSaveSuccess("");
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    try {
      const configAtualizada = await updateConfiguracoes({
        focoEmSegundos: focoMinutos * 60,
        pausaEmSegundos: pausaMinutos * 60,
        iniciarPausaAuto,
        somHabilitado,
      });

      if (fusoNormalizado !== perfil.fusoHorario) {
        const perfilAtualizado = await updateFusoHorario(perfil, fusoNormalizado);
        setPerfil(perfilAtualizado);
        setFusoHorario(perfilAtualizado.fusoHorario);
      }

      applyTimerSettings({
        focoEmSegundos: configAtualizada.focoEmSegundos,
        pausaEmSegundos: configAtualizada.pausaEmSegundos,
        iniciarPausaAuto: configAtualizada.iniciarPausaAuto,
        somHabilitado: configAtualizada.somHabilitado,
      });

      setSaveSuccess("Configurações salvas. Novas durações valem a partir do próximo ignite.");
    } catch (failure: unknown) {
      setSaveError(
        failure instanceof ApiError ? failure.message : "Falha ao salvar as configurações. Tente novamente.",
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="auth-status" role="status">Carregando configurações…</p>;
  }

  if (loadError || !perfil) {
    return <p className="auth-status auth-error" role="alert">{loadError || "Perfil indisponível."}</p>;
  }

  const fusoAlterado = fusoHorario.trim() !== perfil.fusoHorario;

  return (
    <div className="profile-stage">
      <section className="profile-card" aria-labelledby="perfil-config-title">
        <header className="profile-header">
          <div>
            <h2 id="perfil-config-title">Perfil e Configurações</h2>
            <p className="profile-subtitle">{perfil.nomeExibido}</p>
          </div>
          <span className="profile-xp-badge">{perfil.xpTotal} XP</span>
        </header>

        <form className="profile-form" onSubmit={handleSubmit} noValidate>
          <fieldset className="profile-section">
            <legend className="profile-section-title">Ciclos do Timer</legend>

            <div className="duration-control">
              <div className="duration-header">
                <label htmlFor="config-foco">Duração do foco</label>
                <span className="duration-value">{focoMinutos} min</span>
              </div>
              <div className="duration-row">
                <button
                  type="button"
                  className="stepper-button"
                  aria-label="Diminuir foco em 5 minutos"
                  disabled={focoMinutos <= FOCUS_MIN_MINUTES}
                  onClick={() => setFocoMinutos((prev) => clampFocusMinutes(prev - FOCUS_STEP_MINUTES))}
                >
                  -{FOCUS_STEP_MINUTES}
                </button>
                <input
                  id="config-foco"
                  className="duration-slider"
                  type="range"
                  min={FOCUS_MIN_MINUTES}
                  max={FOCUS_MAX_MINUTES}
                  step={FOCUS_STEP_MINUTES}
                  value={focoMinutos}
                  aria-valuetext={`${focoMinutos} minutos`}
                  aria-invalid={Boolean(fieldErrors.focoMinutos)}
                  onChange={(event) => setFocoMinutos(clampFocusMinutes(Number(event.target.value)))}
                />
                <button
                  type="button"
                  className="stepper-button"
                  aria-label="Aumentar foco em 5 minutos"
                  disabled={focoMinutos >= FOCUS_MAX_MINUTES}
                  onClick={() => setFocoMinutos((prev) => clampFocusMinutes(prev + FOCUS_STEP_MINUTES))}
                >
                  +{FOCUS_STEP_MINUTES}
                </button>
              </div>
              {fieldErrors.focoMinutos && <p className="auth-error">{fieldErrors.focoMinutos}</p>}
            </div>

            <div className="duration-control">
              <div className="duration-header">
                <label htmlFor="config-pausa">Duração da pausa curta</label>
                <span className="duration-value">{pausaMinutos} min</span>
              </div>
              <div className="duration-row">
                <button
                  type="button"
                  className="stepper-button"
                  aria-label="Diminuir pausa curta em 1 minuto"
                  disabled={pausaMinutos <= BREAK_MIN_MINUTES}
                  onClick={() => setPausaMinutos((prev) => clampBreakMinutes(prev - BREAK_STEP_MINUTES))}
                >
                  -{BREAK_STEP_MINUTES}
                </button>
                <input
                  id="config-pausa"
                  className="duration-slider"
                  type="range"
                  min={BREAK_MIN_MINUTES}
                  max={BREAK_MAX_MINUTES}
                  step={BREAK_STEP_MINUTES}
                  value={pausaMinutos}
                  aria-valuetext={`${pausaMinutos} minutos`}
                  aria-invalid={Boolean(fieldErrors.pausaMinutos)}
                  onChange={(event) => setPausaMinutos(clampBreakMinutes(Number(event.target.value)))}
                />
                <button
                  type="button"
                  className="stepper-button"
                  aria-label="Aumentar pausa curta em 1 minuto"
                  disabled={pausaMinutos >= BREAK_MAX_MINUTES}
                  onClick={() => setPausaMinutos((prev) => clampBreakMinutes(prev + BREAK_STEP_MINUTES))}
                >
                  +{BREAK_STEP_MINUTES}
                </button>
              </div>
              {fieldErrors.pausaMinutos && <p className="auth-error">{fieldErrors.pausaMinutos}</p>}
            </div>

            <p className="profile-hint">
              Alterações na duração do foco ou da pausa entram em vigor a partir do próximo ignite.
            </p>
          </fieldset>

          <fieldset className="profile-section">
            <legend className="profile-section-title">Automação e Áudio</legend>

            <div className="switch-row">
              <div className="switch-copy">
                <span id="switch-pausa-auto-label" className="switch-label">
                  Iniciar pausa automaticamente
                </span>
                <span id="switch-pausa-auto-hint" className="switch-hint">
                  Inicia a pausa curta assim que um ciclo de foco é concluído.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                className="slt-switch"
                aria-checked={iniciarPausaAuto}
                aria-labelledby="switch-pausa-auto-label"
                aria-describedby="switch-pausa-auto-hint"
                onClick={() => setIniciarPausaAuto((prev) => !prev)}
              >
                <span className="slt-switch-thumb" aria-hidden="true" />
              </button>
            </div>

            <div className="switch-row">
              <div className="switch-copy">
                <span id="switch-som-label" className="switch-label">
                  Som habilitado
                </span>
                <span id="switch-som-hint" className="switch-hint">
                  Emite aviso sonoro ao concluir ciclos de foco e pausa.
                </span>
              </div>
              <button
                type="button"
                role="switch"
                className="slt-switch"
                aria-checked={somHabilitado}
                aria-labelledby="switch-som-label"
                aria-describedby="switch-som-hint"
                onClick={() => setSomHabilitado((prev) => !prev)}
              >
                <span className="slt-switch-thumb" aria-hidden="true" />
              </button>
            </div>
          </fieldset>

          <fieldset className="profile-section">
            <legend className="profile-section-title">Fuso Horário</legend>

            <div className="auth-field">
              <label htmlFor="config-fuso">Fuso horário (IANA)</label>
              <div className="timezone-row">
                <input
                  id="config-fuso"
                  name="fusoHorario"
                  list={timeZones.length > 0 ? "perfil-timezones" : undefined}
                  value={fusoHorario}
                  maxLength={40}
                  aria-invalid={Boolean(fieldErrors.fusoHorario)}
                  aria-describedby="config-fuso-d7-aviso"
                  onChange={(event) => setFusoHorario(event.target.value)}
                />
                <button
                  type="button"
                  className="auth-button"
                  onClick={() => setFusoHorario(defaultTimeZone())}
                >
                  Usar fuso atual
                </button>
              </div>
              {timeZones.length > 0 && (
                <datalist id="perfil-timezones">
                  {timeZones.map((zone) => (
                    <option key={zone} value={zone} />
                  ))}
                </datalist>
              )}
              {fieldErrors.fusoHorario && <p className="auth-error">{fieldErrors.fusoHorario}</p>}
            </div>

            <p id="config-fuso-d7-aviso" className="timezone-notice" role={fusoAlterado ? "status" : undefined}>
              {fusoAlterado
                ? "Atenção (D-7): trocar o fuso horário ajusta apenas a virada dos próximos dias (às 04:00 no novo fuso). Seu histórico e os dias já concluídos no passado não mudam."
                : "Regra D-7: seu dia lógico vira às 04:00 no fuso configurado. Alterar o fuso afeta apenas os próximos dias e não modifica o passado."}
            </p>
          </fieldset>

          {saveError && (
            <p className="auth-error" role="alert">
              {saveError}
            </p>
          )}
          {saveSuccess && (
            <p className="profile-feedback" role="status">
              {saveSuccess}
            </p>
          )}

          <div className="profile-actions">
            <button className="auth-button auth-submit" type="submit" disabled={saving}>
              {saving ? "Salvando…" : "Salvar configurações"}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}