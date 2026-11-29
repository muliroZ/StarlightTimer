import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router";
import { ApiError } from "../../app/shared/api/client";
import { register, RegistrationLoginError } from "./session";
import { defaultTimeZone, validateCadastro } from "./validation";

const timeZones = typeof Intl.supportedValuesOf === "function" ? Intl.supportedValuesOf("timeZone") : [];

export default function CadastroPage() {
  const navigate = useNavigate();
  const [timeZone] = useState(defaultTimeZone);
  const [errors, setErrors] = useState<ReturnType<typeof validateCadastro>>({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = new FormData(event.currentTarget);
    const input = {
      email: String(form.get("email") ?? ""),
      senha: String(form.get("senha") ?? ""),
      nomeExibido: String(form.get("nomeExibido") ?? ""),
      fusoHorario: String(form.get("fusoHorario") ?? ""),
    };
    const nextErrors = validateCadastro(input);
    setErrors(nextErrors);
    setApiError("");
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await register(input);
    } catch (error) {
      if (error instanceof RegistrationLoginError) {
        navigate("/login", { state: { notice: error.message, email: input.email } });
      } else {
        setApiError(error instanceof ApiError ? error.message : "Falha ao criar a conta. Tente novamente.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-stage">
      <section className="auth-card" aria-labelledby="cadastro-title">
        <h2 id="cadastro-title">Criar conta</h2>
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="cadastro-email">E-mail</label>
            <input
              id="cadastro-email"
              name="email"
              type="email"
              autoComplete="email"
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "cadastro-email-error" : undefined}
            />
            {errors.email && <p id="cadastro-email-error" className="auth-error">{errors.email}</p>}
          </div>
          <div className="auth-field">
            <label htmlFor="cadastro-password">Senha</label>
            <input
              id="cadastro-password"
              name="senha"
              type="password"
              autoComplete="new-password"
              required
              aria-invalid={Boolean(errors.senha)}
              aria-describedby={errors.senha ? "cadastro-password-error" : undefined}
            />
            {errors.senha && <p id="cadastro-password-error" className="auth-error">{errors.senha}</p>}
          </div>
          <div className="auth-field">
            <label htmlFor="cadastro-name">Nome exibido</label>
            <input
              id="cadastro-name"
              name="nomeExibido"
              autoComplete="nickname"
              required
              aria-invalid={Boolean(errors.nomeExibido)}
              aria-describedby={errors.nomeExibido ? "cadastro-name-error" : undefined}
            />
            {errors.nomeExibido && <p id="cadastro-name-error" className="auth-error">{errors.nomeExibido}</p>}
          </div>
          <div className="auth-field">
            <label htmlFor="cadastro-zone">Fuso horário</label>
            <input
              id="cadastro-zone"
              name="fusoHorario"
              list={timeZones.length ? "cadastro-zones" : undefined}
              defaultValue={timeZone}
              required
              aria-invalid={Boolean(errors.fusoHorario)}
              aria-describedby={errors.fusoHorario ? "cadastro-zone-error" : undefined}
            />
            {timeZones.length > 0 && (
              <datalist id="cadastro-zones">
                {timeZones.map((zone) => <option key={zone} value={zone} />)}
              </datalist>
            )}
            {errors.fusoHorario && <p id="cadastro-zone-error" className="auth-error">{errors.fusoHorario}</p>}
          </div>
          {apiError && <p className="auth-error" role="alert">{apiError}</p>}
          <button className="auth-button auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Criando conta…" : "Criar conta"}
          </button>
        </form>
        <p className="auth-alternate">Já tem conta? <Link to="/login">Entrar</Link></p>
      </section>
    </div>
  );
}
