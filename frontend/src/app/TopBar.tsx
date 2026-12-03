import { useEffect } from "react";
import { Link, NavLink } from "react-router";
import { logout } from "../features/auth/session";
import { useSession } from "../features/auth/useSession";
import Avatar from "../features/profile/Avatar";
import { carregarPerfil, usePerfil } from "../features/profile/perfilStore";
import type { Perfil } from "../features/profile/profileApi";

function UserChip({ perfil }: { perfil: Perfil }) {
  return (
    <Link
      className="user-chip"
      to="/perfil"
      aria-label={`Abrir perfil de ${perfil.nomeExibido}`}
    >
      <Avatar nome={perfil.nomeExibido} avatar={perfil.avatar} tamanho="sm" />
      <span className="user-chip__name">{perfil.nomeExibido}</span>
    </Link>
  );
}

export default function TopBar() {
  const status = useSession();
  const perfilState = usePerfil();

  useEffect(() => {
    if (status === "authenticated" && perfilState.status === "idle") {
      void carregarPerfil();
    }
  }, [status, perfilState.status]);

  return (
    <header className="auth-topbar">
      <h1>StarlightTimer</h1>
      {status === "authenticated" && (
        <nav className="app-nav" aria-label="Navegação principal">
          <NavLink className="auth-button app-nav-link" to="/" end>
            Timer
          </NavLink>
          <NavLink className="auth-button app-nav-link" to="/star-log">
            Star Log
          </NavLink>
          <NavLink className="auth-button app-nav-link" to="/anotacoes">
            Anotações
          </NavLink>
          <NavLink className="auth-button app-nav-link" to="/perfil">
            Perfil
          </NavLink>
          <NavLink className="auth-button app-nav-link" to="/constelacoes">
            Constelações
          </NavLink>
          <NavLink className="auth-button app-nav-link" to="/amigos">
            Amigos
          </NavLink>
          <NavLink className="auth-button app-nav-link" to="/configuracoes">
            Configurações
          </NavLink>
          {perfilState.perfil && <UserChip perfil={perfilState.perfil} />}
          <button className="auth-button" type="button" onClick={() => void logout().catch(() => undefined)}>
            Sair
          </button>
        </nav>
      )}
    </header>
  );
}
