export type LoginInput = {
  email: string;
  senha: string;
};

export type CadastroInput = LoginInput & {
  nomeExibido: string;
  fusoHorario: string;
};

export function validateLogin({ email, senha }: LoginInput): Partial<Record<keyof LoginInput, string>> {
  const errors: Partial<Record<keyof LoginInput, string>> = {};

  if (!email.trim()) errors.email = "Informe o e-mail.";
  if (!senha.trim()) errors.senha = "Informe a senha.";

  return errors;
}

export function validateCadastro(input: CadastroInput): Partial<Record<keyof CadastroInput, string>> {
  const { email, senha, nomeExibido, fusoHorario } = input;
  const errors: Partial<Record<keyof CadastroInput, string>> = validateLogin(input);

  if (!errors.email && (email.length > 255 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) {
    errors.email = "Informe um e-mail válido de até 255 caracteres.";
  }
  if (!errors.senha) {
    if (senha.length < 8) errors.senha = "Use pelo menos 8 caracteres.";
    else if (new TextEncoder().encode(senha).length > 72) errors.senha = "Use uma senha de até 72 bytes.";
  }
  if (!nomeExibido.trim()) errors.nomeExibido = "Informe o nome exibido.";
  else if (nomeExibido.length > 50) errors.nomeExibido = "Use um nome de até 50 caracteres.";
  if (!fusoHorario.trim()) errors.fusoHorario = "Informe o fuso horário.";
  else if (fusoHorario.length > 40) errors.fusoHorario = "Use um fuso horário de até 40 caracteres.";

  return errors;
}

export function defaultTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
}
