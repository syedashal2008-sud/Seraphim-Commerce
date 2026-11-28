import { lazy, Suspense, useCallback, useMemo, useState } from 'react';
import { CatalogSection } from './components/CatalogSection.tsx';
import { Footer } from './components/Footer.tsx';
import { Header, type AppView } from './components/Header.tsx';
import { HeroSection } from './components/HeroSection.tsx';
import { api, getCategoriesSync, getProductsSync, setAuthToken } from './lib/api.ts';
import type { CartItem, Category, Order, Product, User } from './shared/types.ts';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard.tsx').then((m) => ({ default: m.AdminDashboard })),
);
const AuthModal = lazy(() =>
  import('./components/AuthModal.tsx').then((m) => ({ default: m.AuthModal })),
);
const CartDrawer = lazy(() =>
  import('./components/CartDrawer.tsx').then((m) => ({ default: m.CartDrawer })),
);
const CheckoutModal = lazy(() =>
  import('./components/CheckoutModal.tsx').then((m) => ({ default: m.CheckoutModal })),
);
const OrdersView = lazy(() =>
  import('./components/OrdersView.tsx').then((m) => ({ default: m.OrdersView })),
);
const ProductDetailModal = lazy(() =>
  import('./components/ProductDetailModal.tsx').then((m) => ({ default: m.ProductDetailModal })),
);
const WishlistView = lazy(() =>
  import('./components/WishlistView.tsx').then((m) => ({ default: m.WishlistView })),
);

