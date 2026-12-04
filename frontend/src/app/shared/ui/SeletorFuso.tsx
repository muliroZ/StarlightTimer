import { useMemo } from "react";
import { agruparFusos, fusosSuportados } from "./fusos";
import "./seletor-fuso.css";

type SeletorFusoProps = {
  id: string;
  name?: string;
  valor: string;
  onChange: (fuso: string) => void;
  invalido?: boolean;
  descritoPor?: string;
};

const FUSOS = fusosSuportados();

export default function SeletorFuso({ id, name, valor, onChange, invalido = false, descritoPor }: SeletorFusoProps) {
  const grupos = useMemo(() => agruparFusos(FUSOS, valor, new Date()), [valor]);

  if (FUSOS.length === 0) {
    return (
      <input
        id={id}
        name={name}
        className="seletor-fuso"
        value={valor}
        maxLength={40}
        required
        aria-invalid={invalido}
        aria-describedby={descritoPor}
        onChange={(event) => onChange(event.target.value)}
      />
    );
  }

  return (
    <select
      id={id}
      name={name}
      className="seletor-fuso"
      value={valor}
      required
      aria-invalid={invalido}
      aria-describedby={descritoPor}
      onChange={(event) => onChange(event.target.value)}
    >
      {grupos.map((grupo) => (
        <optgroup key={grupo.regiao} label={grupo.regiao}>
          {grupo.opcoes.map((opcao) => (
            <option key={opcao.valor} value={opcao.valor}>
              {opcao.rotulo}
            </option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
