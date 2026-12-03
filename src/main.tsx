import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from 'react-router-dom';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './index.css';
import Layout from './components/Layout';
import Landing from './pages/Landing';
import Overview from './pages/Overview';
import WellPage from './pages/WellPage';
import Alerts from './pages/Alerts';
import Wells from './pages/Wells';
import Model from './pages/Model';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';
import { StoreProvider } from './lib/store';
import { lastWell, wellPath, type TabSlug } from './lib/routes';

/** Old top-level pages now live inside the well: keep their links working. */
function ToWellTab({ tab }: { tab: TabSlug }) {
  const { search } = useLocation();
  const asked = Number(new URLSearchParams(search).get('kuyu'));
  return <Navigate to={wellPath(asked || lastWell(), tab) + search} replace />;
}
function OldWell() {
  const { id } = useParams();
  return <Navigate to={wellPath(Number(id) || lastWell())} replace />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route index element={<Landing />} />
          <Route element={<Layout />}>
            <Route path="genel-bakis" element={<Overview />} />
            <Route path="kuyular" element={<Wells />} />
            <Route path="kuyular/:id" element={<OldWell />} />
            <Route path="kuyu/:id/*" element={<WellPage />} />
            <Route path="ikiz" element={<ToWellTab tab="dijital-ikiz" />} />
            <Route path="kayit-defteri" element={<ToWellTab tab="kayit-defteri" />} />
            <Route path="karar-gunlugu" element={<Navigate to="/kayit-defteri?tur=karar" replace />} />
            <Route path="kanit-arsivi" element={<Navigate to="/kayit-defteri" replace />} />
            <Route path="uyarilar" element={<Alerts />} />
            <Route path="laboratuvar" element={<ToWellTab tab="laboratuvar" />} />
            <Route path="model" element={<Model />} />
            <Route path="ayarlar" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  </React.StrictMode>,
);
