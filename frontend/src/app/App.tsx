import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import CadastroPage from "../features/auth/CadastroPage";
import LoginPage from "../features/auth/LoginPage";
import RedirectIfAuthenticated from "../features/auth/RedirectIfAuthenticated";
import RequireAuth from "../features/auth/RequireAuth";
import { restoreSession } from "../features/auth/session";
import StarLogPage from "../features/history/StarLogPage";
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
          <Route element={<RequireAuth />}>
            <Route path="/" element={<TimerPage />} />
            <Route path="/star-log" element={<StarLogPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AppShell>
    </BrowserRouter>
  );
}
