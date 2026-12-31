import React, { useState } from 'react';
import { Image, ImageBackground, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { authService } from '../api/authService';
import { useNavigate } from '../navigation/RouterContext';
import { ActionButton, COLORS, InputField } from '../components/ui/NativeUI';

const CHMM_CAMPUS_BG = require('../../assets/chmm-campus.png');
const CHMM_LOGO = require('../../assets/chmm-logo.png');

export default function ForgotPasswordScreen() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const [identifier, setIdentifier] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [emailHint, setEmailHint] = useState('');

  const handleRequestOTP = async () => {
    if (!identifier.trim()) return;
    setLoading(true);
    setErrorMessage('');
    try {
      const res = await authService.requestPasswordResetOTP(identifier.trim());
      setEmailHint(res?.email_hint || identifier.trim());
      setStep(2);
    } catch (err) {
      const detail = err.response?.data?.error || err.response?.data?.detail;
      setErrorMessage(detail || 'Could not dispatch verification code. Check your email or username.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    setErrorMessage('');
    if (newPassword !== confirmPassword) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }
    setLoading(true);
    try {
      await authService.verifyPasswordResetOTP({
        identifier: identifier.trim(),
        otp: otpCode.trim(),
        new_password: newPassword,
        confirm_password: confirmPassword,
      });
      setStep(3);
    } catch (err) {
      const detail = err.response?.data?.error || err.response?.data?.detail;
      setErrorMessage(detail || 'Invalid or expired verification code. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.root}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <ImageBackground source={CHMM_CAMPUS_BG} resizeMode="cover" style={styles.brandHero}>
          <View style={styles.brandOverlay} />
          <View style={styles.brandRow}>
            <View style={styles.brandLogoBox}>
              <Image source={CHMM_LOGO} style={styles.brandLogoImg} resizeMode="contain" />
            </View>
            <View>
              <Text style={styles.brandTitle}>CHMM College</Text>
              <Text style={styles.brandSub}>Account Recovery</Text>
            </View>
          </View>
        </ImageBackground>
        <Text style={styles.eyebrow}>SECURITY VERIFICATION</Text>
        <Text style={styles.title}>Reset your password</Text>
        <Text style={styles.subtitle}>
          {step === 1 && 'Enter your institutional email or username to receive a verification code.'}
          {step === 2 && `Enter the 6-digit code dispatched to ${emailHint}.`}
          {step === 3 && 'Your password has been successfully updated.'}
        </Text>

        {errorMessage ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{errorMessage}</Text>
          </View>
        ) : null}

        {step === 1 ? (
          <>
            <InputField
              label="Institutional Email or Username"
              value={identifier}
              onChangeText={setIdentifier}
              placeholder="name@chmm.edu or username"
              autoCapitalize="none"
            />
            <ActionButton title="Send Verification Code" onPress={handleRequestOTP} loading={loading} />
          </>
        ) : null}

        {step === 2 ? (
          <>
            <InputField
              label="6-Digit OTP Code"
              value={otpCode}
              onChangeText={setOtpCode}
              placeholder="Enter OTP"
              keyboardType="number-pad"
            />
            <InputField
              label="New Password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Minimum 8 characters"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              rightAccessory={
                <TouchableOpacity onPress={() => setShowPassword((p) => !p)} style={styles.toggle}>
                  <Text style={styles.toggleText}>{showPassword ? 'Hide' : 'Show'}</Text>
                </TouchableOpacity>
              }
            />
            <InputField
              label="Confirm New Password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Re-enter password"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
            />
            <ActionButton title="Reset Password" onPress={handleVerifyOTP} loading={loading} />
          </>
        ) : null}

        {step === 3 ? (
          <ActionButton
            title="Proceed to Login"
            onPress={() => navigate('/login', { replace: true })}
          />
        ) : null}

        <TouchableOpacity onPress={() => navigate('/login', { replace: true })} style={styles.backLink}>
          <Text style={styles.backLinkText}>Back to Login</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8faf9' },
  scroll: { padding: 20, justifyContent: 'center', flexGrow: 1 },
  brandHero: {
    borderRadius: 14,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 16,
    backgroundColor: COLORS.primary,
  },
  brandOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(5, 46, 39, 0.72)',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    zIndex: 1,
  },
  brandLogoBox: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#ffffff',
    padding: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLogoImg: { width: '100%', height: '100%' },
  brandTitle: { color: '#ffffff', fontSize: 14, fontWeight: '800' },
  brandSub: { color: '#a7f3d0', fontSize: 11 },
  eyebrow: { fontSize: 10, fontWeight: '800', color: COLORS.primary, letterSpacing: 1 },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.text, marginTop: 4 },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginBottom: 18 },
  errorBox: {
    backgroundColor: COLORS.roseBg,
    borderWidth: 1,
    borderColor: COLORS.roseBorder,
    borderRadius: 10,
    padding: 12,
    marginBottom: 12,
  },
  errorText: { color: COLORS.roseText, fontSize: 12, fontWeight: '600' },
  toggle: { position: 'absolute', right: 12, paddingVertical: 8 },
  toggleText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  backLink: { marginTop: 18, alignItems: 'center', paddingVertical: 10 },
  backLinkText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
});
