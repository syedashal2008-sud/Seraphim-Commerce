import type {
  AdminAnalytics,
  Category,
  FulfillmentStatus,
  InventoryLog,
  Order,
  OrderItem,
  Product,
  ProductStatus,
  ProductVariant,
  SvgMotif,
  User,
} from '../shared/types.ts';

// Pure frontend in-memory session state (no backend API calls)
let currentUser: User | null = null;

export function setAuthToken(_token: string | null): void {
  // Frontend-only mode: no server bearer token required
}

export function getAuthToken(): string | null {
  return null;
}

export interface ProductPayload {
  sku: string;
  name: string;
  categoryId: number;
  priceCents: number;
  compareAtCents: number | null;
  stock: number;
  lowStockThreshold: number;
  status: ProductStatus;
  featured: boolean;
  shortDescription: string;
  description: string;
  dimensions: string;
  materials: string;
  imageUrl: string | null;
  svgMotif: SvgMotif;
  variants: ProductVariant[];
}

export interface OrderCheckoutPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingPostal: string;
  shippingCountry: string;
  shippingMethod: string;
  paymentMethod: string;
  paymentLast4: string | null;
  notes: string;
  items: Array<{
    productId: number;
    quantity: number;
    variantLabel: string;
  }>;
}

interface StoreState {
  categories: Category[];
  products: Product[];
  orders: Order[];
  logs: InventoryLog[];
  wishlistsByEmail: Record<string, number[]>;
  registeredCustomers: Array<{ id: number; name: string; email: string; createdAt: string }>;
  nextCategoryId: number;
  nextProductId: number;
  nextOrderId: number;
  nextOrderItemId: number;
  nextLogId: number;
  nextUserId: number;
}

const STORAGE_KEY = 'seraphim_frontend_store_v1';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'item'
  );
}

