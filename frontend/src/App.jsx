import { lazy, Suspense, useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Link } from 'react-router-dom';
import { LazyMotion, MotionConfig, domAnimation } from 'motion/react';
import { MapPin } from 'lucide-react';
import EmployeeForm from './components/EmployeeForm';
import ParkingNav from './components/ui/BottomNav';
import ThemeToggle from './components/ui/ThemeToggle';
import ServerStatusBadge from './components/ui/ServerStatusBadge';
import ErrorBoundary from './components/ErrorBoundary';
import { checkServerHealth } from './api';

const AdminDashboard = lazy(() => import('./components/AdminDashboard'));

function ParkingApp() {
  const [status, setStatus] = useState('checking');
  useEffect(() => {
    let active = true;
    let checking = false;
    async function check() {
      if (document.hidden || checking) return;
      checking = true;
      const result = await checkServerHealth();
      if (active) setStatus(result.ok ? 'online' : 'offline');
      checking = false;
    }
    check();
    const timer = window.setInterval(check, 30000);
    document.addEventListener('visibilitychange', check);
    return () => {
      active = false;
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Ke konten utama
      </a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Parkir Pabrik, beranda">
            <img className="parking-sign" src="/favicon.svg" alt="" width="35" height="35" />
            <span>Parkir Pabrik</span>
          </Link>
          <span className="location">
            <MapPin />
            Jepara
          </span>
          <ParkingNav />
          <div className="header-tools">
            <ServerStatusBadge status={status} />
            <ThemeToggle />
          </div>
        </div>
      </header>
      <main id="main" tabIndex="-1">
        <Suspense
          fallback={
            <div role="status" className="page page-loading">
              Memuat rekap parkir…
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<EmployeeForm offline={status === 'offline'} />} />
            <Route path="/admin" element={<AdminDashboard />} />
          </Routes>
        </Suspense>
      </main>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <MotionConfig reducedMotion="user" transition={{ duration: 0.16, ease: 'easeOut' }}>
          <LazyMotion features={domAnimation}>
            <ParkingApp />
          </LazyMotion>
        </MotionConfig>
      </BrowserRouter>
    </ErrorBoundary>
  );
}
