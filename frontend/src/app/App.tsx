import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import AnotacoesPage from "../features/annotations/AnotacoesPage";
import CadastroPage from "../features/auth/CadastroPage";
import LoginPage from "../features/auth/LoginPage";
import RedirectIfAuthenticated from "../features/auth/RedirectIfAuthenticated";
import RequireAuth from "../features/auth/RequireAuth";
import { restoreSession } from "../features/auth/session";
import ConstelacoesPage from "../features/constellations/ConstelacoesPage";
import AmigosPage from "../features/friends/AmigosPage";
import PerfilAmigoPage from "../features/friends/PerfilAmigoPage";
import StarLogPage from "../features/history/StarLogPage";
import PreviaPage from "../features/preview/PreviaPage";
import PerfilPage from "../features/profile/PerfilPage";
import ProfilePage from "../features/profile/ProfilePage";
import "../features/auth/auth-pages.css";
import TimerPage from "../features/timer/TimerPage";
import AppShell from "./AppShell";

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
          <Route path="/previa" element={<PreviaPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/" element={<TimerPage />} />
            <Route path="/star-log" element={<StarLogPage />} />
            <Route path="/anotacoes" element={<AnotacoesPage />} />
            <Route path="/perfil" element={<ProfilePage />} />
            <Route path="/constelacoes" element={<ConstelacoesPage />} />
            <Route path="/amigos" element={<AmigosPage />} />
            <Route path="/amigos/:id" element={<PerfilAmigoPage />} />
            <Route path="/configuracoes" element={<PerfilPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
