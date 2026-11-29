import { afterEach, beforeEach, expect, mock, spyOn, test } from "bun:test";
import { getAccessToken, setAccessToken } from "./tokenStore";

const key = "slt.refreshToken";
const originalStorage = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
const email = "teste@example.test";
const password = "senha123";
const profilePath = "/v1/me/perfil";
const signup = { email, senha: password, nomeExibido: "Teste", fusoHorario: "America/Recife" };
let storage: Map<string, string>;
let sessionNumber = 0;

beforeEach(() => {
  setAccessToken(null);
  storage = new Map();
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (name: string) => storage.get(name) ?? null,
      setItem: (name: string, value: string) => storage.set(name, value),
      removeItem: (name: string) => storage.delete(name),
    },
  });
});

afterEach(() => {
  mock.restore();
  setAccessToken(null);
  if (originalStorage) Object.defineProperty(globalThis, "localStorage", originalStorage);
  else Reflect.deleteProperty(globalThis, "localStorage");
});

function loadSession(refreshToken?: string): Promise<typeof import("./session")> {
  if (refreshToken) storage.set(key, refreshToken);
  return import(`./session.ts?case=${++sessionNumber}`);
}

function tokens(accessToken = "access-new", refreshToken = "refresh-new") {
  return Response.json({ accessToken, refreshToken });
}

function unauthorized() {
  return Response.json({ detail: "Token inválido." }, { status: 401 });
}

test("shares a single refresh promise among three overlapping calls", async () => {
  const session = await loadSession("refresh-old");
  const response = Promise.withResolvers<Response>();
  const started = Promise.withResolvers<void>();
  const http = spyOn(globalThis, "fetch").mockImplementation(() => {
    started.resolve();
    return response.promise;
  });

  const first = session.refreshSession();
  expect(session.refreshSession()).toBe(first);
  expect(session.refreshSession()).toBe(first);
  await started.promise;
  expect(http).toHaveBeenCalledTimes(1);
  expect(String(http.mock.calls[0][0])).toEndWith("/v1/auth/refresh");
  response.resolve(tokens());

  expect(await first).toBe(true);
  expect(storage.get(key)).toBe("refresh-new");
  expect([...storage.keys()]).toEqual([key]);
  expect(getAccessToken()).toBe("access-new");
  expect(session.getStatus()).toBe("authenticated");
});

test("restores at most once, including after the first restore finishes", async () => {
  const session = await loadSession("refresh-old");
  const http = spyOn(globalThis, "fetch").mockResolvedValueOnce(tokens());

  expect(session.getStatus()).toBe("loading");
  const first = session.restoreSession();
  expect(session.restoreSession()).toBe(first);
  await first;
  await session.restoreSession();

  expect(http).toHaveBeenCalledTimes(1);
  expect(session.getStatus()).toBe("authenticated");
});

test("without a saved token, restore stays anonymous without making a request", async () => {
  const session = await loadSession();
  const http = spyOn(globalThis, "fetch");

  await session.restoreSession();

  expect(session.getStatus()).toBe("anonymous");
  expect(http).not.toHaveBeenCalled();
});

test("removes the rejected token on refresh 401", async () => {
  const session = await loadSession("refresh-revoked");
  spyOn(globalThis, "fetch").mockResolvedValueOnce(unauthorized());

  expect(await session.refreshSession()).toBe(false);
  expect(storage.has(key)).toBe(false);
  expect(getAccessToken()).toBeNull();
  expect(session.getStatus()).toBe("anonymous");
});

test("on network or server failure, refresh keeps the saved token", async () => {
  const session = await loadSession("refresh-old");
  const http = spyOn(globalThis, "fetch")
    .mockRejectedValueOnce(new TypeError("offline"))
    .mockResolvedValueOnce(new Response(null, { status: 503 }));

  expect(await session.refreshSession()).toBe(false);
  expect(storage.get(key)).toBe("refresh-old");
  expect(session.getStatus()).toBe("anonymous");
  expect(await session.refreshSession()).toBe(false);
  expect(storage.get(key)).toBe("refresh-old");
  expect(http).toHaveBeenCalledTimes(2);
});

test("401 retries once with a refresh token picked up from another tab", async () => {
  const session = await loadSession("refresh-old");
  const http = spyOn(globalThis, "fetch")
    .mockImplementationOnce(async () => {
      storage.set(key, "refresh-other-tab");
      return unauthorized();
    })
    .mockResolvedValueOnce(tokens());

  expect(await session.refreshSession()).toBe(true);
  expect(http).toHaveBeenCalledTimes(2);
  expect(JSON.parse(String(http.mock.calls[1][1]?.body))).toEqual({ refreshToken: "refresh-other-tab" });
  expect(storage.get(key)).toBe("refresh-new");
});

