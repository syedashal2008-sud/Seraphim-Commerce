import { Router } from 'express';
import {
  attachOptionalUser,
  hashPassword,
  isAdminConfigured,
  requireAdmin,
  requireAuth,
  safeCompareSecret,
  signSessionToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth.ts';
import {
  db,
  mapCategoryRow,
  mapInventoryLogRow,
  mapOrderItemRow,
  mapOrderRow,
  mapProductRow,
  slugify,
} from './db.ts';
import type {
  AdminAnalytics,
  FulfillmentStatus,
  Order,
  OrderItem,
  ProductStatus,
  ProductVariant,
  SvgMotif,
  User,
} from '../shared/types.ts';

export const apiRouter = Router();

const VALID_FULFILLMENT_STATUSES: FulfillmentStatus[] = [
  'pending',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

const VALID_PRODUCT_STATUSES: ProductStatus[] = ['active', 'draft', 'archived'];

const VALID_SVG_MOTIFS: SvgMotif[] = [
  'sconce',
  'carafe',
  'turntable',
  'incense',
  'tray',
  'monolith',
];

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isSafeImageUrl(url: string | null | undefined): boolean {
  if (!url) return true;
  if (url.startsWith('/src/assets/')) return true;
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

function fetchOrderItemsMap(orderIds: number[]): Map<number, OrderItem[]> {
  const map = new Map<number, OrderItem[]>();
  if (orderIds.length === 0) return map;

  const placeholders = orderIds.map(() => '?').join(',');
  const rows = db
    .prepare(`SELECT * FROM order_items WHERE order_id IN (${placeholders}) ORDER BY id ASC`)
    .all(...orderIds) as Array<Record<string, unknown>>;

  for (const r of rows) {
    const item = mapOrderItemRow(r);
    const list = map.get(item.orderId) ?? [];
    list.push(item);
    map.set(item.orderId, list);
  }
  return map;
}

function hydrateOrders(rows: Array<Record<string, unknown>>): Order[] {
  const ids = rows.map((r) => Number(r.id));
  const itemsMap = fetchOrderItemsMap(ids);
  return rows.map((r) => mapOrderRow(r, itemsMap.get(Number(r.id)) ?? []));
}

// Health check
apiRouter.get('/health', (_req, res) => {
  res.json({ status: 'ok', service: 'seraphim-commerce' });
});

// Auth status & initialization
apiRouter.get('/auth/admin-status', (_req, res) => {
  res.json(isAdminConfigured());
});

apiRouter.post('/auth/setup-admin', (req, res) => {
  const { name, email, password } = req.body ?? {};
  const status = isAdminConfigured();
  if (status.usesEnvPasscode) {
    res.status(409).json({
      error: 'Administrator passcode is configured via server environment variables.',
    });
    return;
  }
  if (status.configured) {
    res.status(409).json({ error: 'An administrator account has already been initialized.' });
    return;
  }

  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (cleanName.length < 2 || cleanName.length > 80) {
    res.status(400).json({ error: 'Administrator name must be between 2 and 80 characters.' });
    return;
  }
  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({ error: 'Please provide a valid administrator email address.' });
    return;
  }
  if (cleanPassword.length < 8 || cleanPassword.length > 128) {
    res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const existingAdmin = db
      .prepare("SELECT COUNT(*) AS cnt FROM users WHERE role = 'admin'")
      .get() as { cnt: number };
    if (Number(existingAdmin.cnt) > 0) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'An administrator account has already been initialized.' });
      return;
    }

    const duplicateEmail = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
    if (duplicateEmail) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const passwordHash = hashPassword(cleanPassword);
    const result = db
      .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')")
      .run(cleanName, cleanEmail, passwordHash);

    const newAdmin: User = {
      id: Number(result.lastInsertRowid),
      name: cleanName,
      email: cleanEmail,
      role: 'admin',
      createdAt: new Date().toISOString(),
    };
    db.exec('COMMIT');

    const token = signSessionToken(newAdmin);
    res.status(201).json({ user: newAdmin, token });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Admin setup error:', err);
    res.status(500).json({ error: 'Failed to initialize administrator account.' });
  }
});

apiRouter.post('/auth/admin-login', (req, res) => {
  const { passcode, email, password } = req.body ?? {};
  const envPasscode = process.env.ADMIN_PASSCODE?.trim() ?? '';

  if (envPasscode.length > 0) {
    if (typeof passcode === 'string' && passcode.length > 0 && safeCompareSecret(passcode, envPasscode)) {
      const adminUser: User = {
        id: 0,
        name: 'Store Administrator',
        email: 'admin@seraphim.atelier',
        role: 'admin',
        createdAt: new Date().toISOString(),
      };
      const token = signSessionToken(adminUser);
      res.json({ user: adminUser, token });
      return;
    }
    res.status(401).json({ error: 'Invalid administrator passcode.' });
    return;
  }

  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';
  if (!isValidEmail(cleanEmail) || !cleanPassword) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const row = db
    .prepare("SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ? AND role = 'admin'")
    .get(cleanEmail) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(cleanPassword, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid administrator credentials.' });
    return;
  }

  const user: User = {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    role: 'admin',
    createdAt: String(row.created_at),
  };
  const token = signSessionToken(user);
  res.json({ user, token });
});

