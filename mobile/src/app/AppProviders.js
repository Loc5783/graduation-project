import React from 'react';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { AlertProvider } from '../context/AlertContext';
import { DevicesProvider } from '../context/DevicesContext';

export default function AppProviders({ children }) {
  return (
    <AuthProvider>
      <ThemeProvider>
        <AlertProvider>
          <DevicesProvider>
            {children}
          </DevicesProvider>
        </AlertProvider>
      </ThemeProvider>
    </AuthProvider>
  );
}
