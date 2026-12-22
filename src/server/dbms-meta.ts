export interface ShowcaseQuery {
  id: string;
  title: string;
  concept: string;
  description: string;
  sql: string;
}

export const SHOWCASE_QUERIES: ShowcaseQuery[] = [
  {
    id: 'inner_join_catalog',
    title: 'Active Product Catalog with Inventory',
    concept: 'Multi-Table INNER JOIN',
    description: 'Combines products, categories, and inventory tables via foreign keys to compute live stock health.',
    sql: `SELECT p.sku, p.name, c.name AS category, p.price, i.quantity_available, i.reorder_threshold,
  CASE WHEN i.quantity_available = 0 THEN 'Out of Stock'
       WHEN i.quantity_available <= i.reorder_threshold THEN 'Low Stock'
       ELSE 'In Stock' END AS stock_status
FROM products p
INNER JOIN categories c ON p.category_id = c.id
INNER JOIN inventory i ON p.id = i.product_id
ORDER BY i.quantity_available ASC, p.price DESC
LIMIT 15;`,
  },
  {
    id: 'view_category_revenue',
    title: 'Category Revenue Breakdown (SQL View)',
    concept: 'SQL View & Aggregation',
    description: 'Reads pre-defined view vw_category_revenue using LEFT JOIN, COUNT(DISTINCT), and SUM excluding cancelled orders.',
    sql: `SELECT category_name, total_orders, units_sold, gross_revenue
FROM vw_category_revenue
ORDER BY gross_revenue DESC;`,
  },
  {
    id: 'low_stock_view',
    title: 'Low-Stock Reorder Alerts (SQL View)',
    concept: 'Filtered View & Deficit Expression',
    description: 'Queries vw_low_stock_alerts to flag SKUs where available quantity is at or below reorder threshold.',
    sql: `SELECT sku, product_name, category_name, quantity_available, reorder_threshold, deficit_units, warehouse_location
FROM vw_low_stock_alerts;`,
  },
  {
    id: 'subquery_above_avg',
    title: 'Premium Products Above Category Average',
    concept: 'Correlated Subquery',
    description: 'Finds products whose price exceeds the average unit price within their own category.',
    sql: `SELECT p.sku, p.name, c.name AS category, p.price,
  ROUND((SELECT AVG(p2.price) FROM products p2 WHERE p2.category_id = p.category_id), 2) AS category_avg
FROM products p
INNER JOIN categories c ON p.category_id = c.id
WHERE p.price > (SELECT AVG(p2.price) FROM products p2 WHERE p2.category_id = p.category_id)
ORDER BY c.name, p.price DESC
LIMIT 15;`,
  },
  {
    id: 'customer_ltv_rank',
    title: 'Customer Lifetime Spend Ranking',
    concept: 'Window Function & View',
    description: 'Applies RANK() OVER to rank customers by net non-cancelled order spend from vw_customer_order_summary.',
    sql: `SELECT RANK() OVER (ORDER BY lifetime_spend DESC) AS spend_rank,
  full_name, email, order_count, lifetime_spend
FROM vw_customer_order_summary
LIMIT 10;`,
  },
  {
    id: 'payment_method_split',
    title: 'Revenue & Success Rate by Payment Method',
    concept: 'GROUP BY & Conditional Aggregation',
    description: 'Aggregates completed payments across UPI, Card, NetBanking, and COD.',
    sql: `SELECT method, COUNT(*)::int AS transactions,
  SUM(CASE WHEN status = 'Paid' THEN 1 ELSE 0 END)::int AS paid_count,
  SUM(CASE WHEN status = 'Refunded' THEN 1 ELSE 0 END)::int AS refunded_count,
  COALESCE(SUM(CASE WHEN status <> 'Refunded' THEN amount ELSE 0 END), 0)::numeric(12,2) AS net_amount
FROM payments
GROUP BY method
ORDER BY net_amount DESC;`,
  },
  {
    id: 'top_selling_products',
    title: 'Top Selling SKUs by Quantity & Revenue',
    concept: 'Multi-Table JOIN + HAVING',
    description: 'Identifies best-selling items across confirmed and delivered orders.',
    sql: `SELECT p.sku, p.name, SUM(oi.quantity)::int AS total_qty,
  SUM(oi.line_total)::numeric(12,2) AS total_revenue
FROM order_items oi
INNER JOIN orders o ON oi.order_id = o.id
INNER JOIN products p ON oi.product_id = p.id
WHERE o.status <> 'Cancelled'
GROUP BY p.sku, p.name
HAVING SUM(oi.quantity) >= 1
ORDER BY total_revenue DESC
LIMIT 12;`,
  },
  {
    id: 'recent_ledger',
    title: 'Recent Inventory Audit Transactions',
    concept: 'Temporal Audit Log Query',
    description: 'Joins inventory_transactions with products and orders to trace every atomic stock movement.',
    sql: `SELECT t.id, p.sku, t.transaction_type, t.quantity_change, t.previous_stock, t.new_stock,
  COALESCE(o.order_number, '—') AS order_ref, t.created_by, t.created_at
FROM inventory_transactions t
INNER JOIN products p ON t.product_id = p.id
LEFT JOIN orders o ON t.order_id = o.id
ORDER BY t.created_at DESC, t.id DESC
LIMIT 20;`,
  },
];

