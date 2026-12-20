import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

createRoot(document.getElementById('root')).render(<App />);

// Visit counts with GoatCounter (no cookies, no personal data). The deploy
// workflow passes the optional GOATCOUNTER_CODE repository variable as
// VITE_GOATCOUNTER_CODE. Without it, no analytics script loads.
const goatCode = import.meta.env.VITE_GOATCOUNTER_CODE;
if (goatCode && /^[a-z0-9-]+$/.test(goatCode)) {
  const script = document.createElement('script');
  script.async = true;
  script.dataset.goatcounter = `https://${goatCode}.goatcounter.com/count`;
  script.src = 'https://gc.zgo.at/count.js';
  document.head.appendChild(script);
}
