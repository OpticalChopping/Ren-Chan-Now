import { createRoot } from 'react-dom/client';
import App from './App';
import './styles.css';
import './theme-light.css';
import { installRuntimeLogging } from './lib/logger';

// Apply the saved theme before first paint so the editor never flashes the wrong mode.
try {
  const savedTheme = window.localStorage.getItem('stagelab.theme') === 'light' ? 'light' : 'dark';
  document.documentElement.dataset.theme = savedTheme;
  document.documentElement.style.colorScheme = savedTheme;
} catch {
  document.documentElement.dataset.theme = 'dark';
}

// Capture console output and uncaught errors into the in-app log panel before React mounts.
installRuntimeLogging();

createRoot(document.getElementById('root')!).render(<App />);
