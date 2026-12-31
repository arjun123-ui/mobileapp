import React, { useState, useEffect, useRef } from 'react';
import { Image, ImageBackground, SafeAreaView, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { authService } from '../api/authService';
import { useNavigate } from '../navigation/RouterContext';
import {
  ActionButton,
  ChipBar,
  COLORS,
  InputField,
  SelectorField,
} from '../components/ui/NativeUI';

const CHMM_CAMPUS_BG = require('../../assets/chmm-campus.png');
const CHMM_LOGO = require('../../assets/chmm-logo.png');

export default function RegisterScreen() {
  const navigate = useNavigate();
  const [activeRole, setActiveRole] = useState('STUDENT');
  const [formData, setFormData] = useState({
    full_name: '',
    email: '',
    phone: '',
    date_of_birth: '',
    class_join_code: '',
    department_code: '',
    academic_level: 'UG',
    password: '',
    confirm_password: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');
  const redirectTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
    };
  }, []);

  const updateField = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: name === 'class_join_code' ? value.toUpperCase().trim() : value,
    }));
    if (errorMessage) setErrorMessage('');
  };

  const handleSubmit = async () => {
    setErrorMessage('');
    setSuccessMessage('');

    if (formData.password !== formData.confirm_password) {
      setErrorMessage('Passwords do not match.');
      return;
    }
    if (formData.password.length < 8) {
      setErrorMessage('Password must be at least 8 characters long.');
      return;
    }

    setLoading(true);
    try {
      if (activeRole === 'STUDENT') {
        if (!formData.class_join_code.trim()) {
          setErrorMessage('Class Join Code is required for student registration.');
          setLoading(false);
          return;
        }
        await authService.registerStudent({
          full_name: formData.full_name.trim(),
          email: formData.email.trim().toLowerCase(),
          phone: formData.phone.trim(),
          date_of_birth: formData.date_of_birth || null,
          class_join_code: formData.class_join_code.trim().toUpperCase(),
          password: formData.password,
          confirm_password: formData.confirm_password,
        });
        setSuccessMessage('Registration submitted! Awaiting Class Teacher approval. Redirecting to login…');
      } else if (activeRole === 'FACULTY') {
        if (!formData.department_code.trim()) {
          setErrorMessage('Please enter the Department Verification Code provided by your HOD.');
          setLoading(false);
          return;
        }
        const [firstName, ...rest] = formData.full_name.trim().split(/\s+/);
        await authService.registerTeacher({
          username: formData.email.trim().toLowerCase(),
          email: formData.email.trim().toLowerCase(),
          first_name: firstName || 'Faculty',
          last_name: rest.join(' '),
          phone_number: formData.phone.trim(),
          department_code: formData.department_code.trim().toUpperCase(),
          password: formData.password,
          confirm_password: formData.confirm_password,
        });
        setSuccessMessage('Faculty registration submitted! Awaiting HOD approval. Redirecting…');
      } else if (activeRole === 'HOD') {
        const [firstName, ...rest] = formData.full_name.trim().split(/\s+/);
        await authService.registerHOD({
          username: formData.email.trim().toLowerCase(),
          email: formData.email.trim().toLowerCase(),
          first_name: firstName || 'HOD',
          last_name: rest.join(' '),
          phone_number: formData.phone.trim(),
          academic_level: formData.academic_level || 'UG',
          password: formData.password,
          confirm_password: formData.confirm_password,
        });
        setSuccessMessage(
          'HOD registration submitted! After Principal approval, your department will be assigned in Principal Departments. Redirecting…'
        );
      }

      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      redirectTimerRef.current = setTimeout(() => navigate('/login', { replace: true }), 3000);
    } catch (err) {
      const resData = err.response?.data;
      if (resData) {
        if (typeof resData === 'string') setErrorMessage(resData);
        else if (resData.detail) setErrorMessage(resData.detail);
        else {
          const firstKey = Object.keys(resData)[0];
          const val = resData[firstKey];
          setErrorMessage(`${firstKey.replace(/_/g, ' ')}: ${Array.isArray(val) ? val.join(' ') : val}`);
        }
      } else {
        setErrorMessage('Cannot reach server. Please check your network connection.');
      }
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
              <Text style={styles.eyebrow}>CHMM COLLEGE</Text>
              <Text style={styles.heroBrandSub}>Academic Administration</Text>
            </View>
          </View>
        </ImageBackground>
        <Text style={styles.title}>Create Account</Text>
        <Text style={styles.subtitle}>Register as Student, Faculty, or Head of Department</Text>

        <ChipBar
          value={activeRole}
          onChange={(r) => {
            setActiveRole(r);
            setErrorMessage('');
            setSuccessMessage('');
          }}
          options={[
            { value: 'STUDENT', label: 'Student' },
            { value: 'FACULTY', label: 'Faculty' },
            { value: 'HOD', label: 'HOD' },
          ]}
          style={{ marginBottom: 14 }}
        />

        {errorMessage ? (
          <View style={[styles.alert, { backgroundColor: COLORS.roseBg, borderColor: COLORS.roseBorder }]}>
            <Text style={{ color: COLORS.roseText, fontSize: 12, fontWeight: '600' }}>{errorMessage}</Text>
          </View>
        ) : null}

        {successMessage ? (
          <View style={[styles.alert, { backgroundColor: COLORS.emeraldBg, borderColor: COLORS.emeraldBorder }]}>
            <Text style={{ color: COLORS.emeraldText, fontSize: 12, fontWeight: '600' }}>{successMessage}</Text>
          </View>
        ) : null}

        <InputField
          label="Full Name"
          value={formData.full_name}
          onChangeText={(v) => updateField('full_name', v)}
          placeholder="Enter full name"
        />
        <InputField
          label="Institutional / Personal Email"
          value={formData.email}
          onChangeText={(v) => updateField('email', v)}
          placeholder="name@chmm.edu"
          autoCapitalize="none"
          keyboardType="email-address"
        />
        <InputField
          label="Phone Number"
          value={formData.phone}
          onChangeText={(v) => updateField('phone', v)}
          placeholder="10-digit phone number"
          keyboardType="phone-pad"
        />

        {activeRole === 'STUDENT' ? (
          <>
            <InputField
              label="Class Join Code"
              value={formData.class_join_code}
              onChangeText={(v) => updateField('class_join_code', v)}
              placeholder="e.g. BCA-2026-XYZ"
              autoCapitalize="characters"
            />
            <InputField
              label="Date of Birth (YYYY-MM-DD, optional)"
              value={formData.date_of_birth}
              onChangeText={(v) => updateField('date_of_birth', v)}
              placeholder="2005-05-15"
              autoCapitalize="none"
            />
          </>
        ) : null}

        {activeRole === 'FACULTY' ? (
          <InputField
            label="Department Verification Code"
            value={formData.department_code}
            onChangeText={(v) => updateField('department_code', v)}
            placeholder="Code from your HOD"
            autoCapitalize="characters"
          />
        ) : null}

        {activeRole === 'HOD' ? (
          <SelectorField
            label="Academic Level"
            value={formData.academic_level}
            onSelect={(val) => updateField('academic_level', val)}
            options={[
              { value: 'UG', label: 'UG (FYUGP)' },
              { value: 'PG', label: 'PG (MBA / MCA / MSW / MCom)' },
            ]}
          />
        ) : null}

        <InputField
          label="Password"
          value={formData.password}
          onChangeText={(v) => updateField('password', v)}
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
          label="Confirm Password"
          value={formData.confirm_password}
          onChangeText={(v) => updateField('confirm_password', v)}
          placeholder="Re-enter password"
          secureTextEntry={!showPassword}
          autoCapitalize="none"
        />

        <ActionButton title="Register Account" onPress={handleSubmit} loading={loading} style={{ marginTop: 6 }} />

        <TouchableOpacity onPress={() => navigate('/login', { replace: true })} style={styles.backLink}>
          <Text style={styles.backLinkText}>Already have an account? Back to Login</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#f8faf9' },
  scroll: { padding: 20 },
  brandHero: {
    borderRadius: 14,
    overflow: 'hidden',
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 14,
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
  heroBrandSub: { color: '#ecfdf5', fontSize: 12, fontWeight: '700' },
  eyebrow: { fontSize: 10, fontWeight: '800', color: '#a7f3d0', letterSpacing: 1 },
  title: { fontSize: 24, fontWeight: '900', color: COLORS.text, marginTop: 2 },
  subtitle: { fontSize: 12, color: COLORS.textMuted, marginBottom: 14 },
  alert: { padding: 12, borderRadius: 10, borderWidth: 1, marginBottom: 12 },
  toggle: { position: 'absolute', right: 12, paddingVertical: 8 },
  toggleText: { color: COLORS.primary, fontWeight: '700', fontSize: 12 },
  backLink: { marginTop: 18, alignItems: 'center', paddingVertical: 10 },
  backLinkText: { color: COLORS.primary, fontWeight: '700', fontSize: 13 },
});
