import crypto from 'crypto';
import { z } from 'zod';

export const COUPON_CODES: Record<string, { label: string; type: 'percent' | 'flat'; value: number; minOrder: number }> = {
  KORA10: { label: '10% off orders above ₹4,999', type: 'percent', value: 10, minOrder: 4999 },
  SAVE15: { label: '15% off orders above ₹19,999', type: 'percent', value: 15, minOrder: 19999 },
  FIRST500: { label: '₹500 off orders above ₹2,999', type: 'flat', value: 500, minOrder: 2999 },
};

export const FREE_DELIVERY_THRESHOLD = 1999;
export const STANDARD_DELIVERY_CHARGE = 149;
export const GST_RATE = 0.18;

export interface OrderPricing {
  subtotal: number;
  discountAmount: number;
  deliveryCharge: number;
  taxAmount: number;
  totalAmount: number;
  appliedCoupon: string | null;
}

export function calculateOrderTotals(subtotal: number, rawCoupon?: string | null): OrderPricing {
  const safeSubtotal = Math.max(0, Number(subtotal.toFixed(2)));
  let discountAmount = 0;
  let appliedCoupon: string | null = null;

  const code = (rawCoupon || '').trim().toUpperCase();
  if (code && COUPON_CODES[code]) {
    const rule = COUPON_CODES[code];
    if (safeSubtotal >= rule.minOrder) {
      discountAmount =
        rule.type === 'percent'
          ? Math.round((safeSubtotal * rule.value) / 100)
          : rule.value;
      discountAmount = Math.min(discountAmount, safeSubtotal);
      appliedCoupon = code;
    }
  }

  const afterDiscount = Math.max(0, safeSubtotal - discountAmount);
  const deliveryCharge = afterDiscount === 0 || afterDiscount >= FREE_DELIVERY_THRESHOLD ? 0 : STANDARD_DELIVERY_CHARGE;
  const taxAmount = Math.round(afterDiscount * GST_RATE);
  const totalAmount = Number((afterDiscount + deliveryCharge + taxAmount).toFixed(2));

  return {
    subtotal: safeSubtotal,
    discountAmount,
    deliveryCharge,
    taxAmount,
    totalAmount,
    appliedCoupon,
  };
}

export function generateOrderNumber(): string {
  const year = new Date().getFullYear();
  const suffix = crypto.randomInt(100000, 999999);
  return `KR-${year}-${suffix}`;
}

export function generatePaymentReference(): string {
  const token = crypto.randomBytes(4).toString('hex').toUpperCase();
  const ts = Date.now().toString().slice(-5);
  return `PAY-${ts}-${token}`;
}

export function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  const neutralized = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(neutralized)) {
    return `"${neutralized.replace(/"/g, '""')}"`;
  }
  return neutralized;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export const registerSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().min(2, 'Full name is required').max(120),
  phone: z.string().max(24).optional().default(''),
});

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

export const addressSchema = z.object({
  label: z.string().min(1).max(40).default('Home'),
  recipientName: z.string().min(2).max(120),
  phone: z.string().min(7).max(24),
  line1: z.string().min(4).max(200),
  line2: z.string().max(200).optional().default(''),
  city: z.string().min(2).max(80),
  state: z.string().min(2).max(80),
  postalCode: z.string().min(5).max(12),
  country: z.string().min(2).max(60).default('India'),
  isDefault: z.boolean().optional().default(false),
});

export const placeOrderSchema = z.object({
  addressId: z.number().int().positive(),
  paymentMethod: z.enum(['UPI', 'Card', 'NetBanking', 'COD']),
  couponCode: z.string().max(32).optional().nullable(),
  notes: z.string().max(300).optional().default(''),
  simulatePaymentFailure: z.boolean().optional().default(false),
});

export const productUpsertSchema = z.object({
  sku: z.string().min(3).max(40),
  name: z.string().min(2).max(160),
  categoryId: z.number().int().positive(),
  brand: z.string().min(1).max(80).default('Kora'),
  description: z.string().min(8).max(1200),
  price: z.number().positive().max(10000000),
  compareAtPrice: z.number().positive().max(10000000).optional().nullable(),
  imageUrl: z.string().max(500).optional().default(''),
  visualVariant: z.string().max(40).optional().default('generic'),
  specs: z.record(z.string(), z.string()).optional().default({}),
  isFeatured: z.boolean().optional().default(false),
  isActive: z.boolean().optional().default(true),
  quantityAvailable: z.number().int().min(0).max(100000).optional(),
  reorderThreshold: z.number().int().min(0).max(10000).optional(),
  warehouseLocation: z.string().max(40).optional(),
});

export const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];
