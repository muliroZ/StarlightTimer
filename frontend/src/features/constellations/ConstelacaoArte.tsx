import { useEffect, useRef, useState } from "react";
import { caminhoConstelacaoSeguro, svgSeguro } from "./constelacoes";

type ConstelacaoArteProps = {
  assetSvg: string | null;
  pontosAcesos: ReadonlySet<string>;
  desbloqueada: boolean;
  perfeita: boolean;
};

type EstadoCarga = {
  caminho: string;
  texto: string | null;
  falhou: boolean;
};

const cacheSvg = new Map<string, Promise<string>>();

function parsearRaizSvg(texto: string): SVGSVGElement | null {
  const doc = new DOMParser().parseFromString(texto, "image/svg+xml");
  if (doc.getElementsByTagName("parsererror").length > 0) return null;
  const raiz = doc.documentElement;
  if (!raiz || raiz.localName.toLowerCase() !== "svg") return null;
  return raiz as unknown as SVGSVGElement;
}

function carregarSvg(caminho: string): Promise<string> {
  const existente = cacheSvg.get(caminho);
  if (existente) return existente;

  const promessa = fetch(caminho, { credentials: "same-origin" })
    .then((resposta) => {
      if (!resposta.ok) {
        throw new Error("Falha ao carregar SVG.");
      }
      return resposta.text();
    })
    .then((texto) => {
      if (!svgSeguro(texto) || parsearRaizSvg(texto) === null) {
        throw new Error("SVG rejeitado na validação.");
      }
      return texto;
    })
    .catch((erro: unknown) => {
      if (cacheSvg.get(caminho) === promessa) {
        cacheSvg.delete(caminho);
      }
      throw erro;
    });

  cacheSvg.set(caminho, promessa);
  return promessa;
}

export default function ConstelacaoArte({
  assetSvg,
  pontosAcesos,
  desbloqueada,
  perfeita,
}: ConstelacaoArteProps) {
  const caminhoSeguro = caminhoConstelacaoSeguro(assetSvg);
  const [carga, setCarga] = useState<EstadoCarga | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!caminhoSeguro) return;
    let cancelado = false;

    void carregarSvg(caminhoSeguro)
      .then((texto) => {
        if (cancelado) return;
        setCarga({ caminho: caminhoSeguro, texto, falhou: false });
      })
      .catch(() => {
        if (cancelado) return;
        setCarga({ caminho: caminhoSeguro, texto: null, falhou: true });
      });

    return () => {
      cancelado = true;
    };
  }, [caminhoSeguro]);

  const cargaAtual = carga !== null && carga.caminho === caminhoSeguro ? carga : null;
  const svgTexto = cargaAtual && !cargaAtual.falhou ? cargaAtual.texto : null;
  const usarFallbackImg = cargaAtual?.falhou === true;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    if (!svgTexto) {
      container.replaceChildren();
      return;
    }
    const raiz = parsearRaizSvg(svgTexto);
    if (!raiz) {
      container.replaceChildren();
      return;
    }
    container.replaceChildren(document.importNode(raiz, true));
  }, [svgTexto]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !svgTexto) return;
    const pontos = container.querySelectorAll("[data-insignia]");
    for (const ponto of pontos) {
      const codigo = ponto.getAttribute("data-insignia");
      if (codigo !== null && pontosAcesos.has(codigo)) {
        ponto.setAttribute("data-acesa", "true");
      } else {
        ponto.removeAttribute("data-acesa");
      }
    }
  }, [svgTexto, pontosAcesos]);

  const classes = [
    "constelacao-arte",
    desbloqueada ? "constelacao-arte--desbloqueada" : "constelacao-arte--bloqueada",
    perfeita ? "constelacao-arte--perfeita" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={classes}>
      {!caminhoSeguro ? (
        <span className="constelacao-arte__placeholder" aria-hidden="true">
          ✦
        </span>
      ) : usarFallbackImg ? (
        <img className="constelacao-arte__img" src={caminhoSeguro} alt="" />
      ) : (
        <div className="constelacao-arte__svg" ref={containerRef} aria-hidden="true" />
      )}
    </div>
  );
}
