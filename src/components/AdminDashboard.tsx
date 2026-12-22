import React, { useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  BarChart3,
  Boxes,
  Database,
  Download,
  FolderKanban,
  Loader2,
  Moon,
  Package,
  Pencil,
  Plus,
  ShoppingCart,
  Sun,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  GENERATED_STUDIO_IMAGES,
  apiFetch,
  downloadAuthorizedCsv,
  formatDate,
  formatDateTime,
  formatINR,
} from '../lib/api.ts';
import { DbmsLab } from './DbmsLab.tsx';
import type { AdminAnalytics, Category, OrderRecord, Product, UserProfile } from '../types.ts';

type AdminSection = 'overview' | 'products' | 'categories' | 'inventory' | 'orders' | 'customers' | 'dbms';

interface AdminDashboardProps {
  user: UserProfile;
  darkMode: boolean;
  onToggleTheme: () => void;
  onExitToStore: () => void;
  onCatalogMutated: () => Promise<void>;
  onToast: (message: string, tone?: 'info' | 'success' | 'error') => void;
}

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const;

export function AdminDashboard({
  user,
  darkMode,
  onToggleTheme,
  onExitToStore,
  onCatalogMutated,
  onToast,
}: AdminDashboardProps) {
  const [section, setSection] = useState<AdminSection>('overview');
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [invView, setInvView] = useState<'levels' | 'ledger'>('levels');

  // Product modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState({
    sku: '',
    name: '',
    categoryId: 1,
    brand: 'Kora',
    description: '',
    price: '',
    compareAtPrice: '',
    imageUrl: '',
    visualVariant: 'headphones',
    isFeatured: false,
    isActive: true,
    quantityAvailable: '15',
    reorderThreshold: '8',
    warehouseLocation: 'BLR-A1',
  });

  // Category modal
  const [catForm, setCatForm] = useState({ id: 0, name: '', description: '' });
  const [showCatForm, setShowCatForm] = useState(false);

  // Stock adjustment modal
  const [stockTarget, setStockTarget] = useState<Product | null>(null);
  const [stockDelta, setStockDelta] = useState('10');
  const [stockNote, setStockNote] = useState('Supplier restock batch');

  const refreshAll = async () => {
    setLoading(true);
    try {
      const [aRes, pRes, cRes, oRes, uRes, tRes] = await Promise.all([
        apiFetch<AdminAnalytics>('/api/admin/analytics', {}, { requireAuthHeader: true }),
        apiFetch<{ products: Product[] }>('/api/admin/products', {}, { requireAuthHeader: true }),
        apiFetch<{ categories: Category[] }>('/api/categories'),
        apiFetch<{ orders: OrderRecord[] }>('/api/admin/orders', {}, { requireAuthHeader: true }),
        apiFetch<{ customers: any[] }>('/api/admin/customers', {}, { requireAuthHeader: true }),
        apiFetch<{ transactions: any[] }>('/api/admin/inventory/transactions', {}, { requireAuthHeader: true }),
      ]);
      setAnalytics(aRes);
      setProducts(pRes.products);
      setCategories(cRes.categories);
      setOrders(oRes.orders);
      setCustomers(uRes.customers);
      setTransactions(tRes.transactions);
    } catch (err: any) {
      onToast(err?.message || 'Failed loading admin data', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshAll();
  }, []);

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProductForm({
      sku: `KR-NEW-${Math.floor(Math.random() * 899 + 100)}`,
      name: '',
      categoryId: categories[0]?.id ?? 1,
      brand: 'Kora',
      description: '',
      price: '',
      compareAtPrice: '',
      imageUrl: '',
      visualVariant: 'headphones',
      isFeatured: false,
      isActive: true,
      quantityAvailable: '15',
      reorderThreshold: '8',
      warehouseLocation: 'BLR-A1',
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setProductForm({
      sku: p.sku,
      name: p.name,
      categoryId: p.categoryId,
      brand: p.brand,
      description: p.description,
      price: String(p.price),
      compareAtPrice: p.compareAtPrice ? String(p.compareAtPrice) : '',
      imageUrl: p.imageUrl || '',
      visualVariant: p.visualVariant || 'generic',
      isFeatured: p.isFeatured,
      isActive: p.isActive !== false,
      quantityAvailable: String(p.quantityAvailable),
      reorderThreshold: String(p.reorderThreshold),
      warehouseLocation: p.warehouseLocation,
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        sku: productForm.sku,
        name: productForm.name,
        categoryId: Number(productForm.categoryId),
        brand: productForm.brand,
        description: productForm.description,
        price: Number(productForm.price),
        compareAtPrice: productForm.compareAtPrice ? Number(productForm.compareAtPrice) : null,
        imageUrl: productForm.imageUrl,
        visualVariant: productForm.visualVariant,
        isFeatured: productForm.isFeatured,
        isActive: productForm.isActive,
        quantityAvailable: editingProduct ? undefined : Number(productForm.quantityAvailable),
        reorderThreshold: Number(productForm.reorderThreshold),
        warehouseLocation: productForm.warehouseLocation,
      };
      if (editingProduct) {
        await apiFetch(`/api/admin/products/${editingProduct.id}`, { method: 'PUT', body: JSON.stringify(payload) }, { requireAuthHeader: true });
        onToast('Product updated', 'success');
      } else {
        await apiFetch('/api/admin/products', { method: 'POST', body: JSON.stringify(payload) }, { requireAuthHeader: true });
        onToast('Product added to catalog', 'success');
      }
      setProductModalOpen(false);
      await refreshAll();
      await onCatalogMutated();
    } catch (err: any) {
      onToast(err?.message || 'Could not save product', 'error');
    }
  };

  const handleDeleteProduct = async (id: number, name: string) => {
    try {
      const res = await apiFetch<{ message?: string }>(`/api/admin/products/${id}`, { method: 'DELETE' }, { requireAuthHeader: true });
      onToast(res?.message || `Removed ${name}`, 'info');
      await refreshAll();
      await onCatalogMutated();
    } catch (err: any) {
      onToast(err?.message || 'Could not delete product', 'error');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (catForm.id > 0) {
        await apiFetch(`/api/admin/categories/${catForm.id}`, { method: 'PUT', body: JSON.stringify(catForm) }, { requireAuthHeader: true });
        onToast('Category updated', 'success');
      } else {
        await apiFetch('/api/admin/categories', { method: 'POST', body: JSON.stringify(catForm) }, { requireAuthHeader: true });
        onToast('Category created', 'success');
      }
      setShowCatForm(false);
      setCatForm({ id: 0, name: '', description: '' });
      await refreshAll();
      await onCatalogMutated();
    } catch (err: any) {
      onToast(err?.message || 'Could not save category', 'error');
    }
  };

  const handleDeleteCategory = async (id: number) => {
    try {
      await apiFetch(`/api/admin/categories/${id}`, { method: 'DELETE' }, { requireAuthHeader: true });
      onToast('Category removed', 'info');
      await refreshAll();
      await onCatalogMutated();
    } catch (err: any) {
      onToast(err?.message || 'Cannot delete category', 'error');
    }
  };

  const handleQuickRestock = async (productId: number, quantityChange: number, note: string) => {
    try {
      await apiFetch(
        `/api/admin/inventory/${productId}`,
        { method: 'PATCH', body: JSON.stringify({ quantityChange, note }) },
        { requireAuthHeader: true }
      );
      onToast(`Stock updated (${quantityChange > 0 ? `+${quantityChange}` : quantityChange})`, 'success');
      setStockTarget(null);
      await refreshAll();
      await onCatalogMutated();
    } catch (err: any) {
      onToast(err?.message || 'Failed updating stock', 'error');
    }
  };

  const handleUpdateOrderStatus = async (orderId: number, status: string) => {
    try {
      await apiFetch(
        `/api/admin/orders/${orderId}/status`,
        { method: 'PATCH', body: JSON.stringify({ status }) },
        { requireAuthHeader: true }
      );
      onToast(`Order moved to ${status}`, 'success');
      await refreshAll();
      await onCatalogMutated();
    } catch (err: any) {
      onToast(err?.message || 'Failed updating status', 'error');
    }
  };

  const handleExportCsv = async () => {
    try {
      await downloadAuthorizedCsv('/api/admin/reports/sales.csv', 'kora-retail-sales-report.csv');
      onToast('Sales report CSV downloaded', 'success');
    } catch (err: any) {
      onToast(err?.message || 'Could not export CSV', 'error');
    }
  };

  const navItems: Array<{ id: AdminSection; label: string; icon: any }> = [
    { id: 'overview', label: 'Overview', icon: BarChart3 },
    { id: 'products', label: 'Products', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderKanban },
    { id: 'inventory', label: 'Inventory', icon: Boxes },
    { id: 'orders', label: 'Orders', icon: ShoppingCart },
    { id: 'customers', label: 'Customers', icon: Users },
    { id: 'dbms', label: 'DBMS Lab', icon: Database },
  ];

  const sectionTitle = navItems.find((n) => n.id === section)?.label || 'Overview';

  return (
    <div className="min-h-screen flex bg-[#F7F8FA] dark:bg-[#0B0F17] text-[#0F172A] dark:text-[#F1F5F9]">
      {/* Sidebar */}
      <aside className="hidden lg:flex w-[248px] shrink-0 flex-col border-r border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] sticky top-0 h-screen">
        <div className="px-6 py-5 border-b border-[#E4E7EC] dark:border-[#1F2937]">
          <p className="font-display text-lg font-semibold tracking-tight">Kora Retail</p>
          <p className="text-[11px] text-[#64748B] dark:text-[#94A3B8] mt-0.5">Administration</p>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ id, label, icon: Icon }) => {
            const active = section === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setSection(id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#EFF6FF] dark:bg-[#1E3A8A]/25 text-[#1D4ED8] dark:text-[#93C5FD]'
                    : 'text-[#475569] dark:text-[#94A3B8] hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937] hover:text-[#0F172A] dark:hover:text-[#F1F5F9]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#E4E7EC] dark:border-[#1F2937] space-y-3">
          <div className="text-xs px-2">
            <p className="font-medium truncate">{user.fullName}</p>
            <p className="text-[#64748B] dark:text-[#94A3B8] truncate">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onExitToStore}
            className="w-full py-2 px-3 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-xs font-medium inline-flex items-center justify-center gap-1.5 hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937]"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Back to Storefront
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-20 h-16 px-6 border-b border-[#E4E7EC] dark:border-[#1F2937] bg-white/95 dark:bg-[#111827]/95 backdrop-blur flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onExitToStore}
              className="lg:hidden p-2 rounded-lg border border-[#E4E7EC] dark:border-[#1F2937]"
              aria-label="Back to store"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <p className="text-xs text-[#64748B] dark:text-[#94A3B8] whitespace-nowrap">
              Admin <span className="mx-1.5">/</span> <span className="text-[#0F172A] dark:text-[#F1F5F9] font-medium">{sectionTitle}</span>
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-[#E4E7EC] dark:border-[#1F2937] text-[#475569] dark:text-[#CBD5E1] hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937]"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3.5 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-xs font-medium inline-flex items-center gap-1.5 hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937] whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" /> Export Sales CSV
            </button>
          </div>
        </header>

        {/* Mobile section switcher */}
        <div className="lg:hidden flex overflow-x-auto gap-1 px-4 py-2 border-b border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827]">
          {navItems.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                section === id ? 'bg-[#1D4ED8] text-white' : 'text-[#64748B] dark:text-[#94A3B8]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <main className="flex-1 p-6 max-w-[1360px] w-full mx-auto">
          {loading && section !== 'dbms' ? (
            <div className="py-24 flex justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1D4ED8]" />
            </div>
          ) : section === 'overview' && analytics ? (
            <div className="space-y-6">
              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Total Revenue</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{formatINR(analytics.kpis.revenue)}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">Excl. cancelled orders</p>
                </div>
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Orders</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{analytics.kpis.totalOrders}</p>
                  <p className="mt-1 text-[11px] text-[#B45309] dark:text-[#FCD34D]">{analytics.kpis.pendingOrders} pending</p>
                </div>
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Customers</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{analytics.kpis.totalCustomers}</p>
                  <p className="mt-1 text-[11px] text-[#64748B]">Registered buyers</p>
                </div>
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
                  <p className="text-xs text-[#64748B] dark:text-[#94A3B8]">Active Products</p>
                  <p className="mt-2 font-mono text-2xl font-semibold tabular-nums">{analytics.kpis.totalProducts}</p>
                  <p className="mt-1 text-[11px] text-[#B91C1C] dark:text-[#FCA5A5]">
                    {analytics.kpis.lowStockCount} low · {analytics.kpis.outOfStockCount} out of stock
                  </p>
                </div>
              </div>

              {/* Charts */}
              <div className="grid lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
                  <h2 className="text-sm font-semibold mb-4">Daily Sales (Last 14 Days)</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={analytics.dailySales}>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1F2937' : '#E4E7EC'} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }} />
                        <YAxis tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                        <Tooltip formatter={(val: any) => formatINR(Number(val))} contentStyle={{ background: darkMode ? '#111827' : '#fff', borderColor: darkMode ? '#334155' : '#E4E7EC', fontSize: 12 }} />
                        <Area type="monotone" dataKey="revenue" stroke="#1D4ED8" fill="#1D4ED8" fillOpacity={0.14} strokeWidth={2} />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
                  <h2 className="text-sm font-semibold mb-4">Monthly Revenue (Last 6 Months)</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.monthlySales}>
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1F2937' : '#E4E7EC'} />
                        <XAxis dataKey="label" tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }} />
                        <YAxis tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                        <Tooltip formatter={(val: any) => formatINR(Number(val))} contentStyle={{ background: darkMode ? '#111827' : '#fff', borderColor: darkMode ? '#334155' : '#E4E7EC', fontSize: 12 }} />
                        <Bar dataKey="revenue" fill="#1D4ED8" radius={[6, 6, 0, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              {/* Category revenue + Low-stock alerts */}
              <div className="grid lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5">
                  <h2 className="text-sm font-semibold mb-4">Revenue by Category</h2>
                  <div className="h-56 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={analytics.categoryRevenue} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" stroke={darkMode ? '#1F2937' : '#E4E7EC'} />
                        <XAxis type="number" tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                        <YAxis dataKey="name" type="category" width={110} tick={{ fontSize: 11, fill: darkMode ? '#94A3B8' : '#64748B' }} />
                        <Tooltip formatter={(val: any) => formatINR(Number(val))} contentStyle={{ background: darkMode ? '#111827' : '#fff', borderColor: darkMode ? '#334155' : '#E4E7EC', fontSize: 12 }} />
                        <Bar dataKey="revenue" fill="#0F172A" className="dark:fill-[#3B82F6]" radius={[0, 6, 6, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-7 bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#E4E7EC] dark:border-[#1F2937] flex items-center justify-between">
                    <h2 className="text-sm font-semibold">Automatic Low-Stock Alerts</h2>
                    <span className="text-xs font-mono text-[#B91C1C] dark:text-[#FCA5A5]">{analytics.lowStockAlerts.length} flagged</span>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                        <tr>
                          <th className="px-4 py-2.5 text-left font-medium">Product</th>
                          <th className="px-4 py-2.5 text-right font-medium">Stock / Threshold</th>
                          <th className="px-4 py-2.5 text-right font-medium">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                        {analytics.lowStockAlerts.length === 0 ? (
                          <tr><td colSpan={3} className="px-4 py-6 text-center text-[#64748B]">All SKUs are healthy above reorder thresholds.</td></tr>
                        ) : (
                          analytics.lowStockAlerts.map((item) => (
                            <tr key={item.product_id}>
                              <td className="px-4 py-2.5">
                                <p className="font-medium">{item.product_name}</p>
                                <p className="text-[11px] font-mono text-[#64748B]">{item.sku} · {item.warehouse_location}</p>
                              </td>
                              <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                                <span className={item.quantity_available === 0 ? 'text-[#B91C1C] font-semibold' : 'text-[#B45309] font-semibold'}>
                                  {item.quantity_available}
                                </span>
                                <span className="text-[#94A3B8]"> / {item.reorder_threshold}</span>
                              </td>
                              <td className="px-4 py-2.5 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleQuickRestock(item.product_id, 10, 'Quick restock from low-stock alert')}
                                  className="px-2.5 py-1 rounded-md border border-[#D0D5DD] dark:border-[#334155] text-[11px] font-medium hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937] whitespace-nowrap"
                                >
                                  +10 Restock
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            </div>
          ) : section === 'products' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-semibold">Products ({products.length})</h1>
                <button
                  type="button"
                  onClick={openCreateProduct}
                  className="px-4 py-2 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4" /> Add Product
                </button>
              </div>
              <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">SKU</th>
                        <th className="px-4 py-3 text-left font-medium">Product</th>
                        <th className="px-4 py-3 text-left font-medium">Category</th>
                        <th className="px-4 py-3 text-right font-medium">Price</th>
                        <th className="px-4 py-3 text-right font-medium">Stock</th>
                        <th className="px-4 py-3 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                      {products.map((p) => (
                        <tr key={p.id} className="hover:bg-[#F8FAFC] dark:hover:bg-[#1E293B]/40">
                          <td className="px-4 py-2.5 font-mono text-[#64748B]">{p.sku}</td>
                          <td className="px-4 py-2.5 font-medium">{p.name}{p.isFeatured ? ' · Featured' : ''}{p.isActive === false ? ' (Archived)' : ''}</td>
                          <td className="px-4 py-2.5 text-[#64748B]">{p.categoryName}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums">{formatINR(p.price)}</td>
                          <td className={`px-4 py-2.5 text-right font-mono tabular-nums font-medium ${p.quantityAvailable === 0 ? 'text-[#B91C1C]' : p.quantityAvailable <= p.reorderThreshold ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                            {p.quantityAvailable}
                          </td>
                          <td className="px-4 py-2.5 text-right whitespace-nowrap">
                            <button type="button" onClick={() => openEditProduct(p)} className="p-1.5 text-[#475569] hover:text-[#1D4ED8]" aria-label="Edit"><Pencil className="w-3.5 h-3.5 inline" /></button>
                            <button type="button" onClick={() => handleDeleteProduct(p.id, p.name)} className="p-1.5 text-[#475569] hover:text-[#B91C1C] ml-1" aria-label="Delete"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : section === 'categories' ? (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h1 className="font-display text-2xl font-semibold">Categories ({categories.length})</h1>
                <button
                  type="button"
                  onClick={() => { setCatForm({ id: 0, name: '', description: '' }); setShowCatForm(true); }}
                  className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium inline-flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" /> Add Category
                </button>
              </div>
              {showCatForm && (
                <form onSubmit={handleSaveCategory} className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl p-5 grid sm:grid-cols-3 gap-3 items-end">
                  <div>
                    <label className="block text-xs font-medium mb-1">Name</label>
                    <input required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">Description</label>
                    <input value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium">Save</button>
                    <button type="button" onClick={() => setShowCatForm(false)} className="px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-xs font-medium">Cancel</button>
                  </div>
                </form>
              )}
              <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium">Name</th>
                      <th className="px-4 py-3 text-left font-medium">Slug</th>
                      <th className="px-4 py-3 text-right font-medium">Products</th>
                      <th className="px-4 py-3 text-right font-medium">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                    {categories.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-3 font-medium">{c.name}</td>
                        <td className="px-4 py-3 font-mono text-[#64748B]">{c.slug}</td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums">{c.productCount ?? 0}</td>
                        <td className="px-4 py-3 text-right">
                          <button type="button" onClick={() => { setCatForm({ id: c.id, name: c.name, description: c.description }); setShowCatForm(true); }} className="p-1.5 hover:text-[#1D4ED8]"><Pencil className="w-3.5 h-3.5 inline" /></button>
                          <button type="button" onClick={() => handleDeleteCategory(c.id)} className="p-1.5 hover:text-[#B91C1C] ml-1"><Trash2 className="w-3.5 h-3.5 inline" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : section === 'inventory' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <h1 className="font-display text-2xl font-semibold">Inventory Management</h1>
                <div className="flex gap-1 p-1 rounded-lg bg-[#ECEFF3] dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937]">
                  <button type="button" onClick={() => setInvView('levels')} className={`px-3 py-1.5 rounded-md text-xs font-medium ${invView === 'levels' ? 'bg-white dark:bg-[#1F2937] shadow-sm' : 'text-[#64748B]'}`}>Stock Levels</button>
                  <button type="button" onClick={() => setInvView('ledger')} className={`px-3 py-1.5 rounded-md text-xs font-medium ${invView === 'ledger' ? 'bg-white dark:bg-[#1F2937] shadow-sm' : 'text-[#64748B]'}`}>Transaction Ledger</button>
                </div>
              </div>

              {invView === 'levels' ? (
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                        <tr>
                          <th className="px-4 py-3 text-left font-medium">SKU</th>
                          <th className="px-4 py-3 text-left font-medium">Product</th>
                          <th className="px-4 py-3 text-left font-medium">Location</th>
                          <th className="px-4 py-3 text-right font-medium">Available</th>
                          <th className="px-4 py-3 text-right font-medium">Threshold</th>
                          <th className="px-4 py-3 text-left font-medium">Status</th>
                          <th className="px-4 py-3 text-right font-medium">Adjust</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                        {[...products].sort((a, b) => a.quantityAvailable - b.quantityAvailable).map((p) => (
                          <tr key={p.id}>
                            <td className="px-4 py-2.5 font-mono text-[#64748B]">{p.sku}</td>
                            <td className="px-4 py-2.5 font-medium">{p.name}</td>
                            <td className="px-4 py-2.5 font-mono text-[#64748B]">{p.warehouseLocation}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums font-semibold">{p.quantityAvailable}</td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#64748B]">{p.reorderThreshold}</td>
                            <td className={`px-4 py-2.5 font-medium ${p.quantityAvailable === 0 ? 'text-[#B91C1C]' : p.quantityAvailable <= p.reorderThreshold ? 'text-[#B45309]' : 'text-[#15803D]'}`}>
                              {p.quantityAvailable === 0 ? 'Out of Stock' : p.quantityAvailable <= p.reorderThreshold ? 'Low Stock' : 'In Stock'}
                            </td>
                            <td className="px-4 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => { setStockTarget(p); setStockDelta('10'); setStockNote('Warehouse restock'); }}
                                className="px-2.5 py-1 rounded border border-[#D0D5DD] dark:border-[#334155] text-[11px] font-medium hover:bg-[#F8FAFC] dark:hover:bg-[#1F2937]"
                              >
                                Adjust
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                        <tr>
                          <th className="px-4 py-3 text-left font-medium">SKU</th>
                          <th className="px-4 py-3 text-left font-medium">Type</th>
                          <th className="px-4 py-3 text-right font-medium">Change</th>
                          <th className="px-4 py-3 text-right font-medium">Stock</th>
                          <th className="px-4 py-3 text-left font-medium">Reference</th>
                          <th className="px-4 py-3 text-left font-medium">By</th>
                          <th className="px-4 py-3 text-left font-medium">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                        {transactions.map((t) => (
                          <tr key={t.id}>
                            <td className="px-4 py-2.5 font-mono">{t.sku}</td>
                            <td className="px-4 py-2.5 font-mono text-[#64748B]">{t.transactionType}</td>
                            <td className={`px-4 py-2.5 text-right font-mono tabular-nums font-medium ${t.quantityChange < 0 ? 'text-[#B91C1C]' : 'text-[#15803D]'}`}>
                              {t.quantityChange > 0 ? `+${t.quantityChange}` : t.quantityChange}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#64748B]">{t.previousStock} → {t.newStock}</td>
                            <td className="px-4 py-2.5">{t.referenceNote}</td>
                            <td className="px-4 py-2.5 text-[#64748B]">{t.createdBy}</td>
                            <td className="px-4 py-2.5 font-mono text-[#64748B] whitespace-nowrap">{formatDateTime(t.createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          ) : section === 'orders' ? (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-semibold">Orders ({orders.length})</h1>
              <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">Order</th>
                        <th className="px-4 py-3 text-left font-medium">Customer</th>
                        <th className="px-4 py-3 text-left font-medium">Items</th>
                        <th className="px-4 py-3 text-left font-medium">Payment</th>
                        <th className="px-4 py-3 text-right font-medium">Total</th>
                        <th className="px-4 py-3 text-left font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                      {orders.map((o) => (
                        <tr key={o.id}>
                          <td className="px-4 py-3">
                            <p className="font-mono font-semibold">{o.orderNumber}</p>
                            <p className="text-[11px] text-[#64748B]">{formatDate(o.createdAt)}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium">{o.customer?.fullName}</p>
                            <p className="text-[11px] text-[#64748B]">{o.customer?.email}</p>
                          </td>
                          <td className="px-4 py-3 text-[#64748B] tabular-nums">{o.items.reduce((s, i) => s + i.quantity, 0)} units</td>
                          <td className="px-4 py-3 font-mono text-[#64748B]">{o.payment?.method} · {o.payment?.status}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">{formatINR(o.totalAmount)}</td>
                          <td className="px-4 py-3">
                            <select
                              aria-label={`Status for ${o.orderNumber}`}
                              disabled={o.status === 'Cancelled'}
                              value={o.status}
                              onChange={(e) => handleUpdateOrderStatus(o.id, e.target.value)}
                              className="rounded-md border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-2.5 py-1.5 text-xs font-medium disabled:opacity-60"
                            >
                              {ORDER_STATUSES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : section === 'customers' ? (
            <div className="space-y-5">
              <h1 className="font-display text-2xl font-semibold">Customers ({customers.length})</h1>
              <div className="bg-white dark:bg-[#111827] border border-[#E4E7EC] dark:border-[#1F2937] rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#F8FAFC] dark:bg-[#0B0F17] text-[#64748B] border-b border-[#E4E7EC] dark:border-[#1F2937]">
                      <tr>
                        <th className="px-4 py-3 text-left font-medium">Name</th>
                        <th className="px-4 py-3 text-left font-medium">Email</th>
                        <th className="px-4 py-3 text-left font-medium">Role</th>
                        <th className="px-4 py-3 text-right font-medium">Orders</th>
                        <th className="px-4 py-3 text-right font-medium">Lifetime Spend</th>
                        <th className="px-4 py-3 text-left font-medium">Joined</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F1F5F9] dark:divide-[#1F2937]">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="px-4 py-3 font-medium">{c.fullName}</td>
                          <td className="px-4 py-3 text-[#64748B]">{c.email}</td>
                          <td className="px-4 py-3 capitalize">{c.role}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums">{c.orderCount}</td>
                          <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold">{formatINR(c.lifetimeSpend)}</td>
                          <td className="px-4 py-3 font-mono text-[#64748B]">{formatDate(c.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <DbmsLab onToast={onToast} />
          )}
        </main>
      </div>

      {/* Product Add/Edit Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="w-full max-w-xl rounded-xl border border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] shadow-2xl overflow-hidden my-8">
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#E4E7EC] dark:border-[#1F2937]">
              <h2 className="text-base font-semibold">{editingProduct ? 'Edit Product' : 'Add New Product'}</h2>
              <button type="button" onClick={() => setProductModalOpen(false)} className="p-1.5 rounded hover:bg-[#F1F5F9] dark:hover:bg-[#1F2937]">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="p-6 grid sm:grid-cols-2 gap-3.5 text-xs">
              <div>
                <label className="block font-medium mb-1">SKU</label>
                <input required value={productForm.sku} onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-medium mb-1">Category</label>
                <select value={productForm.categoryId} onChange={(e) => setProductForm({ ...productForm, categoryId: Number(e.target.value) })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Product name</label>
                <input required value={productForm.name} onChange={(e) => setProductForm({ ...productForm, name: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2" />
              </div>
              <div>
                <label className="block font-medium mb-1">Price (₹)</label>
                <input required type="number" min="1" step="0.01" value={productForm.price} onChange={(e) => setProductForm({ ...productForm, price: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono" />
              </div>
              <div>
                <label className="block font-medium mb-1">Compare-at MRP (₹)</label>
                <input type="number" min="1" step="0.01" value={productForm.compareAtPrice} onChange={(e) => setProductForm({ ...productForm, compareAtPrice: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Description</label>
                <textarea required rows={3} value={productForm.description} onChange={(e) => setProductForm({ ...productForm, description: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2" />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-medium mb-1">Product Image URL (or pick studio asset)</label>
                <input value={productForm.imageUrl} onChange={(e) => setProductForm({ ...productForm, imageUrl: e.target.value })} placeholder="Leave blank for custom studio illustration plate" className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono" />
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {GENERATED_STUDIO_IMAGES.map((img) => (
                    <button key={img.url} type="button" onClick={() => setProductForm({ ...productForm, imageUrl: img.url })} className="text-[11px] text-[#1D4ED8] hover:underline">
                      {img.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block font-medium mb-1">Brand</label>
                <input required value={productForm.brand} onChange={(e) => setProductForm({ ...productForm, brand: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2" />
              </div>
              <div>
                <label className="block font-medium mb-1">Warehouse Bin</label>
                <input value={productForm.warehouseLocation} onChange={(e) => setProductForm({ ...productForm, warehouseLocation: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono" />
              </div>
              {!editingProduct && (
                <div>
                  <label className="block font-medium mb-1">Initial Stock</label>
                  <input required type="number" min="0" value={productForm.quantityAvailable} onChange={(e) => setProductForm({ ...productForm, quantityAvailable: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono" />
                </div>
              )}
              <div>
                <label className="block font-medium mb-1">Low-Stock Threshold</label>
                <input required type="number" min="0" value={productForm.reorderThreshold} onChange={(e) => setProductForm({ ...productForm, reorderThreshold: e.target.value })} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono" />
              </div>
              <div className="sm:col-span-2 flex items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={productForm.isFeatured} onChange={(e) => setProductForm({ ...productForm, isFeatured: e.target.checked })} />
                  Featured on homepage
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={productForm.isActive} onChange={(e) => setProductForm({ ...productForm, isActive: e.target.checked })} />
                  Active in catalog
                </label>
              </div>
              <div className="sm:col-span-2 flex justify-end gap-2 pt-3 border-t border-[#E4E7EC] dark:border-[#1F2937]">
                <button type="button" onClick={() => setProductModalOpen(false)} className="px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] font-medium">Cancel</button>
                <button type="submit" className="px-5 py-2 rounded-lg bg-[#1D4ED8] text-white font-medium">
                  {editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      {stockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-sm rounded-xl border border-[#E4E7EC] dark:border-[#1F2937] bg-white dark:bg-[#111827] p-6 space-y-4">
            <h2 className="text-base font-semibold">Adjust Stock · {stockTarget.sku}</h2>
            <p className="text-xs text-[#64748B]">Current available: <strong className="font-mono text-[#0F172A] dark:text-[#F1F5F9]">{stockTarget.quantityAvailable}</strong> units</p>
            <div>
              <label className="block text-xs font-medium mb-1">Quantity change (e.g. +15 or -3)</label>
              <input type="number" value={stockDelta} onChange={(e) => setStockDelta(e.target.value)} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 font-mono text-sm" />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Ledger note</label>
              <input value={stockNote} onChange={(e) => setStockNote(e.target.value)} className="w-full rounded-lg border border-[#D0D5DD] dark:border-[#334155] bg-white dark:bg-[#0B0F17] px-3 py-2 text-sm" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setStockTarget(null)} className="px-4 py-2 rounded-lg border border-[#D0D5DD] dark:border-[#334155] text-xs font-medium">Cancel</button>
              <button
                type="button"
                onClick={() => handleQuickRestock(stockTarget.id, Number(stockDelta), stockNote)}
                className="px-4 py-2 rounded-lg bg-[#1D4ED8] text-white text-xs font-medium"
              >
                Apply Adjustment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
