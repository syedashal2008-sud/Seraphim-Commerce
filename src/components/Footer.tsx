import type { AppView } from './Header.tsx';

interface FooterProps {
  onNavigate: (view: AppView) => void;
  onOpenAuth: () => void;
}

export function Footer({ onNavigate, onOpenAuth }: FooterProps) {
  return (
    <footer className="border-t border-[#E5E2DC] bg-[#F5F3EE]">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
          <div className="md:col-span-5">
            <p className="font-serif text-2xl font-semibold text-[#141413]">Seraphim Commerce</p>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-[#6B6963]">
              Architectural lighting, stoneware ceramics, acoustic hardware, and interior
              apothecary crafted with verified provenance and real-time studio inventory.
            </p>
          </div>

          <div className="md:col-span-3">
            <p className="text-xs font-semibold tracking-wider text-[#141413] uppercase">
              Storefront
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[#6B6963]">
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('storefront')}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  All Editions
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('wishlist')}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Saved Wishlist
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Order History &amp; Tracking
                </button>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4">
            <p className="text-xs font-semibold tracking-wider text-[#141413] uppercase">
              Client &amp; Operations
            </p>
            <ul className="mt-3 space-y-2 text-sm text-[#6B6963]">
              <li>
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Client Account Sign In
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="hover:text-[#141413] cursor-pointer"
                >
                  Inventory &amp; Order Administration
                </button>
              </li>
              <li className="text-xs text-[#7D7971] pt-1">
                Complimentary ground courier on orders over $400 · 48-hour atelier dispatch
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#E5E2DC] pt-6 text-xs text-[#7D7971] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} Seraphim Commerce. Storefront &amp; Inventory Engine.</p>
          <p>San Francisco · New York · Zurich</p>
        </div>
      </div>
    </footer>
  );
}
