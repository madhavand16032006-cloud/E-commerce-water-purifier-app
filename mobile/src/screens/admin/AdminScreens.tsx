import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { collection, onSnapshot } from 'firebase/firestore';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  Mail,
  Package,
  Send,
  ShieldCheck,
  Smartphone,
  TrendingUp,
  Wrench,
  XCircle,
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
  adminSendBroadcastNotification,
  adminUpdateDealerStatus,
  adminUpdateOrderStatus,
  adminUpdateServiceBooking,
  db,
  fetchMobileChannelHealth,
  type MobileChannelHealth,
  type MobileNotificationDispatchResult,
} from '../../services/firebase';
import { scheduleLocalTestNotification } from '../../services/notifications';
import {
  RADIUS,
  SPACING,
  TABULAR_NUMS,
  formatCurrencyInr,
  formatOrderStatus,
  formatTitleCase,
} from '../../theme/tokens';

type AdminTab = 'overview' | 'orders' | 'dealers' | 'service';

interface AdminOrderRow {
  id: string;
  orderNumber: string;
  userId: string;
  customerEmail?: string;
  orderType: 'customer' | 'dealer';
  totalAmount: number;
  orderStatus: 'placed' | 'approved' | 'processing' | 'shipped' | 'delivered' | 'cancelled' | 'rejected';
  paymentMethod?: string;
  paymentStatus?: string;
  trackingNote?: string;
  shippingAddress?: { fullName?: string; phone?: string; city?: string };
  items?: Array<{ name: string; quantity: number }>;
  createdAt?: { seconds?: number };
}

interface AdminDealerRow {
  uid: string;
  email: string;
  businessName: string;
  gstNumber: string;
  contactPerson: string;
  phone: string;
  businessAddress: string;
  city?: string;
  state?: string;
  status: 'pending' | 'approved' | 'rejected' | 'suspended';
  discountTier?: string;
  createdAt?: { seconds?: number };
}

interface AdminServiceRow {
  id: string;
  userId: string;
  customerName: string;
  phone: string;
  serviceType: string;
  productName: string;
  preferredDate: string;
  preferredSlot?: string;
  address: string;
  status: 'requested' | 'approved' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';
  technicianName?: string;
  technicianPhone?: string;
  createdAt?: { seconds?: number };
}

const formatDispatchSummary = (res: MobileNotificationDispatchResult): string => {
  const parts: string[] = [];
  if (res.email?.sent) parts.push(`Email sent (${res.email.provider})`);
  if (res.sms?.sent) parts.push(`SMS sent (${res.sms.provider})`);
  if (parts.length === 0) return 'In-app & Firestore updated.';
  return `In-app updated · ${parts.join(' · ')}`;
};

