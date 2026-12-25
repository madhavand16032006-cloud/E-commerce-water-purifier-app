import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  updateProfile,
} from 'firebase/auth';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowLeft,
  Briefcase,
  Building2,
  Eye,
  EyeOff,
  Minus,
  PackageCheck,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Trash2,
} from 'lucide-react-native';
import {
  AppButton,
  AppHeader,
  EmptyState,
  InputField,
  OrderProgressTrack,
  ProductVisualFrame,
  ScreenContainer,
  SegmentedControl,
  SurfaceCard,
} from '../../components/MobileUI';
import {
  RazorpayCheckoutModal,
  type MobileRazorpaySession,
} from '../../components/RazorpayCheckoutModal';
import { useMobileApp } from '../../context/MobileAppContext';
import {
  auth,
  db,
  ensureMobileUserProfile,
  formatMobileAuthError,
  submitDealerApplication,
  submitMobileOrder,
} from '../../services/firebase';
import { signInWithGoogleMobile } from '../../services/googleAuth';
import { createMobileRazorpayOrder } from '../../services/razorpay';
import { AuthOrDivider, GoogleSignInButton } from '../../components/GoogleSignInButton';
import {
  RADIUS,
  SPACING,
  TABULAR_NUMS,
  formatCurrencyInr,
  formatOrderStatus,
  formatTitleCase,
} from '../../theme/tokens';

