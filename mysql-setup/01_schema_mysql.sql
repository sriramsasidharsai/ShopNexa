-- =====================================================================
-- Kora Retail — Web-Based E-Commerce Order & Inventory Management System
-- MySQL 8.0+ Normalized 3NF Relational Schema (InnoDB, utf8mb4)
-- =====================================================================

CREATE DATABASE IF NOT EXISTS kora_retail_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kora_retail_db;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS inventory_transactions;
DROP TABLE IF EXISTS payments;
DROP TABLE IF EXISTS order_items;
DROP TABLE IF EXISTS orders;
DROP TABLE IF EXISTS addresses;
DROP TABLE IF EXISTS wishlist;
DROP TABLE IF EXISTS cart_items;
DROP TABLE IF EXISTS cart;
DROP TABLE IF EXISTS inventory;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS categories;
DROP TABLE IF EXISTS users;
SET FOREIGN_KEY_CHECKS = 1;

-- 1. Users
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  uid VARCHAR(128) NULL UNIQUE,
  email VARCHAR(191) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NULL,
  full_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) DEFAULT '',
  role ENUM('customer', 'admin') NOT NULL DEFAULT 'customer',
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
) ENGINE=InnoDB;

-- 2. Categories
CREATE TABLE categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  slug VARCHAR(120) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  image_url VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 3. Products
CREATE TABLE products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(40) NOT NULL UNIQUE,
  name VARCHAR(160) NOT NULL,
  slug VARCHAR(191) NOT NULL UNIQUE,
  description TEXT NOT NULL,
  price DECIMAL(12, 2) NOT NULL,
  compare_at_price DECIMAL(12, 2) NULL,
  category_id INT NOT NULL,
  brand VARCHAR(80) NOT NULL DEFAULT 'Kora',
  image_url VARCHAR(500) NOT NULL DEFAULT '',
  visual_variant VARCHAR(40) NOT NULL DEFAULT 'generic',
  specs JSON NULL,
  is_featured TINYINT(1) NOT NULL DEFAULT 0,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_products_price_positive CHECK (price >= 0),
  CONSTRAINT fk_products_category FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE RESTRICT,
  INDEX idx_products_category (category_id),
  INDEX idx_products_featured (is_featured),
  INDEX idx_products_price (price)
) ENGINE=InnoDB;

-- 4. Inventory (1:1 separated from products for SELECT ... FOR UPDATE locking)
CREATE TABLE inventory (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL UNIQUE,
  quantity_available INT NOT NULL DEFAULT 0,
  quantity_reserved INT NOT NULL DEFAULT 0,
  reorder_threshold INT NOT NULL DEFAULT 8,
  warehouse_location VARCHAR(40) NOT NULL DEFAULT 'BLR-A1',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_inv_available_nn CHECK (quantity_available >= 0),
  CONSTRAINT chk_inv_reserved_nn CHECK (quantity_reserved >= 0),
  CONSTRAINT chk_inv_threshold_nn CHECK (reorder_threshold >= 0),
  CONSTRAINT fk_inventory_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  INDEX idx_inventory_low_stock (quantity_available, reorder_threshold)
) ENGINE=InnoDB;

