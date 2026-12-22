import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  Loader2,
  MapPin,
  Minus,
  Plus,
  Search,
  ShieldCheck,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import { ProductVisual } from './ProductVisual.tsx';
import { apiFetch, formatDate, formatDateTime, formatINR } from '../lib/api.ts';
import type {
  Address,
  CartState,
  Category,
  CouponInfo,
  OrderPricing,
  OrderRecord,
  Product,
  UserProfile,
  WishlistItem,
} from '../types.ts';

function StockLabel({ available, threshold }: { available: number; threshold: number }) {
  if (available <= 0) {
    return <span className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]">Out of stock</span>;
  }
  if (available <= threshold) {
    return <span className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">Low stock · {available} left</span>;
  }
  return <span className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC]">In stock · {available} ready</span>;
}

export function ProductCard({
  product,
  wishlisted,
  onSelect,
  onAddToCart,
  onToggleWishlist,
}: {
  product: Product;
  wishlisted: boolean;
  onSelect: (slug: string) => void;
  onAddToCart: (productId: number) => void;
  onToggleWishlist: (productId: number) => void;
}) {
  const outOfStock = product.quantityAvailable <= 0;
  return (
    <article className="group flex flex-col bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden surface-transition hover:-translate-y-0.5 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(product.slug)}
        className="relative aspect-[4/3] w-full overflow-hidden text-left focus-visible:outline-2"
      >
        <ProductVisual
          imageUrl={product.imageUrl}
          visualVariant={product.visualVariant}
          name={product.name}
          sku={product.sku}
          categoryName={product.categoryName}
          className="w-full h-full"
        />
      </button>

      <div className="flex flex-1 flex-col p-5 gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-[#64748B] dark:text-[#94A3B8] truncate">
              {product.categoryName} · {product.brand}
            </p>
            <button
              type="button"
              onClick={() => onSelect(product.slug)}
              className="mt-1 text-left text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] hover:text-[#1D4ED8] dark:hover:text-[#60A5FA] transition-colors line-clamp-1"
            >
              {product.name}
            </button>
          </div>
          <button
            type="button"
            onClick={() => onToggleWishlist(product.id)}
            aria-label={wishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`p-1.5 rounded-lg transition-colors shrink-0 ${
              wishlisted
                ? 'text-[#B91C1C] dark:text-[#F87171]'
                : 'text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
          </button>
        </div>

        <div className="mt-auto pt-2 border-t border-[#F1F5F9] dark:border-[#1F2937] flex items-center justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[15px] font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {formatINR(product.price)}
              </span>
              {product.compareAtPrice && (
                <span className="font-mono text-xs line-through tabular-nums text-[#94A3B8]">
                  {formatINR(product.compareAtPrice)}
                </span>
              )}
            </div>
            <div className="mt-0.5">
              <StockLabel available={product.quantityAvailable} threshold={product.reorderThreshold} />
            </div>
          </div>

          <button
            type="button"
            disabled={outOfStock}
            onClick={() => onAddToCart(product.id)}
            className="px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors disabled:opacity-45 disabled:cursor-not-allowed bg-[#0F172A] text-white hover:bg-[#1D4ED8] dark:bg-[#1D4ED8] dark:hover:bg-[#2563EB]"
          >
            {outOfStock ? 'Sold Out' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}

/* ================= HOME VIEW ================= */
export function HomeView({
  categories,
  featuredProducts,
  wishlistIds,
  onBrowseCategory,
  onOpenCatalog,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
}: {
  categories: Category[];
  featuredProducts: Product[];
  wishlistIds: Set<number>;
  onBrowseCategory: (slug: string) => void;
  onOpenCatalog: () => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (productId: number) => void;
  onToggleWishlist: (productId: number) => void;
}) {
  return (
    <div className="space-y-20 pb-16">
      {/* 1. Storefront Hero */}
      <section className="max-w-[1280px] mx-auto px-6 pt-8">
        <div className="grid lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center py-6 lg:pr-4">
            <p className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA]">
              Direct-to-door catalog · Live warehouse inventory
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.5rem)] leading-[1.08] font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9] text-balance">
              Essential objects, built for daily work and living.
            </h1>
            <p className="mt-5 text-[15px] leading-relaxed text-[#475569] dark:text-[#94A3B8] max-w-md">
              Browse 32 curated electronics, tailored apparel, accessories, and compact home appliances backed by real-time stock verification and atomic order processing.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenCatalog}
                className="px-6 py-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium transition-colors inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              >
                Explore Catalog
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onBrowseCategory('electronics')}
                className="px-5 py-3 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] hover:bg-white dark:hover:bg-[#111827] transition-colors whitespace-nowrap shrink-0"
              >
                Shop Electronics
              </button>
            </div>
            <div className="mt-8 pt-6 border-t border-[#E4E7EC] dark:border-[#1F2937] grid grid-cols-3 gap-4 text-xs">
              <div>
                <p className="font-mono font-semibold text-base tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">32</p>
                <p className="text-[#64748B] dark:text-[#94A3B8]">Catalog SKUs</p>
              </div>
              <div>
                <p className="font-mono font-semibold text-base tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">₹1,999</p>
                <p className="text-[#64748B] dark:text-[#94A3B8]">Free delivery</p>
              </div>
              <div>
                <p className="font-mono font-semibold text-base tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">18%</p>
                <p className="text-[#64748B] dark:text-[#94A3B8]">GST itemized</p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[340px] lg:min-h-[460px] rounded-2xl overflow-hidden border border-[#E4E7EC] dark:border-[#1F2937] bg-[#ECEFF3] dark:bg-[#141A24]">
            <img
              src="/src/assets/images/hero_kora_flagship_1797965304950.jpg"
              alt="Kora Retail curated flagship collection"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/70 via-black/30 to-transparent" />
            <div className="absolute bottom-5 left-6 right-6 flex items-end justify-between text-white">
              <div>
                <p className="text-xs text-white/80">Flagship Dispatch · 2026 Collection</p>
                <p className="mt-0.5 text-sm font-medium">Audio, Computing, Leather Goods &amp; Espresso</p>
              </div>
              <span className="font-mono text-xs text-white/90 tabular-nums hidden sm:inline">BLR · BOM · DEL</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Categories Row */}
      <section className="max-w-[1280px] mx-auto px-6">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Shop by category</h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">Four departments normalized across our live inventory ledger</p>
          </div>
          <button
            type="button"
            onClick={onOpenCatalog}
            className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
          >
            View all products
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => onBrowseCategory(cat.slug)}
              className="group text-left bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden surface-transition hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="aspect-[4/3] w-full overflow-hidden bg-[#ECEFF3] dark:bg-[#141A24]">
                <img
                  src={cat.imageUrl}
                  alt={cat.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{cat.name}</h3>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#94A3B8] tabular-nums">
                    {cat.productCount ?? 8} products
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-[#94A3B8] group-hover:text-[#1D4ED8] group-hover:translate-x-0.5 transition-all" />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 3. Featured Collection */}
      <section className="max-w-[1280px] mx-auto px-6">
        <div className="flex items-end justify-between mb-6">
          <div>
            <h2 className="font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Featured products</h2>
            <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">Hand-picked staples with instant order confirmation</p>
          </div>
          <button
            type="button"
            onClick={onOpenCatalog}
            className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline whitespace-nowrap shrink-0"
          >
            Browse full catalog
          </button>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {featuredProducts.slice(0, 6).map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              wishlisted={wishlistIds.has(p.id)}
              onSelect={onSelectProduct}
              onAddToCart={onAddToCart}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      </section>

      {/* 4. Store Assurance Strip */}
      <section className="max-w-[1280px] mx-auto px-6">
        <div className="border-y border-[#E4E7EC] dark:border-[#1F2937] py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-1.5">
            <ShieldCheck className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">ACID-protected checkout</h3>
            <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              Every order locks warehouse rows inside a database transaction so overselling cannot happen during concurrent purchases.
            </p>
          </div>
          <div className="space-y-1.5">
            <Truck className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Free shipping above ₹1,999</h3>
            <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              Apply coupon codes KORA10, FIRST500, or SAVE15 at checkout with transparent 18% GST calculation.
            </p>
          </div>
          <div className="space-y-1.5">
            <Check className="w-5 h-5 text-[#1D4ED8] dark:text-[#60A5FA]" />
            <h3 className="text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Instant cancellation restore</h3>
            <p className="text-xs leading-relaxed text-[#64748B] dark:text-[#94A3B8]">
              Cancelling any Pending or Confirmed order atomically restores product stock and logs the adjustment in our audit ledger.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

/* ================= CATALOG VIEW ================= */
export function CatalogView({
  products,
  categories,
  wishlistIds,
  selectedCategory,
  searchQuery,
  sortBy,
  stockFilter,
  loading,
  onChangeCategory,
  onChangeSearch,
  onChangeSort,
  onChangeStock,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
}: {
  products: Product[];
  categories: Category[];
  wishlistIds: Set<number>;
  selectedCategory: string;
  searchQuery: string;
  sortBy: string;
  stockFilter: string;
  loading: boolean;
  onChangeCategory: (slug: string) => void;
  onChangeSearch: (q: string) => void;
  onChangeSort: (sort: string) => void;
  onChangeStock: (stock: string) => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (productId: number) => void;
  onToggleWishlist: (productId: number) => void;
}) {
  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Product Catalog</h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8] tabular-nums">
            Showing {products.length} {products.length === 1 ? 'product' : 'products'} directly from the live database
          </p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search products, brand, or SKU..."
            className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#111827] pl-9 pr-3 py-2 text-sm text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#1D4ED8] focus:outline-none"
          />
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#1F2937]">
        <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-[#ECEFF3] dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] w-fit">
          <button
            type="button"
            onClick={() => onChangeCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-white dark:bg-[#1F2937] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
            }`}
          >
            All Categories
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => onChangeCategory(c.slug)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                selectedCategory === c.slug
                  ? 'bg-white dark:bg-[#1F2937] text-[#0F172A] dark:text-[#F1F5F9] shadow-sm'
                  : 'text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by availability"
            value={stockFilter}
            onChange={(e) => onChangeStock(e.target.value)}
            className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="all">All availability</option>
            <option value="in_stock">In stock only</option>
            <option value="low_stock">Low stock</option>
            <option value="out_of_stock">Out of stock</option>
          </select>

          <select
            aria-label="Sort products"
            value={sortBy}
            onChange={(e) => onChangeSort(e.target.value)}
            className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#111827] px-3 py-2 text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] focus:border-[#1D4ED8] focus:outline-none"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="name_asc">Name: A to Z</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-80 rounded-xl bg-[#E4E7EC]/60 dark:bg-[#1F2937]/50 animate-pulse" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="py-20 text-center space-y-3 border border-dashed border-[#CBD5E1] dark:border-[#334155] rounded-xl">
          <p className="text-base font-medium text-[#0F172A] dark:text-[#F1F5F9]">No matching products found</p>
          <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Try clearing your search term or switching filters.</p>
          <button
            type="button"
            onClick={() => { onChangeCategory('all'); onChangeSearch(''); onChangeStock('all'); }}
            className="mt-2 px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium hover:bg-[#1E40AF]"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((p) => (
            <ProductCard
              key={p.id}
              product={p}
              wishlisted={wishlistIds.has(p.id)}
              onSelect={onSelectProduct}
              onAddToCart={onAddToCart}
              onToggleWishlist={onToggleWishlist}
            />
          ))}
        </div>
      )}
    </div>
  );
}

