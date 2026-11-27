import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  Category,
  FulfillmentStatus,
  InventoryLog,
  Order,
  OrderItem,
  Product,
  ProductStatus,
  ProductVariant,
  SvgMotif,
} from '../shared/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, 'seraphim.db');

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK (role IN ('customer', 'admin')) DEFAULT 'customer',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS categories (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sku TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    category_id INTEGER NOT NULL REFERENCES categories(id) ON DELETE RESTRICT,
    price_cents INTEGER NOT NULL CHECK (price_cents >= 0),
    compare_at_cents INTEGER CHECK (compare_at_cents IS NULL OR compare_at_cents >= 0),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),
    status TEXT NOT NULL CHECK (status IN ('active', 'draft', 'archived')) DEFAULT 'active',
    featured INTEGER NOT NULL DEFAULT 0,
    short_description TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    dimensions TEXT NOT NULL DEFAULT '',
    materials TEXT NOT NULL DEFAULT '',
    image_url TEXT,
    svg_motif TEXT NOT NULL DEFAULT 'monolith',
    variants_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS wishlists (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    PRIMARY KEY (user_id, product_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    customer_name TEXT NOT NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL DEFAULT '',
    shipping_address TEXT NOT NULL,
    shipping_city TEXT NOT NULL,
    shipping_postal TEXT NOT NULL,
    shipping_country TEXT NOT NULL,
    shipping_method TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    payment_last4 TEXT,
    subtotal_cents INTEGER NOT NULL,
    shipping_cents INTEGER NOT NULL,
    tax_cents INTEGER NOT NULL,
    total_cents INTEGER NOT NULL,
    fulfillment_status TEXT NOT NULL CHECK (fulfillment_status IN ('pending', 'processing', 'packed', 'shipped', 'delivered', 'cancelled')) DEFAULT 'pending',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
    product_name TEXT NOT NULL,
    product_sku TEXT NOT NULL,
    variant_label TEXT NOT NULL DEFAULT 'Standard',
    unit_price_cents INTEGER NOT NULL,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    line_total_cents INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS inventory_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    delta INTEGER NOT NULL,
    previous_stock INTEGER NOT NULL,
    new_stock INTEGER NOT NULL,
    reason TEXT NOT NULL,
    actor_email TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

export function mapCategoryRow(row: Record<string, unknown>): Category {
  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description ?? ''),
    sortOrder: Number(row.sort_order ?? 0),
    productCount: row.product_count !== undefined ? Number(row.product_count) : undefined,
  };
}