export const ER_TABLES = [
  {
    name: 'users',
    group: 'Identity',
    pk: 'id',
    fks: [],
    note: 'Stores customers and admins; unique email & optional Firebase UID.',
    columns: ['id (PK)', 'uid (UQ)', 'email (UQ)', 'password_hash', 'full_name', 'phone', 'role (CHK)', 'is_active'],
  },
  {
    name: 'addresses',
    group: 'Identity',
    pk: 'id',
    fks: ['user_id -> users.id'],
    note: 'Multiple saved delivery addresses per customer (1:N).',
    columns: ['id (PK)', 'user_id (FK)', 'label', 'recipient_name', 'phone', 'line1', 'city', 'state', 'postal_code'],
  },
  {
    name: 'categories',
    group: 'Catalog',
    pk: 'id',
    fks: [],
    note: 'Normalized product taxonomy separating category metadata from products.',
    columns: ['id (PK)', 'name (UQ)', 'slug (UQ)', 'description', 'image_url'],
  },
  {
    name: 'products',
    group: 'Catalog',
    pk: 'id',
    fks: ['category_id -> categories.id'],
    note: 'Master SKU catalog with price CHECK >= 0 and indexed category/price.',
    columns: ['id (PK)', 'sku (UQ)', 'name', 'slug (UQ)', 'price (CHK)', 'category_id (FK)', 'brand', 'is_featured'],
  },
  {
    name: 'inventory',
    group: 'Stock',
    pk: 'id',
    fks: ['product_id -> products.id (1:1 UQ)'],
    note: 'Separated for high-concurrency row-level locking (SELECT ... FOR UPDATE).',
    columns: ['id (PK)', 'product_id (FK UQ)', 'quantity_available (CHK>=0)', 'quantity_reserved', 'reorder_threshold', 'warehouse_location'],
  },
  {
    name: 'inventory_transactions',
    group: 'Stock',
    pk: 'id',
    fks: ['product_id -> products.id', 'order_id -> orders.id'],
    note: 'Immutable audit ledger recording every SALE, RESTOCK, and RESTORE.',
    columns: ['id (PK)', 'product_id (FK)', 'order_id (FK)', 'transaction_type', 'quantity_change', 'previous_stock', 'new_stock'],
  },
  {
    name: 'cart',
    group: 'Shopping',
    pk: 'id',
    fks: ['user_id -> users.id (1:1 UQ)'],
    note: 'Persistent server-side shopping cart container per authenticated user.',
    columns: ['id (PK)', 'user_id (FK UQ)', 'created_at', 'updated_at'],
  },
  {
    name: 'cart_items',
    group: 'Shopping',
    pk: 'id',
    fks: ['cart_id -> cart.id', 'product_id -> products.id'],
    note: 'Composite unique index (cart_id, product_id) prevents duplicate lines.',
    columns: ['id (PK)', 'cart_id (FK)', 'product_id (FK)', 'quantity (CHK>0)', 'added_at'],
  },
  {
    name: 'wishlist',
    group: 'Shopping',
    pk: 'id',
    fks: ['user_id -> users.id', 'product_id -> products.id'],
    note: 'M:N junction table between users and saved products.',
    columns: ['id (PK)', 'user_id (FK)', 'product_id (FK)', 'created_at'],
  },
  {
    name: 'orders',
    group: 'Commerce',
    pk: 'id',
    fks: ['user_id -> users.id', 'address_id -> addresses.id'],
    note: 'Order header with immutable shipping snapshot & status CHECK constraint.',
    columns: ['id (PK)', 'order_number (UQ)', 'user_id (FK)', 'address_id (FK)', 'status (CHK)', 'subtotal', 'discount_amount', 'tax_amount', 'total_amount'],
  },
  {
    name: 'order_items',
    group: 'Commerce',
    pk: 'id',
    fks: ['order_id -> orders.id', 'product_id -> products.id'],
    note: 'Line items freezing historical unit price & SKU at purchase time.',
    columns: ['id (PK)', 'order_id (FK)', 'product_id (FK)', 'product_name_snapshot', 'unit_price', 'quantity (CHK>0)', 'line_total'],
  },
  {
    name: 'payments',
    group: 'Commerce',
    pk: 'id',
    fks: ['order_id -> orders.id (1:1 UQ)'],
    note: 'Tracks simulated UPI/Card/NetBanking/COD authorization and refunds.',
    columns: ['id (PK)', 'order_id (FK UQ)', 'payment_reference (UQ)', 'method (CHK)', 'status (CHK)', 'amount', 'paid_at'],
  },
];

