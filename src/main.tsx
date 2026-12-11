import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import 'katex/dist/katex.min.css';
import '@fontsource/press-start-2p/latin-400.css';
import './styles.css';
import App from './App';
import { BankProvider } from './lib/bank';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HashRouter>
      <BankProvider>
        <App />
      </BankProvider>
    </HashRouter>
  </React.StrictMode>,
);
