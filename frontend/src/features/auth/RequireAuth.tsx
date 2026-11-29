import { Navigate, Outlet, useLocation } from "react-router";
import { useSession } from "./useSession";

export default function RequireAuth() {
  const status = useSession();
  const location = useLocation();

  if (status === "loading") return <p className="auth-status" role="status">Carregando…</p>;
  if (status === "anonymous") return <Navigate to="/login" replace state={{ from: location }} />;
  return <Outlet />;
}