apiRouter.post('/auth/register', (req, res) => {
  const { name, email, password } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (cleanName.length < 2 || cleanName.length > 80) {
    res.status(400).json({ error: 'Full name must be between 2 and 80 characters.' });
    return;
  }
  if (!isValidEmail(cleanEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (cleanPassword.length < 8 || cleanPassword.length > 128) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(cleanEmail);
  if (existing) {
    res.status(409).json({ error: 'An account with this email address already exists.' });
    return;
  }

  const passwordHash = hashPassword(cleanPassword);
  // Always enforce customer role on self-registration
  const result = db
    .prepare("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'customer')")
    .run(cleanName, cleanEmail, passwordHash);

  const user: User = {
    id: Number(result.lastInsertRowid),
    name: cleanName,
    email: cleanEmail,
    role: 'customer',
    createdAt: new Date().toISOString(),
  };
  const token = signSessionToken(user);
  res.status(201).json({ user, token });
});

apiRouter.post('/auth/login', (req, res) => {
  const { email, password } = req.body ?? {};
  const cleanEmail = typeof email === 'string' ? email.trim().toLowerCase() : '';
  const cleanPassword = typeof password === 'string' ? password : '';

  if (!isValidEmail(cleanEmail) || !cleanPassword) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const row = db
    .prepare('SELECT id, name, email, password_hash, role, created_at FROM users WHERE email = ?')
    .get(cleanEmail) as Record<string, unknown> | undefined;

  if (!row || !verifyPassword(cleanPassword, String(row.password_hash))) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const user: User = {
    id: Number(row.id),
    name: String(row.name),
    email: String(row.email),
    role: String(row.role) as 'customer' | 'admin',
    createdAt: String(row.created_at),
  };
  const token = signSessionToken(user);
  res.json({ user, token });
});

apiRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  res.json({ user: req.user });
});

// Public catalog endpoints
apiRouter.get('/categories', (_req, res) => {
  const rows = db
    .prepare(`
      SELECT c.*, COUNT(CASE WHEN p.status = 'active' THEN 1 END) AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      GROUP BY c.id
      ORDER BY c.sort_order ASC, c.name ASC
    `)
    .all() as Array<Record<string, unknown>>;
  res.json({ categories: rows.map(mapCategoryRow) });
});

apiRouter.get('/products', attachOptionalUser, (req: AuthenticatedRequest, res) => {
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';
  const category = typeof req.query.category === 'string' ? req.query.category.trim().toLowerCase() : 'all';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
  const inStockOnly = req.query.inStock === 'true';
  const includeInactive = req.query.includeInactive === 'true' && req.user?.role === 'admin';

  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!includeInactive) {
    conditions.push("p.status = 'active'");
  }
  if (category && category !== 'all') {
    conditions.push('c.slug = ?');
    params.push(category);
  }
  if (inStockOnly) {
    conditions.push('p.stock > 0');
  }
  if (search) {
    conditions.push(
      '(LOWER(p.name) LIKE ? OR LOWER(p.sku) LIKE ? OR LOWER(p.short_description) LIKE ? OR LOWER(p.materials) LIKE ? OR LOWER(c.name) LIKE ?)',
    );
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern, pattern, pattern);
  }

  let orderBy = 'p.featured DESC, p.id ASC';
  if (sort === 'price_asc') orderBy = 'p.price_cents ASC, p.id ASC';
  else if (sort === 'price_desc') orderBy = 'p.price_cents DESC, p.id ASC';
  else if (sort === 'newest') orderBy = 'p.created_at DESC, p.id DESC';
  else if (sort === 'name_asc') orderBy = 'p.name ASC';
  else if (sort === 'stock_asc') orderBy = 'p.stock ASC, p.name ASC';

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const rows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      JOIN categories c ON c.id = p.category_id
      ${whereClause}
      ORDER BY ${orderBy}
    `)
    .all(...params) as Array<Record<string, unknown>>;

  res.json({ products: rows.map(mapProductRow) });
});

apiRouter.get('/products/:id', attachOptionalUser, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product identifier.' });
    return;
  }

  const row = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE p.id = ?
    `)
    .get(id) as Record<string, unknown> | undefined;

  if (!row || (String(row.status) !== 'active' && req.user?.role !== 'admin')) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  res.json({ product: mapProductRow(row) });
});