export const NORMALIZATION_STAGES = [
  {
    level: '1NF — First Normal Form',
    rule: 'Eliminate repeating groups and ensure atomic column values.',
    application: 'No comma-separated product lists or multi-valued phones exist inside orders. Every purchased SKU occupies its own row inside order_items, and every saved item occupies its own row inside cart_items and wishlist.',
  },
  {
    level: '2NF — Second Normal Form',
    rule: 'Eliminate partial dependencies on composite candidate keys.',
    application: 'In order_items and cart_items, product descriptions and category metadata are separated into products (keyed solely by product_id) rather than repeated across every line item. Line tables keep only transaction-scoped attributes.',
  },
  {
    level: '3NF — Third Normal Form',
    rule: 'Eliminate transitive dependencies between non-key attributes.',
    application: 'Category name and description depend on category_id rather than product_id, so they live in categories. Mutable stock counters live in inventory (1:1) to isolate row-level locks during checkout from catalog reads. Historical price/address snapshots in order_items/orders preserve point-in-time accounting accuracy.',
  },
];

export const ACID_PROPERTIES = [
  {
    letter: 'A',
    title: 'Atomicity',
    summary: 'Order creation executes inside a single BEGIN / COMMIT transaction: inserting orders, order_items, payments, deducting inventory, writing inventory_transactions, and clearing cart all succeed together or ROLLBACK completely.',
  },
  {
    letter: 'C',
    title: 'Consistency',
    summary: 'Engine-enforced CHECK constraints (quantity_available >= 0, quantity > 0, valid ENUM states), UNIQUE SKU/order numbers, and FOREIGN KEY rules prevent orphan or negative-stock states.',
  },
  {
    letter: 'I',
    title: 'Isolation',
    summary: 'Checkout acquires pessimistic row locks via SELECT ... FOR UPDATE on inventory rows sorted by product_id ASC, preventing lost updates, overselling, and deadlocks under concurrent orders.',
  },
  {
    letter: 'D',
    title: 'Durability',
    summary: 'Once COMMIT returns HTTP 201, every order record, payment reference, and stock ledger mutation is durably persisted to relational WAL storage and immediately reflected in analytics.',
  },
];
