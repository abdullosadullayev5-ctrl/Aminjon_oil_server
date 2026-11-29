import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { LangProvider } from './i18n';
import './styles/base.css';
import './styles/layout.css';
import './styles/components.css';
import './styles/admin.css';
import './styles/cart.css';
import './styles/theme.css';
import './styles/premium.css';
import './styles/reference.css';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <LangProvider>
      <App />
    </LangProvider>
  </StrictMode>,
);
