import {
  AlertTriangle,
  Archive,
  BarChart3,
  Check,
  ClipboardList,
  Edit3,
  FolderKanban,
  Layers,
  Minus,
  Package,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { api, type ProductPayload } from '../lib/api.ts';
import {
  formatCurrency,
  formatCurrencyExact,
  formatDateTime,
  formatFulfillmentLabel,
  getFulfillmentTone,
} from '../lib/format.ts';
import type {
  AdminAnalytics,
  Category,
  FulfillmentStatus,
  InventoryLog,
  Order,
  Product,
  ProductStatus,
  SvgMotif,
  User,
} from '../shared/types.ts';

interface AdminDashboardProps {
  user: User | null;
  onRequireAdminAuth: () => void;
  onCatalogMutated: () => void;
}

type AdminTab = 'overview' | 'products' | 'categories' | 'orders' | 'logs';

const PRESET_IMAGES = [
  { label: 'Monolith Alabaster Lamp', url: '/src/assets/images/product_monolith_lamp_1795810950312.jpg' },
  { label: 'Kuro Fluted Vessel', url: '/src/assets/images/product_vessel_ceramic_1795810950622.jpg' },
  { label: 'Atelier AC-1 Speaker', url: '/src/assets/images/product_acoustic_speaker_1795810951018.jpg' },
  { label: 'Aethel No. 4 Clock', url: '/src/assets/images/product_chronograph_clock_1795810950675.jpg' },
  { label: 'Amber & Sandalwood Elixir', url: '/src/assets/images/product_botanical_elixir_1795810950852.jpg' },
  { label: 'Architectural Vector Motif', url: '' },
];

const FULFILLMENT_OPTIONS: FulfillmentStatus[] = [
  'pending',
  'processing',
  'packed',
  'shipped',
  'delivered',
  'cancelled',
];

export function AdminDashboard({
  user,
  onRequireAdminAuth,
  onCatalogMutated,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [analytics, setAnalytics] = useState<AdminAnalytics | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [logs, setLogs] = useState<InventoryLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Filters
  const [productSearch, setProductSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('all');
  const [orderSearch, setOrderSearch] = useState('');

  // Product Modal State
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Category Form State
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');
  const [editingCat, setEditingCat] = useState<Category | null>(null);

  // Product Form State
  const [formSku, setFormSku] = useState('');
  const [formName, setFormName] = useState('');
  const [formCatId, setFormCatId] = useState<number>(1);
  const [formPriceDollars, setFormPriceDollars] = useState('250');
  const [formCompareDollars, setFormCompareDollars] = useState('');
  const [formStock, setFormStock] = useState('10');
  const [formThreshold, setFormThreshold] = useState('4');
  const [formStatus, setFormStatus] = useState<ProductStatus>('active');
  const [formFeatured, setFormFeatured] = useState(false);
  const [formShortDesc, setFormShortDesc] = useState('');
  const [formDesc, setFormDesc] = useState('');
  const [formDimensions, setFormDimensions] = useState('');
  const [formMaterials, setFormMaterials] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formMotif, setFormMotif] = useState<SvgMotif>('monolith');
  const [formVariantLabel, setFormVariantLabel] = useState('Standard');

  const showToast = (type: 'ok' | 'err', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => setFeedback(null), 4000);
  };

  const loadAll = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    setLoading(true);
    try {
      const [anRes, prodRes, catRes, ordRes, logRes] = await Promise.all([
        api.getAdminAnalytics(),
        api.getProducts({ includeInactive: true, sort: 'newest' }),
        api.getCategories(),
        api.getAdminOrders({ status: orderStatusFilter, search: orderSearch }),
        api.getInventoryLogs(),
      ]);
      setAnalytics(anRes.analytics);
      setProducts(prodRes.products);
      setCategories(catRes.categories);
      setOrders(ordRes.orders);
      setLogs(logRes.logs);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Failed to load admin console.');
    } finally {
      setLoading(false);
    }
  }, [user, orderStatusFilter, orderSearch]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  if (!user || user.role !== 'admin') {
    return (
      <section className="mx-auto max-w-3xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-lg border border-[#E5E2DC] bg-white p-10">
          <Shield className="mx-auto h-10 w-10 text-[#141413]" aria-hidden="true" />
          <h1 className="mt-4 font-serif text-3xl font-medium text-[#141413]">
            Administrator Authentication Required
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#6B6963]">
            Access to product inventory, category taxonomy, order fulfillment, and sales analytics
            is restricted to authenticated store administrators.
          </p>
          <button
            type="button"
            onClick={onRequireAdminAuth}
            className="mt-6 rounded-md bg-[#141413] px-6 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
          >
            Sign In or Initialize Admin
          </button>
        </div>
      </section>
    );
  }

  const openCreateProduct = () => {
    setEditingProduct(null);
    setFormSku('');
    setFormName('');
    setFormCatId(categories[0]?.id ?? 1);
    setFormPriceDollars('280');
    setFormCompareDollars('');
    setFormStock('12');
    setFormThreshold('4');
    setFormStatus('active');
    setFormFeatured(false);
    setFormShortDesc('');
    setFormDesc('');
    setFormDimensions('');
    setFormMaterials('');
    setFormImageUrl('');
    setFormMotif('monolith');
    setFormVariantLabel('Standard');
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setFormSku(p.sku);
    setFormName(p.name);
    setFormCatId(p.categoryId);
    setFormPriceDollars((p.priceCents / 100).toFixed(p.priceCents % 100 === 0 ? 0 : 2));
    setFormCompareDollars(
      p.compareAtCents !== null
        ? (p.compareAtCents / 100).toFixed(p.compareAtCents % 100 === 0 ? 0 : 2)
        : '',
    );
    setFormStock(String(p.stock));
    setFormThreshold(String(p.lowStockThreshold));
    setFormStatus(p.status);
    setFormFeatured(p.featured);
    setFormShortDesc(p.shortDescription);
    setFormDesc(p.description);
    setFormDimensions(p.dimensions);
    setFormMaterials(p.materials);
    setFormImageUrl(p.imageUrl ?? '');
    setFormMotif(p.svgMotif);
    setFormVariantLabel(p.variants[0]?.label ?? 'Standard');
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceCents = Math.round(Number(formPriceDollars) * 100);
    const compareAtCents =
      formCompareDollars.trim() !== '' ? Math.round(Number(formCompareDollars) * 100) : null;
    const stock = Number.parseInt(formStock, 10);
    const lowStockThreshold = Number.parseInt(formThreshold, 10);

    if (Number.isNaN(priceCents) || priceCents < 0 || Number.isNaN(stock) || stock < 0) {
      showToast('err', 'Please provide valid numeric price and stock values.');
      return;
    }

    const payload: ProductPayload = {
      sku: formSku.trim().toUpperCase(),
      name: formName.trim(),
      categoryId: formCatId,
      priceCents,
      compareAtCents,
      stock,
      lowStockThreshold: Number.isNaN(lowStockThreshold) ? 4 : lowStockThreshold,
      status: formStatus,
      featured: formFeatured,
      shortDescription: formShortDesc.trim(),
      description: formDesc.trim(),
      dimensions: formDimensions.trim(),
      materials: formMaterials.trim(),
      imageUrl: formImageUrl.trim() || null,
      svgMotif: formMotif,
      variants: editingProduct?.variants.length
        ? editingProduct.variants
        : [{ label: formVariantLabel.trim() || 'Standard', skuSuffix: '01', swatchHex: '#141413' }],
    };

    try {
      if (editingProduct) {
        await api.updateProduct(editingProduct.id, payload);
        showToast('ok', `Updated ${payload.name}`);
      } else {
        await api.createProduct(payload);
        showToast('ok', `Created ${payload.name}`);
      }
      setProductModalOpen(false);
      await loadAll();
      onCatalogMutated();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to save product.');
    }
  };

  const handleAdjustStock = async (product: Product, delta: number) => {
    try {
      await api.adjustStock(product.id, {
        delta,
        reason: delta > 0 ? 'Admin Quick Restock' : 'Admin Quick Adjustment',
      });
      await loadAll();
      onCatalogMutated();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Stock adjustment failed.');
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteTarget) return;
    try {
      const res = await api.deleteProduct(deleteTarget.id);
      setDeleteTarget(null);
      showToast(
        'ok',
        res.archived
          ? `${deleteTarget.name} archived (linked to historical orders).`
          : `${deleteTarget.name} deleted.`,
      );
      await loadAll();
      onCatalogMutated();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to delete product.');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingCat) {
        await api.updateCategory(editingCat.id, {
          name: catName.trim(),
          description: catDesc.trim(),
          sortOrder: editingCat.sortOrder,
        });
        showToast('ok', `Updated category "${catName.trim()}"`);
      } else {
        await api.createCategory({
          name: catName.trim(),
          description: catDesc.trim(),
          sortOrder: categories.length + 1,
        });
        showToast('ok', `Created category "${catName.trim()}"`);
      }
      setCatName('');
      setCatDesc('');
      setEditingCat(null);
      await loadAll();
      onCatalogMutated();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Category save failed.');
    }
  };

  const handleDeleteCategory = async (cat: Category) => {
    try {
      await api.deleteCategory(cat.id);
      showToast('ok', `Deleted category "${cat.name}"`);
      await loadAll();
      onCatalogMutated();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Unable to delete category.');
    }
  };

  const handleOrderStatusChange = async (orderId: number, status: FulfillmentStatus) => {
    try {
      await api.updateOrderStatus(orderId, status);
      showToast('ok', `Order updated to ${formatFulfillmentLabel(status)}`);
      await loadAll();
      onCatalogMutated();
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const filteredProducts = products.filter((p) => {
    if (!productSearch.trim()) return true;
    const q = productSearch.trim().toLowerCase();
    return (
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q) ||
      p.categoryName.toLowerCase().includes(q)
    );
  });

  const maxCategoryRevenue = Math.max(
    1,
    ...(analytics?.revenueByCategory.map((c) => c.revenueCents) ?? [1]),
  );

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof BarChart3 }> = [
    { id: 'overview', label: 'Overview & Sales', icon: BarChart3 },
    { id: 'products', label: 'Products & Stock', icon: Package },
    { id: 'categories', label: 'Categories', icon: FolderKanban },
    { id: 'orders', label: 'Orders & Fulfillment', icon: ClipboardList },
    { id: 'logs', label: 'Inventory Ledger', icon: Layers },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Breadcrumb Bar */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E2DC] pb-5 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-medium text-[#6B6963]">
            Seraphim Commerce / Admin Console /{' '}
            <span className="text-[#141413]">
              {navItems.find((n) => n.id === activeTab)?.label}
            </span>
          </p>
          <h1 className="mt-1 font-serif text-3xl font-medium text-[#141413]">
            Storefront &amp; Inventory Engine
          </h1>
        </div>
        <button
          type="button"
          onClick={openCreateProduct}
          className="inline-flex items-center gap-2 rounded-md bg-[#141413] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add Product</span>
        </button>
      </div>

      {feedback && (
        <div
          role="status"
          className={`mt-4 flex items-center justify-between rounded-md border px-4 py-3 text-xs font-medium ${
            feedback.type === 'ok'
              ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#166534]'
              : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B]'
          }`}
        >
          <span>{feedback.text}</span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="cursor-pointer"
            aria-label="Dismiss notification"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Workspace Grid: Left Sidebar + Main Viewport */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
        <aside className="lg:col-span-3">
          <nav
            className="flex flex-row gap-1 overflow-x-auto rounded-md border border-[#E5E2DC] bg-white p-1.5 lg:flex-col"
            aria-label="Admin Navigation"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#141413] text-[#FAF9F6]'
                      : 'text-[#57534E] hover:bg-[#F5F3EE] hover:text-[#141413]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </aside>

        <main className="lg:col-span-9 min-w-0">
          {loading && !analytics ? (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-24 animate-pulse rounded-md bg-[#ECE8DF]" />
                ))}
              </div>
              <div className="h-64 animate-pulse rounded-md bg-[#ECE8DF]" />
            </div>
          ) : (
            <>
              {/* TAB 1: OVERVIEW & SALES ANALYTICS */}
              {activeTab === 'overview' && analytics && (
                <div className="space-y-6">
                  {/* KPI Strip */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                    <div className="rounded-md border border-[#E5E2DC] bg-white p-4">
                      <p className="text-xs text-[#6B6963]">Gross Revenue</p>
                      <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                        {formatCurrencyExact(analytics.totalRevenueCents)}
                      </p>
                      <p className="mt-1 text-xs text-[#6B6963] tabular-nums">
                        {analytics.totalOrders} active order{analytics.totalOrders === 1 ? '' : 's'}
                      </p>
                    </div>
                    <div className="rounded-md border border-[#E5E2DC] bg-white p-4">
                      <p className="text-xs text-[#6B6963]">Average Order Value</p>
                      <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                        {formatCurrencyExact(analytics.averageOrderValueCents)}
                      </p>
                      <p className="mt-1 text-xs text-[#6B6963] tabular-nums">
                        {analytics.pendingFulfillmentCount} awaiting shipment
                      </p>
                    </div>
                    <div className="rounded-md border border-[#E5E2DC] bg-white p-4">
                      <p className="text-xs text-[#6B6963]">Active Catalog</p>
                      <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
                        {analytics.activeProductsCount}
                      </p>
                      <p className="mt-1 text-xs text-[#6B6963]">
                        Across {categories.length} categories
                      </p>
                    </div>
                    <div className="rounded-md border border-[#E5E2DC] bg-white p-4">
                      <p className="text-xs text-[#6B6963]">Stock Alerts</p>
                      <p
                        className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums ${
                          analytics.lowStockCount + analytics.outOfStockCount > 0
                            ? 'text-[#B91C1C]'
                            : 'text-[#166534]'
                        }`}
                      >
                        {analytics.lowStockCount + analytics.outOfStockCount}
                      </p>
                      <p className="mt-1 text-xs text-[#6B6963] tabular-nums">
                        {analytics.lowStockCount} low · {analytics.outOfStockCount} out of stock
                      </p>
                    </div>
                  </div>

                  {/* Revenue by Category + Low Stock Watchlist */}
                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
                    <div className="rounded-md border border-[#E5E2DC] bg-white p-5 xl:col-span-6">
                      <h2 className="text-sm font-semibold text-[#141413]">Revenue by Category</h2>
                      <div className="mt-4 space-y-3.5">
                        {analytics.revenueByCategory.map((cat) => {
                          const pct = Math.round((cat.revenueCents / maxCategoryRevenue) * 100);
                          return (
                            <div key={cat.categoryName}>
                              <div className="flex items-center justify-between text-xs">
                                <span className="font-medium text-[#141413]">
                                  {cat.categoryName}
                                </span>
                                <span className="font-mono tabular-nums text-[#57534E]">
                                  {formatCurrency(cat.revenueCents)} · {cat.unitsSold} sold
                                </span>
                              </div>
                              <div className="mt-1.5 h-2 w-full rounded-sm bg-[#F2EFE9]">
                                <div
                                  className="h-full rounded-sm bg-[#141413]"
                                  style={{ width: `${Math.max(pct, cat.revenueCents > 0 ? 4 : 0)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="rounded-md border border-[#E5E2DC] bg-white p-5 xl:col-span-6">
                      <div className="flex items-center justify-between">
                        <h2 className="text-sm font-semibold text-[#141413]">
                          Low &amp; Depleted Stock
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab('products')}
                          className="text-xs font-medium text-[#6B6963] hover:text-[#141413] underline cursor-pointer"
                        >
                          Manage All
                        </button>
                      </div>
                      {analytics.lowStockProducts.length === 0 ? (
                        <p className="mt-6 text-xs text-[#6B6963]">
                          All active products are comfortably above threshold levels.
                        </p>
                      ) : (
                        <ul className="mt-3 divide-y divide-[#F0ECE4]">
                          {analytics.lowStockProducts.map((p) => (
                            <li
                              key={p.id}
                              className="flex items-center justify-between gap-3 py-2.5 text-xs"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium text-[#141413]">{p.name}</p>
                                <p className="font-mono text-[11px] text-[#6B6963]">{p.sku}</p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <span
                                  className={`font-mono font-semibold tabular-nums ${
                                    p.stock === 0 ? 'text-[#B91C1C]' : 'text-[#9A5B13]'
                                  }`}
                                >
                                  {p.stock === 0 ? '0 left' : `${p.stock} left`}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleAdjustStock(p, 5)}
                                  className="rounded border border-[#DED9CE] px-2 py-1 text-[11px] font-medium text-[#141413] hover:border-[#141413] cursor-pointer"
                                >
                                  +5 Restock
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  </div>

                  {/* Recent Orders */}
                  <div className="rounded-md border border-[#E5E2DC] bg-white overflow-hidden">
                    <div className="flex items-center justify-between border-b border-[#E5E2DC] px-5 py-3.5">
                      <h2 className="text-sm font-semibold text-[#141413]">Recent Orders</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('orders')}
                        className="text-xs font-medium text-[#6B6963] hover:text-[#141413] underline cursor-pointer"
                      >
                        Open Fulfillment Queue
                      </button>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#6B6963]">
                          <tr>
                            <th className="px-4 py-2.5 font-medium">Order</th>
                            <th className="px-4 py-2.5 font-medium">Customer</th>
                            <th className="px-4 py-2.5 font-medium">Status</th>
                            <th className="px-4 py-2.5 text-right font-medium">Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#F0ECE4]">
                          {analytics.recentOrders.map((o) => (
                            <tr key={o.id} className="hover:bg-[#FAF9F6]">
                              <td className="px-4 py-3 font-mono font-medium text-[#141413]">
                                {o.orderNumber}
                              </td>
                              <td className="px-4 py-3 text-[#44403C]">{o.customerName}</td>
                              <td className={`px-4 py-3 font-medium ${getFulfillmentTone(o.fulfillmentStatus)}`}>
                                {formatFulfillmentLabel(o.fulfillmentStatus)}
                              </td>
                              <td className="px-4 py-3 text-right font-mono font-medium tabular-nums text-[#141413]">
                                {formatCurrencyExact(o.totalCents)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 2: PRODUCTS & STOCK MANAGEMENT */}
              {activeTab === 'products' && (
                <div className="rounded-md border border-[#E5E2DC] bg-white overflow-hidden">
                  <div className="flex flex-col justify-between gap-3 border-b border-[#E5E2DC] px-5 py-4 sm:flex-row sm:items-center">
                    <div className="relative w-full sm:w-72">
                      <Search
                        className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#827E76]"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={productSearch}
                        onChange={(e) => setProductSearch(e.target.value)}
                        placeholder="Filter by name, SKU, category..."
                        className="w-full rounded-md border border-[#DED9CE] py-2 pl-8 pr-3 text-xs focus:border-[#141413] focus:outline-none"
                      />
                    </div>
                    <span className="text-xs tabular-nums text-[#6B6963]">
                      {filteredProducts.length} product{filteredProducts.length === 1 ? '' : 's'}
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#6B6963]">
                        <tr>
                          <th className="px-4 py-3 font-medium">SKU</th>
                          <th className="px-4 py-3 font-medium">Product</th>
                          <th className="px-4 py-3 font-medium">Category</th>
                          <th className="px-4 py-3 text-right font-medium">Price</th>
                          <th className="px-4 py-3 text-center font-medium">Stock Control</th>
                          <th className="px-4 py-3 font-medium">Status</th>
                          <th className="px-4 py-3 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE4]">
                        {filteredProducts.map((p) => {
                          const isLow = p.stock <= p.lowStockThreshold;
                          return (
                            <tr key={p.id} className="hover:bg-[#FAF9F6]">
                              <td className="px-4 py-3 font-mono text-[11px] text-[#6B6963] whitespace-nowrap">
                                {p.sku}
                              </td>
                              <td className="px-4 py-3 font-medium text-[#141413] max-w-[220px] truncate">
                                {p.name}
                              </td>
                              <td className="px-4 py-3 text-[#57534E] whitespace-nowrap">
                                {p.categoryName}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-[#141413]">
                                {formatCurrency(p.priceCents)}
                              </td>
                              <td className="px-4 py-3">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={p.stock <= 0}
                                    onClick={() => handleAdjustStock(p, -1)}
                                    aria-label={`Decrease stock for ${p.name}`}
                                    className="flex h-6 w-6 items-center justify-center rounded border border-[#DED9CE] hover:border-[#141413] disabled:opacity-35 cursor-pointer"
                                  >
                                    <Minus className="h-3 w-3" />
                                  </button>
                                  <span
                                    className={`w-9 text-center font-mono font-semibold tabular-nums ${
                                      p.stock === 0
                                        ? 'text-[#B91C1C]'
                                        : isLow
                                          ? 'text-[#9A5B13]'
                                          : 'text-[#141413]'
                                    }`}
                                  >
                                    {p.stock}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleAdjustStock(p, 1)}
                                    aria-label={`Increase stock for ${p.name}`}
                                    className="flex h-6 w-6 items-center justify-center rounded border border-[#DED9CE] hover:border-[#141413] cursor-pointer"
                                  >
                                    <Plus className="h-3 w-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-4 py-3 capitalize text-[#57534E]">{p.status}</td>
                              <td className="px-4 py-3 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEditProduct(p)}
                                    aria-label={`Edit ${p.name}`}
                                    className="rounded border border-[#DED9CE] p-1.5 text-[#44403C] hover:border-[#141413] hover:text-[#141413] cursor-pointer"
                                  >
                                    <Edit3 className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(p)}
                                    aria-label={`Delete ${p.name}`}
                                    className="rounded border border-[#DED9CE] p-1.5 text-[#6B6963] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 3: CATEGORIES MANAGEMENT */}
              {activeTab === 'categories' && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="rounded-md border border-[#E5E2DC] bg-white p-5 lg:col-span-5">
                    <h2 className="text-sm font-semibold text-[#141413]">
                      {editingCat ? `Edit Category: ${editingCat.name}` : 'Create Category'}
                    </h2>
                    <form onSubmit={handleSaveCategory} className="mt-4 space-y-4">
                      <div>
                        <label className="block text-xs font-medium text-[#44403C]">
                          Category Name *
                        </label>
                        <input
                          type="text"
                          required
                          minLength={2}
                          value={catName}
                          onChange={(e) => setCatName(e.target.value)}
                          placeholder="e.g. Textiles"
                          className="mt-1.5 w-full rounded-md border border-[#DED9CE] px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#44403C]">
                          Description
                        </label>
                        <textarea
                          rows={3}
                          value={catDesc}
                          onChange={(e) => setCatDesc(e.target.value)}
                          placeholder="Short editorial description for this category..."
                          className="mt-1.5 w-full rounded-md border border-[#DED9CE] px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="submit"
                          className="rounded-md bg-[#141413] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
                        >
                          {editingCat ? 'Save Changes' : 'Add Category'}
                        </button>
                        {editingCat && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCat(null);
                              setCatName('');
                              setCatDesc('');
                            }}
                            className="rounded-md border border-[#DED9CE] px-3 py-2 text-xs font-medium text-[#57534E] cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </form>
                  </div>

                  <div className="rounded-md border border-[#E5E2DC] bg-white overflow-hidden lg:col-span-7">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#6B6963]">
                        <tr>
                          <th className="px-4 py-3 font-medium">Category</th>
                          <th className="px-4 py-3 font-medium">Slug</th>
                          <th className="px-4 py-3 text-right font-medium">Active Items</th>
                          <th className="px-4 py-3 text-right font-medium">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE4]">
                        {categories.map((cat) => (
                          <tr key={cat.id} className="hover:bg-[#FAF9F6]">
                            <td className="px-4 py-3">
                              <p className="font-medium text-[#141413]">{cat.name}</p>
                              <p className="text-[11px] text-[#6B6963] line-clamp-1">
                                {cat.description}
                              </p>
                            </td>
                            <td className="px-4 py-3 font-mono text-[11px] text-[#6B6963]">
                              {cat.slug}
                            </td>
                            <td className="px-4 py-3 text-right font-mono tabular-nums text-[#141413]">
                              {cat.productCount ?? 0}
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingCat(cat);
                                    setCatName(cat.name);
                                    setCatDesc(cat.description);
                                  }}
                                  aria-label={`Edit ${cat.name}`}
                                  className="rounded border border-[#DED9CE] p-1.5 text-[#44403C] hover:border-[#141413] cursor-pointer"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteCategory(cat)}
                                  aria-label={`Delete ${cat.name}`}
                                  className="rounded border border-[#DED9CE] p-1.5 text-[#6B6963] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* TAB 4: ORDERS & FULFILLMENT */}
              {activeTab === 'orders' && (
                <div className="space-y-4">
                  <div className="flex flex-col justify-between gap-3 rounded-md border border-[#E5E2DC] bg-white p-4 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap gap-1.5">
                      {(['all', ...FULFILLMENT_OPTIONS] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setOrderStatusFilter(st)}
                          className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize cursor-pointer ${
                            orderStatusFilter === st
                              ? 'bg-[#141413] text-[#FAF9F6]'
                              : 'bg-[#F2EFE9] text-[#57534E] hover:text-[#141413]'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    <input
                      type="search"
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search order # or customer..."
                      className="rounded-md border border-[#DED9CE] px-3 py-1.5 text-xs focus:border-[#141413] focus:outline-none sm:w-56"
                    />
                  </div>

                  <div className="rounded-md border border-[#E5E2DC] bg-white overflow-hidden">
                    {orders.length === 0 ? (
                      <div className="p-12 text-center text-sm text-[#6B6963]">
                        No orders match the current filter.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#6B6963]">
                            <tr>
                              <th className="px-4 py-3 font-medium">Order</th>
                              <th className="px-4 py-3 font-medium">Customer</th>
                              <th className="px-4 py-3 font-medium">Items</th>
                              <th className="px-4 py-3 text-right font-medium">Total</th>
                              <th className="px-4 py-3 font-medium">Fulfillment Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#F0ECE4]">
                            {orders.map((o) => (
                              <tr key={o.id} className="hover:bg-[#FAF9F6]">
                                <td className="px-4 py-3 align-top">
                                  <p className="font-mono font-semibold text-[#141413]">
                                    {o.orderNumber}
                                  </p>
                                  <p className="text-[11px] text-[#6B6963]">
                                    {formatDateTime(o.createdAt)}
                                  </p>
                                </td>
                                <td className="px-4 py-3 align-top">
                                  <p className="font-medium text-[#141413]">{o.customerName}</p>
                                  <p className="text-[11px] text-[#6B6963]">{o.customerEmail}</p>
                                  <p className="text-[11px] text-[#7D7971]">
                                    {o.shippingCity}, {o.shippingCountry}
                                  </p>
                                </td>
                                <td className="px-4 py-3 align-top">
                                  {o.items.map((it) => (
                                    <p key={it.id} className="text-[#44403C]">
                                      {it.quantity}× {it.productName} ({it.variantLabel})
                                    </p>
                                  ))}
                                </td>
                                <td className="px-4 py-3 text-right align-top font-mono font-semibold tabular-nums text-[#141413]">
                                  {formatCurrencyExact(o.totalCents)}
                                </td>
                                <td className="px-4 py-3 align-top">
                                  <select
                                    value={o.fulfillmentStatus}
                                    onChange={(e) =>
                                      handleOrderStatusChange(
                                        o.id,
                                        e.target.value as FulfillmentStatus,
                                      )
                                    }
                                    aria-label={`Update status for ${o.orderNumber}`}
                                    className="rounded border border-[#DED9CE] bg-white px-2.5 py-1.5 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none cursor-pointer"
                                  >
                                    {FULFILLMENT_OPTIONS.map((opt) => (
                                      <option key={opt} value={opt}>
                                        {formatFulfillmentLabel(opt)}
                                      </option>
                                    ))}
                                  </select>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* TAB 5: INVENTORY AUDIT LOG */}
              {activeTab === 'logs' && (
                <div className="rounded-md border border-[#E5E2DC] bg-white overflow-hidden">
                  <div className="border-b border-[#E5E2DC] px-5 py-3.5">
                    <h2 className="text-sm font-semibold text-[#141413]">
                      Inventory Movement Ledger
                    </h2>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-[#6B6963]">
                        <tr>
                          <th className="px-4 py-3 font-medium">Timestamp</th>
                          <th className="px-4 py-3 font-medium">SKU / Product</th>
                          <th className="px-4 py-3 text-right font-medium">Delta</th>
                          <th className="px-4 py-3 text-right font-medium">Stock</th>
                          <th className="px-4 py-3 font-medium">Reason</th>
                          <th className="px-4 py-3 font-medium">Actor</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE4]">
                        {logs.map((log) => (
                          <tr key={log.id} className="hover:bg-[#FAF9F6]">
                            <td className="px-4 py-2.5 text-[#6B6963] whitespace-nowrap">
                              {formatDateTime(log.createdAt)}
                            </td>
                            <td className="px-4 py-2.5">
                              <span className="font-mono text-[11px] text-[#6B6963]">
                                {log.productSku}
                              </span>{' '}
                              <span className="font-medium text-[#141413]">{log.productName}</span>
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right font-mono font-semibold tabular-nums ${
                                log.delta > 0 ? 'text-[#166534]' : 'text-[#B91C1C]'
                              }`}
                            >
                              {log.delta > 0 ? `+${log.delta}` : log.delta}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[#44403C]">
                              {log.previousStock} → {log.newStock}
                            </td>
                            <td className="px-4 py-2.5 text-[#44403C]">{log.reason}</td>
                            <td className="px-4 py-2.5 text-[#6B6963]">{log.actorEmail}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </>
          )}
        </main>
      </div>

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit Product' : 'Add Product'}
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E5E2DC] pb-4">
              <h2 className="font-serif text-2xl font-medium text-[#141413]">
                {editingProduct ? `Edit ${editingProduct.name}` : 'Add Studio Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="rounded p-1 text-[#6B6963] hover:text-[#141413] cursor-pointer"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">SKU *</label>
                  <input
                    type="text"
                    required
                    value={formSku}
                    onChange={(e) => setFormSku(e.target.value)}
                    placeholder="SRP-LGT-011"
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 font-mono text-xs uppercase focus:border-[#141413] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#44403C]">Product Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="Travertine Pillar Lamp"
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">Category *</label>
                  <select
                    value={formCatId}
                    onChange={(e) => setFormCatId(Number(e.target.value))}
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">Price (USD) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formPriceDollars}
                    onChange={(e) => setFormPriceDollars(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 font-mono text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">
                    Compare-At (USD)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formCompareDollars}
                    onChange={(e) => setFormCompareDollars(e.target.value)}
                    placeholder="Optional"
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 font-mono text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">Stock Units *</label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formStock}
                    onChange={(e) => setFormStock(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 font-mono text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">
                    Low-Stock Alert
                  </label>
                  <input
                    type="number"
                    min="0"
                    required
                    value={formThreshold}
                    onChange={(e) => setFormThreshold(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 font-mono text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">Status</label>
                  <select
                    value={formStatus}
                    onChange={(e) => setFormStatus(e.target.value as ProductStatus)}
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                  >
                    <option value="active">Active (Visible)</option>
                    <option value="draft">Draft (Hidden)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">
                    Studio Visual Asset
                  </label>
                  <select
                    value={formImageUrl}
                    onChange={(e) => setFormImageUrl(e.target.value)}
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-xs focus:border-[#141413] focus:outline-none"
                  >
                    {PRESET_IMAGES.map((img) => (
                      <option key={img.label} value={img.url}>
                        {img.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">
                    Vector Illustration Motif
                  </label>
                  <select
                    value={formMotif}
                    onChange={(e) => setFormMotif(e.target.value as SvgMotif)}
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-xs capitalize focus:border-[#141413] focus:outline-none"
                  >
                    <option value="monolith">Monolith / Clock</option>
                    <option value="sconce">Wall Sconce</option>
                    <option value="carafe">Ceramic Vessel / Carafe</option>
                    <option value="turntable">Acoustic Hardware</option>
                    <option value="incense">Censer / Elixir</option>
                    <option value="tray">Travertine Tray</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C]">
                  Short Summary
                </label>
                <input
                  type="text"
                  value={formShortDesc}
                  onChange={(e) => setFormShortDesc(e.target.value)}
                  placeholder="Concise one-line catalog description..."
                  className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C]">
                  Full Editorial Description
                </label>
                <textarea
                  rows={3}
                  value={formDesc}
                  onChange={(e) => setFormDesc(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">Dimensions</label>
                  <input
                    type="text"
                    value={formDimensions}
                    onChange={(e) => setFormDimensions(e.target.value)}
                    placeholder="180 mm Ø × 320 mm H"
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#44403C]">Materials</label>
                  <input
                    type="text"
                    value={formMaterials}
                    onChange={(e) => setFormMaterials(e.target.value)}
                    placeholder="Honed Travertine, Brushed Brass"
                    className="mt-1 w-full rounded-md border border-[#DED9CE] bg-white px-3 py-2 text-sm focus:border-[#141413] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#44403C] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formFeatured}
                    onChange={(e) => setFormFeatured(e.target.checked)}
                    className="accent-[#141413]"
                  />
                  <span>Feature at top of storefront catalog</span>
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setProductModalOpen(false)}
                    className="rounded-md border border-[#DED9CE] px-4 py-2 text-xs font-medium text-[#57534E] cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-md bg-[#141413] px-5 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{editingProduct ? 'Save Product' : 'Create Product'}</span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete / Archive Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm Product Deletion"
        >
          <div className="w-full max-w-md rounded-lg border border-[#E5E2DC] bg-white p-6 shadow-xl">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 shrink-0 text-[#B91C1C]" aria-hidden="true" />
              <div>
                <h3 className="text-base font-semibold text-[#141413]">
                  Remove "{deleteTarget.name}"?
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#6B6963]">
                  Products without order history are permanently deleted. Products referenced by past
                  orders are cleanly archived to preserve financial receipts.
                </p>
              </div>
            </div>
            <div className="mt-6 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-md border border-[#DED9CE] px-4 py-2 text-xs font-medium text-[#57534E] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProduct}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#B91C1C] px-4 py-2 text-xs font-medium text-white hover:bg-[#991B1B] cursor-pointer"
              >
                <Archive className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Confirm Removal</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
