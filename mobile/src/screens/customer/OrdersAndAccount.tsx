import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  Bell,
  Briefcase,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Gift,
  LogOut,
  Moon,
  Package,
  Share2,
  ShieldCheck,
  User,
} from 'lucide-react-native';
import {
  AppButton,
  AppHeader,
  EmptyState,
  InputField,
  OrderProgressTrack,
  ScreenContainer,
  SegmentedControl,
  SurfaceCard,
} from '../../components/MobileUI';
import { useMobileApp } from '../../context/MobileAppContext';
import {
  auth,
  cancelMobileOrder,
  db,
  ensureMobileUserProfile,
  formatMobileAuthError,
  markMobileNotificationRead,
} from '../../services/firebase';
import { signInWithGoogleMobile, signOutGoogleMobile } from '../../services/googleAuth';
import { scheduleLocalTestNotification } from '../../services/notifications';
import { AuthOrDivider, GoogleSignInButton } from '../../components/GoogleSignInButton';
import {
  RADIUS,
  SPACING,
  TABULAR_NUMS,
  formatCurrencyInr,
  formatOrderStatus,
  formatTitleCase,
} from '../../theme/tokens';

/* ============================================================================
   CUSTOMER ORDERS SCREEN — Visual Progress Track & Clean Order Cards
   ============================================================================ */

export const CustomerOrdersScreen: React.FC<{ onGoStore?: () => void }> = ({ onGoStore }) => {
  const { firebaseUser, colors } = useMobileApp();
  const [orders, setOrders] = useState<
    Array<{
      id: string;
      orderNumber: string;
      totalAmount: number;
      orderStatus: string;
      paymentStatus: string;
      paymentMethod?: string;
      trackingNote?: string;
      orderType: string;
      items: Array<{ name: string; quantity: number }>;
    }>
  >([]);
  const uid = firebaseUser?.uid;

  useEffect(() => {
    if (!uid) {
      setOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('userId', '==', uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as any)
          .filter((o) => o.orderType === 'customer')
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setOrders(list);
      },
      () => setOrders([])
    );
  }, [uid]);

  return (
    <ScreenContainer backgroundColor={colors.card} forTab>
      <AppHeader
        colors={colors}
        title="Orders"
        subtitle={
          uid && orders.length > 0
            ? `${orders.length} order${orders.length === 1 ? '' : 's'} placed`
            : undefined
        }
      />

      <ScrollView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{
          padding: SPACING.md,
          gap: 14,
          flexGrow: !uid || orders.length === 0 ? 1 : undefined,
          justifyContent: !uid || orders.length === 0 ? 'center' : undefined,
          paddingBottom: 28,
        }}
      >
        {!uid ? (
          <EmptyState
            colors={colors}
            icon={<User color={colors.aqua} size={28} />}
            title="Sign in to view orders"
            subtitle="Open the Account tab to sign in and track deliveries in real time."
          />
        ) : orders.length === 0 ? (
          <EmptyState
            colors={colors}
            icon={<Package color={colors.aqua} size={28} />}
            title="No orders yet"
            subtitle="Once you order a purifier or filter kit, live shipment updates will appear here."
            actionLabel={onGoStore ? 'Shop Purifiers' : undefined}
            onAction={onGoStore}
          />
        ) : (
          orders.map((o) => (
            <SurfaceCard key={o.id} colors={colors} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
                <View style={{ flex: 1 }}>
                  <Text
                    style={[
                      { fontSize: 15.5, fontWeight: '800', color: colors.textPrimary },
                      TABULAR_NUMS,
                    ]}
                  >
                    {o.orderNumber}
                  </Text>
                  <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 1 }}>
                    {formatTitleCase(o.paymentMethod || 'razorpay')} · {formatTitleCase(o.paymentStatus)} ·{' '}
                    {o.items?.length || 1} item{(o.items?.length || 1) === 1 ? '' : 's'}
                  </Text>
                </View>
                <Text
                  style={{
                    fontSize: 12.5,
                    fontWeight: '700',
                    color: o.orderStatus === 'cancelled' ? colors.danger : colors.aqua,
                  }}
                >
                  {formatOrderStatus(o.orderStatus)}
                </Text>
              </View>

              <OrderProgressTrack colors={colors} status={o.orderStatus} />

              {Array.isArray(o.items) && o.items.length > 0 ? (
                <View
                  style={{
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderColor: colors.border,
                    paddingTop: 10,
                    gap: 4,
                  }}
                >
                  {o.items.map((item, i) => (
                    <Text
                      key={`${o.id}_item_${i}`}
                      numberOfLines={1}
                      style={{ fontSize: 13, color: colors.textSecondary }}
                    >
                      {item.quantity} × {item.name}
                    </Text>
                  ))}
                </View>
              ) : null}

              {o.trackingNote ? (
                <View
                  style={{
                    backgroundColor: colors.aquaSoft,
                    borderRadius: RADIUS.sm,
                    paddingHorizontal: 11,
                    paddingVertical: 8,
                  }}
                >
                  <Text style={{ fontSize: 12.5, color: colors.aqua, fontWeight: '600' }}>
                    {o.trackingNote}
                  </Text>
                </View>
              ) : null}

              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.border,
                  paddingTop: 10,
                }}
              >
                <View>
                  <Text style={{ fontSize: 11, color: colors.textMuted }}>Order Total</Text>
                  <Text
                    style={[
                      { fontSize: 17, fontWeight: '800', color: colors.navy },
                      TABULAR_NUMS,
                    ]}
                  >
                    {formatCurrencyInr(o.totalAmount)}
                  </Text>
                </View>

                {o.orderStatus === 'placed' ? (
                  <AppButton
                    colors={colors}
                    label="Cancel Order"
                    variant="dangerSoft"
                    compact
                    onPress={() =>
                      Alert.alert('Cancel Order?', `Cancel ${o.orderNumber}?`, [
                        { text: 'Keep Order', style: 'cancel' },
                        {
                          text: 'Cancel Order',
                          style: 'destructive',
                          onPress: () =>
                            cancelMobileOrder(o.id).catch((e) =>
                              Alert.alert('Error', e instanceof Error ? e.message : 'Unable to cancel')
                            ),
                        },
                      ])
                    }
                  />
                ) : null}
              </View>
            </SurfaceCard>
          ))
        )}
      </ScrollView>
    </ScreenContainer>
  );
};

