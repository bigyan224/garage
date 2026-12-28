import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './theme.css';
import './styles.css';

// Register the PWA service worker (vite-plugin-pwa, autoUpdate).
import { registerSW } from 'virtual:pwa-register';
import { completeOAuthReturn } from './supabase.js';
registerSW({ immediate: true });
completeOAuthReturn();

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