export function mapProductRow(row: Record<string, unknown>): Product {
  let variants: ProductVariant[] = [];
  try {
    const parsed = JSON.parse(String(row.variants_json ?? '[]'));
    if (Array.isArray(parsed)) {
      variants = parsed;
    }
  } catch {
    variants = [];
  }

  return {
    id: Number(row.id),
    sku: String(row.sku),
    name: String(row.name),
    slug: String(row.slug),
    categoryId: Number(row.category_id),
    categoryName: String(row.category_name ?? ''),
    categorySlug: String(row.category_slug ?? ''),
    priceCents: Number(row.price_cents),
    compareAtCents: row.compare_at_cents !== null && row.compare_at_cents !== undefined ? Number(row.compare_at_cents) : null,
    stock: Number(row.stock),
    lowStockThreshold: Number(row.low_stock_threshold),
    status: String(row.status) as ProductStatus,
    featured: Number(row.featured) === 1,
    shortDescription: String(row.short_description ?? ''),
    description: String(row.description ?? ''),
    dimensions: String(row.dimensions ?? ''),
    materials: String(row.materials ?? ''),
    imageUrl: row.image_url ? String(row.image_url) : null,
    svgMotif: String(row.svg_motif ?? 'monolith') as SvgMotif,
    variants,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapOrderRow(
  row: Record<string, unknown>,
  items: OrderItem[],
): Order {
  return {
    id: Number(row.id),
    orderNumber: String(row.order_number),
    userId: row.user_id !== null && row.user_id !== undefined ? Number(row.user_id) : null,
    customerName: String(row.customer_name),
    customerEmail: String(row.customer_email),
    customerPhone: String(row.customer_phone ?? ''),
    shippingAddress: String(row.shipping_address),
    shippingCity: String(row.shipping_city),
    shippingPostal: String(row.shipping_postal),
    shippingCountry: String(row.shipping_country),
    shippingMethod: String(row.shipping_method),
    paymentMethod: String(row.payment_method),
    paymentLast4: row.payment_last4 ? String(row.payment_last4) : null,
    subtotalCents: Number(row.subtotal_cents),
    shippingCents: Number(row.shipping_cents),
    taxCents: Number(row.tax_cents),
    totalCents: Number(row.total_cents),
    fulfillmentStatus: String(row.fulfillment_status) as FulfillmentStatus,
    notes: String(row.notes ?? ''),
    items,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export function mapOrderItemRow(row: Record<string, unknown>): OrderItem {
  return {
    id: Number(row.id),
    orderId: Number(row.order_id),
    productId: Number(row.product_id),
    productName: String(row.product_name),
    productSku: String(row.product_sku),
    variantLabel: String(row.variant_label),
    unitPriceCents: Number(row.unit_price_cents),
    quantity: Number(row.quantity),
    lineTotalCents: Number(row.line_total_cents),
  };
}

export function mapInventoryLogRow(row: Record<string, unknown>): InventoryLog {
  return {
    id: Number(row.id),
    productId: Number(row.product_id),
    productName: String(row.product_name ?? ''),
    productSku: String(row.product_sku ?? ''),
    delta: Number(row.delta),
    previousStock: Number(row.previous_stock),
    newStock: Number(row.new_stock),
    reason: String(row.reason),
    actorEmail: String(row.actor_email),
    createdAt: String(row.created_at),
  };
}

function seedDatabase(): void {
  const categoryCountRow = db.prepare('SELECT COUNT(*) AS cnt FROM categories').get() as { cnt: number };
  if (Number(categoryCountRow.cnt) > 0) {
    return;
  }

  db.exec('BEGIN IMMEDIATE');
  try {
    const categoriesSeed = [
      {
        name: 'Lighting',
        slug: 'lighting',
        description: 'Carved alabaster, brushed bronze, and warm architectural luminaires.',
        sortOrder: 1,
      },
      {
        name: 'Ceramics',
        slug: 'ceramics',
        description: 'Wheel-thrown stoneware vessels, fluted amphorae, and raw clay forms.',
        sortOrder: 2,
      },
      {
        name: 'Acoustics',
        slug: 'acoustics',
        description: 'Precision milled aluminum and walnut desktop audio instruments.',
        sortOrder: 3,
      },
      {
        name: 'Timepieces',
        slug: 'timepieces',
        description: 'Architectural desk chronometers crafted in anodized steel and brass.',
        sortOrder: 4,
      },
      {
        name: 'Apothecary',
        slug: 'apothecary',
        description: 'Botanical interior elixirs, amber glass vessels, and solid stone trays.',
        sortOrder: 5,
      },
    ];

    const insertCategory = db.prepare(
      'INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)',
    );
    const catIds = new Map<string, number>();
    for (const c of categoriesSeed) {
      const res = insertCategory.run(c.name, c.slug, c.description, c.sortOrder);
      catIds.set(c.slug, Number(res.lastInsertRowid));
    }

    const productsSeed = [
      {
        sku: 'SRP-LGT-001',
        name: 'Monolith Alabaster Table Lamp',
        slug: 'monolith-alabaster-table-lamp',
        categorySlug: 'lighting',
        priceCents: 68000,
        compareAtCents: 76000,
        stock: 14,
        lowStockThreshold: 4,
        featured: 1,
        shortDescription: 'Hand-turned Spanish alabaster diffuser resting on a weighted brushed bronze cylinder.',
        description:
          'Carved from solid translucent Aragon alabaster, the Monolith Table Lamp emits a warm, glare-free ambient glow through natural mineral veining. Fitted with a tactile solid brass toggle switch and braided linen cord.',
        dimensions: '140 mm Ø × 340 mm H',
        materials: 'Spanish Alabaster, Brushed Bronze, Braided Linen Cord',
        imageUrl: '/src/assets/images/product_monolith_lamp_1795810950312.jpg',
        svgMotif: 'monolith',
        variants: [
          { label: 'Brushed Bronze', skuSuffix: 'BZ', swatchHex: '#8C7355' },
          { label: 'Dark Patina', skuSuffix: 'DP', swatchHex: '#2C2A29' },
        ],
      },
      {
        sku: 'SRP-CER-002',
        name: 'Kuro Fluted Stoneware Vessel',
        slug: 'kuro-fluted-stoneware-vessel',
        categorySlug: 'ceramics',
        priceCents: 32000,
        compareAtCents: null,
        stock: 9,
        lowStockThreshold: 3,
        featured: 1,
        shortDescription: 'Hand-carved vertical fluting in matte manganese-iron black stoneware.',
        description:
          'Thrown on a slow wheel and hand-fluted while leather-hard, the Kuro Vessel is fired at 1,260°C for a dense, water-tight mineral finish with subtle tactile grain.',
        dimensions: '215 mm Ø × 260 mm H',
        materials: 'High-Fire Iron Stoneware, Matte Mineral Slip',
        imageUrl: '/src/assets/images/product_vessel_ceramic_1795810950622.jpg',
        svgMotif: 'carafe',
        variants: [
          { label: 'Obsidian Clay', skuSuffix: 'OB', swatchHex: '#262523' },
          { label: 'Raw Ash', skuSuffix: 'RA', swatchHex: '#9D968B' },
        ],
      },
      {
        sku: 'SRP-ACS-003',
        name: 'Atelier AC-1 Desktop Monitor',
        slug: 'atelier-ac1-desktop-monitor',
        categorySlug: 'acoustics',
        priceCents: 94000,
        compareAtCents: null,
        stock: 6,
        lowStockThreshold: 3,
        featured: 1,
        shortDescription: 'CNC-milled anodized aluminum enclosure paired with oiled American walnut.',
        description:
          'Engineered for near-field studio listening, the AC-1 combines a custom 4-inch Kevlar woofer, silk-dome tweeter, Class-AB amplification, lossless optical input, and a weighted solid aluminum rotary attenuator.',
        dimensions: '220 mm W × 165 mm H × 175 mm D',
        materials: '6061 Anodized Aluminum, American Black Walnut',
        imageUrl: '/src/assets/images/product_acoustic_speaker_1795810951018.jpg',
        svgMotif: 'turntable',
        variants: [
          { label: 'Silver / Walnut', skuSuffix: 'SW', swatchHex: '#C5C3BD' },
          { label: 'Slate / Oak', skuSuffix: 'SO', swatchHex: '#4B4E53' },
        ],
      },
      {
        sku: 'SRP-TMP-004',
        name: 'Aethel No. 4 Architectural Clock',
        slug: 'aethel-no4-architectural-clock',
        categorySlug: 'timepieces',
        priceCents: 46000,
        compareAtCents: null,
        stock: 3,
        lowStockThreshold: 4,
        featured: 1,
        shortDescription: 'Silent sweep Swiss quartz movement housed in bead-blasted steel and raw brass.',
        description:
          'Mounted on an architectural solid brass plinth, the Aethel No. 4 pairs a matte obsidian bezel with an ivory ceramic dial and diamond-cut brass hands.',
        dimensions: '132 mm W × 155 mm H × 58 mm D',
        materials: 'Bead-Blasted Steel, Unlacquered Brass, Mineral Glass',
        imageUrl: '/src/assets/images/product_chronograph_clock_1795810950675.jpg',
        svgMotif: 'monolith',
        variants: [
          { label: 'Obsidian & Brass', skuSuffix: 'OB', swatchHex: '#1F1F1E' },
          { label: 'Brushed Steel', skuSuffix: 'BS', swatchHex: '#9FA2A6' },
        ],
      },
      {
        sku: 'SRP-APT-005',
        name: 'Amber & Sandalwood Room Elixir',
        slug: 'amber-sandalwood-room-elixir',
        categorySlug: 'apothecary',
        priceCents: 14500,
        compareAtCents: null,
        stock: 28,
        lowStockThreshold: 6,
        featured: 1,
        shortDescription: 'Cold-pressed cedarwood, smoked amber, and Mysore sandalwood in UV-protective glass.',
        description:
          'Small-batch botanical oil diffuser formulated with pure essential resins and zero synthetic carriers. Includes eight high-absorption Japanese charcoal reeds.',
        dimensions: '200 ml · 70 mm Ø × 250 mm H (with reeds)',
        materials: 'Amber Apothecary Glass, Charcoal Reeds, Essential Oils',
        imageUrl: '/src/assets/images/product_botanical_elixir_1795810950852.jpg',
        svgMotif: 'incense',
        variants: [
          { label: '200 ml Decanter', skuSuffix: '200', swatchHex: '#7B481F' },
          { label: '500 ml Atelier Refill', skuSuffix: '500', swatchHex: '#4E2E14' },
        ],
      },
      {
        sku: 'SRP-LGT-006',
        name: 'Cantilever Brass Wall Sconce',
        slug: 'cantilever-brass-wall-sconce',
        categorySlug: 'lighting',
        priceCents: 52000,
        compareAtCents: null,
        stock: 11,
        lowStockThreshold: 3,
        featured: 1,
        shortDescription: 'Articulated solid brass arm with spun linen-white reflector dome.',
        description:
          'Designed for architectural reading alcoves and gallery hallways, featuring a 180-degree swiveling knuckle and warm 2700K dimmable LED module.',
        dimensions: '280 mm Projection × 210 mm H',
        materials: 'Unlacquered Solid Brass, Powder-Coated Aluminum',
        imageUrl: null,
        svgMotif: 'sconce',
        variants: [
          { label: 'Raw Brass', skuSuffix: 'RB', swatchHex: '#B69553' },
          { label: 'Matte Chalk', skuSuffix: 'MC', swatchHex: '#E5E1D8' },
        ],
      },
      {
        sku: 'SRP-CER-007',
        name: 'Travertine & Clay Pour-Over Carafe',
        slug: 'travertine-clay-pour-over-carafe',
        categorySlug: 'ceramics',
        priceCents: 18500,
        compareAtCents: 21000,
        stock: 18,
        lowStockThreshold: 5,
        featured: 0,
        shortDescription: 'Double-walled speckled clay thermal carafe with hand-carved wooden collar.',
        description:
          'Balanced for slow morning pour-over rituals. The unglazed exterior preserves natural mineral warmth while the glazed interior cleans effortlessly.',
        dimensions: '115 mm Ø × 195 mm H · 650 ml',
        materials: 'Speckled Buff Stoneware, Smoked White Oak',
        imageUrl: null,
        svgMotif: 'carafe',
        variants: [
          { label: 'Speckled Sand', skuSuffix: 'SS', swatchHex: '#D5CBB8' },
          { label: 'Basalt Grey', skuSuffix: 'BG', swatchHex: '#5A5854' },
        ],
      },
      {
        sku: 'SRP-APT-008',
        name: 'Honed Travertine Valet Tray',
        slug: 'honed-travertine-valet-tray',
        categorySlug: 'apothecary',
        priceCents: 21000,
        compareAtCents: null,
        stock: 2,
        lowStockThreshold: 4,
        featured: 0,
        shortDescription: 'CNC-routed Roman travertine plinth with subtle cork-lined underside.',
        description:
          'Cut from open-pore Italian silver travertine, finished with a satin matte stone sealer to resist oils and moisture while showcasing geological strata.',
        dimensions: '300 mm L × 180 mm W × 24 mm H',
        materials: 'Honed Roman Travertine, Natural Cork Base',
        imageUrl: null,
        svgMotif: 'tray',
        variants: [
          { label: 'Warm Limestone', skuSuffix: 'WL', swatchHex: '#D8CFC2' },
          { label: 'Silver Travertine', skuSuffix: 'ST', swatchHex: '#A7A39C' },
        ],
      },
      {
        sku: 'SRP-ACS-009',
        name: 'Linear Precision Turntable Mat & Weight',
        slug: 'linear-precision-turntable-weight',
        categorySlug: 'acoustics',
        priceCents: 27500,
        compareAtCents: null,
        stock: 15,
        lowStockThreshold: 4,
        featured: 0,
        shortDescription: 'Machined 480g stainless steel record stabilizer with anti-static cork mat.',
        description:
          'Reduces vinyl resonance and stabilizes platter speed. Knurled perimeter grip enables effortless single-handed placement during listening sessions.',
        dimensions: '78 mm Ø × 36 mm H · 480 g',
        materials: '316L Stainless Steel, Portuguese High-Density Cork',
        imageUrl: null,
        svgMotif: 'turntable',
        variants: [
          { label: 'Bead-Blasted Steel', skuSuffix: 'SS', swatchHex: '#9C9FA4' },
          { label: 'PVD Obsidian', skuSuffix: 'PO', swatchHex: '#252628' },
        ],
      },
      {
        sku: 'SRP-APT-010',
        name: 'Bronze Censer & Hinoki Cones',
        slug: 'bronze-censer-hinoki-cones',
        categorySlug: 'apothecary',
        priceCents: 16000,
        compareAtCents: null,
        stock: 0,
        lowStockThreshold: 4,
        featured: 0,
        shortDescription: 'Sand-cast architectural bronze incense burner with 36 Japanese cypress cones.',
        description:
          'Heavy sand-cast bronze dish with a removable perforated ash plate. Develops a rich natural patina over years of quiet daily use.',
        dimensions: '110 mm Ø × 42 mm H',
        materials: 'Sand-Cast Phosphor Bronze, Hinoki Wood Incense',
        imageUrl: null,
        svgMotif: 'incense',
        variants: [
          { label: 'Aged Bronze', skuSuffix: 'AB', swatchHex: '#6F5841' },
        ],
      },
    ];

    const insertProduct = db.prepare(`
      INSERT INTO products (
        sku, name, slug, category_id, price_cents, compare_at_cents, stock,
        low_stock_threshold, status, featured, short_description, description,
        dimensions, materials, image_url, svg_motif, variants_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertLog = db.prepare(`
      INSERT INTO inventory_logs (product_id, delta, previous_stock, new_stock, reason, actor_email)
      VALUES (?, ?, 0, ?, 'Initial Catalog Allocation', 'system@seraphim.atelier')
    `);

    const prodMap = new Map<string, { id: number; name: string; sku: string; priceCents: number }>();

    for (const p of productsSeed) {
      const catId = catIds.get(p.categorySlug);
      if (!catId) continue;
      const res = insertProduct.run(
        p.sku,
        p.name,
        p.slug,
        catId,
        p.priceCents,
        p.compareAtCents,
        p.stock,
        p.lowStockThreshold,
        p.featured,
        p.shortDescription,
        p.description,
        p.dimensions,
        p.materials,
        p.imageUrl,
        p.svgMotif,
        JSON.stringify(p.variants),
      );
      const pid = Number(res.lastInsertRowid);
      prodMap.set(p.sku, { id: pid, name: p.name, sku: p.sku, priceCents: p.priceCents });
      insertLog.run(pid, p.stock, p.stock);
    }

    // Seed 3 historical atelier orders so Admin Overview & Fulfillment queues have real data
    const sampleOrders = [
      {
        orderNumber: 'SRP-1041',
        customerName: 'Clara Lindqvist',
        customerEmail: 'clara@atelier-nord.example',
        customerPhone: '+1 (415) 555-0182',
        shippingAddress: '482 Octavia Street, Suite 3B',
        shippingCity: 'San Francisco',
        shippingPostal: '94102',
        shippingCountry: 'United States',
        shippingMethod: 'Express Architectural Courier',
        paymentMethod: 'Card',
        paymentLast4: '4242',
        status: 'delivered',
        daysAgo: 5,
        items: [
          { sku: 'SRP-LGT-001', variant: 'Brushed Bronze', qty: 1 },
          { sku: 'SRP-APT-005', variant: '200 ml Decanter', qty: 2 },
        ],
      },
      {
        orderNumber: 'SRP-1042',
        customerName: 'Julian Vance',
        customerEmail: 'j.vance@meridian-arch.example',
        customerPhone: '+1 (212) 555-0149',
        shippingAddress: '94 Mercer Street, Floor 4',
        shippingCity: 'New York',
        shippingPostal: '10012',
        shippingCountry: 'United States',
        shippingMethod: 'Standard Ground',
        paymentMethod: 'Card',
        paymentLast4: '8819',
        status: 'shipped',
        daysAgo: 2,
        items: [
          { sku: 'SRP-ACS-003', variant: 'Silver / Walnut', qty: 1 },
          { sku: 'SRP-CER-002', variant: 'Obsidian Clay', qty: 1 },
        ],
      },
      {
        orderNumber: 'SRP-1043',
        customerName: 'Elena Rostova',
        customerEmail: 'elena@rostova-studio.example',
        customerPhone: '+1 (310) 555-0197',
        shippingAddress: '1120 Abbot Kinney Blvd',
        shippingCity: 'Venice',
        shippingPostal: '90291',
        shippingCountry: 'United States',
        shippingMethod: 'Standard Ground',
        paymentMethod: 'Invoice / Bank Transfer',
        paymentLast4: null,
        status: 'processing',
        daysAgo: 0,
        items: [
          { sku: 'SRP-TMP-004', variant: 'Obsidian & Brass', qty: 1 },
          { sku: 'SRP-LGT-006', variant: 'Raw Brass', qty: 2 },
        ],
      },
    ];

    const insertOrder = db.prepare(`
      INSERT INTO orders (
        order_number, user_id, customer_name, customer_email, customer_phone,
        shipping_address, shipping_city, shipping_postal, shipping_country,
        shipping_method, payment_method, payment_last4,
        subtotal_cents, shipping_cents, tax_cents, total_cents,
        fulfillment_status, notes, created_at, updated_at
      ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', datetime('now', ?), datetime('now', ?))
    `);
    const insertOrderItem = db.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, product_sku, variant_label,
        unit_price_cents, quantity, line_total_cents
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    for (const o of sampleOrders) {
      let subtotal = 0;
      const lineItems: Array<{ prodId: number; name: string; sku: string; variant: string; unit: number; qty: number; total: number }> = [];
      for (const item of o.items) {
        const prod = prodMap.get(item.sku);
        if (!prod) continue;
        const lineTotal = prod.priceCents * item.qty;
        subtotal += lineTotal;
        lineItems.push({
          prodId: prod.id,
          name: prod.name,
          sku: prod.sku,
          variant: item.variant,
          unit: prod.priceCents,
          qty: item.qty,
          total: lineTotal,
        });
      }
      const shippingCents = o.shippingMethod.includes('Express') ? 4500 : subtotal >= 40000 ? 0 : 2500;
      const taxCents = Math.round(subtotal * 0.0825);
      const totalCents = subtotal + shippingCents + taxCents;
      const offsetExpr = o.daysAgo === 0 ? '-2 hours' : `-${o.daysAgo} days`;

      const orderRes = insertOrder.run(
        o.orderNumber,
        o.customerName,
        o.customerEmail,
        o.customerPhone,
        o.shippingAddress,
        o.shippingCity,
        o.shippingPostal,
        o.shippingCountry,
        o.shippingMethod,
        o.paymentMethod,
        o.paymentLast4,
        subtotal,
        shippingCents,
        taxCents,
        totalCents,
        o.status,
        offsetExpr,
        offsetExpr,
      );
      const orderId = Number(orderRes.lastInsertRowid);
      for (const li of lineItems) {
        insertOrderItem.run(orderId, li.prodId, li.name, li.sku, li.variant, li.unit, li.qty, li.total);
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

seedDatabase();
