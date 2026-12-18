import { createContext, useContext, useEffect, useState } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ensureSession, isConfigured } from "./lib/supabase";
import { CenterScreen, Logo, Snow, Spinner } from "./components/ui";
import { Home } from "./pages/Home";
import { Play } from "./pages/Play";
import { Tv } from "./pages/Tv";

const UserContext = createContext<string>("");
export const useUserId = () => useContext(UserContext);

function SetupNeeded() {
  return (
    <CenterScreen>
      <Logo />
      <div className="card max-w-lg p-6 text-left">
        <h2 className="mb-2 text-2xl font-bold">Nesten klar! 🔧</h2>
        <p>
          Lag filen <code className="rounded bg-black/30 px-1">.env</code> med{" "}
          <code className="rounded bg-black/30 px-1">VITE_SUPABASE_URL</code> og{" "}
          <code className="rounded bg-black/30 px-1">VITE_SUPABASE_ANON_KEY</code>, og start appen på nytt. Se README.md.
        </p>
      </div>
    </CenterScreen>
  );
}

export function App() {
  const [userId, setUserId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isConfigured) return;
    ensureSession()
      .then(setUserId)
      .catch((e: Error) =>
        setError(
          /anonymous/i.test(e.message)
            ? "Anonym innlogging er skrudd av. Slå på «Allow anonymous sign-ins» i Supabase (Authentication → Sign In / Providers)."
            : e.message,
        ),
      );
  }, []);

  return (
    <>
      <Snow />
      {!isConfigured ? (
        <SetupNeeded />
      ) : error ? (
        <CenterScreen>
          <Logo />
          <div className="card max-w-lg p-6">⚠️ {error}</div>
          <button className="btn btn-gold" onClick={() => location.reload()}>
            Prøv igjen
          </button>
        </CenterScreen>
      ) : !userId ? (
        <CenterScreen>
          <Spinner label="Varmer opp…" />
        </CenterScreen>
      ) : (
        <UserContext.Provider value={userId}>
          <BrowserRouter>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/j/:code" element={<Play />} />
              <Route path="/tv/:code" element={<Tv />} />
              <Route path="*" element={<Home />} />
            </Routes>
          </BrowserRouter>
        </UserContext.Provider>
      )}
    </>
  );
}
