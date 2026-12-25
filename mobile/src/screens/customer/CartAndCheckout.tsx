import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import * as Location from 'expo-location';
import { sendEmailVerification } from 'firebase/auth';
import {
  Banknote,
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Navigation,
  Plus,
  ShoppingBag,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react-native';
import {
  AppButton,
  AppHeader,
  EmptyState,
  InputField,
  ProductVisualFrame,
  ScreenContainer,
  SurfaceCard,
} from '../../components/MobileUI';
import {
  RazorpayCheckoutModal,
  type MobileRazorpaySession,
} from '../../components/RazorpayCheckoutModal';
import { useMobileApp } from '../../context/MobileAppContext';
import { auth, submitMobileOrder } from '../../services/firebase';
import { createMobileRazorpayOrder } from '../../services/razorpay';
import {
  RADIUS,
  SPACING,
  TABULAR_NUMS,
  formatCurrencyInr,
} from '../../theme/tokens';

export const CustomerCartScreen: React.FC<{
  onOrderSuccess: () => void;
  onGoStore: () => void;
}> = ({ onOrderSuccess, onGoStore }) => {
  const {
    customerCart,
    updateCustomerCartQty,
    clearCustomerCart,
    coupons,
    appliedReferral,
    firebaseUser,
    userProfile,
    refreshAuthUser,
    darkMode,
    colors,
  } = useMobileApp();

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [fullName, setFullName] = useState(userProfile?.displayName || firebaseUser?.displayName || '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [locating, setLocating] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [razorpayModal, setRazorpayModal] = useState<MobileRazorpaySession | null>(null);

  useEffect(() => {
    const candidate = userProfile?.displayName || firebaseUser?.displayName || '';
    if (candidate && !fullName.trim()) {
      setFullName(candidate);
    }
  }, [userProfile?.displayName, firebaseUser?.displayName, fullName]);

  const availableCoupons = useMemo(
    () =>
      coupons.filter(
        (c) =>
          (c as { isActive?: boolean }).isActive !== false &&
          (c.applicableRole === 'all' || c.applicableRole === 'customer')
      ),
    [coupons]
  );

  const unitCount = customerCart.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = customerCart.reduce((sum, item) => sum + item.product.retailPrice * item.quantity, 0);
  const deliveryFee = subtotal === 0 || subtotal >= 5000 ? 0 : 199;

  const couponDiscount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const match = availableCoupons.find((c) => c.code === appliedCoupon);
    if (!match || subtotal < match.minOrderAmount) return 0;
    const raw = match.discountType === 'percentage' ? (subtotal * match.discountValue) / 100 : match.discountValue;
    return match.maxDiscount && match.maxDiscount > 0 ? Math.min(match.maxDiscount, Math.round(raw)) : Math.round(raw);
  }, [appliedCoupon, availableCoupons, subtotal]);

  const referralDiscount = appliedReferral && subtotal >= 1000 ? 250 : 0;
  const discountAmount = couponDiscount + referralDiscount;
  const totalAmount = Math.max(1, subtotal + deliveryFee - discountAmount);

  const handleAutoFillGps = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Access Needed', 'Allow location access to auto-fill your delivery address.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({});
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=en&lat=${encodeURIComponent(
          pos.coords.latitude
        )}&lon=${encodeURIComponent(pos.coords.longitude)}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          display_name?: string;
          address?: {
            house_number?: string;
            road?: string;
            neighbourhood?: string;
            suburb?: string;
            city?: string;
            town?: string;
            village?: string;
            county?: string;
            state?: string;
            postcode?: string;
          };
        };
        const addr = data.address || {};
        const streetParts = [addr.house_number, addr.road, addr.neighbourhood || addr.suburb].filter(Boolean);
        if (streetParts.length > 0) setLine1(streetParts.join(', '));
        else if (data.display_name) setLine1(data.display_name.slice(0, 140));
        const detectedCity = addr.city || addr.town || addr.village || addr.county || '';
        if (detectedCity) setCity(detectedCity);
        if (addr.state) setStateName(addr.state);
        if (addr.postcode) setPostalCode(addr.postcode);
      }
    } catch {
      Alert.alert('GPS Lookup Failed', 'Could not detect address automatically. Please enter it manually.');
    } finally {
      setLocating(false);
    }
  };

  const applyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
    const match = availableCoupons.find((c) => c.code === code);
    if (!match) {
      const suggestions = availableCoupons.map((c) => c.code).slice(0, 3).join(', ');
      Alert.alert('Invalid Coupon', suggestions ? `Active promo codes: ${suggestions}` : 'No matching active coupon found.');
      return;
    }
    if (subtotal < match.minOrderAmount) {
      Alert.alert('Minimum Order Not Met', `${code} requires at least ${formatCurrencyInr(match.minOrderAmount)}.`);
      return;
    }
    setAppliedCoupon(code);
    Alert.alert('Coupon Applied', `${code} discount activated!`);
  };

  const validateCheckout = (): boolean => {
    setCheckoutError('');
    if (!firebaseUser) {
      const msg = 'Please sign in from the Account tab to place an order.';
      setCheckoutError(msg);
      Alert.alert('Sign In Required', msg);
      return false;
    }
    if (!firebaseUser.emailVerified) {
      const msg = 'Please verify your email link and tap "I Verified — Refresh" above.';
      setCheckoutError(msg);
      Alert.alert('Verify Email First', msg);
      return false;
    }
    if (!fullName.trim() || !phone.trim() || !line1.trim() || !city.trim() || !postalCode.trim()) {
      const msg = 'Please complete Name, Phone, Street Address, City, and Pincode.';
      setCheckoutError(msg);
      Alert.alert('Missing Address', msg);
      return false;
    }
    return true;
  };

  const finalizeOrderInFirestore = async (paymentInfo?: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    paymentVerificationToken: string;
  }) => {
    const { orderNumber } = await submitMobileOrder({
      orderType: 'customer',
      items: customerCart.map((c) => ({
        productId: c.product.id,
        sku: c.product.sku,
        name: c.product.name,
        quantity: c.quantity,
        unitPrice: c.product.retailPrice,
        lineTotal: c.product.retailPrice * c.quantity,
      })),
      subtotal,
      deliveryFee,
      discountAmount,
      totalAmount,
      couponCode: appliedCoupon || undefined,
      paymentMethod,
      paymentStatus: paymentInfo ? 'paid' : 'pending',
      razorpayOrderId: paymentInfo?.razorpayOrderId,
      razorpayPaymentId: paymentInfo?.razorpayPaymentId,
      paymentVerificationToken: paymentInfo?.paymentVerificationToken,
      shippingAddress: {
        fullName: fullName.trim(),
        phone: phone.trim(),
        line1: line1.trim(),
        city: city.trim(),
        state: stateName.trim() || 'India',
        postalCode: postalCode.trim(),
      },
    });
    setCheckoutError('');
    clearCustomerCart();
    Alert.alert('Order Confirmed', `Order ${orderNumber} has been placed successfully.`);
    onOrderSuccess();
  };

  const handleCheckout = async () => {
    if (!validateCheckout()) return;
    setSubmitting(true);
    setCheckoutError('');
    try {
      if (paymentMethod === 'cod') {
        await finalizeOrderInFirestore();
      } else {
        const orderRes = await createMobileRazorpayOrder(totalAmount, `mob_${Date.now()}`);
        setRazorpayModal({ ...orderRes, amountInr: totalAmount });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete checkout';
      setCheckoutError(msg);
      Alert.alert('Checkout Error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenContainer backgroundColor={colors.card} forTab avoidKeyboard>
      <AppHeader
        colors={colors}
        title="Cart & Checkout"
        subtitle={
          unitCount > 0
            ? `${unitCount} item${unitCount === 1 ? '' : 's'} · ${
                deliveryFee === 0 ? 'Free delivery unlocked' : 'Free delivery above ₹5,000'
              }`
            : undefined
        }
      />

      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {customerCart.length === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center' }}>
            <EmptyState
              colors={colors}
              icon={<ShoppingBag color={colors.aqua} size={30} />}
              title="Your bag is empty"
              subtitle="Add home RO purifiers, UV systems, dispensers, or replacement cartridges to get started."
              actionLabel="Browse Products"
              onAction={onGoStore}
            />
          </View>
        ) : (
          <>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ padding: SPACING.md, gap: 14, paddingBottom: 24 }}
            >
              {/* Free Delivery Progress Bar */}
              <SurfaceCard colors={colors} style={{ gap: 8, paddingVertical: 13 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Truck color={deliveryFee === 0 ? colors.success : colors.aqua} size={17} />
                  <Text
                    style={{
                      fontSize: 13,
                      fontWeight: '700',
                      color: deliveryFee === 0 ? colors.success : colors.textPrimary,
                      flex: 1,
                    }}
                  >
                    {deliveryFee === 0
                      ? 'Free doorstep delivery unlocked'
                      : `Add ${formatCurrencyInr(Math.max(0, 5000 - subtotal))} more for free delivery`}
                  </Text>
                </View>
                <View
                  style={{
                    height: 6,
                    borderRadius: 3,
                    backgroundColor: colors.surfaceAlt,
                    overflow: 'hidden',
                  }}
                >
                  <View
                    style={{
                      width: `${Math.min(100, Math.round((subtotal / 5000) * 100))}%`,
                      height: '100%',
                      borderRadius: 3,
                      backgroundColor: deliveryFee === 0 ? colors.success : colors.aqua,
                    }}
                  />
                </View>
              </SurfaceCard>

              {/* Verification Banner */}
              {!firebaseUser ? (
                <View
                  style={{
                    backgroundColor: colors.warningSoft,
                    borderRadius: RADIUS.md,
                    padding: 13,
                  }}
                >
                  <Text style={{ color: colors.warning, fontWeight: '600', fontSize: 13, lineHeight: 18 }}>
                    Sign in from the Account tab before placing a Razorpay or Cash on Delivery order.
                  </Text>
                </View>
              ) : !firebaseUser.emailVerified ? (
                <View
                  style={{
                    backgroundColor: colors.warningSoft,
                    borderRadius: RADIUS.md,
                    padding: 13,
                    gap: 10,
                  }}
                >
                  <Text style={{ color: colors.warning, fontWeight: '600', fontSize: 13, lineHeight: 18 }}>
                    Verify your email ({firebaseUser.email}) to unlock checkout.
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <AppButton
                      colors={colors}
                      label="Resend Link"
                      variant="secondary"
                      compact
                      onPress={() =>
                        sendEmailVerification(firebaseUser)
                          .then(() => Alert.alert('Verification Sent', `Check ${firebaseUser.email} inbox/spam.`))
                          .catch((e) => Alert.alert('Error', e.message))
                      }
                      style={{ flex: 1 }}
                    />
                    <AppButton
                      colors={colors}
                      label="I Verified"
                      compact
                      onPress={() =>
                        refreshAuthUser()
                          .then(() =>
                            Alert.alert(
                              'Status Updated',
                              auth.currentUser?.emailVerified
                                ? 'Email verified! Ready to checkout.'
                                : 'Still awaiting click on verification link.'
                            )
                          )
                          .catch((e) => Alert.alert('Error', e instanceof Error ? e.message : 'Unable to refresh'))
                      }
                      style={{ flex: 1 }}
                    />
                  </View>
                </View>
              ) : (
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 8,
                    backgroundColor: colors.successSoft,
                    borderRadius: RADIUS.md,
                    paddingHorizontal: 13,
                    paddingVertical: 10,
                  }}
                >
                  <CheckCircle2 color={colors.success} size={16} />
                  <Text numberOfLines={1} style={{ color: colors.success, fontWeight: '600', fontSize: 12.5, flex: 1 }}>
                    Verified checkout · {firebaseUser.email}
                  </Text>
                </View>
              )}

              {/* Cart Items Group */}
              <SurfaceCard colors={colors} style={{ padding: 0, overflow: 'hidden' }}>
                {customerCart.map((item, idx) => (
                  <View
                    key={item.product.id}
                    style={{
                      padding: 14,
                      gap: 12,
                      borderBottomWidth: idx < customerCart.length - 1 ? StyleSheet.hairlineWidth : 0,
                      borderColor: colors.border,
                    }}
                  >
                    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                      <ProductVisualFrame
                        product={item.product}
                        width={68}
                        height={68}
                        borderRadius={RADIUS.md}
                        darkMode={darkMode}
                        borderless
                      />
                      <View style={{ flex: 1, gap: 3 }}>
                        <Text numberOfLines={1} style={{ fontSize: 11, color: colors.textMuted }}>
                          {item.product.sku}
                        </Text>
                        <Text
                          numberOfLines={2}
                          style={{
                            fontWeight: '700',
                            color: colors.textPrimary,
                            fontSize: 14,
                            lineHeight: 19,
                          }}
                        >
                          {item.product.name}
                        </Text>
                        <Text style={[{ color: colors.textSecondary, fontSize: 12.5 }, TABULAR_NUMS]}>
                          {formatCurrencyInr(item.product.retailPrice)} each
                        </Text>
                      </View>
                    </View>

                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          backgroundColor: colors.surfaceAlt,
                          borderRadius: RADIUS.sm,
                          height: 38,
                        }}
                      >
                        <Pressable
                          onPress={() => updateCustomerCartQty(item.product.id, item.quantity - 1)}
                          style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Minus color={colors.textPrimary} size={15} />
                        </Pressable>
                        <Text
                          style={[
                            {
                              minWidth: 24,
                              textAlign: 'center',
                              fontWeight: '800',
                              color: colors.textPrimary,
                              fontSize: 14,
                            },
                            TABULAR_NUMS,
                          ]}
                        >
                          {item.quantity}
                        </Text>
                        <Pressable
                          onPress={() => updateCustomerCartQty(item.product.id, item.quantity + 1)}
                          style={{ width: 38, height: 38, alignItems: 'center', justifyContent: 'center' }}
                        >
                          <Plus color={colors.textPrimary} size={15} />
                        </Pressable>
                      </View>

                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                        <Text
                          style={[
                            { color: colors.navy, fontWeight: '800', fontSize: 15.5 },
                            TABULAR_NUMS,
                          ]}
                        >
                          {formatCurrencyInr(item.product.retailPrice * item.quantity)}
                        </Text>
                        <Pressable
                          onPress={() => updateCustomerCartQty(item.product.id, 0)}
                          hitSlop={6}
                          style={{
                            width: 36,
                            height: 36,
                            alignItems: 'center',
                            justifyContent: 'center',
                            backgroundColor: colors.dangerSoft,
                            borderRadius: RADIUS.sm,
                          }}
                        >
                          <Trash2 color={colors.danger} size={15} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                ))}
              </SurfaceCard>

              {/* Promo Code & Referral */}
              <SurfaceCard colors={colors} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Tag color={colors.aqua} size={17} />
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                    Offers & Promo Code
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                  <TextInput
                    value={couponInput}
                    onChangeText={setCouponInput}
                    placeholder="Enter code (e.g. AQUA10)"
                    placeholderTextColor={colors.textMuted}
                    autoCapitalize="characters"
                    style={{
                      flex: 1,
                      height: 46,
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: RADIUS.md,
                      paddingHorizontal: 13,
                      color: colors.textPrimary,
                      fontSize: 14,
                    }}
                  />
                  <AppButton
                    colors={colors}
                    label="Apply"
                    variant="navy"
                    compact
                    onPress={applyCoupon}
                    style={{ minHeight: 46, paddingHorizontal: 18 }}
                  />
                </View>

                {availableCoupons.length > 0 ? (
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                    {availableCoupons.map((c) => {
                      const active = appliedCoupon === c.code;
                      return (
                        <Pressable
                          key={c.code}
                          onPress={() => setCouponInput(c.code)}
                          style={{
                            backgroundColor: active ? colors.aquaSoft : colors.surfaceAlt,
                            borderWidth: 1,
                            borderColor: active ? colors.aqua : colors.border,
                            borderRadius: RADIUS.pill,
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 11.5,
                              fontWeight: '700',
                              color: active ? colors.aqua : colors.textSecondary,
                            }}
                          >
                            {c.code} · {c.discountType === 'percentage' ? `${c.discountValue}% off` : `${formatCurrencyInr(c.discountValue)} off`}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                ) : null}

                {referralDiscount > 0 ? (
                  <Text style={{ fontSize: 12.5, color: colors.success, fontWeight: '600' }}>
                    Referral credit applied ({appliedReferral}) · -{formatCurrencyInr(referralDiscount)}
                  </Text>
                ) : null}
              </SurfaceCard>

              {/* Delivery Address */}
              <SurfaceCard colors={colors} style={{ gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <MapPin color={colors.aqua} size={17} />
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                      Delivery Address
                    </Text>
                  </View>
                  <Pressable
                    onPress={handleAutoFillGps}
                    disabled={locating}
                    hitSlop={6}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      paddingHorizontal: 11,
                      paddingVertical: 7,
                      borderRadius: RADIUS.pill,
                      backgroundColor: colors.aquaSoft,
                    }}
                  >
                    <Navigation color={colors.aqua} size={13} />
                    <Text style={{ color: colors.aqua, fontSize: 12, fontWeight: '700' }}>
                      {locating ? 'Locating...' : 'Use GPS'}
                    </Text>
                  </Pressable>
                </View>

                <InputField
                  colors={colors}
                  label="Recipient Name"
                  value={fullName}
                  onChangeText={setFullName}
                  placeholder="Full name"
                />
                <InputField
                  colors={colors}
                  label="Mobile Number"
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="10-digit mobile number"
                  keyboardType="phone-pad"
                  maxLength={15}
                />
                <InputField
                  colors={colors}
                  label="House, Street & Area"
                  value={line1}
                  onChangeText={setLine1}
                  placeholder="Flat number, street, landmark"
                />
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <InputField
                    colors={colors}
                    label="City"
                    value={city}
                    onChangeText={setCity}
                    placeholder="City"
                    containerStyle={{ flex: 1 }}
                  />
                  <InputField
                    colors={colors}
                    label="State"
                    value={stateName}
                    onChangeText={setStateName}
                    placeholder="State"
                    containerStyle={{ flex: 1 }}
                  />
                </View>
                <InputField
                  colors={colors}
                  label="Pincode"
                  value={postalCode}
                  onChangeText={setPostalCode}
                  placeholder="6-digit pincode"
                  keyboardType="number-pad"
                  maxLength={10}
                />
              </SurfaceCard>

              {/* Payment Method */}
              <SurfaceCard colors={colors} style={{ gap: 12 }}>
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                  Payment Method
                </Text>
                <View style={{ gap: 10 }}>
                  {[
                    {
                      key: 'razorpay' as const,
                      label: 'Razorpay Secure Checkout',
                      sub: 'UPI (GPay, PhonePe), Cards & NetBanking',
                      Icon: CreditCard,
                    },
                    {
                      key: 'cod' as const,
                      label: 'Cash on Delivery',
                      sub: 'Pay in cash or UPI upon doorstep inspection',
                      Icon: Banknote,
                    },
                  ].map(({ key, label, sub, Icon }) => {
                    const active = paymentMethod === key;
                    return (
                      <Pressable
                        key={key}
                        onPress={() => setPaymentMethod(key)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 12,
                          padding: 13,
                          borderRadius: RADIUS.md,
                          borderWidth: 1.5,
                          borderColor: active ? colors.aqua : colors.border,
                          backgroundColor: active ? colors.aquaSoft : colors.surfaceAlt,
                        }}
                      >
                        <View
                          style={{
                            width: 40,
                            height: 40,
                            borderRadius: 12,
                            backgroundColor: active ? colors.aqua : colors.card,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Icon
                            color={active ? (colors.isDark ? '#051324' : '#FFFFFF') : colors.textSecondary}
                            size={19}
                          />
                        </View>
                        <View style={{ flex: 1, gap: 2 }}>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: colors.textPrimary }}>
                            {label}
                          </Text>
                          <Text style={{ fontSize: 12, color: colors.textMuted }}>{sub}</Text>
                        </View>
                        <View
                          style={{
                            width: 20,
                            height: 20,
                            borderRadius: 10,
                            borderWidth: 2,
                            borderColor: active ? colors.aqua : colors.borderStrong,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          {active ? (
                            <View
                              style={{
                                width: 10,
                                height: 10,
                                borderRadius: 5,
                                backgroundColor: colors.aqua,
                              }}
                            />
                          ) : null}
                        </View>
                      </Pressable>
                    );
                  })}
                </View>

                {/* Bill Breakdown */}
                <View
                  style={{
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderColor: colors.border,
                    paddingTop: 12,
                    gap: 6,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: colors.textSecondary, fontSize: 13.5 }}>Subtotal</Text>
                    <Text style={[{ color: colors.textPrimary, fontWeight: '600', fontSize: 13.5 }, TABULAR_NUMS]}>
                      {formatCurrencyInr(subtotal)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Text style={{ color: colors.textSecondary, fontSize: 13.5 }}>Delivery</Text>
                    <Text
                      style={[
                        {
                          color: deliveryFee === 0 ? colors.success : colors.textPrimary,
                          fontWeight: '600',
                          fontSize: 13.5,
                        },
                        TABULAR_NUMS,
                      ]}
                    >
                      {deliveryFee === 0 ? 'Free' : formatCurrencyInr(deliveryFee)}
                    </Text>
                  </View>
                  {discountAmount > 0 ? (
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={{ color: colors.success, fontSize: 13.5 }}>Discount</Text>
                      <Text style={[{ color: colors.success, fontWeight: '700', fontSize: 13.5 }, TABULAR_NUMS]}>
                        -{formatCurrencyInr(discountAmount)}
                      </Text>
                    </View>
                  ) : null}
                </View>

                {checkoutError ? (
                  <View style={{ backgroundColor: colors.dangerSoft, borderRadius: RADIUS.sm, padding: 11 }}>
                    <Text style={{ color: colors.danger, fontSize: 12.5, fontWeight: '600' }}>
                      {checkoutError}
                    </Text>
                  </View>
                ) : null}
              </SurfaceCard>
            </ScrollView>

            {/* Sticky Thumb-Zone Checkout Bar */}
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
              <View style={{ gap: 1 }}>
                <Text style={{ fontSize: 11, color: colors.textMuted, fontWeight: '600' }}>
                  Total Payable
                </Text>
                <Text
                  style={[
                    { fontSize: 20, fontWeight: '800', color: colors.navy, letterSpacing: -0.4 },
                    TABULAR_NUMS,
                  ]}
                >
                  {formatCurrencyInr(totalAmount)}
                </Text>
              </View>
              <AppButton
                colors={colors}
                label={paymentMethod === 'razorpay' ? 'Pay Now' : 'Place Order'}
                loading={submitting}
                onPress={handleCheckout}
                style={{ flex: 1 }}
              />
            </View>
          </>
        )}
      </View>

      <RazorpayCheckoutModal
        session={razorpayModal}
        title="Razorpay Secure Checkout"
        customerName={fullName.trim() || userProfile?.displayName || 'AquaPure Customer'}
        customerEmail={firebaseUser?.email || ''}
        customerPhone={phone.trim()}
        onVerified={async (verified) => {
          setRazorpayModal(null);
          try {
            await finalizeOrderInFirestore(verified);
          } catch (err) {
            const msg = err instanceof Error ? err.message : 'Unable to save verified order';
            setCheckoutError(msg);
            Alert.alert('Order Error', msg);
          }
        }}
        onFailed={(msg) => {
          setRazorpayModal(null);
          setCheckoutError(msg);
          Alert.alert('Payment Declined', msg);
        }}
        onClose={() => setRazorpayModal(null)}
      />
    </ScreenContainer>
  );
};
