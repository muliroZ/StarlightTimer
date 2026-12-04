import { useMemo } from "react";
import { constelacoesDoCeu, estrelasDoCeu } from "./ceu/ceuPessoal";
import { useCeuPessoal } from "./ceu/ceuStore";
import "./styles/space-backdrop.css";

export default function SpaceBackdrop() {
  const ceu = useCeuPessoal();
  const estrelasForjadas = ceu?.estrelasForjadas ?? 0;
  const constelacoesFonte = ceu?.constelacoes;

  const estrelas = useMemo(() => estrelasDoCeu(estrelasForjadas), [estrelasForjadas]);
  const constelacoes = useMemo(
    () => (constelacoesFonte ? constelacoesDoCeu(constelacoesFonte) : []),
    [constelacoesFonte],
  );

  return (
    <div className="space-backdrop" aria-hidden="true">
      {constelacoes.map((constelacao) => (
        <span
          key={constelacao.codigo}
          className={`space-backdrop__constelacao space-backdrop__constelacao--slot-${constelacao.slot}`}
        >
          <span
            className="space-backdrop__constelacao-arte"
            style={{ maskImage: `url("${constelacao.caminho}")` }}
          />
        </span>
      ))}
      {estrelas.length > 0 && (
        <svg className="space-backdrop__estrelas" width="100%" height="100%" focusable="false">
          {estrelas.map((estrela, indice) => (
            <circle
              key={indice}
              className={`space-backdrop__estrela space-backdrop__estrela--${estrela.tom}${
                estrela.cintila ? " space-backdrop__estrela--cintila" : ""
              }`}
              cx={`${estrela.x}%`}
              cy={`${estrela.y}%`}
              r={estrela.raio}
              opacity={estrela.brilho}
            />
          ))}
        </svg>
      )}
    </div>
  );
}
