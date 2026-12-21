import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';
import Overlay from './Overlay.jsx';
createRoot(document.getElementById('root')).render(location.hash === '#overlay' ? <Overlay /> : <App />);
