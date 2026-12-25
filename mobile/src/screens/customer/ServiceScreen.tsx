import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { WebView } from 'react-native-webview';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  Calendar,
  CheckCircle2,
  ChevronDown,
  Clock,
  Filter,
  MapPin,
  Navigation,
  Search,
  Settings,
  ShieldCheck,
  Wrench,
  X,
  Zap,
} from 'lucide-react-native';
import {
  AppButton,
  AppHeader,
  InputField,
  ScreenContainer,
  SectionHeader,
  SurfaceCard,
} from '../../components/MobileUI';
import { useMobileApp } from '../../context/MobileAppContext';
import { db, submitMobileServiceBooking } from '../../services/firebase';
import {
  RADIUS,
  SPACING,
  TABULAR_NUMS,
  formatServiceType,
  formatTitleCase,
  getTomorrowIsoDate,
} from '../../theme/tokens';

type ServiceTypeKey = 'installation' | 'maintenance' | 'repair' | 'filter_replacement';

interface ServiceBookingRecord {
  id: string;
  customerName?: string;
  phone?: string;
  serviceType: string;
  productName: string;
  preferredDate: string;
  preferredSlot?: string;
  address?: string;
  latitude?: number;
  longitude?: number;
  notes?: string;
  status: string;
}

const SERVICE_TYPES: Array<{
  key: ServiceTypeKey;
  label: string;
  Icon: React.ComponentType<{ color?: string; size?: number }>;
}> = [
  { key: 'installation', label: 'Installation', Icon: Zap },
  { key: 'maintenance', label: 'Maintenance', Icon: Settings },
  { key: 'repair', label: 'Repair', Icon: Wrench },
  { key: 'filter_replacement', label: 'Filter Swap', Icon: Filter },
];

const TIME_SLOTS = [
  '09:00 AM - 12:00 PM',
  '12:00 PM - 03:00 PM',
  '03:00 PM - 06:00 PM',
  '06:00 PM - 08:00 PM',
];

