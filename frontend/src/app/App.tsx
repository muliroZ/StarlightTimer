import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import CadastroPage from "../features/auth/CadastroPage";
import LoginPage from "../features/auth/LoginPage";
import RedirectIfAuthenticated from "../features/auth/RedirectIfAuthenticated";
import RequireAuth from "../features/auth/RequireAuth";
import { restoreSession } from "../features/auth/session";
import PerfilPage from "../features/profile/PerfilPage";
import "../features/auth/auth-pages.css";
import AppShell from "./AppShell";
import HomePage from "./HomePage";

export default function App() {
  useEffect(() => {
    void restoreSession();
  }, []);

  return (
    <BrowserRouter>
      <AppShell>
        <Routes>
          <Route element={<RedirectIfAuthenticated />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/cadastro" element={<CadastroPage />} />
          </Route>
          <Route element={<RequireAuth />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/perfil" element={<PerfilPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}