import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { collection, doc, onSnapshot, query, where } from 'firebase/firestore';
import {
  MOBILE_CATALOG,
  MOBILE_CATEGORIES,
  MOBILE_COUPONS,
  resolveImageKeyFromUrl,
  type MobileCategory,
  type MobileCoupon,
  type MobileProduct,
} from '../data/catalog';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  auth,
  db,
  ensureMobileUserProfile,
  syncMobileWishlist,
  testMobileFirestoreConnection,
  type MobileDealerProfile,
  type MobileUserProfile,
} from '../services/firebase';
import {
  attachNotificationListeners,
  registerForPushNotificationsAsync,
} from '../services/notifications';
import { DARK_COLORS, LIGHT_COLORS, type ThemeColors } from '../theme/tokens';

export interface MobileCartItem {
  product: MobileProduct;
  quantity: number;
}

export interface MobileBanner {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  ctaLabel?: string;
  targetCategory?: string;
  audience: 'all' | 'customer' | 'dealer';
  isActive: boolean;
  sortOrder?: number;
}

export interface MobileNotification {
  id: string;
  userId: string;
  title: string;
  body: string;
  type: 'order' | 'payment' | 'dealer' | 'service' | 'promo';
  targetScreen?: string;
  isRead: boolean;
  createdAt?: { seconds?: number };
}

interface MobileAppContextValue {
  darkMode: boolean;
  toggleDarkMode: () => void;
  colors: ThemeColors;
  firebaseUser: User | null;
  isEmailVerified: boolean;
  userProfile: MobileUserProfile | null;
  dealerProfile: MobileDealerProfile | null;
  isAdmin: boolean;
  authLoading: boolean;
  refreshAuthUser: () => Promise<boolean>;
  products: MobileProduct[];
  categories: MobileCategory[];
  banners: MobileBanner[];
  coupons: MobileCoupon[];
  notifications: MobileNotification[];
  wishlistIds: string[];
  toggleWishlist: (productId: string) => Promise<boolean>;
  catalogLoading: boolean;
  customerCart: MobileCartItem[];
  addToCustomerCart: (product: MobileProduct, qty?: number) => void;
  updateCustomerCartQty: (productId: string, qty: number) => void;
  clearCustomerCart: () => void;
  dealerCart: MobileCartItem[];
  addToDealerCart: (product: MobileProduct, qty?: number) => void;
  updateDealerCartQty: (productId: string, qty: number) => void;
  clearDealerCart: () => void;
  myReferralCode: string;
  appliedReferral: string;
  applyReferralCode: (code: string) => { ok: boolean; message: string };
  pushToken: string | null;
  syncPushToken: () => Promise<string | null>;
}

const MobileAppContext = createContext<MobileAppContextValue | undefined>(undefined);

