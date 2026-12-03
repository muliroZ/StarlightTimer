import { useState } from "react";
import type { TipoSessao } from "../timer/sessionApi";
import type { Conquista, ResumoRecompensa } from "./recompensas";
import "./recompensas.css";

type SequenciaRecompensasProps = {
  resumo: ResumoRecompensa;
  tipoSessao: TipoSessao;
};

function chaveConquista(conquista: Conquista, indice: number): string {
  switch (conquista.tipo) {
    case "nivel":
      return `nivel-${conquista.nivel}-${indice}`;
    case "patente":
      return `patente-${conquista.codigo}-${indice}`;
    case "insignia":
      return `insignia-${conquista.codigo}-${indice}`;
    case "constelacao":
      return `constelacao-${conquista.codigo}-${indice}`;
  }
}

function rotuloConquista(conquista: Conquista): string {
  switch (conquista.tipo) {
    case "nivel":
      return `Nível ${conquista.nivel} alcançado`;
    case "patente":
      return `Nova patente: ${conquista.nome}`;
    case "insignia":
      return `Insígnia: ${conquista.nome}`;
    case "constelacao":
      return `Constelação: ${conquista.nome}`;
  }
}

function categoriaConquista(conquista: Conquista): string {
  switch (conquista.tipo) {
    case "nivel":
      return "Nível";
    case "patente":
      return "Patente";
    case "insignia":
      return "Insígnia";
    case "constelacao":
      return "Constelação";
  }
}

function MidiaConquista({ conquista }: { conquista: Conquista }) {
  if (conquista.tipo === "insignia" && conquista.icone) {
    return <img className="recompensa-card__midia" src={conquista.icone} alt="" />;
  }
  if (conquista.tipo === "constelacao" && conquista.imagem) {
    return (
      <img
        className="recompensa-card__midia recompensa-card__midia--constelacao"
        src={conquista.imagem}
        alt=""
      />
    );
  }

  const simbolo = conquista.tipo === "nivel"
    ? "★"
    : conquista.tipo === "patente"
      ? "❖"
      : conquista.tipo === "constelacao"
        ? "✧"
        : "✦";

  return (
    <span className="recompensa-card__simbolo" aria-hidden="true">
      {simbolo}
    </span>
  );
}

export default function SequenciaRecompensas({ resumo, tipoSessao }: SequenciaRecompensasProps) {
  const [indice, setIndice] = useState(0);
  const ehDescanso = tipoSessao !== "FOCUS";
  const mostrarXp = !ehDescanso || resumo.xpGanho > 0;
  const total = resumo.conquistas.length;
  const indiceSeguro = total > 0 ? Math.min(indice, total - 1) : 0;
  const conquistaAtual = total > 0 ? resumo.conquistas[indiceSeguro] : null;
  const temProxima = conquistaAtual !== null && indiceSeguro < total - 1;

  return (
    <div className="recompensa-sequencia">
      {mostrarXp && (
        <p className="recompensa-xp">+{resumo.xpGanho} XP</p>
      )}

      {conquistaAtual !== null && (
        <div className="recompensa-bloco">
          <div className="recompensa-stage" aria-live="polite" aria-atomic="true">
            <div
              key={chaveConquista(conquistaAtual, indiceSeguro)}
              className={`recompensa-card recompensa-card--${conquistaAtual.tipo}`}
            >
              <div className="recompensa-card__emblema" aria-hidden="true">
                <MidiaConquista conquista={conquistaAtual} />
              </div>
              <div className="recompensa-card__texto">
                <span className="recompensa-card__categoria">
                  {categoriaConquista(conquistaAtual)}
                </span>
                <p className="recompensa-card__rotulo">
                  {rotuloConquista(conquistaAtual)}
                </p>
              </div>
            </div>
          </div>

          <div className="recompensa-navegacao">
            <span className="recompensa-contador">
              {indiceSeguro + 1} de {total}
            </span>
            {temProxima && (
              <button
                type="button"
                className="recompensa-proxima"
                onClick={() => setIndice((atual) => Math.min(atual + 1, total - 1))}
              >
                Próxima
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