function createInitialStoreState(): StoreState {
  const now = new Date().toISOString();
  const categories: Category[] = [
    {
      id: 1,
      name: 'Lighting',
      slug: 'lighting',
      description: 'Carved alabaster, brushed bronze, and warm architectural luminaires.',
      sortOrder: 1,
    },
    {
      id: 2,
      name: 'Ceramics',
      slug: 'ceramics',
      description: 'Wheel-thrown stoneware vessels, fluted amphorae, and raw clay forms.',
      sortOrder: 2,
    },
    {
      id: 3,
      name: 'Acoustics',
      slug: 'acoustics',
      description: 'Precision milled aluminum and walnut desktop audio instruments.',
      sortOrder: 3,
    },
    {
      id: 4,
      name: 'Timepieces',
      slug: 'timepieces',
      description: 'Architectural desk chronometers crafted in anodized steel and brass.',
      sortOrder: 4,
    },
    {
      id: 5,
      name: 'Apothecary',
      slug: 'apothecary',
      description: 'Botanical interior elixirs, amber glass vessels, and solid stone trays.',
      sortOrder: 5,
    },
  ];

  const products: Product[] = [
    {
      id: 1,
      sku: 'SRP-LGT-001',
      name: 'Monolith Alabaster Table Lamp',
      slug: 'monolith-alabaster-table-lamp',
      categoryId: 1,
      categoryName: 'Lighting',
      categorySlug: 'lighting',
      priceCents: 68000,
      compareAtCents: 76000,
      stock: 14,
      lowStockThreshold: 4,
      status: 'active',
      featured: true,
      shortDescription:
        'Hand-turned Spanish alabaster diffuser resting on a weighted brushed bronze cylinder.',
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 2,
      sku: 'SRP-CER-002',
      name: 'Kuro Fluted Stoneware Vessel',
      slug: 'kuro-fluted-stoneware-vessel',
      categoryId: 2,
      categoryName: 'Ceramics',
      categorySlug: 'ceramics',
      priceCents: 32000,
      compareAtCents: null,
      stock: 9,
      lowStockThreshold: 3,
      status: 'active',
      featured: true,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 3,
      sku: 'SRP-ACS-003',
      name: 'Atelier AC-1 Desktop Monitor',
      slug: 'atelier-ac1-desktop-monitor',
      categoryId: 3,
      categoryName: 'Acoustics',
      categorySlug: 'acoustics',
      priceCents: 94000,
      compareAtCents: null,
      stock: 6,
      lowStockThreshold: 3,
      status: 'active',
      featured: true,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 4,
      sku: 'SRP-TMP-004',
      name: 'Aethel No. 4 Architectural Clock',
      slug: 'aethel-no4-architectural-clock',
      categoryId: 4,
      categoryName: 'Timepieces',
      categorySlug: 'timepieces',
      priceCents: 46000,
      compareAtCents: null,
      stock: 3,
      lowStockThreshold: 4,
      status: 'active',
      featured: true,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 5,
      sku: 'SRP-APT-005',
      name: 'Amber & Sandalwood Room Elixir',
      slug: 'amber-sandalwood-room-elixir',
      categoryId: 5,
      categoryName: 'Apothecary',
      categorySlug: 'apothecary',
      priceCents: 14500,
      compareAtCents: null,
      stock: 28,
      lowStockThreshold: 6,
      status: 'active',
      featured: true,
      shortDescription:
        'Cold-pressed cedarwood, smoked amber, and Mysore sandalwood in UV-protective glass.',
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 6,
      sku: 'SRP-LGT-006',
      name: 'Cantilever Brass Wall Sconce',
      slug: 'cantilever-brass-wall-sconce',
      categoryId: 1,
      categoryName: 'Lighting',
      categorySlug: 'lighting',
      priceCents: 52000,
      compareAtCents: null,
      stock: 11,
      lowStockThreshold: 3,
      status: 'active',
      featured: true,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 7,
      sku: 'SRP-CER-007',
      name: 'Travertine & Clay Pour-Over Carafe',
      slug: 'travertine-clay-pour-over-carafe',
      categoryId: 2,
      categoryName: 'Ceramics',
      categorySlug: 'ceramics',
      priceCents: 18500,
      compareAtCents: 21000,
      stock: 18,
      lowStockThreshold: 5,
      status: 'active',
      featured: false,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 8,
      sku: 'SRP-APT-008',
      name: 'Honed Travertine Valet Tray',
      slug: 'honed-travertine-valet-tray',
      categoryId: 5,
      categoryName: 'Apothecary',
      categorySlug: 'apothecary',
      priceCents: 21000,
      compareAtCents: null,
      stock: 2,
      lowStockThreshold: 4,
      status: 'active',
      featured: false,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 9,
      sku: 'SRP-ACS-009',
      name: 'Linear Precision Turntable Mat & Weight',
      slug: 'linear-precision-turntable-weight',
      categoryId: 3,
      categoryName: 'Acoustics',
      categorySlug: 'acoustics',
      priceCents: 27500,
      compareAtCents: null,
      stock: 15,
      lowStockThreshold: 4,
      status: 'active',
      featured: false,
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
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 10,
      sku: 'SRP-APT-010',
      name: 'Bronze Censer & Hinoki Cones',
      slug: 'bronze-censer-hinoki-cones',
      categoryId: 5,
      categoryName: 'Apothecary',
      categorySlug: 'apothecary',
      priceCents: 16000,
      compareAtCents: null,
      stock: 0,
      lowStockThreshold: 4,
      status: 'active',
      featured: false,
      shortDescription: 'Sand-cast architectural bronze incense burner with 36 Japanese cypress cones.',
      description:
        'Heavy sand-cast bronze dish with a removable perforated ash plate. Develops a rich natural patina over years of quiet daily use.',
      dimensions: '110 mm Ø × 42 mm H',
      materials: 'Sand-Cast Phosphor Bronze, Hinoki Wood Incense',
      imageUrl: null,
      svgMotif: 'incense',
      variants: [{ label: 'Aged Bronze', skuSuffix: 'AB', swatchHex: '#6F5841' }],
      createdAt: now,
      updatedAt: now,
    },
  ];

  const daysAgoIso = (days: number) => new Date(Date.now() - days * 86400_000).toISOString();

  const orders: Order[] = [
    {
      id: 1,
      orderNumber: 'SRP-1041',
      userId: null,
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
      subtotalCents: 97000,
      shippingCents: 4500,
      taxCents: 8003,
      totalCents: 109503,
      fulfillmentStatus: 'delivered',
      notes: '',
      items: [
        {
          id: 1,
          orderId: 1,
          productId: 1,
          productName: 'Monolith Alabaster Table Lamp',
          productSku: 'SRP-LGT-001',
          variantLabel: 'Brushed Bronze',
          unitPriceCents: 68000,
          quantity: 1,
          lineTotalCents: 68000,
        },
        {
          id: 2,
          orderId: 1,
          productId: 5,
          productName: 'Amber & Sandalwood Room Elixir',
          productSku: 'SRP-APT-005',
          variantLabel: '200 ml Decanter',
          unitPriceCents: 14500,
          quantity: 2,
          lineTotalCents: 29000,
        },
      ],
      createdAt: daysAgoIso(5),
      updatedAt: daysAgoIso(4),
    },
    {
      id: 2,
      orderNumber: 'SRP-1042',
      userId: null,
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
      subtotalCents: 126000,
      shippingCents: 0,
      taxCents: 10395,
      totalCents: 136395,
      fulfillmentStatus: 'shipped',
      notes: '',
      items: [
        {
          id: 3,
          orderId: 2,
          productId: 3,
          productName: 'Atelier AC-1 Desktop Monitor',
          productSku: 'SRP-ACS-003',
          variantLabel: 'Silver / Walnut',
          unitPriceCents: 94000,
          quantity: 1,
          lineTotalCents: 94000,
        },
        {
          id: 4,
          orderId: 2,
          productId: 2,
          productName: 'Kuro Fluted Stoneware Vessel',
          productSku: 'SRP-CER-002',
          variantLabel: 'Obsidian Clay',
          unitPriceCents: 32000,
          quantity: 1,
          lineTotalCents: 32000,
        },
      ],
      createdAt: daysAgoIso(2),
      updatedAt: daysAgoIso(1),
    },
    {
      id: 3,
      orderNumber: 'SRP-1043',
      userId: null,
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
      subtotalCents: 150000,
      shippingCents: 0,
      taxCents: 12375,
      totalCents: 162375,
      fulfillmentStatus: 'processing',
      notes: '',
      items: [
        {
          id: 5,
          orderId: 3,
          productId: 4,
          productName: 'Aethel No. 4 Architectural Clock',
          productSku: 'SRP-TMP-004',
          variantLabel: 'Obsidian & Brass',
          unitPriceCents: 46000,
          quantity: 1,
          lineTotalCents: 46000,
        },
        {
          id: 6,
          orderId: 3,
          productId: 6,
          productName: 'Cantilever Brass Wall Sconce',
          productSku: 'SRP-LGT-006',
          variantLabel: 'Raw Brass',
          unitPriceCents: 52000,
          quantity: 2,
          lineTotalCents: 104000,
        },
      ],
      createdAt: daysAgoIso(0),
      updatedAt: daysAgoIso(0),
    },
  ];

  const logs: InventoryLog[] = products.map((p, idx) => ({
    id: idx + 1,
    productId: p.id,
    productName: p.name,
    productSku: p.sku,
    delta: p.stock,
    previousStock: 0,
    newStock: p.stock,
    reason: 'Initial Catalog Allocation',
    actorEmail: 'studio@seraphim.atelier',
    createdAt: now,
  }));

  return {
    categories,
    products,
    orders,
    logs,
    wishlistsByEmail: {},
    registeredCustomers: [],
    nextCategoryId: 6,
    nextProductId: 11,
    nextOrderId: 4,
    nextOrderItemId: 7,
    nextLogId: products.length + 1,
    nextUserId: 1,
  };
}