-- 5. Cart (1:1 per customer)
CREATE TABLE cart (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_cart_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 6. Cart Items
CREATE TABLE cart_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  cart_id INT NOT NULL,
  product_id INT NOT NULL,
  quantity INT NOT NULL DEFAULT 1,
  added_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT chk_cart_items_qty_pos CHECK (quantity > 0),
  CONSTRAINT uq_cart_product UNIQUE (cart_id, product_id),
  CONSTRAINT fk_cart_items_cart FOREIGN KEY (cart_id) REFERENCES cart(id) ON DELETE CASCADE,
  CONSTRAINT fk_cart_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. Wishlist (M:N users <-> products)
CREATE TABLE wishlist (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  product_id INT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_wishlist_user_product UNIQUE (user_id, product_id),
  CONSTRAINT fk_wishlist_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_wishlist_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. Addresses
CREATE TABLE addresses (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL,
  label VARCHAR(40) NOT NULL DEFAULT 'Home',
  recipient_name VARCHAR(120) NOT NULL,
  phone VARCHAR(24) NOT NULL,
  line1 VARCHAR(200) NOT NULL,
  line2 VARCHAR(200) DEFAULT '',
  city VARCHAR(80) NOT NULL,
  state VARCHAR(80) NOT NULL,
  postal_code VARCHAR(12) NOT NULL,
  country VARCHAR(60) NOT NULL DEFAULT 'India',
  is_default TINYINT(1) NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_addresses_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_addresses_user (user_id)
) ENGINE=InnoDB;

-- 9. Orders
CREATE TABLE orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(32) NOT NULL UNIQUE,
  user_id INT NOT NULL,
  address_id INT NULL,
  shipping_snapshot JSON NOT NULL,
  status ENUM('Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled') NOT NULL DEFAULT 'Pending',
  subtotal DECIMAL(12, 2) NOT NULL,
  discount_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  delivery_charge DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  total_amount DECIMAL(12, 2) NOT NULL,
  coupon_code VARCHAR(32) NULL,
  notes VARCHAR(300) DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT chk_orders_total_nn CHECK (total_amount >= 0),
  CONSTRAINT fk_orders_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE RESTRICT,
  CONSTRAINT fk_orders_address FOREIGN KEY (address_id) REFERENCES addresses(id) ON DELETE SET NULL,
  INDEX idx_orders_user (user_id),
  INDEX idx_orders_status (status),
  INDEX idx_orders_created_at (created_at)
) ENGINE=InnoDB;

-- 10. Order Items (Historical unit price snapshot)
CREATE TABLE order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  product_name_snapshot VARCHAR(160) NOT NULL,
  product_sku_snapshot VARCHAR(40) NOT NULL,
  unit_price DECIMAL(12, 2) NOT NULL,
  quantity INT NOT NULL,
  line_total DECIMAL(12, 2) NOT NULL,
  CONSTRAINT chk_order_items_qty_pos CHECK (quantity > 0),
  CONSTRAINT fk_order_items_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  CONSTRAINT fk_order_items_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE RESTRICT,
  INDEX idx_order_items_order (order_id),
  INDEX idx_order_items_product (product_id)
) ENGINE=InnoDB;

-- 11. Payments
CREATE TABLE payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL UNIQUE,
  payment_reference VARCHAR(48) NOT NULL UNIQUE,
  method ENUM('UPI', 'Card', 'NetBanking', 'COD') NOT NULL,
  status ENUM('Pending', 'Paid', 'Failed', 'Refunded') NOT NULL DEFAULT 'Pending',
  amount DECIMAL(12, 2) NOT NULL,
  paid_at TIMESTAMP NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  INDEX idx_payments_status (status)
) ENGINE=InnoDB;

-- 12. Inventory Transactions (Immutable Audit Ledger)
CREATE TABLE inventory_transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  order_id INT NULL,
  transaction_type ENUM('INITIAL_SEED', 'SALE', 'RESTOCK', 'CANCELLATION_RESTORE', 'ADJUSTMENT', 'ROLLBACK_TEST') NOT NULL,
  quantity_change INT NOT NULL,
  previous_stock INT NOT NULL,
  new_stock INT NOT NULL,
  reference_note VARCHAR(255) NOT NULL DEFAULT '',
  created_by VARCHAR(120) NOT NULL DEFAULT 'system',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_inv_tx_product FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
  CONSTRAINT fk_inv_tx_order FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE SET NULL,
  INDEX idx_inv_tx_product (product_id),
  INDEX idx_inv_tx_created_at (created_at)
) ENGINE=InnoDB;

