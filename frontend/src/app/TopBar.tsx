import { NavLink } from "react-router";
import { logout } from "../features/auth/session";
import { useSession } from "../features/auth/useSession";

export default function TopBar() {
  const status = useSession();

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
          <NavLink className="auth-button app-nav-link" to="/perfil">
            Perfil
          </NavLink>
          <button className="auth-button" type="button" onClick={() => void logout().catch(() => undefined)}>
            Sair
          </button>
        </nav>
      )}
    </header>
  );
}
