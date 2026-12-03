import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "../../app/shared/api/client";
import {
  buscarConfiguracoes,
  buscarSessaoAtiva,
  iniciarSessao,
  transicionarSessao,
} from "./sessionApi";
import type { ConfiguracoesTimer, Recompensa, TipoSessao } from "./sessionApi";
import {
  criarAncora,
  DESCANSO_PADRAO_SEGUNDOS,
  FOCO_PADRAO_SEGUNDOS,
  LIMITE_PAUSA_SEGUNDOS,
  segundosDecorridos,
  segundosDePausaAcumulados,
} from "./timerClock";
import type { Ancora } from "./timerClock";

export type EstadoSessao =
  | { tipo: "carregando" }
  | { tipo: "ocioso" }
  | { tipo: "ativo"; ancora: Ancora }
  | { tipo: "finalizando"; ancora: Ancora; proximaTentativaEm: number }
  | { tipo: "concluido"; sessaoId: string; diaLocal: string; tipoSessao: TipoSessao; recompensa: Recompensa | null }
  | { tipo: "erro"; mensagem: string };

export type UseActiveSessionResult = {
  estado: EstadoSessao;
  agoraMs: number;
  configuracoes: ConfiguracoesTimer;
  emVoo: boolean;
  aviso: string | null;
  versaoResumo: number;
  iniciarFoco: () => Promise<void>;
  iniciarDescanso: () => Promise<void>;
  pausar: () => Promise<void>;
  retomar: () => Promise<void>;
  resetar: () => Promise<void>;
  continuar: () => void;
  tentarNovamente: () => Promise<void>;
  limparAviso: () => void;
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
    focoEmSegundos: FOCO_PADRAO_SEGUNDOS,
    pausaEmSegundos: DESCANSO_PADRAO_SEGUNDOS,
  });
  const [emVoo, setEmVoo] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [versaoResumo, setVersaoResumo] = useState(0);

  const mountedRef = useRef(true);
  const epochRef = useRef(0);
  const estadoRef = useRef<EstadoSessao>({ tipo: "carregando" });
  const emVooRef = useRef(false);
  const syncControllerRef = useRef<AbortController | null>(null);
  const mutationControllerRef = useRef<AbortController | null>(null);
  const retryTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const conclusaoEnviadaParaIdRef = useRef<string | null>(null);
  const tentativas409Ref = useRef(0);

  const limparRetry = useCallback(() => {
    if (retryTimeoutRef.current !== null) {
      clearTimeout(retryTimeoutRef.current);
      retryTimeoutRef.current = null;
    }
  }, []);

  const atualizarEstado = useCallback((proximo: EstadoSessao) => {
    estadoRef.current = proximo;
    setEstado(proximo);
  }, []);

  const definirEmVoo = useCallback((ativo: boolean) => {
    emVooRef.current = ativo;
    setEmVoo(ativo);
  }, []);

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

      limparRetry();
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;

      const agora = Date.now();
      setAgoraMs(agora);

      if (sessao !== null) {
        atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
        return;
      }

      const anterior = estadoRef.current;
      if (anterior.tipo === "ativo" || anterior.tipo === "finalizando") {
        const { sessao: sessaoAnterior } = anterior.ancora;
        const decorridos = segundosDecorridos(anterior.ancora, agora);
        const pausaAcumulada = segundosDePausaAcumulados(anterior.ancora, agora);
        setVersaoResumo((v) => v + 1);

        if (
          (anterior.tipo === "finalizando" || sessaoAnterior.status === "RUNNING")
          && decorridos >= sessaoAnterior.duracaoPlanejada - TOLERANCIA_CONCLUSAO_SEGUNDOS
        ) {
          setAviso(null);
          atualizarEstado({
            tipo: "concluido",
            sessaoId: sessaoAnterior.id,
            diaLocal: sessaoAnterior.diaLocal,
            tipoSessao: sessaoAnterior.tipo,
            recompensa: null,
          });
          return;
        }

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
      if (origem === "janela") return;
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
  }, [atualizarEstado, limparRetry]);

  const concluirSessaoRef = useRef<(ancora: Ancora) => Promise<void>>(async () => {});

  const concluirSessao = useCallback(async (ancora: Ancora) => {
    if (!mountedRef.current) return;
    if (conclusaoEnviadaParaIdRef.current === ancora.sessao.id) return;

    conclusaoEnviadaParaIdRef.current = ancora.sessao.id;
    limparRetry();
    syncControllerRef.current?.abort();
    mutationControllerRef.current?.abort();

    const controller = new AbortController();
    mutationControllerRef.current = controller;
    const epoch = ++epochRef.current;
    definirEmVoo(true);

    try {
      const concluida = await transicionarSessao(ancora.sessao.id, "COMPLETED", controller.signal);
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      tentativas409Ref.current = 0;
      definirEmVoo(false);
      setAviso(null);
      setVersaoResumo((v) => v + 1);
      atualizarEstado({
        tipo: "concluido",
        sessaoId: concluida.id,
        diaLocal: concluida.diaLocal,
        tipoSessao: concluida.tipo,
        recompensa: concluida.recompensa,
      });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);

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
      }
    }
  }, [atualizarEstado, definirEmVoo, limparRetry, sincronizar]);

  useEffect(() => {
    concluirSessaoRef.current = concluirSessao;
  }, [concluirSessao]);

  useEffect(() => {
    mountedRef.current = true;
    const configController = new AbortController();

    void buscarConfiguracoes(configController.signal)
      .then((dados) => {
        if (!mountedRef.current || configController.signal.aborted) return;
        if (dados.focoEmSegundos > 0 && dados.pausaEmSegundos > 0) {
          setConfiguracoes(dados);
        }
      })
      .catch(() => undefined);

    void Promise.resolve().then(() => sincronizar("inicial"));

    return () => {
      mountedRef.current = false;
      configController.abort();
      syncControllerRef.current?.abort();
      mutationControllerRef.current?.abort();
      limparRetry();
    };
  }, [limparRetry, sincronizar]);

  useEffect(() => {
    const aoMudarVisibilidade = () => {
      if (document.visibilityState === "visible") {
        void sincronizar("janela");
      }
    };
    const aoFocarJanela = () => {
      void sincronizar("janela");
    };

    document.addEventListener("visibilitychange", aoMudarVisibilidade);
    window.addEventListener("focus", aoFocarJanela);

    return () => {
      document.removeEventListener("visibilitychange", aoMudarVisibilidade);
      window.removeEventListener("focus", aoFocarJanela);
    };
  }, [sincronizar]);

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

  const iniciar = useCallback(async (tipo: "FOCUS" | "SHORT_BREAK") => {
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
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      definirEmVoo(false);
      atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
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
  }, [atualizarEstado, definirEmVoo, limparRetry, sincronizar]);

  const iniciarFoco = useCallback(() => iniciar("FOCUS"), [iniciar]);
  const iniciarDescanso = useCallback(() => iniciar("SHORT_BREAK"), [iniciar]);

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
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      definirEmVoo(false);
      atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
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
  }, [atualizarEstado, definirEmVoo, limparRetry, sincronizar]);

  const retomar = useCallback(async () => {
    if (!mountedRef.current || emVooRef.current) return;
    const atual = estadoRef.current;
    if (atual.tipo !== "ativo" || atual.ancora.sessao.status !== "PAUSED") return;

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
      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      definirEmVoo(false);

      if (sessao.status === "ABANDONED") {
        setAviso(MENSAGEM_PAUSA_LONGA);
        setVersaoResumo((v) => v + 1);
        atualizarEstado({ tipo: "ocioso" });
        return;
      }

      atualizarEstado({ tipo: "ativo", ancora: criarAncora(sessao, agora) });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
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
  }, [atualizarEstado, definirEmVoo, limparRetry, sincronizar]);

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

      tentativas409Ref.current = 0;
      conclusaoEnviadaParaIdRef.current = null;
      definirEmVoo(false);
      setVersaoResumo((v) => v + 1);
      atualizarEstado({ tipo: "ocioso" });
    } catch (erro: unknown) {
      if (!mountedRef.current || epoch !== epochRef.current || controller.signal.aborted) return;

      definirEmVoo(false);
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
  }, [atualizarEstado, definirEmVoo, limparRetry, sincronizar]);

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

  return {
    estado,
    agoraMs,
    configuracoes,
    emVoo,
    aviso,
    versaoResumo,
    iniciarFoco,
    iniciarDescanso,
    pausar,
    retomar,
    resetar,
    continuar,
    tentarNovamente,
    limparAviso,
  };
}
