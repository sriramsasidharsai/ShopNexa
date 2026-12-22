-- =====================================================================
-- Kora Retail — DBMS Syllabus Demonstration Queries (MySQL 8.0+)
-- Covers JOINs, Subqueries, Views, Window Functions, ACID & EXPLAIN
-- =====================================================================

USE kora_retail_db;

-- 1. Multi-table INNER JOIN: Catalog + Inventory health
SELECT p.sku, p.name, c.name AS category, p.price, i.quantity_available, i.reorder_threshold
FROM products p
INNER JOIN categories c ON p.category_id = c.id
INNER JOIN inventory i ON p.id = i.product_id
ORDER BY i.quantity_available ASC
LIMIT 15;

-- 2. Correlated Subquery: Products priced above their category average
SELECT p.sku, p.name, c.name AS category, p.price
FROM products p
INNER JOIN categories c ON p.category_id = c.id
WHERE p.price > (
  SELECT AVG(p2.price) FROM products p2 WHERE p2.category_id = p.category_id
)
ORDER BY c.name, p.price DESC;

-- 3. Views demonstration
SELECT * FROM vw_low_stock_alerts;
SELECT * FROM vw_category_revenue;
SELECT * FROM vw_customer_order_summary;

-- 4. Window Function: Rank customers by lifetime spend
SELECT RANK() OVER (ORDER BY lifetime_spend DESC) AS spend_rank,
       full_name, email, order_count, lifetime_spend
FROM vw_customer_order_summary;

-- 5. Query Optimization: Verify B-Tree index usage with EXPLAIN
EXPLAIN SELECT * FROM orders WHERE status = 'Confirmed' ORDER BY created_at DESC;
EXPLAIN SELECT * FROM inventory WHERE quantity_available <= reorder_threshold;

-- 6. ACID Rollback Demonstration
SELECT product_id, quantity_available FROM inventory WHERE product_id = 1;
START TRANSACTION;
UPDATE inventory SET quantity_available = quantity_available - 1 WHERE product_id = 1;
SELECT product_id, quantity_available AS uncommitted_stock FROM inventory WHERE product_id = 1;
ROLLBACK;
SELECT product_id, quantity_available AS after_rollback_stock FROM inventory WHERE product_id = 1;

-- 7. Concurrency Test (open two MySQL Workbench tabs and run simultaneously):
-- START TRANSACTION;
-- SELECT quantity_available FROM inventory WHERE product_id = 3 FOR UPDATE;
-- (Tab 2 blocks cleanly until Tab 1 runs COMMIT or ROLLBACK!)
