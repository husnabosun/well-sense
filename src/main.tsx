import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import '@fontsource/dm-sans/400.css';
import '@fontsource/dm-sans/500.css';
import '@fontsource/dm-sans/600.css';
import '@fontsource/dm-sans/700.css';
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/500.css';
import './index.css';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import WellDetail from './pages/WellDetail';
import Twin from './pages/Twin';
import Alerts from './pages/Alerts';
import Wells from './pages/Wells';
import Lab from './pages/Lab';
import Ledger from './pages/Ledger';
import Model from './pages/Model';
import Settings from './pages/Settings';
import NotFound from './pages/NotFound';
import { StoreProvider } from './lib/store';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <StoreProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Overview />} />
            <Route path="kuyular" element={<Wells />} />
            <Route path="kuyular/:id" element={<WellDetail />} />
            <Route path="ikiz" element={<Twin />} />
            <Route path="kayit-defteri" element={<Ledger />} />
            <Route path="karar-gunlugu" element={<Navigate to="/kayit-defteri?tur=karar" replace />} />
            <Route path="kanit-arsivi" element={<Navigate to="/kayit-defteri" replace />} />
            <Route path="uyarilar" element={<Alerts />} />
            <Route path="laboratuvar" element={<Lab />} />
            <Route path="model" element={<Model />} />
            <Route path="ayarlar" element={<Settings />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </StoreProvider>
  </React.StrictMode>,
);
