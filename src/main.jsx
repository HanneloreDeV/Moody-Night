import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './components/ui/Badge.module.css';

createRoot(document.getElementById('root')).render(<App mode="web" />);
