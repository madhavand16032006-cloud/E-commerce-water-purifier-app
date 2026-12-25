import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  Bell,
  Briefcase,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clock,
  CreditCard,
  CupSoda,
  Droplets,
  Filter,
  Gauge,
  Gift,
  Heart,
  Home,
  MapPin,
  Minus,
  Moon,
  Navigation,
  Package,
  Plus,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Tag,
  Trash2,
  Truck,
  User,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ASSET_IMAGES } from '../data/seedProducts';
import type { Product } from '../types';

type PreviewScreen =
  | 'onboarding'
  | 'store'
  | 'cart'
  | 'service'
  | 'orders'
  | 'account'
  | 'dealer'
  | 'admin';

type SortMode = 'default' | 'featured' | 'bestseller' | 'price_asc' | 'price_desc' | 'rating';
type ServiceTypeKey = 'installation' | 'maintenance' | 'repair' | 'filter_replacement';

interface PreviewOrder {
  id: string;
  orderNumber: string;
  totalAmount: number;
  orderStatus: 'placed' | 'confirmed' | 'shipped' | 'delivered';
  paymentMethod: 'razorpay' | 'cod';
  paymentStatus: 'paid' | 'pending';
  items: Array<{ name: string; quantity: number }>;
  trackingNote?: string;
}

interface PreviewServiceBooking {
  id: string;
  serviceType: ServiceTypeKey;
  productName: string;
  customerName: string;
  phone: string;
  preferredDate: string;
  preferredSlot: string;
  address: string;
  coords: string;
  notes?: string;
  status: string;
}

const CATEGORY_ICONS = [
  { id: 'cat_ro_purifiers', label: 'RO', Icon: Droplets },
  { id: 'cat_uv_uf_purifiers', label: 'UV & UF', Icon: Sun },
  { id: 'cat_commercial_ro', label: 'Commercial', Icon: Building2 },
  { id: 'cat_water_dispensers', label: 'Dispensers', Icon: CupSoda },
  { id: 'cat_membranes_filters', label: 'Filters', Icon: Filter },
  { id: 'cat_booster_pumps', label: 'Pumps', Icon: Zap },
  { id: 'cat_valves_fittings', label: 'Valves', Icon: Wrench },
  { id: 'cat_testing_accessories', label: 'TDS', Icon: Gauge },
];

