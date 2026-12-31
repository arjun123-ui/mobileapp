import React from 'react';
import { Text, View } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useHodStream } from '../../context/HodStreamContext';
import { useNavigate } from '../../navigation/RouterContext';
import { ActionButton, Card, COLORS } from '../ui/NativeUI';

export default function SecondLanguageRestrictedGuard({ children }) {
  const { user } = useAuth();
  const hodStream = useHodStream();
  const navigate = useNavigate();

  const isSecondLang = Boolean(
    user?.is_second_language_department || hodStream?.isSecondLanguageDept
  );

  if (isSecondLang) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, padding: 16, justifyContent: 'center' }}>
        <Card>
          <Text style={{ fontSize: 16, fontWeight: '800', color: COLORS.text }}>
            Restricted for Second Language Department
          </Text>
          <Text style={{ fontSize: 12, color: COLORS.textMuted, marginTop: 6, marginBottom: 14 }}>
            Class Teacher and Student Registry modules are disabled for Second Language departments.
          </Text>
          <ActionButton
            label="Return to HOD Dashboard"
            onPress={() => navigate('/hod/dashboard', { replace: true })}
          />
        </Card>
      </View>
    );
  }

  return children;
}