export const ServiceMapScreen: React.FC = () => {
  const { firebaseUser, userProfile, products, colors } = useMobileApp();
  const [coords, setCoords] = useState({ lat: 12.9716, lng: 77.5946 });
  const [searchQuery, setSearchQuery] = useState('');
  const [searchingMap, setSearchingMap] = useState(false);
  const [locating, setLocating] = useState(false);
  const [serviceType, setServiceType] = useState<ServiceTypeKey>('installation');
  const [customerName, setCustomerName] = useState(userProfile?.displayName || '');
  const [phone, setPhone] = useState(userProfile?.phone || '');
  const [productName, setProductName] = useState('AquaPure Horizon Pro 8-Stage RO+UV+Alkaline');
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [preferredDate, setPreferredDate] = useState(getTomorrowIsoDate());
  const [preferredSlot, setPreferredSlot] = useState(TIME_SLOTS[0]);
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastBooking, setLastBooking] = useState<ServiceBookingRecord | null>(null);
  const [bookings, setBookings] = useState<ServiceBookingRecord[]>([]);

  useEffect(() => {
    if (userProfile?.displayName && !customerName.trim()) {
      setCustomerName(userProfile.displayName);
    }
  }, [userProfile?.displayName, customerName]);

  useEffect(() => {
    if (!firebaseUser) {
      setBookings([]);
      return;
    }
    const q = query(collection(db, 'serviceBookings'), where('userId', '==', firebaseUser.uid));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ ...(d.data() as ServiceBookingRecord), id: (d.data() as any).id || d.id }))
          .sort((a: any, b: any) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setBookings(list);
      },
      () => setBookings([])
    );
  }, [firebaseUser]);

  const reverseFillMobileAddress = async (lat: number, lng: number) => {
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&accept-language=en&lat=${encodeURIComponent(
          lat
        )}&lon=${encodeURIComponent(lng)}`
      );
      if (res.ok) {
        const data = (await res.json()) as { display_name?: string };
        if (data.display_name) {
          setAddress(data.display_name.slice(0, 220));
        }
      }
    } catch {
      // Optional lookup
    }
  };

  const handleSearchMap = async () => {
    const q = searchQuery.trim();
    if (!q) return;
    setSearchingMap(true);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=1&accept-language=en&q=${encodeURIComponent(q)}`
      );
      if (res.ok) {
        const results = (await res.json()) as Array<{ lat: string; lon: string; display_name?: string }>;
        if (results.length > 0) {
          const lat = parseFloat(results[0].lat);
          const lng = parseFloat(results[0].lon);
          if (Number.isFinite(lat) && Number.isFinite(lng)) {
            setCoords({ lat, lng });
            if (results[0].display_name) setAddress(results[0].display_name.slice(0, 220));
            return;
          }
        }
      }
      Alert.alert('Location Not Found', 'Try searching with a street name, area, or city.');
    } catch {
      Alert.alert('Search Failed', 'Unable to reach OpenStreetMap search right now.');
    } finally {
      setSearchingMap(false);
    }
  };

  const useCurrentLocation = async () => {
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Location Denied', 'Tap directly on the map to place your service pin.');
        return;
      }
      const loc = await Location.getCurrentPositionAsync({});
      const lat = loc.coords.latitude;
      const lng = loc.coords.longitude;
      setCoords({ lat, lng });
      await reverseFillMobileAddress(lat, lng);
    } catch {
      Alert.alert('GPS Error', 'Could not read current location. Tap on the map instead.');
    } finally {
      setLocating(false);
    }
  };

  const handleBookService = async () => {
    if (!firebaseUser || !firebaseUser.emailVerified) {
      Alert.alert('Verified Sign-In Required', 'Please sign in and verify your email in Account tab before booking.');
      return;
    }
    const cleanName = customerName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();
    if (cleanName.length < 2 || cleanPhone.length < 7 || !productName.trim() || cleanAddress.length < 5) {
      Alert.alert('Missing Details', 'Please complete Name, Phone, Purifier Model, and Service Address.');
      return;
    }
    setSubmitting(true);
    try {
      const id = await submitMobileServiceBooking({
        customerName: cleanName,
        phone: cleanPhone,
        serviceType,
        productName: productName.trim(),
        preferredDate: preferredDate.trim() || getTomorrowIsoDate(),
        preferredSlot,
        address: cleanAddress,
        latitude: coords.lat,
        longitude: coords.lng,
        notes: notes.trim() || undefined,
      });
      setLastBooking({
        id,
        customerName: cleanName,
        phone: cleanPhone,
        serviceType,
        productName: productName.trim(),
        preferredDate: preferredDate.trim() || getTomorrowIsoDate(),
        preferredSlot,
        address: cleanAddress,
        latitude: coords.lat,
        longitude: coords.lng,
        notes: notes.trim() || undefined,
        status: 'requested',
      });
      setNotes('');
    } catch (err) {
      Alert.alert('Booking Failed', err instanceof Error ? err.message : 'Unable to submit booking');
    } finally {
      setSubmitting(false);
    }
  };

  const osmHtml = `
    <!DOCTYPE html><html><head>
    <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0">
    <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"/>
    <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
    <style>html,body,#map{margin:0;padding:0;width:100%;height:100%;background:#E8EEF5;}</style></head>
    <body><div id="map"></div><script>
      const map = L.map('map', { zoomControl: true }).setView([${coords.lat}, ${coords.lng}], 14);
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
      const marker = L.marker([${coords.lat}, ${coords.lng}]).addTo(map);
      map.on('click', (e) => {
        marker.setLatLng(e.latlng);
        window.ReactNativeWebView.postMessage(JSON.stringify(e.latlng));
      });
    </script></body></html>
  `;

  return (
    <ScreenContainer backgroundColor={colors.card} forTab avoidKeyboard>
      <AppHeader
        colors={colors}
        title="Service Desk"
        subtitle="Book certified technician visits"
        right={
          <Pressable
            onPress={useCurrentLocation}
            disabled={locating}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 5,
              backgroundColor: colors.aquaSoft,
              paddingHorizontal: 12,
              minHeight: 38,
              borderRadius: RADIUS.pill,
            }}
          >
            <Navigation color={colors.aqua} size={14} />
            <Text style={{ color: colors.aqua, fontWeight: '700', fontSize: 12 }}>
              {locating ? 'Locating...' : 'Use GPS'}
            </Text>
          </Pressable>
        }
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1, backgroundColor: colors.canvas }}
        contentContainerStyle={{ padding: SPACING.md, gap: 16, paddingBottom: 32 }}
      >
        {/* Service Guarantee Strip */}
        <View
          style={{
            flexDirection: 'row',
            backgroundColor: colors.card,
            borderRadius: RADIUS.md,
            borderWidth: 1,
            borderColor: colors.border,
            paddingVertical: 11,
            paddingHorizontal: 8,
          }}
        >
          {[
            { Icon: ShieldCheck, label: 'Verified Techs' },
            { Icon: Clock, label: 'Same-Day Slots' },
            { Icon: CheckCircle2, label: '90-Day Warranty' },
          ].map(({ Icon, label }, idx) => (
            <View
              key={label}
              style={{
                flex: 1,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
                borderLeftWidth: idx > 0 ? 1 : 0,
                borderLeftColor: colors.border,
              }}
            >
              <Icon color={colors.aqua} size={14} />
              <Text numberOfLines={1} style={{ fontSize: 10.5, fontWeight: '700', color: colors.textSecondary }}>
                {label}
              </Text>
            </View>
          ))}
        </View>

        {lastBooking ? (
          <SurfaceCard colors={colors} elevated style={{ gap: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 22,
                  backgroundColor: colors.successSoft,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <CheckCircle2 color={colors.success} size={24} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: '800', color: colors.textPrimary }}>
                  Service Booking Confirmed
                </Text>
                <Text style={[{ fontSize: 12, color: colors.textMuted }, TABULAR_NUMS]}>
                  Booking ID: {lastBooking.id}
                </Text>
              </View>
            </View>

            <View
              style={{
                borderTopWidth: StyleSheet.hairlineWidth,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderColor: colors.border,
                paddingVertical: 10,
                gap: 8,
              }}
            >
              {[
                { label: 'Service Type', value: formatServiceType(lastBooking.serviceType) },
                { label: 'Status', value: formatTitleCase(lastBooking.status) },
                { label: 'Purifier Model', value: lastBooking.productName },
                { label: 'Contact', value: `${lastBooking.customerName} · ${lastBooking.phone}` },
                {
                  label: 'Schedule',
                  value: `${lastBooking.preferredDate}${lastBooking.preferredSlot ? ` · ${lastBooking.preferredSlot}` : ''}`,
                },
                { label: 'Address', value: lastBooking.address || '—' },
                ...(typeof lastBooking.latitude === 'number' && typeof lastBooking.longitude === 'number'
                  ? [
                      {
                        label: 'Map Pin',
                        value: `${lastBooking.latitude.toFixed(4)}, ${lastBooking.longitude.toFixed(4)}`,
                      },
                    ]
                  : []),
                ...(lastBooking.notes ? [{ label: 'Notes', value: lastBooking.notes }] : []),
              ].map((row) => (
                <View key={row.label} style={{ flexDirection: 'row', gap: 10 }}>
                  <Text style={{ width: 92, fontSize: 12.5, color: colors.textMuted }}>
                    {row.label}
                  </Text>
                  <Text
                    style={[
                      { flex: 1, fontSize: 13, fontWeight: '600', color: colors.textPrimary },
                      TABULAR_NUMS,
                    ]}
                  >
                    {row.value}
                  </Text>
                </View>
              ))}
            </View>

            <AppButton
              colors={colors}
              label="Book Another Service"
              onPress={() => setLastBooking(null)}
            />
          </SurfaceCard>
        ) : (
          <>
            {/* Interactive Map Card with Search */}
            <SurfaceCard colors={colors} style={{ padding: 0, overflow: 'hidden' }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 8,
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                  borderColor: colors.border,
                }}
              >
                <Search color={colors.textMuted} size={16} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  onSubmitEditing={handleSearchMap}
                  placeholder="Search area, street, or city..."
                  placeholderTextColor={colors.textMuted}
                  returnKeyType="search"
                  style={{ flex: 1, fontSize: 13.5, color: colors.textPrimary, paddingVertical: 4 }}
                />
                <Pressable
                  onPress={handleSearchMap}
                  disabled={searchingMap}
                  style={{
                    backgroundColor: colors.aqua,
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: RADIUS.sm,
                  }}
                >
                  <Text
                    style={{
                      color: colors.isDark ? '#051324' : '#FFFFFF',
                      fontSize: 12,
                      fontWeight: '700',
                    }}
                  >
                    {searchingMap ? '...' : 'Find'}
                  </Text>
                </Pressable>
              </View>

              <View style={{ height: 224 }}>
                <WebView
                  key={`${coords.lat.toFixed(4)}_${coords.lng.toFixed(4)}`}
                  originWhitelist={['*']}
                  nestedScrollEnabled
                  applicationNameForUserAgent="AquaPureAndroid/1.0"
                  source={{ html: osmHtml }}
                  onMessage={(e) => {
                    try {
                      const parsed = JSON.parse(e.nativeEvent.data);
                      if (typeof parsed.lat === 'number' && typeof parsed.lng === 'number') {
                        setCoords({ lat: parsed.lat, lng: parsed.lng });
                        void reverseFillMobileAddress(parsed.lat, parsed.lng);
                      }
                    } catch {
                      // ignore malformed
                    }
                  }}
                />
              </View>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                  paddingHorizontal: 12,
                  paddingVertical: 9,
                  backgroundColor: colors.surfaceAlt,
                }}
              >
                <MapPin color={colors.aqua} size={14} />
                <Text
                  numberOfLines={1}
                  style={[{ fontSize: 12, color: colors.textSecondary, flex: 1 }, TABULAR_NUMS]}
                >
                  Pin: {coords.lat.toFixed(4)}, {coords.lng.toFixed(4)} · Tap map to refine
                </Text>
              </View>
            </SurfaceCard>

            {/* Booking Form Card */}
            <SurfaceCard colors={colors} style={{ gap: 14 }}>
              <Text style={{ fontSize: 16, fontWeight: '800', color: colors.textPrimary }}>
                Visit Details
              </Text>

              {/* 2x2 Service Type Grid */}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
                {SERVICE_TYPES.map(({ key, label, Icon }) => {
                  const active = serviceType === key;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => setServiceType(key)}
                      style={{
                        width: '48%',
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                        paddingHorizontal: 12,
                        minHeight: 48,
                        borderRadius: RADIUS.md,
                        backgroundColor: active ? colors.aquaSoft : colors.surfaceAlt,
                        borderWidth: 1.5,
                        borderColor: active ? colors.aqua : colors.border,
                      }}
                    >
                      <Icon color={active ? colors.aqua : colors.textSecondary} size={17} />
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 13,
                          fontWeight: active ? '700' : '600',
                          color: active ? colors.aqua : colors.textPrimary,
                        }}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <InputField
                colors={colors}
                label="Customer Name"
                value={customerName}
                onChangeText={setCustomerName}
                placeholder="Full name"
              />
              <InputField
                colors={colors}
                label="Contact Phone"
                value={phone}
                onChangeText={setPhone}
                placeholder="10-digit phone number"
                keyboardType="phone-pad"
              />
              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                  Purifier Model
                </Text>
                <Pressable
                  onPress={() => setModelPickerOpen(true)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    backgroundColor: colors.surfaceAlt,
                    borderWidth: 1.5,
                    borderColor: colors.border,
                    borderRadius: RADIUS.md,
                    paddingHorizontal: 13,
                    minHeight: 48,
                    gap: 8,
                  }}
                >
                  <Text numberOfLines={1} style={{ flex: 1, fontSize: 14, color: colors.textPrimary }}>
                    {productName || 'Choose purifier model'}
                  </Text>
                  <ChevronDown color={colors.textMuted} size={18} />
                </Pressable>
              </View>
              <InputField
                colors={colors}
                label="Preferred Date (YYYY-MM-DD)"
                value={preferredDate}
                onChangeText={setPreferredDate}
                placeholder="2026-12-25"
                leftIcon={<Calendar color={colors.textMuted} size={16} />}
              />

              <View style={{ gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: '600', color: colors.textSecondary }}>
                  Time Slot
                </Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {TIME_SLOTS.map((slot) => {
                    const active = preferredSlot === slot;
                    return (
                      <Pressable
                        key={slot}
                        onPress={() => setPreferredSlot(slot)}
                        style={{
                          paddingHorizontal: 13,
                          minHeight: 38,
                          borderRadius: RADIUS.pill,
                          backgroundColor: active ? colors.navy : colors.surfaceAlt,
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <Text
                          style={[
                            {
                              fontSize: 12,
                              fontWeight: '600',
                              color: active
                                ? colors.isDark
                                  ? '#051324'
                                  : '#FFFFFF'
                                : colors.textSecondary,
                            },
                            TABULAR_NUMS,
                          ]}
                        >
                          {slot}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>
              </View>

              <InputField
                colors={colors}
                label="Service Address"
                value={address}
                onChangeText={setAddress}
                placeholder="Complete address or tap the map above"
                multiline
              />
              <InputField
                colors={colors}
                label="Notes (Optional)"
                value={notes}
                onChangeText={setNotes}
                placeholder="Gate code, water source, or issue description"
                multiline
              />

              <AppButton
                colors={colors}
                label="Confirm Service Booking"
                loading={submitting}
                onPress={handleBookService}
                style={{ marginTop: 4 }}
              />
            </SurfaceCard>
          </>
        )}

        {/* Service History */}
        {bookings.length > 0 ? (
          <View style={{ gap: 12, marginTop: 4 }}>
            <SectionHeader
              colors={colors}
              title="Service History"
              subtitle={`${bookings.length} request${bookings.length === 1 ? '' : 's'}`}
            />
            {bookings.map((b) => (
              <SurfaceCard key={b.id} colors={colors} style={{ gap: 8 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.aqua }}>
                    {formatServiceType(b.serviceType)}
                  </Text>
                  <Text style={{ fontSize: 12, fontWeight: '700', color: colors.success }}>
                    {formatTitleCase(b.status)}
                  </Text>
                </View>
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.textPrimary }}>
                  {b.productName}
                </Text>
                <Text style={[{ fontSize: 12.5, color: colors.textSecondary }, TABULAR_NUMS]}>
                  {b.preferredDate}
                  {b.preferredSlot ? ` · ${b.preferredSlot}` : ''}
                </Text>
                {b.customerName || b.phone ? (
                  <Text style={[{ fontSize: 12.5, color: colors.textSecondary }, TABULAR_NUMS]}>
                    {[b.customerName, b.phone].filter(Boolean).join(' · ')}
                  </Text>
                ) : null}
                {b.address ? (
                  <Text style={{ fontSize: 12.5, color: colors.textMuted, lineHeight: 18 }}>
                    {b.address}
                  </Text>
                ) : null}
                {typeof b.latitude === 'number' && typeof b.longitude === 'number' ? (
                  <Text style={[{ fontSize: 11.5, color: colors.textMuted }, TABULAR_NUMS]}>
                    GPS: {b.latitude.toFixed(4)}, {b.longitude.toFixed(4)}
                  </Text>
                ) : null}
                {b.notes ? (
                  <Text style={{ fontSize: 12, color: colors.textSecondary, fontStyle: 'italic' }}>
                    Note: {b.notes}
                  </Text>
                ) : null}
                <Text style={[{ fontSize: 11, color: colors.textMuted }, TABULAR_NUMS]}>
                  ID: {b.id}
                </Text>
              </SurfaceCard>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {/* Purifier Model Picker Modal */}
      <Modal
        visible={modelPickerOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setModelPickerOpen(false)}
      >
        <SafeAreaProvider>
          <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
            <View
              style={{
                backgroundColor: colors.card,
                borderTopLeftRadius: RADIUS.xl,
                borderTopRightRadius: RADIUS.xl,
                maxHeight: '72%',
                paddingBottom: 24,
              }}
            >
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingHorizontal: SPACING.md,
                  paddingVertical: 14,
                  borderBottomWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Text style={{ fontSize: 16, fontWeight: '800', color: colors.textPrimary }}>
                  Select Purifier Model
                </Text>
                <Pressable onPress={() => setModelPickerOpen(false)} hitSlop={8}>
                  <X color={colors.textSecondary} size={20} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={{ padding: SPACING.md, gap: 6 }}>
                {products.map((p) => {
                  const selected = productName === p.name;
                  return (
                    <Pressable
                      key={p.id}
                      onPress={() => {
                        setProductName(p.name);
                        setModelPickerOpen(false);
                      }}
                      style={{
                        paddingHorizontal: 13,
                        paddingVertical: 12,
                        borderRadius: RADIUS.md,
                        backgroundColor: selected ? colors.aquaSoft : colors.surfaceAlt,
                        borderWidth: 1,
                        borderColor: selected ? colors.aqua : 'transparent',
                      }}
                    >
                      <Text
                        numberOfLines={1}
                        style={{
                          fontSize: 13.5,
                          fontWeight: selected ? '700' : '600',
                          color: selected ? colors.aqua : colors.textPrimary,
                        }}
                      >
                        {p.name}
                      </Text>
                      <Text style={{ fontSize: 11.5, color: colors.textMuted, marginTop: 2 }}>
                        {p.sku} · {p.categoryName}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </View>
        </SafeAreaProvider>
      </Modal>
    </ScreenContainer>
  );
};
