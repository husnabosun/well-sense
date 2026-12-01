import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import Layout from './components/Layout';
import Overview from './pages/Overview';
import WellDetail from './pages/WellDetail';
import Twin from './pages/Twin';
import { DecisionLog, Placeholder, WellsList } from './pages/Misc';
import { DecisionProvider } from './lib/decisionLog';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <DecisionProvider>
      <BrowserRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Overview />} />
            <Route path="kuyular" element={<WellsList />} />
            <Route path="kuyular/:id" element={<WellDetail />} />
            <Route path="ikiz" element={<Twin />} />
            <Route path="karar-gunlugu" element={<DecisionLog />} />
            <Route path="uyarilar" element={<Placeholder title="Uyarılar" />} />
            <Route path="laboratuvar" element={<Placeholder title="Laboratuvar" />} />
            <Route path="model" element={<Placeholder title="Model performansı" />} />
            <Route path="ayarlar" element={<Placeholder title="Ayarlar" />} />
            <Route path="*" element={<Placeholder title="Sayfa bulunamadı" />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </DecisionProvider>
  </React.StrictMode>,
);
