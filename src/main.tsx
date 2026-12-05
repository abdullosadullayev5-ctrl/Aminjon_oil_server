import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { LangProvider } from './i18n';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/quickcalc.css';
import './styles/admin.css';
import './styles/kassa.css';
import './styles/checkin.css';
import './styles/cart.css';
import './styles/theme.css';
import './styles/premium.css';
import './styles/reference.css';

/** Yuklanish ekrani kamida shuncha vaqt turadi — bir zumda "chaqnab" ketmasin. */
const BOOT_MIN_MS = 650;

function hideBoot(): void {
  const boot = document.getElementById('boot');
  if (!boot) return;
  const rest = Math.max(0, BOOT_MIN_MS - performance.now());
  window.setTimeout(() => {
    boot.classList.add('is-done');
    window.setTimeout(() => boot.remove(), 500);
  }, rest);
}

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <LangProvider>
      <App />
    </LangProvider>
  </StrictMode>,
);

hideBoot();
