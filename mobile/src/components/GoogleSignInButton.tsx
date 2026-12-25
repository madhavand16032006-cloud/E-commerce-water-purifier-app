import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { RADIUS, type ThemeColors } from '../theme/tokens';

interface GoogleSignInButtonProps {
  colors: ThemeColors;
  label?: string;
  loading?: boolean;
  disabled?: boolean;
  onPress: () => void;
}

const GoogleLogo: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <Svg width={size} height={size} viewBox="0 0 24 24">
    <Path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <Path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <Path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <Path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </Svg>
);

export const GoogleSignInButton: React.FC<GoogleSignInButtonProps> = ({
  colors,
  label = 'Continue with Google',
  loading = false,
  disabled = false,
  onPress,
}) => {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
        minHeight: 50,
        paddingHorizontal: 16,
        borderRadius: RADIUS.md,
        backgroundColor: colors.isDark ? '#1A2B42' : '#FFFFFF',
        borderWidth: 1,
        borderColor: colors.isDark ? '#2D4363' : '#CBD5E1',
        opacity: isDisabled ? 0.65 : pressed ? 0.88 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.aqua} />
      ) : (
        <GoogleLogo size={19} />
      )}
      <Text
        style={{
          fontSize: 14.5,
          fontWeight: '700',
          color: colors.isDark ? '#F1F5F9' : '#0F172A',
        }}
      >
        {loading ? 'Connecting to Google...' : label}
      </Text>
    </Pressable>
  );
};

export const AuthOrDivider: React.FC<{ colors: ThemeColors; label?: string }> = ({
  colors,
  label = 'or continue with email',
}) => (
  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 2 }}>
    <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
    <Text style={{ fontSize: 11.5, fontWeight: '600', color: colors.textMuted }}>{label}</Text>
    <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border }} />
  </View>
);
