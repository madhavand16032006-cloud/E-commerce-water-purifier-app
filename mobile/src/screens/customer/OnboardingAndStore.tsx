import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import {
  ArrowRight,
  Briefcase,
  Building2,
  CheckCircle2,
  CupSoda,
  Droplets,
  Filter,
  Gauge,
  Heart,
  Minus,
  Moon,
  Plus,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Sun,
  Truck,
  Wrench,
  X,
  Zap,
  ZoomIn,
} from 'lucide-react-native';
import {
  AppButton,
  AppHeader,
  EmptyState,
  ProductVisualFrame,
  RatingStars,
  ScreenContainer,
  SectionHeader,
  SurfaceCard,
} from '../../components/MobileUI';
import { useMobileApp } from '../../context/MobileAppContext';
import {
  BUNDLED_IMAGES,
  resolveMobileProductGallery,
  type MobileProduct,
} from '../../data/catalog';
import { db, submitMobileReview } from '../../services/firebase';
import {
  RADIUS,
  SPACING,
  TABULAR_NUMS,
  cardShadow,
  formatCurrencyInr,
} from '../../theme/tokens';

export type { MobileProduct };

type SortMode = 'default' | 'featured' | 'bestseller' | 'price_asc' | 'price_desc' | 'rating';

const CATEGORY_ICONS: Array<{
  id: string;
  label: string;
  Icon: React.ComponentType<{ color?: string; size?: number }>;
}> = [
  { id: 'cat_ro_purifiers', label: 'RO Systems', Icon: Droplets },
  { id: 'cat_uv_uf_purifiers', label: 'UV & UF', Icon: Sun },
  { id: 'cat_commercial_ro', label: 'Commercial', Icon: Building2 },
  { id: 'cat_water_dispensers', label: 'Dispensers', Icon: CupSoda },
  { id: 'cat_membranes_filters', label: 'Filters', Icon: Filter },
  { id: 'cat_booster_pumps', label: 'Pumps', Icon: Zap },
  { id: 'cat_valves_fittings', label: 'Valves', Icon: Wrench },
  { id: 'cat_testing_accessories', label: 'TDS Tools', Icon: Gauge },
];

/* ============================================================================
   ONBOARDING SCREEN — Flagship Editorial Full-Bleed Hero
   ============================================================================ */

