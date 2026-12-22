import express from 'express';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { and, asc, desc, eq, ilike, lte, or, sql } from 'drizzle-orm';
import { db, pool } from './src/db/index.ts';
import {
  addresses,
  cartItems,
  carts,
  categories,
  inventory,
  inventoryTransactions,
  orderItems,
  orders,
  payments,
  products,
  users,
  wishlist,
} from './src/db/schema.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import { hashPassword, signJwt, verifyPassword } from './src/lib/auth-crypto.ts';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  COUPON_CODES,
  ORDER_STATUSES,
  addressSchema,
  calculateOrderTotals,
  escapeCsvCell,
  generateOrderNumber,
  generatePaymentReference,
  loginSchema,
  placeOrderSchema,
  productUpsertSchema,
  registerSchema,
  slugify,
} from './src/server/business.ts';
import { ACID_PROPERTIES, ER_TABLES, NORMALIZATION_STAGES, SHOWCASE_QUERIES } from './src/server/dbms-meta.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);

app.use(express.json({ limit: '2mb' }));

// Security headers (iframe-friendly, no X-Frame-Options)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

function isSafeUrl(url: string): boolean {
  if (!url) return true;
  if (url.startsWith('/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

async function getOrCreateCartId(userId: number): Promise<number> {
  const existing = await db.select().from(carts).where(eq(carts.userId, userId)).limit(1);
  if (existing.length > 0) return existing[0].id;
  const [created] = await db
    .insert(carts)
    .values({ userId })
    .onConflictDoUpdate({
      target: carts.userId,
      set: { updatedAt: new Date() },
    })
    .returning();
  return created.id;
}

async function fetchHydratedCart(userId: number) {
  const cartId = await getOrCreateCartId(userId);
  const rows = await db
    .select({
      cartItemId: cartItems.id,
      productId: products.id,
      sku: products.sku,
      name: products.name,
      slug: products.slug,
      brand: products.brand,
      price: products.price,
      compareAtPrice: products.compareAtPrice,
      imageUrl: products.imageUrl,
      visualVariant: products.visualVariant,
      quantity: cartItems.quantity,
      quantityAvailable: inventory.quantityAvailable,
      categoryName: categories.name,
    })
    .from(cartItems)
    .innerJoin(products, eq(cartItems.productId, products.id))
    .innerJoin(inventory, eq(products.id, inventory.productId))
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(eq(cartItems.cartId, cartId))
    .orderBy(desc(cartItems.addedAt));

  const items = rows.map((r) => ({
    ...r,
    price: Number(r.price),
    compareAtPrice: r.compareAtPrice ? Number(r.compareAtPrice) : null,
    lineTotal: Number((Number(r.price) * r.quantity).toFixed(2)),
  }));

  const subtotal = items.reduce((sum, i) => sum + i.lineTotal, 0);
  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  return { cartId, items, itemCount, pricing: calculateOrderTotals(subtotal) };
}

// ---------- HEALTH ----------
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'kora-retail-api', timestamp: new Date().toISOString() });
});

// ---------- AUTH ----------
app.post('/api/auth/register', async (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid registration data' });
    return;
  }

  try {
    await ensureDatabaseSeeded();
    const email = parsed.data.email.trim().toLowerCase();
    const existing = await db.select({ id: users.id }).from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(parsed.data.password);
    const [created] = await db
      .insert(users)
      .values({
        email,
        passwordHash,
        fullName: parsed.data.fullName.trim(),
        phone: parsed.data.phone.trim(),
        role: 'customer',
        isActive: true,
      })
      .returning();

    const token = signJwt({ sub: created.id, email: created.email, role: 'customer' });
    res.status(201).json({
      token,
      user: {
        id: created.id,
        email: created.email,
        fullName: created.fullName,
        phone: created.phone,
        role: created.role,
      },
    });
  } catch (error) {
    console.error('Registration error:', error);
    res.status(500).json({ error: 'Could not complete registration. Please try again.' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid login credentials' });
    return;
  }

  try {
    await ensureDatabaseSeeded();
    const email = parsed.data.email.trim().toLowerCase();
    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: 'Invalid email or password. If you registered with Google, use Google Sign-In.' });
      return;
    }
    if (!user.isActive) {
      res.status(403).json({ error: 'This account is currently disabled.' });
      return;
    }

    const ok = verifyPassword(parsed.data.password, user.passwordHash);
    if (!ok) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const role = user.role === 'admin' ? 'admin' : 'customer';
    const token = signJwt({ sub: user.id, email: user.email, role });
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        phone: user.phone,
        role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Unable to sign in right now. Please try again.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const adminRows = await db.select({ id: users.id }).from(users).where(eq(users.role, 'admin')).limit(1);
    res.json({
      user: req.appUser,
      authSource: req.authSource,
      adminExists: adminRows.length > 0,
    });
  } catch (error) {
    console.error('Fetch me error:', error);
    res.status(500).json({ error: 'Failed to load profile.' });
  }
});

app.post('/api/auth/claim-admin', requireAuth, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    // Atomic check inside transaction so only one user can claim first-run admin
    const { rows: existingAdmins } = await client.query(
      `SELECT id FROM users WHERE role = 'admin' LIMIT 1 FOR UPDATE`
    );
    if (existingAdmins.length > 0) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'An administrator account has already been configured.' });
      return;
    }
    const { rows: updated } = await client.query(
      `UPDATE users SET role = 'admin', updated_at = NOW() WHERE id = $1 RETURNING id, email, full_name, phone, role`,
      [req.appUser!.id]
    );
    await client.query('COMMIT');
    const row = updated[0];
    const token =
      req.authSource === 'jwt'
        ? signJwt({ sub: row.id, email: row.email, role: 'admin' })
        : undefined;
    res.json({
      message: 'Admin privileges claimed successfully.',
      token,
      user: {
        id: row.id,
        email: row.email,
        fullName: row.full_name,
        phone: row.phone,
        role: row.role,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Claim admin error:', error);
    res.status(500).json({ error: 'Unable to claim admin role.' });
  } finally {
    client.release();
  }
});