// Wishlist endpoints (authenticated users)
apiRouter.get('/wishlist', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user || req.user.id === 0) {
    res.json({ productIds: [], products: [] });
    return;
  }
  const rows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM wishlists w
      JOIN products p ON p.id = w.product_id
      JOIN categories c ON c.id = p.category_id
      WHERE w.user_id = ? AND p.status = 'active'
      ORDER BY w.created_at DESC
    `)
    .all(req.user.id) as Array<Record<string, unknown>>;

  const products = rows.map(mapProductRow);
  res.json({ productIds: products.map((p) => p.id), products });
});

apiRouter.post('/wishlist/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.user?.role === 'admin') {
    res.status(403).json({ error: 'Administrator accounts cannot save wishlist items.' });
    return;
  }
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0 || !req.user || req.user.id === 0) {
    res.status(400).json({ error: 'Valid product and customer session required.' });
    return;
  }

  const productExists = db
    .prepare("SELECT id FROM products WHERE id = ? AND status = 'active'")
    .get(productId);
  if (!productExists) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  db.prepare('INSERT OR IGNORE INTO wishlists (user_id, product_id) VALUES (?, ?)').run(
    req.user.id,
    productId,
  );
  res.status(201).json({ saved: true, productId });
});

apiRouter.delete('/wishlist/:productId', requireAuth, (req: AuthenticatedRequest, res) => {
  if (req.user?.role === 'admin') {
    res.status(403).json({ error: 'Administrator accounts cannot modify wishlist items.' });
    return;
  }
  const productId = Number(req.params.productId);
  if (!Number.isInteger(productId) || productId <= 0 || !req.user || req.user.id === 0) {
    res.status(400).json({ error: 'Valid product and customer session required.' });
    return;
  }
  db.prepare('DELETE FROM wishlists WHERE user_id = ? AND product_id = ?').run(
    req.user.id,
    productId,
  );
  res.json({ saved: false, productId });
});

// Checkout & Order Placement (atomic transaction with stock decrement)
apiRouter.post('/orders', attachOptionalUser, (req: AuthenticatedRequest, res) => {
  if (req.user?.role === 'admin') {
    res.status(403).json({
      error: 'Administrator accounts cannot place customer orders. Sign in as a customer to shop.',
    });
    return;
  }
  const body = req.body ?? {};
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim() : '';
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().toLowerCase() : '';
  const customerPhone = typeof body.customerPhone === 'string' ? body.customerPhone.trim() : '';
  const shippingAddress = typeof body.shippingAddress === 'string' ? body.shippingAddress.trim() : '';
  const shippingCity = typeof body.shippingCity === 'string' ? body.shippingCity.trim() : '';
  const shippingPostal = typeof body.shippingPostal === 'string' ? body.shippingPostal.trim() : '';
  const shippingCountry = typeof body.shippingCountry === 'string' ? body.shippingCountry.trim() : 'United States';
  const shippingMethod = typeof body.shippingMethod === 'string' ? body.shippingMethod.trim() : 'Standard Ground';
  const paymentMethod = typeof body.paymentMethod === 'string' ? body.paymentMethod.trim() : 'Card';
  const paymentLast4 =
    typeof body.paymentLast4 === 'string' && /^\d{4}$/.test(body.paymentLast4.trim())
      ? body.paymentLast4.trim()
      : null;
  const notes = typeof body.notes === 'string' ? body.notes.trim().slice(0, 500) : '';
  const rawItems = Array.isArray(body.items) ? body.items : [];

  if (customerName.length < 2 || customerName.length > 100) {
    res.status(400).json({ error: 'Recipient full name is required.' });
    return;
  }
  if (!isValidEmail(customerEmail)) {
    res.status(400).json({ error: 'A valid email address is required for order confirmation.' });
    return;
  }
  if (shippingAddress.length < 4 || shippingCity.length < 2 || shippingPostal.length < 3) {
    res.status(400).json({ error: 'Complete shipping address, city, and postal code are required.' });
    return;
  }
  if (rawItems.length === 0 || rawItems.length > 50) {
    res.status(400).json({ error: 'Your shopping bag is empty.' });
    return;
  }

  const parsedItems: Array<{ productId: number; quantity: number; variantLabel: string }> = [];
  for (const item of rawItems) {
    const pid = Number(item?.productId);
    const qty = Number(item?.quantity);
    const variant = typeof item?.variantLabel === 'string' ? item.variantLabel.trim().slice(0, 60) : 'Standard';
    if (!Number.isInteger(pid) || pid <= 0 || !Number.isInteger(qty) || qty <= 0 || qty > 50) {
      res.status(400).json({ error: 'Invalid item quantity in bag.' });
      return;
    }
    parsedItems.push({ productId: pid, quantity: qty, variantLabel: variant || 'Standard' });
  }

  // Merge duplicate product+variant quantities before locking stock
  const qtyByProduct = new Map<number, number>();
  for (const item of parsedItems) {
    qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const productCache = new Map<number, Record<string, unknown>>();

    for (const [pid, totalQty] of qtyByProduct.entries()) {
      const prodRow = db
        .prepare("SELECT * FROM products WHERE id = ? AND status = 'active'")
        .get(pid) as Record<string, unknown> | undefined;

      if (!prodRow) {
        db.exec('ROLLBACK');
        res.status(404).json({ error: `Product #${pid} is no longer available.` });
        return;
      }
      const currentStock = Number(prodRow.stock);
      if (currentStock < totalQty) {
        db.exec('ROLLBACK');
        res.status(409).json({
          error: `Insufficient stock for "${String(prodRow.name)}". Only ${currentStock} available.`,
        });
        return;
      }
      productCache.set(pid, prodRow);
    }

    let subtotalCents = 0;
    for (const item of parsedItems) {
      const prodRow = productCache.get(item.productId)!;
      subtotalCents += Number(prodRow.price_cents) * item.quantity;
    }

    const isExpress = shippingMethod.toLowerCase().includes('express');
    const shippingCents = isExpress ? 4500 : subtotalCents >= 40000 ? 0 : 2500;
    const taxCents = Math.round(subtotalCents * 0.0825);
    const totalCents = subtotalCents + shippingCents + taxCents;

    const maxOrderRow = db.prepare('SELECT COALESCE(MAX(id), 0) AS max_id FROM orders').get() as {
      max_id: number;
    };
    const orderNumber = `SRP-${1041 + Number(maxOrderRow.max_id)}`;
    const userId = req.user && req.user.id > 0 ? req.user.id : null;

    const orderRes = db
      .prepare(`
        INSERT INTO orders (
          order_number, user_id, customer_name, customer_email, customer_phone,
          shipping_address, shipping_city, shipping_postal, shipping_country,
          shipping_method, payment_method, payment_last4,
          subtotal_cents, shipping_cents, tax_cents, total_cents,
          fulfillment_status, notes
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)
      `)
      .run(
        orderNumber,
        userId,
        customerName,
        customerEmail,
        customerPhone,
        shippingAddress,
        shippingCity,
        shippingPostal,
        shippingCountry,
        shippingMethod,
        paymentMethod,
        paymentLast4,
        subtotalCents,
        shippingCents,
        taxCents,
        totalCents,
        notes,
      );

    const orderId = Number(orderRes.lastInsertRowid);
    const insertItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, product_sku, variant_label,
        unit_price_cents, quantity, line_total_cents
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const item of parsedItems) {
      const prodRow = productCache.get(item.productId)!;
      const unitPrice = Number(prodRow.price_cents);
      insertItem.run(
        orderId,
        item.productId,
        String(prodRow.name),
        String(prodRow.sku),
        item.variantLabel,
        unitPrice,
        item.quantity,
        unitPrice * item.quantity,
      );
    }

    const updateStock = db.prepare(
      "UPDATE products SET stock = ?, updated_at = datetime('now') WHERE id = ?",
    );
    const insertInvLog = db.prepare(`
      INSERT INTO inventory_logs (product_id, delta, previous_stock, new_stock, reason, actor_email)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    for (const [pid, totalQty] of qtyByProduct.entries()) {
      const prodRow = productCache.get(pid)!;
      const prevStock = Number(prodRow.stock);
      const nextStock = prevStock - totalQty;
      updateStock.run(nextStock, pid);
      insertInvLog.run(
        pid,
        -totalQty,
        prevStock,
        nextStock,
        `Order ${orderNumber} placed`,
        customerEmail,
      );
    }

    db.exec('COMMIT');

    const createdRow = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId) as Record<
      string,
      unknown
    >;
    const [hydrated] = hydrateOrders([createdRow]);
    res.status(201).json({ order: hydrated });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Order placement failed:', err);
    res.status(500).json({ error: 'Unable to place order. Please try again.' });
  }
});

// Authenticated customer order history
apiRouter.get('/orders', requireAuth, (req: AuthenticatedRequest, res) => {
  if (!req.user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }

  let rows: Array<Record<string, unknown>>;
  if (req.user.role === 'admin' && req.user.id === 0) {
    rows = db
      .prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 50')
      .all() as Array<Record<string, unknown>>;
  } else {
    rows = db
      .prepare(
        'SELECT * FROM orders WHERE user_id = ? OR LOWER(customer_email) = LOWER(?) ORDER BY created_at DESC, id DESC',
      )
      .all(req.user.id, req.user.email) as Array<Record<string, unknown>>;
  }

  res.json({ orders: hydrateOrders(rows) });
});

// Order lookup by order number (owner, admin, or matching email query)
apiRouter.get('/orders/:orderNumber', attachOptionalUser, (req: AuthenticatedRequest, res) => {
  const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
  const emailParam = typeof req.query.email === 'string' ? req.query.email.trim().toLowerCase() : '';

  const row = db
    .prepare('SELECT * FROM orders WHERE UPPER(order_number) = ?')
    .get(orderNumber) as Record<string, unknown> | undefined;

  if (!row) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const isAdmin = req.user?.role === 'admin';
  const isOwner =
    req.user &&
    ((row.user_id !== null && Number(row.user_id) === req.user.id) ||
      String(row.customer_email).toLowerCase() === req.user.email.toLowerCase());
  const emailMatches = emailParam && String(row.customer_email).toLowerCase() === emailParam;

  if (!isAdmin && !isOwner && !emailMatches) {
    res.status(403).json({ error: 'You do not have permission to view this order.' });
    return;
  }

  const [order] = hydrateOrders([row]);
  res.json({ order });
});

// ==================== ADMIN ROUTES (RBAC GATED) ====================

apiRouter.get('/admin/analytics', requireAuth, requireAdmin, (_req, res) => {
  const summaryRow = db
    .prepare(`
      SELECT
        COALESCE(SUM(CASE WHEN fulfillment_status != 'cancelled' THEN total_cents ELSE 0 END), 0) AS revenue_cents,
        COUNT(CASE WHEN fulfillment_status != 'cancelled' THEN 1 END) AS total_orders,
        COUNT(CASE WHEN fulfillment_status IN ('pending', 'processing', 'packed') THEN 1 END) AS pending_count
      FROM orders
    `)
    .get() as { revenue_cents: number; total_orders: number; pending_count: number };

  const productMetrics = db
    .prepare(`
      SELECT
        COUNT(CASE WHEN status = 'active' THEN 1 END) AS active_count,
        COUNT(CASE WHEN status = 'active' AND stock > 0 AND stock <= low_stock_threshold THEN 1 END) AS low_stock_count,
        COUNT(CASE WHEN status = 'active' AND stock = 0 THEN 1 END) AS out_of_stock_count
      FROM products
    `)
    .get() as { active_count: number; low_stock_count: number; out_of_stock_count: number };

  const catRevRows = db
    .prepare(`
      SELECT
        c.name AS category_name,
        COALESCE(SUM(CASE WHEN o.fulfillment_status != 'cancelled' THEN oi.line_total_cents ELSE 0 END), 0) AS revenue_cents,
        COALESCE(SUM(CASE WHEN o.fulfillment_status != 'cancelled' THEN oi.quantity ELSE 0 END), 0) AS units_sold
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      LEFT JOIN order_items oi ON oi.product_id = p.id
      LEFT JOIN orders o ON o.id = oi.order_id
      GROUP BY c.id
      ORDER BY revenue_cents DESC, c.sort_order ASC
    `)
    .all() as Array<Record<string, unknown>>;

  const statusRows = db
    .prepare(`
      SELECT fulfillment_status, COUNT(*) AS cnt
      FROM orders
      GROUP BY fulfillment_status
    `)
    .all() as Array<{ fulfillment_status: FulfillmentStatus; cnt: number }>;

  const lowStockRows = db
    .prepare(`
      SELECT p.*, c.name AS category_name, c.slug AS category_slug
      FROM products p
      JOIN categories c ON c.id = p.category_id
      WHERE p.status = 'active' AND p.stock <= p.low_stock_threshold
      ORDER BY p.stock ASC, p.name ASC
      LIMIT 12
    `)
    .all() as Array<Record<string, unknown>>;

  const recentOrderRows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC LIMIT 8')
    .all() as Array<Record<string, unknown>>;

  const totalOrders = Number(summaryRow.total_orders);
  const totalRevenueCents = Number(summaryRow.revenue_cents);

  const analytics: AdminAnalytics = {
    totalRevenueCents,
    totalOrders,
    averageOrderValueCents: totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0,
    activeProductsCount: Number(productMetrics.active_count),
    lowStockCount: Number(productMetrics.low_stock_count),
    outOfStockCount: Number(productMetrics.out_of_stock_count),
    pendingFulfillmentCount: Number(summaryRow.pending_count),
    revenueByCategory: catRevRows.map((r) => ({
      categoryName: String(r.category_name),
      revenueCents: Number(r.revenue_cents),
      unitsSold: Number(r.units_sold),
    })),
    ordersByStatus: VALID_FULFILLMENT_STATUSES.map((status) => {
      const found = statusRows.find((r) => r.fulfillment_status === status);
      return { status, count: found ? Number(found.cnt) : 0 };
    }),
    lowStockProducts: lowStockRows.map(mapProductRow),
    recentOrders: hydrateOrders(recentOrderRows),
  };

  res.json({ analytics });
});

apiRouter.post('/admin/products', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const b = req.body ?? {};
  const sku = typeof b.sku === 'string' ? b.sku.trim().toUpperCase() : '';
  const name = typeof b.name === 'string' ? b.name.trim() : '';
  const categoryId = Number(b.categoryId);
  const priceCents = Number(b.priceCents);
  const compareAtCents =
    b.compareAtCents !== null && b.compareAtCents !== undefined && b.compareAtCents !== ''
      ? Number(b.compareAtCents)
      : null;
  const stock = Number(b.stock ?? 0);
  const lowStockThreshold = Number(b.lowStockThreshold ?? 5);
  const status = VALID_PRODUCT_STATUSES.includes(b.status) ? (b.status as ProductStatus) : 'active';
  const featured = Boolean(b.featured) ? 1 : 0;
  const shortDescription = typeof b.shortDescription === 'string' ? b.shortDescription.trim() : '';
  const description = typeof b.description === 'string' ? b.description.trim() : '';
  const dimensions = typeof b.dimensions === 'string' ? b.dimensions.trim() : '';
  const materials = typeof b.materials === 'string' ? b.materials.trim() : '';
  const imageUrl = typeof b.imageUrl === 'string' && b.imageUrl.trim() ? b.imageUrl.trim() : null;
  const svgMotif = VALID_SVG_MOTIFS.includes(b.svgMotif) ? (b.svgMotif as SvgMotif) : 'monolith';
  const variants: ProductVariant[] = Array.isArray(b.variants) ? b.variants : [];

  if (!sku || sku.length < 3 || sku.length > 32) {
    res.status(400).json({ error: 'Product SKU must be 3 to 32 characters.' });
    return;
  }
  if (!name || name.length < 2 || name.length > 140) {
    res.status(400).json({ error: 'Product name must be 2 to 140 characters.' });
    return;
  }
  if (!Number.isInteger(categoryId) || categoryId <= 0) {
    res.status(400).json({ error: 'A valid category is required.' });
    return;
  }
  if (!Number.isInteger(priceCents) || priceCents < 0) {
    res.status(400).json({ error: 'Price must be a valid non-negative amount.' });
    return;
  }
  if (compareAtCents !== null && (!Number.isInteger(compareAtCents) || compareAtCents < 0)) {
    res.status(400).json({ error: 'Compare-at price must be valid.' });
    return;
  }
  if (!Number.isInteger(stock) || stock < 0 || !Number.isInteger(lowStockThreshold) || lowStockThreshold < 0) {
    res.status(400).json({ error: 'Stock and low-stock threshold must be non-negative integers.' });
    return;
  }
  if (!isSafeImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Image URL must use a valid http(s) or local asset path.' });
    return;
  }

  const catExists = db.prepare('SELECT id FROM categories WHERE id = ?').get(categoryId);
  if (!catExists) {
    res.status(400).json({ error: 'Selected category does not exist.' });
    return;
  }

  const slug = `${slugify(name)}-${slugify(sku)}`;

  db.exec('BEGIN IMMEDIATE');
  try {
    const dupSku = db.prepare('SELECT id FROM products WHERE UPPER(sku) = ?').get(sku);
    if (dupSku) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: `SKU "${sku}" is already assigned to another product.` });
      return;
    }

    const result = db
      .prepare(`
        INSERT INTO products (
          sku, name, slug, category_id, price_cents, compare_at_cents, stock,
          low_stock_threshold, status, featured, short_description, description,
          dimensions, materials, image_url, svg_motif, variants_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        sku,
        name,
        slug,
        categoryId,
        priceCents,
        compareAtCents,
        stock,
        lowStockThreshold,
        status,
        featured,
        shortDescription,
        description,
        dimensions,
        materials,
        imageUrl,
        svgMotif,
        JSON.stringify(variants),
      );

    const pid = Number(result.lastInsertRowid);
    if (stock > 0) {
      db.prepare(`
        INSERT INTO inventory_logs (product_id, delta, previous_stock, new_stock, reason, actor_email)
        VALUES (?, ?, 0, ?, 'Product Created', ?)
      `).run(pid, stock, stock, req.user!.email);
    }

    db.exec('COMMIT');

    const created = db
      .prepare(`
        SELECT p.*, c.name AS category_name, c.slug AS category_slug
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `)
      .get(pid) as Record<string, unknown>;

    res.status(201).json({ product: mapProductRow(created) });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Create product error:', err);
    res.status(500).json({ error: 'Failed to create product.' });
  }
});