export const OnboardingScreen: React.FC<{
  onContinueCustomer: () => void;
  onContinueDealer: () => void;
}> = ({ onContinueCustomer, onContinueDealer }) => {
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const heroHeight = Math.round(height * 0.54);

  return (
    <View style={{ flex: 1, backgroundColor: '#071529' }}>
      <View style={{ height: heroHeight, width: '100%', overflow: 'hidden' }}>
        <Image
          source={BUNDLED_IMAGES.heroKitchen}
          style={{ width: '100%', height: '100%' }}
          resizeMode="cover"
        />
        <Svg
          height="100%"
          width="100%"
          style={StyleSheet.absoluteFillObject}
          pointerEvents="none"
        >
          <Defs>
            <LinearGradient id="heroScrim" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor="#071529" stopOpacity="0.52" />
              <Stop offset="0.45" stopColor="#071529" stopOpacity="0.1" />
              <Stop offset="1" stopColor="#071529" stopOpacity="1" />
            </LinearGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroScrim)" />
        </Svg>

        <View
          style={{
            position: 'absolute',
            top: Math.max(insets.top, 28) + 12,
            left: SPACING.lg,
            right: SPACING.lg,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 9 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                backgroundColor: '#0066E6',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Droplets color="#FFFFFF" size={20} />
            </View>
            <Text
              style={{
                color: '#FFFFFF',
                fontSize: 20,
                fontWeight: '800',
                letterSpacing: -0.3,
              }}
            >
              AquaPure
            </Text>
          </View>
        </View>
      </View>

      <View
        style={{
          flex: 1,
          paddingHorizontal: SPACING.lg,
          paddingBottom: Math.max(insets.bottom, 18) + 12,
          justifyContent: 'space-between',
        }}
      >
        <View style={{ gap: 12 }}>
          <Text
            style={{
              color: '#FFFFFF',
              fontSize: 30,
              fontWeight: '800',
              lineHeight: 36,
              letterSpacing: -0.6,
            }}
          >
            Pure water systems, delivered & serviced at your door
          </Text>
          <Text style={{ color: '#B6C7DC', fontSize: 14.5, lineHeight: 21 }}>
            RO, UV-C, dispensers, and OEM cartridges with live technician booking and Razorpay checkout.
          </Text>

          <View
            style={{
              flexDirection: 'row',
              marginTop: 6,
              paddingVertical: 12,
              borderTopWidth: 1,
              borderBottomWidth: 1,
              borderColor: 'rgba(255,255,255,0.1)',
              justifyContent: 'space-between',
            }}
          >
            {[
              { value: '52+', label: 'Models' },
              { value: '3 Yr', label: 'Warranty' },
              { value: '24 hr', label: 'Service' },
            ].map((stat) => (
              <View key={stat.label} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
                <Text style={[{ color: '#FFFFFF', fontSize: 18, fontWeight: '800' }, TABULAR_NUMS]}>
                  {stat.value}
                </Text>
                <Text style={{ color: '#93B4DC', fontSize: 11.5, fontWeight: '500' }}>
                  {stat.label}
                </Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ gap: 12 }}>
          <Pressable
            onPress={onContinueCustomer}
            style={({ pressed }) => ({
              height: 54,
              borderRadius: RADIUS.lg,
              backgroundColor: '#0066E6',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              transform: [{ scale: pressed ? 0.985 : 1 }],
              opacity: pressed ? 0.94 : 1,
            })}
          >
            <Text style={{ color: '#FFFFFF', fontSize: 16, fontWeight: '700' }}>
              Explore Store
            </Text>
            <ArrowRight color="#FFFFFF" size={18} strokeWidth={2.5} />
          </Pressable>

          <Pressable
            onPress={onContinueDealer}
            style={({ pressed }) => ({
              height: 50,
              borderRadius: RADIUS.lg,
              backgroundColor: 'rgba(255,255,255,0.08)',
              borderWidth: 1,
              borderColor: 'rgba(127,178,240,0.34)',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: pressed ? 0.8 : 1,
            })}
          >
            <Briefcase color="#A5CCFA" size={17} />
            <Text style={{ color: '#E2EEFF', fontSize: 14, fontWeight: '600' }}>
              Dealer Wholesale Login
            </Text>
          </Pressable>
        </View>
      </View>
    </View>
  );
};

/* ============================================================================
   CUSTOMER STOREFRONT — Native Commerce Layout
   ============================================================================ */

export const CustomerHomeScreen: React.FC<{ onGoToCart: () => void }> = ({ onGoToCart }) => {
  const { width } = useWindowDimensions();
  const {
    products,
    categories,
    banners,
    wishlistIds,
    toggleWishlist,
    catalogLoading,
    addToCustomerCart,
    updateCustomerCartQty,
    customerCart,
    colors,
    darkMode,
    toggleDarkMode,
  } = useMobileApp();

  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [activeProduct, setActiveProduct] = useState<MobileProduct | null>(null);
  const [detailPhotoIdx, setDetailPhotoIdx] = useState(0);
  const [detailQty, setDetailQty] = useState(1);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [lightboxZoomed, setLightboxZoomed] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [reviews, setReviews] = useState<
    Array<{ id: string; userName: string; rating: number; comment: string; createdAt?: { seconds?: number } }>
  >([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const gridGap = 12;
  const gridCardWidth = Math.floor((width - SPACING.md * 2 - gridGap) / 2);

  useEffect(() => {
    return () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    };
  }, []);

  useEffect(() => {
    if (!activeProduct) {
      setReviews([]);
      return;
    }
    const q = query(collection(db, 'reviews'), where('productId', '==', activeProduct.id));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as any)
          .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
        setReviews(list);
      },
      () => setReviews([])
    );
  }, [activeProduct?.id]);

  const showAddedToast = (msg: string) => {
    setToastMsg(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMsg(null), 2200);
  };

  const handleToggleWishlist = async (productId: string) => {
    try {
      const ok = await toggleWishlist(productId);
      if (!ok) {
        Alert.alert(
          'Sign In Required',
          'Sign in and verify your email in the Account tab to save products to your wishlist.'
        );
      }
    } catch (err) {
      Alert.alert('Wishlist Error', err instanceof Error ? err.message : 'Unable to update wishlist');
    }
  };

  const handlePostReview = async () => {
    if (!activeProduct) return;
    if (reviewComment.trim().length < 2) {
      Alert.alert('Review Too Short', 'Please write a short comment about this product.');
      return;
    }
    setSubmittingReview(true);
    try {
      await submitMobileReview({
        productId: activeProduct.id,
        rating: reviewRating,
        comment: reviewComment,
      });
      setReviewComment('');
      setReviewRating(5);
      Alert.alert('Review Posted', 'Thank you for sharing your feedback.');
    } catch (err) {
      Alert.alert('Review Error', err instanceof Error ? err.message : 'Could not post review');
    } finally {
      setSubmittingReview(false);
    }
  };

  const cartCount = customerCart.reduce((acc, item) => acc + item.quantity, 0);
  const cartSubtotal = customerCart.reduce(
    (acc, item) => acc + item.product.retailPrice * item.quantity,
    0
  );

  const customerBanners = useMemo(
    () => banners.filter((b) => b.isActive !== false && (b.audience === 'all' || b.audience === 'customer')),
    [banners]
  );

  const featuredProducts = useMemo(
    () => products.filter((p) => p.isFeatured).slice(0, 6),
    [products]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (showSavedOnly && !wishlistIds.includes(p.id)) return false;
      if (sortMode === 'featured' && !p.isFeatured) return false;
      if (sortMode === 'bestseller' && !p.isBestSeller) return false;
      const catMatch = selectedCategory === 'all' || p.categoryId === selectedCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.sku.toLowerCase().includes(q) ||
        (p.categoryName || '').toLowerCase().includes(q)
      );
    });

    if (sortMode === 'price_asc') return [...list].sort((a, b) => a.retailPrice - b.retailPrice);
    if (sortMode === 'price_desc') return [...list].sort((a, b) => b.retailPrice - a.retailPrice);
    if (sortMode === 'rating') return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return list;
  }, [products, search, selectedCategory, showSavedOnly, wishlistIds, sortMode]);

  const showEditorialHero =
    selectedCategory === 'all' && !search.trim() && !showSavedOnly && sortMode === 'default';

  const openDetail = (p: MobileProduct) => {
    setActiveProduct(p);
    setDetailPhotoIdx(0);
    setDetailQty(1);
    setReviewComment('');
    setReviewRating(5);
  };

  const activeGallery = activeProduct ? resolveMobileProductGallery(activeProduct) : [];

  const renderProductCard = (item: MobileProduct) => {
    const isSaved = wishlistIds.includes(item.id);
    const inCartQty = customerCart.find((c) => c.product.id === item.id)?.quantity || 0;
    const specHint = item.specifications?.flowRate || item.specifications?.storageCapacity || '';

    return (
      <Pressable
        key={item.id}
        onPress={() => openDetail(item)}
        style={({ pressed }) => ({
          width: gridCardWidth,
          backgroundColor: colors.card,
          borderRadius: RADIUS.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding: 9,
          gap: 8,
          ...cardShadow(colors.isDark, 'sm'),
          transform: [{ scale: pressed ? 0.985 : 1 }],
        })}
      >
        <View style={{ position: 'relative' }}>
          <ProductVisualFrame
            product={item}
            width={gridCardWidth - 18}
            height={136}
            borderRadius={RADIUS.md}
            darkMode={darkMode}
            borderless
          />
          <Pressable
            onPress={(e) => {
              e.stopPropagation?.();
              handleToggleWishlist(item.id);
            }}
            hitSlop={8}
            style={{
              position: 'absolute',
              top: 8,
              right: 8,
              width: 34,
              height: 34,
              borderRadius: 17,
              backgroundColor: colors.isDark
                ? 'rgba(8,16,29,0.82)'
                : 'rgba(255,255,255,0.94)',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Heart
              color={isSaved ? '#EF4444' : colors.textSecondary}
              fill={isSaved ? '#EF4444' : 'none'}
              size={16}
            />
          </Pressable>
        </View>

        <View style={{ gap: 3, flex: 1 }}>
          <Text
            numberOfLines={1}
            style={[{ fontSize: 11, color: colors.textMuted, fontWeight: '500' }, TABULAR_NUMS]}
          >
            {item.sku}
            {specHint ? ` · ${specHint}` : ''}
          </Text>
          <Text
            numberOfLines={2}
            style={{
              fontSize: 13.5,
              fontWeight: '700',
              color: colors.textPrimary,
              lineHeight: 18,
              minHeight: 36,
            }}
          >
            {item.name}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 1 }}>
            <Star color="#F59E0B" fill="#F59E0B" size={11} />
            <Text style={[{ fontSize: 11.5, color: colors.textSecondary, fontWeight: '600' }, TABULAR_NUMS]}>
              {(item.rating || 4.7).toFixed(1)}
            </Text>
            <Text style={{ fontSize: 11, color: colors.textMuted }}>
              · {item.warrantyMonths} mo warranty
            </Text>
          </View>
        </View>

        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: 7,
            borderTopWidth: 1,
            borderTopColor: colors.surfaceAlt,
          }}
        >
          <Text
            style={[
              {
                fontSize: 15.5,
                fontWeight: '800',
                color: colors.navy,
                letterSpacing: -0.3,
              },
              TABULAR_NUMS,
            ]}
          >
            {formatCurrencyInr(item.retailPrice)}
          </Text>

          {inCartQty > 0 ? (
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                backgroundColor: colors.aqua,
                borderRadius: RADIUS.sm,
                height: 34,
                paddingHorizontal: 2,
              }}
            >
              <Pressable
                onPress={(e) => {
                  e.stopPropagation?.();
                  updateCustomerCartQty(item.id, inCartQty - 1);
                }}
                hitSlop={6}
                style={{ width: 26, height: 34, alignItems: 'center', justifyContent: 'center' }}
              >
                <Minus color={colors.isDark ? '#051324' : '#FFFFFF'} size={14} strokeWidth={2.5} />
              </Pressable>
              <Text
                style={[
                  {
                    minWidth: 16,
                    textAlign: 'center',
                    fontSize: 12.5,
                    fontWeight: '800',
                    color: colors.isDark ? '#051324' : '#FFFFFF',
                  },
                  TABULAR_NUMS,
                ]}
              >
                {inCartQty}
              </Text>
              <Pressable
                onPress={(e) => {
                  e.stopPropagation?.();
                  addToCustomerCart(item, 1);
                }}
                hitSlop={6}
                style={{ width: 26, height: 34, alignItems: 'center', justifyContent: 'center' }}
              >
                <Plus color={colors.isDark ? '#051324' : '#FFFFFF'} size={14} strokeWidth={2.5} />
              </Pressable>
            </View>
          ) : (
            <Pressable
              onPress={(e) => {
                e.stopPropagation?.();
                addToCustomerCart(item, 1);
                showAddedToast(`Added ${item.sku} to bag`);
              }}
              hitSlop={6}
              style={({ pressed }) => ({
                height: 34,
                paddingHorizontal: 11,
                borderRadius: RADIUS.sm,
                backgroundColor: colors.aquaSoft,
                borderWidth: 1,
                borderColor: colors.aqua,
                alignItems: 'center',
                justifyContent: 'center',
                flexDirection: 'row',
                gap: 3,
                opacity: pressed ? 0.8 : 1,
              })}
            >
              <Plus color={colors.aqua} size={14} strokeWidth={2.6} />
              <Text style={{ color: colors.aqua, fontSize: 12, fontWeight: '800' }}>Add</Text>
            </Pressable>
          )}
        </View>
      </Pressable>
    );
  };

  return (
    <ScreenContainer backgroundColor={colors.card} forTab>
      <AppHeader
        colors={colors}
        title="AquaPure"
        left={
          <View
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              backgroundColor: colors.aqua,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Droplets color={colors.isDark ? '#051324' : '#FFFFFF'} size={18} />
          </View>
        }
        right={
          <>
            <Pressable
              onPress={() => setShowSavedOnly((prev) => !prev)}
              hitSlop={4}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: showSavedOnly ? colors.dangerSoft : colors.surfaceAlt,
              }}
            >
              <Heart
                color={showSavedOnly ? colors.danger : colors.textSecondary}
                fill={showSavedOnly ? colors.danger : 'none'}
                size={18}
              />
            </Pressable>
            <Pressable
              onPress={toggleDarkMode}
              hitSlop={4}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.surfaceAlt,
              }}
            >
              {darkMode ? (
                <Sun color={colors.warning} size={18} />
              ) : (
                <Moon color={colors.textSecondary} size={18} />
              )}
            </Pressable>
            <Pressable
              onPress={onGoToCart}
              hitSlop={4}
              style={{
                width: 40,
                height: 40,
                borderRadius: 20,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.aquaSoft,
              }}
            >
              <ShoppingBag color={colors.aqua} size={18} />
              {cartCount > 0 ? (
                <View
                  style={{
                    position: 'absolute',
                    top: 3,
                    right: 2,
                    minWidth: 16,
                    height: 16,
                    borderRadius: 8,
                    paddingHorizontal: 3,
                    backgroundColor: colors.aqua,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Text
                    style={[
                      {
                        fontSize: 9,
                        fontWeight: '800',
                        color: colors.isDark ? '#051324' : '#FFFFFF',
                      },
                      TABULAR_NUMS,
                    ]}
                  >
                    {cartCount}
                  </Text>
                </View>
              ) : null}
            </Pressable>
          </>
        }
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            backgroundColor: colors.surfaceAlt,
            borderRadius: RADIUS.md,
            paddingHorizontal: 13,
            minHeight: 44,
          }}
        >
          <Search color={colors.textMuted} size={17} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search RO purifiers, filters, SKUs..."
            placeholderTextColor={colors.textMuted}
            style={{ flex: 1, fontSize: 14, color: colors.textPrimary, paddingVertical: 9 }}
          />
          {search.length > 0 ? (
            <Pressable onPress={() => setSearch('')} hitSlop={8} style={{ padding: 4 }}>
              <X color={colors.textMuted} size={16} />
            </Pressable>
          ) : null}
        </View>
      </AppHeader>

      <View style={{ flex: 1, backgroundColor: colors.canvas }}>
        {catalogLoading && products.length === 0 ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator size="large" color={colors.aqua} />
          </View>
        ) : (
          <FlatList
            data={filtered}
            numColumns={2}
            keyExtractor={(item) => item.id}
            columnWrapperStyle={{
              paddingHorizontal: SPACING.md,
              justifyContent: 'space-between',
              marginBottom: gridGap,
            }}
            contentContainerStyle={{
              paddingTop: SPACING.md,
              paddingBottom: cartCount > 0 || toastMsg ? 92 : SPACING.lg,
            }}
            ListHeaderComponent={
              <View style={{ gap: 18, marginBottom: 16 }}>
                {/* Editorial Storefront Hero */}
                {showEditorialHero ? (
                  <Pressable
                    onPress={() => setSelectedCategory('cat_ro_purifiers')}
                    style={{
                      marginHorizontal: SPACING.md,
                      height: 178,
                      borderRadius: RADIUS.xl,
                      overflow: 'hidden',
                      ...cardShadow(colors.isDark, 'md'),
                    }}
                  >
                    <Image
                      source={BUNDLED_IMAGES.heroKitchen}
                      style={{ width: '100%', height: '100%' }}
                      resizeMode="cover"
                    />
                    <Svg
                      height="100%"
                      width="100%"
                      style={StyleSheet.absoluteFillObject}
                      pointerEvents="none"
                    >
                      <Defs>
                        <LinearGradient id="storeBannerGrad" x1="0" y1="0" x2="1" y2="0">
                          <Stop offset="0" stopColor="#071529" stopOpacity="0.92" />
                          <Stop offset="0.58" stopColor="#071529" stopOpacity="0.62" />
                          <Stop offset="1" stopColor="#071529" stopOpacity="0.12" />
                        </LinearGradient>
                      </Defs>
                      <Rect x="0" y="0" width="100%" height="100%" fill="url(#storeBannerGrad)" />
                    </Svg>
                    <View
                      style={{
                        position: 'absolute',
                        top: 0,
                        bottom: 0,
                        left: 0,
                        width: '74%',
                        padding: 18,
                        justifyContent: 'space-between',
                      }}
                    >
                      <View style={{ gap: 6 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                          <Sparkles color="#7CC4FF" size={13} />
                          <Text style={{ color: '#93C5FD', fontSize: 11.5, fontWeight: '600' }}>
                            {customerBanners[0]?.title ? 'Featured Offer' : 'Horizon 2026 Series'}
                          </Text>
                        </View>
                        <Text
                          numberOfLines={2}
                          style={{
                            color: '#FFFFFF',
                            fontSize: 21,
                            fontWeight: '800',
                            lineHeight: 25,
                            letterSpacing: -0.4,
                          }}
                        >
                          {customerBanners[0]?.title || 'Pure mineral water on tap'}
                        </Text>
                        <Text numberOfLines={2} style={{ color: '#D3E1F2', fontSize: 12, lineHeight: 16 }}>
                          {customerBanners[0]?.subtitle ||
                            'Free delivery above ₹5,000 and doorstep installation.'}
                        </Text>
                      </View>
                      <View
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 6,
                          alignSelf: 'flex-start',
                          backgroundColor: '#0066E6',
                          paddingHorizontal: 13,
                          paddingVertical: 7,
                          borderRadius: RADIUS.pill,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                          {customerBanners[0]?.ctaLabel || 'Shop RO Systems'}
                        </Text>
                        <ArrowRight color="#FFFFFF" size={13} strokeWidth={2.5} />
                      </View>
                    </View>
                  </Pressable>
                ) : null}

                {/* Trust Strip */}
                {showEditorialHero ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      marginHorizontal: SPACING.md,
                      backgroundColor: colors.card,
                      borderRadius: RADIUS.md,
                      borderWidth: 1,
                      borderColor: colors.border,
                      paddingVertical: 11,
                      paddingHorizontal: 8,
                    }}
                  >
                    {[
                      { Icon: Truck, label: 'Free Delivery ₹5k+' },
                      { Icon: ShieldCheck, label: 'Razorpay Secure' },
                      { Icon: Wrench, label: 'Expert Install' },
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
                        <Text
                          numberOfLines={1}
                          style={{ fontSize: 10.5, fontWeight: '700', color: colors.textSecondary }}
                        >
                          {label}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Quick Category Icon Grid */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={{ paddingHorizontal: SPACING.md, gap: 12 }}
                >
                  {CATEGORY_ICONS.map(({ id, label, Icon }) => {
                    const active = selectedCategory === id && !showSavedOnly;
                    return (
                      <Pressable
                        key={id}
                        onPress={() => {
                          setShowSavedOnly(false);
                          setSelectedCategory(active ? 'all' : id);
                        }}
                        style={{ alignItems: 'center', gap: 6, width: 64 }}
                      >
                        <View
                          style={{
                            width: 54,
                            height: 54,
                            borderRadius: 17,
                            backgroundColor: active ? colors.aqua : colors.card,
                            borderWidth: 1,
                            borderColor: active ? colors.aqua : colors.border,
                            alignItems: 'center',
                            justifyContent: 'center',
                            ...cardShadow(colors.isDark, 'sm'),
                          }}
                        >
                          <Icon
                            color={active ? (colors.isDark ? '#051324' : '#FFFFFF') : colors.aqua}
                            size={22}
                          />
                        </View>
                        <Text
                          numberOfLines={1}
                          style={{
                            fontSize: 11,
                            fontWeight: active ? '700' : '600',
                            color: active ? colors.aqua : colors.textSecondary,
                          }}
                        >
                          {label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>

                {/* Featured Horizontal Spotlight */}
                {showEditorialHero && featuredProducts.length > 0 ? (
                  <View style={{ gap: 11 }}>
                    <View style={{ paddingHorizontal: SPACING.md }}>
                      <SectionHeader
                        colors={colors}
                        title="Popular Systems"
                        subtitle="Customer-favorite home & commercial models"
                        actionLabel="See All"
                        onAction={() => setSortMode('featured')}
                      />
                    </View>
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={{ paddingHorizontal: SPACING.md, gap: 12 }}
                    >
                      {featuredProducts.map((p) => (
                        <Pressable
                          key={`feat_${p.id}`}
                          onPress={() => openDetail(p)}
                          style={({ pressed }) => ({
                            width: 194,
                            backgroundColor: colors.card,
                            borderRadius: RADIUS.lg,
                            padding: 9,
                            gap: 8,
                            borderWidth: 1,
                            borderColor: colors.border,
                            ...cardShadow(colors.isDark, 'sm'),
                            transform: [{ scale: pressed ? 0.985 : 1 }],
                          })}
                        >
                          <ProductVisualFrame
                            product={p}
                            width={176}
                            height={110}
                            borderRadius={RADIUS.md}
                            darkMode={darkMode}
                            borderless
                          />
                          <View style={{ gap: 2 }}>
                            <Text numberOfLines={1} style={{ fontSize: 11, color: colors.textMuted }}>
                              {p.categoryName}
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={{ fontSize: 13.5, fontWeight: '700', color: colors.textPrimary }}
                            >
                              {p.name}
                            </Text>
                            <Text
                              style={[
                                { fontSize: 14.5, fontWeight: '800', color: colors.aqua, marginTop: 2 },
                                TABULAR_NUMS,
                              ]}
                            >
                              {formatCurrencyInr(p.retailPrice)}
                            </Text>
                          </View>
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                ) : null}

                {/* Sort Filter Rail + Catalog Heading */}
                <View style={{ gap: 10 }}>
                  <View style={{ paddingHorizontal: SPACING.md }}>
                    <SectionHeader
                      colors={colors}
                      title={
                        showSavedOnly
                          ? 'Saved Wishlist'
                          : selectedCategory === 'all'
                          ? 'All Products'
                          : categories.find((c) => c.id === selectedCategory)?.name || 'Catalog'
                      }
                      subtitle={`${filtered.length} item${filtered.length === 1 ? '' : 's'} available`}
                      actionLabel={
                        showSavedOnly || selectedCategory !== 'all' || search.trim() || sortMode !== 'default'
                          ? 'Reset'
                          : undefined
                      }
                      onAction={() => {
                        setShowSavedOnly(false);
                        setSelectedCategory('all');
                        setSearch('');
                        setSortMode('default');
                      }}
                    />
                  </View>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ paddingHorizontal: SPACING.md, gap: 7 }}
                  >
                    {[
                      { key: 'default' as SortMode, label: 'All' },
                      { key: 'featured' as SortMode, label: 'Featured' },
                      { key: 'bestseller' as SortMode, label: 'Best Sellers' },
                      { key: 'price_asc' as SortMode, label: 'Price: Low' },
                      { key: 'price_desc' as SortMode, label: 'Price: High' },
                      { key: 'rating' as SortMode, label: 'Top Rated' },
                    ].map((opt) => {
                      const active = sortMode === opt.key;
                      return (
                        <Pressable
                          key={opt.key}
                          onPress={() => setSortMode(opt.key)}
                          style={{
                            minHeight: 34,
                            paddingHorizontal: 13,
                            borderRadius: RADIUS.pill,
                            backgroundColor: active
                              ? colors.isDark
                                ? colors.aqua
                                : colors.navy
                              : colors.card,
                            borderWidth: 1,
                            borderColor: active
                              ? colors.isDark
                                ? colors.aqua
                                : colors.navy
                              : colors.border,
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: active ? '700' : '600',
                              color: active
                                ? colors.isDark
                                  ? '#051324'
                                  : '#FFFFFF'
                                : colors.textSecondary,
                            }}
                          >
                            {opt.label}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              </View>
            }
            ListEmptyComponent={
              <EmptyState
                colors={colors}
                icon={
                  showSavedOnly ? (
                    <Heart color={colors.aqua} size={28} />
                  ) : (
                    <Search color={colors.aqua} size={28} />
                  )
                }
                title={showSavedOnly ? 'Your wishlist is empty' : 'No products found'}
                subtitle={
                  showSavedOnly
                    ? 'Tap the heart on any purifier or cartridge to save it here.'
                    : 'Try adjusting your search query or picking another category.'
                }
                actionLabel="Browse All Products"
                onAction={() => {
                  setShowSavedOnly(false);
                  setSelectedCategory('all');
                  setSearch('');
                  setSortMode('default');
                }}
              />
            }
            renderItem={({ item }) => renderProductCard(item)}
          />
        )}

        {/* Sticky Mini-Cart Bar (Native Commerce Ergonomics) */}
        {cartCount > 0 ? (
          <Pressable
            onPress={onGoToCart}
            style={{
              position: 'absolute',
              left: SPACING.md,
              right: SPACING.md,
              bottom: 12,
              backgroundColor: '#0A1D37',
              borderRadius: RADIUS.lg,
              paddingHorizontal: 16,
              paddingVertical: 13,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              ...cardShadow(false, 'md'),
            }}
          >
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  backgroundColor: '#0066E6',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <ShoppingBag color="#FFFFFF" size={17} />
              </View>
              <View>
                <Text style={[{ color: '#FFFFFF', fontSize: 13.5, fontWeight: '800' }, TABULAR_NUMS]}>
                  {cartCount} item{cartCount === 1 ? '' : 's'} · {formatCurrencyInr(cartSubtotal)}
                </Text>
                <Text style={{ color: '#93C5FD', fontSize: 11, fontWeight: '500' }}>
                  {toastMsg || (cartSubtotal >= 5000 ? 'Free delivery unlocked' : 'Tap to checkout')}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '700' }}>View Cart</Text>
              <ArrowRight color="#FFFFFF" size={15} strokeWidth={2.4} />
            </View>
          </Pressable>
        ) : toastMsg ? (
          <Pressable
            onPress={onGoToCart}
            style={{
              position: 'absolute',
              left: SPACING.md,
              right: SPACING.md,
              bottom: 12,
              backgroundColor: '#0A1D37',
              borderRadius: RADIUS.lg,
              paddingHorizontal: 15,
              paddingVertical: 13,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 9,
              ...cardShadow(false, 'md'),
            }}
          >
            <CheckCircle2 color="#34D399" size={18} />
            <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>{toastMsg}</Text>
          </Pressable>
        ) : null}
      </View>

      {/* Product Detail Modal */}
      <Modal
        visible={Boolean(activeProduct)}
        animationType="slide"
        onRequestClose={() => setActiveProduct(null)}
      >
        <SafeAreaProvider>
          {activeProduct && (
            <ScreenContainer backgroundColor={colors.card} insideModal>
              <View
                style={{
                  flexDirection: 'row',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  paddingHorizontal: SPACING.md,
                  paddingVertical: 10,
                  backgroundColor: colors.card,
                  borderBottomWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <Pressable
                  onPress={() => setActiveProduct(null)}
                  hitSlop={8}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: colors.surfaceAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X color={colors.textPrimary} size={20} />
                </Pressable>
                <Text
                  numberOfLines={1}
                  style={{
                    fontSize: 14,
                    fontWeight: '700',
                    color: colors.textSecondary,
                    flex: 1,
                    textAlign: 'center',
                    marginHorizontal: 8,
                  }}
                >
                  {activeProduct.sku}
                </Text>
                <Pressable
                  onPress={() => handleToggleWishlist(activeProduct.id)}
                  hitSlop={8}
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 20,
                    backgroundColor: wishlistIds.includes(activeProduct.id)
                      ? colors.dangerSoft
                      : colors.surfaceAlt,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Heart
                    color={wishlistIds.includes(activeProduct.id) ? colors.danger : colors.textSecondary}
                    fill={wishlistIds.includes(activeProduct.id) ? colors.danger : 'none'}
                    size={19}
                  />
                </Pressable>
              </View>

              <ScrollView
                style={{ flex: 1, backgroundColor: colors.canvas }}
                contentContainerStyle={{ padding: SPACING.md, gap: 16, paddingBottom: 28 }}
              >
                <Pressable
                  onPress={() => {
                    setLightboxZoomed(false);
                    setLightboxOpen(true);
                  }}
                >
                  <ProductVisualFrame
                    product={activeProduct}
                    height={272}
                    borderRadius={RADIUS.xl}
                    darkMode={darkMode}
                    photoIndex={detailPhotoIdx}
                  />
                  <View
                    style={{
                      position: 'absolute',
                      right: 12,
                      bottom: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 5,
                      backgroundColor: 'rgba(10, 29, 55, 0.8)',
                      paddingHorizontal: 11,
                      paddingVertical: 6,
                      borderRadius: RADIUS.pill,
                    }}
                  >
                    <ZoomIn color="#FFFFFF" size={14} />
                    <Text style={{ color: '#FFFFFF', fontSize: 11.5, fontWeight: '600' }}>
                      Zoom
                    </Text>
                  </View>
                </Pressable>

                {activeGallery.length > 1 ? (
                  <View style={{ flexDirection: 'row', gap: 10 }}>
                    {activeGallery.map((_, idx) => (
                      <Pressable
                        key={idx}
                        onPress={() => setDetailPhotoIdx(idx)}
                        style={{
                          borderWidth: 2,
                          borderColor: detailPhotoIdx === idx ? colors.aqua : 'transparent',
                          borderRadius: RADIUS.md,
                          overflow: 'hidden',
                        }}
                      >
                        <ProductVisualFrame
                          product={activeProduct}
                          width={68}
                          height={68}
                          borderRadius={RADIUS.sm}
                          darkMode={darkMode}
                          photoIndex={idx}
                          borderless
                        />
                      </Pressable>
                    ))}
                  </View>
                ) : null}

                <SurfaceCard colors={colors} style={{ gap: 8 }}>
                  <Text style={{ fontSize: 12, color: colors.textMuted, fontWeight: '500' }}>
                    {activeProduct.categoryName} · {activeProduct.warrantyMonths} mo warranty ·{' '}
                    {activeProduct.stockQty > 0 ? 'In Stock' : 'Out of Stock'}
                  </Text>
                  <Text
                    style={{
                      fontSize: 22,
                      fontWeight: '800',
                      color: colors.textPrimary,
                      letterSpacing: -0.4,
                      lineHeight: 27,
                    }}
                  >
                    {activeProduct.name}
                  </Text>
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      marginTop: 2,
                    }}
                  >
                    <Text
                      style={[
                        {
                          fontSize: 25,
                          fontWeight: '800',
                          color: colors.navy,
                          letterSpacing: -0.5,
                        },
                        TABULAR_NUMS,
                      ]}
                    >
                      {formatCurrencyInr(activeProduct.retailPrice)}
                    </Text>
                    <RatingStars
                      rating={activeProduct.rating || 4.7}
                      size={14}
                      showValue
                      textColor={colors.textSecondary}
                    />
                  </View>
                  <Text
                    style={{
                      fontSize: 14,
                      color: colors.textSecondary,
                      lineHeight: 21,
                      marginTop: 6,
                    }}
                  >
                    {activeProduct.description}
                  </Text>
                </SurfaceCard>

                <SurfaceCard colors={colors} style={{ gap: 6 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary, marginBottom: 4 }}>
                    Specifications
                  </Text>
                  {Object.entries(activeProduct.specifications || {}).map(([key, val], idx, arr) => (
                    <View
                      key={key}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        paddingVertical: 9,
                        borderBottomWidth: idx < arr.length - 1 ? 1 : 0,
                        borderColor: colors.surfaceAlt,
                        gap: 12,
                      }}
                    >
                      <Text style={{ fontSize: 13, color: colors.textMuted, flex: 1 }}>
                        {key.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase()).trim()}
                      </Text>
                      <Text
                        style={{
                          fontSize: 13,
                          fontWeight: '600',
                          color: colors.textPrimary,
                          flex: 1.2,
                          textAlign: 'right',
                        }}
                      >
                        {val}
                      </Text>
                    </View>
                  ))}
                </SurfaceCard>

                <SurfaceCard colors={colors} style={{ gap: 12 }}>
                  <Text style={{ fontSize: 15, fontWeight: '800', color: colors.textPrimary }}>
                    Reviews ({reviews.length})
                  </Text>

                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text style={{ fontSize: 13, color: colors.textSecondary, fontWeight: '500' }}>
                      Rate this product
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6 }}>
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Pressable
                          key={star}
                          onPress={() => setReviewRating(star)}
                          hitSlop={6}
                          style={{ padding: 2 }}
                        >
                          <Star
                            color="#F59E0B"
                            fill={star <= reviewRating ? '#F59E0B' : 'none'}
                            size={22}
                          />
                        </Pressable>
                      ))}
                    </View>
                  </View>

                  <TextInput
                    value={reviewComment}
                    onChangeText={setReviewComment}
                    placeholder="Share your experience or installation feedback..."
                    placeholderTextColor={colors.textMuted}
                    multiline
                    style={{
                      backgroundColor: colors.surfaceAlt,
                      borderWidth: 1,
                      borderColor: colors.border,
                      borderRadius: RADIUS.md,
                      padding: 12,
                      color: colors.textPrimary,
                      fontSize: 14,
                      minHeight: 72,
                      textAlignVertical: 'top',
                    }}
                  />
                  <AppButton
                    colors={colors}
                    label="Post Review"
                    variant="navy"
                    compact
                    loading={submittingReview}
                    onPress={handlePostReview}
                  />

                  {reviews.length === 0 ? (
                    <Text style={{ fontSize: 12.5, color: colors.textMuted, lineHeight: 18 }}>
                      No reviews yet. Be the first verified customer to share feedback.
                    </Text>
                  ) : (
                    reviews.map((rev) => (
                      <View
                        key={rev.id}
                        style={{
                          borderTopWidth: 1,
                          borderColor: colors.surfaceAlt,
                          paddingTop: 10,
                          gap: 4,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: 'row',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <Text style={{ fontSize: 13, fontWeight: '700', color: colors.textPrimary }}>
                            {rev.userName}
                          </Text>
                          <RatingStars rating={rev.rating} size={12} />
                        </View>
                        <Text style={{ fontSize: 13, color: colors.textSecondary, lineHeight: 19 }}>
                          {rev.comment}
                        </Text>
                      </View>
                    ))
                  )}
                </SurfaceCard>
              </ScrollView>

              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  paddingHorizontal: SPACING.md,
                  paddingVertical: 12,
                  backgroundColor: colors.card,
                  borderTopWidth: 1,
                  borderColor: colors.border,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    backgroundColor: colors.surfaceAlt,
                    borderRadius: RADIUS.md,
                    height: 50,
                  }}
                >
                  <Pressable
                    onPress={() => setDetailQty((q) => Math.max(1, q - 1))}
                    style={{ width: 42, height: 50, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Minus color={colors.textPrimary} size={17} />
                  </Pressable>
                  <Text
                    style={[
                      {
                        minWidth: 24,
                        textAlign: 'center',
                        fontWeight: '800',
                        fontSize: 15,
                        color: colors.textPrimary,
                      },
                      TABULAR_NUMS,
                    ]}
                  >
                    {detailQty}
                  </Text>
                  <Pressable
                    onPress={() => setDetailQty((q) => q + 1)}
                    style={{ width: 42, height: 50, alignItems: 'center', justifyContent: 'center' }}
                  >
                    <Plus color={colors.textPrimary} size={17} />
                  </Pressable>
                </View>

                <AppButton
                  colors={colors}
                  label={`Add to Cart · ${formatCurrencyInr(activeProduct.retailPrice * detailQty)}`}
                  onPress={() => {
                    addToCustomerCart(activeProduct, detailQty);
                    showAddedToast(`Added ${detailQty}x ${activeProduct.sku} to bag`);
                    setActiveProduct(null);
                  }}
                  style={{ flex: 1 }}
                />
              </View>
            </ScreenContainer>
          )}
        </SafeAreaProvider>
      </Modal>

      <Modal
        visible={lightboxOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLightboxOpen(false)}
      >
        <SafeAreaProvider>
          <ScreenContainer backgroundColor="#050B14" insideModal>
            <View
              style={{
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
                padding: SPACING.md,
              }}
            >
              <Pressable
                onPress={() => setLightboxZoomed((z) => !z)}
                style={{
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  paddingHorizontal: 14,
                  paddingVertical: 9,
                  borderRadius: RADIUS.pill,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 13, fontWeight: '600' }}>
                  {lightboxZoomed ? 'Fit Screen' : 'Zoom 2x'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => setLightboxOpen(false)}
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 20,
                  backgroundColor: 'rgba(255,255,255,0.14)',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X color="#FFFFFF" size={20} />
              </Pressable>
            </View>
            <ScrollView
              contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', alignItems: 'center' }}
              maximumZoomScale={3}
              minimumZoomScale={1}
              horizontal={lightboxZoomed}
            >
              {activeProduct && (
                <Image
                  source={activeGallery[detailPhotoIdx] || activeGallery[0]}
                  style={{
                    width: lightboxZoomed ? width * 1.8 : width - 32,
                    height: lightboxZoomed ? width * 1.8 : width - 32,
                  }}
                  resizeMode="contain"
                />
              )}
            </ScrollView>
          </ScreenContainer>
        </SafeAreaProvider>
      </Modal>
    </ScreenContainer>
  );
};