app.put('/api/auth/profile', requireAuth, async (req: AuthRequest, res) => {
  const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
  const phone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
  if (fullName.length < 2 || fullName.length > 120) {
    res.status(400).json({ error: 'Full name must be between 2 and 120 characters.' });
    return;
  }
  try {
    const [updated] = await db
      .update(users)
      .set({ fullName, phone: phone.slice(0, 24), updatedAt: new Date() })
      .where(eq(users.id, req.appUser!.id))
      .returning();
    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        fullName: updated.fullName,
        phone: updated.phone,
        role: updated.role,
      },
    });
  } catch (error) {
    console.error('Profile update error:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// ---------- PUBLIC CATALOG ----------
app.get('/api/coupons', (_req, res) => {
  res.json({
    coupons: Object.entries(COUPON_CODES).map(([code, meta]) => ({ code, ...meta })),
    freeDeliveryThreshold: 1999,
    standardDeliveryCharge: 149,
    gstRatePercent: 18,
  });
});

app.get('/api/categories', async (_req, res) => {
  try {
    await ensureDatabaseSeeded();
    const { rows } = await pool.query(`
      SELECT c.id, c.name, c.slug, c.description, c.image_url AS "imageUrl",
        COUNT(p.id)::int AS "productCount"
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id AND p.is_active = true
      GROUP BY c.id
      ORDER BY c.id ASC
    `);
    res.json({ categories: rows });
  } catch (error) {
    console.error('Categories error:', error);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

app.get('/api/products', async (req, res) => {
  try {
    await ensureDatabaseSeeded();
    const search = typeof req.query['q'] === 'string' ? req.query['q'].trim() : '';
    const categorySlug = typeof req.query['category'] === 'string' ? req.query['category'].trim() : '';
    const featured = req.query['featured'] === 'true';
    const stockFilter = typeof req.query['stock'] === 'string' ? req.query['stock'].trim() : 'all';
    const sortBy = typeof req.query['sort'] === 'string' ? req.query['sort'].trim() : 'featured';
    const minPrice = Number(req.query['minPrice'] || 0);
    const maxPrice = Number(req.query['maxPrice'] || 0);

    const conditions = [eq(products.isActive, true)];
    if (featured) conditions.push(eq(products.isFeatured, true));
    if (categorySlug && categorySlug !== 'all') conditions.push(eq(categories.slug, categorySlug));
    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(ilike(products.name, pattern), ilike(products.brand, pattern), ilike(products.sku, pattern), ilike(products.description, pattern))!
      );
    }
    if (stockFilter === 'in_stock') conditions.push(sql`${inventory.quantityAvailable} > 0`);
    if (stockFilter === 'low_stock') conditions.push(sql`${inventory.quantityAvailable} > 0 AND ${inventory.quantityAvailable} <= ${inventory.reorderThreshold}`);
    if (stockFilter === 'out_of_stock') conditions.push(eq(inventory.quantityAvailable, 0));
    if (minPrice > 0) conditions.push(sql`${products.price} >= ${minPrice}`);
    if (maxPrice > 0) conditions.push(sql`${products.price} <= ${maxPrice}`);

    let orderClause = [desc(products.isFeatured), asc(products.id)];
    if (sortBy === 'price_asc') orderClause = [asc(products.price)];
    else if (sortBy === 'price_desc') orderClause = [desc(products.price)];
    else if (sortBy === 'name_asc') orderClause = [asc(products.name)];
    else if (sortBy === 'newest') orderClause = [desc(products.createdAt)];

    const rows = await db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        slug: products.slug,
        description: products.description,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        brand: products.brand,
        imageUrl: products.imageUrl,
        visualVariant: products.visualVariant,
        specs: products.specs,
        isFeatured: products.isFeatured,
        categoryId: categories.id,
        categoryName: categories.name,
        categorySlug: categories.slug,
        quantityAvailable: inventory.quantityAvailable,
        reorderThreshold: inventory.reorderThreshold,
        warehouseLocation: inventory.warehouseLocation,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .innerJoin(inventory, eq(products.id, inventory.productId))
      .where(and(...conditions))
      .orderBy(...orderClause);

    const formatted = rows.map((r) => ({
      ...r,
      price: Number(r.price),
      compareAtPrice: r.compareAtPrice ? Number(r.compareAtPrice) : null,
      specs: safeParseJson(r.specs, {}),
      stockStatus:
        r.quantityAvailable === 0
          ? 'Out of Stock'
          : r.quantityAvailable <= r.reorderThreshold
            ? 'Low Stock'
            : 'In Stock',
    }));

    res.json({ products: formatted, total: formatted.length });
  } catch (error) {
    console.error('Products error:', error);
    res.status(500).json({ error: 'Failed to load products.' });
  }
});

app.get('/api/products/:slug', async (req, res) => {
  try {
    await ensureDatabaseSeeded();
    const slug = req.params.slug;
    const [row] = await db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        slug: products.slug,
        description: products.description,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        brand: products.brand,
        imageUrl: products.imageUrl,
        visualVariant: products.visualVariant,
        specs: products.specs,
        isFeatured: products.isFeatured,
        isActive: products.isActive,
        categoryId: categories.id,
        categoryName: categories.name,
        categorySlug: categories.slug,
        quantityAvailable: inventory.quantityAvailable,
        reorderThreshold: inventory.reorderThreshold,
        warehouseLocation: inventory.warehouseLocation,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .innerJoin(inventory, eq(products.id, inventory.productId))
      .where(eq(products.slug, slug))
      .limit(1);

    if (!row) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const relatedRows = await db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        slug: products.slug,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        brand: products.brand,
        imageUrl: products.imageUrl,
        visualVariant: products.visualVariant,
        categoryName: categories.name,
        quantityAvailable: inventory.quantityAvailable,
        reorderThreshold: inventory.reorderThreshold,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .innerJoin(inventory, eq(products.id, inventory.productId))
      .where(and(eq(products.categoryId, row.categoryId), eq(products.isActive, true), sql`${products.id} <> ${row.id}`))
      .limit(4);

    res.json({
      product: {
        ...row,
        price: Number(row.price),
        compareAtPrice: row.compareAtPrice ? Number(row.compareAtPrice) : null,
        specs: safeParseJson(row.specs, {}),
        stockStatus:
          row.quantityAvailable === 0
            ? 'Out of Stock'
            : row.quantityAvailable <= row.reorderThreshold
              ? 'Low Stock'
              : 'In Stock',
      },
      related: relatedRows.map((r) => ({
        ...r,
        price: Number(r.price),
        compareAtPrice: r.compareAtPrice ? Number(r.compareAtPrice) : null,
      })),
    });
  } catch (error) {
    console.error('Product detail error:', error);
    res.status(500).json({ error: 'Failed to load product details.' });
  }
});

// ---------- CART ----------
app.get('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await fetchHydratedCart(req.appUser!.id);
    res.json(cart);
  } catch (error) {
    console.error('Cart fetch error:', error);
    res.status(500).json({ error: 'Failed to load cart.' });
  }
});

app.post('/api/cart/items', requireAuth, async (req: AuthRequest, res) => {
  const productId = Number(req.body?.productId);
  const quantity = Math.max(1, Math.min(50, Math.floor(Number(req.body?.quantity || 1))));
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Valid productId is required.' });
    return;
  }

  try {
    const [inv] = await db
      .select({ quantityAvailable: inventory.quantityAvailable, name: products.name, isActive: products.isActive })
      .from(products)
      .innerJoin(inventory, eq(products.id, inventory.productId))
      .where(eq(products.id, productId))
      .limit(1);

    if (!inv || !inv.isActive) {
      res.status(404).json({ error: 'Product is unavailable.' });
      return;
    }
    if (inv.quantityAvailable <= 0) {
      res.status(409).json({ error: `${inv.name} is currently out of stock.` });
      return;
    }

    const cartId = await getOrCreateCartId(req.appUser!.id);
    const [existing] = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)))
      .limit(1);

    const newQty = (existing?.quantity || 0) + quantity;
    if (newQty > inv.quantityAvailable) {
      res.status(409).json({
        error: `Only ${inv.quantityAvailable} unit${inv.quantityAvailable === 1 ? '' : 's'} of ${inv.name} available in stock.`,
      });
      return;
    }

    if (existing) {
      await db
        .update(cartItems)
        .set({ quantity: newQty })
        .where(eq(cartItems.id, existing.id));
    } else {
      await db.insert(cartItems).values({ cartId, productId, quantity: newQty });
    }

    const cart = await fetchHydratedCart(req.appUser!.id);
    res.status(201).json(cart);
  } catch (error) {
    console.error('Add to cart error:', error);
    res.status(500).json({ error: 'Failed to update cart.' });
  }
});

