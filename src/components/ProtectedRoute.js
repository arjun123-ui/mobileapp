import React from 'react';
import { ActivityIndicator, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { NavigateRedirect } from '../navigation/RouterContext';

export default function ProtectedRoute({ allowedRoles = [], children }) {
  const { user, isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#f8faf9' }}>
        <ActivityIndicator size="large" color="#085447" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <NavigateRedirect to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <NavigateRedirect to="/unauthorized" replace />;
  }

  return children || null;
}
