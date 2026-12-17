import { createRoot } from 'react-dom/client';
import '@fontsource/unbounded/cyrillic-600.css';
import '@fontsource/unbounded/latin-600.css';
import '@fontsource-variable/inter';
import { lightweight } from './lib/device';
import App from './App';
import './style.css';
import './tune.css';
import './atlas.css';
import './aurora.css';
import './drawers.css';
import './mobile.css';
import './cartography.css';
import { installTouch } from './touch';
installTouch();
import icon from './assets/favicon.svg?inline';
document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = icon;
if (lightweight) document.documentElement.classList.add('lightweight');
const root = createRoot(document.getElementById('root')!);
function renderLocation() {
  root.render(<App key={location.hash} />);
}
window.addEventListener('hashchange', () => {
  if (location.hash && !/^#(home|map|music|radio|concerts|profile|favorites)$/.test(location.hash))
    renderLocation();
});
renderLocation();
