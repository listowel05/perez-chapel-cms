import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

async function bootstrap() {
  // When VITE_DEMO_MODE=true, start the in-browser mock server BEFORE React mounts.
  if (import.meta.env.VITE_DEMO_MODE === 'true') {
    const { startMockServer } = await import('./mocks/browser.js');
    await startMockServer();
  }
  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}

bootstrap();