test("a second refresh 401 leaves a different saved token in storage", async () => {
  const session = await loadSession("refresh-old");
  const http = spyOn(globalThis, "fetch")
    .mockImplementationOnce(async () => {
      storage.set(key, "refresh-other-tab");
      return unauthorized();
    })
    .mockImplementationOnce(async () => {
      storage.set(key, "refresh-newer");
      return unauthorized();
    });

  expect(await session.refreshSession()).toBe(false);
  expect(http).toHaveBeenCalledTimes(2);
  expect(storage.get(key)).toBe("refresh-newer");
  expect(session.getStatus()).toBe("anonymous");
});

test("authorizedRequest sends the new access token on its only retry", async () => {
  const session = await loadSession();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens("access-old", "refresh-old"))
    .mockResolvedValueOnce(unauthorized())
    .mockResolvedValueOnce(tokens())
    .mockResolvedValueOnce(Response.json({ nomeExibido: "Teste" }));
  await session.login(email, password);

  const result = await session.authorizedRequest(profilePath, { headers: { "X-Test": "value" } });

  expect(result).toEqual({ nomeExibido: "Teste" });
  expect(http).toHaveBeenCalledTimes(4);
  expect(new Headers(http.mock.calls[1][1]?.headers).get("Authorization")).toBe("Bearer access-old");
  expect(new Headers(http.mock.calls[3][1]?.headers).get("Authorization")).toBe("Bearer access-new");
  expect(new Headers(http.mock.calls[3][1]?.headers).get("X-Test")).toBe("value");
});

test("concurrent protected 401s share one pending refresh", async () => {
  const session = await loadSession();
  const renewal = Promise.withResolvers<Response>();
  const refreshStarted = Promise.withResolvers<void>();
  const http = spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    if (String(url).endsWith("/login")) return tokens("access-old", "refresh-old");
    if (String(url).endsWith("/refresh")) {
      refreshStarted.resolve();
      return renewal.promise;
    }

    return new Headers(init?.headers).get("Authorization") === "Bearer access-old"
      ? unauthorized()
      : Response.json({ nomeExibido: "Teste" });
  });
  await session.login(email, password);

  const requests = Promise.all([
    session.authorizedRequest(profilePath),
    session.authorizedRequest(profilePath),
    session.authorizedRequest(profilePath),
  ]);
  await refreshStarted.promise;
  renewal.resolve(tokens());

  expect(await requests).toEqual(Array.from({ length: 3 }, () => ({ nomeExibido: "Teste" })));
  expect(http.mock.calls.filter(([url]) => String(url).endsWith("/refresh"))).toHaveLength(1);
});

test("a delayed 401 retries with the current token without refreshing again", async () => {
  const session = await loadSession();
  const delayed = Promise.withResolvers<Response>();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens("access-old", "refresh-old"))
    .mockImplementationOnce(() => delayed.promise)
    .mockResolvedValueOnce(unauthorized())
    .mockResolvedValueOnce(tokens())
    .mockResolvedValueOnce(Response.json({ request: "first completed" }))
    .mockResolvedValueOnce(Response.json({ request: "late" }));
  await session.login(email, password);

  const late = session.authorizedRequest(profilePath);
  expect(await session.authorizedRequest(profilePath)).toEqual({ request: "first completed" });
  delayed.resolve(unauthorized());

  expect(await late).toEqual({ request: "late" });
  expect(http.mock.calls.filter(([url]) => String(url).endsWith("/refresh"))).toHaveLength(1);
  expect(new Headers(http.mock.calls[5][1]?.headers).get("Authorization")).toBe("Bearer access-new");
});

test("a second 401 marks the current session anonymous without another refresh", async () => {
  const session = await loadSession();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens("access-old", "refresh-old"))
    .mockResolvedValueOnce(unauthorized())
    .mockResolvedValueOnce(tokens())
    .mockResolvedValueOnce(unauthorized());
  await session.login(email, password);

  await expect(session.authorizedRequest(profilePath)).rejects.toMatchObject({ status: 401 });
  expect(http).toHaveBeenCalledTimes(4);
  expect(getAccessToken()).toBeNull();
  expect(session.getStatus()).toBe("anonymous");
});

