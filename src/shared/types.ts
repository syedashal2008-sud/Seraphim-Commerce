export type UserRole = 'customer' | 'admin';

export type ProductStatus = 'active' | 'draft' | 'archived';

export type FulfillmentStatus =
  | 'pending'
  | 'processing'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export type SvgMotif =
  | 'sconce'
  | 'carafe'
  | 'turntable'
  | 'incense'
  | 'tray'
  | 'monolith';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  createdAt: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  productCount?: number;
}

export interface ProductVariant {
  label: string;
  skuSuffix: string;
  swatchHex: string;
}

export interface Product {
  id: number;
  sku: string;
  name: string;
  slug: string;
  categoryId: number;
  categoryName: string;
  categorySlug: string;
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
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: number;
  sku: string;
  name: string;
  categoryName: string;
  variantLabel: string;
  priceCents: number;
  quantity: number;
  maxStock: number;
  imageUrl: string | null;
  svgMotif: SvgMotif;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productSku: string;
  variantLabel: string;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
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
  subtotalCents: number;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  fulfillmentStatus: FulfillmentStatus;
  notes: string;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface InventoryLog {
  id: number;
  productId: number;
  productName: string;
  productSku: string;
  delta: number;
  previousStock: number;
  newStock: number;
  reason: string;
  actorEmail: string;
  createdAt: string;
}

export interface AdminAnalytics {
  totalRevenueCents: number;
  totalOrders: number;
  averageOrderValueCents: number;
  activeProductsCount: number;
  lowStockCount: number;
  outOfStockCount: number;
  pendingFulfillmentCount: number;
  revenueByCategory: Array<{
    categoryName: string;
    revenueCents: number;
    unitsSold: number;
  }>;
  ordersByStatus: Array<{
    status: FulfillmentStatus;
    count: number;
  }>;
  lowStockProducts: Product[];
  recentOrders: Order[];
}
