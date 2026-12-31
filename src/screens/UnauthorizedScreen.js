import React from 'react';
import { SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from '../navigation/RouterContext';
import { ActionButton, Card, COLORS } from '../components/ui/NativeUI';

export default function UnauthorizedScreen() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const getDashboardPath = () => {
    switch (user?.role) {
      case 'ADMIN':
        return '/admin/dashboard';
      case 'PRINCIPAL':
        return '/principal/dashboard';
      case 'HOD':
        return '/hod/dashboard';
      case 'TEACHER':
        return '/teacher/dashboard';
      case 'STUDENT':
        return '/student/dashboard';
      case 'PARENT':
        return '/parent/dashboard';
      default:
        return '/login';
    }
  };

  const handleSignOut = () => {
    if (logout) logout();
    navigate('/login', { replace: true });
  };

  return (
    <SafeAreaView style={styles.root}>
      <Card style={{ width: '100%', padding: 22 }}>
        <Text style={styles.title}>Access Denied</Text>
        <Text style={styles.sub}>
          You do not have the required permissions or role ({user?.role || 'Guest'}) to view this protected page.
        </Text>
        <View style={{ gap: 10, marginTop: 14 }}>
          <ActionButton title="Go to Dashboard" onPress={() => navigate(getDashboardPath(), { replace: true })} />
          <ActionButton title="Sign Out" variant="outline" onPress={handleSignOut} />
        </View>
      </Card>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: COLORS.bg, justifyContent: 'center', padding: 20 },
  title: { fontSize: 22, fontWeight: '900', color: COLORS.text, textAlign: 'center' },
  sub: { fontSize: 13, color: COLORS.textMuted, textAlign: 'center', marginTop: 8 },
});
