import { useEffect, useState } from "react";
import { ApiError } from "../../app/shared/api/client";
import { buscarResumoDia } from "./sessionApi";
import type { ResumoDia } from "./sessionApi";

type TonightPanelProps = {
  versaoResumo: number;
};

type EstadoResumo = {
  versaoCarregada: number;
  resumo: ResumoDia | null;
  erro: string | null;
};

function formatarFoco(segundos: number): string {
  const totalMinutos = Math.max(0, Math.floor(segundos / 60));
  const horas = Math.floor(totalMinutos / 60);
  const minutos = totalMinutos % 60;
  return `${horas}h ${String(minutos).padStart(2, "0")}min`;
}

function formatarOrbit(dias: number): string {
  if (dias <= 0) return "Sem orbit ativa ainda";
  return dias === 1 ? "Orbit atual · 1 dia" : `Orbit atual · ${dias} dias`;
}

function StatTile({ rotulo, valor }: { rotulo: string; valor: string }) {
  return (
    <div className="tonight-tile">
      <span className="tonight-tile__label">{rotulo}</span>
      <strong className="tonight-tile__value">{valor}</strong>
    </div>
  );
}

export default function TonightPanel({ versaoResumo }: TonightPanelProps) {
  const [estado, setEstado] = useState<EstadoResumo>({
    versaoCarregada: -1,
    resumo: null,
    erro: null,
  });

  useEffect(() => {
    const controller = new AbortController();

    void buscarResumoDia(controller.signal)
      .then((resumo) => {
        if (controller.signal.aborted) return;
        setEstado({ versaoCarregada: versaoResumo, resumo, erro: null });
      })
      .catch((erro: unknown) => {
        if (controller.signal.aborted) return;
        const mensagem = erro instanceof ApiError && erro.message
          ? erro.message
          : "Não foi possível atualizar o resumo de hoje.";
        setEstado((anterior) => ({
          versaoCarregada: versaoResumo,
          resumo: anterior.resumo,
          erro: mensagem,
        }));
      });

    return () => controller.abort();
  }, [versaoResumo]);

  const carregando = estado.versaoCarregada !== versaoResumo;
  const resumo = estado.resumo;
  const primeiroDia = resumo !== null
    && resumo.estrelasHoje === 0
    && resumo.tempoFocoHojeEmSegundos === 0
    && resumo.orbitAtual === 0;

  return (
    <aside className="tonight-panel" aria-label="Resumo de hoje">
      <p className="tonight-panel__eyebrow">Tonight</p>

      {resumo === null && carregando && (
        <p className="tonight-panel__meta" role="status">Carregando resumo…</p>
      )}

      {resumo === null && !carregando && estado.erro && (
        <p className="tonight-panel__error" role="alert">{estado.erro}</p>
      )}

      {resumo !== null && (
        <>
          <div className="tonight-panel__grid">
            <StatTile rotulo="Estrelas hoje" valor={String(resumo.estrelasHoje)} />
            <StatTile rotulo="Foco hoje" valor={formatarFoco(resumo.tempoFocoHojeEmSegundos)} />
          </div>

          <p className="tonight-panel__orbit">{formatarOrbit(resumo.orbitAtual)}</p>

          {primeiroDia && (
            <p className="tonight-panel__welcome">
              Nenhuma estrela forjada ainda hoje. Acenda seu primeiro ciclo para iniciar sua orbit.
            </p>
          )}

          {carregando && (
            <p className="tonight-panel__meta" role="status">Atualizando…</p>
          )}

          {!carregando && estado.erro && (
            <p className="tonight-panel__error" role="alert">{estado.erro}</p>
          )}
        </>
      )}
    </aside>
  );
}
