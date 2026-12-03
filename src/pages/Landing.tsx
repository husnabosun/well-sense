import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight } from 'lucide-react';
import DataStory from '../components/DataStory';

/** First screen: logo and the way into the demo; below it, the data and method section. */
export default function Landing() {
  return (
    <div className="bg-white">
      <div className="flex min-h-screen flex-col items-center justify-center gap-8 p-6 text-center">
        <h1 className="w-full max-w-xl"><img src="/brand/logo.jpg" alt="WellSense" className="w-full" /></h1>
        <p className="max-w-md text-muted">Jeotermal bölgelerde kuyu suyundaki boru saha sensörlerinin ölçümlerinden tahmin eder ve operatöre eylem önerir.</p>
        <div className="flex flex-wrap justify-center gap-3">
          <Link to="/genel-bakis" className="btn btn-dark !min-h-[52px] !px-8 !text-base">Demoyu dene<ArrowRight size={18} aria-hidden="true" /></Link>
          <button type="button" className="btn !min-h-[52px] !px-6 !text-base" onClick={() => document.getElementById('veri')?.scrollIntoView({ behavior: 'smooth' })}>
            Veri ve yöntemimiz<ArrowDown size={18} aria-hidden="true" />
          </button>
        </div>
        <p className="text-xs text-muted">Demo sürümü · örnek verilerle çalışır</p>
      </div>
      <DataStory />
      <div className="pb-16 text-center">
        <Link to="/genel-bakis" className="btn btn-dark">Demoyu dene<ArrowRight size={16} aria-hidden="true" /></Link>
      </div>
    </div>
  );
}