app.patch('/api/cart/items/:productId', requireAuth, async (req: AuthRequest, res) => {
  const productId = Number(req.params.productId);
  const quantity = Math.floor(Number(req.body?.quantity));
  if (!Number.isInteger(productId) || productId <= 0 || !Number.isInteger(quantity)) {
    res.status(400).json({ error: 'Valid productId and integer quantity are required.' });
    return;
  }

  try {
    const cartId = await getOrCreateCartId(req.appUser!.id);
    if (quantity <= 0) {
      await db
        .delete(cartItems)
        .where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)));
    } else {
      const [inv] = await db
        .select({ quantityAvailable: inventory.quantityAvailable, name: products.name })
        .from(products)
        .innerJoin(inventory, eq(products.id, inventory.productId))
        .where(eq(products.id, productId))
        .limit(1);
      if (!inv) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      if (quantity > inv.quantityAvailable) {
        res.status(409).json({
          error: `Only ${inv.quantityAvailable} unit${inv.quantityAvailable === 1 ? '' : 's'} of ${inv.name} available.`,
        });
        return;
      }
      await db
        .update(cartItems)
        .set({ quantity })
        .where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)));
    }

    const cart = await fetchHydratedCart(req.appUser!.id);
    res.json(cart);
  } catch (error) {
    console.error('Cart update error:', error);
    res.status(500).json({ error: 'Failed to update item quantity.' });
  }
});

app.delete('/api/cart/items/:productId', requireAuth, async (req: AuthRequest, res) => {
  const productId = Number(req.params.productId);
  try {
    const cartId = await getOrCreateCartId(req.appUser!.id);
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.cartId, cartId), eq(cartItems.productId, productId)));
    const cart = await fetchHydratedCart(req.appUser!.id);
    res.json(cart);
  } catch (error) {
    console.error('Cart remove error:', error);
    res.status(500).json({ error: 'Failed to remove item.' });
  }
});

app.delete('/api/cart', requireAuth, async (req: AuthRequest, res) => {
  try {
    const cartId = await getOrCreateCartId(req.appUser!.id);
    await db.delete(cartItems).where(eq(cartItems.cartId, cartId));
    const cart = await fetchHydratedCart(req.appUser!.id);
    res.json(cart);
  } catch (error) {
    console.error('Clear cart error:', error);
    res.status(500).json({ error: 'Failed to clear cart.' });
  }
});

// ---------- WISHLIST ----------
app.get('/api/wishlist', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        wishlistId: wishlist.id,
        productId: products.id,
        sku: products.sku,
        name: products.name,
        slug: products.slug,
        brand: products.brand,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        imageUrl: products.imageUrl,
        visualVariant: products.visualVariant,
        categoryName: categories.name,
        quantityAvailable: inventory.quantityAvailable,
        reorderThreshold: inventory.reorderThreshold,
        createdAt: wishlist.createdAt,
      })
      .from(wishlist)
      .innerJoin(products, eq(wishlist.productId, products.id))
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .innerJoin(inventory, eq(products.id, inventory.productId))
      .where(eq(wishlist.userId, req.appUser!.id))
      .orderBy(desc(wishlist.createdAt));

    res.json({
      items: rows.map((r) => ({
        ...r,
        price: Number(r.price),
        compareAtPrice: r.compareAtPrice ? Number(r.compareAtPrice) : null,
      })),
    });
  } catch (error) {
    console.error('Wishlist fetch error:', error);
    res.status(500).json({ error: 'Failed to load wishlist.' });
  }
});

app.post('/api/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
  const productId = Number(req.body?.productId);
  if (!Number.isInteger(productId) || productId <= 0) {
    res.status(400).json({ error: 'Valid productId is required.' });
    return;
  }

  try {
    const [existing] = await db
      .select()
      .from(wishlist)
      .where(and(eq(wishlist.userId, req.appUser!.id), eq(wishlist.productId, productId)))
      .limit(1);

    if (existing) {
      await db.delete(wishlist).where(eq(wishlist.id, existing.id));
      res.json({ saved: false, productId });
    } else {
      await db.insert(wishlist).values({ userId: req.appUser!.id, productId });
      res.json({ saved: true, productId });
    }
  } catch (error) {
    console.error('Wishlist toggle error:', error);
    res.status(500).json({ error: 'Failed to update wishlist.' });
  }
});

// ---------- ADDRESSES ----------
app.get('/api/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, req.appUser!.id))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    res.json({ addresses: rows });
  } catch (error) {
    console.error('Addresses fetch error:', error);
    res.status(500).json({ error: 'Failed to load addresses.' });
  }
});

app.post('/api/addresses', requireAuth, async (req: AuthRequest, res) => {
  const parsed = addressSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid address details.' });
    return;
  }
  try {
    if (parsed.data.isDefault) {
      await db.update(addresses).set({ isDefault: false }).where(eq(addresses.userId, req.appUser!.id));
    }
    const [created] = await db
      .insert(addresses)
      .values({ ...parsed.data, userId: req.appUser!.id })
      .returning();
    res.status(201).json({ address: created });
  } catch (error) {
    console.error('Create address error:', error);
    res.status(500).json({ error: 'Failed to save address.' });
  }
});

app.delete('/api/addresses/:id', requireAuth, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  try {
    await db.delete(addresses).where(and(eq(addresses.id, id), eq(addresses.userId, req.appUser!.id)));
    res.json({ deleted: true });
  } catch (error) {
    console.error('Delete address error:', error);
    res.status(500).json({ error: 'Failed to delete address.' });
  }
});

// ---------- ORDERS (ACID TRANSACTIONS) ----------
app.post('/api/orders/preview', requireAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await fetchHydratedCart(req.appUser!.id);
    const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode : null;
    const pricing = calculateOrderTotals(cart.pricing.subtotal, couponCode);
    res.json({ pricing });
  } catch (error) {
    console.error('Order preview error:', error);
    res.status(500).json({ error: 'Failed to calculate totals.' });
  }
});

