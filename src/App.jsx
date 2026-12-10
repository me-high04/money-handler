import Review from './pages/Review.jsx';
import Bursts from './components/Burst.jsx';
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
import Savings from './pages/Savings.jsx';
import Splash from './components/Splash.jsx';

const nameOf = (email) => { const n = (email || '').split('@')[0].split(/[._-]/)[0]; return n ? n.charAt(0).toUpperCase() + n.slice(1) : ''; };

export default function App() {
  const [session, setSession] = useState(undefined);
  return (<><AppInner session={session} setSession={setSession} /><Splash name={session ? nameOf(session.user.email) : ''} /><Bursts /></>);
}

function AppInner({ session, setSession }) {

  useEffect(() => {
    if (import.meta.env.VITE_MOCK === '1') { setSession({ user: { id: 'mock', email: 'mihai@example.com' } }); return undefined; }
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, [setSession]);

  if (session === undefined) return <div className="boot" aria-busy="true"><span className="boot-dot" /><span className="sr-only">Se încarcă…</span></div>;
  if (!session) return <Login />;

  return (
    <ErrorBoundary>
    <FeedbackProvider>
    <DataProvider key={session.user.id}>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Home user={session.user} />} />
            <Route path="tranzactii" element={<Transactions />} />
            <Route path="recurente" element={<Recurring />} />
            <Route path="obiective" element={<Goals />} />
            <Route path="economii" element={<Savings />} />
            <Route path="raport" element={<Report />} />
            <Route path="bon" element={<Receipt />} />
            <Route path="comun" element={<Shared user={session.user} />} />
            <Route path="setari" element={<Settings user={session.user} />} />
            <Route path="verifica" element={<Review />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DataProvider>
    </FeedbackProvider>
    </ErrorBoundary>
  );
}
