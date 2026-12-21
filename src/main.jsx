import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import { applyReducedMotion, initialReducedMotion } from './motion.js';

// Apply the saved motion choice (or the system setting) before the first paint.
applyReducedMotion(initialReducedMotion());

createRoot(document.getElementById('root')).render(<App />);
