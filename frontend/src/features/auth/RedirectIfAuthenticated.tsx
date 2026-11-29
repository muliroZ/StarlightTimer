import { Navigate, Outlet, useLocation } from "react-router";
import { redirectTarget } from "./redirectTarget";
import { useSession } from "./useSession";

export default function RedirectIfAuthenticated() {
  const status = useSession();
  const location = useLocation();

  if (status === "loading") return <p className="auth-status" role="status">Carregando…</p>;
  if (status === "authenticated") return <Navigate to={redirectTarget(location.state)} replace />;
  return <Outlet />;
}
