import { ApiError, apiRequest } from "../../app/shared/api/client";
import type { CadastroInput, LoginInput } from "./validation";

export type SessionTokens = { accessToken: string; refreshToken: string };

const AUTH_PATH = "/v1/auth";

async function requestTokens(path: string, body: LoginInput | { refreshToken: string }): Promise<SessionTokens> {
  const tokens = await apiRequest<Partial<SessionTokens> | null>(path, { method: "POST", body });
  const { accessToken, refreshToken } = tokens ?? {};
  if (typeof accessToken !== "string" || !accessToken.trim()
    || typeof refreshToken !== "string" || !refreshToken.trim()) {
    throw new ApiError(0, null, "Resposta inválida do servidor.");
  }
  return { accessToken, refreshToken };
}

export function requestLogin(body: LoginInput): Promise<SessionTokens> {
  return requestTokens(AUTH_PATH + "/login", body);
}

export function requestRegistration(body: CadastroInput): Promise<void> {
  return apiRequest<void>(AUTH_PATH + "/cadastro", { method: "POST", body });
}

export function requestRefresh(refreshToken: string): Promise<SessionTokens> {
  return requestTokens(AUTH_PATH + "/refresh", { refreshToken });
}

export function requestLogout(refreshToken: string): Promise<void> {
  return apiRequest<void>(AUTH_PATH + "/logout", { method: "POST", body: { refreshToken } });
}