export const AdminConsoleScreen: React.FC<{ onBackToCustomer: () => void }> = ({
  onBackToCustomer,
}) => {
  const { firebaseUser, isAdmin, products, colors } = useMobileApp();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [orders, setOrders] = useState<AdminOrderRow[]>([]);
  const [dealers, setDealers] = useState<AdminDealerRow[]>([]);
  const [bookings, setBookings] = useState<AdminServiceRow[]>([]);
  const [health, setHealth] = useState<MobileChannelHealth | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [techNameDrafts, setTechNameDrafts] = useState<Record<string, string>>({});
  const [techPhoneDrafts, setTechPhoneDrafts] = useState<Record<string, string>>({});
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastBody, setBroadcastBody] = useState('');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;

    fetchMobileChannelHealth()
      .then((h) => setHealth(h))
      .catch(() => setHealth({ ok: false }));

    const unsubOrders = onSnapshot(
      collection(db, 'orders'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminOrderRow, 'id'>) }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setOrders(list);
      },
      () => setOrders([])
    );

    const unsubDealers = onSnapshot(
      collection(db, 'dealers'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ uid: d.id, ...(d.data() as Omit<AdminDealerRow, 'uid'>) }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setDealers(list);
      },
      () => setDealers([])
    );

    const unsubBookings = onSnapshot(
      collection(db, 'serviceBookings'),
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AdminServiceRow, 'id'>) }))
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setBookings(list);
      },
      () => setBookings([])
    );

    return () => {
      unsubOrders();
      unsubDealers();
      unsubBookings();
    };
  }, [isAdmin]);

  const metrics = useMemo(() => {
    const validOrders = orders.filter((o) => o.orderStatus !== 'cancelled' && o.orderStatus !== 'rejected');
    const revenue = validOrders.reduce((s, o) => s + (o.totalAmount || 0), 0);
    const pendingOrders = orders.filter((o) => o.orderStatus === 'placed').length;
    const pendingDealers = dealers.filter((d) => d.status === 'pending').length;
    const activeServices = bookings.filter(
      (b) => b.status !== 'completed' && b.status !== 'cancelled'
    ).length;
    const lowStock = products.filter((p) => (p.stockQty || 0) <= 5).length;
    return { revenue, pendingOrders, pendingDealers, activeServices, lowStock };
  }, [orders, dealers, bookings, products]);

  if (!firebaseUser || !isAdmin) {
    return (
      <ScreenContainer backgroundColor={colors.card}>
        <AppHeader
          colors={colors}
          title="Admin Console"
          leftSlot={
            <Pressable onPress={onBackToCustomer} hitSlop={10} style={{ padding: 6 }}>
              <ArrowLeft color={colors.textPrimary} size={20} />
            </Pressable>
          }
        />
        <View style={{ flex: 1, backgroundColor: colors.canvas, justifyContent: 'center', padding: SPACING.md }}>
          <EmptyState
            colors={colors}
            icon={<ShieldCheck color={colors.aqua} size={28} />}
            title="Admin access required"
            subtitle="Sign in with the verified administrator account from the Account tab to manage orders, dealers, service visits, and alerts."
            actionLabel="Back to App"
            onAction={onBackToCustomer}
          />
        </View>
      </ScreenContainer>
    );
  }

  const handleOrderStatus = async (
    order: AdminOrderRow,
    nextStatus: AdminOrderRow['orderStatus']
  ) => {
    setBusyId(order.id);
    try {
      const note = trackingDrafts[order.id] ?? order.trackingNote ?? '';
      const res = await adminUpdateOrderStatus({
        orderId: order.id,
        orderNumber: order.orderNumber,
        userId: order.userId,
        customerEmail: order.customerEmail,
        customerPhone: order.shippingAddress?.phone,
        orderStatus: nextStatus,
        trackingNote: note,
      });
      Alert.alert(`Order ${formatOrderStatus(nextStatus)}`, formatDispatchSummary(res));
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Unable to update order');
    } finally {
      setBusyId(null);
    }
  };

  const handleDealerStatus = async (
    dealer: AdminDealerRow,
    status: 'approved' | 'rejected' | 'suspended'
  ) => {
    setBusyId(dealer.uid);
    try {
      const res = await adminUpdateDealerStatus({
        dealerUid: dealer.uid,
        businessName: dealer.businessName,
        dealerEmail: dealer.email,
        dealerPhone: dealer.phone,
        status,
        discountTier: status === 'approved' ? 'Verified Partner' : dealer.discountTier,
      });
      Alert.alert(`Dealer ${formatTitleCase(status)}`, formatDispatchSummary(res));
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Unable to update dealer');
    } finally {
      setBusyId(null);
    }
  };

  const handleServiceStatus = async (
    booking: AdminServiceRow,
    status: AdminServiceRow['status']
  ) => {
    setBusyId(booking.id);
    try {
      const res = await adminUpdateServiceBooking({
        bookingId: booking.id,
        userId: booking.userId,
        productName: booking.productName,
        phone: booking.phone,
        status,
        technicianName: techNameDrafts[booking.id] ?? booking.technicianName,
        technicianPhone: techPhoneDrafts[booking.id] ?? booking.technicianPhone,
      });
      Alert.alert(`Service ${formatTitleCase(status)}`, formatDispatchSummary(res));
    } catch (err) {
      Alert.alert('Update Failed', err instanceof Error ? err.message : 'Unable to update booking');
    } finally {
      setBusyId(null);
    }
  };

  const handleSendBroadcast = async () => {
    if (broadcastTitle.trim().length < 2 || broadcastBody.trim().length < 4) {
      Alert.alert('Missing Details', 'Enter both an alert title and message body.');
      return;
    }
    setSendingBroadcast(true);
    try {
      const res = await adminSendBroadcastNotification({
        title: broadcastTitle,
        body: broadcastBody,
        type: 'promo',
      });
      await scheduleLocalTestNotification(broadcastTitle.trim(), broadcastBody.trim());
      setBroadcastTitle('');
      setBroadcastBody('');
      Alert.alert('Broadcast Sent', formatDispatchSummary(res));
    } catch (err) {
      Alert.alert('Broadcast Failed', err instanceof Error ? err.message : 'Unable to send alert');
    } finally {
      setSendingBroadcast(false);
    }
  };

  return (
    <ScreenContainer backgroundColor={colors.card} avoidKeyboard>
      <AppHeader
        colors={colors}
        title="Admin Console"
        subtitle={`${orders.length} orders · ${dealers.length} dealers · ${bookings.length} visits`}
        leftSlot={
          <Pressable
            onPress={onBackToCustomer}
            hitSlop={10}
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              backgroundColor: colors.surfaceAlt,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <ArrowLeft color={colors.textPrimary} size={18} />
          </Pressable>
        }
      />

      <View
        style={{
          backgroundColor: colors.card,
          paddingHorizontal: SPACING.md,
          paddingBottom: 12,
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
        }}
      >
        <SegmentedControl
          colors={colors}
          options={[
            { value: 'overview', label: 'Overview' },
            { value: 'orders', label: `Orders (${orders.length})` },
            { value: 'dealers', label: `Dealers (${metrics.pendingDealers})` },
            { value: 'service', label: 'Service' },
          ]}
          value={tab}
          onChange={setTab}
        />
      </View>

      <ScrollView
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ padding: SPACING.md, gap: 14, paddingBottom: 32 }}
        keyboardShouldPersistTaps="handled"
      >
        {tab === 'overview' ? (
          <>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SurfaceCard colors={colors} style={{ flex: 1, gap: 6 }}>
                <TrendingUp color={colors.aqua} size={18} />
                <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
                  Gross Revenue
                </Text>
                <Text style={[{ fontSize: 20, fontWeight: '800', color: colors.navy }, TABULAR_NUMS]}>
                  {formatCurrencyInr(metrics.revenue)}
                </Text>
              </SurfaceCard>
              <SurfaceCard colors={colors} style={{ flex: 1, gap: 6 }}>
                <Package color={colors.warning} size={18} />
                <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
                  New Orders
                </Text>
                <Text style={[{ fontSize: 20, fontWeight: '800', color: colors.textPrimary }, TABULAR_NUMS]}>
                  {metrics.pendingOrders}
                </Text>
              </SurfaceCard>
            </View>

            <View style={{ flexDirection: 'row', gap: 10 }}>
              <SurfaceCard colors={colors} style={{ flex: 1, gap: 6 }}>
                <Briefcase color={colors.aqua} size={18} />
                <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
                  Pending Dealers
                </Text>
                <Text style={[{ fontSize: 20, fontWeight: '800', color: colors.textPrimary }, TABULAR_NUMS]}>
                  {metrics.pendingDealers}
                </Text>
              </SurfaceCard>
              <SurfaceCard colors={colors} style={{ flex: 1, gap: 6 }}>
                <Wrench color={colors.success} size={18} />
                <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '600' }}>
                  Open Service
                </Text>
                <Text style={[{ fontSize: 20, fontWeight: '800', color: colors.textPrimary }, TABULAR_NUMS]}>
                  {metrics.activeServices}
                </Text>
              </SurfaceCard>
            </View>

            <SurfaceCard colors={colors} style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <ShieldCheck color={colors.aqua} size={18} />
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                  Live Channel Connections
                </Text>
              </View>
              {[
                {
                  label: 'Razorpay Checkout',
                  value: health?.razorpayConfigured
                    ? health.razorpayMode === 'razorpay_live'
                      ? 'Live Mode'
                      : 'Test Mode Active'
                    : 'Not Verified',
                  ok: Boolean(health?.razorpayConfigured),
                  Icon: ClipboardList,
                },
                {
                  label: 'Email Notifications',
                  value: health?.emailConfigured
                    ? `Active (${health.emailProvider})`
                    : 'In-app fallback only',
                  ok: Boolean(health?.emailConfigured),
                  Icon: Mail,
                },
                {
                  label: 'SMS Notifications',
                  value: health?.smsConfigured
                    ? `Active (${health.smsProvider})`
                    : 'In-app fallback only',
                  ok: Boolean(health?.smsConfigured),
                  Icon: Smartphone,
                },
                {
                  label: 'Catalog Inventory',
                  value: `${products.length} published · ${metrics.lowStock} low stock`,
                  ok: metrics.lowStock === 0,
                  Icon: Package,
                },
              ].map(({ label, value, ok, Icon }) => (
                <View
                  key={label}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    paddingVertical: 8,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    borderColor: colors.border,
                  }}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <Icon color={colors.aqua} size={16} />
                    <Text style={{ fontSize: 13.5, fontWeight: '600', color: colors.textPrimary }}>
                      {label}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontSize: 12,
                      fontWeight: '700',
                      color: ok ? colors.success : colors.textMuted,
                    }}
                  >
                    {value}
                  </Text>
                </View>
              ))}
            </SurfaceCard>

            <SurfaceCard colors={colors} style={{ gap: 12 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Bell color={colors.aqua} size={18} />
                <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                  Broadcast Alert to All Users
                </Text>
              </View>
              <InputField
                colors={colors}
                label="Alert Title"
                value={broadcastTitle}
                onChangeText={setBroadcastTitle}
                placeholder="e.g. Monsoon RO Filter Checkup Offer"
              />
              <InputField
                colors={colors}
                label="Message"
                value={broadcastBody}
                onChangeText={setBroadcastBody}
                placeholder="Write a concise notification for customers and dealers"
                multiline
              />
              <AppButton
                colors={colors}
                label="Send Broadcast Notification"
                loading={sendingBroadcast}
                icon={<Send color={colors.isDark ? '#051324' : '#FFFFFF'} size={16} />}
                onPress={handleSendBroadcast}
              />
            </SurfaceCard>
          </>
        ) : null}

        {tab === 'orders' ? (
          orders.length === 0 ? (
            <EmptyState
              colors={colors}
              icon={<Package color={colors.aqua} size={28} />}
              title="No orders yet"
              subtitle="Customer and dealer orders will stream here in real time from Firestore."
            />
          ) : (
            orders.map((order) => (
              <SurfaceCard key={order.id} colors={colors} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={[{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }, TABULAR_NUMS]}>
                      {order.orderNumber}
                    </Text>
                    <Text style={{ fontSize: 12, color: colors.textMuted, marginTop: 2 }}>
                      {formatTitleCase(order.orderType)} · {order.shippingAddress?.fullName || order.customerEmail || 'Customer'}
                    </Text>
                  </View>
                  <Text style={[{ fontSize: 15, fontWeight: '800', color: colors.navy }, TABULAR_NUMS]}>
                    {formatCurrencyInr(order.totalAmount)}
                  </Text>
                </View>

                <OrderProgressTrack colors={colors} status={order.orderStatus} />

                <InputField
                  colors={colors}
                  label="Tracking Note"
                  value={trackingDrafts[order.id] ?? order.trackingNote ?? ''}
                  onChangeText={(txt) =>
                    setTrackingDrafts((prev) => ({ ...prev, [order.id]: txt }))
                  }
                  placeholder="Optional courier / ETA note"
                />

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {(['approved', 'shipped', 'delivered', 'cancelled'] as const).map((status) => (
                    <AppButton
                      key={status}
                      colors={colors}
                      label={formatOrderStatus(status)}
                      variant={
                        order.orderStatus === status
                          ? 'primary'
                          : status === 'cancelled'
                          ? 'dangerSoft'
                          : 'secondary'
                      }
                      compact
                      loading={busyId === order.id && order.orderStatus !== status}
                      disabled={busyId === order.id}
                      onPress={() => handleOrderStatus(order, status)}
                      style={{ minWidth: 88 }}
                    />
                  ))}
                </View>
              </SurfaceCard>
            ))
          )
        ) : null}

        {tab === 'dealers' ? (
          dealers.length === 0 ? (
            <EmptyState
              colors={colors}
              icon={<Briefcase color={colors.aqua} size={28} />}
              title="No dealer applications"
              subtitle="B2B partner requests submitted from web or mobile will appear here."
            />
          ) : (
            dealers.map((dealer) => (
              <SurfaceCard key={dealer.uid} colors={colors} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <Text style={{ fontSize: 15.5, fontWeight: '800', color: colors.textPrimary, flex: 1 }}>
                    {dealer.businessName}
                  </Text>
                  <View
                    style={{
                      paddingHorizontal: 10,
                      paddingVertical: 4,
                      borderRadius: RADIUS.pill,
                      backgroundColor:
                        dealer.status === 'approved'
                          ? colors.successSoft
                          : dealer.status === 'pending'
                          ? colors.aquaSoft
                          : colors.dangerSoft,
                    }}
                  >
                    <Text
                      style={{
                        fontSize: 11,
                        fontWeight: '700',
                        color:
                          dealer.status === 'approved'
                            ? colors.success
                            : dealer.status === 'pending'
                            ? colors.aqua
                            : colors.danger,
                      }}
                    >
                      {formatTitleCase(dealer.status)}
                    </Text>
                  </View>
                </View>
                <Text style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 }}>
                  GSTIN: {dealer.gstNumber} · {dealer.contactPerson} · {dealer.phone}
                  {'\n'}
                  {dealer.email}
                  {'\n'}
                  {dealer.businessAddress}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <AppButton
                    colors={colors}
                    label="Approve"
                    compact
                    loading={busyId === dealer.uid}
                    disabled={dealer.status === 'approved' || busyId === dealer.uid}
                    icon={<CheckCircle2 color={colors.isDark ? '#051324' : '#FFFFFF'} size={15} />}
                    onPress={() => handleDealerStatus(dealer, 'approved')}
                    style={{ flex: 1 }}
                  />
                  <AppButton
                    colors={colors}
                    label="Reject"
                    variant="dangerSoft"
                    compact
                    disabled={dealer.status === 'rejected' || busyId === dealer.uid}
                    icon={<XCircle color={colors.danger} size={15} />}
                    onPress={() => handleDealerStatus(dealer, 'rejected')}
                    style={{ flex: 1 }}
                  />
                </View>
              </SurfaceCard>
            ))
          )
        ) : null}

        {tab === 'service' ? (
          bookings.length === 0 ? (
            <EmptyState
              colors={colors}
              icon={<Wrench color={colors.aqua} size={28} />}
              title="No service bookings"
              subtitle="Installation, maintenance, and filter replacement visits appear here."
            />
          ) : (
            bookings.map((booking) => (
              <SurfaceCard key={booking.id} colors={colors} style={{ gap: 10 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 12, fontWeight: '700', color: colors.aqua }}>
                      {formatTitleCase(booking.serviceType.replace('_', ' '))}
                    </Text>
                    <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary, marginTop: 1 }}>
                      {booking.productName}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 11.5, fontWeight: '700', color: colors.textMuted }}>
                    {formatTitleCase(booking.status.replace('_', ' '))}
                  </Text>
                </View>
                <Text style={{ fontSize: 12.5, color: colors.textSecondary, lineHeight: 18 }}>
                  {booking.customerName} · {booking.phone}
                  {'\n'}
                  {booking.preferredDate}
                  {booking.preferredSlot ? ` · ${booking.preferredSlot}` : ''}
                  {'\n'}
                  {booking.address}
                </Text>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <InputField
                    colors={colors}
                    label="Technician"
                    value={techNameDrafts[booking.id] ?? booking.technicianName ?? ''}
                    onChangeText={(txt) =>
                      setTechNameDrafts((prev) => ({ ...prev, [booking.id]: txt }))
                    }
                    placeholder="Name"
                    containerStyle={{ flex: 1 }}
                  />
                  <InputField
                    colors={colors}
                    label="Phone"
                    value={techPhoneDrafts[booking.id] ?? booking.technicianPhone ?? ''}
                    onChangeText={(txt) =>
                      setTechPhoneDrafts((prev) => ({ ...prev, [booking.id]: txt }))
                    }
                    placeholder="+91..."
                    keyboardType="phone-pad"
                    containerStyle={{ flex: 1 }}
                  />
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                  {(['assigned', 'in_progress', 'completed', 'cancelled'] as const).map((status) => (
                    <AppButton
                      key={status}
                      colors={colors}
                      label={formatTitleCase(status.replace('_', ' '))}
                      variant={
                        booking.status === status
                          ? 'primary'
                          : status === 'cancelled'
                          ? 'dangerSoft'
                          : 'secondary'
                      }
                      compact
                      disabled={busyId === booking.id}
                      onPress={() => handleServiceStatus(booking, status)}
                      style={{ minWidth: 92 }}
                    />
                  ))}
                </View>
              </SurfaceCard>
            ))
          )
        ) : null}
      </ScrollView>
    </ScreenContainer>
  );
};
