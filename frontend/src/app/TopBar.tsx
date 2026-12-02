import { NavLink } from "react-router";
import { logout } from "../features/auth/session";
import { useSession } from "../features/auth/useSession";

export default function TopBar() {
  const status = useSession();

  return (
    <header className="auth-topbar">
      <h1>StarlightTimer</h1>
      {status === "authenticated" && (
        <nav aria-label="Navegação principal" style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          <NavLink className="auth-button" to="/" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
            Timer
          </NavLink>
          <NavLink className="auth-button" to="/perfil" style={{ display: "inline-flex", alignItems: "center", textDecoration: "none" }}>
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