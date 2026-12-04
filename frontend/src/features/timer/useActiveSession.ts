import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError, falhaTransitoria } from "../../app/shared/api/client";
import { listarHistorico } from "../history/historyApi";
import type { PaginaSessoes } from "../history/historyApi";
import { buscarProgressao } from "../profile/profileApi";
import { deveTocarAlerta, prepararAudio, tocarAlertaSupernova } from "../rewards/alertaSupernova";
import {
  montarRecompensa,
  recompensaPorDiferenca,
  snapshotDe,
} from "../rewards/recompensas";
import type { ResumoRecompensa, SnapshotProgressao } from "../rewards/recompensas";
import {
  gravarPendente,
  lerPendente,
  limparPendente,
  resolverCandidatoAusente,
} from "../rewards/registroRecompensa";
import {
  buscarConfiguracoes,
  buscarSessaoAtiva,
  iniciarSessao,
  transicionarSessao,
} from "./sessionApi";
import type { ConfiguracoesTimer, TipoSessao } from "./sessionApi";
import {
  criarAncora,
  DESCANSO_PADRAO_SEGUNDOS,
  esperaReconexaoSegundos,
  FOCO_PADRAO_SEGUNDOS,
  LIMITE_PAUSA_SEGUNDOS,
  segundosDecorridos,
  segundosDePausaAcumulados,
} from "./timerClock";
import type { Ancora } from "./timerClock";

export type Conclusao = {
  sessaoId: string;
  diaLocal: string;
  tipoSessao: TipoSessao;
  resumo: ResumoRecompensa | null;
  origem: "ao-vivo" | "ausente";
};

export type RecompensaDuranteDescanso = Conclusao & {
  descansoSessaoId: string;
};

export type EstadoSessao =
  | { tipo: "carregando" }
  | { tipo: "ocioso" }
  | { tipo: "ativo"; ancora: Ancora }
  | { tipo: "finalizando"; ancora: Ancora; proximaTentativaEm: number }
  | ({ tipo: "concluido" } & Conclusao)
  | { tipo: "erro"; mensagem: string };

export type UseActiveSessionResult = {
  estado: EstadoSessao;
  agoraMs: number;
  configuracoes: ConfiguracoesTimer;
  emVoo: boolean;
  semConexao: boolean;
  aviso: string | null;
  versaoResumo: number;
  recompensaDuranteDescanso: RecompensaDuranteDescanso | null;
  iniciarFoco: () => Promise<void>;
  iniciarDescanso: () => Promise<void>;
  pausar: () => Promise<void>;
  retomar: () => Promise<void>;
  resetar: () => Promise<void>;
  continuar: () => void;
  tentarNovamente: () => Promise<void>;
  tentarConcluirAgora: () => void;
  limparAviso: () => void;
  dispensarRecompensa: () => void;
};

type OrigemSync = "inicial" | "janela" | "recuperacao";

const INTERVALO_TICK_MS = 250;
const TOLERANCIA_CONCLUSAO_SEGUNDOS = 5;
const MAX_TENTATIVAS_409 = 5;
const RETRY_PADRAO_SEGUNDOS = 2;
const RETRY_MIN_SEGUNDOS = 1;
const RETRY_MAX_SEGUNDOS = 30;
const MENSAGEM_PAUSA_LONGA = "Ciclo perdido por pausa longa.";

function mensagemDeErro(erro: unknown, fallback: string): string {
  return erro instanceof ApiError && erro.message ? erro.message : fallback;
}

function segundosEspera409(erro: ApiError): number {
  const bruto = erro.problem?.segundosRestantes;
  if (typeof bruto !== "number" || !Number.isFinite(bruto) || bruto <= 0) {
    return RETRY_PADRAO_SEGUNDOS;
  }
  return Math.min(RETRY_MAX_SEGUNDOS, Math.max(RETRY_MIN_SEGUNDOS, Math.ceil(bruto)));
}

