import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { view } from '@forge/bridge';
import { App } from './App';
import './index.css';

async function bootstrap() {
  try {
    // Enable Atlassian Forge theme synchronization (light & dark modes) before first paint.
    await view.theme.enable();
  } catch {
    // Outside Jira Cloud (e.g. local preview), CSS token fallbacks apply gracefully.
  }

  const rootEl = document.getElementById('root');
  if (!rootEl) {
    throw new Error('Root mount element #root not found.');
  }

  createRoot(rootEl).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

void bootstrap();
