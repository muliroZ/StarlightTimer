import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import ConstelacaoArte from "../constellations/ConstelacaoArte";
import StellarTimer from "../timer/StellarTimer";
import { DEMO_FOCO_SEGUNDOS, segundosDaDemonstracao } from "./previa";
import "./previa.css";

const INTERVALO_DEMO_MS = 100;
const CONSTELACAO_EXEMPLO = "/progression/constelacoes/the-first-firmament.svg";
const INSIGNIAS_EXEMPLO: ReadonlySet<string> = new Set([
  "BADGE_FIRST_LIGHT",
  "BADGE_FIRST_ORBIT",
  "BADGE_COOLING_NEBULA",
]);

const RECURSOS = [
  {
    titulo: "Estrelas que evoluem",
    texto: "Durante o foco, a estrela passa de nebulosa a supernova. Ao fim do ciclo, ela fica no seu céu.",
  },
  {
    titulo: "Orbit",
    texto: "Forje pelo menos uma estrela por dia para manter a sua sequência de dias em órbita.",
  },
  {
    titulo: "Star Log e anotações",
    texto: "Reveja seus ciclos e registre o que fez em cada um. As anotações são privadas.",
  },
  {
    titulo: "Amigos",
    texto: "Adicione amigos e acompanhe o progresso de cada um.",
  },
];

function useSegundosDemonstracao(): number {
  const inicio = useRef<number | null>(null);
  const [segundos, setSegundos] = useState(0);

  useEffect(() => {
    inicio.current = performance.now();
    const id = setInterval(() => {
      if (inicio.current === null) return;
      setSegundos(segundosDaDemonstracao(performance.now() - inicio.current));
    }, INTERVALO_DEMO_MS);
    return () => clearInterval(id);
  }, []);

  return segundos;
}

export default function PreviaPage() {
  const segundos = useSegundosDemonstracao();

  return (
    <div className="previa-page">
      <section className="previa-hero" aria-labelledby="previa-title">
        <div className="previa-hero__texto">
          <p className="previa-eyebrow">Prévia</p>
          <h2 id="previa-title" className="previa-title">Cada ciclo de foco forja uma estrela</h2>
          <p className="previa-lead">
            O StarlightTimer é um Pomodoro com tema espacial. Você foca, a estrela evolui e o seu céu
            ganha brilho a cada ciclo concluído.
          </p>
          <div className="previa-actions">
            <Link className="previa-button previa-button--primary" to="/cadastro">
              Criar conta
            </Link>
            <Link className="previa-button" to="/login">
              Entrar
            </Link>
          </div>
        </div>

        <div className="previa-demo" aria-label="Demonstração do timer">
          <span className="previa-pill">demonstração · 25 min em 30 s</span>
          <StellarTimer elapsedSeconds={segundos} totalSeconds={DEMO_FOCO_SEGUNDOS} mode="focus" />
          <p className="previa-demo__nota">
            Na sua conta, o tempo de cada ciclo é validado pelo servidor.
          </p>
        </div>
      </section>

      <section className="previa-constelacao" aria-labelledby="previa-constelacao-title">
        <div className="previa-constelacao__arte">
          <ConstelacaoArte
            assetSvg={CONSTELACAO_EXEMPLO}
            pontosAcesos={INSIGNIAS_EXEMPLO}
            desbloqueada
            perfeita
          />
        </div>
        <div className="previa-constelacao__texto">
          <h3 id="previa-constelacao-title" className="previa-card__title">Constelações</h3>
          <p className="previa-card__texto">
            Conquiste insígnias para acender os pontos de cada constelação. As que você completar
            passam a flutuar no fundo do seu céu.
          </p>
        </div>
      </section>

      <ul className="previa-recursos">
        {RECURSOS.map((recurso) => (
          <li key={recurso.titulo} className="previa-card">
            <h3 className="previa-card__title">{recurso.titulo}</h3>
            <p className="previa-card__texto">{recurso.texto}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
