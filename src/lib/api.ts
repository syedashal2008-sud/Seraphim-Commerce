import type {
  AdminAnalytics,
  Category,
  FulfillmentStatus,
  InventoryLog,
  Order,
  Product,
  ProductStatus,
  ProductVariant,
  SvgMotif,
  User,
} from '../shared/types.ts';

// Keep auth token strictly in JS memory (never localStorage or sessionStorage)
let authToken: string | null = null;

export function setAuthToken(token: string | null): void {
  authToken = token;
}

export function getAuthToken(): string | null {
  return authToken;
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (authToken) {
    headers.set('Authorization', `Bearer ${authToken}`);
  }

  const response = await fetch(`/api${path}`, {
    ...init,
    headers,
  });

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    const message = typeof data.error === 'string' ? data.error : `Request failed (${response.status})`;
    throw new Error(message);
  }
  return data as T;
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

export const api = {
  getAdminStatus: () =>
    request<{ configured: boolean; usesEnvPasscode: boolean }>('/auth/admin-status'),

  setupAdmin: (payload: { name: string; email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/setup-admin', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  adminLogin: (payload: { passcode?: string; email?: string; password?: string }) =>
    request<{ user: User; token: string }>('/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  register: (payload: { name: string; email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  login: (payload: { email: string; password: string }) =>
    request<{ user: User; token: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCategories: () => request<{ categories: Category[] }>('/categories'),

  getProducts: (params?: {
    search?: string;
    category?: string;
    sort?: string;
    inStock?: boolean;
    includeInactive?: boolean;
  }) => {
    const qs = new URLSearchParams();
    if (params?.search) qs.set('search', params.search);
    if (params?.category && params.category !== 'all') qs.set('category', params.category);
    if (params?.sort) qs.set('sort', params.sort);
    if (params?.inStock) qs.set('inStock', 'true');
    if (params?.includeInactive) qs.set('includeInactive', 'true');
    const query = qs.toString();
    return request<{ products: Product[] }>(`/products${query ? `?${query}` : ''}`);
  },

  getWishlist: () => request<{ productIds: number[]; products: Product[] }>('/wishlist'),

  addToWishlist: (productId: number) =>
    request<{ saved: boolean; productId: number }>(`/wishlist/${productId}`, {
      method: 'POST',
    }),

  removeFromWishlist: (productId: number) =>
    request<{ saved: boolean; productId: number }>(`/wishlist/${productId}`, {
      method: 'DELETE',
    }),

  placeOrder: (payload: OrderCheckoutPayload) =>
    request<{ order: Order }>('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getMyOrders: () => request<{ orders: Order[] }>('/orders'),

  lookupOrder: (orderNumber: string, email: string) =>
    request<{ order: Order }>(
      `/orders/${encodeURIComponent(orderNumber)}?email=${encodeURIComponent(email)}`,
    ),

  // Admin endpoints
  getAdminAnalytics: () => request<{ analytics: AdminAnalytics }>('/admin/analytics'),

  createProduct: (payload: ProductPayload) =>
    request<{ product: Product }>('/admin/products', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateProduct: (id: number, payload: Partial<ProductPayload>) =>
    request<{ product: Product }>(`/admin/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  adjustStock: (id: number, payload: { stock?: number; delta?: number; reason?: string }) =>
    request<{ product: Product }>(`/admin/products/${id}/stock`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  deleteProduct: (id: number) =>
    request<{ deleted: boolean; archived: boolean; message?: string }>(`/admin/products/${id}`, {
      method: 'DELETE',
    }),

  createCategory: (payload: { name: string; description: string; sortOrder: number }) =>
    request<{ category: Category }>('/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  updateCategory: (id: number, payload: { name: string; description: string; sortOrder: number }) =>
    request<{ category: Category }>(`/admin/categories/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    }),

  deleteCategory: (id: number) =>
    request<{ deleted: boolean }>(`/admin/categories/${id}`, {
      method: 'DELETE',
    }),

  getAdminOrders: (params?: { status?: string; search?: string }) => {
    const qs = new URLSearchParams();
    if (params?.status && params.status !== 'all') qs.set('status', params.status);
    if (params?.search) qs.set('search', params.search);
    const query = qs.toString();
    return request<{ orders: Order[] }>(`/admin/orders${query ? `?${query}` : ''}`);
  },

  updateOrderStatus: (id: number, status: FulfillmentStatus) =>
    request<{ order: Order }>(`/admin/orders/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),

  getInventoryLogs: () => request<{ logs: InventoryLog[] }>('/admin/inventory-logs'),
};