/* ============================================================================
   CUSTOMER ACCOUNT SCREEN — Profile Hero, Alerts, Referral & Preferences
   ============================================================================ */

export const CustomerAccountScreen: React.FC<{
  onSwitchToDealer: () => void;
  onSwitchToAdmin?: () => void;
}> = ({ onSwitchToDealer, onSwitchToAdmin }) => {
  const {
    firebaseUser,
    isEmailVerified,
    isAdmin,
    notifications,
    wishlistIds,
    customerCart,
    refreshAuthUser,
    darkMode,
    toggleDarkMode,
    myReferralCode,
    appliedReferral,
    applyReferralCode,
    pushToken,
    syncPushToken,
    colors,
  } = useMobileApp();
  const cartCount = customerCart.reduce((acc, item) => acc + item.quantity, 0);

  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [referralInput, setReferralInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState<'resend' | 'refresh' | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const handleGoogleAuth = async () => {
    setGoogleBusy(true);
    try {
      const res = await signInWithGoogleMobile('customer');
      if (!res.cancelled) {
        await refreshAuthUser().catch(() => undefined);
      }
    } catch (err) {
      Alert.alert('Google Sign-In Failed', formatMobileAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const initials = (firebaseUser?.displayName || firebaseUser?.email || 'AP')
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const handleAuth = async () => {
    if (!email.trim() || !email.includes('@') || password.length < 6) {
      Alert.alert('Invalid Input', 'Enter a valid email and a password of at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const cleanEmail = email.trim();
      if (authMode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        setPassword('');
        if (!cred.user.emailVerified) {
          Alert.alert(
            'Verification Pending',
            'Your email is not verified yet. Open the link in your inbox or spam folder, or tap Resend Link on your Account card.'
          );
        }
      } else {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (name.trim()) {
          await updateProfile(cred.user, { displayName: name.trim() });
        }
        let sent = true;
        try {
          await sendEmailVerification(cred.user);
          setResendCooldown(30);
        } catch {
          sent = false;
        }
        await ensureMobileUserProfile(cred.user, 'customer', name.trim());
        setPassword('');
        setName('');
        Alert.alert(
          sent ? 'Verify Your Email' : 'Account Created',
          sent
            ? `A verification link was sent to ${cleanEmail}. Check your Inbox and Spam/Junk folder, click the link, then tap Refresh Status.`
            : 'Your account was created, but the verification email could not be sent right now. Tap Resend Link in a moment.'
        );
      }
    } catch (err) {
      Alert.alert('Authentication Error', formatMobileAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!firebaseUser) return;
    setVerifyBusy('resend');
    try {
      await sendEmailVerification(firebaseUser);
      setResendCooldown(30);
      Alert.alert(
        'Verification Email Sent',
        `A new verification link was sent to ${firebaseUser.email}. Check your Inbox and Spam/Junk folder.`
      );
    } catch (err) {
      Alert.alert('Resend Failed', formatMobileAuthError(err));
    } finally {
      setVerifyBusy(null);
    }
  };

  const handleRefreshVerification = async () => {
    setVerifyBusy('refresh');
    try {
      const verified = await refreshAuthUser();
      if (verified) {
        Alert.alert('Email Verified', 'Your account is now verified. Checkout, wishlist sync, and service bookings are unlocked.');
      } else {
        Alert.alert(
          'Not Verified Yet',
          'We checked your account and the email is still unverified. Click the link in your inbox or spam folder first, then tap Refresh Status again.'
        );
      }
    } catch (err) {
      Alert.alert('Check Failed', formatMobileAuthError(err));
    } finally {
      setVerifyBusy(null);
    }
  };

  return (
    <ScreenContainer backgroundColor={colors.card} forTab avoidKeyboard>
      <AppHeader
        colors={colors}
        title="Account"
        subtitle="Profile, notifications & settings"
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ padding: SPACING.md, gap: 14, paddingBottom: 32 }}
      >
        {firebaseUser ? (
          <SurfaceCard colors={colors} style={{ gap: 14 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
              <View
                style={{
                  width: 56,
                  height: 56,
                  borderRadius: 28,
                  backgroundColor: colors.aquaSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text style={{ fontSize: 20, fontWeight: '800', color: colors.aqua }}>
                  {initials || 'AP'}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text
                  numberOfLines={1}
                  style={{ fontSize: 17, fontWeight: '800', color: colors.textPrimary }}
                >
                  {firebaseUser.displayName || 'AquaPure Member'}
                </Text>
                <Text numberOfLines={1} style={{ fontSize: 13, color: colors.textMuted }}>
                  {firebaseUser.email}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5, marginTop: 2 }}>
                  <ShieldCheck
                    color={isEmailVerified ? colors.success : colors.warning}
                    size={14}
                  />
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '600',
                      color: isEmailVerified ? colors.success : colors.warning,
                    }}
                  >
                    {isEmailVerified ? 'Verified Account' : 'Verification Pending'}
                  </Text>
                </View>
              </View>
            </View>

            <View
              style={{
                flexDirection: 'row',
                backgroundColor: colors.surfaceAlt,
                borderRadius: RADIUS.md,
                paddingVertical: 11,
              }}
            >
              {[
                { label: 'In Cart', value: cartCount },
                { label: 'Saved', value: wishlistIds.length },
                { label: 'Alerts', value: notifications.filter((n) => !n.isRead).length },
              ].map((stat, idx) => (
                <View
                  key={stat.label}
                  style={{
                    flex: 1,
                    alignItems: 'center',
                    borderLeftWidth: idx > 0 ? 1 : 0,
                    borderLeftColor: colors.border,
                    gap: 1,
                  }}
                >
                  <Text style={[{ fontSize: 17, fontWeight: '800', color: colors.navy }, TABULAR_NUMS]}>
                    {stat.value}
                  </Text>
                  <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>

            {!isEmailVerified ? (
              <View
                style={{
                  backgroundColor: colors.warningSoft,
                  borderRadius: RADIUS.md,
                  padding: 12,
                  gap: 10,
                }}
              >
                <Text style={{ fontSize: 12.5, lineHeight: 17, fontWeight: '600', color: colors.warning }}>
                  Open the verification link sent to {firebaseUser.email} (check Spam/Junk too), then tap Refresh Status.
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <AppButton
                    colors={colors}
                    label={resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend Link'}
                    variant="secondary"
                    compact
                    loading={verifyBusy === 'resend'}
                    disabled={verifyBusy !== null || resendCooldown > 0}
                    onPress={handleResendVerification}
                    style={{ flex: 1 }}
                  />
                  <AppButton
                    colors={colors}
                    label="Refresh Status"
                    compact
                    loading={verifyBusy === 'refresh'}
                    disabled={verifyBusy !== null}
                    onPress={handleRefreshVerification}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            ) : null}

            <AppButton
              colors={colors}
              label="Sign Out"
              variant="dangerSoft"
              compact
              icon={<LogOut color={colors.danger} size={16} />}
              onPress={() => {
                signOutGoogleMobile().catch(() => undefined);
                signOut(auth);
              }}
            />
          </SurfaceCard>
        ) : (
          <SurfaceCard colors={colors} style={{ gap: 14 }}>
            <SegmentedControl
              colors={colors}
              options={[
                { value: 'login', label: 'Sign In' },
                { value: 'signup', label: 'Create Account' },
              ]}
              value={authMode}
              onChange={setAuthMode}
            />

            <GoogleSignInButton
              colors={colors}
              label={authMode === 'login' ? 'Continue with Google' : 'Sign up with Google'}
              loading={googleBusy}
              disabled={busy}
              onPress={handleGoogleAuth}
            />

            <AuthOrDivider colors={colors} />

            {authMode === 'signup' ? (
              <InputField
                colors={colors}
                label="Full Name"
                value={name}
                onChangeText={setName}
                placeholder="Your full name"
              />
            ) : null}

            <InputField
              colors={colors}
              label="Email Address"
              value={email}
              onChangeText={setEmail}
              placeholder="name@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
            />

            <InputField
              colors={colors}
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="Minimum 6 characters"
              secureTextEntry={!showPassword}
              rightElement={
                <Pressable onPress={() => setShowPassword((s) => !s)} hitSlop={8} style={{ padding: 6 }}>
                  {showPassword ? (
                    <EyeOff color={colors.textMuted} size={18} />
                  ) : (
                    <Eye color={colors.textMuted} size={18} />
                  )}
                </Pressable>
              }
            />

            <AppButton
              colors={colors}
              label={authMode === 'login' ? 'Sign In' : 'Sign Up & Verify Email'}
              loading={busy}
              onPress={handleAuth}
            />

            {authMode === 'login' ? (
              <Pressable
                onPress={() => {
                  if (!email.trim()) {
                    Alert.alert('Enter Email', 'Type your email address above first, then tap Forgot / Set Password.');
                    return;
                  }
                  sendPasswordResetEmail(auth, email.trim())
                    .then(() =>
                      Alert.alert(
                        'Password Email Sent',
                        `Check ${email.trim()} to set or reset your password (works for Google accounts too).`
                      )
                    )
                    .catch((e) => Alert.alert('Reset Failed', e instanceof Error ? e.message : 'Unable to send reset email'));
                }}
                style={{ alignItems: 'center', paddingVertical: 4 }}
              >
                <Text style={{ color: colors.aqua, fontSize: 12.5, fontWeight: '600', textAlign: 'center' }}>
                  Forgot Password or Set Password for Google Email
                </Text>
              </Pressable>
            ) : null}
          </SurfaceCard>
        )}

        {/* Notifications Card */}
        <SurfaceCard colors={colors} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Bell color={colors.aqua} size={18} />
              <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                Updates & Alerts
              </Text>
            </View>
            {notifications.length > 0 ? (
              <Text style={[{ fontSize: 12, fontWeight: '600', color: colors.textMuted }, TABULAR_NUMS]}>
                {notifications.length} recent
              </Text>
            ) : null}
          </View>

          {notifications.length === 0 ? (
            <Text style={{ fontSize: 13, color: colors.textMuted, lineHeight: 19 }}>
              {firebaseUser
                ? 'Order updates, technician dispatches, and seasonal offers appear here.'
                : 'Sign in above to receive real-time order and service notifications.'}
            </Text>
          ) : (
            <View style={{ gap: 8 }}>
              {notifications.slice(0, 5).map((n) => (
                <Pressable
                  key={n.id}
                  onPress={() => markMobileNotificationRead(n.id)}
                  style={{
                    backgroundColor: n.isRead ? colors.surfaceAlt : colors.aquaSoft,
                    borderRadius: RADIUS.md,
                    padding: 12,
                    gap: 3,
                  }}
                >
                  <Text style={{ fontSize: 13.5, fontWeight: '700', color: colors.textPrimary }}>
                    {n.title}
                  </Text>
                  <Text style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 }}>
                    {n.body}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}
        </SurfaceCard>

        {/* Referral Program Card */}
        <SurfaceCard colors={colors} style={{ gap: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Gift color={colors.aqua} size={18} />
            <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
              Refer & Earn ₹250
            </Text>
          </View>

          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              backgroundColor: colors.surfaceAlt,
              borderRadius: RADIUS.md,
              paddingHorizontal: 14,
              paddingVertical: 11,
            }}
          >
            <View>
              <Text style={{ fontSize: 11, color: colors.textMuted }}>Your Invite Code</Text>
              <Text
                style={[
                  { fontSize: 15, fontWeight: '800', color: colors.aqua, marginTop: 1 },
                  TABULAR_NUMS,
                ]}
              >
                {myReferralCode}
              </Text>
            </View>
            <Pressable
              onPress={() =>
                Share.share({
                  message: `Save ₹250 on your AquaPure water purifier order with my referral code: ${myReferralCode}`,
                })
              }
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                backgroundColor: colors.aquaSoft,
                paddingHorizontal: 13,
                paddingVertical: 8,
                borderRadius: RADIUS.pill,
              }}
            >
              <Share2 color={colors.aqua} size={14} />
              <Text style={{ color: colors.aqua, fontSize: 12.5, fontWeight: '700' }}>Share</Text>
            </Pressable>
          </View>

          <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
            <TextInput
              value={referralInput}
              onChangeText={setReferralInput}
              placeholder="Redeem code (e.g. AQUA-FRIEND250)"
              placeholderTextColor={colors.textMuted}
              autoCapitalize="characters"
              style={{
                flex: 1,
                height: 44,
                backgroundColor: colors.surfaceAlt,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: RADIUS.md,
                paddingHorizontal: 12,
                color: colors.textPrimary,
                fontSize: 13.5,
              }}
            />
            <AppButton
              colors={colors}
              label="Apply"
              variant="navy"
              compact
              onPress={() => {
                const res = applyReferralCode(referralInput);
                Alert.alert(res.ok ? 'Referral Activated' : 'Invalid Code', res.message);
              }}
              style={{ minHeight: 44 }}
            />
          </View>

          {appliedReferral ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <CheckCircle2 color={colors.success} size={14} />
              <Text style={{ color: colors.success, fontSize: 12.5, fontWeight: '600' }}>
                {appliedReferral} active · ₹250 off at checkout
              </Text>
            </View>
          ) : null}
        </SurfaceCard>

        {/* Grouped Native Preferences */}
        <SurfaceCard colors={colors} style={{ padding: 0, overflow: 'hidden' }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: SPACING.md,
              minHeight: 58,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: colors.surfaceAlt,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Moon color={colors.textPrimary} size={18} />
              </View>
              <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.textPrimary }}>
                Dark Mode
              </Text>
            </View>
            <Switch value={darkMode} onValueChange={toggleDarkMode} />
          </View>

          <Pressable
            onPress={() =>
              syncPushToken().then(async (t) => {
                const fired = await scheduleLocalTestNotification();
                Alert.alert(
                  'Push Notifications',
                  t
                    ? `Device token registered:\n${t.slice(0, 28)}...${fired ? '\n\nTest notification triggered.' : ''}`
                    : fired
                    ? 'Test local alert triggered. Connect a physical Android device for FCM remote push.'
                    : 'Run on a physical Android device to register push notifications.'
                );
              })
            }
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: SPACING.md,
              minHeight: 58,
              borderBottomWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: colors.aquaSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Bell color={colors.aqua} size={18} />
              </View>
              <View>
                <Text style={{ fontSize: 14.5, fontWeight: '600', color: colors.textPrimary }}>
                  Push Notifications
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  {pushToken ? 'Device synced · Tap to test alert' : 'Tap to register & test alert'}
                </Text>
              </View>
            </View>
            <ChevronRight color={colors.textMuted} size={18} />
          </Pressable>

          <Pressable
            onPress={onSwitchToDealer}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: SPACING.md,
              minHeight: 62,
              borderBottomWidth: isAdmin && onSwitchToAdmin ? StyleSheet.hairlineWidth : 0,
              borderColor: colors.border,
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  backgroundColor: colors.aquaSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Briefcase color={colors.aqua} size={18} />
              </View>
              <View>
                <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.aqua }}>
                  Dealer Wholesale Portal
                </Text>
                <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                  Bulk MOQ pricing & B2B order desk
                </Text>
              </View>
            </View>
            <ChevronRight color={colors.aqua} size={18} />
          </Pressable>

          {isAdmin && onSwitchToAdmin ? (
            <Pressable
              onPress={onSwitchToAdmin}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                paddingHorizontal: SPACING.md,
                minHeight: 62,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <View
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    backgroundColor: colors.successSoft,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <ShieldCheck color={colors.success} size={18} />
                </View>
                <View>
                  <Text style={{ fontSize: 14.5, fontWeight: '700', color: colors.success }}>
                    Admin Console
                  </Text>
                  <Text style={{ fontSize: 11.5, color: colors.textMuted }}>
                    Orders, dealer KYC, service & alerts
                  </Text>
                </View>
              </View>
              <ChevronRight color={colors.success} size={18} />
            </Pressable>
          ) : null}
        </SurfaceCard>
      </ScrollView>
    </ScreenContainer>
  );
};