/* ================= PRODUCT DETAIL VIEW ================= */
export function ProductDetailView({
  product,
  related,
  wishlisted,
  wishlistIds,
  onBack,
  onSelectProduct,
  onAddToCart,
  onToggleWishlist,
}: {
  product: Product;
  related: Product[];
  wishlisted: boolean;
  wishlistIds: Set<number>;
  onBack: () => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (productId: number, qty: number) => void;
  onToggleWishlist: (productId: number) => void;
}) {
  const [qty, setQty] = useState(1);
  const outOfStock = product.quantityAvailable <= 0;
  const specEntries = Object.entries(product.specs || {});

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-16">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] dark:text-[#94A3B8] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to catalog
      </button>

      <div className="grid lg:grid-cols-12 gap-10 items-start">
        {/* Left gallery */}
        <div className="lg:col-span-7 lg:sticky lg:top-24">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden border border-[#E4E7EC] dark:border-[#1F2937]">
            <ProductVisual
              imageUrl={product.imageUrl}
              visualVariant={product.visualVariant}
              name={product.name}
              sku={product.sku}
              categoryName={product.categoryName}
              className="w-full h-full"
              priority
            />
          </div>
        </div>

        {/* Right purchase module */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
          <div>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">
              {product.categoryName} · {product.brand} · <span className="font-mono">{product.sku}</span>
            </p>
            <h1 className="mt-2 font-display text-3xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              {product.name}
            </h1>
            <div className="mt-4 flex items-baseline gap-3">
              <span className="font-mono text-2xl font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">
                {formatINR(product.price)}
              </span>
              {product.compareAtPrice && (
                <span className="font-mono text-sm line-through tabular-nums text-[#94A3B8]">
                  {formatINR(product.compareAtPrice)}
                </span>
              )}
              <span className="text-xs text-[#64748B] dark:text-[#94A3B8]">Excl. GST</span>
            </div>
            <div className="mt-2">
              <StockLabel available={product.quantityAvailable} threshold={product.reorderThreshold} />
              <span className="text-xs text-[#94A3B8] ml-2">· Warehouse {product.warehouseLocation}</span>
            </div>
          </div>

          <p className="text-sm leading-relaxed text-[#475569] dark:text-[#94A3B8]">
            {product.description}
          </p>

          <div className="pt-4 border-t border-[#E4E7EC] dark:border-[#1F2937] space-y-4">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-[#D0D5DD] dark:border-[#334155] rounded-lg bg-white dark:bg-[#111827]">
                <button
                  type="button"
                  disabled={outOfStock || qty <= 1}
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="p-2.5 text-[#475569] dark:text-[#CBD5E1] disabled:opacity-40"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 font-mono text-sm tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">{qty}</span>
                <button
                  type="button"
                  disabled={outOfStock || qty >= product.quantityAvailable}
                  onClick={() => setQty((q) => Math.min(product.quantityAvailable, q + 1))}
                  className="p-2.5 text-[#475569] dark:text-[#CBD5E1] disabled:opacity-40"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={outOfStock}
                onClick={() => onAddToCart(product.id, qty)}
                className="flex-1 py-2.5 px-5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-45"
              >
                <ShoppingCart className="w-4 h-4" />
                {outOfStock ? 'Out of Stock' : 'Add to Cart'}
              </button>

              <button
                type="button"
                onClick={() => onToggleWishlist(product.id)}
                aria-label="Toggle wishlist"
                className={`p-2.5 rounded-lg border transition-colors ${
                  wishlisted
                    ? 'border-[#FCA5A5] text-[#B91C1C] bg-[#FEF2F2] dark:bg-[#450A0A]/30 dark:border-[#7F1D1D]'
                    : 'border-[#D0D5DD] dark:border-[#334155] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937]'
                }`}
              >
                <Heart className={`w-4 h-4 ${wishlisted ? 'fill-current' : ''}`} />
              </button>
            </div>
          </div>

          {specEntries.length > 0 && (
            <div className="pt-5 border-t border-[#E4E7EC] dark:border-[#1F2937]">
              <h2 className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9] mb-3">Specifications</h2>
              <dl className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937] text-xs">
                {specEntries.map(([k, v]) => (
                  <div key={k} className="py-2 flex justify-between gap-4">
                    <dt className="text-[#64748B] dark:text-[#94A3B8]">{k}</dt>
                    <dd className="font-medium text-[#0F172A] dark:text-[#F1F5F9] text-right">{String(v)}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      </div>

      {related.length > 0 && (
        <section className="space-y-6 pt-6 border-t border-[#E4E7EC] dark:border-[#1F2937]">
          <h2 className="font-display text-xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Related in {product.categoryName}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {related.map((r) => (
              <ProductCard
                key={r.id}
                product={r}
                wishlisted={wishlistIds.has(r.id)}
                onSelect={onSelectProduct}
                onAddToCart={(id) => onAddToCart(id, 1)}
                onToggleWishlist={onToggleWishlist}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

/* ================= WISHLIST VIEW ================= */
export function WishlistView({
  items,
  signedIn,
  onOpenAuth,
  onSelectProduct,
  onAddToCart,
  onRemove,
}: {
  items: WishlistItem[];
  signedIn: boolean;
  onOpenAuth: () => void;
  onSelectProduct: (slug: string) => void;
  onAddToCart: (productId: number) => void;
  onRemove: (productId: number) => void;
}) {
  if (!signedIn) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <Heart className="w-10 h-10 mx-auto text-[#94A3B8]" />
        <h1 className="font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Your Wishlist</h1>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">Sign in to save items across sessions in the relational database.</p>
        <button type="button" onClick={onOpenAuth} className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-6 py-10 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Saved Wishlist</h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8] tabular-nums">{items.length} saved items</p>
      </div>

      {items.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#CBD5E1] dark:border-[#334155] rounded-xl text-sm text-[#64748B] dark:text-[#94A3B8]">
          No items saved yet. Click the heart icon on any product to add it here.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {items.map((item) => (
            <div key={item.productId} className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden flex flex-col">
              <button type="button" onClick={() => onSelectProduct(item.slug)} className="aspect-[4/3] w-full overflow-hidden">
                <ProductVisual imageUrl={item.imageUrl} visualVariant={item.visualVariant} name={item.name} sku={item.sku} className="w-full h-full" />
              </button>
              <div className="p-5 flex-1 flex flex-col gap-3">
                <div>
                  <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8]">{item.categoryName} · {item.brand}</p>
                  <p className="text-[15px] font-semibold text-[#0F172A] dark:text-[#F1F5F9] truncate">{item.name}</p>
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2 border-t border-[#F1F5F9] dark:border-[#1F2937]">
                  <span className="font-mono text-sm font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">{formatINR(item.price)}</span>
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={() => onRemove(item.productId)} className="p-2 text-[#94A3B8] hover:text-[#B91C1C]" aria-label="Remove">
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      disabled={item.quantityAvailable <= 0}
                      onClick={() => onAddToCart(item.productId)}
                      className="px-3.5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium disabled:opacity-40"
                    >
                      {item.quantityAvailable <= 0 ? 'Out of stock' : 'Move to Cart'}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================= CHECKOUT VIEW ================= */
export function CheckoutView({
  cart,
  addresses,
  coupons,
  onAddressCreated,
  onOrderPlaced,
  onBack,
  onToast,
}: {
  cart: CartState;
  addresses: Address[];
  coupons: CouponInfo[];
  onAddressCreated: () => Promise<void>;
  onOrderPlaced: (order: OrderRecord) => void;
  onBack: () => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(
    addresses.find((a) => a.isDefault)?.id ?? addresses[0]?.id ?? null
  );
  const [showNewAddress, setShowNewAddress] = useState(addresses.length === 0);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'NetBanking' | 'COD'>('UPI');
  const [couponInput, setCouponInput] = useState('');
  const [pricing, setPricing] = useState<OrderPricing>(cart.pricing);
  const [notes, setNotes] = useState('');
  const [simulateRollback, setSimulateRollback] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [newAddr, setNewAddr] = useState({
    label: 'Home',
    recipientName: '',
    phone: '',
    line1: '',
    line2: '',
    city: '',
    state: '',
    postalCode: '',
  });

  const resolvedAddressId = selectedAddressId ?? addresses[0]?.id ?? null;

  const handleApplyCoupon = async (code?: string) => {
    const value = (code ?? couponInput).trim().toUpperCase();
    setCouponInput(value);
    try {
      const res = await apiFetch<{ pricing: OrderPricing }>('/api/orders/preview', {
        method: 'POST',
        body: JSON.stringify({ couponCode: value }),
      }, { requireAuthHeader: true });
      setPricing(res.pricing);
      if (value && !res.pricing.appliedCoupon) {
        onToast(`Coupon ${value} did not meet minimum order value`, 'info');
      } else if (res.pricing.appliedCoupon) {
        onToast(`Coupon ${res.pricing.appliedCoupon} applied`, 'success');
      }
    } catch (err: any) {
      onToast(err?.message || 'Could not apply coupon', 'error');
    }
  };

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ address: Address }>('/api/addresses', {
        method: 'POST',
        body: JSON.stringify({ ...newAddr, isDefault: addresses.length === 0 }),
      }, { requireAuthHeader: true });
      await onAddressCreated();
      setSelectedAddressId(res.address.id);
      setShowNewAddress(false);
      onToast('Delivery address saved', 'success');
    } catch (err: any) {
      setError(err?.message || 'Could not save address');
    }
  };

  const handlePlaceOrder = async () => {
    setError('');
    if (!resolvedAddressId) {
      setError('Please select or add a delivery address before placing the order.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiFetch<{ order: OrderRecord }>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          addressId: resolvedAddressId,
          paymentMethod,
          couponCode: pricing.appliedCoupon || undefined,
          notes,
          simulatePaymentFailure: simulateRollback,
        }),
      }, { requireAuthHeader: true });
      onOrderPlaced(res.order);
    } catch (err: any) {
      setError(err?.message || 'Order failed and transaction was rolled back.');
      onToast(err?.message || 'Transaction rolled back', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1160px] mx-auto px-6 py-10 space-y-8">
      <button type="button" onClick={onBack} className="inline-flex items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#0F172A] dark:text-[#94A3B8] dark:hover:text-[#F1F5F9]">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to shopping
      </button>

      <h1 className="font-display text-3xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Checkout</h1>

      {error && (
        <div className="rounded-xl border border-[#FCA5A5] dark:border-[#7F1D1D] bg-[#FEF2F2] dark:bg-[#450A0A]/40 p-4 text-sm text-[#B91C1C] dark:text-[#FCA5A5]">
          {error}
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-7 space-y-8">
          {/* Address step */}
          <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">1. Delivery Address</h2>
              <button
                type="button"
                onClick={() => setShowNewAddress((s) => !s)}
                className="text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:underline"
              >
                {showNewAddress ? 'Cancel' : '+ Add New Address'}
              </button>
            </div>

            {addresses.length > 0 && !showNewAddress && (
              <div className="grid sm:grid-cols-2 gap-3">
                {addresses.map((addr) => {
                  const active = resolvedAddressId === addr.id;
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`text-left p-4 rounded-lg border transition-colors ${
                        active
                          ? 'border-[#1D4ED8] bg-[#EFF6FF]/60 dark:bg-[#1E3A8A]/20'
                          : 'border-[#E4E7EC] dark:border-[#1F2937] hover:border-[#94A3B8]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{addr.label} · {addr.recipientName}</p>
                      <p className="mt-1 text-xs text-[#64748B] dark:text-[#94A3B8]">{addr.line1}{addr.line2 ? `, ${addr.line2}` : ''}</p>
                      <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">{addr.city}, {addr.state} — {addr.postalCode}</p>
                      <p className="mt-1 text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">{addr.phone}</p>
                    </button>
                  );
                })}
              </div>
            )}

            {showNewAddress && (
              <form onSubmit={handleSaveAddress} className="grid sm:grid-cols-2 gap-3 pt-2">
                <input required placeholder="Label (Home / Office)" value={newAddr.label} onChange={(e) => setNewAddr({ ...newAddr, label: e.target.value })} className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                <input required placeholder="Recipient full name" value={newAddr.recipientName} onChange={(e) => setNewAddr({ ...newAddr, recipientName: e.target.value })} className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                <input required placeholder="Phone (+91 ...)" value={newAddr.phone} onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })} className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                <input required placeholder="PIN code" value={newAddr.postalCode} onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })} className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                <input required placeholder="Address line 1" value={newAddr.line1} onChange={(e) => setNewAddr({ ...newAddr, line1: e.target.value })} className="sm:col-span-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                <input required placeholder="City" value={newAddr.city} onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })} className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                <input required placeholder="State" value={newAddr.state} onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })} className="rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                <button type="submit" className="sm:col-span-2 py-2.5 rounded-lg bg-[#0F172A] dark:bg-[#1D4ED8] text-white text-sm font-medium">
                  Save Address
                </button>
              </form>
            )}
          </section>

          {/* Payment step */}
          <section className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4">
            <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">2. Simulated Payment Method</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(['UPI', 'Card', 'NetBanking', 'COD'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setPaymentMethod(m)}
                  className={`py-3 px-3 rounded-lg border text-xs font-semibold transition-colors ${
                    paymentMethod === m
                      ? 'border-[#1D4ED8] bg-[#EFF6FF] dark:bg-[#1E3A8A]/25 text-[#1D4ED8] dark:text-[#93C5FD]'
                      : 'border-[#E4E7EC] dark:border-[#1F2937] text-[#475569] dark:text-[#CBD5E1] hover:border-[#94A3B8]'
                  }`}
                >
                  {m === 'COD' ? 'Cash on Delivery' : m}
                </button>
              ))}
            </div>

            <label className="flex items-start gap-2.5 pt-2 text-xs text-[#475569] dark:text-[#94A3B8] cursor-pointer">
              <input
                type="checkbox"
                checked={simulateRollback}
                onChange={(e) => setSimulateRollback(e.target.checked)}
                className="mt-0.5 rounded border-[#D0D5DD]"
              />
              <span>
                <strong className="text-[#0F172A] dark:text-[#F1F5F9]">DBMS Rollback Test:</strong> Simulate a payment gateway decline after inventory lock &amp; deduction to prove SQL <span className="font-mono">ROLLBACK</span> leaves stock untouched.
              </span>
            </label>

            <div>
              <label className="block text-xs font-medium text-[#475569] dark:text-[#94A3B8] mb-1">Delivery instructions (optional)</label>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Call upon arrival or leave with security"
                className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm"
              />
            </div>
          </section>
        </div>

        {/* Summary */}
        <aside className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Order Summary</h2>
          <ul className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937] max-h-60 overflow-y-auto">
            {cart.items.map((item) => (
              <li key={item.productId} className="py-2.5 flex justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">{item.name}</p>
                  <p className="text-[#64748B] dark:text-[#94A3B8] tabular-nums">Qty {item.quantity} × {formatINR(item.price)}</p>
                </div>
                <span className="font-mono font-medium tabular-nums shrink-0 text-[#0F172A] dark:text-[#F1F5F9]">{formatINR(item.lineTotal)}</span>
              </li>
            ))}
          </ul>

          {/* Coupons */}
          <div className="space-y-2 pt-3 border-t border-[#E4E7EC] dark:border-[#1F2937]">
            <div className="flex gap-2">
              <input
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="Coupon code (KORA10)"
                className="flex-1 rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-xs font-mono"
              />
              <button
                type="button"
                onClick={() => handleApplyCoupon()}
                className="px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-xs font-medium hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937]"
              >
                Apply
              </button>
            </div>
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[#64748B] dark:text-[#94A3B8]">
              {coupons.map((c) => (
                <button key={c.code} type="button" onClick={() => handleApplyCoupon(c.code)} className="hover:text-[#1D4ED8] font-mono underline">
                  {c.code}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5 text-xs pt-3 border-t border-[#E4E7EC] dark:border-[#1F2937]">
            <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
              <span>Subtotal</span><span className="font-mono tabular-nums">{formatINR(pricing.subtotal)}</span>
            </div>
            {pricing.discountAmount > 0 && (
              <div className="flex justify-between text-[#15803D] dark:text-[#86EFAC]">
                <span>Discount ({pricing.appliedCoupon})</span><span className="font-mono tabular-nums">-{formatINR(pricing.discountAmount)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
              <span>GST (18%)</span><span className="font-mono tabular-nums">{formatINR(pricing.taxAmount)}</span>
            </div>
            <div className="flex justify-between text-[#475569] dark:text-[#94A3B8]">
              <span>Delivery</span><span className="font-mono tabular-nums">{pricing.deliveryCharge === 0 ? 'Free' : formatINR(pricing.deliveryCharge)}</span>
            </div>
            <div className="pt-2.5 border-t border-[#E4E7EC] dark:border-[#1F2937] flex justify-between text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              <span>Total Payable</span><span className="font-mono tabular-nums">{formatINR(pricing.totalAmount)}</span>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting || cart.items.length === 0}
            onClick={handlePlaceOrder}
            className="w-full py-3 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {simulateRollback ? 'Attempt Order (Rollback Demo)' : `Place Order · ${formatINR(pricing.totalAmount)}`}
          </button>
        </aside>
      </div>
    </div>
  );
}

/* ================= ORDER CONFIRMATION ================= */
export function OrderConfirmationView({
  order,
  onViewOrders,
  onContinueShopping,
}: {
  order: OrderRecord;
  onViewOrders: () => void;
  onContinueShopping: () => void;
}) {
  return (
    <div className="max-w-2xl mx-auto px-6 py-16">
      <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-2xl p-8 space-y-6">
        <div className="flex items-start justify-between gap-4 pb-5 border-b border-[#E4E7EC] dark:border-[#1F2937]">
          <div>
            <p className="text-xs font-medium text-[#15803D] dark:text-[#86EFAC]">Transaction committed · Order confirmed</p>
            <h1 className="mt-1 font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
              Thank you for your order
            </h1>
            <p className="mt-1 text-xs font-mono text-[#64748B] dark:text-[#94A3B8]">
              Order {order.orderNumber} · {order.payment?.paymentReference}
            </p>
          </div>
          <div className="w-10 h-10 rounded-full bg-[#DCFCE7] dark:bg-[#14532D]/40 flex items-center justify-center shrink-0">
            <Check className="w-5 h-5 text-[#15803D] dark:text-[#86EFAC]" />
          </div>
        </div>

        <ul className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937] text-sm">
          {order.items.map((item, idx) => (
            <li key={idx} className="py-2.5 flex justify-between">
              <span className="text-[#0F172A] dark:text-[#F1F5F9]">
                {item.name || item.productNameSnapshot} <span className="text-xs text-[#64748B]">× {item.quantity}</span>
              </span>
              <span className="font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">{formatINR(item.lineTotal)}</span>
            </li>
          ))}
        </ul>

        <div className="space-y-1.5 pt-3 border-t border-[#E4E7EC] dark:border-[#1F2937] text-xs">
          <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]"><span>Subtotal</span><span className="font-mono tabular-nums">{formatINR(order.subtotal)}</span></div>
          {order.discountAmount > 0 && <div className="flex justify-between text-[#15803D]"><span>Discount</span><span className="font-mono tabular-nums">-{formatINR(order.discountAmount)}</span></div>}
          <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]"><span>GST (18%)</span><span className="font-mono tabular-nums">{formatINR(order.taxAmount)}</span></div>
          <div className="flex justify-between text-[#64748B] dark:text-[#94A3B8]"><span>Delivery</span><span className="font-mono tabular-nums">{order.deliveryCharge === 0 ? 'Free' : formatINR(order.deliveryCharge)}</span></div>
          <div className="flex justify-between text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9] pt-2 border-t border-[#E4E7EC] dark:border-[#1F2937]"><span>Total</span><span className="font-mono tabular-nums">{formatINR(order.totalAmount)}</span></div>
        </div>

        <div className="flex flex-wrap gap-3 pt-2">
          <button type="button" onClick={onViewOrders} className="flex-1 py-2.5 px-4 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium">
            Track Orders
          </button>
          <button type="button" onClick={onContinueShopping} className="flex-1 py-2.5 px-4 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9]">
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}

/* ================= ORDERS HISTORY ================= */
const ORDER_STEPS = ['Pending', 'Confirmed', 'Shipped', 'Delivered'] as const;

export function OrdersView({
  orders,
  signedIn,
  onOpenAuth,
  onCancelOrder,
}: {
  orders: OrderRecord[];
  signedIn: boolean;
  onOpenAuth: () => void;
  onCancelOrder: (orderNumber: string) => void;
}) {
  if (!signedIn) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center space-y-4">
        <h1 className="font-display text-2xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Order History</h1>
        <p className="text-sm text-[#64748B] dark:text-[#94A3B8]">Sign in to track active deliveries and inspect receipts.</p>
        <button type="button" onClick={onOpenAuth} className="px-5 py-2.5 rounded-lg bg-[#1D4ED8] text-white text-sm font-medium">
          Sign In
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-[1040px] mx-auto px-6 py-10 space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Your Orders</h1>
        <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">Track fulfilment status and cancel eligible orders to restore stock</p>
      </div>

      {orders.length === 0 ? (
        <div className="py-16 text-center border border-dashed border-[#CBD5E1] dark:border-[#334155] rounded-xl text-sm text-[#64748B] dark:text-[#94A3B8]">
          You have not placed any orders yet.
        </div>
      ) : (
        <div className="space-y-5">
          {orders.map((order) => {
            const stepIndex = ORDER_STEPS.indexOf(order.status as any);
            const canCancel = order.status === 'Pending' || order.status === 'Confirmed';
            return (
              <div key={order.id} className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#F1F5F9] dark:border-[#1F2937]">
                  <div>
                    <p className="font-mono text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">{order.orderNumber}</p>
                    <p className="text-xs text-[#64748B] dark:text-[#94A3B8] mt-0.5">
                      {formatDateTime(order.createdAt)} · {order.payment?.method} ({order.payment?.status})
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-base font-semibold tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">{formatINR(order.totalAmount)}</p>
                    <p className={`text-xs font-medium ${order.status === 'Cancelled' ? 'text-[#B91C1C]' : order.status === 'Delivered' ? 'text-[#15803D]' : 'text-[#1D4ED8] dark:text-[#60A5FA]'}`}>
                      {order.status}
                    </p>
                  </div>
                </div>

                {order.status !== 'Cancelled' && (
                  <div className="grid grid-cols-4 gap-2">
                    {ORDER_STEPS.map((st, idx) => (
                      <div key={st} className="space-y-1.5">
                        <div className={`h-1.5 rounded-full ${idx <= stepIndex ? 'bg-[#1D4ED8]' : 'bg-[#E4E7EC] dark:bg-[#1F2937]'}`} />
                        <p className={`text-[11px] ${idx <= stepIndex ? 'font-medium text-[#0F172A] dark:text-[#F1F5F9]' : 'text-[#94A3B8]'}`}>{st}</p>
                      </div>
                    ))}
                  </div>
                )}

                <ul className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937] text-xs">
                  {order.items.map((item, idx) => (
                    <li key={idx} className="py-2 flex justify-between gap-2">
                      <span className="text-[#334155] dark:text-[#CBD5E1]">
                        {item.productNameSnapshot || item.name} <span className="text-[#94A3B8]">× {item.quantity}</span>
                      </span>
                      <span className="font-mono tabular-nums text-[#0F172A] dark:text-[#F1F5F9]">{formatINR(item.lineTotal)}</span>
                    </li>
                  ))}
                </ul>

                {canCancel && (
                  <div className="pt-2 flex justify-end">
                    <button
                      type="button"
                      onClick={() => onCancelOrder(order.orderNumber)}
                      className="text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5] hover:underline"
                    >
                      Cancel order &amp; restore inventory
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ================= PROFILE VIEW ================= */
export function ProfileView({
  user,
  addresses,
  adminExists,
  onProfileUpdated,
  onClaimAdmin,
  onRefreshAddresses,
  onSignOut,
  onOpenAdmin,
  onToast,
}: {
  user: UserProfile;
  addresses: Address[];
  adminExists: boolean;
  onProfileUpdated: (u: UserProfile) => void;
  onClaimAdmin: () => Promise<void>;
  onRefreshAddresses: () => Promise<void>;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  onToast: (message: string, tone?: 'info' | 'success' | 'error') => void;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone || '');
  const [saving, setSaving] = useState(false);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiFetch<{ user: UserProfile }>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ fullName, phone }),
      }, { requireAuthHeader: true });
      onProfileUpdated(res.user);
      onToast('Profile updated', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAddress = async (id: number) => {
    try {
      await apiFetch(`/api/addresses/${id}`, { method: 'DELETE' }, { requireAuthHeader: true });
      await onRefreshAddresses();
      onToast('Address removed', 'info');
    } catch (err: any) {
      onToast(err?.message || 'Could not remove address', 'error');
    }
  };

  return (
    <div className="max-w-[960px] mx-auto px-6 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Account Profile</h1>
          <p className="mt-1 text-sm text-[#64748B] dark:text-[#94A3B8]">
            {user.email} · Role: <span className="capitalize font-medium text-[#0F172A] dark:text-[#F1F5F9]">{user.role}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          {user.role === 'admin' && (
            <button type="button" onClick={onOpenAdmin} className="px-4 py-2 rounded-lg bg-[#0F172A] dark:bg-[#1D4ED8] text-white text-xs font-medium">
              Open Admin Dashboard
            </button>
          )}
          <button type="button" onClick={onSignOut} className="px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9]">
            Sign Out
          </button>
        </div>
      </div>

      {/* First-run admin claim panel */}
      {!adminExists && user.role !== 'admin' && (
        <div className="rounded-xl border border-[#BFDBFE] dark:border-[#1E3A8A] bg-[#EFF6FF] dark:bg-[#1E3A8A]/20 p-5 flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-lg">
            <h2 className="text-sm font-semibold text-[#1E3A8A] dark:text-[#93C5FD]">First-run administrator setup</h2>
            <p className="mt-1 text-xs text-[#1E40AF] dark:text-[#BFDBFE]">
              No administrator has been assigned yet. Claim one-time admin access for this account to unlock inventory, order analytics, and the DBMS Demonstration Lab.
            </p>
          </div>
          <button
            type="button"
            onClick={onClaimAdmin}
            className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            Claim Admin Access
          </button>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <form onSubmit={handleSaveProfile} className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Personal Details</h2>
          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Full name</label>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#64748B] mb-1">Phone number</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
          </div>
          <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>

        <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#0F172A] dark:text-[#F1F5F9]">Saved Addresses</h2>
          {addresses.length === 0 ? (
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">No addresses saved yet. Add one during checkout.</p>
          ) : (
            <ul className="space-y-3">
              {addresses.map((a) => (
                <li key={a.id} className="p-3 rounded-lg border border-[#E4E7EC] dark:border-[#1F2937] flex justify-between gap-2 text-xs">
                  <div>
                    <p className="font-semibold text-[#0F172A] dark:text-[#F1F5F9] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#1D4ED8]" /> {a.label} · {a.recipientName}
                    </p>
                    <p className="mt-0.5 text-[#64748B] dark:text-[#94A3B8]">{a.line1}, {a.city} — {a.postalCode}</p>
                  </div>
                  <button type="button" onClick={() => handleDeleteAddress(a.id)} className="text-[#94A3B8] hover:text-[#B91C1C]" aria-label="Delete address">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
