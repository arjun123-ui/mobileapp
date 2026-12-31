import React from 'react';
import { AuthProvider } from './src/context/AuthContext';
import { RouterProvider } from './src/navigation/RouterContext';
import AppNavigator from './src/navigation/AppNavigator';

export default function App() {
  return (
    <AuthProvider>
      <RouterProvider initialPath="/">
        <AppNavigator />
      </RouterProvider>
    </AuthProvider>
  );
}
