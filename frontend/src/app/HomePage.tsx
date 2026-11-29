import { useEffect, useState } from "react";
import { authorizedRequest } from "../features/auth/session";
import { ApiError } from "./shared/api/client";

type Profile = { nomeExibido: string };

export default function HomePage() {
  const [name, setName] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void authorizedRequest<Profile>("/v1/me/perfil", { signal: controller.signal })
      .then((profile) => {
        if (typeof profile?.nomeExibido !== "string") {
          throw new ApiError(0, null, "Resposta inválida do servidor.");
        }
        if (!controller.signal.aborted) setName(profile.nomeExibido);
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) {
          setError(failure instanceof ApiError ? failure.message : "Falha ao carregar o perfil.");
        }
      });

    return () => controller.abort();
  }, []);

  if (error) return <p className="auth-status auth-error" role="alert">{error}</p>;
  if (name === null) return <p className="auth-status" role="status">Carregando…</p>;
  return <h2 className="auth-status">Bem vindo(a), {name}!</h2>;
}
