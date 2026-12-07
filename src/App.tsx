import { lazy, Suspense, useEffect } from 'react';
import { HashRouter, Route, Routes, useLocation, useParams } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { SetHub } from './pages/SetHub';
import { useSettings } from './store/settings';
import { NotFound } from './pages/NotFound';

const ModeShell = lazy(() => import('./pages/ModeShell'));
const Stats = lazy(() => import('./pages/Stats'));
const Settings = lazy(() => import('./pages/Settings'));
const Import = lazy(() => import('./pages/Import'));
const Classes = lazy(() => import('./pages/Classes'));

/** Remount the mode shell whenever the set or mode changes so settings don't leak between modes. */
function ModeRoute() {
  const { setId, modeId } = useParams();
  return <ModeShell key={`${setId}/${modeId}`} />;
}

function ScrollTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export function App() {
  const theme = useSettings((s) => s.theme);
  const reduced = useSettings((s) => s.reducedMotion);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
  }, [theme, reduced]);

  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
      <HashRouter>
        <ScrollTop />
        <Layout>
          <Suspense fallback={<div className="loading">Loading…</div>}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/set/:setId" element={<SetHub />} />
              <Route path="/set/:setId/play/:modeId" element={<ModeRoute />} />
              <Route path="/classes" element={<Classes />} />
              <Route path="/stats" element={<Stats />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/import" element={<Import />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
          </Suspense>
        </Layout>
      </HashRouter>
    </MotionConfig>
  );
}