apiRouter.put('/admin/products/:id', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id) as
    | Record<string, unknown>
    | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const b = req.body ?? {};
  const sku = typeof b.sku === 'string' ? b.sku.trim().toUpperCase() : String(existing.sku);
  const name = typeof b.name === 'string' ? b.name.trim() : String(existing.name);
  const categoryId = b.categoryId !== undefined ? Number(b.categoryId) : Number(existing.category_id);
  const priceCents = b.priceCents !== undefined ? Number(b.priceCents) : Number(existing.price_cents);
  const compareAtCents =
    b.compareAtCents === null || b.compareAtCents === ''
      ? null
      : b.compareAtCents !== undefined
        ? Number(b.compareAtCents)
        : existing.compare_at_cents !== null
          ? Number(existing.compare_at_cents)
          : null;
  const stock = b.stock !== undefined ? Number(b.stock) : Number(existing.stock);
  const lowStockThreshold =
    b.lowStockThreshold !== undefined ? Number(b.lowStockThreshold) : Number(existing.low_stock_threshold);
  const status = VALID_PRODUCT_STATUSES.includes(b.status)
    ? (b.status as ProductStatus)
    : (String(existing.status) as ProductStatus);
  const featured = b.featured !== undefined ? (b.featured ? 1 : 0) : Number(existing.featured);
  const shortDescription =
    typeof b.shortDescription === 'string' ? b.shortDescription.trim() : String(existing.short_description);
  const description = typeof b.description === 'string' ? b.description.trim() : String(existing.description);
  const dimensions = typeof b.dimensions === 'string' ? b.dimensions.trim() : String(existing.dimensions);
  const materials = typeof b.materials === 'string' ? b.materials.trim() : String(existing.materials);
  const imageUrl =
    b.imageUrl !== undefined
      ? typeof b.imageUrl === 'string' && b.imageUrl.trim()
        ? b.imageUrl.trim()
        : null
      : existing.image_url
        ? String(existing.image_url)
        : null;
  const svgMotif = VALID_SVG_MOTIFS.includes(b.svgMotif)
    ? (b.svgMotif as SvgMotif)
    : (String(existing.svg_motif) as SvgMotif);
  const variantsJson = Array.isArray(b.variants) ? JSON.stringify(b.variants) : String(existing.variants_json);

  if (!sku || !name || !Number.isInteger(priceCents) || priceCents < 0 || !Number.isInteger(stock) || stock < 0) {
    res.status(400).json({ error: 'Invalid product fields provided.' });
    return;
  }
  if (!isSafeImageUrl(imageUrl)) {
    res.status(400).json({ error: 'Image URL must use http(s) or local asset path.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const dupSku = db.prepare('SELECT id FROM products WHERE UPPER(sku) = ? AND id != ?').get(sku, id);
    if (dupSku) {
      db.exec('ROLLBACK');
      res.status(409).json({ error: `SKU "${sku}" is already used by another product.` });
      return;
    }

    const prevStock = Number(existing.stock);
    const delta = stock - prevStock;

    db.prepare(`
      UPDATE products SET
        sku = ?, name = ?, category_id = ?, price_cents = ?, compare_at_cents = ?,
        stock = ?, low_stock_threshold = ?, status = ?, featured = ?,
        short_description = ?, description = ?, dimensions = ?, materials = ?,
        image_url = ?, svg_motif = ?, variants_json = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      sku,
      name,
      categoryId,
      priceCents,
      compareAtCents,
      stock,
      lowStockThreshold,
      status,
      featured,
      shortDescription,
      description,
      dimensions,
      materials,
      imageUrl,
      svgMotif,
      variantsJson,
      id,
    );

    if (delta !== 0) {
      db.prepare(`
        INSERT INTO inventory_logs (product_id, delta, previous_stock, new_stock, reason, actor_email)
        VALUES (?, ?, ?, ?, 'Product Catalog Update', ?)
      `).run(id, delta, prevStock, stock, req.user!.email);
    }

    db.exec('COMMIT');

    const updated = db
      .prepare(`
        SELECT p.*, c.name AS category_name, c.slug AS category_slug
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `)
      .get(id) as Record<string, unknown>;

    res.json({ product: mapProductRow(updated) });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Update product error:', err);
    res.status(500).json({ error: 'Failed to update product.' });
  }
});

apiRouter.patch('/admin/products/:id/stock', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { stock, delta, reason } = req.body ?? {};
  const cleanReason =
    typeof reason === 'string' && reason.trim() ? reason.trim().slice(0, 120) : 'Manual Stock Adjustment';

  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db.prepare('SELECT stock FROM products WHERE id = ?').get(id) as
      | { stock: number }
      | undefined;
    if (!existing) {
      db.exec('ROLLBACK');
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const prevStock = Number(existing.stock);
    let nextStock = prevStock;

    if (typeof stock === 'number' && Number.isInteger(stock)) {
      nextStock = stock;
    } else if (typeof delta === 'number' && Number.isInteger(delta)) {
      nextStock = prevStock + delta;
    } else {
      db.exec('ROLLBACK');
      res.status(400).json({ error: 'Provide either an integer stock target or delta.' });
      return;
    }

    if (nextStock < 0) {
      db.exec('ROLLBACK');
      res.status(400).json({ error: 'Stock level cannot drop below zero.' });
      return;
    }

    const actualDelta = nextStock - prevStock;
    db.prepare("UPDATE products SET stock = ?, updated_at = datetime('now') WHERE id = ?").run(
      nextStock,
      id,
    );

    if (actualDelta !== 0) {
      db.prepare(`
        INSERT INTO inventory_logs (product_id, delta, previous_stock, new_stock, reason, actor_email)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(id, actualDelta, prevStock, nextStock, cleanReason, req.user!.email);
    }

    db.exec('COMMIT');

    const updated = db
      .prepare(`
        SELECT p.*, c.name AS category_name, c.slug AS category_slug
        FROM products p
        JOIN categories c ON c.id = p.category_id
        WHERE p.id = ?
      `)
      .get(id) as Record<string, unknown>;

    res.json({ product: mapProductRow(updated) });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Stock adjustment error:', err);
    res.status(500).json({ error: 'Failed to update stock.' });
  }
});

