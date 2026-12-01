import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';

import './styles/variables.css';
import './styles/global.css';
import './styles/responsive.css';

// Retire browser-local demo records and tokens; all CRM data now comes from APIs.
try {
  localStorage.removeItem('crm-frontend-only-data-v1');
  for (const key of ['blw.accessToken', 'blw.refreshToken']) {
    if (/mockr?\./.test(sessionStorage.getItem(key) || '')) sessionStorage.removeItem(key);
  }
} catch { /* Browser storage may be disabled; API errors remain visible in the UI. */ }

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
