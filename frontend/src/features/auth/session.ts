import { ApiError, apiRequest } from "../../app/shared/api/client";
import type { RequestOptions } from "../../app/shared/api/client";
import { requestLogin, requestLogout, requestRefresh, requestRegistration } from "./authApi";
import type { SessionTokens } from "./authApi";
import { clearRefreshToken, getAccessToken, readRefreshToken, setAccessToken, writeRefreshToken } from "./tokenStore";
import type { CadastroInput } from "./validation";

export type SessionStatus = "loading" | "authenticated" | "anonymous";

type RefreshFlight = {
  epoch: number;
  promise: Promise<boolean>;
  rotation: { previous: string; current: string } | null;
};

let status: SessionStatus = readRefreshToken() ? "loading" : "anonymous";
let sessionEpoch = 0;
let pendingRefresh: RefreshFlight | null = null;
let restoreStarted = false;
let restorePromise: Promise<void>;
const listeners = new Set<() => void>();

export function getStatus(): SessionStatus {
  return status;
}

export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function setStatus(next: SessionStatus): void {
  if (status === next) return;
  status = next;
  for (const listener of listeners) listener();
}

function saveSession(tokens: SessionTokens): void {
  setAccessToken(tokens.accessToken);
  writeRefreshToken(tokens.refreshToken);
  setStatus("authenticated");
}

function setAnonymous(): void {
  setAccessToken(null);
  setStatus("anonymous");
}

function isUnauthorized(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401;
}

async function loginForEpoch(email: string, senha: string, epoch: number): Promise<void> {
  const tokens = await requestLogin({ email, senha });
  if (epoch === sessionEpoch) saveSession(tokens);
}

export async function login(email: string, senha: string): Promise<void> {
  await loginForEpoch(email, senha, ++sessionEpoch);
}

export class RegistrationLoginError extends Error {
  constructor() {
    super("Conta criada. Entre com seu e-mail e senha.");
    this.name = "RegistrationLoginError";
  }
}

export async function register(data: CadastroInput): Promise<void> {
  const epoch = ++sessionEpoch;
  await requestRegistration(data);
  if (epoch !== sessionEpoch) return;

  try {
    await loginForEpoch(data.email, data.senha, epoch);
  } catch {
    if (epoch === sessionEpoch) throw new RegistrationLoginError();
  }
}

async function renewSession(flight: RefreshFlight): Promise<boolean> {
  if (flight.epoch !== sessionEpoch) return false;

  let token = readRefreshToken();
  if (!token) {
    setAnonymous();
    return false;
  }

  try {
    let tokens: SessionTokens;
    try {
      tokens = await requestRefresh(token);
    } catch (error) {
      if (!isUnauthorized(error) || flight.epoch !== sessionEpoch) throw error;

      const replacement = readRefreshToken();
      if (!replacement || replacement === token) throw error;

      token = replacement;
      tokens = await requestRefresh(token);
    }

    flight.rotation = { previous: token, current: tokens.refreshToken };
    if (flight.epoch !== sessionEpoch) return false;
    saveSession(tokens);
    return true;
  } catch (error) {
    if (flight.epoch !== sessionEpoch) return false;

    if (isUnauthorized(error) && readRefreshToken() === token) clearRefreshToken();
    setAnonymous();
    return false;
  }
}

export function refreshSession(): Promise<boolean> {
  if (pendingRefresh?.epoch === sessionEpoch) return pendingRefresh.promise;

  const flight: RefreshFlight = {
    epoch: sessionEpoch,
    rotation: null,
    promise: Promise.resolve().then(() => renewSession(flight)).finally(() => {
      if (pendingRefresh === flight) pendingRefresh = null;
    }),
  };
  pendingRefresh = flight;
  return flight.promise;
}

export function restoreSession(): Promise<void> {
  if (!restoreStarted) {
    restoreStarted = true;
    restorePromise = status === "loading" ? refreshSession().then(() => undefined) : Promise.resolve();
  }
  return restorePromise;
}

export async function logout(): Promise<void> {
  const flight = pendingRefresh?.epoch === sessionEpoch ? pendingRefresh : null;
  const epoch = ++sessionEpoch;
  setAccessToken(null);
  setStatus("loading");

  try {
    await flight?.promise.catch(() => false);
    const rotation = flight?.rotation;
    if (epoch !== sessionEpoch) {
      if (rotation) await requestLogout(rotation.current);
      return;
    }

    const saved = readRefreshToken();
    const token = rotation && (!saved || saved === rotation.previous) ? rotation.current : saved;
    if (token) await requestLogout(token);
  } finally {
    if (epoch === sessionEpoch) {
      clearRefreshToken();
      setAnonymous();
    }
  }
}

function requestWithToken<T>(endpoint: string, options: RequestOptions, token: string | null): Promise<T> {
  const headers = new Headers(options.headers);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  else headers.delete("Authorization");

  return apiRequest<T>(endpoint, { ...options, headers: Object.fromEntries(headers) });
}

export async function authorizedRequest<T>(endpoint: string, options: RequestOptions = {}): Promise<T> {
  if (endpoint.startsWith("/v1/auth/")) return apiRequest<T>(endpoint, options);

  const epoch = sessionEpoch;
  const sentToken = getAccessToken();
  try {
    return await requestWithToken<T>(endpoint, options, sentToken);
  } catch (error) {
    if (!isUnauthorized(error) || !sentToken || options.signal?.aborted || epoch !== sessionEpoch) throw error;

    let currentToken = getAccessToken();
    if (!currentToken) throw error;
    if (currentToken === sentToken) {
      if (!await refreshSession()) throw error;
      currentToken = getAccessToken();
    }

    if (!currentToken || options.signal?.aborted || epoch !== sessionEpoch) throw error;

    try {
      return await requestWithToken<T>(endpoint, options, currentToken);
    } catch (retryError) {
      if (isUnauthorized(retryError) && epoch === sessionEpoch && currentToken === getAccessToken()) {
        setAnonymous();
      }
      throw retryError;
    }
  }
}
