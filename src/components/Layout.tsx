import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';
import Toaster from './Toaster';

export default function Layout() {
  return (
    <div className="min-h-screen">
      <Sidebar />
      <main className="lg:ml-[264px] print:ml-0"><Outlet /></main>
      <Toaster />
    </div>
  );
}
