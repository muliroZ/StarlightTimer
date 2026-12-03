import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ApiError } from "../../app/shared/api/client";
import BadgeGrid from "./BadgeGrid";
import EditarPerfilForm from "./EditarPerfilForm";
import ProfileHero from "./ProfileHero";
import { carregarPerfil, usePerfil } from "./perfilStore";
import { buscarProgressao } from "./profileApi";
import type { Progressao } from "./profileApi";
import "./profile-page.css";

export default function ProfilePage() {
  const perfilState = usePerfil();
  const [progressao, setProgressao] = useState<Progressao | null>(null);
  const [carregandoProgressao, setCarregandoProgressao] = useState(true);
  const [erroProgressao, setErroProgressao] = useState("");
  const [editando, setEditando] = useState(false);
  const [avisoSucesso, setAvisoSucesso] = useState("");
  const controllerRef = useRef<AbortController | null>(null);
  const botaoEditar = useRef<HTMLButtonElement>(null);
  const campoNome = useRef<HTMLInputElement>(null);
  const movendoFoco = useRef(false);

  useLayoutEffect(() => {
    if (!movendoFoco.current) return;
    movendoFoco.current = false;

    if (editando || document.activeElement === document.body) {
      (editando ? campoNome.current : botaoEditar.current)?.focus();
    }
  }, [editando]);

  function executarCargaProgressao() {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setCarregandoProgressao(true);
    setErroProgressao("");

    void buscarProgressao(controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setProgressao(dados);
        setErroProgressao("");
        setCarregandoProgressao(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setErroProgressao(
          falha instanceof ApiError ? falha.message : "Não foi possível carregar sua progressão.",
        );
        setCarregandoProgressao(false);
      });
  }

  useEffect(() => {
    const controller = new AbortController();
    controllerRef.current = controller;

    void buscarProgressao(controller.signal)
      .then((dados) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setProgressao(dados);
        setErroProgressao("");
        setCarregandoProgressao(false);
      })
      .catch((falha: unknown) => {
        if (controller.signal.aborted || controllerRef.current !== controller) return;
        setErroProgressao(
          falha instanceof ApiError ? falha.message : "Não foi possível carregar sua progressão.",
        );
        setCarregandoProgressao(false);
      });

    return () => {
      controller.abort();
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  function handleTentarNovamente() {
    if (perfilState.status !== "ready") {
      void carregarPerfil();
    }
    if (progressao === null || erroProgressao) {
      executarCargaProgressao();
    }
  }

  const perfil = perfilState.perfil;
  const carregandoPerfil = perfilState.status === "idle" || perfilState.status === "loading";
  const carregando = carregandoProgressao || carregandoPerfil;
  const erroGeral = erroProgressao || (perfilState.status === "error" ? (perfilState.erro ?? "Não foi possível carregar o perfil.") : "");
  const pronto = perfil !== null && progressao !== null;

  return (
    <div className="profile-page" aria-busy={carregando}>
      <header className="profile-page__header">
        <p className="profile-eyebrow">Conta e progressão</p>
        <h2 className="profile-page__title">Perfil</h2>
      </header>

      {carregando && !pronto && (
        <p className="profile-status" role="status">
          Carregando perfil…
        </p>
      )}

      {!carregando && erroGeral && !pronto && (
        <div className="profile-error-box" role="alert">
          <p className="profile-error">{erroGeral}</p>
          <button
            type="button"
            className="profile-button profile-button--primary"
            onClick={handleTentarNovamente}
          >
            Tentar de novo
          </button>
        </div>
      )}

      {perfil !== null && progressao !== null && (
        <>
          {avisoSucesso && (
            <p className="profile-notice" role="status">
              {avisoSucesso}
            </p>
          )}

          <ProfileHero
            perfil={perfil}
            progressao={progressao}
            editando={editando}
            botaoEditar={botaoEditar}
            onEditar={() => {
              movendoFoco.current = true;
              setAvisoSucesso("");
              setEditando(true);
            }}
          />

          {editando && (
            <EditarPerfilForm
              key={perfil.usuarioId}
              perfil={perfil}
              campoNome={campoNome}
              onCancelar={() => {
                movendoFoco.current = true;
                setEditando(false);
              }}
              onSalvo={() => {
                movendoFoco.current = true;
                setEditando(false);
                setAvisoSucesso("Perfil atualizado.");
              }}
            />
          )}

          <BadgeGrid
            insignias={progressao.insignias}
            fusoHorario={perfil.fusoHorario}
          />
        </>
      )}
    </div>
  );
}
