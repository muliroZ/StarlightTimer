import { useEffect, useRef, useState } from "react";
import type { FormEvent, Ref } from "react";
import { ApiError } from "../../app/shared/api/client";
import Avatar from "./Avatar";
import { definirPerfil } from "./perfilStore";
import {
  AVATARES_PRESET,
  LIMITE_BIO,
  avatarPreset,
  montarPatchPerfil,
  validarPerfil,
} from "./profile";
import type { RascunhoPerfil } from "./profile";
import { atualizarPerfil } from "./profileApi";
import type { Perfil } from "./profileApi";

type EditarPerfilFormProps = {
  perfil: Perfil;
  campoNome: Ref<HTMLInputElement>;
  onCancelar: () => void;
  onSalvo: () => void;
};

export default function EditarPerfilForm({ perfil, campoNome, onCancelar, onSalvo }: EditarPerfilFormProps) {
  const [rascunho, setRascunho] = useState<RascunhoPerfil>(() => ({
    nomeExibido: perfil.nomeExibido,
    bio: perfil.bio ?? "",
    avatar: avatarPreset(perfil.avatar) ?? "",
  }));
  const [erros, setErros] = useState<Partial<Record<keyof RascunhoPerfil, string>>>({});
  const [erroApi, setErroApi] = useState("");
  const [salvando, setSalvando] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      controllerRef.current?.abort();
      controllerRef.current = null;
    };
  }, []);

  const patch = montarPatchPerfil(perfil, rascunho);
  const temMudancas = Object.keys(patch).length > 0;
  const bioExcedida = rascunho.bio.length > LIMITE_BIO;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (salvando || !temMudancas) return;

    const proximosErros = validarPerfil(rascunho);
    setErros(proximosErros);
    setErroApi("");
    if (Object.keys(proximosErros).length > 0) return;

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setSalvando(true);

    try {
      const atualizado = await atualizarPerfil(patch, controller.signal);
      if (controller.signal.aborted) return;
      definirPerfil(atualizado);
      onSalvo();
    } catch (falha: unknown) {
      if (controller.signal.aborted) return;
      setErroApi(falha instanceof ApiError ? falha.message : "Não foi possível salvar o perfil.");
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setSalvando(false);
      }
    }
  }

  return (
    <section className="profile-edit-card" aria-labelledby="profile-edit-titulo">
      <h3 id="profile-edit-titulo" className="profile-edit-card__title">
        Editar perfil
      </h3>

      <form className="profile-edit-form" onSubmit={(event) => void handleSubmit(event)} noValidate>
        <div className="profile-field">
          <label htmlFor="profile-edit-nome">Nome exibido</label>
          <input
            id="profile-edit-nome"
            ref={campoNome}
            name="nomeExibido"
            type="text"
            value={rascunho.nomeExibido}
            onChange={(event) => {
              setRascunho((atual) => ({ ...atual, nomeExibido: event.target.value }));
              if (erros.nomeExibido) setErros((atual) => ({ ...atual, nomeExibido: undefined }));
              if (erroApi) setErroApi("");
            }}
            aria-invalid={erros.nomeExibido ? "true" : undefined}
            aria-describedby={erros.nomeExibido ? "profile-edit-nome-erro" : undefined}
            disabled={salvando}
          />
          {erros.nomeExibido && (
            <p id="profile-edit-nome-erro" className="profile-error" role="alert">
              {erros.nomeExibido}
            </p>
          )}
        </div>

        <div className="profile-field">
          <div className="profile-field__label-row">
            <label htmlFor="profile-edit-bio">Bio</label>
            <span
              id="profile-edit-bio-contador"
              className={`profile-field__counter${bioExcedida ? " profile-field__counter--over" : ""}`}
            >
              {rascunho.bio.length}/{LIMITE_BIO}
            </span>
          </div>
          <textarea
            id="profile-edit-bio"
            name="bio"
            rows={3}
            value={rascunho.bio}
            onChange={(event) => {
              setRascunho((atual) => ({ ...atual, bio: event.target.value }));
              if (erros.bio) setErros((atual) => ({ ...atual, bio: undefined }));
              if (erroApi) setErroApi("");
            }}
            aria-invalid={erros.bio ? "true" : undefined}
            aria-describedby={
              erros.bio ? "profile-edit-bio-contador profile-edit-bio-erro" : "profile-edit-bio-contador"
            }
            disabled={salvando}
          />
          {erros.bio && (
            <p id="profile-edit-bio-erro" className="profile-error" role="alert">
              {erros.bio}
            </p>
          )}
        </div>

        <fieldset className="profile-avatar-fieldset" disabled={salvando}>
          <legend className="profile-avatar-fieldset__legend">Avatar</legend>
          <div className="profile-avatar-grid" role="radiogroup" aria-label="Escolha de avatar">
            <label className={`profile-avatar-option${rascunho.avatar === "" ? " profile-avatar-option--selected" : ""}`}>
              <input
                className="profile-avatar-option__input"
                type="radio"
                name="avatar"
                value=""
                checked={rascunho.avatar === ""}
                onChange={() => {
                  setRascunho((atual) => ({ ...atual, avatar: "" }));
                  if (erros.avatar) setErros((atual) => ({ ...atual, avatar: undefined }));
                  if (erroApi) setErroApi("");
                }}
              />
              <Avatar nome={rascunho.nomeExibido || perfil.nomeExibido} avatar="" tamanho="sm" />
              <span className="profile-avatar-option__label">Iniciais</span>
            </label>

            {AVATARES_PRESET.map((opcao) => {
              const selecionado = rascunho.avatar === opcao.valor;
              return (
                <label
                  key={opcao.valor}
                  className={`profile-avatar-option${selecionado ? " profile-avatar-option--selected" : ""}`}
                >
                  <input
                    className="profile-avatar-option__input"
                    type="radio"
                    name="avatar"
                    value={opcao.valor}
                    checked={selecionado}
                    onChange={() => {
                      setRascunho((atual) => ({ ...atual, avatar: opcao.valor }));
                      if (erros.avatar) setErros((atual) => ({ ...atual, avatar: undefined }));
                      if (erroApi) setErroApi("");
                    }}
                  />
                  <Avatar nome={rascunho.nomeExibido || perfil.nomeExibido} avatar={opcao.valor} tamanho="sm" />
                  <span className="profile-avatar-option__label">{opcao.rotulo}</span>
                </label>
              );
            })}
          </div>
          {erros.avatar && (
            <p className="profile-error" role="alert">
              {erros.avatar}
            </p>
          )}
        </fieldset>

        {erroApi && (
          <p className="profile-error" role="alert">
            {erroApi}
          </p>
        )}

        <div className="profile-edit-actions">
          <button
            type="submit"
            className="profile-button profile-button--primary"
            disabled={salvando || !temMudancas}
          >
            {salvando ? "Salvando…" : "Salvar"}
          </button>
          <button
            type="button"
            className="profile-button"
            onClick={onCancelar}
            disabled={salvando}
          >
            Cancelar
          </button>
        </div>
      </form>
    </section>
  );
}
