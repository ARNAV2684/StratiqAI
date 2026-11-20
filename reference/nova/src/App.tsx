import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import AppShell from '@/components/layout/AppShell';
import NovaCompanion from '@/nova/NovaCompanion';
import NovaConsole from '@/nova/NovaConsole';
import SourceTrace from '@/components/SourceTrace';

const Wake = lazy(() => import('@/pages/Wake'));
const Boot = lazy(() => import('@/pages/Boot'));
const Command = lazy(() => import('@/pages/Command'));
const Lab = lazy(() => import('@/pages/Lab'));
const Health = lazy(() => import('@/pages/Health'));
const Forecast = lazy(() => import('@/pages/Forecast'));
const Alerts = lazy(() => import('@/pages/Alerts'));
const Memory = lazy(() => import('@/pages/Memory'));
const Connections = lazy(() => import('@/pages/Connections'));
const Report = lazy(() => import('@/pages/Report'));
const OrbPreview = import.meta.env.DEV ? lazy(() => import('@/pages/OrbPreview')) : null;

const Loading = () => (
  <div className="grid h-[60dvh] place-items-center text-sm text-muted" role="status">
    Loading…
  </div>
);

function Page({ children }: { children: React.ReactNode }) {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }}>
      {children}
    </motion.div>
  );
}

export default function App() {
  const loc = useLocation();
  if (OrbPreview && loc.pathname === '/orb') return <Suspense fallback={null}><OrbPreview /></Suspense>;
  if (loc.pathname === '/' || loc.pathname === '/boot')
    return <Suspense fallback={null}>{loc.pathname === '/' ? <Wake /> : <Boot />}</Suspense>;
  return (
    <>
      <AppShell>
        <Suspense fallback={<Loading />}>
          <AnimatePresence mode="wait">
            <Routes location={loc} key={loc.pathname}>
              <Route path="/command" element={<Page><Command /></Page>} />
              <Route path="/lab" element={<Page><Lab /></Page>} />
              <Route path="/health" element={<Page><Health /></Page>} />
              <Route path="/forecast" element={<Page><Forecast /></Page>} />
              <Route path="/alerts" element={<Page><Alerts /></Page>} />
              <Route path="/memory" element={<Page><Memory /></Page>} />
              <Route path="/connections" element={<Page><Connections /></Page>} />
              <Route path="/report" element={<Page><Report /></Page>} />
              <Route path="*" element={<Navigate to="/command" replace />} />
            </Routes>
          </AnimatePresence>
        </Suspense>
      </AppShell>
      <NovaConsole />
      <SourceTrace />
      <NovaCompanion />
    </>
  );
}