-- =====================================================================
-- SQL VIEWS
-- =====================================================================

CREATE OR REPLACE VIEW vw_product_catalog AS
SELECT
  p.id, p.sku, p.name, p.slug, p.brand, p.price, p.compare_at_price,
  c.name AS category_name, c.slug AS category_slug,
  i.quantity_available, i.quantity_reserved, i.reorder_threshold, i.warehouse_location,
  CASE
    WHEN i.quantity_available = 0 THEN 'Out of Stock'
    WHEN i.quantity_available <= i.reorder_threshold THEN 'Low Stock'
    ELSE 'In Stock'
  END AS stock_status,
  p.is_featured, p.is_active
FROM products p
INNER JOIN categories c ON p.category_id = c.id
INNER JOIN inventory i ON p.id = i.product_id;

CREATE OR REPLACE VIEW vw_low_stock_alerts AS
SELECT
  p.id AS product_id, p.sku, p.name AS product_name, c.name AS category_name,
  i.quantity_available, i.reorder_threshold, i.warehouse_location,
  (i.reorder_threshold - i.quantity_available) AS deficit_units
FROM inventory i
INNER JOIN products p ON i.product_id = p.id
INNER JOIN categories c ON p.category_id = c.id
WHERE i.quantity_available <= i.reorder_threshold AND p.is_active = 1
ORDER BY i.quantity_available ASC;

CREATE OR REPLACE VIEW vw_category_revenue AS
SELECT
  c.id AS category_id, c.name AS category_name,
  COUNT(DISTINCT oi.order_id) AS total_orders,
  COALESCE(SUM(oi.quantity), 0) AS units_sold,
  COALESCE(SUM(oi.line_total), 0.00) AS gross_revenue
FROM categories c
LEFT JOIN products p ON c.id = p.category_id
LEFT JOIN order_items oi ON p.id = oi.product_id
LEFT JOIN orders o ON oi.order_id = o.id AND o.status <> 'Cancelled'
GROUP BY c.id, c.name
ORDER BY gross_revenue DESC;

CREATE OR REPLACE VIEW vw_customer_order_summary AS
SELECT
  u.id AS user_id, u.full_name, u.email,
  COUNT(o.id) AS order_count,
  COALESCE(SUM(CASE WHEN o.status <> 'Cancelled' THEN o.total_amount ELSE 0 END), 0.00) AS lifetime_spend,
  MAX(o.created_at) AS last_order_at
FROM users u
LEFT JOIN orders o ON u.id = o.user_id
WHERE u.role = 'customer'
GROUP BY u.id, u.full_name, u.email
ORDER BY lifetime_spend DESC;

-- =====================================================================
-- STORED PROCEDURE: Atomic Single-Item Purchase with Row Locking
-- =====================================================================
DELIMITER $$
CREATE PROCEDURE sp_deduct_stock_atomic(
  IN p_product_id INT,
  IN p_quantity INT,
  IN p_order_id INT,
  IN p_actor VARCHAR(120)
)
BEGIN
  DECLARE v_available INT;
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  SELECT quantity_available INTO v_available
  FROM inventory
  WHERE product_id = p_product_id
  FOR UPDATE;

  IF v_available IS NULL THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Product inventory record not found.';
  END IF;

  IF v_available < p_quantity THEN
    SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Insufficient stock — transaction rolled back to prevent overselling.';
  END IF;

  UPDATE inventory
  SET quantity_available = v_available - p_quantity
  WHERE product_id = p_product_id;

  INSERT INTO inventory_transactions (
    product_id, order_id, transaction_type, quantity_change, previous_stock, new_stock, reference_note, created_by
  ) VALUES (
    p_product_id, p_order_id, 'SALE', -p_quantity, v_available, v_available - p_quantity,
    CONCAT('Atomic deduction for order #', p_order_id), p_actor
  );

  COMMIT;
END$$
DELIMITER ;
