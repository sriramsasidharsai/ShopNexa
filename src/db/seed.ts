import { count, eq } from 'drizzle-orm';
import { db, pool } from './index.ts';
import {
  addresses,
  categories,
  inventory,
  inventoryTransactions,
  orderItems,
  orders,
  payments,
  products,
  users,
} from './schema.ts';
import { SEED_CATEGORIES, SEED_PRODUCTS } from './seed-data.ts';

let seedPromise: Promise<void> | null = null;

export async function createDatabaseViews(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE OR REPLACE VIEW vw_product_catalog AS
      SELECT
        p.id,
        p.sku,
        p.name,
        p.slug,
        p.brand,
        p.price,
        p.compare_at_price,
        c.name AS category_name,
        c.slug AS category_slug,
        i.quantity_available,
        i.quantity_reserved,
        i.reorder_threshold,
        i.warehouse_location,
        CASE
          WHEN i.quantity_available = 0 THEN 'Out of Stock'
          WHEN i.quantity_available <= i.reorder_threshold THEN 'Low Stock'
          ELSE 'In Stock'
        END AS stock_status,
        p.is_featured,
        p.is_active
      FROM products p
      INNER JOIN categories c ON p.category_id = c.id
      INNER JOIN inventory i ON p.id = i.product_id;
    `);

    await client.query(`
      CREATE OR REPLACE VIEW vw_low_stock_alerts AS
      SELECT
        p.id AS product_id,
        p.sku,
        p.name AS product_name,
        c.name AS category_name,
        i.quantity_available,
        i.reorder_threshold,
        i.warehouse_location,
        (i.reorder_threshold - i.quantity_available) AS deficit_units
      FROM inventory i
      INNER JOIN products p ON i.product_id = p.id
      INNER JOIN categories c ON p.category_id = c.id
      WHERE i.quantity_available <= i.reorder_threshold
        AND p.is_active = true
      ORDER BY i.quantity_available ASC;
    `);

    await client.query(`
      CREATE OR REPLACE VIEW vw_category_revenue AS
      SELECT
        c.id AS category_id,
        c.name AS category_name,
        COUNT(DISTINCT oi.order_id)::int AS total_orders,
        COALESCE(SUM(oi.quantity), 0)::int AS units_sold,
        COALESCE(SUM(oi.line_total), 0)::numeric(12,2) AS gross_revenue
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      LEFT JOIN order_items oi ON p.id = oi.product_id
      LEFT JOIN orders o ON oi.order_id = o.id AND o.status <> 'Cancelled'
      GROUP BY c.id, c.name
      ORDER BY gross_revenue DESC;
    `);

    await client.query(`
      CREATE OR REPLACE VIEW vw_customer_order_summary AS
      SELECT
        u.id AS user_id,
        u.full_name,
        u.email,
        COUNT(o.id)::int AS order_count,
        COALESCE(SUM(CASE WHEN o.status <> 'Cancelled' THEN o.total_amount ELSE 0 END), 0)::numeric(12,2) AS lifetime_spend,
        MAX(o.created_at) AS last_order_at
      FROM users u
      LEFT JOIN orders o ON u.id = o.user_id
      WHERE u.role = 'customer'
      GROUP BY u.id, u.full_name, u.email
      ORDER BY lifetime_spend DESC;
    `);
  } catch (error) {
    console.error('Failed creating SQL views:', error);
  } finally {
    client.release();
  }
}

export async function ensureDatabaseSeeded(): Promise<void> {
  if (seedPromise) return seedPromise;
  seedPromise = runSeedIfEmpty().finally(() => {
    seedPromise = null;
  });
  return seedPromise;
}

async function runSeedIfEmpty(): Promise<void> {
  const [{ value: catCount }] = await db.select({ value: count() }).from(categories);
  if (Number(catCount) > 0) {
    return;
  }

  console.log('Seeding Kora Retail database with initial catalog and order history...');
  await createDatabaseViews();

  await db.transaction(async (tx) => {
    // 1. Seed categories
    const categoryIdBySlug = new Map<string, number>();
    for (const cat of SEED_CATEGORIES) {
      const [inserted] = await tx
        .insert(categories)
        .values(cat)
        .onConflictDoUpdate({
          target: categories.slug,
          set: { description: cat.description, imageUrl: cat.imageUrl },
        })
        .returning();
      categoryIdBySlug.set(inserted.slug, inserted.id);
    }

    // 2. Seed 32 products + inventory + initial stock ledger rows
    const productBySku = new Map<string, { id: number; name: string; sku: string; price: number }>();
    for (const p of SEED_PRODUCTS) {
      const categoryId = categoryIdBySlug.get(p.categorySlug);
      if (!categoryId) continue;

      const [insertedProduct] = await tx
        .insert(products)
        .values({
          sku: p.sku,
          name: p.name,
          slug: p.slug,
          description: p.description,
          price: p.price,
          compareAtPrice: p.compareAtPrice,
          categoryId,
          brand: p.brand,
          imageUrl: p.imageUrl,
          visualVariant: p.visualVariant,
          specs: JSON.stringify(p.specs),
          isFeatured: p.isFeatured,
          isActive: true,
        })
        .onConflictDoUpdate({
          target: products.sku,
          set: { name: p.name },
        })
        .returning();

      productBySku.set(p.sku, {
        id: insertedProduct.id,
        name: insertedProduct.name,
        sku: insertedProduct.sku,
        price: Number(insertedProduct.price),
      });

      await tx
        .insert(inventory)
        .values({
          productId: insertedProduct.id,
          quantityAvailable: p.initialStock,
          quantityReserved: 0,
          reorderThreshold: p.reorderThreshold,
          warehouseLocation: p.warehouseLocation,
        })
        .onConflictDoNothing();

      await tx.insert(inventoryTransactions).values({
        productId: insertedProduct.id,
        transactionType: 'INITIAL_SEED',
        quantityChange: p.initialStock,
        previousStock: 0,
        newStock: p.initialStock,
        referenceNote: `Initial warehouse stock at ${p.warehouseLocation}`,
        createdBy: 'seed_script',
      });
    }

    // 3. Seed sample customer profiles (no login passwords; real users register or use Google Sign-In)
    const sampleCustomers = [
      {
        email: 'ananya.sharma@example.in',
        fullName: 'Ananya Sharma',
        phone: '+91 98450 21409',
        address: {
          label: 'Home',
          line1: '42 Indiranagar 100ft Road',
          line2: 'Apt 3B, Koramangala Heights',
          city: 'Bengaluru',
          state: 'Karnataka',
          postalCode: '560038',
        },
      },
      {
        email: 'rohan.mehta@example.in',
        fullName: 'Rohan Mehta',
        phone: '+91 98201 77412',
        address: {
          label: 'Office',
          line1: '18 Bandra Kurla Complex',
          line2: 'Tower C, Floor 7',
          city: 'Mumbai',
          state: 'Maharashtra',
          postalCode: '400051',
        },
      },
      {
        email: 'priya.nair@example.in',
        fullName: 'Priya Nair',
        phone: '+91 94440 55218',
        address: {
          label: 'Home',
          line1: '14 Besant Nagar 2nd Avenue',
          line2: '',
          city: 'Chennai',
          state: 'Tamil Nadu',
          postalCode: '600090',
        },
      },
      {
        email: 'vikram.kapoor@example.in',
        fullName: 'Vikram Kapoor',
        phone: '+91 98111 30945',
        address: {
          label: 'Home',
          line1: '77 Golf Course Road',
          line2: 'Sector 43',
          city: 'Gurugram',
          state: 'Haryana',
          postalCode: '122009',
        },
      },
    ];

    const seededUsers: Array<{ id: number; name: string; addressId: number; snapshot: string }> = [];
    for (const c of sampleCustomers) {
      const [u] = await tx
        .insert(users)
        .values({
          email: c.email,
          fullName: c.fullName,
          phone: c.phone,
          role: 'customer',
          isActive: true,
        })
        .onConflictDoNothing()
        .returning();

      const resolvedUser =
        u ?? (await tx.select().from(users).where(eq(users.email, c.email)).limit(1))[0];
      if (!resolvedUser) continue;

      const [addr] = await tx
        .insert(addresses)
        .values({
          userId: resolvedUser.id,
          label: c.address.label,
          recipientName: c.fullName,
          phone: c.phone,
          line1: c.address.line1,
          line2: c.address.line2,
          city: c.address.city,
          state: c.address.state,
          postalCode: c.address.postalCode,
          country: 'India',
          isDefault: true,
        })
        .returning();

      seededUsers.push({
        id: resolvedUser.id,
        name: c.fullName,
        addressId: addr.id,
        snapshot: JSON.stringify({
          recipientName: c.fullName,
          phone: c.phone,
          line1: c.address.line1,
          line2: c.address.line2,
          city: c.address.city,
          state: c.address.state,
          postalCode: c.address.postalCode,
          country: 'India',
        }),
      });
    }

    // 4. Seed 14 realistic historical orders spanning last 6 months & recent 14 days
    const now = Date.now();
    const dayMs = 86400 * 1000;
    const sampleOrderPlans: Array<{
      orderNumber: string;
      customerIdx: number;
      daysAgo: number;
      status: 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';
      method: 'UPI' | 'Card' | 'NetBanking' | 'COD';
      items: Array<{ sku: string; qty: number }>;
    }> = [
      { orderNumber: 'KR-2026-100101', customerIdx: 0, daysAgo: 155, status: 'Delivered', method: 'Card', items: [{ sku: 'EL-AUD-101', qty: 1 }, { sku: 'AC-WAL-303', qty: 1 }] },
      { orderNumber: 'KR-2026-100102', customerIdx: 1, daysAgo: 128, status: 'Delivered', method: 'UPI', items: [{ sku: 'HM-ESP-401', qty: 1 }, { sku: 'HM-GRD-408', qty: 1 }] },
      { orderNumber: 'KR-2026-100103', customerIdx: 2, daysAgo: 102, status: 'Delivered', method: 'NetBanking', items: [{ sku: 'FA-OUT-201', qty: 2 }, { sku: 'FA-TEE-205', qty: 2 }] },
      { orderNumber: 'KR-2026-100104', customerIdx: 3, daysAgo: 78, status: 'Delivered', method: 'Card', items: [{ sku: 'EL-LAP-102', qty: 1 }, { sku: 'AC-SLV-306', qty: 1 }] },
      { orderNumber: 'KR-2026-100105', customerIdx: 0, daysAgo: 58, status: 'Delivered', method: 'UPI', items: [{ sku: 'AC-WTC-301', qty: 1 }, { sku: 'AC-BLT-305', qty: 1 }] },
      { orderNumber: 'KR-2026-100106', customerIdx: 2, daysAgo: 40, status: 'Delivered', method: 'Card', items: [{ sku: 'HM-AIR-402', qty: 1 }, { sku: 'HM-LMP-404', qty: 1 }] },
      { orderNumber: 'KR-2026-100107', customerIdx: 1, daysAgo: 26, status: 'Cancelled', method: 'UPI', items: [{ sku: 'EL-KEY-103', qty: 1 }] },
      { orderNumber: 'KR-2026-100108', customerIdx: 3, daysAgo: 12, status: 'Delivered', method: 'UPI', items: [{ sku: 'FA-SNK-207', qty: 1 }, { sku: 'FA-TRS-204', qty: 1 }] },
      { orderNumber: 'KR-2026-100109', customerIdx: 0, daysAgo: 9, status: 'Shipped', method: 'Card', items: [{ sku: 'EL-MON-106', qty: 1 }] },
      { orderNumber: 'KR-2026-100110', customerIdx: 2, daysAgo: 6, status: 'Shipped', method: 'UPI', items: [{ sku: 'AC-BAG-302', qty: 1 }, { sku: 'AC-BTL-307', qty: 2 }] },
      { orderNumber: 'KR-2026-100111', customerIdx: 1, daysAgo: 4, status: 'Confirmed', method: 'NetBanking', items: [{ sku: 'HM-VAC-406', qty: 1 }] },
      { orderNumber: 'KR-2026-100112', customerIdx: 3, daysAgo: 3, status: 'Confirmed', method: 'UPI', items: [{ sku: 'EL-EAR-104', qty: 2 }, { sku: 'EL-CHG-108', qty: 1 }] },
      { orderNumber: 'KR-2026-100113', customerIdx: 0, daysAgo: 1, status: 'Pending', method: 'COD', items: [{ sku: 'HM-KTL-403', qty: 1 }, { sku: 'HM-HUM-407', qty: 1 }] },
      { orderNumber: 'KR-2026-100114', customerIdx: 2, daysAgo: 0, status: 'Confirmed', method: 'Card', items: [{ sku: 'FA-KNT-202', qty: 1 }, { sku: 'AC-SUN-304', qty: 1 }] },
    ];

    for (const plan of sampleOrderPlans) {
      const customer = seededUsers[plan.customerIdx];
      if (!customer) continue;
      const createdAt = new Date(now - plan.daysAgo * dayMs);

      let subtotal = 0;
      const resolvedItems: Array<{ product: { id: number; name: string; sku: string; price: number }; qty: number; lineTotal: number }> = [];
      for (const item of plan.items) {
        const prod = productBySku.get(item.sku);
        if (!prod) continue;
        const lineTotal = prod.price * item.qty;
        subtotal += lineTotal;
        resolvedItems.push({ product: prod, qty: item.qty, lineTotal });
      }
      if (resolvedItems.length === 0) continue;

      const discountAmount = subtotal >= 25000 ? Math.round(subtotal * 0.05) : 0;
      const deliveryCharge = subtotal >= 1999 ? 0 : 149;
      const taxable = subtotal - discountAmount;
      const taxAmount = Math.round(taxable * 0.18);
      const totalAmount = taxable + deliveryCharge + taxAmount;

      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber: plan.orderNumber,
          userId: customer.id,
          addressId: customer.addressId,
          shippingSnapshot: customer.snapshot,
          status: plan.status,
          subtotal: subtotal.toFixed(2),
          discountAmount: discountAmount.toFixed(2),
          deliveryCharge: deliveryCharge.toFixed(2),
          taxAmount: taxAmount.toFixed(2),
          totalAmount: totalAmount.toFixed(2),
          couponCode: discountAmount > 0 ? 'KORA5' : null,
          notes: 'Seeded historical record for DBMS analytics demonstration',
          createdAt,
          updatedAt: createdAt,
        })
        .onConflictDoNothing()
        .returning();

      if (!order) continue;

      for (const ri of resolvedItems) {
        await tx.insert(orderItems).values({
          orderId: order.id,
          productId: ri.product.id,
          productNameSnapshot: ri.product.name,
          productSkuSnapshot: ri.product.sku,
          unitPrice: ri.product.price.toFixed(2),
          quantity: ri.qty,
          lineTotal: ri.lineTotal.toFixed(2),
        });

        await tx.insert(inventoryTransactions).values({
          productId: ri.product.id,
          orderId: order.id,
          transactionType: 'SALE',
          quantityChange: -ri.qty,
          previousStock: 25,
          newStock: 25 - ri.qty,
          referenceNote: `Historical order ${plan.orderNumber}`,
          createdBy: 'seed_script',
          createdAt,
        });

        if (plan.status === 'Cancelled') {
          await tx.insert(inventoryTransactions).values({
            productId: ri.product.id,
            orderId: order.id,
            transactionType: 'CANCELLATION_RESTORE',
            quantityChange: ri.qty,
            previousStock: 25 - ri.qty,
            newStock: 25,
            referenceNote: `Restored from cancelled order ${plan.orderNumber}`,
            createdBy: 'seed_script',
            createdAt,
          });
        }
      }

      const paymentStatus =
        plan.status === 'Cancelled' ? 'Refunded' : plan.method === 'COD' && plan.status !== 'Delivered' ? 'Pending' : 'Paid';

      await tx.insert(payments).values({
        orderId: order.id,
        paymentReference: `PAY-${plan.orderNumber.replace('KR-', '')}`,
        method: plan.method,
        status: paymentStatus,
        amount: totalAmount.toFixed(2),
        paidAt: paymentStatus === 'Paid' ? createdAt : null,
        createdAt,
      });
    }
  });

  console.log('Seed completed successfully.');
}