export default function App() {
  const [currentView, setCurrentView] = useState<AppView>('storefront');
  const [user, setUser] = useState<User | null>(null);

  // Synchronous initial state for instant first paint (zero startup delay)
  const [categories, setCategories] = useState<Category[]>(() => getCategoriesSync());
  const [allActiveProducts, setAllActiveProducts] = useState<Product[]>(() =>
    getProductsSync({ sort: 'featured' }),
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [sortBy, setSortBy] = useState('featured');
  const [inStockOnly, setInStockOnly] = useState(false);

  // Interactive Drawers & Modals
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register' | 'admin'>('login');

  // Cart, Wishlist & Session Orders
  const [cartItems, setCartItems] = useState<CartItem[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [sessionOrders, setSessionOrders] = useState<Order[]>([]);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const notify = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => setToastMessage(null), 2800);
  }, []);

  const refreshCatalog = useCallback(() => {
    setCategories(getCategoriesSync());
    setAllActiveProducts(getProductsSync({ sort: 'featured' }));
  }, []);

  const catalogProducts = useMemo(() => {
    const search = searchQuery.trim().toLowerCase();
    let list = allActiveProducts.filter((p) => {
      if (selectedCategory !== 'all' && p.categorySlug !== selectedCategory) return false;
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
      if (sortBy === 'price_asc') return a.priceCents - b.priceCents || a.id - b.id;
      if (sortBy === 'price_desc') return b.priceCents - a.priceCents || a.id - b.id;
      if (sortBy === 'newest') return b.id - a.id;
      if (sortBy === 'name_asc') return a.name.localeCompare(b.name);
      return Number(b.featured) - Number(a.featured) || a.id - b.id;
    });

    return list;
  }, [allActiveProducts, searchQuery, selectedCategory, sortBy, inStockOnly]);

  const handleAuthenticated = async (authedUser: User, token: string) => {
    setAuthToken(token);
    setUser(authedUser);
    if (authedUser.role === 'admin') {
      setCartItems([]);
      setWishlistIds([]);
      setCartOpen(false);
      setCheckoutOpen(false);
      setCurrentView('admin');
      notify(`Signed in as ${authedUser.name}`);
      return;
    }
    notify(`Signed in as ${authedUser.name}`);

    if (authedUser.id > 0) {
      try {
        for (const pid of wishlistIds) {
          await api.addToWishlist(pid);
        }
        const wl = await api.getWishlist();
        setWishlistIds(wl.productIds);
      } catch {
        // Ignore non-critical wishlist sync failure
      }
    }
  };

  const handleSignOut = () => {
    setAuthToken(null);
    setUser(null);
    setWishlistIds([]);
    if (currentView === 'admin') {
      setCurrentView('storefront');
    }
    notify('Signed out');
  };

  const handleAddToCart = (product: Product, quantity = 1, variantLabel?: string) => {
    if (user?.role === 'admin') {
      notify('Administrator accounts cannot place orders.');
      return;
    }
    if (product.stock <= 0) {
      notify('This item is currently out of stock.');
      return;
    }

    const chosenVariant = variantLabel || product.variants[0]?.label || 'Standard';

    setCartItems((prev) => {
      const existingIdx = prev.findIndex(
        (i) => i.productId === product.id && i.variantLabel === chosenVariant,
      );
      if (existingIdx >= 0) {
        const updated = [...prev];
        const current = updated[existingIdx];
        const nextQty = Math.min(product.stock, current.quantity + quantity);
        updated[existingIdx] = { ...current, quantity: nextQty, maxStock: product.stock };
        return updated;
      }
      return [
        ...prev,
        {
          productId: product.id,
          sku: product.sku,
          name: product.name,
          categoryName: product.categoryName,
          variantLabel: chosenVariant,
          priceCents: product.priceCents,
          quantity: Math.min(quantity, product.stock),
          maxStock: product.stock,
          imageUrl: product.imageUrl,
          svgMotif: product.svgMotif,
        },
      ];
    });
    setCartOpen(true);
  };

  const handleUpdateCartQuantity = (
    productId: number,
    variantLabel: string,
    delta: number,
  ) => {
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.productId === productId && item.variantLabel === variantLabel) {
            const nextQty = item.quantity + delta;
            if (nextQty <= 0) return null;
            return { ...item, quantity: Math.min(item.maxStock, nextQty) };
          }
          return item;
        })
        .filter((item): item is CartItem => item !== null),
    );
  };

  const handleRemoveCartItem = (productId: number, variantLabel: string) => {
    setCartItems((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variantLabel === variantLabel)),
    );
  };

  const handleToggleWishlist = async (productId: number) => {
    if (user?.role === 'admin') {
      notify('Administrator accounts cannot save wishlist items.');
      return;
    }
    const isCurrentlySaved = wishlistIds.includes(productId);
    setWishlistIds((prev) =>
      isCurrentlySaved ? prev.filter((id) => id !== productId) : [...prev, productId],
    );

    if (user && user.id > 0) {
      try {
        if (isCurrentlySaved) {
          await api.removeFromWishlist(productId);
        } else {
          await api.addToWishlist(productId);
        }
      } catch {
        // Keep optimistic state
      }
    }
    notify(isCurrentlySaved ? 'Removed from wishlist' : 'Saved to wishlist');
  };

  const handleOrderSuccess = (order: Order) => {
    setCartItems([]);
    setSessionOrders((prev) => [order, ...prev]);
    refreshCatalog();
  };

  const wishlistProducts = useMemo(
    () => allActiveProducts.filter((p) => wishlistIds.includes(p.id)),
    [allActiveProducts, wishlistIds],
  );

  const cartCount = useMemo(
    () => cartItems.reduce((sum, item) => sum + item.quantity, 0),
    [cartItems],
  );

  const handleExploreCatalog = () => {
    setCurrentView('storefront');
    window.setTimeout(() => {
      document.getElementById('catalog-section')?.scrollIntoView({ behavior: 'smooth' });
    }, 60);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#141413]">
      <Header
        currentView={currentView}
        onNavigate={(view) => {
          setCurrentView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        cartCount={cartCount}
        wishlistCount={wishlistIds.length}
        user={user}
        onOpenCart={() => {
          if (user?.role === 'admin') return;
          setCartOpen(true);
        }}
        onOpenAuth={() => {
          setAuthInitialMode('login');
          setAuthModalOpen(true);
        }}
        onSignOut={handleSignOut}
      />

      <div className="flex-1">
        {currentView === 'storefront' && (
          <>
            <HeroSection
              onExploreCatalog={handleExploreCatalog}
              totalProducts={allActiveProducts.length}
            />

            <CatalogSection
              products={catalogProducts}
              categories={categories}
              loading={false}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              selectedCategory={selectedCategory}
              onSelectCategory={setSelectedCategory}
              sortBy={sortBy}
              onSortChange={setSortBy}
              inStockOnly={inStockOnly}
              onToggleInStock={() => setInStockOnly((v) => !v)}
              wishlistIds={wishlistIds}
              isAdmin={user?.role === 'admin'}
              onToggleWishlist={handleToggleWishlist}
              onSelectProduct={setSelectedProduct}
              onQuickAddToCart={(p) => handleAddToCart(p, 1)}
            />

            {/* Editorial Provenance Section */}
            <section className="border-t border-[#E5E2DC] bg-white">
              <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-14 sm:px-6 md:grid-cols-3 lg:px-8">
                <div>
                  <p className="text-xs font-medium uppercase tracking-widest text-[#6B6963]">
                    01. Material Integrity
                  </p>
                  <h3 className="mt-2 font-serif text-2xl font-medium text-[#141413]">
                    Raw Stone, Cast Bronze &amp; Kiln Clay
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6B6963]">
                    Every luminaire, vessel, and acoustic cabinet is milled or thrown without
                    synthetic veneers, developing a natural patina over decades of service.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-widest text-[#6B6963]">
                    02. Live Studio Allocation
                  </p>
                  <h3 className="mt-2 font-serif text-2xl font-medium text-[#141413]">
                    Verified Stock &amp; Dispatch
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6B6963]">
                    Availability reflects real-time workshop inventory. Each order locks unit
                    allocation atomically upon confirmation with full fulfillment tracking.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-widest text-[#6B6963]">
                    03. Architectural Courier
                  </p>
                  <h3 className="mt-2 font-serif text-2xl font-medium text-[#141413]">
                    Insured Global Delivery
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#6B6963]">
                    Orders above $400 ship complimentary via insured ground courier in custom
                    recyclable timber and molded pulp crating.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        <Suspense
          fallback={
            <div className="mx-auto max-w-7xl px-4 py-16 text-sm text-[#6B6963] sm:px-6 lg:px-8">
              Loading view...
            </div>
          }
        >
          {currentView === 'wishlist' && (
            <WishlistView
              products={wishlistProducts}
              onBackToCatalog={() => setCurrentView('storefront')}
              onSelectProduct={setSelectedProduct}
              onMoveToBag={(p) => handleAddToCart(p, 1)}
              onRemoveFromWishlist={handleToggleWishlist}
            />
          )}

          {currentView === 'orders' && (
            <OrdersView
              user={user}
              recentSessionOrders={sessionOrders}
              onBackToCatalog={() => setCurrentView('storefront')}
              onOpenAuth={() => {
                setAuthInitialMode('login');
                setAuthModalOpen(true);
              }}
            />
          )}

          {currentView === 'admin' && (
            <AdminDashboard
              user={user}
              onRequireAdminAuth={() => {
                setAuthInitialMode('admin');
                setAuthModalOpen(true);
              }}
              onCatalogMutated={refreshCatalog}
            />
          )}
        </Suspense>
      </div>

      <Footer
        onNavigate={(view) => {
          setCurrentView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenAuth={() => {
          setAuthInitialMode('login');
          setAuthModalOpen(true);
        }}
      />

      {/* Lazy-mounted Interactive Modals & Drawers */}
      <Suspense fallback={null}>
        {selectedProduct && (
          <ProductDetailModal
            product={selectedProduct}
            isWishlisted={wishlistIds.includes(selectedProduct.id)}
            isAdmin={user?.role === 'admin'}
            onClose={() => setSelectedProduct(null)}
            onAddToCart={handleAddToCart}
            onToggleWishlist={handleToggleWishlist}
          />
        )}

        {cartOpen && (
          <CartDrawer
            open={cartOpen}
            items={cartItems}
            onClose={() => setCartOpen(false)}
            onUpdateQuantity={handleUpdateCartQuantity}
            onRemoveItem={handleRemoveCartItem}
            onProceedToCheckout={() => {
              setCartOpen(false);
              setCheckoutOpen(true);
            }}
          />
        )}

        {checkoutOpen && (
          <CheckoutModal
            open={checkoutOpen}
            items={cartItems}
            user={user}
            onClose={() => setCheckoutOpen(false)}
            onOrderSuccess={handleOrderSuccess}
          />
        )}

        {authModalOpen && (
          <AuthModal
            open={authModalOpen}
            user={user}
            initialMode={authInitialMode}
            onClose={() => setAuthModalOpen(false)}
            onAuthenticated={handleAuthenticated}
            onSignOut={handleSignOut}
            onOpenAdminDashboard={() => setCurrentView('admin')}
          />
        )}
      </Suspense>

      {/* Subtle Floating Feedback */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-md bg-[#141413] px-4 py-2.5 text-xs font-medium text-[#FAF9F6] shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
