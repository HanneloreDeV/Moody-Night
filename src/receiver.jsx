import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';

// Chromecast / TV receiver. 
createRoot(document.getElementById('root')).render(<App mode="tv" />);