export function useActiveSession(): UseActiveSessionResult {
  const [estado, setEstado] = useState<EstadoSessao>({ tipo: "carregando" });
  const [agoraMs, setAgoraMs] = useState<number>(() => Date.now());
  const [configuracoes, setConfiguracoes] = useState<ConfiguracoesTimer>({
    usuarioId: null,
    focoEmSegundos: FOCO_PADRAO_SEGUNDOS,
    pausaEmSegundos: DESCANSO_PADRAO_SEGUNDOS,
    somHabilitado: false,
    iniciarPausaAuto: false,
  });
  const [emVoo, setEmVoo] = useState(false);
  const [semConexao, setSemConexao] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [versaoResumo, setVersaoResumo] = useState(0);
  const [recompensaDuranteDescanso, setRecompensaDuranteDescanso] = useState<RecompensaDuranteDescanso | null>(null);

  const mountedRef = useRef(true);
  const epochRef = useRef(0);
  const estadoRef = useRef<EstadoSessao>({ tipo: "carregando" });
  const emVooRef = useRef(false);
  const semConexaoRef = useRef(false);
  const usuarioIdRef = useRef<string | null>(null);
  const configCarregadaRef = useRef<{ somHabilitado: boolean; iniciarPausaAuto: boolean } | null>(null);
  const configPromessaRef = useRef<Promise<void> | null>(null);
  const syncControllerRef = useRef<AbortController | null>(null);
  const mutationControllerRef = useRef<AbortController | null>(null);
  const snapshotControllerRef = useRef<AbortController | null>(null);
  const snapshotAntesRef = useRef<{ sessaoId: string; antes: SnapshotProgressao | null } | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conclusaoEnviadaParaIdRef = useRef<string | null>(null);
  const tentativas409Ref = useRef(0);
  const tentativasConexaoRef = useRef(0);

  const limparRetry = useCallback(() => {
    if (retryTimeoutRef.current !== null) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  const cancelarSnapshot = useCallback(() => {
    snapshotControllerRef.current?.abort();
    snapshotControllerRef.current = null;
  }, []);

  const limparRegistroAtivo = useCallback(() => {
    cancelarSnapshot();
    snapshotAntesRef.current = null;
    const usuarioId = usuarioIdRef.current;
    if (usuarioId) {
      limparPendente(usuarioId);
    }
  }, [cancelarSnapshot]);

  const capturarSnapshotEmSegundoPlano = useCallback((sessaoId: string, preservarExistente: boolean) => {
    const usuarioId = usuarioIdRef.current;
    if (preservarExistente) {
      const memoria = snapshotAntesRef.current;
      if (memoria !== null && memoria.sessaoId === sessaoId && memoria.antes !== null) {
        if (usuarioId) {
          gravarPendente(usuarioId, { sessaoId, antes: memoria.antes });
        }
        return;
      }

      const existente = usuarioId ? lerPendente(usuarioId) : null;
      if (existente && existente.sessaoId === sessaoId) {
        if (snapshotAntesRef.current?.sessaoId !== sessaoId || snapshotAntesRef.current.antes === null) {
          snapshotAntesRef.current = { sessaoId, antes: existente.antes };
        }
        if (existente.antes !== null) return;
        if (snapshotControllerRef.current !== null) return;
      }
    }

    cancelarSnapshot();
    snapshotAntesRef.current = { sessaoId, antes: null };
    if (usuarioId) {
      gravarPendente(usuarioId, { sessaoId, antes: null });
    }

    const snapController = new AbortController();
    snapshotControllerRef.current = snapController;

    void buscarProgressao(snapController.signal)
      .then((progressao) => {
        if (!mountedRef.current || snapController.signal.aborted || snapshotControllerRef.current !== snapController) {
          return;
        }
        const atual = estadoRef.current;
        if (
          (atual.tipo !== "ativo" && atual.tipo !== "finalizando")
          || atual.ancora.sessao.id !== sessaoId
        ) {
          return;
        }
        const antes = snapshotDe(progressao);
        snapshotAntesRef.current = { sessaoId, antes };
        const usuarioAtual = usuarioIdRef.current;
        if (usuarioAtual) {
          gravarPendente(usuarioAtual, { sessaoId, antes });
        }
      })
      .catch(() => undefined)
      .finally(() => {
        if (snapshotControllerRef.current === snapController) {
          snapshotControllerRef.current = null;
        }
      });
  }, [cancelarSnapshot]);

  const atualizarEstado = useCallback((proximo: EstadoSessao) => {
    estadoRef.current = proximo;
    setEstado(proximo);
  }, []);

  const definirEmVoo = useCallback((ativo: boolean) => {
    emVooRef.current = ativo;
    setEmVoo(ativo);
  }, []);

  const definirSemConexao = useCallback((offline: boolean) => {
    semConexaoRef.current = offline;
    setSemConexao(offline);
  }, []);

  const concluirSessaoRef = useRef<(ancora: Ancora) => Promise<void>>(async () => {});
  const iniciarDescansoAutomaticoRef = useRef<(conclusao: Conclusao) => Promise<void>>(async () => {});

  const agendarReconexaoConclusao = useCallback((ancora: Ancora) => {
    limparRetry();
    tentativasConexaoRef.current += 1;
    const esperaSegundos = esperaReconexaoSegundos(tentativasConexaoRef.current);
    const agora = Date.now();
    setAgoraMs(agora);
    const proximaTentativaEm = agora + esperaSegundos * 1000;
    atualizarEstado({ tipo: "finalizando", ancora, proximaTentativaEm });

    retryTimeoutRef.current = setTimeout(() => {
      retryTimeoutRef.current = null;
      if (!mountedRef.current) return;
      const atual = estadoRef.current;
      if (atual.tipo !== "finalizando" || atual.ancora.sessao.id !== ancora.sessao.id) return;
      conclusaoEnviadaParaIdRef.current = null;
      void concluirSessaoRef.current(ancora);
    }, esperaSegundos * 1000);
  }, [atualizarEstado, limparRetry]);

  const sincronizar = useCallback(async (origem: OrigemSync) => {
    if (!mountedRef.current) return;
    if (origem === "janela") {
      if (emVooRef.current) return;
      const atual = estadoRef.current.tipo;
      if (atual !== "ativo" && atual !== "finalizando" && atual !== "ocioso") return;
      if (syncControllerRef.current !== null) return;
    }

    syncControllerRef.current?.abort();
    const controller = new AbortController();
    syncControllerRef.current = controller;

    const epoch = ++epochRef.current;

    try {
      const sessao = await buscarSessaoAtiva(controller.signal);
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      if (usuarioIdRef.current === null && configPromessaRef.current !== null) {
        await configPromessaRef.current;
        if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;
      }

      limparRetry();
      definirSemConexao(false);
      tentativasConexaoRef.current = 0;
      tentativas409Ref.current = 0;

      const agora = Date.now();
      setAgoraMs(agora);

      if (sessao !== null) {
        conclusaoEnviadaParaIdRef.current = null;
        atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
        capturarSnapshotEmSegundoPlano(sessao.id, true);
        return;
      }

      const anterior = estadoRef.current;
      const tinhaAtiva = anterior.tipo === "ativo" || anterior.tipo === "finalizando";
      const sessaoAnterior = tinhaAtiva ? anterior.ancora.sessao : null;

      if (sessaoAnterior !== null) {
        conclusaoEnviadaParaIdRef.current = sessaoAnterior.id;
      } else {
        conclusaoEnviadaParaIdRef.current = null;
      }

      const usuarioId = usuarioIdRef.current;
      const pendenteStorage = usuarioId ? lerPendente(usuarioId) : null;
      const candidato = resolverCandidatoAusente(pendenteStorage, sessaoAnterior?.id ?? null);
      const candidatoSessaoId = candidato?.sessaoId ?? null;
      const candidatoAntes = candidato?.antes ?? null;

      if (candidatoSessaoId !== null) {
        let paginaHistorico: PaginaSessoes | null = null;
        let erroHistorico = false;
        try {
          paginaHistorico = await listarHistorico(0, {}, controller.signal);
        } catch {
          erroHistorico = true;
        }
        if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

        if (erroHistorico) {
          if (tinhaAtiva && sessaoAnterior !== null) {
            const decorridos = segundosDecorridos(anterior.ancora, agora);
            const pausaAcumulada = segundosDePausaAcumulados(anterior.ancora, agora);
            setVersaoResumo((v) => v + 1);

            if (
              (anterior.tipo === "finalizando" || sessaoAnterior.status === "RUNNING")
              && decorridos >= sessaoAnterior.duracaoPlanejada - TOLERANCIA_CONCLUSAO_SEGUNDOS
            ) {
              limparRegistroAtivo();
              conclusaoEnviadaParaIdRef.current = null;
              setAviso(null);
              atualizarEstado({
                tipo: "concluido",
                sessaoId: sessaoAnterior.id,
                diaLocal: sessaoAnterior.diaLocal,
                tipoSessao: sessaoAnterior.tipo,
                resumo: null,
                origem: "ausente",
              });
              return;
            }

            if (sessaoAnterior.status === "PAUSED" && pausaAcumulada > LIMITE_PAUSA_SEGUNDOS) {
              conclusaoEnviadaParaIdRef.current = null;
              setAviso(MENSAGEM_PAUSA_LONGA);
              atualizarEstado({ tipo: "ocioso" });
              return;
            }
          }

          conclusaoEnviadaParaIdRef.current = null;
          atualizarEstado({ tipo: "ocioso" });
          if (origem === "recuperacao") {
            setVersaoResumo((v) => v + 1);
          }
          return;
        }

        const encontrada = paginaHistorico?.itens.find((item) => item.id === candidatoSessaoId) ?? null;

        if (encontrada !== null && encontrada.status === "COMPLETED") {
          let resumo: ResumoRecompensa | null = null;
          if (encontrada.recompensa || candidatoAntes !== null) {
            const depois = await buscarProgressao(controller.signal).catch(() => null);
            if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;
            if (encontrada.recompensa) {
              resumo = montarRecompensa(encontrada.recompensa, candidatoAntes, depois);
            } else if (candidatoAntes !== null && depois !== null) {
              resumo = recompensaPorDiferenca(candidatoAntes, depois);
            }
          }

          limparRegistroAtivo();
          conclusaoEnviadaParaIdRef.current = null;
          setAviso(null);
          setVersaoResumo((v) => v + 1);
          atualizarEstado({
            tipo: "concluido",
            sessaoId: encontrada.id,
            diaLocal: encontrada.diaLocal,
            tipoSessao: encontrada.tipo,
            resumo,
            origem: "ausente",
          });
          return;
        }

        limparRegistroAtivo();
      }

      conclusaoEnviadaParaIdRef.current = null;

      if (tinhaAtiva && sessaoAnterior !== null) {
        const pausaAcumulada = segundosDePausaAcumulados(anterior.ancora, agora);
        setVersaoResumo((v) => v + 1);

        if (sessaoAnterior.status === "PAUSED" && pausaAcumulada > LIMITE_PAUSA_SEGUNDOS) {
          setAviso(MENSAGEM_PAUSA_LONGA);
          atualizarEstado({ tipo: "ocioso" });
          return;
        }

        atualizarEstado({ tipo: "ocioso" });
        return;
      }

      atualizarEstado({ tipo: "ocioso" });
      if (origem === "recuperacao") {
        setVersaoResumo((v) => v + 1);
      }
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;
      if (falhaTransitoria(erro)) {
        definirSemConexao(true);
        if (origem === "janela") return;
        const atual = estadoRef.current;
        if (atual.tipo === "ativo") return;
        if (atual.tipo === "finalizando") {
          if (retryTimeoutRef.current === null) {
            conclusaoEnviadaParaIdRef.current = null;
            agendarReconexaoConclusao(atual.ancora);
          }
          return;
        }
      } else if (erro instanceof ApiError) {
        definirSemConexao(false);
        tentativasConexaoRef.current = 0;
        if (origem === "janela") return;
      } else if (origem === "janela") {
        return;
      }
      limparRetry();
      atualizarEstado({
        tipo: "erro",
        mensagem: mensagemDeErro(erro, "Não foi possível carregar o estado do timer."),
      });
    } finally {
      if (syncControllerRef.current === controller) {
        syncControllerRef.current = null;
      }
    }
  }, [agendarReconexaoConclusao, atualizarEstado, capturarSnapshotEmSegundoPlano, definirSemConexao, limparRegistroAtivo, limparRetry]);

  const concluirSessao = useCallback(async (ancora: Ancora) => {
    if (!mountedRef.current) return;
    if (conclusaoEnviadaParaIdRef.current === ancora.sessao.id) return;

    conclusaoEnviadaParaIdRef.current = ancora.sessao.id;
    limparRetry();
    syncControllerRef.current?.abort();
    mutationControllerRef.current?.abort();
    cancelarSnapshot();

    const controller = new AbortController();
    mutationControllerRef.current = controller;
    const epoch = ++epochRef.current;
    definirEmVoo(true);

    try {
      const concluida = await transicionarSessao(ancora.sessao.id, "COMPLETED", controller.signal);
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirSemConexao(false);
      tentativasConexaoRef.current = 0;
      tentativas409Ref.current = 0;

      if (deveTocarAlerta(configCarregadaRef.current)) {
        tocarAlertaSupernova();
      }

      const usuarioId = usuarioIdRef.current;
      const registro = usuarioId ? lerPendente(usuarioId) : null;
      const antesMemoria = snapshotAntesRef.current?.sessaoId === concluida.id
        ? snapshotAntesRef.current.antes
        : null;
      const antesRegistro = registro?.sessaoId === concluida.id ? registro.antes : null;
      const antes = antesMemoria ?? antesRegistro;

      let resumo: ResumoRecompensa | null = null;
      if (concluida.recompensa !== null) {
        const depois = await buscarProgressao(controller.signal).catch(() => null);
        if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;
        resumo = montarRecompensa(concluida.recompensa, antes, depois);
      }

      limparRegistroAtivo();
      definirEmVoo(false);
      setAviso(null);
      setVersaoResumo((v) => v + 1);
      const conclusao: Conclusao = {
        sessaoId: concluida.id,
        diaLocal: concluida.diaLocal,
        tipoSessao: concluida.tipo,
        resumo,
        origem: "ao-vivo",
      };
      atualizarEstado({ tipo: "concluido", ...conclusao });

      if (concluida.tipo === "FOCUS" && configCarregadaRef.current?.iniciarPausaAuto === true) {
        void iniciarDescansoAutomaticoRef.current(conclusao);
      }
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);

      if (falhaTransitoria(erro)) {
        definirSemConexao(true);
        conclusaoEnviadaParaIdRef.current = null;
        agendarReconexaoConclusao(ancora);
        return;
      }

      if (erro instanceof ApiError) {
        definirSemConexao(false);
        tentativasConexaoRef.current = 0;
      }

      if (erro instanceof ApiError && erro.status === 409) {
        tentativas409Ref.current += 1;
        if (tentativas409Ref.current >= MAX_TENTATIVAS_409) {
          conclusaoEnviadaParaIdRef.current = null;
          void sincronizar("recuperacao");
          return;
        }

        const esperaSegundos = segundosEspera409(erro);
        const agora = Date.now();
        setAgoraMs(agora);
        const proximaTentativaEm = agora + esperaSegundos * 1000;
        atualizarEstado({ tipo: "finalizando", ancora, proximaTentativaEm });

        retryTimeoutRef.current = setTimeout(() => {
          retryTimeoutRef.current = null;
          if (!mountedRef.current) return;
          const atual = estadoRef.current;
          if (atual.tipo !== "finalizando" || atual.ancora.sessao.id !== ancora.sessao.id) return;
          conclusaoEnviadaParaIdRef.current = null;
          void concluirSessaoRef.current(ancora);
        }, esperaSegundos * 1000);
        return;
      }

      if (erro instanceof ApiError && (erro.status === 422 || erro.status === 404)) {
        conclusaoEnviadaParaIdRef.current = null;
        void sincronizar("recuperacao");
        return;
      }

      conclusaoEnviadaParaIdRef.current = null;
      atualizarEstado({
        tipo: "erro",
        mensagem: mensagemDeErro(erro, "Não foi possível finalizar o ciclo."),
      });
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
        if (mountedRef.current) {
          definirEmVoo(false);
        }
      }
    }
  }, [agendarReconexaoConclusao, atualizarEstado, cancelarSnapshot, definirEmVoo, definirSemConexao, limparRegistroAtivo, limparRetry, sincronizar]);

  useEffect(() => {
    concluirSessaoRef.current = concluirSessao;
  }, [concluirSessao]);

  useEffect(() => {
    mountedRef.current = true;
    const configController = new AbortController();

    const configPromessa = buscarConfiguracoes(configController.signal)
      .then((dados) => {
        if (!mountedRef.current || configController.signal.aborted) return;
        usuarioIdRef.current = dados.usuarioId;
        configCarregadaRef.current = {
          somHabilitado: dados.somHabilitado,
          iniciarPausaAuto: dados.iniciarPausaAuto,
        };
        setConfiguracoes((atual) => ({
          usuarioId: dados.usuarioId,
          focoEmSegundos: dados.focoEmSegundos > 0 ? dados.focoEmSegundos : atual.focoEmSegundos,
          pausaEmSegundos: dados.pausaEmSegundos > 0 ? dados.pausaEmSegundos : atual.pausaEmSegundos,
          somHabilitado: dados.somHabilitado,
          iniciarPausaAuto: dados.iniciarPausaAuto,
        }));

        const atual = estadoRef.current;
        if (
          dados.usuarioId
          && snapshotAntesRef.current !== null
          && (atual.tipo === "ativo" || atual.tipo === "finalizando")
          && atual.ancora.sessao.id === snapshotAntesRef.current.sessaoId
        ) {
          const existente = lerPendente(dados.usuarioId);
          if (!existente || existente.sessaoId !== snapshotAntesRef.current.sessaoId || existente.antes === null) {
            gravarPendente(dados.usuarioId, snapshotAntesRef.current);
          }
        }
      })
      .catch(() => undefined);

    configPromessaRef.current = configPromessa;

    void Promise.resolve().then(() => sincronizar("inicial"));

    return () => {
      mountedRef.current = false;
      configController.abort();
      syncControllerRef.current?.abort();
      mutationControllerRef.current?.abort();
      snapshotControllerRef.current?.abort();
      limparRetry();
    };
  }, [limparRetry, sincronizar]);

  const tentarConcluirAgora = useCallback(() => {
    if (!mountedRef.current || emVooRef.current || !semConexaoRef.current) return;
    const atual = estadoRef.current;
    if (atual.tipo !== "finalizando") return;
    limparRetry();
    conclusaoEnviadaParaIdRef.current = null;
    void concluirSessaoRef.current(atual.ancora);
  }, [limparRetry]);

  useEffect(() => {
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") {
        void sincronizar("janela");
      }
    };
    const aoFocarJanela = () => {
      void sincronizar("janela");
    };
    const aoFicarOnline = () => {
      if (estadoRef.current.tipo === "finalizando") {
        tentarConcluirAgora();
        return;
      }
      void sincronizar("janela");
    };

    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("focus", aoFocarJanela);
    window.addEventListener("online", aoFicarOnline);

    return () => {
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("focus", aoFocarJanela);
      window.removeEventListener("online", aoFicarOnline);
    };
  }, [sincronizar, tentarConcluirAgora]);

  useEffect(() => {
    if (estado.tipo !== "ativo") return;

    const ancora = estado.ancora;
    const id = setInterval(() => {
      if (!mountedRef.current) return;
      const agora = Date.now();
      setAgoraMs(agora);

      if (
        ancora.sessao.status === "RUNNING"
        && !emVooRef.current
        && conclusaoEnviadaParaIdRef.current !== ancora.sessao.id
        && segundosDecorridos(ancora, agora) >= ancora.sessao.duracaoPlanejada
      ) {
        void concluirSessao(ancora);
      }
    }, INTERVALO_TICK_MS);

    return () => clearInterval(id);
  }, [concluirSessao, estado]);

  const prepararAudioSeHabilitado = useCallback(() => {
    if (deveTocarAlerta(configCarregadaRef.current)) {
      prepararAudio();
    }
  }, []);

  const iniciar = useCallback(async (tipo: "FOCUS" | "SHORT_BREAK", recompensaAnterior: Conclusao | null = null) => {
    if (!mountedRef.current || emVooRef.current) return;

    limparRetry();
    syncControllerRef.current?.abort();
    mutationControllerRef.current?.abort();

    const controller = new AbortController();
    mutationControllerRef.current = controller;
    const epoch = ++epochRef.current;
    definirEmVoo(true);
    setAviso(null);

    try {
      const sessao = await iniciarSessao(tipo, controller.signal);
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      const agora = Date.now();
      setAgoraMs(agora);
      definirSemConexao(false);
      tentativasConexaoRef.current = 0;
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      definirEmVoo(false);
      setRecompensaDuranteDescanso(
        recompensaAnterior !== null ? { ...recompensaAnterior, descansoSessaoId: sessao.id } : null,
      );
      atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
      capturarSnapshotEmSegundoPlano(sessao.id, false);
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
      if (falhaTransitoria(erro)) {
        definirSemConexao(true);
        return;
      }
      if (erro instanceof ApiError) {
        definirSemConexao(false);
        tentativasConexaoRef.current = 0;
      }
      if (erro instanceof ApiError && erro.status === 409) {
        void sincronizar("recuperacao");
        return;
      }

      setAviso(mensagemDeErro(erro, "Não foi possível iniciar o ciclo."));
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
      }
    }
  }, [atualizarEstado, capturarSnapshotEmSegundoPlano, definirEmVoo, definirSemConexao, limparRetry, sincronizar]);

  useEffect(() => {
    iniciarDescansoAutomaticoRef.current = (conclusao) => iniciar("SHORT_BREAK", conclusao);
  }, [iniciar]);

  const iniciarFoco = useCallback(() => {
    prepararAudioSeHabilitado();
    return iniciar("FOCUS");
  }, [iniciar, prepararAudioSeHabilitado]);
  const iniciarDescanso = useCallback(() => {
    prepararAudioSeHabilitado();
    return iniciar("SHORT_BREAK");
  }, [iniciar, prepararAudioSeHabilitado]);

  const pausar = useCallback(async () => {
    if (!mountedRef.current || emVooRef.current) return;
    const atual = estadoRef.current;
    if (atual.tipo !== "ativo" || atual.ancora.sessao.tipo !== "FOCUS" || atual.ancora.sessao.status !== "RUNNING") {
      return;
    }

    limparRetry();
    syncControllerRef.current?.abort();
    mutationControllerRef.current?.abort();

    const controller = new AbortController();
    mutationControllerRef.current = controller;
    const epoch = ++epochRef.current;
    definirEmVoo(true);
    setAviso(null);

    try {
      const sessao = await transicionarSessao(atual.ancora.sessao.id, "PAUSED", controller.signal);
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      const agora = Date.now();
      setAgoraMs(agora);
      definirSemConexao(false);
      tentativasConexaoRef.current = 0;
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      definirEmVoo(false);
      atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
      if (falhaTransitoria(erro)) {
        definirSemConexao(true);
        return;
      }
      if (erro instanceof ApiError) {
        definirSemConexao(false);
        tentativasConexaoRef.current = 0;
      }
      if (erro instanceof ApiError && (erro.status === 422 || erro.status === 404)) {
        void sincronizar("recuperacao");
        return;
      }

      setAviso(mensagemDeErro(erro, "Não foi possível pausar o ciclo."));
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
      }
    }
  }, [atualizarEstado, definirEmVoo, definirSemConexao, limparRetry, sincronizar]);

  const retomar = useCallback(async () => {
    if (!mountedRef.current || emVooRef.current) return;
    const atual = estadoRef.current;
    if (atual.tipo !== "ativo" || atual.ancora.sessao.status !== "PAUSED") return;
    prepararAudioSeHabilitado();

    limparRetry();
    syncControllerRef.current?.abort();
    mutationControllerRef.current?.abort();

    const controller = new AbortController();
    mutationControllerRef.current = controller;
    const epoch = ++epochRef.current;
    definirEmVoo(true);
    setAviso(null);

    try {
      const sessao = await transicionarSessao(atual.ancora.sessao.id, "RUNNING", controller.signal);
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      const agora = Date.now();
      setAgoraMs(agora);
      definirSemConexao(false);
      tentativasConexaoRef.current = 0;
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      definirEmVoo(false);

      if (sessao.status === "ABANDONED") {
        limparRegistroAtivo();
        setAviso(MENSAGEM_PAUSA_LONGA);
        setVersaoResumo((v) => v + 1);
        atualizarEstado({ tipo: "ocioso" });
        return;
      }

      atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
      if (falhaTransitoria(erro)) {
        definirSemConexao(true);
        return;
      }
      if (erro instanceof ApiError) {
        definirSemConexao(false);
        tentativasConexaoRef.current = 0;
      }
      if (erro instanceof ApiError && (erro.status === 422 || erro.status === 404)) {
        void sincronizar("recuperacao");
        return;
      }

      setAviso(mensagemDeErro(erro, "Não foi possível retomar o ciclo."));
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
      }
    }
  }, [atualizarEstado, definirEmVoo, definirSemConexao, limparRegistroAtivo, limparRetry, prepararAudioSeHabilitado, sincronizar]);

  const resetar = useCallback(async () => {
    if (!mountedRef.current || emVooRef.current) return;
    const atual = estadoRef.current;
    if (atual.tipo !== "ativo") return;

    limparRetry();
    syncControllerRef.current?.abort();
    mutationControllerRef.current?.abort();

    const controller = new AbortController();
    mutationControllerRef.current = controller;
    const epoch = ++epochRef.current;
    definirEmVoo(true);
    setAviso(null);

    try {
      await transicionarSessao(atual.ancora.sessao.id, "ABANDONED", controller.signal);
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirSemConexao(false);
      tentativasConexaoRef.current = 0;
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      limparRegistroAtivo();
      definirEmVoo(false);
      setVersaoResumo((v) => v + 1);
      atualizarEstado({ tipo: "ocioso" });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
      if (falhaTransitoria(erro)) {
        definirSemConexao(true);
        return;
      }
      if (erro instanceof ApiError) {
        definirSemConexao(false);
        tentativasConexaoRef.current = 0;
      }
      if (erro instanceof ApiError && (erro.status === 422 || erro.status === 404)) {
        void sincronizar("recuperacao");
        return;
      }

      setAviso(mensagemDeErro(erro, "Não foi possível encerrar o ciclo."));
    } finally {
      if (mutationControllerRef.current === controller) {
        mutationControllerRef.current = null;
      }
    }
  }, [atualizarEstado, definirEmVoo, definirSemConexao, limparRegistroAtivo, limparRetry, sincronizar]);

  const continuar = useCallback(() => {
    setAviso(null);
    atualizarEstado({ tipo: "ocioso" });
  }, [atualizarEstado]);

  const tentarNovamente = useCallback(async () => {
    setAviso(null);
    atualizarEstado({ tipo: "carregando" });
    await sincronizar("recuperacao");
  }, [atualizarEstado, sincronizar]);

  const limparAviso = useCallback(() => {
    setAviso(null);
  }, []);

  const dispensarRecompensa = useCallback(() => {
    setRecompensaDuranteDescanso(null);
  }, []);

  return {
    estado,
    agoraMs,
    configuracoes,
    emVoo,
    semConexao,
    aviso,
    versaoResumo,
    recompensaDuranteDescanso,
    iniciarFoco,
    iniciarDescanso,
    pausar,
    retomar,
    resetar,
    continuar,
    tentarNovamente,
    tentarConcluirAgora,
    limparAviso,
    dispensarRecompensa,
  };
}
