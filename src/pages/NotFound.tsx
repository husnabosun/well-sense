import { Link } from 'react-router-dom';
import Header from '../components/Header';

export default function NotFound() {
  return (
    <>
      <Header title="Sayfa bulunamadı" />
      <div className="p-4 sm:p-7"><div className="card p-6 text-sm">Aradığın sayfa yok. <Link className="text-brand underline" to="/">Genel bakışa dön</Link></div></div>
    </>
  );
}