test("an aborted request does not renew or repeat after 401", async () => {
  const session = await loadSession();
  const controller = new AbortController();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens())
    .mockImplementationOnce(async () => {
      controller.abort();
      return unauthorized();
    });
  await session.login(email, password);

  await expect(session.authorizedRequest(profilePath, { signal: controller.signal })).rejects.toMatchObject({ status: 401 });
  expect(http).toHaveBeenCalledTimes(2);
  expect(session.getStatus()).toBe("authenticated");
});

test("public auth endpoints never trigger a refresh after 401", async () => {
  const session = await loadSession();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens())
    .mockResolvedValueOnce(unauthorized());
  await session.login(email, password);

  await expect(session.authorizedRequest("/v1/auth/login", { method: "POST" })).rejects.toMatchObject({ status: 401 });
  expect(http).toHaveBeenCalledTimes(2);
  expect(new Headers(http.mock.calls[1][1]?.headers).has("Authorization")).toBe(false);
});

test("logout clears local tokens even if the API fails", async () => {
  const session = await loadSession();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens())
    .mockRejectedValueOnce(new TypeError("offline"));
  await session.login(email, password);

  await expect(session.logout()).rejects.toMatchObject({ status: 0 });
  expect(String(http.mock.calls[1][0])).toEndWith("/v1/auth/logout");
  expect(storage.has(key)).toBe(false);
  expect(getAccessToken()).toBeNull();
  expect(session.getStatus()).toBe("anonymous");
});

test("logout waits for the pending rotation and revokes its new token", async () => {
  const session = await loadSession();
  const renewal = Promise.withResolvers<Response>();
  const started = Promise.withResolvers<void>();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens("access-old", "refresh-old"))
    .mockImplementationOnce(() => {
      started.resolve();
      return renewal.promise;
    })
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  await session.login(email, password);

  const refresh = session.refreshSession();
  await started.promise;
  const signingOut = session.logout();
  expect(http).toHaveBeenCalledTimes(2);
  renewal.resolve(tokens());

  expect(await refresh).toBe(false);
  await signingOut;
  expect(String(http.mock.calls[2][0])).toEndWith("/v1/auth/logout");
  expect(JSON.parse(String(http.mock.calls[2][1]?.body))).toEqual({ refreshToken: "refresh-new" });
  expect(storage.has(key)).toBe(false);
  expect(getAccessToken()).toBeNull();
  expect(session.getStatus()).toBe("anonymous");
});

test("discards a refresh response from before a new login", async () => {
  const session = await loadSession("refresh-old");
  const renewal = Promise.withResolvers<Response>();
  const started = Promise.withResolvers<void>();
  spyOn(globalThis, "fetch")
    .mockImplementationOnce(() => {
      started.resolve();
      return renewal.promise;
    })
    .mockResolvedValueOnce(tokens("access-login", "refresh-login"));

  const refresh = session.refreshSession();
  await started.promise;
  await session.login(email, password);
  renewal.resolve(tokens());

  expect(await refresh).toBe(false);
  expect(getAccessToken()).toBe("access-login");
  expect(storage.get(key)).toBe("refresh-login");
  expect(session.getStatus()).toBe("authenticated");
});

test("registration uses the same credentials for auto-login", async () => {
  const session = await loadSession();
  const http = spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ id: "registered" }, { status: 201 }))
    .mockResolvedValueOnce(tokens());

  await session.register(signup);

  expect(String(http.mock.calls[0][0])).toEndWith("/v1/auth/cadastro");
  expect(JSON.parse(String(http.mock.calls[0][1]?.body))).toEqual(signup);
  expect(String(http.mock.calls[1][0])).toEndWith("/v1/auth/login");
  expect(JSON.parse(String(http.mock.calls[1][1]?.body))).toEqual({ email, senha: password });
  expect(session.getStatus()).toBe("authenticated");
});

test("distinguishes a completed registration followed by a failed login", async () => {
  const session = await loadSession();
  spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(Response.json({ id: "registered" }, { status: 201 }))
    .mockResolvedValueOnce(unauthorized());

  await expect(session.register(signup)).rejects.toBeInstanceOf(session.RegistrationLoginError);
  expect(session.getStatus()).toBe("anonymous");
});

test("invalid token payloads do not authenticate or overwrite the saved token", async () => {
  const session = await loadSession("refresh-old");
  spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(tokens(" ", "refresh-new"))
    .mockResolvedValueOnce(tokens("access-new", ""));

  await expect(session.login(email, password)).rejects.toMatchObject({
    status: 0,
    message: "Resposta inválida do servidor.",
  });
  expect(await session.refreshSession()).toBe(false);
  expect(storage.get(key)).toBe("refresh-old");
  expect(getAccessToken()).toBeNull();
  expect(session.getStatus()).toBe("anonymous");
});
