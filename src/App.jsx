import { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom';
import { supabase } from './supabase.js';
import { DataProvider } from './context.jsx';
import Layout from './components/Layout.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { FeedbackProvider } from './components/Feedback.jsx';
import Login from './pages/Login.jsx';
import Home from './pages/Home.jsx';
import Transactions from './pages/Transactions.jsx';
import Recurring from './pages/Recurring.jsx';
import Goals from './pages/Goals.jsx';
import Report from './pages/Report.jsx';
import Receipt from './pages/Receipt.jsx';
import Shared from './pages/Shared.jsx';
import Settings from './pages/Settings.jsx';
import AppLock from './components/AppLock.jsx';

export default function App() {
  const [session, setSession] = useState(undefined);

  useEffect(() => {
    if (import.meta.env.VITE_MOCK === '1') { setSession({ user: { id: 'mock', email: 'mihai@example.com' } }); return undefined; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  if (session === undefined) return <div className="boot" aria-busy="true"><span className="boot-dot" /><span className="sr-only">Se încarcă…</span></div>;
  if (!session) return <Login />;

  return (
    <ErrorBoundary>
    <AppLock>
    <FeedbackProvider>
    <DataProvider key={session.user.id}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home user={session.user} />} />
            <Route path="tranzactii" element={<Transactions />} />
            <Route path="recurente" element={<Recurring />} />
            <Route path="obiective" element={<Goals />} />
            <Route path="raport" element={<Report />} />
            <Route path="bon" element={<Receipt />} />
            <Route path="comun" element={<Shared user={session.user} />} />
            <Route path="setari" element={<Settings user={session.user} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataProvider>
    </FeedbackProvider>
    </AppLock>
    </ErrorBoundary>
  );
}