app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  const parsed = placeOrderSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid checkout input.' });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    // 1. Validate address ownership
    const { rows: addrRows } = await client.query(
      `SELECT * FROM addresses WHERE id = $1 AND user_id = $2`,
      [parsed.data.addressId, req.appUser!.id]
    );
    if (addrRows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Selected delivery address was not found.' });
      return;
    }
    const addr = addrRows[0];
    const shippingSnapshot = JSON.stringify({
      recipientName: addr.recipient_name,
      phone: addr.phone,
      line1: addr.line1,
      line2: addr.line2 || '',
      city: addr.city,
      state: addr.state,
      postalCode: addr.postal_code,
      country: addr.country,
    });

    // 2. Load user cart items
    const { rows: cartRows } = await client.query(`SELECT id FROM cart WHERE user_id = $1`, [req.appUser!.id]);
    if (cartRows.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }
    const cartId = cartRows[0].id;

    // Sort by product_id ASC to prevent deadlocks under concurrent transactions
    const { rows: items } = await client.query(
      `SELECT ci.product_id, ci.quantity, p.name, p.sku, p.price, p.is_active
       FROM cart_items ci
       INNER JOIN products p ON ci.product_id = p.id
       WHERE ci.cart_id = $1
       ORDER BY ci.product_id ASC`,
      [cartId]
    );
    if (items.length === 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    // 3. Pessimistic Row-Level Lock (SELECT ... FOR UPDATE) prevents overselling
    const lockedStocks = new Map<number, number>();
    let subtotal = 0;

    for (const item of items) {
      if (!item.is_active) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: `${item.name} is no longer available.` });
        return;
      }

      const { rows: invRows } = await client.query(
        `SELECT quantity_available FROM inventory WHERE product_id = $1 FOR UPDATE`,
        [item.product_id]
      );
      if (invRows.length === 0) {
        await client.query('ROLLBACK');
        res.status(409).json({ error: `Inventory record missing for ${item.name}.` });
        return;
      }
      const available = Number(invRows[0].quantity_available);
      if (available < Number(item.quantity)) {
        await client.query('ROLLBACK');
        res.status(409).json({
          error: `Insufficient stock for ${item.name}. Requested ${item.quantity}, available ${available}. Transaction rolled back.`,
          rolledBack: true,
        });
        return;
      }
      lockedStocks.set(item.product_id, available);
      subtotal += Number(item.price) * Number(item.quantity);
    }

    const pricing = calculateOrderTotals(subtotal, parsed.data.couponCode);
    const orderNumber = generateOrderNumber();
    const initialStatus = parsed.data.paymentMethod === 'COD' ? 'Pending' : 'Confirmed';

    // 4. Insert Order Header
    const { rows: orderRows } = await client.query(
      `INSERT INTO orders (order_number, user_id, address_id, shipping_snapshot, status, subtotal, discount_amount, delivery_charge, tax_amount, total_amount, coupon_code, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
       RETURNING *`,
      [
        orderNumber,
        req.appUser!.id,
        addr.id,
        shippingSnapshot,
        initialStatus,
        pricing.subtotal.toFixed(2),
        pricing.discountAmount.toFixed(2),
        pricing.deliveryCharge.toFixed(2),
        pricing.taxAmount.toFixed(2),
        pricing.totalAmount.toFixed(2),
        pricing.appliedCoupon,
        parsed.data.notes || '',
      ]
    );
    const createdOrder = orderRows[0];

    // 5. Deduct Inventory + Insert Order Items + Audit Ledger
    for (const item of items) {
      const prevStock = lockedStocks.get(item.product_id)!;
      const qty = Number(item.quantity);
      const newStock = prevStock - qty;
      const unitPrice = Number(item.price);
      const lineTotal = unitPrice * qty;

      await client.query(
        `UPDATE inventory SET quantity_available = $1, updated_at = NOW() WHERE product_id = $2`,
        [newStock, item.product_id]
      );

      await client.query(
        `INSERT INTO order_items (order_id, product_id, product_name_snapshot, product_sku_snapshot, unit_price, quantity, line_total)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [createdOrder.id, item.product_id, item.name, item.sku, unitPrice.toFixed(2), qty, lineTotal.toFixed(2)]
      );

      await client.query(
        `INSERT INTO inventory_transactions (product_id, order_id, transaction_type, quantity_change, previous_stock, new_stock, reference_note, created_by)
         VALUES ($1, $2, 'SALE', $3, $4, $5, $6, $7)`,
        [item.product_id, createdOrder.id, -qty, prevStock, newStock, `Order placed: ${orderNumber}`, req.appUser!.email]
      );
    }

    // 6. Optional simulated payment failure to demonstrate ACID ROLLBACK in live checkout!
    if (parsed.data.simulatePaymentFailure) {
      await client.query('ROLLBACK');
      res.status(402).json({
        error: 'Simulated payment authorization failure. Entire order transaction was ROLLED BACK — zero stock deducted and cart preserved.',
        rolledBack: true,
      });
      return;
    }

    // 7. Insert Payment Record
    const paymentRef = generatePaymentReference();
    const paymentStatus = parsed.data.paymentMethod === 'COD' ? 'Pending' : 'Paid';
    const { rows: paymentRows } = await client.query(
      `INSERT INTO payments (order_id, payment_reference, method, status, amount, paid_at)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        createdOrder.id,
        paymentRef,
        parsed.data.paymentMethod,
        paymentStatus,
        pricing.totalAmount.toFixed(2),
        paymentStatus === 'Paid' ? new Date() : null,
      ]
    );

    // 8. Clear Cart
    await client.query(`DELETE FROM cart_items WHERE cart_id = $1`, [cartId]);

    await client.query('COMMIT');

    res.status(201).json({
      order: {
        id: createdOrder.id,
        orderNumber: createdOrder.order_number,
        status: createdOrder.status,
        subtotal: Number(createdOrder.subtotal),
        discountAmount: Number(createdOrder.discount_amount),
        deliveryCharge: Number(createdOrder.delivery_charge),
        taxAmount: Number(createdOrder.tax_amount),
        totalAmount: Number(createdOrder.total_amount),
        couponCode: createdOrder.coupon_code,
        shipping: JSON.parse(createdOrder.shipping_snapshot),
        createdAt: createdOrder.created_at,
        payment: paymentRows[0],
        items: items.map((i) => ({
          productId: i.product_id,
          name: i.name,
          sku: i.sku,
          unitPrice: Number(i.price),
          quantity: Number(i.quantity),
          lineTotal: Number(i.price) * Number(i.quantity),
        })),
      },
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Order transaction failed (rolled back):', error);
    res.status(500).json({ error: 'Order transaction failed and was safely rolled back.' });
  } finally {
    client.release();
  }
});

app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
  try {
    const orderRows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.appUser!.id))
      .orderBy(desc(orders.createdAt));

    const hydrated = await hydrateOrders(orderRows);
    res.json({ orders: hydrated });
  } catch (error) {
    console.error('Orders fetch error:', error);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

app.get('/api/orders/:orderNumber', requireAuth, async (req: AuthRequest, res) => {
  try {
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, req.params.orderNumber))
      .limit(1);

    if (!order) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    if (order.userId !== req.appUser!.id && req.appUser!.role !== 'admin') {
      res.status(403).json({ error: 'You do not have access to this order.' });
      return;
    }
    const [hydrated] = await hydrateOrders([order]);
    res.json({ order: hydrated });
  } catch (error) {
    console.error('Order detail error:', error);
    res.status(500).json({ error: 'Failed to load order.' });
  }
});

app.post('/api/orders/:orderNumber/cancel', requireAuth, async (req: AuthRequest, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows: orderRows } = await client.query(
      `SELECT * FROM orders WHERE order_number = $1 FOR UPDATE`,
      [req.params.orderNumber]
    );
    if (orderRows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const order = orderRows[0];
    if (order.user_id !== req.appUser!.id && req.appUser!.role !== 'admin') {
      await client.query('ROLLBACK');
      res.status(403).json({ error: 'Not authorized to cancel this order.' });
      return;
    }
    if (!['Pending', 'Confirmed'].includes(order.status)) {
      await client.query('ROLLBACK');
      res.status(409).json({ error: `Orders in "${order.status}" status cannot be cancelled.` });
      return;
    }

    // Restore inventory atomically
    await restoreOrderInventoryTx(client, order.id, order.order_number, req.appUser!.email);

    await client.query(`UPDATE orders SET status = 'Cancelled', updated_at = NOW() WHERE id = $1`, [order.id]);
    await client.query(
      `UPDATE payments SET status = CASE WHEN status = 'Paid' THEN 'Refunded' ELSE 'Failed' END WHERE order_id = $1`,
      [order.id]
    );

    await client.query('COMMIT');
    res.json({ message: `Order ${order.order_number} cancelled and inventory restored.` });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Cancel order error:', error);
    res.status(500).json({ error: 'Failed to cancel order.' });
  } finally {
    client.release();
  }
});