const SERVICE_TYPES: Array<{ key: ServiceTypeKey; label: string; Icon: React.ComponentType<{ className?: string }> }> = [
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

const formatInr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;
const formatServiceLabel = (t: ServiceTypeKey) =>
  SERVICE_TYPES.find((s) => s.key === t)?.label || t;

function OrderTrack({ status, dark }: { status: string; dark: boolean }) {
  const steps = ['Placed', 'Confirmed', 'Shipped', 'Delivered'];
  const activeIdx =
    status === 'delivered' ? 3 : status === 'shipped' ? 2 : status === 'confirmed' ? 1 : 0;
  return (
    <div className="py-1">
      <div className="flex items-center">
        {steps.map((label, idx) => {
          const done = idx <= activeIdx;
          return (
            <React.Fragment key={label}>
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                  done
                    ? dark
                      ? 'bg-sky-400 text-slate-950'
                      : 'bg-[#0066E6] text-white'
                    : dark
                    ? 'bg-slate-800 border border-slate-600'
                    : 'bg-slate-100 border border-slate-300'
                }`}
              >
                {done && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              {idx < steps.length - 1 && (
                <div
                  className={`flex-1 h-[2.5px] mx-1 rounded-full ${
                    idx < activeIdx
                      ? dark
                        ? 'bg-sky-400'
                        : 'bg-[#0066E6]'
                      : dark
                      ? 'bg-slate-700'
                      : 'bg-slate-200'
                  }`}
                />
              )}
            </React.Fragment>
          );
        })}
      </div>
      <div className="flex justify-between mt-1.5">
        {steps.map((label, idx) => (
          <span
            key={label}
            className={`text-[9.5px] ${
              idx <= activeIdx
                ? dark
                  ? 'text-slate-100 font-bold'
                  : 'text-slate-900 font-bold'
                : dark
                ? 'text-slate-500'
                : 'text-slate-400'
            }`}
          >
            {label}
          </span>
        ))}
      </div>
    </div>
  );
}

export const AndroidApkPreview: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const {
    products,
    categories,
    firebaseUser,
    authTick,
    signInWithGoogle,
    signInEmail,
    registerEmail,
    resendVerificationEmail,
    refreshVerificationStatus,
    logout,
  } = useApp();
  const isEmailVerified = Boolean(firebaseUser?.emailVerified) && authTick >= 0;
  const catalog = useMemo(() => products.filter((p) => p.isPublished), [products]);

  const [screen, setScreen] = useState<PreviewScreen>('onboarding');
  const [dark, setDark] = useState(false);
  const [search, setSearch] = useState('');
  const [selectedCat, setSelectedCat] = useState('all');
  const [sortMode, setSortMode] = useState<SortMode>('default');
  const [savedOnly, setSavedOnly] = useState(false);
  const [savedIds, setSavedIds] = useState<string[]>(() => catalog.slice(0, 2).map((p) => p.id));
  const [cart, setCart] = useState<Array<{ product: Product; qty: number }>>(() =>
    catalog.length > 0 ? [{ product: catalog[0], qty: 1 }] : []
  );
  const [dealerCart, setDealerCart] = useState<Array<{ product: Product; qty: number }>>([]);
  const [dealerTab, setDealerTab] = useState<'catalog' | 'cart' | 'orders'>('catalog');
  const [adminTab, setAdminTab] = useState<'overview' | 'orders' | 'dealers' | 'service'>('overview');
  const [previewAuthMode, setPreviewAuthMode] = useState<'login' | 'signup'>('login');
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [verifyBusy, setVerifyBusy] = useState<'resend' | 'refresh' | null>(null);
  const [verifyNotice, setVerifyNotice] = useState<{
    tone: 'info' | 'success' | 'error';
    text: string;
  } | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  React.useEffect(() => {
    if (resendCooldown <= 0) return;
    const t = setTimeout(() => setResendCooldown((s) => Math.max(0, s - 1)), 1000);
    return () => clearTimeout(t);
  }, [resendCooldown]);

  const formatPreviewAuthError = (err: unknown): string => {
    const raw = err instanceof Error ? err.message : String(err || 'Authentication failed.');
    if (raw.includes('auth/email-already-in-use')) {
      return 'This email already has an account. Switch to Sign In instead.';
    }
    if (raw.includes('auth/invalid-credential') || raw.includes('auth/wrong-password') || raw.includes('auth/user-not-found')) {
      return 'Incorrect email or password. If you signed up with Google, tap Continue with Google.';
    }
    if (raw.includes('auth/invalid-email')) {
      return 'Please enter a valid email address.';
    }
    if (raw.includes('auth/weak-password')) {
      return 'Password must be at least 6 characters long.';
    }
    if (raw.includes('auth/too-many-requests')) {
      return 'Too many requests. Please wait a minute before trying again.';
    }
    if (raw.includes('auth/operation-not-allowed')) {
      return 'Email/Password sign-in is disabled in Firebase Console. Enable it under Authentication → Sign-in method.';
    }
    return raw;
  };
  const [previewDealers, setPreviewDealers] = useState([
    {
      uid: 'dlr_demo_1',
      businessName: 'Cauvery Water Solutions',
      gstNumber: '29AABCC1234F1Z5',
      contactPerson: 'Suresh Kumar',
      phone: '9845011223',
      status: 'pending' as 'pending' | 'approved' | 'rejected',
    },
  ]);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [detailQty, setDetailQty] = useState(1);
  const [paymentMethod, setPaymentMethod] = useState<'razorpay' | 'cod'>('razorpay');
  const [promoCode, setPromoCode] = useState('');
  const [appliedPromo, setAppliedPromo] = useState('');
  const [toast, setToast] = useState('');

  // Service Desk state
  const [serviceType, setServiceType] = useState<ServiceTypeKey>('installation');
  const [serviceModel, setServiceModel] = useState(catalog[0]?.name || 'AquaPure Horizon Pro 8-Stage RO+UV+Alkaline');
  const [modelPickerOpen, setModelPickerOpen] = useState(false);
  const [serviceDate, setServiceDate] = useState('2026-12-26');
  const [serviceSlot, setServiceSlot] = useState(TIME_SLOTS[0]);
  const [serviceName, setServiceName] = useState(firebaseUser?.displayName || 'Madhavan');
  const [servicePhone, setServicePhone] = useState('9876543210');
  const [serviceAddr, setServiceAddr] = useState('Indiranagar, Bengaluru, Karnataka 560038');
  const [serviceNotes, setServiceNotes] = useState('');
  const [lastBooking, setLastBooking] = useState<PreviewServiceBooking | null>(null);
  const [serviceHistory, setServiceHistory] = useState<PreviewServiceBooking[]>([]);

  const [orders, setOrders] = useState<PreviewOrder[]>([
    {
      id: 'demo_1',
      orderNumber: 'AQP-2026-4812',
      totalAmount: 18490,
      orderStatus: 'shipped',
      paymentMethod: 'razorpay',
      paymentStatus: 'paid',
      items: [{ name: catalog[0]?.name || 'AquaPure Horizon Pro 8-Stage RO', quantity: 1 }],
      trackingNote: 'Out for hub transit · Expected tomorrow by 6 PM',
    },
  ]);

  const showNotice = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 2200);
  };

  const addToCart = (product: Product, qty = 1) => {
    setCart((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + qty } : i));
      return [...prev, { product, qty }];
    });
    showNotice(`Added ${product.sku} to bag`);
  };

  const updateCartQty = (productId: string, nextQty: number) => {
    setCart((prev) => {
      if (nextQty <= 0) return prev.filter((i) => i.product.id !== productId);
      return prev.map((i) => (i.product.id === productId ? { ...i, qty: nextQty } : i));
    });
  };

  const addDealerItem = (product: Product) => {
    const moq = Math.max(1, product.minBulkQty || 2);
    setDealerCart((prev) => {
      const found = prev.find((i) => i.product.id === product.id);
      if (found) return prev.map((i) => (i.product.id === product.id ? { ...i, qty: i.qty + moq } : i));
      return [...prev, { product, qty: moq }];
    });
    showNotice(`Added ${moq} MOQ · ${product.sku}`);
  };

  const toggleSaved = (id: string) => {
    setSavedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = catalog.filter((p) => {
      if (savedOnly && !savedIds.includes(p.id)) return false;
      if (sortMode === 'featured' && !p.isFeatured) return false;
      if (sortMode === 'bestseller' && !p.isBestSeller) return false;
      if (selectedCat !== 'all' && p.categoryId !== selectedCat) return false;
      if (!q) return true;
      return p.name.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q);
    });
    if (sortMode === 'price_asc') return [...list].sort((a, b) => a.retailPrice - b.retailPrice);
    if (sortMode === 'price_desc') return [...list].sort((a, b) => b.retailPrice - a.retailPrice);
    if (sortMode === 'rating') return [...list].sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return list;
  }, [catalog, search, selectedCat, sortMode, savedOnly, savedIds]);

  const cartCount = cart.reduce((s, i) => s + i.qty, 0);
  const cartSubtotal = cart.reduce((s, i) => s + i.product.retailPrice * i.qty, 0);
  const deliveryFee = cartSubtotal === 0 || cartSubtotal >= 5000 ? 0 : 199;
  const discount = appliedPromo === 'AQUA10' ? Math.min(2500, Math.round(cartSubtotal * 0.1)) : appliedPromo === 'PURE500' && cartSubtotal >= 5000 ? 500 : 0;
  const cartTotal = Math.max(1, cartSubtotal + deliveryFee - discount);

  const dealerSubtotal = dealerCart.reduce((s, i) => s + i.product.wholesalePrice * i.qty, 0);
  const dealerRetail = dealerCart.reduce((s, i) => s + i.product.retailPrice * i.qty, 0);
  const dealerSavings = Math.max(0, dealerRetail - dealerSubtotal);

  const c = dark
    ? {
        canvas: 'bg-[#08101D]',
        card: 'bg-[#111E31] border-[#203149]',
        header: 'bg-[#111E31] border-[#203149]',
        alt: 'bg-[#17263D]',
        text: 'text-slate-50',
        sub: 'text-slate-300',
        muted: 'text-slate-400',
        navy: 'text-slate-100',
        accent: 'text-sky-400',
        accentBg: 'bg-sky-400 text-slate-950',
        accentSoft: 'bg-[#0E2945] text-sky-400',
        border: 'border-[#203149]',
        tab: 'bg-[#0E1929] border-[#203149]',
      }
    : {
        canvas: 'bg-[#F4F7FB]',
        card: 'bg-white border-[#E1E8F0]',
        header: 'bg-white border-[#E1E8F0]',
        alt: 'bg-[#EEF3F9]',
        text: 'text-slate-900',
        sub: 'text-slate-600',
        muted: 'text-slate-500',
        navy: 'text-[#0A1D37]',
        accent: 'text-[#0066E6]',
        accentBg: 'bg-[#0066E6] text-white',
        accentSoft: 'bg-[#EBF3FF] text-[#0066E6]',
        border: 'border-[#E1E8F0]',
        tab: 'bg-white border-[#E1E8F0]',
      };

  const navButtons: Array<{ id: PreviewScreen; label: string }> = [
    { id: 'onboarding', label: 'Onboarding' },
    { id: 'store', label: 'Store' },
    { id: 'cart', label: 'Cart' },
    { id: 'service', label: 'Service' },
    { id: 'orders', label: 'Orders' },
    { id: 'account', label: 'Account' },
    { id: 'dealer', label: 'Dealer B2B' },
    { id: 'admin', label: 'Admin Console' },
  ];

  const isTabScreen = screen !== 'onboarding' && screen !== 'dealer' && screen !== 'admin';

  return (
    <div className="fixed inset-0 z-50 bg-[#0A1628] text-white flex flex-col lg:flex-row overflow-y-auto">
      {/* Left Studio Controls Sidebar */}
      <div className="w-full lg:w-80 xl:w-96 p-5 sm:p-7 flex flex-col justify-between gap-6 border-b lg:border-b-0 lg:border-r border-white/10 shrink-0">
        <div className="space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-[#0066E6] flex items-center justify-center">
                <Smartphone className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-base font-bold leading-tight">Android APK Preview</h1>
                <p className="text-xs text-sky-300/80">AquaPure v2.0.0 · Build 2</p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Close
            </button>
          </div>

          <p className="text-xs text-slate-300 leading-relaxed">
            Interactive live preview of the redesigned React Native Android APK (mobile/). Tap inside the phone to browse products, add to cart, book a service, manage Dealer B2B or Admin Console, or switch to dark mode.
          </p>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold text-slate-400">Jump to screen</p>
            <div className="flex flex-wrap gap-2">
              {navButtons.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    setActiveProduct(null);
                    setScreen(b.id);
                  }}
                  className={`px-3 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    screen === b.id
                      ? 'bg-[#0066E6] text-white'
                      : 'bg-white/8 text-slate-200 hover:bg-white/15'
                  }`}
                >
                  {b.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between p-3 rounded-2xl bg-white/5 border border-white/10">
            <div className="flex items-center gap-2 text-xs font-semibold">
              {dark ? <Moon className="w-4 h-4 text-sky-400" /> : <Sun className="w-4 h-4 text-amber-300" />}
              <span>{dark ? 'Dark Theme' : 'Light Theme'}</span>
            </div>
            <button
              type="button"
              onClick={() => setDark((d) => !d)}
              className="px-3 py-1.5 rounded-lg bg-[#0066E6] text-xs font-bold hover:bg-sky-500 transition-colors"
            >
              Toggle
            </button>
          </div>
        </div>

        <div className="hidden lg:block p-4 rounded-2xl bg-white/5 border border-white/10 space-y-1.5 text-xs text-slate-300">
          <p className="font-bold text-white">Ready to install on Android?</p>
          <p className="leading-relaxed">
            Push these changes to GitHub <code className="text-sky-300">main</code> to trigger your automated APK release, or run <code className="text-sky-300">npm run build:preview</code> inside <code className="text-sky-300">mobile/</code>.
          </p>
        </div>
      </div>

      {/* Right Realistic Android Phone Frame */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-8">
        <div className="relative w-full max-w-[390px] h-[780px] rounded-[44px] bg-[#040911] p-[11px] shadow-[0_30px_90px_rgba(0,0,0,0.65)] ring-1 ring-white/15 flex flex-col">
          {/* Top Camera Punch-Hole */}
          <div className="flex-1 rounded-[34px] overflow-hidden flex flex-col relative">
            {/* Android Status Bar */}
            <div
              className={`h-7 px-5 flex items-center justify-between text-[11px] font-semibold shrink-0 z-20 ${
                screen === 'onboarding'
                  ? 'bg-[#071529] text-white'
                  : dark
                  ? 'bg-[#111E31] text-slate-100'
                  : 'bg-white text-slate-900'
              }`}
            >
              <span className="tabular-nums">9:41</span>
              <div className="w-3 h-3 rounded-full bg-black/90 ring-1 ring-white/15" />
              <span className="text-[10px] tracking-tight">5G · 94%</span>
            </div>

            {/* Active Screen Canvas */}
            <div className={`flex-1 flex flex-col overflow-hidden relative ${c.canvas}`}>
              {/* 1. ONBOARDING */}
              {screen === 'onboarding' && (
                <div className="flex-1 bg-[#071529] flex flex-col">
                  <div className="relative h-[52%] w-full overflow-hidden">
                    <img
                      src={ASSET_IMAGES.heroKitchen}
                      alt="AquaPure Kitchen"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-b from-[#071529]/55 via-transparent to-[#071529]" />
                    <div className="absolute top-4 left-5 flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#0066E6] flex items-center justify-center">
                        <Droplets className="w-4 h-4 text-white" />
                      </div>
                      <span className="text-white text-lg font-extrabold tracking-tight">AquaPure</span>
                    </div>
                  </div>
                  <div className="flex-1 px-6 pb-7 flex flex-col justify-between">
                    <div className="space-y-3">
                      <h2 className="text-white text-[26px] font-extrabold leading-[1.16] tracking-tight">
                        Pure water systems, delivered &amp; serviced at your door
                      </h2>
                      <p className="text-[#B6C7DC] text-[13px] leading-relaxed">
                        RO, UV-C, dispensers, and OEM cartridges with live technician booking and Razorpay checkout.
                      </p>
                      <div className="grid grid-cols-3 py-3 border-y border-white/10 text-center">
                        {[
                          { v: '52+', l: 'Models' },
                          { v: '3 Yr', l: 'Warranty' },
                          { v: '24 hr', l: 'Service' },
                        ].map((s) => (
                          <div key={s.l}>
                            <p className="text-white text-base font-extrabold tabular-nums">{s.v}</p>
                            <p className="text-[#93B4DC] text-[11px]">{s.l}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={() => setScreen('store')}
                        className="w-full h-12 rounded-2xl bg-[#0066E6] hover:bg-sky-500 text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors"
                      >
                        Explore Store
                        <ArrowRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setScreen('dealer')}
                        className="w-full h-11 rounded-2xl bg-white/8 border border-sky-300/30 text-[#E2EEFF] text-xs font-semibold flex items-center justify-center gap-2 hover:bg-white/12 transition-colors"
                      >
                        <Briefcase className="w-4 h-4 text-[#A5CCFA]" />
                        Dealer Wholesale Login
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. STOREFRONT */}
              {screen === 'store' && (
                <>
                  <div className={`px-3.5 pt-2.5 pb-2.5 border-b ${c.header} space-y-2.5 shrink-0`}>
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${c.accentBg}`}>
                          <Droplets className="w-4 h-4" />
                        </div>
                        <span className={`text-lg font-extrabold tracking-tight ${c.navy}`}>AquaPure</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSavedOnly((v) => !v)}
                          className={`w-9 h-9 rounded-full flex items-center justify-center ${
                            savedOnly ? 'bg-red-500/15 text-red-500' : `${c.alt} ${c.sub}`
                          }`}
                        >
                          <Heart className={`w-4 h-4 ${savedOnly ? 'fill-current' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDark((d) => !d)}
                          className={`w-9 h-9 rounded-full flex items-center justify-center ${c.alt}`}
                        >
                          {dark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className={`w-4 h-4 ${c.sub}`} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setScreen('cart')}
                          className={`relative w-9 h-9 rounded-full flex items-center justify-center ${c.accentSoft}`}
                        >
                          <ShoppingBag className="w-4 h-4" />
                          {cartCount > 0 && (
                            <span className={`absolute -top-0.5 -right-0.5 min-w-4 h-4 px-1 rounded-full text-[9px] font-extrabold flex items-center justify-center ${c.accentBg}`}>
                              {cartCount}
                            </span>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className={`flex items-center gap-2 px-3 h-10 rounded-xl ${c.alt}`}>
                      <Search className={`w-4 h-4 shrink-0 ${c.muted}`} />
                      <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search RO purifiers, filters, SKUs..."
                        className={`flex-1 bg-transparent text-xs outline-none ${c.text} placeholder:${c.muted}`}
                      />
                      {search && (
                        <button type="button" onClick={() => setSearch('')}>
                          <X className={`w-3.5 h-3.5 ${c.muted}`} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto px-3.5 pt-3 pb-20 space-y-4">
                    {/* Hero Banner */}
                    {selectedCat === 'all' && !search && !savedOnly && sortMode === 'default' && (
                      <>
                        <div
                          onClick={() => setSelectedCat('cat_ro_purifiers')}
                          className="relative h-40 rounded-2xl overflow-hidden cursor-pointer shadow-md"
                        >
                          <img src={ASSET_IMAGES.heroKitchen} alt="Hero" className="w-full h-full object-cover" />
                          <div className="absolute inset-0 bg-gradient-to-r from-[#071529]/90 via-[#071529]/60 to-transparent" />
                          <div className="absolute inset-y-0 left-0 w-[76%] p-4 flex flex-col justify-between">
                            <div className="space-y-1">
                              <div className="flex items-center gap-1 text-[#93C5FD] text-[10px] font-semibold">
                                <Sparkles className="w-3 h-3" /> Horizon 2026 Series
                              </div>
                              <h3 className="text-white text-lg font-extrabold leading-tight">
                                Pure mineral water on tap
                              </h3>
                              <p className="text-[#D3E1F2] text-[11px] leading-snug">
                                Free delivery above ₹5,000 and doorstep installation.
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1 self-start bg-[#0066E6] text-white text-[11px] font-bold px-3 py-1.5 rounded-full">
                              Shop RO Systems <ArrowRight className="w-3 h-3" />
                            </span>
                          </div>
                        </div>

                        {/* Trust Strip */}
                        <div className={`grid grid-cols-3 py-2.5 px-1 rounded-xl border ${c.card} text-[9.5px] font-bold ${c.sub}`}>
                          <div className="flex items-center justify-center gap-1">
                            <Truck className={`w-3.5 h-3.5 ${c.accent}`} /> Free ₹5k+
                          </div>
                          <div className={`flex items-center justify-center gap-1 border-x ${c.border}`}>
                            <ShieldCheck className={`w-3.5 h-3.5 ${c.accent}`} /> Razorpay
                          </div>
                          <div className="flex items-center justify-center gap-1">
                            <Wrench className={`w-3.5 h-3.5 ${c.accent}`} /> Expert Install
                          </div>
                        </div>
                      </>
                    )}

                    {/* Quick Category Icon Rail */}
                    <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-0.5">
                      {CATEGORY_ICONS.map(({ id, label, Icon }) => {
                        const active = selectedCat === id && !savedOnly;
                        return (
                          <button
                            key={id}
                            type="button"
                            onClick={() => {
                              setSavedOnly(false);
                              setSelectedCat(active ? 'all' : id);
                            }}
                            className="flex flex-col items-center gap-1.5 shrink-0 w-14"
                          >
                            <div
                              className={`w-12 h-12 rounded-2xl border flex items-center justify-center transition-colors ${
                                active ? `${c.accentBg} border-transparent` : `${c.card} ${c.accent}`
                              }`}
                            >
                              <Icon className="w-5 h-5" />
                            </div>
                            <span className={`text-[10px] font-semibold truncate w-full text-center ${active ? c.accent : c.sub}`}>
                              {label}
                            </span>
                          </button>
                        );
                      })}
                    </div>

                    {/* Section Header + Sort Chips */}
                    <div className="space-y-2">
                      <div className="flex items-end justify-between">
                        <div>
                          <h3 className={`text-[15px] font-extrabold ${c.text}`}>
                            {savedOnly
                              ? 'Saved Wishlist'
                              : selectedCat === 'all'
                              ? 'All Products'
                              : categories.find((x) => x.id === selectedCat)?.name || 'Catalog'}
                          </h3>
                          <p className={`text-[11px] ${c.muted}`}>{filtered.length} items available</p>
                        </div>
                        {(savedOnly || selectedCat !== 'all' || search || sortMode !== 'default') && (
                          <button
                            type="button"
                            onClick={() => {
                              setSavedOnly(false);
                              setSelectedCat('all');
                              setSearch('');
                              setSortMode('default');
                            }}
                            className={`text-[11px] font-bold ${c.accent}`}
                          >
                            Reset
                          </button>
                        )}
                      </div>

                      <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                        {[
                          { key: 'default' as SortMode, label: 'All' },
                          { key: 'featured' as SortMode, label: 'Featured' },
                          { key: 'bestseller' as SortMode, label: 'Best Sellers' },
                          { key: 'price_asc' as SortMode, label: 'Price: Low' },
                          { key: 'price_desc' as SortMode, label: 'Price: High' },
                          { key: 'rating' as SortMode, label: 'Top Rated' },
                        ].map((opt) => (
                          <button
                            key={opt.key}
                            type="button"
                            onClick={() => setSortMode(opt.key)}
                            className={`px-3 py-1.5 rounded-full text-[11px] font-semibold border whitespace-nowrap shrink-0 ${
                              sortMode === opt.key
                                ? dark
                                  ? 'bg-sky-400 text-slate-950 border-sky-400'
                                  : 'bg-[#0A1D37] text-white border-[#0A1D37]'
                                : `${c.card} ${c.sub}`
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* 2-Column Product Grid */}
                    <div className="grid grid-cols-2 gap-2.5">
                      {filtered.slice(0, 12).map((item) => {
                        const isSaved = savedIds.includes(item.id);
                        const qty = cart.find((x) => x.product.id === item.id)?.qty || 0;
                        return (
                          <div
                            key={item.id}
                            onClick={() => {
                              setActiveProduct(item);
                              setDetailQty(1);
                            }}
                            className={`rounded-2xl border p-2 flex flex-col gap-2 cursor-pointer ${c.card}`}
                          >
                            <div className="relative h-28 rounded-xl overflow-hidden bg-slate-100">
                              <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSaved(item.id);
                                }}
                                className={`absolute top-1.5 right-1.5 w-7 h-7 rounded-full flex items-center justify-center ${
                                  dark ? 'bg-slate-950/75' : 'bg-white/95'
                                }`}
                              >
                                <Heart
                                  className={`w-3.5 h-3.5 ${
                                    isSaved ? 'text-red-500 fill-red-500' : c.sub
                                  }`}
                                />
                              </button>
                            </div>
                            <div className="flex-1 space-y-0.5">
                              <p className={`text-[10px] truncate tabular-nums ${c.muted}`}>
                                {item.sku} · {item.specifications?.flowRate || 'OEM'}
                              </p>
                              <p className={`text-[12px] font-bold leading-snug line-clamp-2 min-h-[32px] ${c.text}`}>
                                {item.name}
                              </p>
                              <div className="flex items-center gap-1 text-[10px]">
                                <Star className="w-3 h-3 text-amber-400 fill-amber-400" />
                                <span className={`font-semibold tabular-nums ${c.sub}`}>
                                  {(item.rating || 4.7).toFixed(1)}
                                </span>
                                <span className={c.muted}>· {item.warrantyMonths}m</span>
                              </div>
                            </div>
                            <div className={`flex items-center justify-between pt-1.5 border-t ${c.border}`}>
                              <span className={`text-[13px] font-extrabold tabular-nums ${c.navy}`}>
                                {formatInr(item.retailPrice)}
                              </span>
                              {qty > 0 ? (
                                <div
                                  onClick={(e) => e.stopPropagation()}
                                  className={`flex items-center h-7 rounded-lg px-0.5 ${c.accentBg}`}
                                >
                                  <button type="button" onClick={() => updateCartQty(item.id, qty - 1)} className="w-5 h-7 flex items-center justify-center">
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span className="text-[11px] font-extrabold px-1 tabular-nums">{qty}</span>
                                  <button type="button" onClick={() => addToCart(item, 1)} className="w-5 h-7 flex items-center justify-center">
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    addToCart(item, 1);
                                  }}
                                  className={`h-7 px-2 rounded-lg text-[10.5px] font-extrabold flex items-center gap-0.5 border border-current ${c.accentSoft}`}
                                >
                                  <Plus className="w-3 h-3" /> Add
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Sticky Mini-Cart Bar */}
                  {cartCount > 0 && (
                    <button
                      type="button"
                      onClick={() => setScreen('cart')}
                      className="absolute left-3 right-3 bottom-2.5 bg-[#0A1D37] text-white rounded-2xl px-3.5 py-2.5 flex items-center justify-between shadow-xl z-10"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-[#0066E6] flex items-center justify-center">
                          <ShoppingBag className="w-4 h-4 text-white" />
                        </div>
                        <div className="text-left">
                          <p className="text-xs font-extrabold tabular-nums">
                            {cartCount} item{cartCount === 1 ? '' : 's'} · {formatInr(cartSubtotal)}
                          </p>
                          <p className="text-[10px] text-sky-300">
                            {toast || (cartSubtotal >= 5000 ? 'Free delivery unlocked' : 'Tap to checkout')}
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-bold flex items-center gap-1">
                        View Cart <ArrowRight className="w-3.5 h-3.5" />
                      </span>
                    </button>
                  )}
                </>
              )}

              {/* 3. CART & CHECKOUT */}
              {screen === 'cart' && (
                <>
                  <div className={`px-4 py-3 border-b ${c.header} shrink-0`}>
                    <h2 className={`text-lg font-extrabold ${c.navy}`}>Cart &amp; Checkout</h2>
                    {cartCount > 0 && (
                      <p className={`text-[11px] ${c.muted}`}>
                        {cartCount} item{cartCount === 1 ? '' : 's'} · {deliveryFee === 0 ? 'Free delivery unlocked' : 'Free delivery above ₹5,000'}
                      </p>
                    )}
                  </div>
                  {cart.length === 0 ? (
                    <div className="flex-1 flex flex-col items-center justify-center p-8 text-center gap-3">
                      <div className={`w-16 h-16 rounded-full flex items-center justify-center ${c.accentSoft}`}>
                        <ShoppingBag className="w-7 h-7" />
                      </div>
                      <h3 className={`text-base font-extrabold ${c.text}`}>Your bag is empty</h3>
                      <p className={`text-xs ${c.muted}`}>Add purifiers or filter kits to continue.</p>
                      <button
                        type="button"
                        onClick={() => setScreen('store')}
                        className={`mt-2 px-5 py-2.5 rounded-xl text-xs font-bold ${c.accentBg}`}
                      >
                        Browse Products
                      </button>
                    </div>
                  ) : (
                    <>
                      <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                        {/* Free Delivery Progress */}
                        <div className={`rounded-2xl border p-3 space-y-2 ${c.card}`}>
                          <div className="flex items-center gap-2 text-xs font-bold">
                            <Truck className={`w-4 h-4 ${deliveryFee === 0 ? 'text-emerald-500' : c.accent}`} />
                            <span className={deliveryFee === 0 ? 'text-emerald-500' : c.text}>
                              {deliveryFee === 0
                                ? 'Free doorstep delivery unlocked'
                                : `Add ${formatInr(5000 - cartSubtotal)} more for free delivery`}
                            </span>
                          </div>
                          <div className={`h-1.5 rounded-full overflow-hidden ${c.alt}`}>
                            <div
                              className={`h-full rounded-full ${deliveryFee === 0 ? 'bg-emerald-500' : 'bg-[#0066E6]'}`}
                              style={{ width: `${Math.min(100, Math.round((cartSubtotal / 5000) * 100))}%` }}
                            />
                          </div>
                        </div>

                        {/* Items */}
                        <div className={`rounded-2xl border overflow-hidden ${c.card}`}>
                          {cart.map(({ product, qty }, idx) => (
                            <div key={product.id} className={`p-3 space-y-2.5 ${idx < cart.length - 1 ? `border-b ${c.border}` : ''}`}>
                              <div className="flex gap-2.5 items-center">
                                <img src={product.imageUrl} alt={product.name} className="w-14 h-14 rounded-xl object-cover shrink-0" />
                                <div className="flex-1 min-w-0">
                                  <p className={`text-[10px] ${c.muted}`}>{product.sku}</p>
                                  <p className={`text-xs font-bold line-clamp-2 ${c.text}`}>{product.name}</p>
                                  <p className={`text-[11px] tabular-nums ${c.sub}`}>{formatInr(product.retailPrice)} each</p>
                                </div>
                              </div>
                              <div className="flex items-center justify-between">
                                <div className={`flex items-center rounded-lg h-8 ${c.alt}`}>
                                  <button type="button" onClick={() => updateCartQty(product.id, qty - 1)} className={`w-8 h-8 flex items-center justify-center ${c.text}`}>
                                    <Minus className="w-3.5 h-3.5" />
                                  </button>
                                  <span className={`min-w-6 text-center text-xs font-extrabold tabular-nums ${c.text}`}>{qty}</span>
                                  <button type="button" onClick={() => updateCartQty(product.id, qty + 1)} className={`w-8 h-8 flex items-center justify-center ${c.text}`}>
                                    <Plus className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                                <div className="flex items-center gap-2.5">
                                  <span className={`text-sm font-extrabold tabular-nums ${c.navy}`}>{formatInr(product.retailPrice * qty)}</span>
                                  <button type="button" onClick={() => updateCartQty(product.id, 0)} className="w-8 h-8 rounded-lg bg-red-500/12 text-red-500 flex items-center justify-center">
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Promo */}
                        <div className={`rounded-2xl border p-3 space-y-2.5 ${c.card}`}>
                          <div className={`flex items-center gap-1.5 text-xs font-extrabold ${c.text}`}>
                            <Tag className={`w-3.5 h-3.5 ${c.accent}`} /> Offers &amp; Promo Code
                          </div>
                          <div className="flex gap-2">
                            <input
                              value={promoCode}
                              onChange={(e) => setPromoCode(e.target.value.toUpperCase())}
                              placeholder="AQUA10 or PURE500"
                              className={`flex-1 h-9 px-3 rounded-xl text-xs border outline-none ${c.alt} ${c.border} ${c.text}`}
                            />
                            <button
                              type="button"
                              onClick={() => {
                                if (promoCode === 'AQUA10' || promoCode === 'PURE500') {
                                  setAppliedPromo(promoCode);
                                  showNotice(`${promoCode} applied`);
                                }
                              }}
                              className="px-3.5 h-9 rounded-xl bg-[#0A1D37] text-white text-xs font-bold"
                            >
                              Apply
                            </button>
                          </div>
                          <div className="flex gap-1.5">
                            {['AQUA10', 'PURE500'].map((code) => (
                              <button
                                key={code}
                                type="button"
                                onClick={() => {
                                  setPromoCode(code);
                                  setAppliedPromo(code);
                                }}
                                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                                  appliedPromo === code ? `${c.accentSoft} border-current` : `${c.alt} ${c.border} ${c.sub}`
                                }`}
                              >
                                {code} · {code === 'AQUA10' ? '10% off' : '₹500 off'}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Payment Method */}
                        <div className={`rounded-2xl border p-3 space-y-2 ${c.card}`}>
                          <p className={`text-xs font-extrabold ${c.text}`}>Payment Method</p>
                          {[
                            { key: 'razorpay' as const, label: 'Razorpay Secure Checkout', sub: 'UPI, Cards & NetBanking', Icon: CreditCard },
                            { key: 'cod' as const, label: 'Cash on Delivery', sub: 'Pay upon doorstep inspection', Icon: Banknote },
                          ].map(({ key, label, sub, Icon }) => {
                            const active = paymentMethod === key;
                            return (
                              <button
                                key={key}
                                type="button"
                                onClick={() => setPaymentMethod(key)}
                                className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border text-left ${
                                  active ? `${c.accentSoft} border-current` : `${c.alt} ${c.border}`
                                }`}
                              >
                                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${active ? c.accentBg : c.card}`}>
                                  <Icon className="w-4 h-4" />
                                </div>
                                <div className="flex-1 min-w-0">
                                  <p className={`text-xs font-bold ${c.text}`}>{label}</p>
                                  <p className={`text-[10px] ${c.muted}`}>{sub}</p>
                                </div>
                              </button>
                            );
                          })}
                          <div className={`pt-2 border-t ${c.border} space-y-1 text-xs`}>
                            <div className="flex justify-between">
                              <span className={c.sub}>Subtotal</span>
                              <span className={`font-semibold tabular-nums ${c.text}`}>{formatInr(cartSubtotal)}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className={c.sub}>Delivery</span>
                              <span className={`font-semibold ${deliveryFee === 0 ? 'text-emerald-500' : c.text}`}>
                                {deliveryFee === 0 ? 'Free' : formatInr(deliveryFee)}
                              </span>
                            </div>
                            {discount > 0 && (
                              <div className="flex justify-between text-emerald-500 font-bold">
                                <span>Discount</span>
                                <span className="tabular-nums">-{formatInr(discount)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Sticky Checkout Footer */}
                      <div className={`px-4 py-3 border-t ${c.header} flex items-center gap-3 shrink-0`}>
                        <div>
                          <p className={`text-[10px] font-semibold ${c.muted}`}>Total Payable</p>
                          <p className={`text-lg font-extrabold tabular-nums leading-tight ${c.navy}`}>{formatInr(cartTotal)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            const orderNo = `AQP-2026-${Math.floor(1000 + Math.random() * 9000)}`;
                            setOrders((prev) => [
                              {
                                id: `ord_${Date.now()}`,
                                orderNumber: orderNo,
                                totalAmount: cartTotal,
                                orderStatus: 'placed',
                                paymentMethod,
                                paymentStatus: paymentMethod === 'razorpay' ? 'paid' : 'pending',
                                items: cart.map((i) => ({ name: i.product.name, quantity: i.qty })),
                                trackingNote: 'Order received · Preparing dispatch',
                              },
                              ...prev,
                            ]);
                            setCart([]);
                            setAppliedPromo('');
                            setScreen('orders');
                          }}
                          className={`flex-1 h-11 rounded-xl text-sm font-bold ${c.accentBg}`}
                        >
                          {paymentMethod === 'razorpay' ? 'Pay Now' : 'Place Order'}
                        </button>
                      </div>
                    </>
                  )}
                </>
              )}

              {/* 4. SERVICE DESK */}
              {screen === 'service' && (
                <>
                  <div className={`px-4 py-3 border-b ${c.header} flex items-center justify-between shrink-0`}>
                    <div>
                      <h2 className={`text-lg font-extrabold leading-tight ${c.navy}`}>Service Desk</h2>
                      <p className={`text-[11px] ${c.muted}`}>Book certified technician visits</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setServiceAddr('MG Road, Bengaluru, Karnataka 560001')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold ${c.accentSoft}`}
                    >
                      <Navigation className="w-3 h-3" /> Use GPS
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                    {/* Guarantee Strip */}
                    <div className={`grid grid-cols-3 py-2.5 px-1 rounded-xl border ${c.card} text-[9.5px] font-bold ${c.sub}`}>
                      <div className="flex items-center justify-center gap-1">
                        <ShieldCheck className={`w-3.5 h-3.5 ${c.accent}`} /> Verified Techs
                      </div>
                      <div className={`flex items-center justify-center gap-1 border-x ${c.border}`}>
                        <Clock className={`w-3.5 h-3.5 ${c.accent}`} /> Same-Day
                      </div>
                      <div className="flex items-center justify-center gap-1">
                        <CheckCircle2 className={`w-3.5 h-3.5 ${c.accent}`} /> 90-Day War.
                      </div>
                    </div>

                    {lastBooking ? (
                      <div className={`rounded-2xl border p-4 space-y-3 shadow-md ${c.card}`}>
                        <div className="flex items-center gap-2.5">
                          <div className="w-10 h-10 rounded-full bg-emerald-500/15 text-emerald-500 flex items-center justify-center">
                            <CheckCircle2 className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className={`text-sm font-extrabold ${c.text}`}>Service Booking Confirmed</h3>
                            <p className={`text-[11px] tabular-nums ${c.muted}`}>ID: {lastBooking.id}</p>
                          </div>
                        </div>
                        <div className={`border-y py-2.5 space-y-1.5 text-xs ${c.border}`}>
                          {[
                            ['Service', formatServiceLabel(lastBooking.serviceType)],
                            ['Model', lastBooking.productName],
                            ['Contact', `${lastBooking.customerName} · ${lastBooking.phone}`],
                            ['Schedule', `${lastBooking.preferredDate} · ${lastBooking.preferredSlot}`],
                            ['Address', lastBooking.address],
                            ['Map Pin', lastBooking.coords],
                          ].map(([k, v]) => (
                            <div key={k} className="flex gap-2">
                              <span className={`w-16 shrink-0 ${c.muted}`}>{k}</span>
                              <span className={`font-semibold ${c.text}`}>{v}</span>
                            </div>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => setLastBooking(null)}
                          className={`w-full h-11 rounded-xl text-xs font-bold ${c.accentBg}`}
                        >
                          Book Another Service
                        </button>
                      </div>
                    ) : (
                      <>
                        {/* Map Card Preview */}
                        <div className={`rounded-2xl border overflow-hidden ${c.card}`}>
                          <div className="relative h-36 bg-gradient-to-br from-[#DCE8F5] via-[#EBF2F8] to-[#D4E4D8] flex items-center justify-center">
                            <div className="absolute inset-0 opacity-30 bg-[radial-gradient(#0066E6_1px,transparent_1px)] [background-size:16px_16px]" />
                            <div className="relative flex flex-col items-center">
                              <div className="w-8 h-8 rounded-full bg-[#0066E6] text-white flex items-center justify-center shadow-lg">
                                <MapPin className="w-4 h-4" />
                              </div>
                              <div className="w-2.5 h-1 rounded-full bg-black/25 mt-0.5" />
                            </div>
                          </div>
                          <div className={`px-3 py-2 flex items-center gap-1.5 text-[11px] ${c.alt} ${c.sub}`}>
                            <MapPin className={`w-3.5 h-3.5 shrink-0 ${c.accent}`} />
                            <span className="truncate tabular-nums">12.9716, 77.5946 · OpenStreetMap pin active</span>
                          </div>
                        </div>

                        {/* Form */}
                        <div className={`rounded-2xl border p-3.5 space-y-3 ${c.card}`}>
                          <p className={`text-sm font-extrabold ${c.text}`}>Visit Details</p>
                          <div className="grid grid-cols-2 gap-2">
                            {SERVICE_TYPES.map(({ key, label, Icon }) => {
                              const active = serviceType === key;
                              return (
                                <button
                                  key={key}
                                  type="button"
                                  onClick={() => setServiceType(key)}
                                  className={`h-11 rounded-xl border px-3 flex items-center gap-2 text-xs font-bold ${
                                    active ? `${c.accentSoft} border-current` : `${c.alt} ${c.border} ${c.text}`
                                  }`}
                                >
                                  <Icon className="w-4 h-4" /> {label}
                                </button>
                              );
                            })}
                          </div>

                          <div className="space-y-1">
                            <span className={`text-[11px] font-semibold ${c.sub}`}>Purifier Model</span>
                            <button
                              type="button"
                              onClick={() => setModelPickerOpen(true)}
                              className={`w-full h-11 px-3 rounded-xl border flex items-center justify-between text-xs ${c.alt} ${c.border} ${c.text}`}
                            >
                              <span className="truncate">{serviceModel}</span>
                              <ChevronDown className={`w-4 h-4 shrink-0 ${c.muted}`} />
                            </button>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <input
                              value={serviceName}
                              onChange={(e) => setServiceName(e.target.value)}
                              placeholder="Name"
                              className={`h-10 px-3 rounded-xl border text-xs outline-none ${c.alt} ${c.border} ${c.text}`}
                            />
                            <input
                              value={servicePhone}
                              onChange={(e) => setServicePhone(e.target.value)}
                              placeholder="Phone"
                              className={`h-10 px-3 rounded-xl border text-xs outline-none ${c.alt} ${c.border} ${c.text}`}
                            />
                          </div>

                          <div className={`flex items-center gap-2 h-10 px-3 rounded-xl border ${c.alt} ${c.border}`}>
                            <Calendar className={`w-3.5 h-3.5 ${c.muted}`} />
                            <input
                              value={serviceDate}
                              onChange={(e) => setServiceDate(e.target.value)}
                              className={`flex-1 bg-transparent text-xs outline-none ${c.text}`}
                            />
                          </div>

                          <div className="flex gap-1.5 overflow-x-auto no-scrollbar">
                            {TIME_SLOTS.map((slot) => (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => setServiceSlot(slot)}
                                className={`px-2.5 py-1.5 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                                  serviceSlot === slot
                                    ? dark
                                      ? 'bg-sky-400 text-slate-950'
                                      : 'bg-[#0A1D37] text-white'
                                    : `${c.alt} ${c.sub}`
                                }`}
                              >
                                {slot}
                              </button>
                            ))}
                          </div>

                          <textarea
                            value={serviceAddr}
                            onChange={(e) => setServiceAddr(e.target.value)}
                            rows={2}
                            placeholder="Complete service address"
                            className={`w-full p-2.5 rounded-xl border text-xs outline-none resize-none ${c.alt} ${c.border} ${c.text}`}
                          />
                          <input
                            value={serviceNotes}
                            onChange={(e) => setServiceNotes(e.target.value)}
                            placeholder="Optional notes (water source, gate code)"
                            className={`w-full h-10 px-3 rounded-xl border text-xs outline-none ${c.alt} ${c.border} ${c.text}`}
                          />

                          <button
                            type="button"
                            onClick={() => {
                              const rec: PreviewServiceBooking = {
                                id: `SVC-${Math.floor(10000 + Math.random() * 90000)}`,
                                serviceType,
                                productName: serviceModel,
                                customerName: serviceName || 'Customer',
                                phone: servicePhone || '9876543210',
                                preferredDate: serviceDate,
                                preferredSlot: serviceSlot,
                                address: serviceAddr,
                                coords: '12.9716, 77.5946',
                                notes: serviceNotes || undefined,
                                status: 'Requested',
                              };
                              setLastBooking(rec);
                              setServiceHistory((prev) => [rec, ...prev]);
                            }}
                            className={`w-full h-11 rounded-xl text-xs font-bold ${c.accentBg}`}
                          >
                            Confirm Service Booking
                          </button>
                        </div>
                      </>
                    )}

                    {serviceHistory.length > 0 && (
                      <div className="space-y-2 pt-1">
                        <p className={`text-sm font-extrabold ${c.text}`}>Service History</p>
                        {serviceHistory.map((h) => (
                          <div key={h.id} className={`rounded-2xl border p-3 space-y-1 text-xs ${c.card}`}>
                            <div className="flex justify-between font-bold">
                              <span className={c.accent}>{formatServiceLabel(h.serviceType)}</span>
                              <span className="text-emerald-500">{h.status}</span>
                            </div>
                            <p className={`font-bold ${c.text}`}>{h.productName}</p>
                            <p className={`text-[11px] tabular-nums ${c.sub}`}>{h.preferredDate} · {h.preferredSlot}</p>
                            <p className={`text-[11px] ${c.muted}`}>{h.address}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Model Picker Bottom Sheet */}
                  {modelPickerOpen && (
                    <div className="absolute inset-0 bg-black/55 z-30 flex items-end">
                      <div className={`w-full max-h-[65%] rounded-t-3xl flex flex-col ${c.card} border-0`}>
                        <div className={`px-4 py-3 border-b ${c.border} flex items-center justify-between`}>
                          <span className={`text-sm font-extrabold ${c.text}`}>Select Purifier Model</span>
                          <button type="button" onClick={() => setModelPickerOpen(false)}>
                            <X className={`w-4 h-4 ${c.sub}`} />
                          </button>
                        </div>
                        <div className="overflow-y-auto p-3 space-y-1.5">
                          {catalog.slice(0, 14).map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => {
                                setServiceModel(p.name);
                                setModelPickerOpen(false);
                              }}
                              className={`w-full text-left p-2.5 rounded-xl border ${
                                serviceModel === p.name ? `${c.accentSoft} border-current` : `${c.alt} border-transparent`
                              }`}
                            >
                              <p className={`text-xs font-bold truncate ${c.text}`}>{p.name}</p>
                              <p className={`text-[10px] ${c.muted}`}>{p.sku} · {p.categoryName}</p>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </>
              )}

              {/* 5. ORDERS */}
              {screen === 'orders' && (
                <>
                  <div className={`px-4 py-3 border-b ${c.header} shrink-0`}>
                    <h2 className={`text-lg font-extrabold ${c.navy}`}>Orders</h2>
                    <p className={`text-[11px] ${c.muted}`}>{orders.length} order{orders.length === 1 ? '' : 's'} placed</p>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                    {orders.map((o) => (
                      <div key={o.id} className={`rounded-2xl border p-3.5 space-y-2.5 ${c.card}`}>
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className={`text-sm font-extrabold tabular-nums ${c.text}`}>{o.orderNumber}</p>
                            <p className={`text-[11px] ${c.muted}`}>
                              {o.paymentMethod === 'razorpay' ? 'Razorpay' : 'COD'} · {o.paymentStatus === 'paid' ? 'Paid' : 'Pending'}
                            </p>
                          </div>
                          <span className={`text-[11px] font-bold capitalize ${c.accent}`}>{o.orderStatus}</span>
                        </div>
                        <OrderTrack status={o.orderStatus} dark={dark} />
                        <div className={`pt-2 border-t ${c.border} space-y-0.5`}>
                          {o.items.map((it, idx) => (
                            <p key={idx} className={`text-xs ${c.sub}`}>{it.quantity} × {it.name}</p>
                          ))}
                        </div>
                        {o.trackingNote && (
                          <p className={`text-[11px] font-semibold px-2.5 py-1.5 rounded-lg ${c.accentSoft}`}>
                            {o.trackingNote}
                          </p>
                        )}
                        <div className={`pt-2 border-t ${c.border} flex items-center justify-between`}>
                          <span className={`text-[11px] ${c.muted}`}>Order Total</span>
                          <span className={`text-base font-extrabold tabular-nums ${c.navy}`}>{formatInr(o.totalAmount)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              {/* 6. ACCOUNT */}
              {screen === 'account' && (
                <>
                  <div className={`px-4 py-3 border-b ${c.header} shrink-0`}>
                    <h2 className={`text-lg font-extrabold ${c.navy}`}>Account</h2>
                    <p className={`text-[11px] ${c.muted}`}>Profile, notifications &amp; settings</p>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                    {!firebaseUser ? (
                      <div className={`rounded-2xl border p-3.5 space-y-3 ${c.card}`}>
                        <div className={`grid grid-cols-2 gap-1 p-1 rounded-xl ${c.alt}`}>
                          {[
                            { k: 'login' as const, l: 'Sign In' },
                            { k: 'signup' as const, l: 'Create Account' },
                          ].map((t) => (
                            <button
                              key={t.k}
                              type="button"
                              onClick={() => {
                                setPreviewAuthMode(t.k);
                                setAuthError('');
                              }}
                              className={`py-1.5 rounded-lg text-[11px] font-bold ${
                                previewAuthMode === t.k ? `${c.card} ${c.navy} border-0 shadow-xs` : c.sub
                              }`}
                            >
                              {t.l}
                            </button>
                          ))}
                        </div>

                        {authError && (
                          <div className="p-2.5 rounded-xl bg-red-500/12 border border-red-500/30 text-[11px] text-red-500 font-medium">
                            {authError}
                          </div>
                        )}

                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={async () => {
                            setAuthError('');
                            setAuthBusy(true);
                            try {
                              await signInWithGoogle('customer');
                              showNotice('Signed in with Google');
                            } catch (err) {
                              setAuthError(formatPreviewAuthError(err));
                            } finally {
                              setAuthBusy(false);
                            }
                          }}
                          className={`w-full h-11 rounded-xl border flex items-center justify-center gap-2.5 text-xs font-bold transition-colors disabled:opacity-60 ${
                            dark
                              ? 'bg-[#1A2B42] border-[#2D4363] text-slate-100'
                              : 'bg-white border-slate-300 text-slate-900'
                          }`}
                        >
                          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                            <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                            <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                            <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                            <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                          </svg>
                          <span>
                            {authBusy
                              ? 'Connecting to Google...'
                              : previewAuthMode === 'login'
                              ? 'Continue with Google'
                              : 'Sign up with Google'}
                          </span>
                        </button>

                        <div className="flex items-center gap-2">
                          <div className={`flex-1 h-px ${dark ? 'bg-slate-700' : 'bg-slate-200'}`} />
                          <span className={`text-[10px] font-semibold ${c.muted}`}>or continue with email</span>
                          <div className={`flex-1 h-px ${dark ? 'bg-slate-700' : 'bg-slate-200'}`} />
                        </div>

                        {previewAuthMode === 'signup' && (
                          <input
                            value={authName}
                            onChange={(e) => setAuthName(e.target.value)}
                            placeholder="Full Name"
                            className={`w-full h-10 px-3 rounded-xl border text-xs outline-none ${c.alt} ${c.border} ${c.text}`}
                          />
                        )}
                        <input
                          type="email"
                          value={authEmail}
                          onChange={(e) => setAuthEmail(e.target.value)}
                          placeholder="name@example.com"
                          className={`w-full h-10 px-3 rounded-xl border text-xs outline-none ${c.alt} ${c.border} ${c.text}`}
                        />
                        <input
                          type="password"
                          value={authPassword}
                          onChange={(e) => setAuthPassword(e.target.value)}
                          placeholder="Minimum 6 characters"
                          className={`w-full h-10 px-3 rounded-xl border text-xs outline-none ${c.alt} ${c.border} ${c.text}`}
                        />
                        <button
                          type="button"
                          disabled={authBusy}
                          onClick={async () => {
                            if (!authEmail.trim() || !authEmail.includes('@') || authPassword.length < 6) {
                              setAuthError('Enter a valid email and password (min 6 characters).');
                              return;
                            }
                            setAuthError('');
                            setVerifyNotice(null);
                            setAuthBusy(true);
                            const submittedEmail = authEmail.trim();
                            try {
                              if (previewAuthMode === 'login') {
                                await signInEmail(submittedEmail, authPassword);
                                setAuthPassword('');
                                showNotice('Signed in');
                              } else {
                                await registerEmail({
                                  email: submittedEmail,
                                  password: authPassword,
                                  displayName: authName.trim() || submittedEmail.split('@')[0],
                                  role: 'customer',
                                });
                                setAuthPassword('');
                                setAuthName('');
                                setResendCooldown(30);
                                setVerifyNotice({
                                  tone: 'info',
                                  text: `Verification link sent to ${submittedEmail}. Check your Inbox and Spam/Junk folder, click the link, then tap "I Verified — Refresh".`,
                                });
                                showNotice('Verification email sent');
                              }
                            } catch (err) {
                              setAuthError(formatPreviewAuthError(err));
                            } finally {
                              setAuthBusy(false);
                            }
                          }}
                          className={`w-full h-10 rounded-xl text-xs font-bold disabled:opacity-60 ${c.accentBg}`}
                        >
                          {authBusy
                            ? 'Processing...'
                            : previewAuthMode === 'login'
                            ? 'Sign In'
                            : 'Sign Up & Verify Email'}
                        </button>
                      </div>
                    ) : (
                      <div className={`rounded-2xl border p-3.5 space-y-3 ${c.card}`}>
                        <div className="flex items-center gap-3">
                          {firebaseUser.photoURL ? (
                            <img
                              src={firebaseUser.photoURL}
                              alt={firebaseUser.displayName || 'Profile'}
                              className="w-12 h-12 rounded-full object-cover shrink-0"
                            />
                          ) : (
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center text-base font-extrabold ${c.accentSoft}`}>
                              {(firebaseUser.displayName || firebaseUser.email || 'AP').slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <p className={`text-sm font-extrabold truncate ${c.text}`}>
                              {firebaseUser.displayName || 'AquaPure Member'}
                            </p>
                            <p className={`text-[11px] truncate ${c.muted}`}>
                              {firebaseUser.email}
                            </p>
                            <div className={`flex items-center gap-1 text-[11px] font-semibold mt-0.5 ${isEmailVerified ? 'text-emerald-500' : 'text-amber-500'}`}>
                              <ShieldCheck className="w-3 h-3" />{' '}
                              {isEmailVerified ? 'Verified Account' : 'Verification Pending'}
                            </div>
                          </div>
                        </div>

                        {!isEmailVerified && (
                          <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 space-y-2.5">
                            <p className={`text-[11px] leading-relaxed ${dark ? 'text-amber-200' : 'text-amber-900'}`}>
                              Verify <span className="font-bold">{firebaseUser.email}</span> to unlock checkout, wishlist sync, and service bookings. Check Inbox &amp; Spam/Junk for the link.
                            </p>

                            {verifyNotice && (
                              <div
                                className={`rounded-lg px-2.5 py-2 text-[11px] font-medium ${
                                  verifyNotice.tone === 'success'
                                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                                    : verifyNotice.tone === 'error'
                                    ? 'bg-red-500/15 text-red-500'
                                    : 'bg-sky-500/15 text-sky-700 dark:text-sky-200'
                                }`}
                              >
                                {verifyNotice.text}
                              </div>
                            )}

                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                disabled={verifyBusy !== null || resendCooldown > 0}
                                onClick={async () => {
                                  setVerifyBusy('resend');
                                  setVerifyNotice(null);
                                  try {
                                    await resendVerificationEmail();
                                    setResendCooldown(30);
                                    setVerifyNotice({
                                      tone: 'info',
                                      text: `Link re-sent to ${firebaseUser.email}. Check Inbox & Spam.`,
                                    });
                                    showNotice('Verification email resent');
                                  } catch (err) {
                                    setVerifyNotice({
                                      tone: 'error',
                                      text: formatPreviewAuthError(err),
                                    });
                                  } finally {
                                    setVerifyBusy(null);
                                  }
                                }}
                                className={`h-9 rounded-lg border text-[11px] font-bold disabled:opacity-55 ${c.card} ${c.border} ${c.text}`}
                              >
                                {verifyBusy === 'resend'
                                  ? 'Sending...'
                                  : resendCooldown > 0
                                  ? `Resend (${resendCooldown}s)`
                                  : 'Resend Link'}
                              </button>
                              <button
                                type="button"
                                disabled={verifyBusy !== null}
                                onClick={async () => {
                                  setVerifyBusy('refresh');
                                  setVerifyNotice(null);
                                  try {
                                    const verified = await refreshVerificationStatus();
                                    if (verified) {
                                      setVerifyNotice({
                                        tone: 'success',
                                        text: 'Email verified! Your account is now active.',
                                      });
                                      showNotice('Email verified!');
                                    } else {
                                      setVerifyNotice({
                                        tone: 'info',
                                        text: 'Still not verified yet. Click the link in your email first, then tap refresh again.',
                                      });
                                      showNotice('Still pending verification');
                                    }
                                  } catch (err) {
                                    setVerifyNotice({
                                      tone: 'error',
                                      text: formatPreviewAuthError(err),
                                    });
                                  } finally {
                                    setVerifyBusy(null);
                                  }
                                }}
                                className={`h-9 rounded-lg text-[11px] font-bold disabled:opacity-55 ${c.accentBg}`}
                              >
                                {verifyBusy === 'refresh' ? 'Checking...' : 'I Verified — Refresh'}
                              </button>
                            </div>
                          </div>
                        )}

                        {isEmailVerified && verifyNotice?.tone === 'success' && (
                          <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-[11px] font-semibold text-emerald-600">
                            {verifyNotice.text}
                          </div>
                        )}

                        <div className={`grid grid-cols-3 py-2.5 rounded-xl ${c.alt} text-center`}>
                          {[
                            { l: 'In Cart', v: cartCount },
                            { l: 'Saved', v: savedIds.length },
                            { l: 'Alerts', v: 2 },
                          ].map((s, idx) => (
                            <div key={s.l} className={idx > 0 ? `border-l ${c.border}` : ''}>
                              <p className={`text-base font-extrabold tabular-nums ${c.navy}`}>{s.v}</p>
                              <p className={`text-[10px] font-semibold ${c.muted}`}>{s.l}</p>
                            </div>
                          ))}
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVerifyNotice(null);
                            setResendCooldown(0);
                            logout().then(() => showNotice('Signed out'));
                          }}
                          className="w-full h-9 rounded-xl bg-red-500/12 text-red-500 text-xs font-bold"
                        >
                          Sign Out
                        </button>
                      </div>
                    )}

                    <div className={`rounded-2xl border p-3.5 space-y-2 ${c.card}`}>
                      <div className={`flex items-center gap-1.5 text-xs font-extrabold ${c.text}`}>
                        <Bell className={`w-4 h-4 ${c.accent}`} /> Updates &amp; Alerts
                      </div>
                      <div className={`p-2.5 rounded-xl ${c.accentSoft}`}>
                        <p className={`text-xs font-bold ${c.text}`}>Shipment In Transit</p>
                        <p className={`text-[11px] ${c.sub}`}>Order AQP-2026-4812 is moving to your city hub.</p>
                      </div>
                    </div>

                    <div className={`rounded-2xl border p-3.5 space-y-2 ${c.card}`}>
                      <div className={`flex items-center gap-1.5 text-xs font-extrabold ${c.text}`}>
                        <Gift className={`w-4 h-4 ${c.accent}`} /> Refer &amp; Earn ₹250
                      </div>
                      <div className={`flex items-center justify-between px-3 py-2 rounded-xl ${c.alt}`}>
                        <div>
                          <p className={`text-[10px] ${c.muted}`}>Your Invite Code</p>
                          <p className={`text-xs font-extrabold tabular-nums ${c.accent}`}>AQUA-VIP250</p>
                        </div>
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold ${c.accentSoft}`}>
                          <Share2 className="w-3 h-3" /> Share
                        </span>
                      </div>
                    </div>

                    <div className={`rounded-2xl border overflow-hidden ${c.card}`}>
                      <button
                        type="button"
                        onClick={() => setDark((d) => !d)}
                        className={`w-full px-3.5 py-3 flex items-center justify-between border-b ${c.border}`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${c.alt}`}>
                            <Moon className={`w-4 h-4 ${c.text}`} />
                          </div>
                          <span className={`text-xs font-semibold ${c.text}`}>Dark Mode</span>
                        </div>
                        <span className={`text-[11px] font-bold ${c.accent}`}>{dark ? 'On' : 'Off'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setScreen('dealer')}
                        className="w-full px-3.5 py-3 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${c.accentSoft}`}>
                            <Briefcase className="w-4 h-4" />
                          </div>
                          <div className="text-left">
                            <p className={`text-xs font-bold ${c.accent}`}>Dealer Wholesale Portal</p>
                            <p className={`text-[10px] ${c.muted}`}>Bulk MOQ pricing &amp; B2B desk</p>
                          </div>
                        </div>
                        <ChevronRight className={`w-4 h-4 ${c.accent}`} />
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* 7. DEALER B2B */}
              {screen === 'dealer' && (
                <>
                  <div className={`px-3.5 py-3 border-b ${c.header} space-y-2.5 shrink-0`}>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setScreen('store')}
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${c.alt} ${c.text}`}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h2 className={`text-base font-extrabold leading-tight ${c.navy}`}>B2B Wholesale</h2>
                        <p className={`text-[10.5px] ${c.muted}`}>Approved Partner Desk</p>
                      </div>
                    </div>
                    <div className={`grid grid-cols-3 gap-1 p-1 rounded-xl ${c.alt}`}>
                      {[
                        { k: 'catalog' as const, l: 'Wholesale' },
                        { k: 'cart' as const, l: `Bulk (${dealerCart.length})` },
                        { k: 'orders' as const, l: 'Orders' },
                      ].map((t) => (
                        <button
                          key={t.k}
                          type="button"
                          onClick={() => setDealerTab(t.k)}
                          className={`py-1.5 rounded-lg text-[11px] font-bold ${
                            dealerTab === t.k ? `${c.card} ${c.navy} shadow-xs border-0` : c.sub
                          }`}
                        >
                          {t.l}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {dealerTab === 'catalog' && (
                      <>
                        <div className="rounded-2xl bg-[#0A1D37] text-white p-3.5 space-y-1">
                          <p className="text-xs font-extrabold">Partner Bulk Pricing Active</p>
                          <p className="text-[11px] text-slate-300">Direct MOQ margins up to 35% off retail MRP.</p>
                        </div>
                        {catalog.slice(0, 8).map((item) => {
                          const savePct = Math.round(((item.retailPrice - item.wholesalePrice) / item.retailPrice) * 100);
                          return (
                            <div key={item.id} className={`rounded-2xl border p-2.5 flex gap-2.5 ${c.card}`}>
                              <img src={item.imageUrl} alt={item.name} className="w-16 h-16 rounded-xl object-cover shrink-0" />
                              <div className="flex-1 min-w-0 flex flex-col justify-between">
                                <p className={`text-[10px] tabular-nums ${c.muted}`}>
                                  {item.sku} · MOQ {item.minBulkQty || 2} · Save {savePct}%
                                </p>
                                <p className={`text-xs font-bold truncate ${c.text}`}>{item.name}</p>
                                <div className="flex items-center justify-between pt-1">
                                  <div className="flex items-baseline gap-1.5">
                                    <span className={`text-xs font-extrabold tabular-nums ${c.accent}`}>{formatInr(item.wholesalePrice)}</span>
                                    <span className={`text-[10px] line-through tabular-nums ${c.muted}`}>{formatInr(item.retailPrice)}</span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => addDealerItem(item)}
                                    className="px-2.5 py-1 rounded-lg bg-[#0A1D37] text-white text-[10px] font-bold"
                                  >
                                    + MOQ
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </>
                    )}
                    {dealerTab === 'cart' && (
                      dealerCart.length === 0 ? (
                        <p className={`text-center py-12 text-xs ${c.muted}`}>Add MOQ items from Wholesale tab.</p>
                      ) : (
                        dealerCart.map(({ product, qty }) => (
                          <div key={product.id} className={`rounded-2xl border p-3 flex items-center justify-between ${c.card}`}>
                            <div className="min-w-0 pr-2">
                              <p className={`text-xs font-bold truncate ${c.text}`}>{product.name}</p>
                              <p className={`text-[11px] tabular-nums ${c.accent}`}>{formatInr(product.wholesalePrice)} × {qty}</p>
                            </div>
                            <span className={`text-xs font-extrabold tabular-nums ${c.navy}`}>{formatInr(product.wholesalePrice * qty)}</span>
                          </div>
                        ))
                      )
                    )}
                    {dealerTab === 'orders' && (
                      <p className={`text-center py-12 text-xs ${c.muted}`}>Submitted wholesale bulk orders appear here.</p>
                    )}
                  </div>

                  {dealerTab === 'cart' && dealerCart.length > 0 && (
                    <div className={`px-4 py-3 border-t ${c.header} flex items-center gap-3 shrink-0`}>
                      <div>
                        <p className={`text-[10px] ${c.muted}`}>Net Payable</p>
                        <p className={`text-base font-extrabold tabular-nums ${c.navy}`}>{formatInr(dealerSubtotal)}</p>
                        <p className="text-[10px] font-bold text-emerald-500 tabular-nums">Save {formatInr(dealerSavings)} vs MRP</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDealerCart([]);
                          setDealerTab('orders');
                          showNotice('Bulk order submitted');
                        }}
                        className={`flex-1 h-10 rounded-xl text-xs font-bold ${c.accentBg}`}
                      >
                        Place Bulk Order
                      </button>
                    </div>
                  )}
                </>
              )}

              {/* 7. ADMIN CONSOLE */}
              {screen === 'admin' && (
                <>
                  <div className={`px-3.5 pt-2.5 pb-2.5 border-b ${c.header} space-y-2.5 shrink-0`}>
                    <div className="flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => setScreen('account')}
                        className={`w-8 h-8 rounded-full flex items-center justify-center ${c.alt} ${c.text}`}
                      >
                        <ArrowLeft className="w-4 h-4" />
                      </button>
                      <div>
                        <h2 className={`text-base font-extrabold leading-tight ${c.navy}`}>Admin Console</h2>
                        <p className={`text-[10.5px] ${c.muted}`}>
                          {orders.length} orders · {previewDealers.length} dealers · {serviceHistory.length} visits
                        </p>
                      </div>
                    </div>
                    <div className={`grid grid-cols-4 gap-1 p-1 rounded-xl ${c.alt}`}>
                      {[
                        { k: 'overview' as const, l: 'Overview' },
                        { k: 'orders' as const, l: 'Orders' },
                        { k: 'dealers' as const, l: 'Dealers' },
                        { k: 'service' as const, l: 'Service' },
                      ].map((t) => (
                        <button
                          key={t.k}
                          type="button"
                          onClick={() => setAdminTab(t.k)}
                          className={`py-1.5 rounded-lg text-[10.5px] font-bold ${
                            adminTab === t.k ? `${c.card} ${c.navy} shadow-xs border-0` : c.sub
                          }`}
                        >
                          {t.l}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
                    {adminTab === 'overview' && (
                      <>
                        <div className="grid grid-cols-2 gap-2.5">
                          {[
                            { l: 'Gross Revenue', v: formatInr(orders.reduce((s, o) => s + o.totalAmount, 0)) },
                            { l: 'Total Orders', v: String(orders.length) },
                            { l: 'Pending Dealers', v: String(previewDealers.filter((d) => d.status === 'pending').length) },
                            { l: 'Service Visits', v: String(serviceHistory.length) },
                          ].map((k) => (
                            <div key={k.l} className={`rounded-2xl border p-3 ${c.card}`}>
                              <p className={`text-[10.5px] font-semibold ${c.muted}`}>{k.l}</p>
                              <p className={`text-lg font-extrabold tabular-nums mt-0.5 ${c.navy}`}>{k.v}</p>
                            </div>
                          ))}
                        </div>
                        <div className={`rounded-2xl border p-3 space-y-2 ${c.card}`}>
                          <p className={`text-xs font-extrabold ${c.text}`}>Live Channel Status</p>
                          {[
                            { l: 'Firebase Auth & Firestore', s: 'Connected' },
                            { l: 'FCM Push Alerts', s: 'Synced' },
                            { l: 'Razorpay Checkout', s: 'Test Mode' },
                            { l: 'OpenStreetMap + GPS', s: 'Free / Active' },
                            { l: 'Email & SMS Dispatch', s: 'API Ready' },
                          ].map((row) => (
                            <div key={row.l} className={`flex items-center justify-between py-1.5 border-t ${c.border} text-[11px]`}>
                              <span className={c.sub}>{row.l}</span>
                              <span className="font-bold text-emerald-500">{row.s}</span>
                            </div>
                          ))}
                        </div>
                      </>
                    )}

                    {adminTab === 'orders' &&
                      orders.map((o) => (
                        <div key={o.id} className={`rounded-2xl border p-3 space-y-2 ${c.card}`}>
                          <div className="flex justify-between items-center">
                            <span className={`text-xs font-extrabold tabular-nums ${c.text}`}>{o.orderNumber}</span>
                            <span className={`text-xs font-extrabold tabular-nums ${c.navy}`}>{formatInr(o.totalAmount)}</span>
                          </div>
                          <OrderTrack status={o.orderStatus} dark={dark} />
                          <div className="flex gap-1.5 flex-wrap">
                            {(['confirmed', 'shipped', 'delivered'] as const).map((st) => (
                              <button
                                key={st}
                                type="button"
                                onClick={() => {
                                  setOrders((prev) =>
                                    prev.map((row) => (row.id === o.id ? { ...row, orderStatus: st } : row))
                                  );
                                  showNotice(`${o.orderNumber} → ${st}`);
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[10px] font-bold capitalize ${
                                  o.orderStatus === st ? c.accentBg : `${c.alt} ${c.sub}`
                                }`}
                              >
                                {st}
                              </button>
                            ))}
                          </div>
                        </div>
                      ))}

                    {adminTab === 'dealers' &&
                      previewDealers.map((d) => (
                        <div key={d.uid} className={`rounded-2xl border p-3 space-y-2 ${c.card}`}>
                          <div className="flex items-center justify-between">
                            <p className={`text-xs font-extrabold ${c.text}`}>{d.businessName}</p>
                            <span className={`text-[10px] font-bold capitalize ${d.status === 'approved' ? 'text-emerald-500' : d.status === 'rejected' ? 'text-red-500' : c.accent}`}>
                              {d.status}
                            </span>
                          </div>
                          <p className={`text-[10.5px] ${c.muted}`}>
                            GSTIN: {d.gstNumber} · {d.contactPerson} · {d.phone}
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewDealers((prev) =>
                                  prev.map((x) => (x.uid === d.uid ? { ...x, status: 'approved' } : x))
                                );
                                showNotice('Dealer approved & notified');
                              }}
                              className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-bold ${c.accentBg}`}
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setPreviewDealers((prev) =>
                                  prev.map((x) => (x.uid === d.uid ? { ...x, status: 'rejected' } : x))
                                );
                                showNotice('Dealer rejected');
                              }}
                              className="flex-1 py-1.5 rounded-lg text-[10.5px] font-bold bg-red-500/15 text-red-500"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      ))}

                    {adminTab === 'service' && (
                      serviceHistory.length === 0 ? (
                        <p className={`text-center py-10 text-xs ${c.muted}`}>
                          Book a visit from the Service tab to manage dispatch here.
                        </p>
                      ) : (
                        serviceHistory.map((b) => (
                          <div key={b.id} className={`rounded-2xl border p-3 space-y-1 ${c.card}`}>
                            <p className={`text-[10.5px] font-bold ${c.accent}`}>{formatServiceLabel(b.serviceType)}</p>
                            <p className={`text-xs font-extrabold ${c.text}`}>{b.productName}</p>
                            <p className={`text-[10.5px] ${c.muted}`}>{b.customerName} · {b.preferredDate} · {b.preferredSlot}</p>
                          </div>
                        ))
                      )
                    )}
                  </div>
                </>
              )}

              {/* Product Detail Sheet inside Phone */}
              {activeProduct && (
                <div className={`absolute inset-0 z-30 flex flex-col ${c.canvas}`}>
                  <div className={`px-3.5 py-2.5 border-b ${c.header} flex items-center justify-between shrink-0`}>
                    <button type="button" onClick={() => setActiveProduct(null)} className={`w-8 h-8 rounded-full flex items-center justify-center ${c.alt} ${c.text}`}>
                      <X className="w-4 h-4" />
                    </button>
                    <span className={`text-xs font-bold ${c.sub}`}>{activeProduct.sku}</span>
                    <button type="button" onClick={() => toggleSaved(activeProduct.id)} className={`w-8 h-8 rounded-full flex items-center justify-center ${c.alt}`}>
                      <Heart className={`w-4 h-4 ${savedIds.includes(activeProduct.id) ? 'text-red-500 fill-red-500' : c.sub}`} />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
                    <div className="h-52 rounded-2xl overflow-hidden bg-slate-100">
                      <img src={activeProduct.imageUrl} alt={activeProduct.name} className="w-full h-full object-cover" />
                    </div>
                    <div className={`rounded-2xl border p-3.5 space-y-1.5 ${c.card}`}>
                      <p className={`text-[11px] ${c.muted}`}>{activeProduct.categoryName} · {activeProduct.warrantyMonths} mo warranty</p>
                      <h3 className={`text-base font-extrabold leading-tight ${c.text}`}>{activeProduct.name}</h3>
                      <p className={`text-xl font-extrabold tabular-nums ${c.navy}`}>{formatInr(activeProduct.retailPrice)}</p>
                      <p className={`text-xs leading-relaxed pt-1 ${c.sub}`}>{activeProduct.description}</p>
                    </div>
                  </div>
                  <div className={`px-3.5 py-3 border-t ${c.header} flex items-center gap-2.5 shrink-0`}>
                    <div className={`flex items-center rounded-xl h-11 ${c.alt}`}>
                      <button type="button" onClick={() => setDetailQty((q) => Math.max(1, q - 1))} className={`w-9 h-11 flex items-center justify-center ${c.text}`}>
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className={`w-6 text-center text-sm font-extrabold tabular-nums ${c.text}`}>{detailQty}</span>
                      <button type="button" onClick={() => setDetailQty((q) => q + 1)} className={`w-9 h-11 flex items-center justify-center ${c.text}`}>
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(activeProduct, detailQty);
                        setActiveProduct(null);
                      }}
                      className={`flex-1 h-11 rounded-xl text-xs font-bold ${c.accentBg}`}
                    >
                      Add · {formatInr(activeProduct.retailPrice * detailQty)}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Tab Bar */}
            {isTabScreen && (
              <div className={`h-[64px] border-t grid grid-cols-5 items-center px-1 shrink-0 ${c.tab}`}>
                {[
                  { id: 'store' as PreviewScreen, label: 'Store', Icon: Home },
                  { id: 'cart' as PreviewScreen, label: 'Cart', Icon: ShoppingBag, badge: cartCount },
                  { id: 'service' as PreviewScreen, label: 'Service', Icon: Wrench },
                  { id: 'orders' as PreviewScreen, label: 'Orders', Icon: Package },
                  { id: 'account' as PreviewScreen, label: 'Account', Icon: User },
                ].map(({ id, label, Icon, badge }) => {
                  const active = screen === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        setActiveProduct(null);
                        setScreen(id);
                      }}
                      className="flex flex-col items-center justify-center gap-0.5 py-1"
                    >
                      <div
                        className={`relative w-10 h-6 rounded-full flex items-center justify-center ${
                          active ? c.accentSoft : c.muted
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {typeof badge === 'number' && badge > 0 && (
                          <span className={`absolute -top-1 right-0.5 min-w-3.5 h-3.5 px-1 rounded-full text-[8.5px] font-extrabold flex items-center justify-center ${c.accentBg}`}>
                            {badge}
                          </span>
                        )}
                      </div>
                      <span className={`text-[9.5px] font-bold ${active ? c.accent : c.muted}`}>
                        {label}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Android Gesture Bar */}
            <div className={`h-4 flex items-center justify-center shrink-0 ${screen === 'onboarding' ? 'bg-[#071529]' : c.tab}`}>
              <div className={`w-28 h-1 rounded-full ${screen === 'onboarding' || dark ? 'bg-white/25' : 'bg-slate-300'}`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
