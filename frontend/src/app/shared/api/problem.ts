export type ProblemDetail = {
  type?: string;
  title?: string;
  status?: number;
  detail?: string;
  instance?: string;
  [key: string]: unknown;
};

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
    case 0: return "Não foi possível conectar ao servidor.";
    case 400: return "Dados inválidos.";
    case 401: return "Não autenticado.";
    case 409: return "Conflito.";
    default:
      return status >= 500 && status <= 599
        ? "Erro no servidor. Tente novamente."
        : `Falha na requisição (HTTP ${status}).`;
  }
}
