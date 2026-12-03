export type ProblemDetail = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  [key: string]: unknown;
};

export type ErroDeCampo = {
  campo: string;
  mensagem: string;
};

export function problemFieldErrors(problem: ProblemDetail | null): ErroDeCampo[] {
  if (problem === null || !Array.isArray(problem.erros)) return [];

  const resultado: ErroDeCampo[] = [];
  for (const item of problem.erros) {
    if (item === null || typeof item !== "object" || Array.isArray(item)) continue;
    const registro = item as Record<string, unknown>;
    if (typeof registro.campo !== "string" || typeof registro.mensagem !== "string") continue;

    const campo = registro.campo.trim();
    const mensagem = registro.mensagem.trim();
    if (!campo || !mensagem) continue;

    resultado.push({ campo, mensagem });
  }
  return resultado;
}

export async function readProblem(response: Response): Promise<ProblemDetail | null> {
  try {
    const value: unknown = await response.json();
    return value !== null && typeof value === "object" && !Array.isArray(value)
      ? value as ProblemDetail
      : null;
  } catch {
    return null;
  }
}

export function problemMessage(problem: ProblemDetail | null, status: number): string {
  for (const message of [problem?.detail, problem?.title]) {
    if (typeof message === "string" && message.trim()) return message;
  }

  switch (status) {
    case 0: return "Sem conexão com o servidor. Verifique sua internet e tente de novo.";
    case 400: return "Dados inválidos.";
    case 401: return "Não autenticado.";
    case 409: return "Conflito.";
    case 502:
    case 503:
    case 504:
      return "Servidor indisponível no momento. Tente de novo em instantes.";
    default:
      return status >= 500 && status <= 599
        ? "Erro no servidor. Tente novamente."
        : `Falha na requisição (HTTP ${status}).`;
  }
}