export const MobileAppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [darkMode, setDarkMode] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [isEmailVerified, setIsEmailVerified] = useState(false);
  const [, setAuthTick] = useState(0);
  const [userProfile, setUserProfile] = useState<MobileUserProfile | null>(null);
  const [dealerProfile, setDealerProfile] = useState<MobileDealerProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [products, setProducts] = useState<MobileProduct[]>(MOBILE_CATALOG);
  const [categories, setCategories] = useState<MobileCategory[]>(MOBILE_CATEGORIES);
  const [banners, setBanners] = useState<MobileBanner[]>([]);
  const [coupons, setCoupons] = useState<MobileCoupon[]>(MOBILE_COUPONS);
  const [personalNotifications, setPersonalNotifications] = useState<MobileNotification[]>([]);
  const [broadcastNotifications, setBroadcastNotifications] = useState<MobileNotification[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [customerCart, setCustomerCart] = useState<MobileCartItem[]>([]);
  const [dealerCart, setDealerCart] = useState<MobileCartItem[]>([]);
  const [appliedReferral, setAppliedReferral] = useState('');
  const [pushToken, setPushToken] = useState<string | null>(null);

  useEffect(() => {
    testMobileFirestoreConnection().catch(() => undefined);
    const unsubNotifListeners = attachNotificationListeners();

    const qProducts = query(collection(db, 'products'), where('isPublished', '==', true));
    const unsubProducts = onSnapshot(
      qProducts,
      (snap) => {
        if (!snap.empty) {
          const catalogBySku = new Map(MOBILE_CATALOG.map((item) => [item.sku, item]));
          const orderIndexBySku = new Map(MOBILE_CATALOG.map((item, idx) => [item.sku, idx]));
          const merged = snap.docs.map((d) => {
            const raw = d.data() as Partial<MobileProduct> & { imageUrl?: string };
            const fallback = raw.sku ? catalogBySku.get(raw.sku) : undefined;
            const resolvedImageKey =
              resolveImageKeyFromUrl(raw.imageUrl) || fallback?.imageKey || 'countertopRo';
            return {
              ...(fallback ?? MOBILE_CATALOG[0]),
              ...raw,
              id: raw.id || d.id,
              imageKey: resolvedImageKey,
              secondaryImageKey: fallback?.secondaryImageKey || 'filterKit',
            } as MobileProduct;
          });
          merged.sort((a, b) => {
            const idxA = orderIndexBySku.get(a.sku);
            const idxB = orderIndexBySku.get(b.sku);
            if (idxA === undefined && idxB === undefined) return a.name.localeCompare(b.name);
            if (idxA === undefined) return -1;
            if (idxB === undefined) return 1;
            return idxA - idxB;
          });
          setProducts(merged);
        } else {
          setProducts(MOBILE_CATALOG);
        }
        setCatalogLoading(false);
      },
      () => {
        setProducts(MOBILE_CATALOG);
        setCatalogLoading(false);
      }
    );

    const unsubCategories = onSnapshot(
      collection(db, 'categories'),
      (snap) => {
        if (!snap.empty) {
          const liveCats = snap.docs
            .map((d) => d.data() as MobileCategory & { isActive?: boolean; sortOrder?: number })
            .filter((c) => c.isActive !== false)
            .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99))
            .map((c) => ({ id: c.id, name: c.name, slug: c.slug }));
          setCategories([{ id: 'all', name: 'All Items', slug: 'all' }, ...liveCats]);
        } else {
          setCategories(MOBILE_CATEGORIES);
        }
      },
      () => setCategories(MOBILE_CATEGORIES)
    );

    const unsubBanners = onSnapshot(
      query(collection(db, 'banners'), where('isActive', '==', true)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MobileBanner)
          .sort((a, b) => (a.sortOrder ?? 99) - (b.sortOrder ?? 99));
        setBanners(list);
      },
      () => setBanners([])
    );

    const unsubCoupons = onSnapshot(
      query(collection(db, 'coupons'), where('isActive', '==', true)),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as MobileCoupon);
          setCoupons(list);
        } else {
          setCoupons(MOBILE_COUPONS);
        }
      },
      () => setCoupons(MOBILE_COUPONS)
    );

    return () => {
      unsubNotifListeners();
      unsubProducts();
      unsubCategories();
      unsubBanners();
      unsubCoupons();
    };
  }, []);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setIsEmailVerified(Boolean(user?.emailVerified));
      setAuthTick((t) => t + 1);

      if (!user) {
        setUserProfile(null);
        setDealerProfile(null);
        setWishlistIds([]);
        setPersonalNotifications([]);
        setBroadcastNotifications([]);
        setAuthLoading(false);
        return;
      }

      try {
        const profile = await ensureMobileUserProfile(user);
        setUserProfile(profile);
        if (user.emailVerified) {
          registerForPushNotificationsAsync(user.uid)
            .then((t) => {
              if (t) setPushToken(t);
            })
            .catch(() => undefined);
        }
      } catch {
        setUserProfile(null);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => {
      unsubAuth();
    };
  }, []);

  // Re-attach user-scoped Firestore listeners whenever user changes OR transitions to emailVerified = true
  useEffect(() => {
    const uid = firebaseUser?.uid;
    if (!uid) return;

    const unsubDealer = onSnapshot(
      doc(db, 'dealers', uid),
      (snap) => {
        setDealerProfile(snap.exists() ? (snap.data() as MobileDealerProfile) : null);
      },
      () => setDealerProfile(null)
    );

    const unsubWishlist = onSnapshot(
      doc(db, 'wishlists', uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as { productIds?: string[] };
          setWishlistIds(Array.isArray(data.productIds) ? data.productIds : []);
        } else {
          setWishlistIds([]);
        }
      },
      () => setWishlistIds([])
    );

    const unsubPersonalNotif = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', uid)),
      (snap) => {
        setPersonalNotifications(snap.docs.map((d) => d.data() as MobileNotification));
      },
      () => setPersonalNotifications([])
    );

    const unsubBroadcastNotif = onSnapshot(
      query(collection(db, 'notifications'), where('userId', '==', 'all')),
      (snap) => {
        setBroadcastNotifications(snap.docs.map((d) => d.data() as MobileNotification));
      },
      () => setBroadcastNotifications([])
    );

    return () => {
      unsubDealer();
      unsubWishlist();
      unsubPersonalNotif();
      unsubBroadcastNotif();
    };
  }, [firebaseUser?.uid, isEmailVerified]);

  const notifications = useMemo(() => {
    const map = new Map<string, MobileNotification>();
    for (const n of [...personalNotifications, ...broadcastNotifications]) {
      map.set(n.id, n);
    }
    return Array.from(map.values()).sort(
      (a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)
    );
  }, [personalNotifications, broadcastNotifications]);

  const toggleWishlist = useCallback(
    async (productId: string): Promise<boolean> => {
      if (!firebaseUser || !firebaseUser.emailVerified) {
        return false;
      }
      const next = wishlistIds.includes(productId)
        ? wishlistIds.filter((id) => id !== productId)
        : [productId, ...wishlistIds];
      setWishlistIds(next);
      await syncMobileWishlist(next);
      return true;
    },
    [firebaseUser, wishlistIds]
  );

  const refreshAuthUser = useCallback(async (): Promise<boolean> => {
    const current = auth.currentUser;
    if (!current) return false;
    await current.reload();
    await current.getIdToken(true);
    const latest = auth.currentUser;
    const verified = Boolean(latest?.emailVerified);
    setFirebaseUser(latest);
    setIsEmailVerified(verified);
    setAuthTick((t) => t + 1);
    if (latest) {
      const profile = await ensureMobileUserProfile(latest);
      setUserProfile(profile);
      if (verified) {
        registerForPushNotificationsAsync(latest.uid)
          .then((t) => {
            if (t) setPushToken(t);
          })
          .catch(() => undefined);
      }
    }
    return verified;
  }, []);

  const toggleDarkMode = useCallback(() => {
    setDarkMode((prev) => !prev);
  }, []);

  const addToCustomerCart = useCallback((product: MobileProduct, qty = 1) => {
    setCustomerCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id
            ? { ...i, quantity: Math.min(product.stockQty || 99, i.quantity + qty) }
            : i
        );
      }
      return [...prev, { product, quantity: Math.max(1, qty) }];
    });
  }, []);

  const updateCustomerCartQty = useCallback((productId: string, qty: number) => {
    setCustomerCart((prev) => {
      if (qty <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) => (i.product.id === productId ? { ...i, quantity: qty } : i));
    });
  }, []);

  const clearCustomerCart = useCallback(() => setCustomerCart([]), []);

  const addToDealerCart = useCallback((product: MobileProduct, qty?: number) => {
    const minQty = Math.max(1, product.minBulkQty || 1);
    const stepQty = qty ?? minQty;
    setDealerCart((prev) => {
      const existing = prev.find((i) => i.product.id === product.id);
      if (existing) {
        return prev.map((i) =>
          i.product.id === product.id ? { ...i, quantity: i.quantity + stepQty } : i
        );
      }
      return [...prev, { product, quantity: Math.max(minQty, stepQty) }];
    });
  }, []);

  const updateDealerCartQty = useCallback((productId: string, qty: number) => {
    setDealerCart((prev) => {
      if (qty <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) => {
        if (i.product.id !== productId) return i;
        const minQty = Math.max(1, i.product.minBulkQty || 1);
        return { ...i, quantity: Math.max(minQty, qty) };
      });
    });
  }, []);

  const clearDealerCart = useCallback(() => setDealerCart([]), []);

  const myReferralCode = useMemo(() => {
    if (firebaseUser?.uid) {
      return `AQUA-${firebaseUser.uid.slice(0, 6).toUpperCase()}`;
    }
    return 'AQUA-FRIEND250';
  }, [firebaseUser?.uid]);

  const applyReferralCode = useCallback(
    (code: string) => {
      const normalized = code.trim().toUpperCase();
      if (!normalized || normalized.length < 5) {
        return { ok: false, message: 'Enter a valid referral code (e.g., AQUA-FRIEND250).' };
      }
      if (normalized === myReferralCode) {
        return { ok: false, message: 'You cannot apply your own referral code.' };
      }
      if (!normalized.startsWith('AQUA')) {
        return { ok: false, message: 'Referral code must begin with AQUA (e.g., AQUA-FRIEND250).' };
      }
      setAppliedReferral(normalized);
      return { ok: true, message: `Referral ${normalized} active! Rs 250 bonus applied at checkout.` };
    },
    [myReferralCode]
  );

  const syncPushToken = useCallback(async () => {
    const token = await registerForPushNotificationsAsync(firebaseUser?.uid);
    if (token) setPushToken(token);
    return token;
  }, [firebaseUser?.uid]);

  const isAdmin = useMemo(() => {
    if (!firebaseUser || !isEmailVerified) return false;
    return (
      firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() ||
      userProfile?.role === 'admin'
    );
  }, [firebaseUser, isEmailVerified, userProfile?.role]);

  const colors = darkMode ? DARK_COLORS : LIGHT_COLORS;

  return (
    <MobileAppContext.Provider
      value={{
        darkMode,
        toggleDarkMode,
        colors,
        firebaseUser,
        isEmailVerified,
        userProfile,
        dealerProfile,
        isAdmin,
        authLoading,
        refreshAuthUser,
        products,
        categories,
        banners,
        coupons,
        notifications,
        wishlistIds,
        toggleWishlist,
        catalogLoading,
        customerCart,
        addToCustomerCart,
        updateCustomerCartQty,
        clearCustomerCart,
        dealerCart,
        addToDealerCart,
        updateDealerCartQty,
        clearDealerCart,
        myReferralCode,
        appliedReferral,
        applyReferralCode,
        pushToken,
        syncPushToken,
      }}
    >
      {children}
    </MobileAppContext.Provider>
  );
};

export function useMobileApp(): MobileAppContextValue {
  const ctx = useContext(MobileAppContext);
  if (!ctx) throw new Error('useMobileApp must be used inside MobileAppProvider');
  return ctx;
}