apiRouter.delete('/admin/products/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid product ID.' });
    return;
  }

  const linkedOrder = db.prepare('SELECT id FROM order_items WHERE product_id = ? LIMIT 1').get(id);
  if (linkedOrder) {
    // Archive product rather than breaking historical order receipts
    db.prepare("UPDATE products SET status = 'archived', updated_at = datetime('now') WHERE id = ?").run(id);
    res.json({
      deleted: false,
      archived: true,
      message: 'Product has historical order references and was archived cleanly.',
    });
    return;
  }

  const result = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }
  res.json({ deleted: true, archived: false });
});

// Category management
apiRouter.post('/admin/categories', requireAuth, requireAdmin, (req, res) => {
  const { name, description, sortOrder } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanDesc = typeof description === 'string' ? description.trim() : '';
  const cleanOrder = Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0;

  if (cleanName.length < 2 || cleanName.length > 60) {
    res.status(400).json({ error: 'Category name must be between 2 and 60 characters.' });
    return;
  }

  const slug = slugify(cleanName);
  const existing = db.prepare('SELECT id FROM categories WHERE slug = ? OR LOWER(name) = LOWER(?)').get(slug, cleanName);
  if (existing) {
    res.status(409).json({ error: 'A category with that name already exists.' });
    return;
  }

  const result = db
    .prepare('INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)')
    .run(cleanName, slug, cleanDesc, cleanOrder);

  const row = db.prepare('SELECT * FROM categories WHERE id = ?').get(Number(result.lastInsertRowid)) as Record<
    string,
    unknown
  >;
  res.status(201).json({ category: mapCategoryRow({ ...row, product_count: 0 }) });
});

