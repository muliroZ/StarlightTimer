import { logout } from "../features/auth/session";
import { useSession } from "../features/auth/useSession";

export default function TopBar() {
  const status = useSession();

  return (
    <header className="auth-topbar">
      <h1>StarlightTimer</h1>
      {status === "authenticated" && (
        <button className="auth-button" type="button" onClick={() => void logout().catch(() => undefined)}>
          Sair
        </button>
      )}
    </header>
  );
}
