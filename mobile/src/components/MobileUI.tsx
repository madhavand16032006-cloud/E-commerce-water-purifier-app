import React, { useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StatusBar as RNStatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ImageSourcePropType,
  type KeyboardTypeOptions,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Check, Star } from 'lucide-react-native';
import {
  resolveMobileProductGallery,
  resolveMobileProductVisual,
  type MobileProduct,
} from '../data/catalog';
import {
  RADIUS,
  SPACING,
  TABULAR_NUMS,
  cardShadow,
  type ThemeColors,
} from '../theme/tokens';

interface ScreenContainerProps {
  backgroundColor: string;
  forTab?: boolean;
  insideModal?: boolean;
  avoidKeyboard?: boolean;
  edgeToEdgeTop?: boolean;
  style?: ViewStyle;
  children: React.ReactNode;
}

export const ScreenContainer: React.FC<ScreenContainerProps> = ({
  backgroundColor,
  forTab = false,
  insideModal = false,
  avoidKeyboard = false,
  edgeToEdgeTop = false,
  style,
  children,
}) => {
  const insets = useSafeAreaInsets();
  const androidBar = Platform.OS === 'android' ? RNStatusBar.currentHeight ?? 28 : 0;
  const topPadding = edgeToEdgeTop
    ? 0
    : insideModal
    ? Math.max(insets.top, Platform.OS === 'android' ? androidBar : 14)
    : Math.max(insets.top, androidBar);
  const bottomPadding = forTab
    ? 0
    : Math.max(insets.bottom, Platform.OS === 'android' ? 12 : 0);

  const inner = avoidKeyboard ? (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 12}
    >
      {children}
    </KeyboardAvoidingView>
  ) : (
    children
  );

  return (
    <View
      style={[
        {
          flex: 1,
          backgroundColor,
          paddingTop: topPadding,
          paddingBottom: bottomPadding,
        },
        style,
      ]}
    >
      {inner}
    </View>
  );
};

