import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import './index.css';
import { AuthProvider } from './context/AuthContext.jsx';
import { VenueDataProvider } from './context/VenueDataContext.jsx';
import App from './App.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <VenueDataProvider>
          <App />
        </VenueDataProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