async function restoreOrderInventoryTx(client: any, orderId: number, orderNumber: string, actor: string) {
  const { rows: oiRows } = await client.query(
    `SELECT product_id, quantity FROM order_items WHERE order_id = $1 ORDER BY product_id ASC`,
    [orderId]
  );
  for (const item of oiRows) {
    const { rows: invRows } = await client.query(
      `SELECT quantity_available FROM inventory WHERE product_id = $1 FOR UPDATE`,
      [item.product_id]
    );
    if (invRows.length === 0) continue;
    const prev = Number(invRows[0].quantity_available);
    const next = prev + Number(item.quantity);
    await client.query(`UPDATE inventory SET quantity_available = $1, updated_at = NOW() WHERE product_id = $2`, [
      next,
      item.product_id,
    ]);
    await client.query(
      `INSERT INTO inventory_transactions (product_id, order_id, transaction_type, quantity_change, previous_stock, new_stock, reference_note, created_by)
       VALUES ($1, $2, 'CANCELLATION_RESTORE', $3, $4, $5, $6, $7)`,
      [item.product_id, orderId, Number(item.quantity), prev, next, `Restored from cancelled order ${orderNumber}`, actor]
    );
  }
}

async function hydrateOrders(orderRows: (typeof orders.$inferSelect)[]) {
  if (orderRows.length === 0) return [];
  const results = [];
  for (const o of orderRows) {
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, o.id));
    const [payment] = await db.select().from(payments).where(eq(payments.orderId, o.id)).limit(1);
    results.push({
      id: o.id,
      orderNumber: o.orderNumber,
      userId: o.userId,
      status: o.status,
      subtotal: Number(o.subtotal),
      discountAmount: Number(o.discountAmount),
      deliveryCharge: Number(o.deliveryCharge),
      taxAmount: Number(o.taxAmount),
      totalAmount: Number(o.totalAmount),
      couponCode: o.couponCode,
      notes: o.notes,
      shipping: safeParseJson(o.shippingSnapshot, {}),
      createdAt: o.createdAt,
      updatedAt: o.updatedAt,
      items: items.map((i) => ({
        ...i,
        unitPrice: Number(i.unitPrice),
        lineTotal: Number(i.lineTotal),
      })),
      payment: payment
        ? {
            ...payment,
            amount: Number(payment.amount),
          }
        : null,
    });
  }
  return results;
}

// ---------- ADMIN ANALYTICS ----------
app.get('/api/admin/analytics', requireAuth, requireAdmin, async (_req, res) => {
  try {
    await ensureDatabaseSeeded();
    const [kpiRes, lowStockRes, dailyRes, monthlyRes, catRes, statusRes] = await Promise.all([
      pool.query(`
        SELECT
          (SELECT COALESCE(SUM(total_amount), 0)::numeric(14,2) FROM orders WHERE status <> 'Cancelled') AS revenue,
          (SELECT COUNT(*)::int FROM orders) AS total_orders,
          (SELECT COUNT(*)::int FROM orders WHERE status = 'Pending') AS pending_orders,
          (SELECT COUNT(*)::int FROM users WHERE role = 'customer') AS total_customers,
          (SELECT COUNT(*)::int FROM products WHERE is_active = true) AS total_products,
          (SELECT COUNT(*)::int FROM inventory i INNER JOIN products p ON i.product_id = p.id WHERE p.is_active = true AND i.quantity_available <= i.reorder_threshold) AS low_stock_count,
          (SELECT COUNT(*)::int FROM inventory i INNER JOIN products p ON i.product_id = p.id WHERE p.is_active = true AND i.quantity_available = 0) AS out_of_stock_count
      `),
      pool.query(`SELECT * FROM vw_low_stock_alerts LIMIT 10`),
      pool.query(`
        SELECT TO_CHAR(d::date, 'DD Mon') AS label,
          COALESCE(SUM(CASE WHEN o.status <> 'Cancelled' THEN o.total_amount ELSE 0 END), 0)::numeric(12,2) AS revenue,
          COUNT(o.id)::int AS orders
        FROM generate_series(CURRENT_DATE - INTERVAL '13 days', CURRENT_DATE, INTERVAL '1 day') AS d
        LEFT JOIN orders o ON DATE(o.created_at) = d::date
        GROUP BY d
        ORDER BY d ASC
      `),
      pool.query(`
        SELECT TO_CHAR(m::date, 'Mon YY') AS label,
          COALESCE(SUM(CASE WHEN o.status <> 'Cancelled' THEN o.total_amount ELSE 0 END), 0)::numeric(12,2) AS revenue,
          COUNT(o.id)::int AS orders
        FROM generate_series(DATE_TRUNC('month', CURRENT_DATE) - INTERVAL '5 months', DATE_TRUNC('month', CURRENT_DATE), INTERVAL '1 month') AS m
        LEFT JOIN orders o ON DATE_TRUNC('month', o.created_at) = m
        GROUP BY m
        ORDER BY m ASC
      `),
      pool.query(`SELECT category_name AS name, total_orders AS orders, units_sold AS units, gross_revenue AS revenue FROM vw_category_revenue`),
      pool.query(`SELECT status, COUNT(*)::int AS count FROM orders GROUP BY status ORDER BY count DESC`),
    ]);

    const kpi = kpiRes.rows[0];
    res.json({
      kpis: {
        revenue: Number(kpi.revenue),
        totalOrders: Number(kpi.total_orders),
        pendingOrders: Number(kpi.pending_orders),
        totalCustomers: Number(kpi.total_customers),
        totalProducts: Number(kpi.total_products),
        lowStockCount: Number(kpi.low_stock_count),
        outOfStockCount: Number(kpi.out_of_stock_count),
      },
      lowStockAlerts: lowStockRes.rows,
      dailySales: dailyRes.rows.map((r) => ({ label: r.label, revenue: Number(r.revenue), orders: Number(r.orders) })),
      monthlySales: monthlyRes.rows.map((r) => ({ label: r.label, revenue: Number(r.revenue), orders: Number(r.orders) })),
      categoryRevenue: catRes.rows.map((r) => ({
        name: r.name,
        orders: Number(r.orders),
        units: Number(r.units),
        revenue: Number(r.revenue),
      })),
      statusBreakdown: statusRes.rows,
    });
  } catch (error) {
    console.error('Admin analytics error:', error);
    res.status(500).json({ error: 'Failed to load analytics.' });
  }
});

// ---------- ADMIN PRODUCTS ----------
app.get('/api/admin/products', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: products.id,
        sku: products.sku,
        name: products.name,
        slug: products.slug,
        description: products.description,
        price: products.price,
        compareAtPrice: products.compareAtPrice,
        categoryId: products.categoryId,
        categoryName: categories.name,
        brand: products.brand,
        imageUrl: products.imageUrl,
        visualVariant: products.visualVariant,
        specs: products.specs,
        isFeatured: products.isFeatured,
        isActive: products.isActive,
        quantityAvailable: inventory.quantityAvailable,
        reorderThreshold: inventory.reorderThreshold,
        warehouseLocation: inventory.warehouseLocation,
      })
      .from(products)
      .innerJoin(categories, eq(products.categoryId, categories.id))
      .innerJoin(inventory, eq(products.id, inventory.productId))
      .orderBy(asc(products.id));

    res.json({
      products: rows.map((r) => ({
        ...r,
        price: Number(r.price),
        compareAtPrice: r.compareAtPrice ? Number(r.compareAtPrice) : null,
        specs: safeParseJson(r.specs, {}),
      })),
    });
  } catch (error) {
    console.error('Admin products error:', error);
    res.status(500).json({ error: 'Failed to load admin product catalog.' });
  }
});