interface ProductVisualFrameProps {
  product: Partial<MobileProduct> & { sku?: string; imageUrl?: string };
  width?: number;
  height: number;
  borderRadius?: number;
  darkMode?: boolean;
  photoIndex?: number;
  sourceOverride?: ImageSourcePropType;
  disableFocalCrop?: boolean;
  borderless?: boolean;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export const ProductVisualFrame: React.FC<ProductVisualFrameProps> = ({
  product,
  width,
  height,
  borderRadius = RADIUS.md,
  darkMode = false,
  photoIndex = 0,
  sourceOverride,
  disableFocalCrop = false,
  borderless = false,
}) => {
  const [measuredWidth, setMeasuredWidth] = useState<number>(
    width ?? Math.max(200, Dimensions.get('window').width - 32)
  );
  const boxW = width ?? measuredWidth;

  const visual = resolveMobileProductVisual(product);
  const gallery = resolveMobileProductGallery(product);
  const imgSource = sourceOverride ?? gallery[photoIndex] ?? gallery[0];

  const hasRemoteImage = Boolean(
    product.imageUrl &&
      (product.imageUrl.startsWith('http://') || product.imageUrl.startsWith('https://'))
  );

  const applyCrop = !disableFocalCrop && photoIndex === 0 && !sourceOverride && !hasRemoteImage;
  const scale = applyCrop ? Math.max(1, visual.scale) : 1;
  const maxOffset = (scale - 1) / 2;
  const tx =
    scale > 1
      ? clamp(-scale * (visual.focusX - 0.5), -maxOffset, maxOffset) * boxW
      : 0;
  const ty =
    scale > 1
      ? clamp(-scale * (visual.focusY - 0.5), -maxOffset, maxOffset) * height
      : 0;

  return (
    <View
      onLayout={
        width === undefined
          ? (e) => {
              const w = e.nativeEvent.layout.width;
              if (w > 0 && Math.abs(w - measuredWidth) > 1) {
                setMeasuredWidth(w);
              }
            }
          : undefined
      }
      style={{
        width: width ?? '100%',
        height,
        borderRadius,
        overflow: 'hidden',
        backgroundColor: darkMode ? visual.backdropDark : visual.backdropLight,
        borderWidth: borderless ? 0 : StyleSheet.hairlineWidth,
        borderColor: darkMode ? 'rgba(148,163,184,0.16)' : 'rgba(10,29,55,0.06)',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Image
        source={imgSource}
        style={{
          width: boxW,
          height,
          transform:
            scale > 1
              ? [{ translateX: tx }, { translateY: ty }, { scale }]
              : undefined,
        }}
        resizeMode="cover"
      />
    </View>
  );
};

/* ---------- Top App Bar ---------- */

interface AppHeaderProps {
  colors: ThemeColors;
  title: string;
  subtitle?: string;
  left?: React.ReactNode;
  right?: React.ReactNode;
  children?: React.ReactNode;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  colors,
  title,
  subtitle,
  left,
  right,
  children,
}) => (
  <View
    style={{
      backgroundColor: colors.card,
      paddingHorizontal: SPACING.md,
      paddingTop: 10,
      paddingBottom: children ? 10 : 12,
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: colors.border,
      gap: 10,
    }}
  >
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
        {left}
        <View style={{ flex: 1 }}>
          <Text
            numberOfLines={1}
            style={{
              fontSize: 21,
              fontWeight: '800',
              letterSpacing: -0.4,
              color: colors.navy,
            }}
          >
            {title}
          </Text>
          {subtitle ? (
            <Text numberOfLines={1} style={{ fontSize: 12, color: colors.textMuted, marginTop: 1 }}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>
      {right ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>{right}</View> : null}
    </View>
    {children}
  </View>
);

/* ---------- Surface Card ---------- */

interface SurfaceCardProps {
  colors: ThemeColors;
  children: React.ReactNode;
  style?: ViewStyle;
  elevated?: boolean;
}

export const SurfaceCard: React.FC<SurfaceCardProps> = ({
  colors,
  children,
  style,
  elevated = false,
}) => (
  <View
    style={[
      {
        backgroundColor: colors.card,
        borderRadius: RADIUS.lg,
        borderWidth: 1,
        borderColor: colors.border,
        padding: SPACING.md,
        ...cardShadow(colors.isDark, elevated ? 'md' : 'sm'),
      },
      style,
    ]}
  >
    {children}
  </View>
);

/* ---------- Section Header ---------- */

interface SectionHeaderProps {
  colors: ThemeColors;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  colors,
  title,
  subtitle,
  actionLabel,
  onAction,
}) => (
  <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
    <View style={{ flex: 1 }}>
      <Text
        style={{
          fontSize: 17,
          fontWeight: '800',
          letterSpacing: -0.3,
          color: colors.textPrimary,
        }}
      >
        {title}
      </Text>
      {subtitle ? (
        <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>{subtitle}</Text>
      ) : null}
    </View>
    {actionLabel && onAction ? (
      <Pressable onPress={onAction} hitSlop={8} style={{ paddingVertical: 4 }}>
        <Text style={{ fontSize: 13, fontWeight: '700', color: colors.aqua }}>{actionLabel}</Text>
      </Pressable>
    ) : null}
  </View>
);

/* ---------- Tactile Buttons ---------- */

interface ButtonProps {
  colors: ThemeColors;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  variant?: 'primary' | 'navy' | 'secondary' | 'dangerSoft';
  style?: ViewStyle;
  textStyle?: TextStyle;
  compact?: boolean;
}

export const AppButton: React.FC<ButtonProps> = ({
  colors,
  label,
  onPress,
  disabled = false,
  loading = false,
  icon,
  variant = 'primary',
  style,
  textStyle,
  compact = false,
}) => {
  const bg =
    variant === 'primary'
      ? colors.aqua
      : variant === 'navy'
      ? colors.isDark
        ? colors.aqua
        : colors.navy
      : variant === 'dangerSoft'
      ? colors.dangerSoft
      : colors.surfaceAlt;
  const fg =
    variant === 'primary'
      ? colors.isDark
        ? '#051324'
        : '#FFFFFF'
      : variant === 'navy'
      ? colors.isDark
        ? '#051324'
        : '#FFFFFF'
      : variant === 'dangerSoft'
      ? colors.danger
      : colors.textPrimary;

  return (
    <Pressable
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        {
          minHeight: compact ? 42 : 50,
          paddingHorizontal: compact ? 14 : 20,
          borderRadius: RADIUS.md,
          backgroundColor: bg,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 8,
          borderWidth: variant === 'secondary' ? 1 : 0,
          borderColor: colors.border,
          opacity: disabled ? 0.55 : pressed ? 0.92 : 1,
          transform: [{ scale: pressed && !disabled ? 0.985 : 1 }],
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : (
        <>
          {icon}
          <Text
            numberOfLines={1}
            style={[
              {
                color: fg,
                fontSize: compact ? 13 : 15,
                fontWeight: '700',
                letterSpacing: -0.1,
              },
              textStyle,
            ]}
          >
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
};

/* ---------- Labeled Input Field ---------- */

interface InputFieldProps {
  colors: ThemeColors;
  label?: string;
  value: string;
  onChangeText: (text: string) => void;
  placeholder?: string;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  secureTextEntry?: boolean;
  multiline?: boolean;
  maxLength?: number;
  leftIcon?: React.ReactNode;
  rightElement?: React.ReactNode;
  containerStyle?: ViewStyle;
}

export const InputField: React.FC<InputFieldProps> = ({
  colors,
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize,
  secureTextEntry,
  multiline,
  maxLength,
  leftIcon,
  rightElement,
  containerStyle,
}) => {
  const [focused, setFocused] = useState(false);

  return (
    <View style={[{ gap: 6 }, containerStyle]}>
      {label ? (
        <Text
          style={{
            fontSize: 12,
            fontWeight: '600',
            color: colors.textSecondary,
          }}
        >
          {label}
        </Text>
      ) : null}
      <View
        style={{
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          backgroundColor: colors.surfaceAlt,
          borderWidth: 1.5,
          borderColor: focused ? colors.aqua : colors.border,
          borderRadius: RADIUS.md,
          paddingHorizontal: 13,
          minHeight: multiline ? 82 : 48,
        }}
      >
        {leftIcon ? <View style={{ marginRight: 9 }}>{leftIcon}</View> : null}
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.textMuted}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          secureTextEntry={secureTextEntry}
          multiline={multiline}
          maxLength={maxLength}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={{
            flex: 1,
            fontSize: 14,
            color: colors.textPrimary,
            paddingVertical: multiline ? 11 : 10,
            textAlignVertical: multiline ? 'top' : 'center',
          }}
        />
        {rightElement ? <View style={{ marginLeft: 6 }}>{rightElement}</View> : null}
      </View>
    </View>
  );
};

/* ---------- Segmented Control ---------- */

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export function SegmentedControl<T extends string>({
  colors,
  options,
  value,
  onChange,
}: {
  colors: ThemeColors;
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View
      style={{
        flexDirection: 'row',
        backgroundColor: colors.surfaceAlt,
        padding: 4,
        borderRadius: RADIUS.md,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.border,
      }}
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={{
              flex: 1,
              minHeight: 40,
              borderRadius: RADIUS.sm,
              backgroundColor: active ? colors.card : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: 8,
              ...(active ? cardShadow(colors.isDark, 'sm') : undefined),
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                fontSize: 13,
                fontWeight: active ? '700' : '600',
                color: active ? colors.navy : colors.textSecondary,
              }}
            >
              {opt.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/* ---------- Empty State ---------- */

export const EmptyState: React.FC<{
  colors: ThemeColors;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ colors, icon, title, subtitle, actionLabel, onAction }) => (
  <View
    style={{
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: SPACING.xl,
      paddingVertical: 44,
      gap: 12,
    }}
  >
    <View
      style={{
        width: 68,
        height: 68,
        borderRadius: 34,
        backgroundColor: colors.aquaSoft,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 4,
      }}
    >
      {icon}
    </View>
    <Text
      style={{
        fontSize: 18,
        fontWeight: '800',
        color: colors.textPrimary,
        textAlign: 'center',
        letterSpacing: -0.2,
      }}
    >
      {title}
    </Text>
    <Text
      style={{
        fontSize: 13,
        lineHeight: 19,
        color: colors.textMuted,
        textAlign: 'center',
        maxWidth: 280,
      }}
    >
      {subtitle}
    </Text>
    {actionLabel && onAction ? (
      <AppButton
        colors={colors}
        label={actionLabel}
        onPress={onAction}
        style={{ marginTop: 8, minWidth: 190 }}
      />
    ) : null}
  </View>
);

/* ---------- Order Progress Track ---------- */

const ORDER_STEPS = [
  { key: 'placed', label: 'Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'delivered', label: 'Delivered' },
];

export const OrderProgressTrack: React.FC<{
  colors: ThemeColors;
  status: string;
}> = ({ colors, status }) => {
  const norm = (status || '').toLowerCase();
  if (norm === 'cancelled') {
    return (
      <View
        style={{
          paddingVertical: 8,
          paddingHorizontal: 10,
          borderRadius: RADIUS.sm,
          backgroundColor: colors.dangerSoft,
          alignSelf: 'flex-start',
        }}
      >
        <Text style={{ fontSize: 12, fontWeight: '700', color: colors.danger }}>
          Order Cancelled
        </Text>
      </View>
    );
  }

  let activeIdx = 0;
  if (norm === 'confirmed' || norm === 'packed') activeIdx = 1;
  else if (norm === 'shipped' || norm === 'out_for_delivery') activeIdx = 2;
  else if (norm === 'delivered') activeIdx = 3;

  return (
    <View style={{ paddingVertical: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        {ORDER_STEPS.map((step, idx) => {
          const done = idx <= activeIdx;
          const isLast = idx === ORDER_STEPS.length - 1;
          return (
            <React.Fragment key={step.key}>
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  backgroundColor: done ? colors.aqua : colors.surfaceAlt,
                  borderWidth: done ? 0 : 1.5,
                  borderColor: colors.borderStrong,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {done ? <Check color={colors.isDark ? '#051324' : '#FFFFFF'} size={12} strokeWidth={3} /> : null}
              </View>
              {!isLast ? (
                <View
                  style={{
                    flex: 1,
                    height: 2.5,
                    backgroundColor: idx < activeIdx ? colors.aqua : colors.border,
                    marginHorizontal: 4,
                    borderRadius: 2,
                  }}
                />
              ) : null}
            </React.Fragment>
          );
        })}
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
        {ORDER_STEPS.map((step, idx) => {
          const done = idx <= activeIdx;
          return (
            <Text
              key={step.key}
              style={{
                fontSize: 10,
                fontWeight: done ? '700' : '500',
                color: done ? colors.textPrimary : colors.textMuted,
              }}
            >
              {step.label}
            </Text>
          );
        })}
      </View>
    </View>
  );
};

/* ---------- Rating Stars ---------- */

export const RatingStars: React.FC<{
  rating: number;
  size?: number;
  showValue?: boolean;
  textColor?: string;
}> = ({ rating, size = 13, showValue = false, textColor = '#475569' }) => {
  const safe = Math.max(0, Math.min(5, rating || 0));
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 2 }}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={size}
          color="#F59E0B"
          fill={n <= Math.round(safe) ? '#F59E0B' : 'none'}
        />
      ))}
      {showValue ? (
        <Text
          style={[
            {
              fontSize: size - 1,
              fontWeight: '700',
              color: textColor,
              marginLeft: 4,
            },
            TABULAR_NUMS,
          ]}
        >
          {safe.toFixed(1)}
        </Text>
      ) : null}
    </View>
  );
};
