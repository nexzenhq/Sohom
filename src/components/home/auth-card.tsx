import { Ionicons } from '@expo/vector-icons';
import { type ComponentProps, type ReactNode, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
} from 'react-native';

import { GlassButton, GlassCard } from '@/components/ui/glass';
import { useAppState } from '@/context/app-context';

type AuthMode = 'signin' | 'register';

const AUTH_TABS: { mode: AuthMode; label: string }[] = [
  { mode: 'signin', label: 'Sign In' },
  { mode: 'register', label: 'Create Account' },
];

/** Sign-in / register form. Owns its own form state and calls `login` / `register` from app context. */
export function AuthCard() {
  const { login, register, showNotice } = useAppState();
  const [authMode, setAuthMode] = useState<AuthMode>('signin');
  const [inputUser, setInputUser] = useState('');
  const [inputPass, setInputPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isSignIn = authMode === 'signin';

  const switchAuthMode = (nextMode: AuthMode) => {
    setAuthMode(nextMode);
    setErrorMsg(null);
    setConfirmPass('');
  };

  // Wraps a setter so typing also clears any visible error.
  const clearErrorOnChange = (setter: (text: string) => void) => (text: string) => {
    setter(text);
    if (errorMsg) setErrorMsg(null);
  };

  const handleSubmit = async () => {
    if (isSubmitting) return;
    if (!isSignIn && inputPass !== confirmPass) {
      setErrorMsg('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const result = isSignIn
        ? await login(inputUser, inputPass)
        : await register(inputUser, inputPass);

      if (!result.ok) {
        setErrorMsg(result.error ?? 'Authentication failed.');
        return;
      }
      setErrorMsg(null);
      setInputPass('');
      setConfirmPass('');
      showNotice('success', isSignIn ? 'Signed in successfully.' : 'Account created and signed in.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const submitLabel = isSubmitting
    ? isSignIn
      ? 'Signing In...'
      : 'Creating Account...'
    : isSignIn
      ? 'Sign In'
      : 'Create Account';

  return (
    <GlassCard style={styles.authCard}>
      <View style={styles.authToggleRow}>
        {AUTH_TABS.map(({ mode, label }) => (
          <Pressable
            key={mode}
            onPress={() => switchAuthMode(mode)}
            style={[styles.authTab, authMode === mode && styles.authTabActive]}>
            <Text style={[styles.authTabText, authMode === mode && styles.authTabTextActive]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>

      <Text style={styles.sectionTitle}>{isSignIn ? 'Welcome Back' : 'Create Account'}</Text>
      <Text style={styles.sectionHint}>
        {isSignIn
          ? 'Enter your ID and password to continue'
          : 'Choose a username and password (min 4 chars)'}
      </Text>

      <AuthField
        label="Username"
        icon="person-outline"
        value={inputUser}
        onChangeText={clearErrorOnChange(setInputUser)}
        placeholder="Enter username"
        autoCapitalize="none"
        autoCorrect={false}
        editable={!isSubmitting}
      />

      <AuthField
        label="Password"
        icon="lock-closed-outline"
        value={inputPass}
        onChangeText={clearErrorOnChange(setInputPass)}
        placeholder="Enter password"
        secureTextEntry={!showPassword}
        keyboardType="default"
        editable={!isSubmitting}
        trailing={
          <Pressable onPress={() => setShowPassword((prev) => !prev)} hitSlop={8}>
            <Ionicons
              name={showPassword ? 'eye-off-outline' : 'eye-outline'}
              size={18}
              color="#94A3B8"
            />
          </Pressable>
        }
      />

      {!isSignIn ? (
        <AuthField
          label="Confirm Password"
          icon="checkmark-circle-outline"
          value={confirmPass}
          onChangeText={clearErrorOnChange(setConfirmPass)}
          placeholder="Re-enter password"
          secureTextEntry={!showPassword}
          keyboardType="default"
          editable={!isSubmitting}
        />
      ) : null}

      {errorMsg ? (
        <View style={styles.errorBanner}>
          <Ionicons name="alert-circle" size={16} color="#FCA5A5" />
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      ) : null}

      <View style={styles.authActions}>
        <GlassButton onPress={handleSubmit} selected accentColor="#38BDF8" style={styles.primaryBtn}>
          <View style={styles.btnRow}>
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#F8FAFC" />
            ) : (
              <Ionicons
                name={isSignIn ? 'log-in-outline' : 'person-add-outline'}
                size={20}
                color="#F8FAFC"
              />
            )}
            <Text style={styles.primaryBtnText}>{submitLabel}</Text>
          </View>
        </GlassButton>
      </View>
    </GlassCard>
  );
}

/** Placeholder card shown while the saved session is being restored. */
export function AuthLoadingCard() {
  return (
    <GlassCard style={styles.authCard}>
      <View style={styles.btnRow}>
        <ActivityIndicator size="small" color="#38BDF8" />
        <Text style={styles.sectionHint}>Loading...</Text>
      </View>
    </GlassCard>
  );
}

type AuthFieldProps = TextInputProps & {
  label: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  trailing?: ReactNode;
};

/** Labeled input row with a leading icon and optional trailing control. */
function AuthField({ label, icon, trailing, ...inputProps }: AuthFieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <Ionicons name={icon} size={18} color="#94A3B8" />
        <TextInput placeholderTextColor="#64748B" style={styles.input} {...inputProps} />
        {trailing}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  authCard: {
    width: '100%',
  },
  authToggleRow: {
    flexDirection: 'row',
    backgroundColor: 'rgba(15, 23, 42, 0.7)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: 4,
    marginBottom: 16,
  },
  authTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: 'center',
  },
  authTabActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.5)',
  },
  authTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  authTabTextActive: {
    color: '#F8FAFC',
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  sectionHint: {
    fontSize: 13,
    color: '#94A3B8',
    marginBottom: 18,
  },
  fieldGroup: {
    marginBottom: 14,
    gap: 6,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#CBD5E1',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.16)',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: Platform.OS === 'ios' ? 13 : 8,
  },
  input: {
    flex: 1,
    color: '#F8FAFC',
    fontSize: 15,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(248, 113, 113, 0.45)',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    color: '#FECACA',
    fontSize: 13,
    flex: 1,
  },
  authActions: {
    gap: 12,
    marginTop: 6,
  },
  primaryBtn: {
    width: '100%',
  },
  btnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  primaryBtnText: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '700',
  },
});