function loadStore(): StoreState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StoreState;
      if (parsed && Array.isArray(parsed.products) && Array.isArray(parsed.categories)) {
        return parsed;
      }
    }
  } catch {
    // Ignore storage read errors
  }
  const initial = createInitialStoreState();
  saveStore(initial);
  return initial;
}

function saveStore(state: StoreState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function getCategoriesSync(): Category[] {
  const state = loadStore();
  return state.categories
    .slice()
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
    .map((c) => ({
      ...c,
      productCount: state.products.filter((p) => p.categoryId === c.id && p.status === 'active')
        .length,
    }));
}

export function getProductsSync(params?: {
  search?: string;
  category?: string;
  sort?: string;
  inStock?: boolean;
  includeInactive?: boolean;
}): Product[] {
  const state = loadStore();
  const search = params?.search?.trim().toLowerCase() ?? '';
  const category = params?.category?.trim().toLowerCase() ?? 'all';
  const sort = params?.sort ?? 'featured';
  const inStockOnly = Boolean(params?.inStock);
  const includeInactive = Boolean(params?.includeInactive);

  let list = state.products.filter((p) => {
    if (!includeInactive && p.status !== 'active') return false;
    if (category && category !== 'all' && p.categorySlug !== category) return false;
    if (inStockOnly && p.stock <= 0) return false;
    if (search) {
      const match =
        p.name.toLowerCase().includes(search) ||
        p.sku.toLowerCase().includes(search) ||
        p.shortDescription.toLowerCase().includes(search) ||
        p.materials.toLowerCase().includes(search) ||
        p.categoryName.toLowerCase().includes(search);
      if (!match) return false;
    }
    return true;
  });

  list = list.slice().sort((a, b) => {
    if (sort === 'price_asc') return a.priceCents - b.priceCents || a.id - b.id;
    if (sort === 'price_desc') return b.priceCents - a.priceCents || a.id - b.id;
    if (sort === 'newest') return b.id - a.id;
    if (sort === 'name_asc') return a.name.localeCompare(b.name);
    if (sort === 'stock_asc') return a.stock - b.stock || a.name.localeCompare(b.name);
    return Number(b.featured) - Number(a.featured) || a.id - b.id;
  });

  return list;
}

export const api = {
  getAdminStatus: async (): Promise<{ configured: boolean; usesEnvPasscode: boolean }> => ({
    configured: true,
    usesEnvPasscode: false,
  }),

  setupAdmin: async (payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ user: User; token: string }> => {
    const user: User = {
      id: 0,
      name: payload.name.trim() || 'admin',
      email: payload.email.trim().toLowerCase(),
      role: 'admin',
      createdAt: new Date().toISOString(),
    };
    currentUser = user;
    return { user, token: 'frontend-session' };
  },

  adminLogin: async (payload: {
    passcode?: string;
    email?: string;
    password?: string;
  }): Promise<{ user: User; token: string }> => {
    const cleanEmail = (payload.email || 'admin@seraphim.com').trim().toLowerCase();
    const user: User = {
      id: 0,
      name: 'admin',
      email: cleanEmail,
      role: 'admin',
      createdAt: new Date().toISOString(),
    };
    currentUser = user;
    return { user, token: 'frontend-session' };
  },

  register: async (payload: {
    name: string;
    email: string;
    password: string;
  }): Promise<{ user: User; token: string }> => {
    const state = loadStore();
    const cleanName = payload.name.trim();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (cleanName.length < 2) {
      throw new Error('Full name must be at least 2 characters.');
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      throw new Error('Please enter a valid email address.');
    }
    if (payload.password.length < 8) {
      throw new Error('Password must be at least 8 characters long.');
    }
    const exists = state.registeredCustomers.find((c) => c.email === cleanEmail);
    if (exists) {
      throw new Error('An account with this email already exists.');
    }
    const createdAt = new Date().toISOString();
    const id = state.nextUserId++;
    state.registeredCustomers.push({ id, name: cleanName, email: cleanEmail, createdAt });
    saveStore(state);
    const user: User = { id, name: cleanName, email: cleanEmail, role: 'customer', createdAt };
    currentUser = user;
    return { user, token: 'frontend-session' };
  },

  login: async (payload: {
    email: string;
    password: string;
  }): Promise<{ user: User; token: string }> => {
    const state = loadStore();
    const cleanEmail = payload.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail) || !payload.password) {
      throw new Error('Please enter a valid email and password.');
    }
    const existing = state.registeredCustomers.find((c) => c.email === cleanEmail);
    const nameFromEmail = cleanEmail.split('@')[0] || 'Client';
    const user: User = existing
      ? {
          id: existing.id,
          name: existing.name,
          email: existing.email,
          role: 'customer',
          createdAt: existing.createdAt,
        }
      : {
          id: state.nextUserId++,
          name: nameFromEmail.charAt(0).toUpperCase() + nameFromEmail.slice(1),
          email: cleanEmail,
          role: 'customer',
          createdAt: new Date().toISOString(),
        };
    if (!existing) {
      state.registeredCustomers.push({
        id: user.id,
        name: user.name,
        email: user.email,
        createdAt: user.createdAt,
      });
      saveStore(state);
    }
    currentUser = user;
    return { user, token: 'frontend-session' };
  },

  getCategories: async (): Promise<{ categories: Category[] }> => ({
    categories: getCategoriesSync(),
  }),

  getProducts: async (params?: {
    search?: string;
    category?: string;
    sort?: string;
    inStock?: boolean;
    includeInactive?: boolean;
  }): Promise<{ products: Product[] }> => ({
    products: getProductsSync(params),
  }),

  getWishlist: async (): Promise<{ productIds: number[]; products: Product[] }> => {
    if (!currentUser || currentUser.role === 'admin') {
      return { productIds: [], products: [] };
    }
    const state = loadStore();
    const ids = state.wishlistsByEmail[currentUser.email] ?? [];
    const products = state.products.filter((p) => ids.includes(p.id) && p.status === 'active');
    return { productIds: products.map((p) => p.id), products };
  },

  addToWishlist: async (productId: number): Promise<{ saved: boolean; productId: number }> => {
    if (currentUser?.role === 'admin') {
      throw new Error('Administrator accounts cannot save wishlist items.');
    }
    if (!currentUser) {
      return { saved: true, productId };
    }
    const state = loadStore();
    const list = state.wishlistsByEmail[currentUser.email] ?? [];
    if (!list.includes(productId)) {
      state.wishlistsByEmail[currentUser.email] = [...list, productId];
      saveStore(state);
    }
    return { saved: true, productId };
  },

  removeFromWishlist: async (productId: number): Promise<{ saved: boolean; productId: number }> => {
    if (currentUser?.role === 'admin') {
      throw new Error('Administrator accounts cannot modify wishlist items.');
    }
    if (!currentUser) {
      return { saved: false, productId };
    }
    const state = loadStore();
    const list = state.wishlistsByEmail[currentUser.email] ?? [];
    state.wishlistsByEmail[currentUser.email] = list.filter((id) => id !== productId);
    saveStore(state);
    return { saved: false, productId };
  },

  placeOrder: async (payload: OrderCheckoutPayload): Promise<{ order: Order }> => {
    if (currentUser?.role === 'admin') {
      throw new Error('Administrator accounts cannot place customer orders.');
    }

    const state = loadStore();
    const qtyByProduct = new Map<number, number>();
    for (const item of payload.items) {
      qtyByProduct.set(item.productId, (qtyByProduct.get(item.productId) ?? 0) + item.quantity);
    }

    for (const [pid, qty] of qtyByProduct.entries()) {
      const prod = state.products.find((p) => p.id === pid && p.status === 'active');
      if (!prod) {
        throw new Error(`Product #${pid} is no longer available.`);
      }
      if (prod.stock < qty) {
        throw new Error(`Insufficient stock for "${prod.name}". Only ${prod.stock} available.`);
      }
    }

    const orderId = state.nextOrderId++;
    const orderNumber = `SRP-${1040 + orderId}`;
    const now = new Date().toISOString();

    let subtotalCents = 0;
    const orderItems: OrderItem[] = payload.items.map((item) => {
      const prod = state.products.find((p) => p.id === item.productId)!;
      const lineTotalCents = prod.priceCents * item.quantity;
      subtotalCents += lineTotalCents;
      return {
        id: state.nextOrderItemId++,
        orderId,
        productId: prod.id,
        productName: prod.name,
        productSku: prod.sku,
        variantLabel: item.variantLabel || 'Standard',
        unitPriceCents: prod.priceCents,
        quantity: item.quantity,
        lineTotalCents,
      };
    });

    const isExpress = payload.shippingMethod.toLowerCase().includes('express');
    const shippingCents = isExpress ? 4500 : subtotalCents >= 40000 ? 0 : 2500;
    const taxCents = Math.round(subtotalCents * 0.0825);
    const totalCents = subtotalCents + shippingCents + taxCents;

    for (const [pid, qty] of qtyByProduct.entries()) {
      const prod = state.products.find((p) => p.id === pid)!;
      const prevStock = prod.stock;
      prod.stock = prevStock - qty;
      prod.updatedAt = now;
      state.logs.unshift({
        id: state.nextLogId++,
        productId: prod.id,
        productName: prod.name,
        productSku: prod.sku,
        delta: -qty,
        previousStock: prevStock,
        newStock: prod.stock,
        reason: `Order ${orderNumber} placed`,
        actorEmail: payload.customerEmail,
        createdAt: now,
      });
    }

    const order: Order = {
      id: orderId,
      orderNumber,
      userId: currentUser && currentUser.id > 0 ? currentUser.id : null,
      customerName: payload.customerName,
      customerEmail: payload.customerEmail,
      customerPhone: payload.customerPhone,
      shippingAddress: payload.shippingAddress,
      shippingCity: payload.shippingCity,
      shippingPostal: payload.shippingPostal,
      shippingCountry: payload.shippingCountry,
      shippingMethod: payload.shippingMethod,
      paymentMethod: payload.paymentMethod,
      paymentLast4: payload.paymentLast4,
      subtotalCents,
      shippingCents,
      taxCents,
      totalCents,
      fulfillmentStatus: 'pending',
      notes: payload.notes,
      items: orderItems,
      createdAt: now,
      updatedAt: now,
    };

    state.orders.unshift(order);
    saveStore(state);
    return { order };
  },

  getMyOrders: async (): Promise<{ orders: Order[] }> => {
    if (!currentUser) return { orders: [] };
    const state = loadStore();
    const list = state.orders.filter(
      (o) =>
        o.userId === currentUser!.id ||
        o.customerEmail.toLowerCase() === currentUser!.email.toLowerCase(),
    );
    return { orders: list };
  },

  lookupOrder: async (orderNumber: string, email: string): Promise<{ order: Order }> => {
    const state = loadStore();
    const cleanNum = orderNumber.trim().toUpperCase();
    const cleanEmail = email.trim().toLowerCase();
    const order = state.orders.find((o) => o.orderNumber.toUpperCase() === cleanNum);
    if (!order) {
      throw new Error('Order not found.');
    }
    if (order.customerEmail.toLowerCase() !== cleanEmail) {
      throw new Error('Email does not match this order reference.');
    }
    return { order };
  },

  // Admin operations
  getAdminAnalytics: async (): Promise<{ analytics: AdminAnalytics }> => {
    const state = loadStore();
    const nonCancelled = state.orders.filter((o) => o.fulfillmentStatus !== 'cancelled');
    const totalRevenueCents = nonCancelled.reduce((s, o) => s + o.totalCents, 0);
    const totalOrders = nonCancelled.length;
    const pendingFulfillmentCount = state.orders.filter((o) =>
      ['pending', 'processing', 'packed'].includes(o.fulfillmentStatus),
    ).length;

    const activeProducts = state.products.filter((p) => p.status === 'active');
    const lowStockProducts = activeProducts
      .filter((p) => p.stock <= p.lowStockThreshold)
      .sort((a, b) => a.stock - b.stock || a.name.localeCompare(b.name));

    const revenueByCategory = state.categories.map((cat) => {
      let revenueCents = 0;
      let unitsSold = 0;
      for (const o of nonCancelled) {
        for (const item of o.items) {
          const prod = state.products.find((p) => p.id === item.productId);
          if (prod && prod.categoryId === cat.id) {
            revenueCents += item.lineTotalCents;
            unitsSold += item.quantity;
          }
        }
      }
      return { categoryName: cat.name, revenueCents, unitsSold };
    });

    const statuses: FulfillmentStatus[] = [
      'pending',
      'processing',
      'packed',
      'shipped',
      'delivered',
      'cancelled',
    ];

    const analytics: AdminAnalytics = {
      totalRevenueCents,
      totalOrders,
      averageOrderValueCents: totalOrders > 0 ? Math.round(totalRevenueCents / totalOrders) : 0,
      activeProductsCount: activeProducts.length,
      lowStockCount: activeProducts.filter((p) => p.stock > 0 && p.stock <= p.lowStockThreshold)
        .length,
      outOfStockCount: activeProducts.filter((p) => p.stock === 0).length,
      pendingFulfillmentCount,
      revenueByCategory: revenueByCategory.sort((a, b) => b.revenueCents - a.revenueCents),
      ordersByStatus: statuses.map((status) => ({
        status,
        count: state.orders.filter((o) => o.fulfillmentStatus === status).length,
      })),
      lowStockProducts: lowStockProducts.slice(0, 12),
      recentOrders: state.orders.slice(0, 8),
    };

    return { analytics };
  },

  createProduct: async (payload: ProductPayload): Promise<{ product: Product }> => {
    const state = loadStore();
    const sku = payload.sku.trim().toUpperCase();
    if (state.products.some((p) => p.sku.toUpperCase() === sku)) {
      throw new Error(`SKU "${sku}" is already assigned to another product.`);
    }
    const category = state.categories.find((c) => c.id === payload.categoryId);
    if (!category) {
      throw new Error('Selected category does not exist.');
    }

    const now = new Date().toISOString();
    const product: Product = {
      id: state.nextProductId++,
      sku,
      name: payload.name.trim(),
      slug: `${slugify(payload.name)}-${slugify(sku)}`,
      categoryId: category.id,
      categoryName: category.name,
      categorySlug: category.slug,
      priceCents: payload.priceCents,
      compareAtCents: payload.compareAtCents,
      stock: payload.stock,
      lowStockThreshold: payload.lowStockThreshold,
      status: payload.status,
      featured: payload.featured,
      shortDescription: payload.shortDescription,
      description: payload.description,
      dimensions: payload.dimensions,
      materials: payload.materials,
      imageUrl: payload.imageUrl,
      svgMotif: payload.svgMotif,
      variants: payload.variants,
      createdAt: now,
      updatedAt: now,
    };

    state.products.unshift(product);
    if (product.stock > 0) {
      state.logs.unshift({
        id: state.nextLogId++,
        productId: product.id,
        productName: product.name,
        productSku: product.sku,
        delta: product.stock,
        previousStock: 0,
        newStock: product.stock,
        reason: 'Product Created',
        actorEmail: currentUser?.email ?? 'admin@seraphim.com',
        createdAt: now,
      });
    }
    saveStore(state);
    return { product };
  },

  updateProduct: async (
    id: number,
    payload: Partial<ProductPayload>,
  ): Promise<{ product: Product }> => {
    const state = loadStore();
    const existing = state.products.find((p) => p.id === id);
    if (!existing) throw new Error('Product not found.');

    const nextSku = payload.sku ? payload.sku.trim().toUpperCase() : existing.sku;
    if (state.products.some((p) => p.sku.toUpperCase() === nextSku && p.id !== id)) {
      throw new Error(`SKU "${nextSku}" is already used by another product.`);
    }

    const category =
      payload.categoryId !== undefined
        ? state.categories.find((c) => c.id === payload.categoryId) ?? null
        : state.categories.find((c) => c.id === existing.categoryId) ?? null;

    const now = new Date().toISOString();
    const prevStock = existing.stock;
    const nextStock = payload.stock !== undefined ? payload.stock : existing.stock;
    const delta = nextStock - prevStock;

    Object.assign(existing, {
      sku: nextSku,
      name: payload.name !== undefined ? payload.name.trim() : existing.name,
      categoryId: category ? category.id : existing.categoryId,
      categoryName: category ? category.name : existing.categoryName,
      categorySlug: category ? category.slug : existing.categorySlug,
      priceCents: payload.priceCents !== undefined ? payload.priceCents : existing.priceCents,
      compareAtCents:
        payload.compareAtCents !== undefined ? payload.compareAtCents : existing.compareAtCents,
      stock: nextStock,
      lowStockThreshold:
        payload.lowStockThreshold !== undefined
          ? payload.lowStockThreshold
          : existing.lowStockThreshold,
      status: payload.status ?? existing.status,
      featured: payload.featured !== undefined ? payload.featured : existing.featured,
      shortDescription: payload.shortDescription ?? existing.shortDescription,
      description: payload.description ?? existing.description,
      dimensions: payload.dimensions ?? existing.dimensions,
      materials: payload.materials ?? existing.materials,
      imageUrl: payload.imageUrl !== undefined ? payload.imageUrl : existing.imageUrl,
      svgMotif: payload.svgMotif ?? existing.svgMotif,
      variants: payload.variants ?? existing.variants,
      updatedAt: now,
    });

    if (delta !== 0) {
      state.logs.unshift({
        id: state.nextLogId++,
        productId: existing.id,
        productName: existing.name,
        productSku: existing.sku,
        delta,
        previousStock: prevStock,
        newStock: nextStock,
        reason: 'Product Catalog Update',
        actorEmail: currentUser?.email ?? 'admin@seraphim.com',
        createdAt: now,
      });
    }

    saveStore(state);
    return { product: existing };
  },

  adjustStock: async (
    id: number,
    payload: { stock?: number; delta?: number; reason?: string },
  ): Promise<{ product: Product }> => {
    const state = loadStore();
    const existing = state.products.find((p) => p.id === id);
    if (!existing) throw new Error('Product not found.');

    const prevStock = existing.stock;
    const nextStock =
      typeof payload.stock === 'number'
        ? payload.stock
        : typeof payload.delta === 'number'
          ? prevStock + payload.delta
          : prevStock;

    if (nextStock < 0) {
      throw new Error('Stock level cannot drop below zero.');
    }

    const now = new Date().toISOString();
    const actualDelta = nextStock - prevStock;
    existing.stock = nextStock;
    existing.updatedAt = now;

    if (actualDelta !== 0) {
      state.logs.unshift({
        id: state.nextLogId++,
        productId: existing.id,
        productName: existing.name,
        productSku: existing.sku,
        delta: actualDelta,
        previousStock: prevStock,
        newStock: nextStock,
        reason: payload.reason?.trim() || 'Manual Stock Adjustment',
        actorEmail: currentUser?.email ?? 'admin@seraphim.com',
        createdAt: now,
      });
    }

    saveStore(state);
    return { product: existing };
  },

  deleteProduct: async (
    id: number,
  ): Promise<{ deleted: boolean; archived: boolean; message?: string }> => {
    const state = loadStore();
    const prod = state.products.find((p) => p.id === id);
    if (!prod) throw new Error('Product not found.');

    const hasOrderRef = state.orders.some((o) => o.items.some((i) => i.productId === id));
    if (hasOrderRef) {
      prod.status = 'archived';
      prod.updatedAt = new Date().toISOString();
      saveStore(state);
      return {
        deleted: false,
        archived: true,
        message: 'Product has historical order references and was archived cleanly.',
      };
    }

    state.products = state.products.filter((p) => p.id !== id);
    saveStore(state);
    return { deleted: true, archived: false };
  },

  createCategory: async (payload: {
    name: string;
    description: string;
    sortOrder: number;
  }): Promise<{ category: Category }> => {
    const state = loadStore();
    const cleanName = payload.name.trim();
    const slug = slugify(cleanName);
    if (
      state.categories.some(
        (c) => c.slug === slug || c.name.toLowerCase() === cleanName.toLowerCase(),
      )
    ) {
      throw new Error('A category with that name already exists.');
    }
    const category: Category = {
      id: state.nextCategoryId++,
      name: cleanName,
      slug,
      description: payload.description.trim(),
      sortOrder: payload.sortOrder,
      productCount: 0,
    };
    state.categories.push(category);
    saveStore(state);
    return { category };
  },

  updateCategory: async (
    id: number,
    payload: { name: string; description: string; sortOrder: number },
  ): Promise<{ category: Category }> => {
    const state = loadStore();
    const cat = state.categories.find((c) => c.id === id);
    if (!cat) throw new Error('Category not found.');
    const cleanName = payload.name.trim();
    const slug = slugify(cleanName);
    if (
      state.categories.some(
        (c) => (c.slug === slug || c.name.toLowerCase() === cleanName.toLowerCase()) && c.id !== id,
      )
    ) {
      throw new Error('Another category already uses this name.');
    }
    cat.name = cleanName;
    cat.slug = slug;
    cat.description = payload.description.trim();
    cat.sortOrder = payload.sortOrder;

    for (const p of state.products) {
      if (p.categoryId === id) {
        p.categoryName = cat.name;
        p.categorySlug = cat.slug;
      }
    }

    saveStore(state);
    return { category: cat };
  },

  deleteCategory: async (id: number): Promise<{ deleted: boolean }> => {
    const state = loadStore();
    const linked = state.products.filter((p) => p.categoryId === id).length;
    if (linked > 0) {
      throw new Error(`Cannot delete category with ${linked} assigned product(s). Reassign them first.`);
    }
    state.categories = state.categories.filter((c) => c.id !== id);
    saveStore(state);
    return { deleted: true };
  },

  getAdminOrders: async (params?: {
    status?: string;
    search?: string;
  }): Promise<{ orders: Order[] }> => {
    const state = loadStore();
    const status = params?.status?.trim() ?? 'all';
    const search = params?.search?.trim().toLowerCase() ?? '';

    const orders = state.orders.filter((o) => {
      if (status !== 'all' && o.fulfillmentStatus !== status) return false;
      if (search) {
        const match =
          o.orderNumber.toLowerCase().includes(search) ||
          o.customerName.toLowerCase().includes(search) ||
          o.customerEmail.toLowerCase().includes(search);
        if (!match) return false;
      }
      return true;
    });

    return { orders };
  },

  updateOrderStatus: async (id: number, status: FulfillmentStatus): Promise<{ order: Order }> => {
    const state = loadStore();
    const order = state.orders.find((o) => o.id === id);
    if (!order) throw new Error('Order not found.');

    const previousStatus = order.fulfillmentStatus;
    const now = new Date().toISOString();
    order.fulfillmentStatus = status;
    order.updatedAt = now;

    if (status === 'cancelled' && previousStatus !== 'cancelled') {
      for (const item of order.items) {
        const prod = state.products.find((p) => p.id === item.productId);
        if (!prod) continue;
        const prev = prod.stock;
        prod.stock = prev + item.quantity;
        prod.updatedAt = now;
        state.logs.unshift({
          id: state.nextLogId++,
          productId: prod.id,
          productName: prod.name,
          productSku: prod.sku,
          delta: item.quantity,
          previousStock: prev,
          newStock: prod.stock,
          reason: `Order ${order.orderNumber} cancelled (restock)`,
          actorEmail: currentUser?.email ?? 'admin@seraphim.com',
          createdAt: now,
        });
      }
    }

    saveStore(state);
    return { order };
  },

  getInventoryLogs: async (): Promise<{ logs: InventoryLog[] }> => {
    const state = loadStore();
    return { logs: state.logs.slice(0, 100) };
  },
};
