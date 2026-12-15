import { createRoot } from 'react-dom/client';
import '@fontsource/unbounded/cyrillic-600.css';
import '@fontsource/unbounded/latin-600.css';
import '@fontsource-variable/inter';
import App from './App';
import './style.css';
import icon from './assets/favicon.svg?inline';
document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = icon;
const root = createRoot(document.getElementById('root')!);
function renderLocation() {
  root.render(<App key={location.hash} />);
}
window.addEventListener('hashchange', renderLocation);
renderLocation();
