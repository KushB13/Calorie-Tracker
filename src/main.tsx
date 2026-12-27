import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { watchTextSize } from '@/lib/textSize';
import './index.css';

watchTextSize();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