app.post('/api/admin/products', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const parsed = productUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product fields.' });
    return;
  }
  if (!isSafeUrl(parsed.data.imageUrl)) {
    res.status(400).json({ error: 'Image URL must use http://, https://, or a relative path.' });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const slug = `${slugify(parsed.data.name)}-${Math.floor(Math.random() * 900 + 100)}`;
    const { rows: prodRows } = await client.query(
      `INSERT INTO products (sku, name, slug, description, price, compare_at_price, category_id, brand, image_url, visual_variant, specs, is_featured, is_active)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13)
       RETURNING *`,
      [
        parsed.data.sku.trim().toUpperCase(),
        parsed.data.name.trim(),
        slug,
        parsed.data.description.trim(),
        parsed.data.price.toFixed(2),
        parsed.data.compareAtPrice ? parsed.data.compareAtPrice.toFixed(2) : null,
        parsed.data.categoryId,
        parsed.data.brand.trim(),
        parsed.data.imageUrl.trim(),
        parsed.data.visualVariant || 'generic',
        JSON.stringify(parsed.data.specs || {}),
        Boolean(parsed.data.isFeatured),
        parsed.data.isActive !== false,
      ]
    );
    const created = prodRows[0];
    const initialQty = parsed.data.quantityAvailable ?? 0;
    const threshold = parsed.data.reorderThreshold ?? 8;
    const location = parsed.data.warehouseLocation || 'BLR-A1';

    await client.query(
      `INSERT INTO inventory (product_id, quantity_available, quantity_reserved, reorder_threshold, warehouse_location)
       VALUES ($1, $2, 0, $3, $4)`,
      [created.id, initialQty, threshold, location]
    );
    await client.query(
      `INSERT INTO inventory_transactions (product_id, transaction_type, quantity_change, previous_stock, new_stock, reference_note, created_by)
       VALUES ($1, 'RESTOCK', $2, 0, $2, 'Initial stock on product creation', $3)`,
      [created.id, initialQty, req.appUser!.email]
    );
    await client.query('COMMIT');
    res.status(201).json({ product: created });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    if (error?.code === '23505') {
      res.status(409).json({ error: 'A product with that SKU already exists.' });
      return;
    }
    console.error('Create product error:', error);
    res.status(500).json({ error: 'Failed to create product.' });
  } finally {
    client.release();
  }
});

app.put('/api/admin/products/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const parsed = productUpsertSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message || 'Invalid product data.' });
    return;
  }
  if (!isSafeUrl(parsed.data.imageUrl)) {
    res.status(400).json({ error: 'Image URL must use http://, https://, or a relative path.' });
    return;
  }

  try {
    const [updated] = await db
      .update(products)
      .set({
        sku: parsed.data.sku.trim().toUpperCase(),
        name: parsed.data.name.trim(),
        description: parsed.data.description.trim(),
        price: parsed.data.price.toFixed(2),
        compareAtPrice: parsed.data.compareAtPrice ? parsed.data.compareAtPrice.toFixed(2) : null,
        categoryId: parsed.data.categoryId,
        brand: parsed.data.brand.trim(),
        imageUrl: parsed.data.imageUrl.trim(),
        visualVariant: parsed.data.visualVariant || 'generic',
        specs: JSON.stringify(parsed.data.specs || {}),
        isFeatured: Boolean(parsed.data.isFeatured),
        isActive: parsed.data.isActive !== false,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    if (typeof parsed.data.reorderThreshold === 'number' || typeof parsed.data.warehouseLocation === 'string') {
      await db
        .update(inventory)
        .set({
          ...(typeof parsed.data.reorderThreshold === 'number' ? { reorderThreshold: parsed.data.reorderThreshold } : {}),
          ...(typeof parsed.data.warehouseLocation === 'string' ? { warehouseLocation: parsed.data.warehouseLocation } : {}),
          updatedAt: new Date(),
        })
        .where(eq(inventory.productId, id));
    }

    res.json({ product: updated });
  } catch (error) {
    console.error('Update product error:', error);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

app.delete('/api/admin/products/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  try {
    await db.delete(products).where(eq(products.id, id));
    res.json({ deleted: true });
  } catch (error: any) {
    if (error?.code === '23503') {
      // Soft-archive if referenced by historical orders
      await db.update(products).set({ isActive: false, updatedAt: new Date() }).where(eq(products.id, id));
      res.json({ archived: true, message: 'Product is linked to historical orders, so it was archived instead of permanently deleted.' });
      return;
    }
    console.error('Delete product error:', error);
    res.status(500).json({ error: 'Failed to delete product.' });
  }
});

// ---------- ADMIN CATEGORIES ----------
app.post('/api/admin/categories', requireAuth, requireAdmin, async (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  const imageUrl = typeof req.body?.imageUrl === 'string' ? req.body.imageUrl.trim() : '';
  if (name.length < 2) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  if (!isSafeUrl(imageUrl)) {
    res.status(400).json({ error: 'Invalid image URL.' });
    return;
  }
  try {
    const [created] = await db
      .insert(categories)
      .values({ name, slug: slugify(name), description, imageUrl })
      .returning();
    res.status(201).json({ category: created });
  } catch (error: any) {
    if (error?.code === '23505') {
      res.status(409).json({ error: 'A category with this name already exists.' });
      return;
    }
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

app.put('/api/admin/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim() : '';
  if (name.length < 2) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  try {
    const [updated] = await db
      .update(categories)
      .set({ name, slug: slugify(name), description })
      .where(eq(categories.id, id))
      .returning();
    res.json({ category: updated });
  } catch (error) {
    res.status(500).json({ error: 'Failed to update category.' });
  }
});

app.delete('/api/admin/categories/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = Number(req.params.id);
  try {
    await db.delete(categories).where(eq(categories.id, id));
    res.json({ deleted: true });
  } catch (error: any) {
    if (error?.code === '23503') {
      res.status(409).json({ error: 'Cannot delete a category that still has products assigned to it.' });
      return;
    }
    res.status(500).json({ error: 'Failed to delete category.' });
  }
});

// ---------- ADMIN INVENTORY ----------
app.get('/api/admin/inventory', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(`SELECT * FROM vw_product_catalog ORDER BY quantity_available ASC, name ASC`);
    res.json({ inventory: rows });
  } catch (error) {
    console.error('Inventory list error:', error);
    res.status(500).json({ error: 'Failed to load inventory.' });
  }
});

