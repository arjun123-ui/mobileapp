import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  ImageBackground,
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useAuth } from '../context/AuthContext';
import { subjectTeacherService } from '../api/subjectTeacher';
import { BASE_URL } from '../api/client';
import { useNavigate } from '../navigation/RouterContext';
import authStorage from '../auth/storage';
import { COLORS } from '../components/ui/NativeUI';

const CHMM_CAMPUS_BG = require('../../assets/chmm-campus.png');
const CHMM_LOGO = require('../../assets/chmm-logo.png');

export default function LoginScreen() {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const [accountStatusError, setAccountStatusError] = useState(null);

  const handleSubmit = async () => {
    if (!username.trim() || !password) return;

    try {
      setLoading(true);
      setErrorMsg(null);
      setAccountStatusError(null);

      authStorage.removeItemSync('role_choice_confirmed');
      authStorage.removeItemSync('hod_active_mode');
      authStorage.removeItemSync('teacher_active_mode');
      authStorage.removeItemSync('hod_english_stream');
      authStorage.removeItemSync('principal_scoped_department_id');
      authStorage.removeItemSync('principal_hod_english_stream');

      const user = await login(username.trim(), password);

      switch (user.role) {
        case 'HOD': {
          const hasFlag =
            Boolean(user.is_subject_teacher) ||
            Boolean(user.has_subject_teacher_access) ||
            Boolean(user.has_assigned_subjects) ||
            Boolean(user.is_second_language_department) ||
            (Array.isArray(user.assigned_subjects) && user.assigned_subjects.length > 0);

          if (hasFlag) {
            navigate('/hod/role-chooser', { replace: true });
            break;
          }

          try {
            const opts = await subjectTeacherService.getSubjectOptions();
            const subs = Array.isArray(opts?.subjects) ? opts.subjects : [];
            if (subs.length > 0) {
              navigate('/hod/role-chooser', { replace: true });
            } else {
              navigate('/hod/dashboard', { replace: true });
            }
          } catch {
            navigate('/hod/dashboard', { replace: true });
          }
          break;
        }
        case 'TEACHER':
          navigate('/teacher/role-chooser', { replace: true });
          break;
        case 'STUDENT':
          navigate('/student/dashboard', { replace: true });
          break;
        case 'PARENT':
          navigate('/parent/dashboard', { replace: true });
          break;
        case 'ADMIN':
          navigate('/admin/portal', { replace: true });
          break;
        case 'PRINCIPAL':
          navigate('/principal/dashboard', { replace: true });
          break;
        default:
          navigate('/login', { replace: true });
      }
    } catch (err) {
      console.error('Login error:', err);

      if (!err.response) {
        const isTimeout = err.code === 'ECONNABORTED';
        setErrorMsg(
          isTimeout
            ? 'Server timed out while responding. If backend is waking up on Render, tap Login again.'
            : `${err.userMessage || 'Cannot reach server. Please check device internet/DNS or backend URL.'} (${err.code || 'NETWORK_ERROR'})`
        );
        return;
      }

      const detail = err.response?.data?.detail;
      const code = err.response?.data?.code;

      if (code === 'account_pending' || detail?.toLowerCase().includes('pending')) {
        setAccountStatusError({
          title: 'Account Pending Approval',
          message: detail || 'Your registration is awaiting Class Teacher approval.',
          type: 'pending',
        });
      } else if (
        code === 'account_rejected' ||
        detail?.toLowerCase().includes('rejected') ||
        detail?.toLowerCase().includes('declined')
      ) {
        setAccountStatusError({
          title: 'Registration Declined',
          message:
            detail || 'Your account application was declined. Contact the administrator.',
          type: 'rejected',
        });
      } else if (code === 'account_suspended' || detail?.toLowerCase().includes('suspended')) {
        setAccountStatusError({
          title: 'Account Suspended',
          message:
            detail || 'Your account has been suspended. Contact the college administration.',
          type: 'suspended',
        });
      } else {
        setErrorMsg(detail || 'Invalid username or password. Please verify your credentials.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar style="light" />
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {/* Campus Hero Banner */}
          <ImageBackground source={CHMM_CAMPUS_BG} resizeMode="cover" style={styles.hero}>
            <View style={styles.heroOverlay} />
            <View style={styles.heroContent}>
              <View style={styles.brandRow}>
                <View style={styles.logoCircle}>
                  <Image source={CHMM_LOGO} style={styles.logoImage} resizeMode="contain" />
                </View>
                <View>
                  <Text style={styles.brandTitle}>CHMM College</Text>
                  <Text style={styles.brandSub}>Academic administration</Text>
                </View>
              </View>

              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>ACADEMIC PORTAL</Text>
              </View>
              <Text style={styles.heroHeading}>Welcome Back!</Text>
              <Text style={styles.heroSubheading}>Access. Manage. Grow.</Text>
              <Text style={styles.heroCopy}>
                Connecting learning, people and campus administration through one unified platform.
              </Text>
            </View>
          </ImageBackground>

          {/* Sign-in Card */}
          <View style={styles.formWrap}>
            <Text style={styles.eyebrow}>WELCOME TO CHMM</Text>
            <Text style={styles.title}>Sign-in</Text>
            <Text style={styles.subtitle}>Enter your credentials to continue</Text>

            {accountStatusError ? (
              <View
                style={[
                  styles.statusBox,
                  accountStatusError.type === 'pending' ? styles.pendingBox : styles.errorBox,
                ]}
              >
                <Text style={styles.statusTitle}>{accountStatusError.title}</Text>
                <Text style={styles.statusBody}>{accountStatusError.message}</Text>
              </View>
            ) : errorMsg ? (
              <View style={[styles.statusBox, styles.errorBox]}>
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <Text style={styles.label}>Email or username</Text>
            <TextInput
              value={username}
              onChangeText={setUsername}
              placeholder="name@chmm.edu, phone number, or username"
              placeholderTextColor="#94a3b8"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              style={styles.input}
            />

            <Text style={styles.label}>Password</Text>
            <View style={styles.pwdWrap}>
              <TextInput
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••••••"
                placeholderTextColor="#94a3b8"
                secureTextEntry={!showPassword}
                autoCapitalize="none"
                style={[styles.input, { paddingRight: 64, marginBottom: 0 }]}
              />
              <TouchableOpacity
                onPress={() => setShowPassword((prev) => !prev)}
                style={styles.eyeBtn}
                accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
              >
                <Text style={styles.eyeText}>{showPassword ? 'Hide' : 'Show'}</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.linksRow}>
              <TouchableOpacity onPress={() => navigate('/forgot-password')}>
                <Text style={styles.linkText}>Forgot password?</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={() => navigate('/register')}>
                <Text style={styles.linkText}>Register here</Text>
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={loading || !username.trim() || !password}
              style={[
                styles.submitBtn,
                (loading || !username.trim() || !password) && { opacity: 0.6 },
              ]}
            >
              {loading ? (
                <ActivityIndicator color="#ffffff" />
              ) : (
                <Text style={styles.submitText}>Login →</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.apiMeta} numberOfLines={2}>
              API: {BASE_URL}
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#f8faf9',
  },
  scroll: {
    flexGrow: 1,
  },
  hero: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 28,
    overflow: 'hidden',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 46, 39, 0.74)',
  },
  heroContent: {
    position: 'relative',
    zIndex: 1,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 18,
  },
  logoCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#ffffff',
    padding: 3,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImage: {
    width: '100%',
    height: '100%',
  },
  brandTitle: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  brandSub: {
    color: '#a7f3d0',
    fontSize: 11,
  },
  heroPill: {
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(0,0,0,0.25)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    marginBottom: 10,
  },
  heroPillText: {
    color: '#d1fae5',
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.8,
  },
  heroHeading: {
    color: '#ffffff',
    fontSize: 28,
    fontWeight: '900',
  },
  heroSubheading: {
    color: '#d1fae5',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 2,
  },
  heroCopy: {
    color: '#ecfdf5',
    fontSize: 12,
    marginTop: 6,
    lineHeight: 18,
  },
  formWrap: {
    padding: 22,
    flex: 1,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    color: COLORS.primary,
    letterSpacing: 1,
    textAlign: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: '900',
    color: COLORS.text,
    textAlign: 'center',
    marginTop: 4,
  },
  subtitle: {
    fontSize: 12,
    color: COLORS.textMuted,
    textAlign: 'center',
    marginBottom: 18,
  },
  statusBox: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 12,
    marginBottom: 14,
  },
  pendingBox: {
    backgroundColor: COLORS.amberBg,
    borderColor: COLORS.amberBorder,
  },
  errorBox: {
    backgroundColor: COLORS.roseBg,
    borderColor: COLORS.roseBorder,
  },
  statusTitle: {
    fontSize: 12,
    fontWeight: '800',
    color: COLORS.text,
  },
  statusBody: {
    fontSize: 12,
    color: '#334155',
    marginTop: 3,
  },
  errorText: {
    color: COLORS.roseText,
    fontSize: 12,
    fontWeight: '600',
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#334155',
    marginBottom: 6,
  },
  input: {
    minHeight: 46,
    backgroundColor: '#eef3f7',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: COLORS.text,
    marginBottom: 14,
  },
  pwdWrap: {
    position: 'relative',
    justifyContent: 'center',
    marginBottom: 12,
  },
  eyeBtn: {
    position: 'absolute',
    right: 4,
    height: 44,
    paddingHorizontal: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eyeText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  linksRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  linkText: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.primary,
  },
  submitBtn: {
    minHeight: 48,
    backgroundColor: COLORS.primary,
    borderRadius: 99,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  submitText: {
    color: '#ffffff',
    fontSize: 15,
    fontWeight: '800',
  },
  apiMeta: {
    fontSize: 10,
    color: '#94a3b8',
    textAlign: 'center',
    marginTop: 4,
  },
});
