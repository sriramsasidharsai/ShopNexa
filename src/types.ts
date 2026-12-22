export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  phone?: string | null;
  role: 'customer' | 'admin';
  isActive?: boolean;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  imageUrl: string;
  productCount?: number;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  compareAtPrice: number | null;
  brand: string;
  imageUrl: string;
  visualVariant: string;
  specs: Record<string, string>;
  isFeatured: boolean;
  isActive?: boolean;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
  quantityAvailable: number;
  reorderThreshold: number;
  warehouseLocation: string;
  stockStatus?: 'In Stock' | 'Low Stock' | 'Out of Stock';
}

export interface CartItem {
  cartItemId: number;
  productId: number;
  sku: string;
  name: string;
  slug: string;
  brand: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string;
  visualVariant: string;
  quantity: number;
  quantityAvailable: number;
  categoryName: string;
  lineTotal: number;
}

export interface OrderPricing {
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  appliedCoupon: string | null;
}

export interface CartState {
  cartId: number | null;
  items: CartItem[];
  itemCount: number;
  pricing: OrderPricing;
}

export interface WishlistItem {
  wishlistId: number;
  productId: number;
  sku: string;
  name: string;
  slug: string;
  brand: string;
  price: number;
  compareAtPrice: number | null;
  imageUrl: string;
  visualVariant: string;
  categoryName: string;
  quantityAvailable: number;
  reorderThreshold: number;
}

export interface Address {
  id: number;
  label: string;
  recipientName: string;
  phone: string;
  line1: string;
  line2?: string | null;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  isDefault: boolean;
}

export interface OrderItem {
  id?: number;
  productId: number;
  productNameSnapshot?: string;
  productSkuSnapshot?: string;
  name?: string;
  sku?: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
}

export interface OrderPayment {
  id: number;
  paymentReference: string;
  method: 'UPI' | 'Card' | 'NetBanking' | 'COD';
  status: 'Pending' | 'Paid' | 'Failed' | 'Refunded';
  amount: number;
  paidAt?: string | null;
}

export interface OrderRecord {
  id: number;
  orderNumber: string;
  userId?: number;
  status: 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  couponCode?: string | null;
  notes?: string | null;
  shipping: {
    recipientName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    postalCode?: string;
    country?: string;
  };
  createdAt: string;
  updatedAt?: string;
  items: OrderItem[];
  payment: OrderPayment | null;
  customer?: { fullName: string; email: string };
}

export interface AdminAnalytics {
  kpis: {
    revenue: number;
    totalOrders: number;
    pendingOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
    outOfStockCount: number;
  };
  lowStockAlerts: Array<{
    product_id: number;
    sku: string;
    product_name: string;
    category_name: string;
    quantity_available: number;
    reorder_threshold: number;
    warehouse_location: string;
    deficit_units: number;
  }>;
  dailySales: Array<{ label: string; revenue: number; orders: number }>;
  monthlySales: Array<{ label: string; revenue: number; orders: number }>;
  categoryRevenue: Array<{ name: string; orders: number; units: number; revenue: number }>;
  statusBreakdown: Array<{ status: string; count: number }>;
}

export interface CouponInfo {
  code: string;
  label: string;
  type: 'percent' | 'flat';
  value: number;
  minOrder: number;
}