app.patch('/api/admin/inventory/:productId', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const productId = Number(req.params.productId);
  const delta = Math.floor(Number(req.body?.quantityChange || 0));
  const absoluteStock = req.body?.newQuantity !== undefined ? Math.floor(Number(req.body.newQuantity)) : undefined;
  const reorderThreshold = req.body?.reorderThreshold !== undefined ? Math.floor(Number(req.body.reorderThreshold)) : undefined;
  const note = typeof req.body?.note === 'string' ? req.body.note.trim().slice(0, 200) : 'Manual stock update';

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `SELECT quantity_available, reorder_threshold FROM inventory WHERE product_id = $1 FOR UPDATE`,
      [productId]
    );
    if (rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Inventory record not found.' });
      return;
    }
    const prev = Number(rows[0].quantity_available);
    const next = absoluteStock !== undefined ? absoluteStock : prev + delta;
    if (next < 0) {
      await client.query('ROLLBACK');
      res.status(400).json({ error: 'Stock cannot drop below zero (CHECK constraint enforced).' });
      return;
    }
    const change = next - prev;
    const nextThreshold = reorderThreshold !== undefined && reorderThreshold >= 0 ? reorderThreshold : Number(rows[0].reorder_threshold);

    await client.query(
      `UPDATE inventory SET quantity_available = $1, reorder_threshold = $2, updated_at = NOW() WHERE product_id = $3`,
      [next, nextThreshold, productId]
    );

    if (change !== 0) {
      await client.query(
        `INSERT INTO inventory_transactions (product_id, transaction_type, quantity_change, previous_stock, new_stock, reference_note, created_by)
         VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [productId, change > 0 ? 'RESTOCK' : 'ADJUSTMENT', change, prev, next, note, req.appUser!.email]
      );
    }

    await client.query('COMMIT');
    res.json({ productId, previousStock: prev, newStock: next, reorderThreshold: nextThreshold });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Inventory update error:', error);
    res.status(500).json({ error: 'Failed to update stock.' });
  } finally {
    client.release();
  }
});

app.get('/api/admin/inventory/transactions', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT t.id, t.product_id AS "productId", p.sku, p.name AS "productName",
        t.order_id AS "orderId", o.order_number AS "orderNumber",
        t.transaction_type AS "transactionType",
        t.quantity_change AS "quantityChange",
        t.previous_stock AS "previousStock",
        t.new_stock AS "newStock",
        t.reference_note AS "referenceNote",
        t.created_by AS "createdBy",
        t.created_at AS "createdAt"
      FROM inventory_transactions t
      INNER JOIN products p ON t.product_id = p.id
      LEFT JOIN orders o ON t.order_id = o.id
      ORDER BY t.created_at DESC, t.id DESC
      LIMIT 120
    `);
    res.json({ transactions: rows });
  } catch (error) {
    console.error('Transactions log error:', error);
    res.status(500).json({ error: 'Failed to load transaction history.' });
  }
});

// ---------- ADMIN ORDERS & CUSTOMERS ----------
app.get('/api/admin/orders', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const orderRows = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const userRows = await db.select({ id: users.id, fullName: users.fullName, email: users.email }).from(users);
    const userMap = new Map(userRows.map((u) => [u.id, u]));
    const hydrated = await hydrateOrders(orderRows);
    res.json({
      orders: hydrated.map((o) => ({
        ...o,
        customer: userMap.get(o.userId) || { fullName: 'Customer', email: '' },
      })),
    });
  } catch (error) {
    console.error('Admin orders error:', error);
    res.status(500).json({ error: 'Failed to load orders.' });
  }
});

app.patch('/api/admin/orders/:id/status', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
  const id = Number(req.params.id);
  const newStatus = typeof req.body?.status === 'string' ? req.body.status : '';
  if (!ORDER_STATUSES.includes(newStatus as any)) {
    res.status(400).json({ error: 'Invalid order status.' });
    return;
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(`SELECT * FROM orders WHERE id = $1 FOR UPDATE`, [id]);
    if (rows.length === 0) {
      await client.query('ROLLBACK');
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    const order = rows[0];
    if (order.status === 'Cancelled') {
      await client.query('ROLLBACK');
      res.status(409).json({ error: 'Cancelled orders cannot be reopened.' });
      return;
    }
    if (newStatus === 'Cancelled' && order.status !== 'Delivered') {
      await restoreOrderInventoryTx(client, order.id, order.order_number, req.appUser!.email);
      await client.query(
        `UPDATE payments SET status = CASE WHEN status = 'Paid' THEN 'Refunded' ELSE 'Failed' END WHERE order_id = $1`,
        [order.id]
      );
    } else if (newStatus === 'Delivered') {
      await client.query(
        `UPDATE payments SET status = 'Paid', paid_at = COALESCE(paid_at, NOW()) WHERE order_id = $1 AND status = 'Pending'`,
        [order.id]
      );
    }

    await client.query(`UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2`, [newStatus, id]);
    await client.query('COMMIT');
    res.json({ id, status: newStatus });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Order status update error:', error);
    res.status(500).json({ error: 'Failed to update order status.' });
  } finally {
    client.release();
  }
});

