/**
 * Entry point for the frontend.
 */

// --- IMPORTS ---
import { App } from './app.tsx';
import './styles/global.css';
import './styles/tokens.css';
// served from this site, so no font provider learns who visits
import '@fontsource/jetbrains-mono/400.css';
import '@fontsource/jetbrains-mono/600.css';
import '@fontsource/luckiest-guy/400.css';
import '@fontsource/nunito/400.css';
import '@fontsource/nunito/600.css';
import '@fontsource/nunito/700.css';
import '@fontsource/patrick-hand/400.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

// --- CODE ---
// mount the app
createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
