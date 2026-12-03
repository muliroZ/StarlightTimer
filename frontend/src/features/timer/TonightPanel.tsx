import { useEffect, useState } from "react";
import { ApiError } from "../../app/shared/api/client";
import EstadoVazio from "../../app/shared/ui/EstadoVazio";
import { buscarProgressao } from "../profile/profileApi";
import { buscarResumoDia } from "./sessionApi";
import type { ResumoDia } from "./sessionApi";
import { textoDiaVazio, varianteHoje } from "./tonight";

type TonightPanelProps = {
  versaoResumo: number;
};

type EstadoResumo = {
  chaveCarregada: string;
  resumo: ResumoDia | null;
  estrelasForjadas: number | null;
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
  const [tentativa, setTentativa] = useState(0);
  const [estado, setEstado] = useState<EstadoResumo>({
    chaveCarregada: "",
    resumo: null,
    estrelasForjadas: null,
    erro: null,
  });

  const chaveCarga = `${versaoResumo}:${tentativa}`;

  useEffect(() => {
    const controller = new AbortController();

    async function carregar() {
      try {
        const resumo = await buscarResumoDia(controller.signal);
        if (controller.signal.aborted) return;

        let estrelasForjadas: number | null = null;
        if (resumo.estrelasHoje === 0 && resumo.tempoFocoHojeEmSegundos === 0) {
          const progressao = await buscarProgressao(controller.signal).catch(() => null);
          if (controller.signal.aborted) return;
          estrelasForjadas = progressao ? progressao.estrelasForjadas : null;
        }

        setEstado({ chaveCarregada: chaveCarga, resumo, estrelasForjadas, erro: null });
      } catch (erro: unknown) {
        if (controller.signal.aborted) return;
        const mensagem = erro instanceof ApiError && erro.message
          ? erro.message
          : "Não foi possível atualizar o resumo de hoje.";
        setEstado((anterior) => ({
          chaveCarregada: chaveCarga,
          resumo: anterior.resumo,
          estrelasForjadas: anterior.estrelasForjadas,
          erro: mensagem,
        }));
      }
    }

    void carregar();

    return () => controller.abort();
  }, [chaveCarga]);

  const carregando = estado.chaveCarregada !== chaveCarga;
  const resumo = estado.resumo;
  const variante = resumo !== null ? varianteHoje(resumo, estado.estrelasForjadas) : null;
  const tentarDeNovo = () => setTentativa((n) => n + 1);

  return (
    <aside className="tonight-panel" aria-label="Resumo de hoje">
      <p className="tonight-panel__eyebrow">Tonight</p>

      {resumo === null && carregando && (
        <p className="tonight-panel__meta" role="status">Carregando resumo…</p>
      )}

      {resumo === null && !carregando && estado.erro && (
        <div className="tonight-panel__error-box" role="alert">
          <p className="tonight-panel__error">{estado.erro}</p>
          <button
            type="button"
            className="timer-btn tonight-panel__retry"
            disabled={carregando}
            onClick={tentarDeNovo}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {resumo !== null && (
        <>
          {variante === "conta-nova" && (
            <EstadoVazio
              titulo="Sua primeira estrela espera por você"
              acao={{ para: "/constelacoes", rotulo: "Ver constelações" }}
            >
              Aperte Ignite e conclua um ciclo de foco completo para forjar a First Light, o primeiro ponto da constelação The First Firmament.
            </EstadoVazio>
          )}

          {variante === "dia-vazio" && (
            <EstadoVazio titulo="Nenhuma estrela hoje ainda">
              {textoDiaVazio(resumo.orbitAtual)}
            </EstadoVazio>
          )}

          {variante === "com-dados" && (
            <>
              <div className="tonight-panel__grid">
                <StatTile rotulo="Estrelas hoje" valor={String(resumo.estrelasHoje)} />
                <StatTile rotulo="Foco hoje" valor={formatarFoco(resumo.tempoFocoHojeEmSegundos)} />
              </div>

              <p className="tonight-panel__orbit">{formatarOrbit(resumo.orbitAtual)}</p>
            </>
          )}

          {carregando && (
            <p className="tonight-panel__meta" role="status">Atualizando…</p>
          )}

          {!carregando && estado.erro && (
            <div className="tonight-panel__error-box" role="alert">
              <p className="tonight-panel__error">{estado.erro}</p>
              <button
                type="button"
                className="timer-btn tonight-panel__retry"
                disabled={carregando}
                onClick={tentarDeNovo}
              >
                Tentar de novo
              </button>
            </div>
          )}
        </>
      )}
    </aside>
  );
}