apiRouter.put('/admin/categories/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const { name, description, sortOrder } = req.body ?? {};
  const cleanName = typeof name === 'string' ? name.trim() : '';
  const cleanDesc = typeof description === 'string' ? description.trim() : '';
  const cleanOrder = Number.isInteger(Number(sortOrder)) ? Number(sortOrder) : 0;

  if (!Number.isInteger(id) || id <= 0 || cleanName.length < 2) {
    res.status(400).json({ error: 'Valid category ID and name are required.' });
    return;
  }

  const slug = slugify(cleanName);
  const dup = db
    .prepare('SELECT id FROM categories WHERE (slug = ? OR LOWER(name) = LOWER(?)) AND id != ?')
    .get(slug, cleanName, id);
  if (dup) {
    res.status(409).json({ error: 'Another category already uses this name.' });
    return;
  }

  const result = db
    .prepare('UPDATE categories SET name = ?, slug = ?, description = ?, sort_order = ? WHERE id = ?')
    .run(cleanName, slug, cleanDesc, cleanOrder, id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }

  const row = db
    .prepare(`
      SELECT c.*, COUNT(CASE WHEN p.status = 'active' THEN 1 END) AS product_count
      FROM categories c
      LEFT JOIN products p ON p.category_id = c.id
      WHERE c.id = ?
      GROUP BY c.id
    `)
    .get(id) as Record<string, unknown>;
  res.json({ category: mapCategoryRow(row) });
});

