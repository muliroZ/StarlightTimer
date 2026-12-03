export const FOCUS_MIN_MINUTES = 15;
export const FOCUS_MAX_MINUTES = 90;
export const FOCUS_STEP_MINUTES = 5;

export const BREAK_MIN_MINUTES = 3;
export const BREAK_MAX_MINUTES = 15;
export const BREAK_STEP_MINUTES = 1;

export type ConfigFormValues = {
  focoMinutos: number;
  pausaMinutos: number;
  iniciarPausaAuto: boolean;
  somHabilitado: boolean;
  fusoHorario: string;
};

export type ConfigFormErrors = Partial<Record<keyof ConfigFormValues, string>>;

export function clampFocusMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 25;
  const clamped = Math.min(FOCUS_MAX_MINUTES, Math.max(FOCUS_MIN_MINUTES, minutes));
  const offset = clamped - FOCUS_MIN_MINUTES;
  return FOCUS_MIN_MINUTES + Math.round(offset / FOCUS_STEP_MINUTES) * FOCUS_STEP_MINUTES;
}

export function clampBreakMinutes(minutes: number): number {
  if (!Number.isFinite(minutes)) return 5;
  return Math.min(BREAK_MAX_MINUTES, Math.max(BREAK_MIN_MINUTES, Math.round(minutes)));
}

export function isValidIanaTimeZone(timeZone: string): boolean {
  const trimmed = timeZone.trim();
  if (!trimmed || trimmed.length > 40) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: trimmed });
    return true;
  } catch {
    return false;
  }
}

export function validateConfigForm(values: ConfigFormValues): ConfigFormErrors {
  const errors: ConfigFormErrors = {};

  if (
    !Number.isInteger(values.focoMinutos) ||
    values.focoMinutos < FOCUS_MIN_MINUTES ||
    values.focoMinutos > FOCUS_MAX_MINUTES ||
    values.focoMinutos % FOCUS_STEP_MINUTES !== 0
  ) {
    errors.focoMinutos = "Escolha entre 15 e 90 minutos, em passos de 5.";
  }

  if (
    !Number.isInteger(values.pausaMinutos) ||
    values.pausaMinutos < BREAK_MIN_MINUTES ||
    values.pausaMinutos > BREAK_MAX_MINUTES
  ) {
    errors.pausaMinutos = "Escolha entre 3 e 15 minutos.";
  }

  const fuso = values.fusoHorario.trim();
  if (!fuso) {
    errors.fusoHorario = "Informe o fuso horário.";
  } else if (fuso.length > 40) {
    errors.fusoHorario = "Use um fuso horário de até 40 caracteres.";
  } else if (!isValidIanaTimeZone(fuso)) {
    errors.fusoHorario = "Informe um fuso horário IANA válido (ex.: America/Sao_Paulo).";
  }

  return errors;
}