export const DealerWholesaleScreen: React.FC<{ onBackToCustomer: () => void }> = ({
  onBackToCustomer,
}) => {
  const {
    firebaseUser,
    isEmailVerified,
    dealerProfile,
    refreshAuthUser,
    products,
    banners,
    coupons,
    dealerCart,
    addToDealerCart,
    updateDealerCartQty,
    clearDealerCart,
    darkMode,
    colors,
  } = useMobileApp();

  const [tab, setTab] = useState<'catalog' | 'cart' | 'orders'>('catalog');
  const [search, setSearch] = useState('');

  // Dealer Auth state
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [contactName, setContactName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [verifyBusy, setVerifyBusy] = useState<'resend' | 'refresh' | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  // Dealer KYC Onboarding state
  const [businessName, setBusinessName] = useState('');
  const [gstNumber, setGstNumber] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [businessAddress, setBusinessAddress] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [applying, setApplying] = useState(false);

  // Dealer Checkout state
  const [couponInput, setCouponInput] = useState('DEALERBULK15');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [razorpayModal, setRazorpayModal] = useState<MobileRazorpaySession | null>(null);
  const [dealerOrders, setDealerOrders] = useState<
    Array<{
      id: string;
      orderNumber: string;
      totalAmount: number;
      orderStatus: string;
      paymentStatus: string;
      paymentMethod?: string;
      trackingNote?: string;
      items?: Array<{ productId?: string; name: string; quantity: number; lineTotal?: number }>;
      shippingAddress?: { city?: string };
    }>
  >([]);

  useEffect(() => {
    if (!firebaseUser) {
      setDealerOrders([]);
      return;
    }
    const q = query(collection(db, 'orders'), where('userId', '==', firebaseUser.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as any)
          .filter((o) => o.orderType === 'dealer')
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setDealerOrders(list);
      },
      () => setDealerOrders([])
    );
  }, [firebaseUser]);

  const handleDealerAuth = async () => {
    if (!email.trim() || !email.includes('@') || password.length < 6) {
      Alert.alert('Invalid Credentials', 'Enter a valid dealer email and password (min 6 characters).');
      return;
    }
    setAuthBusy(true);
    try {
      const cleanEmail = email.trim();
      if (authMode === 'login') {
        const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
        setPassword('');
        if (!cred.user.emailVerified) {
          Alert.alert(
            'Verification Pending',
            'Your dealer email is not verified yet. Open the link in your inbox or tap Resend Link on the next screen.'
          );
        }
      } else {
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        if (contactName.trim()) await updateProfile(cred.user, { displayName: contactName.trim() });
        let sent = true;
        try {
          await sendEmailVerification(cred.user);
          setResendCooldown(30);
        } catch {
          sent = false;
        }
        await ensureMobileUserProfile(cred.user, 'dealer', contactName.trim());
        setPassword('');
        setContactName('');
        Alert.alert(
          sent ? 'Verify Dealer Email' : 'Dealer Account Created',
          sent
            ? `A verification link was sent to ${cleanEmail}. Check your Inbox and Spam/Junk folder, click the link, then tap Refresh Status.`
            : 'Your dealer account was created, but the verification email could not be sent right now. Tap Resend Link in a moment.'
        );
      }
    } catch (err) {
      Alert.alert('Dealer Auth Failed', formatMobileAuthError(err));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleDealerResendVerification = async () => {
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

  const handleDealerRefreshVerification = async () => {
    setVerifyBusy('refresh');
    try {
      const verified = await refreshAuthUser();
      if (verified) {
        Alert.alert('Email Verified', 'Your dealer email is verified. You can now submit your GST application.');
      } else {
        Alert.alert(
          'Not Verified Yet',
          'Your email is still unverified. Click the link in your inbox or spam folder first, then tap Refresh Status again.'
        );
      }
    } catch (err) {
      Alert.alert('Check Failed', formatMobileAuthError(err));
    } finally {
      setVerifyBusy(null);
    }
  };

  const handleDealerGoogleAuth = async () => {
    setGoogleBusy(true);
    try {
      const res = await signInWithGoogleMobile('dealer');
      if (!res.cancelled) {
        await refreshAuthUser().catch(() => undefined);
      }
    } catch (err) {
      Alert.alert('Google Sign-In Failed', formatMobileAuthError(err));
    } finally {
      setGoogleBusy(false);
    }
  };

  const handleApplyDealer = async () => {
    if (!isEmailVerified) {
      Alert.alert('Email Verification Required', 'Please verify your email using the banner above before submitting your dealer KYC.');
      return;
    }
    if (!businessName.trim() || !gstNumber.trim() || !contactPerson.trim() || !phone.trim() || !businessAddress.trim()) {
      Alert.alert('Missing Fields', 'Please complete Business Name, GSTIN, Contact Person, Phone, and Address.');
      return;
    }
    setApplying(true);
    try {
      await submitDealerApplication({
        businessName,
        gstNumber,
        contactPerson,
        phone,
        businessAddress,
        city,
        state: stateName,
        postalCode,
      });
      Alert.alert('Application Submitted', 'Your dealership application is pending verification.');
    } catch (err) {
      Alert.alert('Submission Failed', err instanceof Error ? err.message : 'Could not submit application');
    } finally {
      setApplying(false);
    }
  };

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter((p) => p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q));
  }, [products, search]);

  const dealerBanners = useMemo(
    () => banners.filter((b) => b.isActive !== false && (b.audience === 'all' || b.audience === 'dealer')),
    [banners]
  );

  const dealerCoupons = useMemo(
    () =>
      coupons.filter(
        (c) =>
          (c as { isActive?: boolean }).isActive !== false &&
          (c.applicableRole === 'all' || c.applicableRole === 'dealer')
      ),
    [coupons]
  );

  const subtotal = dealerCart.reduce((acc, item) => acc + item.product.wholesalePrice * item.quantity, 0);
  const retailSubtotal = dealerCart.reduce((acc, item) => acc + item.product.retailPrice * item.quantity, 0);
  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const match = dealerCoupons.find((c) => c.code === appliedCoupon);
    if (!match || subtotal < match.minOrderAmount) return 0;
    const raw = match.discountType === 'percentage' ? (subtotal * match.discountValue) / 100 : match.discountValue;
    return match.maxDiscount && match.maxDiscount > 0 ? Math.min(match.maxDiscount, Math.round(raw)) : Math.round(raw);
  }, [appliedCoupon, dealerCoupons, subtotal]);
  const totalAmount = Math.max(1, subtotal - discountAmount);
  const wholesaleSavings = Math.max(0, retailSubtotal - totalAmount);

  const finalizeDealerOrder = async (paymentInfo?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    paymentVerificationToken: string;
  }) => {
    if (!dealerProfile) return;
    const { orderNumber } = await submitMobileOrder({
      orderType: 'dealer',
      items: dealerCart.map((c) => ({
        productId: c.product.id,
        sku: c.product.sku,
        name: c.product.name,
        quantity: c.quantity,
        unitPrice: c.product.wholesalePrice,
        lineTotal: c.product.wholesalePrice * c.quantity,
      })),
      subtotal,
      deliveryFee: 0,
      discountAmount,
      totalAmount,
      couponCode: appliedCoupon || undefined,
      paymentMethod,
      paymentStatus: paymentInfo ? 'paid' : 'pending',
      razorpayOrderId: paymentInfo?.razorpayOrderId,
      razorpayPaymentId: paymentInfo?.razorpayPaymentId,
      paymentVerificationToken: paymentInfo?.paymentVerificationToken,
      shippingAddress: {
        fullName: dealerProfile.businessName,
        phone: dealerProfile.phone,
        line1: dealerProfile.businessAddress,
        city: dealerProfile.city || 'Dispatch Hub',
        state: dealerProfile.state || 'India',
        postalCode: dealerProfile.postalCode || '560001',
      },
    });
    clearDealerCart();
    setTab('orders');
    Alert.alert('Bulk Order Placed', `Wholesale Order ${orderNumber} recorded.`);
  };

  const handleBulkCheckout = async () => {
    setSubmittingOrder(true);
    try {
      if (paymentMethod === 'cod') {
        await finalizeDealerOrder();
      } else {
        const orderRes = await createMobileRazorpayOrder(totalAmount, `dlr_${Date.now()}`);
        setRazorpayModal({ ...orderRes, amountInr: totalAmount });
      }
    } catch (err) {
      Alert.alert('Wholesale Checkout Error', err instanceof Error ? err.message : 'Unable to place bulk order');
    } finally {
      setSubmittingOrder(false);
    }
  };

  const backButton = (
    <Pressable
      onPress={onBackToCustomer}
      hitSlop={8}
      style={{
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: colors.surfaceAlt,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <ArrowLeft color={colors.textPrimary} size={19} />
    </Pressable>
  );

  /* ---- 1. Dealer Sign In / Sign Up ---- */
  if (!firebaseUser) {
    return (
      <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
        <AppHeader
          colors={colors}
          title="Dealer Portal"
          subtitle="Authorized B2B partner access"
          left={backButton}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={{ padding: SPACING.md, gap: 16, paddingBottom: 32 }}
        >
          <View
            style={{
              backgroundColor: '#0A1D37',
              borderRadius: RADIUS.xl,
              padding: 20,
              gap: 8,
            }}
          >
            <View
              style={{
                width: 44,
                height: 44,
                borderRadius: 14,
                backgroundColor: 'rgba(56,189,248,0.18)',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Briefcase color="#38BDF8" size={22} />
            </View>
            <Text style={{ color: '#FFFFFF', fontSize: 21, fontWeight: '800', letterSpacing: -0.3 }}>
              Wholesale Pricing & Bulk Orders
            </Text>
            <Text style={{ color: '#CBD5E1', fontSize: 13.5, lineHeight: 19 }}>
              Sign in with your partner credentials for MOQ tiers, GST invoicing, and priority dispatch.
            </Text>
          </View>

          <SurfaceCard colors={colors} style={{ gap: 14 }}>
            <SegmentedControl
              colors={colors}
              options={[
                { value: 'login', label: 'Partner Sign In' },
                { value: 'signup', label: 'Register' },
              ]}
              value={authMode}
              onChange={setAuthMode}
            />

            <GoogleSignInButton
              colors={colors}
              label={authMode === 'login' ? 'Continue with Google' : 'Register with Google'}
              loading={googleBusy}
              disabled={authBusy}
              onPress={handleDealerGoogleAuth}
            />

            <AuthOrDivider colors={colors} />

            {authMode === 'signup' ? (
              <InputField
                colors={colors}
                label="Representative Name"
                value={contactName}
                onChangeText={setContactName}
                placeholder="Authorized contact name"
              />
            ) : null}

            <InputField
              colors={colors}
              label="Business Email"
              value={email}
              onChangeText={setEmail}
              placeholder="dealer@company.com"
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
                  {showPassword ? <EyeOff color={colors.textMuted} size={18} /> : <Eye color={colors.textMuted} size={18} />}
                </Pressable>
              }
            />

            <AppButton
              colors={colors}
              label={authMode === 'login' ? 'Sign In to Portal' : 'Create Partner Account'}
              loading={authBusy}
              onPress={handleDealerAuth}
            />

            {authMode === 'login' ? (
              <Pressable
                onPress={() => {
                  if (!email.trim()) {
                    Alert.alert('Enter Email', 'Type your dealer email above first, then tap Forgot Password.');
                    return;
                  }
                  sendPasswordResetEmail(auth, email.trim())
                    .then(() => Alert.alert('Password Email Sent', `Check ${email.trim()} to set or reset your password.`))
                    .catch((e) => Alert.alert('Reset Failed', e instanceof Error ? e.message : 'Unable to send reset email'));
                }}
                style={{ alignItems: 'center', paddingVertical: 4 }}
              >
                <Text style={{ color: colors.aqua, fontSize: 12.5, fontWeight: '600' }}>
                  Forgot or set password for Google email
                </Text>
              </Pressable>
            ) : null}
          </SurfaceCard>
        </ScrollView>
      </ScreenContainer>
    );
  }

  /* ---- 2. Dealer KYC Onboarding ---- */
  if (!dealerProfile) {
    return (
      <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
        <AppHeader
          colors={colors}
          title="Dealer Application"
          subtitle="Submit GST & warehouse details"
          left={backButton}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{ flex: 1, backgroundColor: colors.canvas }}
          contentContainerStyle={{ padding: SPACING.md, gap: 14, paddingBottom: 32 }}
        >
          {!isEmailVerified ? (
            <View
              style={{
                backgroundColor: colors.warningSoft,
                borderRadius: RADIUS.md,
                padding: 13,
                gap: 10,
              }}
            >
              <Text style={{ color: colors.warning, fontWeight: '600', fontSize: 13, lineHeight: 18 }}>
                Verify your email ({firebaseUser.email}) before submitting dealer KYC. Check Inbox &amp; Spam/Junk for the link.
              </Text>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <AppButton
                  colors={colors}
                  label={resendCooldown > 0 ? `Resend (${resendCooldown}s)` : 'Resend Link'}
                  variant="secondary"
                  compact
                  loading={verifyBusy === 'resend'}
                  disabled={verifyBusy !== null || resendCooldown > 0}
                  onPress={handleDealerResendVerification}
                  style={{ flex: 1 }}
                />
                <AppButton
                  colors={colors}
                  label="Refresh Status"
                  compact
                  loading={verifyBusy === 'refresh'}
                  disabled={verifyBusy !== null}
                  onPress={handleDealerRefreshVerification}
                  style={{ flex: 1 }}
                />
              </View>
            </View>
          ) : null}

          <SurfaceCard colors={colors} style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Building2 color={colors.aqua} size={18} />
              <Text style={{ fontSize: 15.5, fontWeight: '800', color: colors.textPrimary }}>
                Business Profile
              </Text>
            </View>

            <InputField colors={colors} label="Firm / Business Name" value={businessName} onChangeText={setBusinessName} placeholder="Registered legal name" />
            <InputField colors={colors} label="GSTIN Number" value={gstNumber} onChangeText={setGstNumber} placeholder="e.g. 29ABCDE1234F1Z5" autoCapitalize="characters" />
            <InputField colors={colors} label="Contact Person" value={contactPerson} onChangeText={setContactPerson} placeholder="Owner or manager name" />
            <InputField colors={colors} label="Business Phone" value={phone} onChangeText={setPhone} placeholder="10-digit number" keyboardType="phone-pad" />
            <InputField colors={colors} label="Warehouse / Shop Address" value={businessAddress} onChangeText={setBusinessAddress} placeholder="Complete business address" multiline />
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <InputField colors={colors} label="City" value={city} onChangeText={setCity} placeholder="City" containerStyle={{ flex: 1 }} />
              <InputField colors={colors} label="State" value={stateName} onChangeText={setStateName} placeholder="State" containerStyle={{ flex: 1 }} />
            </View>
            <InputField colors={colors} label="Pincode" value={postalCode} onChangeText={setPostalCode} placeholder="6-digit pincode" keyboardType="number-pad" />

            <AppButton
              colors={colors}
              label="Submit Dealer Application"
              loading={applying}
              onPress={handleApplyDealer}
              style={{ marginTop: 4 }}
            />
          </SurfaceCard>
        </ScrollView>
      </ScreenContainer>
    );
  }

  /* ---- 3. Dealer Approval Gate ---- */
  if (dealerProfile.status !== 'approved') {
    return (
      <ScreenContainer backgroundColor={colors.canvas} style={{ justifyContent: 'center', padding: SPACING.lg }}>
        <SurfaceCard colors={colors} elevated style={{ padding: SPACING.lg, gap: 14 }}>
          <View
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              backgroundColor: colors.warningSoft,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ShieldCheck color={colors.warning} size={28} />
          </View>
          <View style={{ gap: 4 }}>
            <Text style={{ fontSize: 21, fontWeight: '800', color: colors.navy, letterSpacing: -0.3 }}>
              Verification Pending
            </Text>
            <Text style={{ fontSize: 13.5, color: colors.textSecondary, lineHeight: 20 }}>
              {dealerProfile.businessName} · GSTIN {dealerProfile.gstNumber}
            </Text>
          </View>
          <View style={{ backgroundColor: colors.surfaceAlt, borderRadius: RADIUS.md, padding: 12 }}>
            <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
              Current Status:{' '}
              <Text style={{ fontWeight: '800', color: colors.warning }}>
                {formatTitleCase(dealerProfile.status)}
              </Text>
              . Wholesale pricing and bulk ordering unlock automatically once approved.
            </Text>
          </View>
          <AppButton
            colors={colors}
            label="Refresh Approval Status"
            onPress={() => {
              refreshAuthUser()
                .then(() =>
                  Alert.alert(
                    'Status Checked',
                    `Current status: ${formatTitleCase(dealerProfile.status)}.`
                  )
                )
                .catch(() => undefined);
            }}
          />
          <AppButton
            colors={colors}
            label="Return to Customer Store"
            variant="secondary"
            onPress={onBackToCustomer}
          />
        </SurfaceCard>
      </ScreenContainer>
    );
  }

  /* ---- 4. Approved Dealer B2B Workspace ---- */
  return (
    <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
      <AppHeader
        colors={colors}
        title="B2B Wholesale"
        subtitle={`${dealerProfile.businessName} · Approved Partner`}
        left={backButton}
      >
        <SegmentedControl
          colors={colors}
          options={[
            { value: 'catalog', label: 'Wholesale' },
            { value: 'cart', label: `Bulk Cart (${dealerCart.length})` },
            { value: 'orders', label: `Orders (${dealerOrders.length})` },
          ]}
          value={tab}
          onChange={setTab}
        />
      </AppHeader>

      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {tab === 'catalog' && (
          <View style={{ flex: 1 }}>
            <View style={{ paddingHorizontal: SPACING.md, paddingTop: 12, paddingBottom: 6 }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  backgroundColor: colors.card,
                  borderRadius: RADIUS.md,
                  borderWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.border,
                  paddingHorizontal: 13,
                  minHeight: 46,
                }}
              >
                <Search color={colors.textMuted} size={17} />
                <TextInput
                  value={search}
                  onChangeText={setSearch}
                  placeholder="Search wholesale SKUs or names..."
                  placeholderTextColor={colors.textMuted}
                  style={{ flex: 1, fontSize: 14, color: colors.textPrimary }}
                />
              </View>
            </View>

            <FlatList
              data={filteredProducts}
              keyExtractor={(p) => p.id}
              contentContainerStyle={{ padding: SPACING.md, gap: 12, paddingBottom: 28 }}
              ListHeaderComponent={
                dealerBanners.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 10, paddingBottom: 6 }}
                  >
                    {dealerBanners.map((b) => (
                      <View
                        key={b.id}
                        style={{
                          width: 280,
                          backgroundColor: '#0A1D37',
                          borderRadius: RADIUS.lg,
                          padding: 15,
                          gap: 4,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 15 }} numberOfLines={1}>
                          {b.title}
                        </Text>
                        {b.subtitle ? (
                          <Text style={{ color: '#CBD5E1', fontSize: 12.5, lineHeight: 17 }} numberOfLines={2}>
                            {b.subtitle}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </ScrollView>
                ) : null
              }
              renderItem={({ item }) => {
                const marginPct = Math.round(((item.retailPrice - item.wholesalePrice) / item.retailPrice) * 100);
                return (
                  <SurfaceCard colors={colors} style={{ flexDirection: 'row', gap: 12, padding: 12 }}>
                    <ProductVisualFrame
                      product={item}
                      width={86}
                      height={86}
                      borderRadius={RADIUS.md}
                      darkMode={darkMode}
                      borderless
                    />
                    <View style={{ flex: 1, justifyContent: 'space-between', gap: 4 }}>
                      <Text style={[{ fontSize: 11.5, color: colors.textMuted }, TABULAR_NUMS]}>
                        {item.sku} · MOQ {item.minBulkQty} · Save {marginPct}%
                      </Text>
                      <Text
                        numberOfLines={2}
                        style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary, lineHeight: 19 }}
                      >
                        {item.name}
                      </Text>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
                          <Text style={[{ fontSize: 16, fontWeight: '800', color: colors.aqua }, TABULAR_NUMS]}>
                            {formatCurrencyInr(item.wholesalePrice)}
                          </Text>
                          <Text
                            style={[
                              { fontSize: 12, color: colors.textMuted, textDecorationLine: 'line-through' },
                              TABULAR_NUMS,
                            ]}
                          >
                            {formatCurrencyInr(item.retailPrice)}
                          </Text>
                        </View>
                        <AppButton
                          colors={colors}
                          label={`+ ${item.minBulkQty} MOQ`}
                          variant="navy"
                          compact
                          onPress={() => {
                            addToDealerCart(item, item.minBulkQty);
                            Alert.alert('Bulk MOQ Added', `Added ${item.minBulkQty}x ${item.name} to Bulk Cart.`);
                          }}
                          style={{ minHeight: 36, paddingHorizontal: 12 }}
                          textStyle={{ fontSize: 12 }}
                        />
                      </View>
                    </View>
                  </SurfaceCard>
                );
              }}
            />
          </View>
        )}

        {tab === 'cart' && (
          dealerCart.length === 0 ? (
            <View style={{ flex: 1, justifyContent: 'center' }}>
              <EmptyState
                colors={colors}
                icon={<ShoppingBag color={colors.aqua} size={28} />}
                title="Bulk cart is empty"
                subtitle="Add MOQ units from the Wholesale catalog to submit a partner order."
                actionLabel="Browse Wholesale"
                onAction={() => setTab('catalog')}
              />
            </View>
          ) : (
            <>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={{ padding: SPACING.md, gap: 14, paddingBottom: 24 }}
              >
                <SurfaceCard colors={colors} style={{ padding: 0, overflow: 'hidden' }}>
                  {dealerCart.map((c, idx) => (
                    <View
                      key={c.product.id}
                      style={{
                        padding: 14,
                        gap: 10,
                        borderBottomWidth: idx < dealerCart.length - 1 ? StyleSheet.hairlineWidth : 0,
                        borderColor: colors.border,
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <ProductVisualFrame
                          product={c.product}
                          width={60}
                          height={60}
                          borderRadius={RADIUS.sm}
                          darkMode={darkMode}
                          borderless
                        />
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text numberOfLines={2} style={{ fontWeight: '700', color: colors.textPrimary, fontSize: 14 }}>
                            {c.product.name}
                          </Text>
                          <Text style={[{ fontSize: 12, color: colors.aqua, fontWeight: '600' }, TABULAR_NUMS]}>
                            {formatCurrencyInr(c.product.wholesalePrice)} × {c.quantity} (MOQ {c.product.minBulkQty})
                          </Text>
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surfaceAlt, borderRadius: RADIUS.sm, height: 38 }}>
                          <Pressable onPress={() => updateDealerCartQty(c.product.id, c.quantity - 1)} style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
                            <Minus color={colors.textPrimary} size={15} />
                          </Pressable>
                          <Text style={[{ minWidth: 26, textAlign: 'center', fontWeight: '800', color: colors.textPrimary }, TABULAR_NUMS]}>
                            {c.quantity}
                          </Text>
                          <Pressable onPress={() => updateDealerCartQty(c.product.id, c.quantity + 1)} style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}>
                            <Plus color={colors.textPrimary} size={15} />
                          </Pressable>
                        </View>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                          <Text style={[{ fontWeight: '800', color: colors.navy, fontSize: 15.5 }, TABULAR_NUMS]}>
                            {formatCurrencyInr(c.product.wholesalePrice * c.quantity)}
                          </Text>
                          <Pressable onPress={() => updateDealerCartQty(c.product.id, 0)} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.dangerSoft, borderRadius: RADIUS.sm }}>
                            <Trash2 color={colors.danger} size={15} />
                          </Pressable>
                        </View>
                      </View>
                    </View>
                  ))}
                </SurfaceCard>

                <SurfaceCard colors={colors} style={{ gap: 12 }}>
                  <Text style={{ fontWeight: '800', color: colors.textPrimary, fontSize: 15 }}>
                    Wholesale Coupon & Terms
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <TextInput
                      value={couponInput}
                      onChangeText={setCouponInput}
                      placeholder="DEALERBULK15"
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
                      }}
                    />
                    <AppButton
                      colors={colors}
                      label="Apply"
                      variant="navy"
                      compact
                      onPress={() => {
                        const code = couponInput.trim().toUpperCase();
                        const match = dealerCoupons.find((c) => c.code === code);
                        if (!match) {
                          const list = dealerCoupons.map((c) => c.code).join(', ');
                          Alert.alert('Invalid Coupon', list ? `Active B2B coupons: ${list}` : 'No active B2B coupon matches.');
                          return;
                        }
                        if (subtotal < match.minOrderAmount) {
                          Alert.alert('Minimum Not Met', `${code} requires ${formatCurrencyInr(match.minOrderAmount)}+ subtotal.`);
                          return;
                        }
                        setAppliedCoupon(code);
                        Alert.alert('Bulk Coupon Applied', `${code} discount unlocked.`);
                      }}
                      style={{ minHeight: 44 }}
                    />
                  </View>

                  <SegmentedControl
                    colors={colors}
                    options={[
                      { value: 'razorpay', label: 'Razorpay B2B' },
                      { value: 'cod', label: 'Dispatch Credit / COD' },
                    ]}
                    value={paymentMethod}
                    onChange={setPaymentMethod}
                  />
                </SurfaceCard>
              </ScrollView>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 14,
                  paddingHorizontal: SPACING.md,
                  paddingVertical: 12,
                  backgroundColor: colors.card,
                  borderTopWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.border,
                }}
              >
                <View>
                  <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                    Net Payable
                  </Text>
                  <Text style={[{ fontSize: 19, fontWeight: '800', color: colors.navy }, TABULAR_NUMS]}>
                    {formatCurrencyInr(totalAmount)}
                  </Text>
                  {wholesaleSavings > 0 ? (
                    <Text style={[{ fontSize: 11, color: colors.success, fontWeight: '700' }, TABULAR_NUMS]}>
                      Save {formatCurrencyInr(wholesaleSavings)} vs MRP
                    </Text>
                  ) : null}
                </View>
                <AppButton
                  colors={colors}
                  label="Place Bulk Order"
                  loading={submittingOrder}
                  onPress={handleBulkCheckout}
                  style={{ flex: 1 }}
                />
              </View>
            </>
          )
        )}

        {tab === 'orders' && (
          <ScrollView
            contentContainerStyle={{
              padding: SPACING.md,
              gap: 14,
              flexGrow: dealerOrders.length === 0 ? 1 : undefined,
              justifyContent: dealerOrders.length === 0 ? 'center' : undefined,
              paddingBottom: 28,
            }}
          >
            {dealerOrders.length === 0 ? (
              <EmptyState
                colors={colors}
                icon={<PackageCheck color={colors.aqua} size={28} />}
                title="No wholesale orders yet"
                subtitle="Submitted bulk orders and GST dispatches will appear here automatically."
              />
            ) : (
              dealerOrders.map((o) => (
                <SurfaceCard key={o.id} colors={colors} style={{ gap: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={[{ fontSize: 15.5, fontWeight: '800', color: colors.textPrimary }, TABULAR_NUMS]}>
                      {o.orderNumber}
                    </Text>
                    <Text style={{ fontSize: 12.5, fontWeight: '700', color: colors.aqua }}>
                      {formatOrderStatus(o.orderStatus)}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 12, color: colors.textMuted }}>
                    {formatTitleCase(o.paymentMethod || 'razorpay')} · {formatTitleCase(o.paymentStatus)}
                    {o.shippingAddress?.city ? ` · ${o.shippingAddress.city}` : ''}
                  </Text>
                  <OrderProgressTrack colors={colors} status={o.orderStatus} />
                  {Array.isArray(o.items) && o.items.length > 0 ? (
                    <Text style={{ fontSize: 12.5, color: colors.textSecondary }}>
                      {o.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}
                    </Text>
                  ) : null}
                  {o.trackingNote ? (
                    <Text style={{ fontSize: 12, color: colors.aqua, fontWeight: '600' }}>
                      {o.trackingNote}
                    </Text>
                  ) : null}
                  <Text style={[{ fontSize: 16.5, fontWeight: '800', color: colors.navy }, TABULAR_NUMS]}>
                    {formatCurrencyInr(o.totalAmount)}
                  </Text>
                </SurfaceCard>
              ))
            )}
          </ScrollView>
        )}
      </View>

      <RazorpayCheckoutModal
        session={razorpayModal}
        title="Razorpay B2B Checkout"
        customerName={dealerProfile?.businessName || 'Authorized Dealer'}
        customerEmail={firebaseUser?.email || ''}
        customerPhone={dealerProfile?.phone || ''}
        onVerified={async (verified) => {
          setRazorpayModal(null);
          try {
            await finalizeDealerOrder(verified);
          } catch (err) {
            Alert.alert('Wholesale Order Error', err instanceof Error ? err.message : 'Unable to save order');
          }
        }}
        onFailed={(msg) => {
          setRazorpayModal(null);
          Alert.alert('Payment Declined', msg);
        }}
        onClose={() => setRazorpayModal(null)}
      />
    </ScreenContainer>
  );
};
