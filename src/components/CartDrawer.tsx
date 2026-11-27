import { ArrowRight, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatCurrencyExact } from '../lib/format.ts';
import type { CartItem } from '../shared/types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: number, variantLabel: string, delta: number) => void;
  onRemoveItem: (productId: number, variantLabel: string) => void;
  onProceedToCheckout: () => void;
}

const FREE_SHIPPING_THRESHOLD_CENTS = 40000;

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onProceedToCheckout,
}: CartDrawerProps) {
  if (!open) return null;

  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const remainingForFreeShipping = Math.max(0, FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents);
  const progressPct = Math.min(100, Math.round((subtotalCents / FREE_SHIPPING_THRESHOLD_CENTS) * 100));

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping Bag"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#E5E2DC] bg-[#FAF9F6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#E5E2DC] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="h-4 w-4 text-[#141413]" aria-hidden="true" />
            <h2 className="font-serif text-xl font-medium text-[#141413]">Shopping Bag</h2>
            <span className="text-xs tabular-nums text-[#6B6963]">
              ({items.reduce((acc, i) => acc + i.quantity, 0)})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="flex h-9 w-9 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F2EFE9] hover:text-[#141413] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Free Shipping Progress */}
        {items.length > 0 && (
          <div className="border-b border-[#E5E2DC] bg-[#F5F3EE] px-6 py-3">
            <p className="text-xs text-[#44403C]">
              {remainingForFreeShipping === 0
                ? 'Your order qualifies for complimentary insured courier delivery.'
                : `Add ${formatCurrencyExact(remainingForFreeShipping)} more for complimentary courier delivery.`}
            </p>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#E2DDD2]">
              <div
                className="h-full bg-[#141413] transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        )}

        {/* Line Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center py-12 text-center">
              <ShoppingBag className="h-10 w-10 text-[#C4BEB3]" aria-hidden="true" />
              <p className="mt-4 font-serif text-2xl font-medium text-[#141413]">
                Your bag is empty
              </p>
              <p className="mt-1.5 max-w-xs text-sm text-[#6B6963]">
                Explore our studio luminaires, ceramics, and acoustic editions to begin an order.
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-6 rounded-md bg-[#141413] px-5 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
              >
                Continue Browsing
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-[#E5E2DC]">
              {items.map((item) => (
                <li
                  key={`${item.productId}-${item.variantLabel}`}
                  className="flex gap-4 py-5"
                >
                  <div className="h-20 w-24 shrink-0 overflow-hidden rounded-md border border-[#E5E2DC] bg-[#F2EFE9]">
                    <ProductVisual
                      imageUrl={item.imageUrl}
                      svgMotif={item.svgMotif}
                      name={item.name}
                      className="h-full w-full"
                    />
                  </div>

                  <div className="flex flex-1 flex-col justify-between min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#141413]">
                          {item.name}
                        </p>
                        <p className="mt-0.5 text-xs text-[#6B6963]">
                          {item.variantLabel} · {item.sku}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.productId, item.variantLabel)}
                        aria-label={`Remove ${item.name}`}
                        className="text-[#8E8980] hover:text-[#B91C1C] cursor-pointer p-1"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-3 flex items-center justify-between">
                      <div className="inline-flex items-center rounded-md border border-[#DED9CE] bg-white">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(item.productId, item.variantLabel, -1)}
                          aria-label="Decrease item quantity"
                          className="flex h-7 w-7 items-center justify-center text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-medium tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= item.maxStock}
                          onClick={() => onUpdateQuantity(item.productId, item.variantLabel, 1)}
                          aria-label="Increase item quantity"
                          className="flex h-7 w-7 items-center justify-center text-[#141413] hover:bg-[#F2EFE9] disabled:opacity-35 cursor-pointer"
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>

                      <span className="text-sm font-semibold tabular-nums text-[#141413]">
                        {formatCurrencyExact(item.priceCents * item.quantity)}
                      </span>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Drawer Footer */}
        {items.length > 0 && (
          <div className="border-t border-[#E5E2DC] bg-white px-6 py-5">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6B6963]">Subtotal</span>
              <span className="text-base font-semibold tabular-nums text-[#141413]">
                {formatCurrencyExact(subtotalCents)}
              </span>
            </div>
            <p className="mt-1 text-xs text-[#7D7971]">
              Shipping and estimated taxes calculated at checkout.
            </p>
            <button
              type="button"
              onClick={onProceedToCheckout}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-md bg-[#141413] px-5 py-3 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#2C2A27] cursor-pointer"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
