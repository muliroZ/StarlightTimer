import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useLocation } from "react-router";
import { ApiError } from "../../app/shared/api/client";
import { login } from "./session";
import { validateLogin } from "./validation";

export default function LoginPage() {
  const { state } = useLocation();
  const [errors, setErrors] = useState<ReturnType<typeof validateLogin>>({});
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const email = typeof state?.email === "string" ? state.email : "";
  const notice = typeof state?.notice === "string" ? state.notice : "";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting) return;

    const form = new FormData(event.currentTarget);
    const input = {
      email: String(form.get("email") ?? ""),
      senha: String(form.get("senha") ?? ""),
    };
    const nextErrors = validateLogin(input);
    setErrors(nextErrors);
    setApiError("");
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);
    try {
      await login(input.email, input.senha);
    } catch (error) {
      setApiError(error instanceof ApiError ? error.message : "Falha ao entrar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-stage">
      <section className="auth-card" aria-labelledby="login-title">
        <h2 id="login-title">Entrar</h2>
        {notice && <p className="auth-notice" role="status">{notice}</p>}
        <form className="auth-form" onSubmit={handleSubmit} noValidate>
          <div className="auth-field">
            <label htmlFor="login-email">E-mail</label>
            <input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              defaultValue={email}
              required
              aria-invalid={Boolean(errors.email)}
              aria-describedby={errors.email ? "login-email-error" : undefined}
            />
            {errors.email && <p id="login-email-error" className="auth-error">{errors.email}</p>}
          </div>
          <div className="auth-field">
            <label htmlFor="login-password">Senha</label>
            <input
              id="login-password"
              name="senha"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={Boolean(errors.senha)}
              aria-describedby={errors.senha ? "login-password-error" : undefined}
            />
            {errors.senha && <p id="login-password-error" className="auth-error">{errors.senha}</p>}
          </div>
          {apiError && <p className="auth-error" role="alert">{apiError}</p>}
          <button className="auth-button auth-submit" type="submit" disabled={submitting}>
            {submitting ? "Entrando…" : "Entrar"}
          </button>
        </form>
        <p className="auth-alternate">Ainda não tem conta? <Link to="/cadastro">Criar conta</Link></p>
        <p className="auth-alternate">Quer conhecer antes? <Link to="/previa">Ver a prévia do app</Link></p>
      </section>
    </div>
  );
}
