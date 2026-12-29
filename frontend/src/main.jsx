import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import 'antd/dist/reset.css';
import './index.css';
import App from './App.jsx';
import LangProvider from './i18n/LangProvider';
import AuthProvider from './auth/AuthProvider';
import { applyCssVars } from './theme';

// Ghi bộ màu, khoảng cách, font từ theme.js ra biến CSS trước khi vẽ giao diện
applyCssVars();

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <LangProvider>
      <AuthProvider>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </AuthProvider>
    </LangProvider>
  </StrictMode>
);
