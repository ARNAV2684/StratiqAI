import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/host-grotesk';
import '@fontsource/atkinson-hyperlegible-mono/400.css';
import '@fontsource/atkinson-hyperlegible-mono/500.css';
import './styles/global.css';
import App from './App';
import { useApp } from './state/app';
import { useMode } from './state/mode';
import { useNova } from './nova/store';

// Dev builds only: lets the demo-video recorder script Nova's lines. Stripped from production.
if (import.meta.env.DEV) Object.assign(window, { __stratiq: { useApp, useMode, useNova } });

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
);
