import '@fontsource/press-start-2p/latin-400.css';
import '@fontsource/chakra-petch/latin-400.css';
import '@fontsource/chakra-petch/latin-600.css';
import './styles/base.css';
import './styles/app.css';
import './styles/play.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App, Splash } from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ArcadeProvider } from './hooks/useArcade';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ArcadeProvider fallback={<Splash />}><App /></ArcadeProvider>
    </ErrorBoundary>
  </StrictMode>,
);
