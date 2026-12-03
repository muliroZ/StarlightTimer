type GlobalComAudio = typeof globalThis & {
  webkitAudioContext?: new () => AudioContext;
};

const DURACAO_ALERTA_SEGUNDOS = 1.2;
const ATRASO_FECHAMENTO_MS = (DURACAO_ALERTA_SEGUNDOS + 0.5) * 1000;

export function deveTocarAlerta(config: { somHabilitado: boolean } | null): boolean {
  return config?.somHabilitado === true;
}

function criarContextoPadrao(): AudioContext | null {
  const escopo = globalThis as GlobalComAudio;
  const Construtor = escopo.AudioContext ?? escopo.webkitAudioContext;
  if (typeof Construtor !== "function") return null;
  return new Construtor();
}

function fecharSeguro(ctx: AudioContext): void {
  try {
    const promessa = ctx.close?.();
    if (promessa && typeof promessa.catch === "function") {
      void promessa.catch(() => undefined);
    }
  } catch {
    return;
  }
}

export function tocarAlertaSupernova(
  criarContexto?: () => AudioContext,
  atrasoFechamentoMs = ATRASO_FECHAMENTO_MS,
): void {
  let ctx: AudioContext | null;
  try {
    ctx = criarContexto ? criarContexto() : criarContextoPadrao();
  } catch {
    return;
  }
  if (!ctx) return;

  const contextoAtual = ctx;
  let fechado = false;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  const fecharUmaVez = () => {
    if (fechado) return;
    fechado = true;
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    fecharSeguro(contextoAtual);
  };

  try {
    const promessaResume = contextoAtual.resume?.();
    if (promessaResume && typeof promessaResume.catch === "function") {
      void promessaResume.catch(() => undefined);
    }
  } catch {
    void 0;
  }

  try {
    const inicio = contextoAtual.currentTime;
    const duracao = DURACAO_ALERTA_SEGUNDOS;

    const ganhoMaster = contextoAtual.createGain();
    ganhoMaster.gain.setValueAtTime(0.0001, inicio);
    ganhoMaster.gain.exponentialRampToValueAtTime(0.18, inicio + 0.08);
    ganhoMaster.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
    ganhoMaster.connect(contextoAtual.destination);

    const oscFundamental = contextoAtual.createOscillator();
    oscFundamental.type = "sine";
    oscFundamental.frequency.setValueAtTime(523.25, inicio);
    oscFundamental.frequency.exponentialRampToValueAtTime(659.25, inicio + 0.45);
    oscFundamental.connect(ganhoMaster);

    const oscHarmonico = contextoAtual.createOscillator();
    oscHarmonico.type = "triangle";
    oscHarmonico.frequency.setValueAtTime(783.99, inicio + 0.06);
    oscHarmonico.frequency.exponentialRampToValueAtTime(1046.5, inicio + 0.55);

    const ganhoHarmonico = contextoAtual.createGain();
    ganhoHarmonico.gain.setValueAtTime(0.0001, inicio);
    ganhoHarmonico.gain.exponentialRampToValueAtTime(0.35, inicio + 0.14);
    ganhoHarmonico.gain.exponentialRampToValueAtTime(0.0001, inicio + duracao);
    oscHarmonico.connect(ganhoHarmonico);
    ganhoHarmonico.connect(ganhoMaster);

    oscHarmonico.onended = fecharUmaVez;
    timeoutId = setTimeout(fecharUmaVez, atrasoFechamentoMs);

    oscFundamental.start(inicio);
    oscHarmonico.start(inicio + 0.06);
    oscFundamental.stop(inicio + duracao);
    oscHarmonico.stop(inicio + duracao);
  } catch {
    fecharUmaVez();
  }
}
