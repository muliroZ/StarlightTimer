import type { ReactNode } from "react";
import { Link } from "react-router";
import "./estado-vazio.css";

export type AcaoEstadoVazio =
  | { para: string; rotulo: string }
  | { onClick: () => void; rotulo: string };

type EstadoVazioProps = {
  titulo: string;
  children: ReactNode;
  acao?: AcaoEstadoVazio;
};

export default function EstadoVazio({ titulo, children, acao }: EstadoVazioProps) {
  return (
    <div className="estado-vazio" role="status">
      <h3 className="estado-vazio__titulo">{titulo}</h3>
      <p className="estado-vazio__texto">{children}</p>
      {acao && (
        "para" in acao ? (
          <Link className="estado-vazio__acao" to={acao.para}>
            {acao.rotulo}
          </Link>
        ) : (
          <button type="button" className="estado-vazio__acao" onClick={acao.onClick}>
            {acao.rotulo}
          </button>
        )
      )}
    </div>
  );
}