app.get('/api/admin/customers', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT u.id, u.full_name AS "fullName", u.email, u.phone, u.role, u.is_active AS "isActive",
        u.created_at AS "createdAt",
        COALESCE(s.order_count, 0)::int AS "orderCount",
        COALESCE(s.lifetime_spend, 0)::numeric(12,2) AS "lifetimeSpend",
        s.last_order_at AS "lastOrderAt"
      FROM users u
      LEFT JOIN vw_customer_order_summary s ON u.id = s.user_id
      ORDER BY u.created_at DESC
    `);
    res.json({
      customers: rows.map((r) => ({ ...r, lifetimeSpend: Number(r.lifetimeSpend) })),
    });
  } catch (error) {
    console.error('Customers error:', error);
    res.status(500).json({ error: 'Failed to load customers.' });
  }
});

// ---------- CSV REPORT ----------
app.get('/api/admin/reports/sales.csv', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const { rows } = await pool.query(`
      SELECT o.order_number, o.created_at, u.full_name, u.email, o.status,
        p.method AS payment_method, p.status AS payment_status,
        o.subtotal, o.discount_amount, o.delivery_charge, o.tax_amount, o.total_amount
      FROM orders o
      INNER JOIN users u ON o.user_id = u.id
      LEFT JOIN payments p ON o.id = p.order_id
      ORDER BY o.created_at DESC
    `);

    const header = [
      'Order Number',
      'Date',
      'Customer Name',
      'Customer Email',
      'Order Status',
      'Payment Method',
      'Payment Status',
      'Subtotal (INR)',
      'Discount (INR)',
      'Delivery (INR)',
      'GST 18% (INR)',
      'Total (INR)',
    ];
    const lines = [
      header.map(escapeCsvCell).join(','),
      ...rows.map((r) =>
        [
          r.order_number,
          new Date(r.created_at).toISOString().slice(0, 10),
          r.full_name,
          r.email,
          r.status,
          r.payment_method || '',
          r.payment_status || '',
          r.subtotal,
          r.discount_amount,
          r.delivery_charge,
          r.tax_amount,
          r.total_amount,
        ]
          .map(escapeCsvCell)
          .join(',')
      ),
    ];

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="kora-retail-sales-report.csv"');
    res.send(lines.join('\r\n'));
  } catch (error) {
    console.error('CSV export error:', error);
    res.status(500).json({ error: 'Failed to export sales CSV.' });
  }
});

// ---------- DBMS DEMONSTRATION LAB ----------
app.get('/api/admin/dbms/overview', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const [countsRes, indexesRes, constraintsRes, viewsRes, recentTxRes] = await Promise.all([
      pool.query(`
        SELECT table_name,
          (xpath('/row/cnt/text()', query_to_xml(format('SELECT count(*) AS cnt FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::int AS row_count
        FROM information_schema.tables
        WHERE table_schema = 'public' AND table_type = 'BASE TABLE'
        ORDER BY table_name
      `),
      pool.query(`
        SELECT tablename AS table_name, indexname AS index_name, indexdef AS definition
        FROM pg_indexes
        WHERE schemaname = 'public'
        ORDER BY tablename, indexname
      `),
      pool.query(`
        SELECT tc.table_name, tc.constraint_name, tc.constraint_type
        FROM information_schema.table_constraints tc
        WHERE tc.table_schema = 'public'
          AND tc.constraint_type IN ('PRIMARY KEY', 'FOREIGN KEY', 'UNIQUE', 'CHECK')
        ORDER BY tc.table_name, tc.constraint_type
      `),
      pool.query(`
        SELECT table_name AS view_name
        FROM information_schema.views
        WHERE table_schema = 'public'
        ORDER BY table_name
      `),
      pool.query(`
        SELECT t.id, p.sku, t.transaction_type, t.quantity_change, t.previous_stock, t.new_stock,
          t.reference_note, t.created_by, t.created_at
        FROM inventory_transactions t
        INNER JOIN products p ON t.product_id = p.id
        ORDER BY t.created_at DESC, t.id DESC
        LIMIT 25
      `),
    ]);

    res.json({
      dialect: 'PostgreSQL (Cloud SQL Live) + MySQL 8 Export Scripts',
      tableCounts: countsRes.rows,
      indexes: indexesRes.rows,
      constraints: constraintsRes.rows,
      views: viewsRes.rows,
      recentTransactions: recentTxRes.rows,
      erTables: ER_TABLES,
      normalization: NORMALIZATION_STAGES,
      acid: ACID_PROPERTIES,
      queries: SHOWCASE_QUERIES,
    });
  } catch (error) {
    console.error('DBMS overview error:', error);
    res.status(500).json({ error: 'Failed to inspect database metadata.' });
  }
});

app.post('/api/admin/dbms/run-query', requireAuth, requireAdmin, async (req, res) => {
  const queryId = typeof req.body?.queryId === 'string' ? req.body.queryId : '';
  const selected = SHOWCASE_QUERIES.find((q) => q.id === queryId);
  if (!selected) {
    res.status(400).json({ error: 'Unknown showcase query identifier.' });
    return;
  }

  try {
    const start = performance.now();
    const result = await pool.query(selected.sql);
    const executionMs = Number((performance.now() - start).toFixed(2));
    const explainRes = await pool.query(`EXPLAIN ANALYZE ${selected.sql}`);
    const planLines = explainRes.rows.map((r) => String(Object.values(r)[0]));
    res.json({
      query: selected,
      columns: result.fields.map((f) => f.name),
      rows: result.rows,
      rowCount: result.rowCount ?? result.rows.length,
      executionMs,
      explainPlan: planLines,
    });
  } catch (error) {
    console.error('DBMS showcase query error:', error);
    res.status(500).json({ error: 'Failed to execute showcase query.' });
  }
});

app.post('/api/admin/dbms/simulate-rollback', requireAuth, requireAdmin, async (_req, res) => {
  const client = await pool.connect();
  try {
    const targetRes = await client.query(
      `SELECT p.id, p.sku, p.name, i.quantity_available
       FROM products p INNER JOIN inventory i ON p.id = i.product_id
       ORDER BY i.quantity_available DESC LIMIT 1`
    );
    const target = targetRes.rows[0];
    const beforeStock = Number(target.quantity_available);

    await client.query('BEGIN');
    await client.query(
      `UPDATE inventory SET quantity_available = quantity_available - 1 WHERE product_id = $1`,
      [target.id]
    );
    const midRes = await client.query(`SELECT quantity_available FROM inventory WHERE product_id = $1`, [target.id]);
    const inTxStock = Number(midRes.rows[0].quantity_available);

    // Intentionally trigger rollback
    await client.query('ROLLBACK');

    const afterRes = await client.query(`SELECT quantity_available FROM inventory WHERE product_id = $1`, [target.id]);
    const afterStock = Number(afterRes.rows[0].quantity_available);

    res.json({
      product: { sku: target.sku, name: target.name },
      steps: [
        { step: '1. Initial Stock Read', detail: `inventory.quantity_available = ${beforeStock}` },
        { step: '2. BEGIN Transaction & Provisional Deduct', detail: `Uncommitted quantity_available inside tx = ${inTxStock}` },
        { step: '3. Simulated Failure -> ROLLBACK Issued', detail: 'Payment gateway declined; transaction aborted.' },
        { step: '4. Post-Rollback Verification', detail: `Persisted quantity_available = ${afterStock} (matches initial ${beforeStock})` },
      ],
      beforeStock,
      inTxStock,
      afterStock,
      consistent: beforeStock === afterStock,
    });
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Rollback simulation error:', error);
    res.status(500).json({ error: 'Rollback demonstration failed.' });
  } finally {
    client.release();
  }
});

app.post('/api/admin/dbms/simulate-concurrency', requireAuth, requireAdmin, async (_req, res) => {
  // Runs two parallel SELECT ... FOR UPDATE attempts against an isolated savepoint-free check
  // using a temporary stock check against a single virtual unit (never alters live product stock)
  const clientA = await pool.connect();
  const clientB = await pool.connect();
  try {
    // Pick a product with stock >= 1 to demonstrate lock serialization timing
    const { rows } = await clientA.query(
      `SELECT p.id, p.sku, p.name, i.quantity_available FROM products p INNER JOIN inventory i ON p.id = i.product_id WHERE i.quantity_available >= 1 ORDER BY p.id ASC LIMIT 1`
    );
    const prod = rows[0];
    let virtualStock = 1;
    const events: Array<{ session: string; action: string; timestampMs: number }> = [];
    const t0 = performance.now();
    const stamp = () => Number((performance.now() - t0).toFixed(2));

    const runSession = async (client: any, name: string, delayMs: number) => {
      await client.query('BEGIN');
      events.push({ session: name, action: 'Acquired BEGIN; requesting FOR UPDATE lock on inventory row', timestampMs: stamp() });
      await client.query(`SELECT quantity_available FROM inventory WHERE product_id = $1 FOR UPDATE`, [prod.id]);
      events.push({ session: name, action: 'Row lock granted (other session waits cleanly)', timestampMs: stamp() });
      await new Promise((r) => setTimeout(r, delayMs));
      let outcome = '';
      if (virtualStock >= 1) {
        virtualStock -= 1;
        outcome = 'COMMITTED (Claimed final available unit — stock now 0)';
      } else {
        outcome = 'ABORTED & ROLLED BACK (Prevented overselling — stock already 0)';
      }
      await client.query('ROLLBACK'); // Always rollback live demo row so catalog remains untouched
      events.push({ session: name, action: `${outcome}; lock released`, timestampMs: stamp() });
      return { session: name, outcome };
    };

    const [resA, resB] = await Promise.all([runSession(clientA, 'Buyer Session A', 180), runSession(clientB, 'Buyer Session B', 40)]);
    res.json({
      product: { sku: prod.sku, name: prod.name, liveStockUntouched: Number(prod.quantity_available) },
      results: [resA, resB],
      events: events.sort((a, b) => a.timestampMs - b.timestampMs),
    });
  } catch (error) {
    await clientA.query('ROLLBACK').catch(() => {});
    await clientB.query('ROLLBACK').catch(() => {});
    console.error('Concurrency simulation error:', error);
    res.status(500).json({ error: 'Concurrency simulation failed.' });
  } finally {
    clientA.release();
    clientB.release();
  }
});

function safeParseJson<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

// ---------- VITE / STATIC MOUNT ----------
async function startServer() {
  if (process.env['NODE_ENV'] !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Kora Retail server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
