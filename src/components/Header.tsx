import { LogOut, Menu, ShoppingBag, X } from 'lucide-react';
import { useState } from 'react';
import type { User } from '../shared/types.ts';

export type AppView = 'storefront' | 'wishlist' | 'orders' | 'admin';

interface HeaderProps {
  currentView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  wishlistCount: number;
  user: User | null;
  onOpenCart: () => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export function Header({
  currentView,
  onNavigate,
  cartCount,
  wishlistCount,
  user,
  onOpenCart,
  onOpenAuth,
  onSignOut,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const isAdmin = user?.role === 'admin';

  const handleNav = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  const linkClass = (active: boolean) =>
    `text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 py-1 border-b ${
      active
        ? 'text-[#141413] border-[#141413]'
        : 'text-[#6B6963] border-transparent hover:text-[#141413] hover:border-[#D4CFC5]'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-[#E5E2DC] bg-[#FAF9F6]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <button
          type="button"
          onClick={() => handleNav(isAdmin ? 'admin' : 'storefront')}
          className="font-serif text-2xl font-semibold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#141413]"
        >
          Seraphim
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Primary Navigation">
          <button
            type="button"
            onClick={() => handleNav('storefront')}
            className={`${linkClass(currentView === 'storefront')} cursor-pointer`}
          >
            Catalog
          </button>
          {!isAdmin && (
            <>
              <button
                type="button"
                onClick={() => handleNav('wishlist')}
                className={`${linkClass(currentView === 'wishlist')} cursor-pointer`}
              >
                Wishlist{wishlistCount > 0 ? ` (${wishlistCount})` : ''}
              </button>
              <button
                type="button"
                onClick={() => handleNav('orders')}
                className={`${linkClass(currentView === 'orders')} cursor-pointer`}
              >
                Orders
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onOpenAuth();
            }}
            className={`${linkClass(false)} cursor-pointer max-w-[160px] truncate`}
          >
            {user ? user.name.split(' ')[0] : 'Account'}
          </button>
        </nav>

        {/* Zone 3: 1 Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          {isAdmin ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 rounded-md border border-[#DED9CE] bg-white px-4 py-2 text-xs font-medium text-[#141413] transition-colors duration-150 hover:border-[#141413] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413]"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenCart}
              className="inline-flex items-center gap-2 rounded-md bg-[#141413] px-4 py-2 text-xs font-medium text-[#FAF9F6] transition-colors duration-150 hover:bg-[#2C2A27] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413]"
            >
              <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="tabular-nums">Bag ({cartCount})</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex md:hidden h-10 w-10 items-center justify-center rounded-md border border-[#E5E2DC] text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileMenuOpen && (
        <div className="border-t border-[#E5E2DC] bg-[#FAF9F6] px-4 py-3 md:hidden">
          <div className="flex flex-col gap-1">
            <button
              type="button"
              onClick={() => handleNav('storefront')}
              className="flex items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium text-[#141413] hover:bg-[#F2EFE9]"
            >
              <span>Catalog</span>
            </button>
            {!isAdmin && (
              <>
                <button
                  type="button"
                  onClick={() => handleNav('wishlist')}
                  className="flex items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium text-[#141413] hover:bg-[#F2EFE9]"
                >
                  <span>Wishlist</span>
                  <span className="tabular-nums text-xs text-[#6B6963]">{wishlistCount}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleNav('orders')}
                  className="flex items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium text-[#141413] hover:bg-[#F2EFE9]"
                >
                  <span>Orders</span>
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth();
              }}
              className="flex items-center justify-between rounded-md px-3 py-2.5 text-left text-sm font-medium text-[#141413] hover:bg-[#F2EFE9]"
            >
              <span>{user ? `Account (${user.name})` : 'Sign In / Register'}</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