apiRouter.delete('/admin/categories/:id', requireAuth, requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id <= 0) {
    res.status(400).json({ error: 'Invalid category ID.' });
    return;
  }

  const linked = db.prepare('SELECT COUNT(*) AS cnt FROM products WHERE category_id = ?').get(id) as {
    cnt: number;
  };
  if (Number(linked.cnt) > 0) {
    res.status(409).json({
      error: `Cannot delete category with ${linked.cnt} assigned product(s). Reassign them first.`,
    });
    return;
  }

  const result = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  if (Number(result.changes) === 0) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  res.json({ deleted: true });
});

// Admin Order Management & Fulfillment
apiRouter.get('/admin/orders', requireAuth, requireAdmin, (req, res) => {
  const status = typeof req.query.status === 'string' ? req.query.status.trim() : 'all';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const conditions: string[] = [];
  const params: Array<string> = [];

  if (status !== 'all' && VALID_FULFILLMENT_STATUSES.includes(status as FulfillmentStatus)) {
    conditions.push('fulfillment_status = ?');
    params.push(status);
  }
  if (search) {
    conditions.push(
      '(LOWER(order_number) LIKE ? OR LOWER(customer_name) LIKE ? OR LOWER(customer_email) LIKE ?)',
    );
    const pattern = `%${search}%`;
    params.push(pattern, pattern, pattern);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const rows = db
    .prepare(`SELECT * FROM orders ${whereClause} ORDER BY created_at DESC, id DESC`)
    .all(...params) as Array<Record<string, unknown>>;

  res.json({ orders: hydrateOrders(rows) });
});

apiRouter.patch('/admin/orders/:id/status', requireAuth, requireAdmin, (req: AuthenticatedRequest, res) => {
  const id = Number(req.params.id);
  const { status } = req.body ?? {};
  if (!Number.isInteger(id) || id <= 0 || !VALID_FULFILLMENT_STATUSES.includes(status)) {
    res.status(400).json({ error: 'Valid order ID and fulfillment status are required.' });
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const existing = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!existing) {
      db.exec('ROLLBACK');
      res.status(404).json({ error: 'Order not found.' });
      return;
    }

    const previousStatus = String(existing.fulfillment_status) as FulfillmentStatus;
    db.prepare("UPDATE orders SET fulfillment_status = ?, updated_at = datetime('now') WHERE id = ?").run(
      status,
      id,
    );

    // If transitioning into cancelled for the first time, restock items atomically
    if (status === 'cancelled' && previousStatus !== 'cancelled') {
      const items = db
        .prepare('SELECT product_id, quantity FROM order_items WHERE order_id = ?')
        .all(id) as Array<{ product_id: number; quantity: number }>;

      const getStock = db.prepare('SELECT stock FROM products WHERE id = ?');
      const setStock = db.prepare("UPDATE products SET stock = ?, updated_at = datetime('now') WHERE id = ?");
      const logInv = db.prepare(`
        INSERT INTO inventory_logs (product_id, delta, previous_stock, new_stock, reason, actor_email)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      for (const item of items) {
        const prod = getStock.get(item.product_id) as { stock: number } | undefined;
        if (!prod) continue;
        const prev = Number(prod.stock);
        const next = prev + Number(item.quantity);
        setStock.run(next, item.product_id);
        logInv.run(
          item.product_id,
          Number(item.quantity),
          prev,
          next,
          `Order ${String(existing.order_number)} cancelled (restock)`,
          req.user!.email,
        );
      }
    }

    db.exec('COMMIT');

    const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id) as Record<string, unknown>;
    const [order] = hydrateOrders([updated]);
    res.json({ order });
  } catch (err) {
    db.exec('ROLLBACK');
    console.error('Update order status error:', err);
    res.status(500).json({ error: 'Failed to update order status.' });
  }
});

apiRouter.get('/admin/inventory-logs', requireAuth, requireAdmin, (_req, res) => {
  const rows = db
    .prepare(`
      SELECT l.*, p.name AS product_name, p.sku AS product_sku
      FROM inventory_logs l
      JOIN products p ON p.id = l.product_id
      ORDER BY l.created_at DESC, l.id DESC
      LIMIT 100
    `)
    .all() as Array<Record<string, unknown>>;

  res.json({ logs: rows.map(mapInventoryLogRow) });
});
