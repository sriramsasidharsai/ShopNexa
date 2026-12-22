# Kora Retail — Web-Based E-Commerce Order & Inventory Management System

A full-stack DBMS college capstone web application featuring a customer storefront, shopping cart, wishlist, checkout with simulated payment & ACID rollback testing, administrative analytics dashboard, inventory ledger, and an interactive **DBMS Demonstration Lab**.

> **Preview Environment vs. Local MySQL Note:**  
> AI Studio's hosted Cloud SQL runtime provisions **PostgreSQL**, so the live preview application executes against **Cloud SQL for PostgreSQL** (via Drizzle ORM + `pg` with real row-level locking, `CHECK` constraints, views, B-Tree indexes, and `EXPLAIN ANALYZE`). Complete **MySQL 8.0+** equivalent schema, seed, stored procedure, and demonstration scripts are included inside `/mysql-setup/` for local MySQL Workbench / VS Code execution.

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4 (class-based Light & Dark mode), Recharts, Lucide React
- **Backend:** Node.js, Express, Zod validation, Firebase Admin ID token verification + HMAC-SHA256 JWT + `scrypt` password hashing
- **Database:**
  - Live Preview: Cloud SQL for PostgreSQL (`src/db/schema.ts`, `src/db/seed.ts`)
  - Local MySQL 8.0 Submission Bundle: `/mysql-setup/01_schema_mysql.sql`, `/mysql-setup/02_seed_mysql.sql`, `/mysql-setup/03_queries_demo.sql`

## Normalized Relational Schema (12 Tables, 3NF)

1. `users` — Customers & admins with role CHECK constraint and optional Firebase Auth UID
2. `addresses` — Multiple saved delivery addresses per customer
3. `categories` — Normalized product taxonomy
4. `products` — Master catalog (32 seeded INR products) with price CHECK ≥ 0
5. `inventory` — 1:1 stock table separated from catalog rows for high-concurrency `SELECT ... FOR UPDATE` locking and non-negative CHECK constraint
6. `cart` — 1:1 persistent server cart per authenticated user
7. `cart_items` — Cart lines with unique `(cart_id, product_id)` and quantity > 0 CHECK
8. `wishlist` — M:N saved items junction table
9. `orders` — Order header with status CHECK (`Pending`, `Confirmed`, `Shipped`, `Delivered`, `Cancelled`) and immutable address snapshot
10. `order_items` — Line items freezing point-in-time SKU and unit price
11. `payments` — Simulated UPI / Card / NetBanking / COD authorization & refund status
12. `inventory_transactions` — Immutable audit ledger tracking `INITIAL_SEED`, `SALE`, `RESTOCK`, `CANCELLATION_RESTORE`, and `ADJUSTMENT`

## Key Business Logic & DBMS Guarantees

- **Overselling Prevention:** Checkout locks each product's `inventory` row using `SELECT ... FOR UPDATE` ordered by `product_id ASC` (deadlock prevention) inside a single `BEGIN` / `COMMIT` transaction.
- **ACID Rollback:** Both insufficient-stock failures and the optional *"Simulate Payment Failure"* toggle on Checkout issue a full SQL `ROLLBACK` — zero stock deducted, zero partial order rows created.
- **Cancellation Restore:** Cancelling any `Pending` or `Confirmed` order atomically restores stock and logs a `CANCELLATION_RESTORE` record in `inventory_transactions`.
- **Automatic Pricing:** Server computes subtotal, coupon discounts (`KORA10`, `SAVE15`, `FIRST500`), delivery fee (free above ₹1,999, else ₹149), and 18% GST.
- **Live DBMS Lab (Admin):** Interactive 12-table ER diagram, 3NF & ACID breakdown, live SQL query runner with `EXPLAIN ANALYZE`, real `ROLLBACK` test, and row-lock concurrency simulation.

## Running Locally with VS Code & MySQL 8.0

### 1. Load the MySQL 8.0 Database

```bash
mysql -u root -p < mysql-setup/01_schema_mysql.sql
mysql -u root -p < mysql-setup/02_seed_mysql.sql
# Optional viva queries:
mysql -u root -p < mysql-setup/03_queries_demo.sql
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env` and fill in your local database credentials:

- For **PostgreSQL** (matches `server.ts` out of the box): set `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`.
- For **MySQL**: use the `MYSQL_*` variables documented in `.env.example` with the scripts in `/mysql-setup/`.

### 3. Install & Launch in VS Code

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Sign in with Google or create a new customer account via **Sign In → Create Account**. When no admin exists yet in the database, the first signed-in user sees a one-time **Claim Admin Access** button on the Account page to unlock the Admin Dashboard and DBMS Lab.

## Main API Endpoints

| Area | Method & Path | Access |
| --- | --- | --- |
| Auth | `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/claim-admin` | Public / Auth |
| Catalog | `GET /api/categories`, `GET /api/products`, `GET /api/products/:slug`, `GET /api/coupons` | Public |
| Cart | `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:productId`, `DELETE /api/cart/items/:productId` | Auth |
| Wishlist | `GET /api/wishlist`, `POST /api/wishlist/toggle` | Auth |
| Addresses | `GET /api/addresses`, `POST /api/addresses`, `DELETE /api/addresses/:id` | Auth |
| Orders | `POST /api/orders/preview`, `POST /api/orders`, `GET /api/orders`, `POST /api/orders/:orderNumber/cancel` | Auth |
| Admin | `GET /api/admin/analytics`, CRUD `/api/admin/products`, `/api/admin/categories`, `PATCH /api/admin/inventory/:productId`, `PATCH /api/admin/orders/:id/status`, `GET /api/admin/customers`, `GET /api/admin/reports/sales.csv` | Admin |
| DBMS Lab | `GET /api/admin/dbms/overview`, `POST /api/admin/dbms/run-query`, `POST /api/admin/dbms/simulate-rollback`, `POST /api/admin/dbms/simulate-concurrency` | Admin |
