import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users (supports both Firebase Auth UID and email/password accounts)
export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').unique(),
    email: text('email').notNull().unique(),
    passwordHash: text('password_hash'),
    fullName: text('full_name').notNull(),
    phone: text('phone').default(''),
    role: text('role').notNull().default('customer'), // 'customer' | 'admin'
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_users_email').on(table.email),
    index('idx_users_role').on(table.role),
    check('chk_users_role', sql`${table.role} IN ('customer', 'admin')`),
  ]
);

// 2. Categories
export const categories = pgTable(
  'categories',
  {
    id: serial('id').primaryKey(),
    name: text('name').notNull().unique(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull().default(''),
    imageUrl: text('image_url').notNull().default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_categories_slug').on(table.slug)]
);

// 3. Products
export const products = pgTable(
  'products',
  {
    id: serial('id').primaryKey(),
    sku: text('sku').notNull().unique(),
    name: text('name').notNull(),
    slug: text('slug').notNull().unique(),
    description: text('description').notNull(),
    price: numeric('price', { precision: 12, scale: 2 }).notNull(),
    compareAtPrice: numeric('compare_at_price', { precision: 12, scale: 2 }),
    categoryId: integer('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    brand: text('brand').notNull().default('Kora'),
    imageUrl: text('image_url').notNull().default(''),
    visualVariant: text('visual_variant').notNull().default('generic'),
    specs: text('specs').notNull().default('{}'), // JSON string of technical specs
    isFeatured: boolean('is_featured').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_products_category_id').on(table.categoryId),
    index('idx_products_sku').on(table.sku),
    index('idx_products_featured').on(table.isFeatured),
    index('idx_products_price').on(table.price),
    check('chk_products_price_positive', sql`${table.price} >= 0`),
  ]
);

// 4. Inventory (1-to-1 with Products, enforces non-negative stock constraint)
export const inventory = pgTable(
  'inventory',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .unique()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantityAvailable: integer('quantity_available').notNull().default(0),
    quantityReserved: integer('quantity_reserved').notNull().default(0),
    reorderThreshold: integer('reorder_threshold').notNull().default(8),
    warehouseLocation: text('warehouse_location').notNull().default('BLR-A1'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_inventory_product_id').on(table.productId),
    index('idx_inventory_low_stock').on(table.quantityAvailable, table.reorderThreshold),
    check('chk_inventory_qty_non_negative', sql`${table.quantityAvailable} >= 0`),
    check('chk_inventory_reserved_non_negative', sql`${table.quantityReserved} >= 0`),
    check('chk_inventory_threshold_non_negative', sql`${table.reorderThreshold} >= 0`),
  ]
);

// 5. Cart (1-to-1 per User)
export const carts = pgTable(
  'cart',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [index('idx_cart_user_id').on(table.userId)]
);

// 6. Cart Items
export const cartItems = pgTable(
  'cart_items',
  {
    id: serial('id').primaryKey(),
    cartId: integer('cart_id')
      .notNull()
      .references(() => carts.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: integer('quantity').notNull().default(1),
    addedAt: timestamp('added_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_cart_product').on(table.cartId, table.productId),
    index('idx_cart_items_cart_id').on(table.cartId),
    check('chk_cart_items_qty_positive', sql`${table.quantity} > 0`),
  ]
);

// 7. Wishlist
export const wishlist = pgTable(
  'wishlist',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('uq_wishlist_user_product').on(table.userId, table.productId),
    index('idx_wishlist_user_id').on(table.userId),
  ]
);

// 8. Addresses
export const addresses = pgTable(
  'addresses',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    label: text('label').notNull().default('Home'),
    recipientName: text('recipient_name').notNull(),
    phone: text('phone').notNull(),
    line1: text('line1').notNull(),
    line2: text('line2').default(''),
    city: text('city').notNull(),
    state: text('state').notNull(),
    postalCode: text('postal_code').notNull(),
    country: text('country').notNull().default('India'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('idx_addresses_user_id').on(table.userId)]
);

// 9. Orders
export const orders = pgTable(
  'orders',
  {
    id: serial('id').primaryKey(),
    orderNumber: text('order_number').notNull().unique(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    addressId: integer('address_id').references(() => addresses.id, { onDelete: 'set null' }),
    shippingSnapshot: text('shipping_snapshot').notNull(), // JSON snapshot preserves historical delivery address (3NF safe historical record)
    status: text('status').notNull().default('Pending'), // 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled'
    subtotal: numeric('subtotal', { precision: 12, scale: 2 }).notNull(),
    discountAmount: numeric('discount_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    deliveryCharge: numeric('delivery_charge', { precision: 12, scale: 2 }).notNull().default('0'),
    taxAmount: numeric('tax_amount', { precision: 12, scale: 2 }).notNull().default('0'),
    totalAmount: numeric('total_amount', { precision: 12, scale: 2 }).notNull(),
    couponCode: text('coupon_code'),
    notes: text('notes').default(''),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_orders_user_id').on(table.userId),
    index('idx_orders_status').on(table.status),
    index('idx_orders_created_at').on(table.createdAt),
    check(
      'chk_orders_status',
      sql`${table.status} IN ('Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled')`
    ),
    check('chk_orders_total_non_negative', sql`${table.totalAmount} >= 0`),
  ]
);

// 10. Order Items
export const orderItems = pgTable(
  'order_items',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'restrict' }),
    productNameSnapshot: text('product_name_snapshot').notNull(),
    productSkuSnapshot: text('product_sku_snapshot').notNull(),
    unitPrice: numeric('unit_price', { precision: 12, scale: 2 }).notNull(),
    quantity: integer('quantity').notNull(),
    lineTotal: numeric('line_total', { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [
    index('idx_order_items_order_id').on(table.orderId),
    index('idx_order_items_product_id').on(table.productId),
    check('chk_order_items_qty_positive', sql`${table.quantity} > 0`),
  ]
);

// 11. Payments
export const payments = pgTable(
  'payments',
  {
    id: serial('id').primaryKey(),
    orderId: integer('order_id')
      .notNull()
      .unique()
      .references(() => orders.id, { onDelete: 'cascade' }),
    paymentReference: text('payment_reference').notNull().unique(),
    method: text('method').notNull(), // 'UPI' | 'Card' | 'NetBanking' | 'COD'
    status: text('status').notNull().default('Pending'), // 'Pending' | 'Paid' | 'Failed' | 'Refunded'
    amount: numeric('amount', { precision: 12, scale: 2 }).notNull(),
    paidAt: timestamp('paid_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_payments_order_id').on(table.orderId),
    index('idx_payments_status').on(table.status),
    check('chk_payments_method', sql`${table.method} IN ('UPI', 'Card', 'NetBanking', 'COD')`),
    check('chk_payments_status', sql`${table.status} IN ('Pending', 'Paid', 'Failed', 'Refunded')`),
  ]
);

// 12. Inventory Transactions (Audit ledger for ACID demonstration)
export const inventoryTransactions = pgTable(
  'inventory_transactions',
  {
    id: serial('id').primaryKey(),
    productId: integer('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    orderId: integer('order_id').references(() => orders.id, { onDelete: 'set null' }),
    transactionType: text('transaction_type').notNull(), // 'INITIAL_SEED' | 'SALE' | 'RESTOCK' | 'CANCELLATION_RESTORE' | 'ADJUSTMENT' | 'ROLLBACK_TEST'
    quantityChange: integer('quantity_change').notNull(),
    previousStock: integer('previous_stock').notNull(),
    newStock: integer('new_stock').notNull(),
    referenceNote: text('reference_note').notNull().default(''),
    createdBy: text('created_by').notNull().default('system'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('idx_inv_tx_product_id').on(table.productId),
    index('idx_inv_tx_order_id').on(table.orderId),
    index('idx_inv_tx_created_at').on(table.createdAt),
    check(
      'chk_inv_tx_type',
      sql`${table.transactionType} IN ('INITIAL_SEED', 'SALE', 'RESTOCK', 'CANCELLATION_RESTORE', 'ADJUSTMENT', 'ROLLBACK_TEST')`
    ),
  ]
);

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  cart: one(carts, { fields: [users.id], references: [carts.userId] }),
  addresses: many(addresses),
  orders: many(orders),
  wishlistItems: many(wishlist),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  products: many(products),
}));

export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  inventory: one(inventory, { fields: [products.id], references: [inventory.productId] }),
  orderItems: many(orderItems),
  inventoryTransactions: many(inventoryTransactions),
}));

export const inventoryRelations = relations(inventory, ({ one }) => ({
  product: one(products, { fields: [inventory.productId], references: [products.id] }),
}));

export const cartsRelations = relations(carts, ({ one, many }) => ({
  user: one(users, { fields: [carts.userId], references: [users.id] }),
  items: many(cartItems),
}));

export const cartItemsRelations = relations(cartItems, ({ one }) => ({
  cart: one(carts, { fields: [cartItems.cartId], references: [carts.id] }),
  product: one(products, { fields: [cartItems.productId], references: [products.id] }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  user: one(users, { fields: [orders.userId], references: [users.id] }),
  address: one(addresses, { fields: [orders.addressId], references: [addresses.id] }),
  items: many(orderItems),
  payment: one(payments, { fields: [orders.id], references: [payments.orderId] }),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
  product: one(products, { fields: [orderItems.productId], references: [products.id] }),
}));
