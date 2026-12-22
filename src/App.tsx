import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { CheckCircle2, Info, Moon, ShieldAlert, Sun, X } from 'lucide-react';
import { auth, logOutFirebase } from './lib/firebase.ts';
import { apiFetch, setMemoryToken } from './lib/api.ts';
import { AuthModal } from './components/AuthModal.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import {
  CatalogView,
  CheckoutView,
  HomeView,
  OrderConfirmationView,
  OrdersView,
  ProductDetailView,
  ProfileView,
  WishlistView,
} from './components/StorefrontViews.tsx';
import type {
  Address,
  CartState,
  Category,
  CouponInfo,
  OrderRecord,
  Product,
  UserProfile,
  WishlistItem,
} from './types.ts';

type Page = 'home' | 'catalog' | 'product' | 'wishlist' | 'checkout' | 'confirmation' | 'orders' | 'profile' | 'admin';

const EMPTY_CART: CartState = {
  cartId: null,
  items: [],
  itemCount: 0,
  pricing: { subtotal: 0, discountAmount: 0, deliveryCharge: 0, taxAmount: 0, totalAmount: 0, appliedCoupon: null },
};

export default function App() {
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem('kora-theme') === 'dark';
  });
  const [page, setPage] = useState<Page>('home');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);

  const [user, setUser] = useState<UserProfile | null>(null);
  const [adminExists, setAdminExists] = useState(true);

  const [categories, setCategories] = useState<Category[]>([]);
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [coupons, setCoupons] = useState<CouponInfo[]>([]);

  const [selectedCategory, setSelectedCategory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('featured');
  const [stockFilter, setStockFilter] = useState('all');

  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [wishlistItems, setWishlistItems] = useState<WishlistItem[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);

  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'success' | 'error' } | null>(null);

  const showToast = (message: string, tone: 'info' | 'success' | 'error' = 'info') => {
    setToast({ message, tone });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3600);
  };

  // Sync Tailwind v4 class-based dark mode on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    window.localStorage.setItem('kora-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const loadCatalog = async () => {
    setCatalogLoading(true);
    try {
      const [catRes, prodRes, cpnRes] = await Promise.all([
        apiFetch<{ categories: Category[] }>('/api/categories'),
        apiFetch<{ products: Product[] }>('/api/products'),
        apiFetch<{ coupons: CouponInfo[] }>('/api/coupons'),
      ]);
      setCategories(catRes.categories);
      setAllProducts(prodRes.products);
      setCoupons(cpnRes.coupons);
    } catch (err: any) {
      showToast(err?.message || 'Unable to load store catalog', 'error');
    } finally {
      setCatalogLoading(false);
    }
  };

  const loadAccountData = async () => {
    try {
      const [cartRes, wishRes, addrRes, ordRes] = await Promise.all([
        apiFetch<CartState>('/api/cart', {}, { requireAuthHeader: true }),
        apiFetch<{ items: WishlistItem[] }>('/api/wishlist', {}, { requireAuthHeader: true }),
        apiFetch<{ addresses: Address[] }>('/api/addresses', {}, { requireAuthHeader: true }),
        apiFetch<{ orders: OrderRecord[] }>('/api/orders', {}, { requireAuthHeader: true }),
      ]);
      setCart(cartRes);
      setWishlistItems(wishRes.items);
      setAddresses(addrRes.addresses);
      setOrders(ordRes.orders);
    } catch {
      // ignore if user just signed out
    }
  };

  useEffect(() => {
    loadCatalog();
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const me = await apiFetch<{ user: UserProfile; adminExists: boolean }>('/api/auth/me', {}, { requireAuthHeader: true });
          setUser(me.user);
          setAdminExists(me.adminExists);
          await loadAccountData();
        } catch {
          setUser(null);
        }
      }
    });
    return () => unsub();
  }, []);

  const wishlistIds = useMemo(() => new Set(wishlistItems.map((i) => i.productId)), [wishlistItems]);
  const featuredProducts = useMemo(() => allProducts.filter((p) => p.isFeatured), [allProducts]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = allProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
      if (stockFilter === 'in_stock' && p.quantityAvailable <= 0) return false;
      if (stockFilter === 'low_stock' && (p.quantityAvailable <= 0 || p.quantityAvailable > p.reorderThreshold)) return false;
      if (stockFilter === 'out_of_stock' && p.quantityAvailable > 0) return false;
      if (q && !`${p.name} ${p.brand} ${p.sku} ${p.categoryName}`.toLowerCase().includes(q)) return false;
      return true;
    });

    if (sortBy === 'price_asc') list = [...list].sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') list = [...list].sort((a, b) => b.price - a.price);
    else if (sortBy === 'name_asc') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    else if (sortBy === 'newest') list = [...list].sort((a, b) => b.id - a.id);
    else list = [...list].sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured) || a.id - b.id);

    return list;
  }, [allProducts, selectedCategory, searchQuery, sortBy, stockFilter]);

  const handleOpenProduct = async (slug: string) => {
    try {
      const res = await apiFetch<{ product: Product; related: Product[] }>(`/api/products/${slug}`);
      setActiveProduct(res.product);
      setRelatedProducts(res.related);
      setPage('product');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err: any) {
      showToast(err?.message || 'Could not load product', 'error');
    }
  };

  const handleAddToCart = async (productId: number, qty = 1) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Sign in to add items to your cart', 'info');
      return;
    }
    try {
      const updated = await apiFetch<CartState>(
        '/api/cart/items',
        { method: 'POST', body: JSON.stringify({ productId, quantity: qty }) },
        { requireAuthHeader: true }
      );
      setCart(updated);
      showToast('Added to cart', 'success');
    } catch (err: any) {
      showToast(err?.message || 'Could not add item', 'error');
    }
  };

  const handleUpdateCartQty = async (productId: number, qty: number) => {
    try {
      const updated = await apiFetch<CartState>(
        `/api/cart/items/${productId}`,
        { method: 'PATCH', body: JSON.stringify({ quantity: qty }) },
        { requireAuthHeader: true }
      );
      setCart(updated);
    } catch (err: any) {
      showToast(err?.message || 'Could not update quantity', 'error');
    }
  };

  const handleRemoveCartItem = async (productId: number) => {
    try {
      const updated = await apiFetch<CartState>(`/api/cart/items/${productId}`, { method: 'DELETE' }, { requireAuthHeader: true });
      setCart(updated);
    } catch (err: any) {
      showToast(err?.message || 'Could not remove item', 'error');
    }
  };

  const handleToggleWishlist = async (productId: number) => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Sign in to save wishlist items', 'info');
      return;
    }
    try {
      const res = await apiFetch<{ saved: boolean }>(
        '/api/wishlist/toggle',
        { method: 'POST', body: JSON.stringify({ productId }) },
        { requireAuthHeader: true }
      );
      const wishRes = await apiFetch<{ items: WishlistItem[] }>('/api/wishlist', {}, { requireAuthHeader: true });
      setWishlistItems(wishRes.items);
      showToast(res.saved ? 'Saved to wishlist' : 'Removed from wishlist', 'info');
    } catch (err: any) {
      showToast(err?.message || 'Could not update wishlist', 'error');
    }
  };

  const handleCancelOrder = async (orderNumber: string) => {
    try {
      const res = await apiFetch<{ message: string }>(`/api/orders/${orderNumber}/cancel`, { method: 'POST' }, { requireAuthHeader: true });
      showToast(res.message, 'success');
      await Promise.all([loadCatalog(), loadAccountData()]);
    } catch (err: any) {
      showToast(err?.message || 'Could not cancel order', 'error');
    }
  };

  const handleSignOut = async () => {
    setMemoryToken(null);
    await logOutFirebase().catch(() => {});
    setUser(null);
    setCart(EMPTY_CART);
    setWishlistItems([]);
    setAddresses([]);
    setOrders([]);
    setPage('home');
    showToast('Signed out', 'info');
  };

  const handleClaimAdmin = async () => {
    try {
      const res = await apiFetch<{ user: UserProfile; token?: string; message: string }>(
        '/api/auth/claim-admin',
        { method: 'POST' },
        { requireAuthHeader: true }
      );
      if (res.token) setMemoryToken(res.token);
      setUser(res.user);
      setAdminExists(true);
      showToast(res.message, 'success');
      setPage('admin');
    } catch (err: any) {
      showToast(err?.message || 'Could not claim admin access', 'error');
    }
  };

  const handleOpenAdmin = () => {
    if (!user) {
      setAuthModalOpen(true);
      showToast('Sign in to access Admin Dashboard', 'info');
      return;
    }
    if (user.role !== 'admin') {
      setPage('profile');
      showToast(
        adminExists
          ? 'Administrator privileges are required for the Admin Dashboard.'
          : 'Claim first-run admin access on your profile to open the dashboard.',
        'info'
      );
      return;
    }
    setPage('admin');
  };

  // Dedicated full-screen Admin shell
  if (page === 'admin' && user?.role === 'admin') {
    return (
      <>
        <AdminDashboard
          user={user}
          darkMode={darkMode}
          onToggleTheme={() => setDarkMode((d) => !d)}
          onExitToStore={() => setPage('home')}
          onCatalogMutated={loadCatalog}
          onToast={showToast}
        />
        <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F8FA] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Slim Utility Strip (keeps main header strictly 3-zone) */}
      <div className="border-b border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] text-[11px] text-[#64748B] dark:text-[#94A3B8]">
        <div className="max-w-[1280px] mx-auto px-6 h-8 flex items-center justify-between gap-4">
          <span className="truncate">Free standard delivery on orders above ₹1,999 · Code KORA10 for 10% off</span>
          <div className="flex items-center gap-4 shrink-0">
            <button
              type="button"
              onClick={() => setDarkMode((d) => !d)}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] inline-flex items-center gap-1 whitespace-nowrap"
            >
              {darkMode ? <Sun className="w-3 h-3" /> : <Moon className="w-3 h-3" />}
              {darkMode ? 'Light' : 'Dark'}
            </button>
            <button
              type="button"
              onClick={handleOpenAdmin}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] whitespace-nowrap"
            >
              Admin
            </button>
            <button
              type="button"
              onClick={() => (user ? setPage('profile') : setAuthModalOpen(true))}
              className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9] whitespace-nowrap"
            >
              {user ? user.fullName.split(' ')[0] : 'Sign In'}
            </button>
          </div>
        </div>
      </div>

      {/* Main 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[#E4E7EC] dark:border-[#1F2937] bg-white/95 dark:bg-[#111827]/95 backdrop-blur">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => setPage('home')}
            className="font-display text-lg font-bold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] whitespace-nowrap shrink-0"
          >
            Kora Retail
          </button>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#475569] dark:text-[#94A3B8]">
            {(
              [
                ['home', 'Home'],
                ['catalog', 'Catalog'],
                ['wishlist', 'Wishlist'],
                ['orders', 'Orders'],
                ['profile', 'Account'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => {
                  if (key === 'profile' && !user) { setAuthModalOpen(true); return; }
                  setPage(key);
                }}
                className={`whitespace-nowrap shrink-0 pb-0.5 border-b-2 transition-colors ${
                  page === key
                    ? 'border-[#1D4ED8] text-[#0F172A] dark:text-[#F1F5F9]'
                    : 'border-transparent hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            className="px-4 py-2 rounded-lg bg-[#0F172A] dark:bg-[#1D4ED8] hover:bg-[#1D4ED8] dark:hover:bg-[#2563EB] text-white text-xs font-medium whitespace-nowrap shrink-0 transition-colors tabular-nums"
          >
            Cart ({cart.itemCount})
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {page === 'home' && (
          <HomeView
            categories={categories}
            featuredProducts={featuredProducts}
            wishlistIds={wishlistIds}
            onBrowseCategory={(slug) => { setSelectedCategory(slug); setPage('catalog'); window.scrollTo({ top: 0 }); }}
            onOpenCatalog={() => { setSelectedCategory('all'); setPage('catalog'); window.scrollTo({ top: 0 }); }}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(id) => handleAddToCart(id, 1)}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {page === 'catalog' && (
          <CatalogView
            products={filteredProducts}
            categories={categories}
            wishlistIds={wishlistIds}
            selectedCategory={selectedCategory}
            searchQuery={searchQuery}
            sortBy={sortBy}
            stockFilter={stockFilter}
            loading={catalogLoading}
            onChangeCategory={setSelectedCategory}
            onChangeSearch={setSearchQuery}
            onChangeSort={setSortBy}
            onChangeStock={setStockFilter}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(id) => handleAddToCart(id, 1)}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {page === 'product' && activeProduct && (
          <ProductDetailView
            product={activeProduct}
            related={relatedProducts}
            wishlisted={wishlistIds.has(activeProduct.id)}
            wishlistIds={wishlistIds}
            onBack={() => setPage('catalog')}
            onSelectProduct={handleOpenProduct}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {page === 'wishlist' && (
          <WishlistView
            items={wishlistItems}
            signedIn={Boolean(user)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onSelectProduct={handleOpenProduct}
            onAddToCart={(id) => handleAddToCart(id, 1)}
            onRemove={handleToggleWishlist}
          />
        )}

        {page === 'checkout' && user && (
          <CheckoutView
            cart={cart}
            addresses={addresses}
            coupons={coupons}
            onAddressCreated={async () => {
              const addrRes = await apiFetch<{ addresses: Address[] }>('/api/addresses', {}, { requireAuthHeader: true });
              setAddresses(addrRes.addresses);
            }}
            onOrderPlaced={async (order) => {
              setConfirmedOrder(order);
              setPage('confirmation');
              await Promise.all([loadCatalog(), loadAccountData()]);
              showToast(`Order ${order.orderNumber} committed`, 'success');
            }}
            onBack={() => setPage('catalog')}
            onToast={showToast}
          />
        )}

        {page === 'confirmation' && confirmedOrder && (
          <OrderConfirmationView
            order={confirmedOrder}
            onViewOrders={() => setPage('orders')}
            onContinueShopping={() => setPage('catalog')}
          />
        )}

        {page === 'orders' && (
          <OrdersView
            orders={orders}
            signedIn={Boolean(user)}
            onOpenAuth={() => setAuthModalOpen(true)}
            onCancelOrder={handleCancelOrder}
          />
        )}

        {page === 'profile' && user && (
          <ProfileView
            user={user}
            addresses={addresses}
            adminExists={adminExists}
            onProfileUpdated={setUser}
            onClaimAdmin={handleClaimAdmin}
            onRefreshAddresses={async () => {
              const addrRes = await apiFetch<{ addresses: Address[] }>('/api/addresses', {}, { requireAuthHeader: true });
              setAddresses(addrRes.addresses);
            }}
            onSignOut={handleSignOut}
            onOpenAdmin={handleOpenAdmin}
            onToast={showToast}
          />
        )}
      </main>

      {/* Mobile bottom nav */}
      <nav className="md:hidden sticky bottom-0 z-20 border-t border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] grid grid-cols-5 text-[11px] font-medium">
        {(
          [
            ['home', 'Home'],
            ['catalog', 'Catalog'],
            ['wishlist', 'Wishlist'],
            ['orders', 'Orders'],
            ['profile', 'Account'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              if (key === 'profile' && !user) { setAuthModalOpen(true); return; }
              setPage(key);
            }}
            className={`py-3 ${page === key ? 'text-[#1D4ED8] dark:text-[#60A5FA]' : 'text-[#64748B] dark:text-[#94A3B8]'}`}
          >
            {label}
          </button>
        ))}
      </nav>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] mt-16">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-xs text-[#64748B] dark:text-[#94A3B8]">
          <div>
            <span className="font-display font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Kora Retail</span>
            <span className="mx-2">·</span>
            <span>Web-Based E-Commerce Order &amp; Inventory Management System</span>
          </div>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setPage('catalog')} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">Catalog</button>
            <button type="button" onClick={() => setPage('orders')} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">Orders</button>
            <button type="button" onClick={handleOpenAdmin} className="hover:text-[#0F172A] dark:hover:text-[#F1F5F9]">Admin &amp; DBMS Lab</button>
          </div>
        </div>
      </footer>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={async (u, exists) => {
          setUser(u);
          setAdminExists(exists);
          await loadAccountData();
        }}
        onToast={showToast}
      />

      <CartDrawer
        open={cartOpen}
        cart={cart}
        signedIn={Boolean(user)}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onProceedToCheckout={() => setPage('checkout')}
        onOpenAuth={() => setAuthModalOpen(true)}
      />

      <ToastBanner toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

function ToastBanner({
  toast,
  onDismiss,
}: {
  toast: { message: string; tone: 'info' | 'success' | 'error' } | null;
  onDismiss: () => void;
}) {
  if (!toast) return null;
  const styles =
    toast.tone === 'success'
      ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#166534] dark:bg-[#052E16] dark:border-[#166534] dark:text-[#86EFAC]'
      : toast.tone === 'error'
        ? 'border-[#FCA5A5] bg-[#FEF2F2] text-[#991B1B] dark:bg-[#450A0A] dark:border-[#991B1B] dark:text-[#FCA5A5]'
        : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1E3A8A] dark:bg-[#172554] dark:border-[#1E40AF] dark:text-[#BFDBFE]';
  const Icon = toast.tone === 'success' ? CheckCircle2 : toast.tone === 'error' ? ShieldAlert : Info;

  return (
    <div className="fixed bottom-5 right-5 z-[60] max-w-sm">
      <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-3 text-xs font-medium shadow-lg ${styles}`}>
        <Icon className="w-4 h-4 shrink-0 mt-0.5" />
        <span className="flex-1 leading-relaxed">{toast.message}</span>
        <button type="button" onClick={onDismiss} aria-label="Dismiss notification" className="opacity-70 hover:opacity-100">
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
