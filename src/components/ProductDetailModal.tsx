import { Check, Heart, Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatCurrency } from '../lib/format.ts';
import type { Product } from '../shared/types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface ProductDetailModalProps {
  product: Product | null;
  isWishlisted: boolean;
  isAdmin?: boolean;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number, variantLabel: string) => void;
  onToggleWishlist: (productId: number) => void;
}

export function ProductDetailModal({
  product,
  isWishlisted,
  isAdmin = false,
  onClose,
  onAddToCart,
  onToggleWishlist,
}: ProductDetailModalProps) {
  const [selectedVariant, setSelectedVariant] = useState<string>('Standard');
  const [quantity, setQuantity] = useState<number>(1);
  const [justAdded, setJustAdded] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants[0]?.label ?? 'Standard');
      setQuantity(1);
      setJustAdded(false);
    }
  }, [product]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    if (product) {
      window.addEventListener('keydown', handleKey);
    }
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const isOut = product.stock === 0;
  const isLow = product.stock > 0 && product.stock <= product.lowStockThreshold;

  const handleAdd = () => {
    if (isOut) return;
    onAddToCart(product, quantity, selectedVariant);
    setJustAdded(true);
    window.setTimeout(() => setJustAdded(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute right-4 top-4 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E2DC] bg-white text-[#141413] hover:bg-[#F2EFE9] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left Column: Studio Visual & Technical Specifications */}
          <div className="border-b border-[#E5E2DC] bg-[#F3F0EA] p-6 sm:p-8 lg:col-span-6 lg:border-b-0 lg:border-r">
            <div className="aspect-[4/3] w-full overflow-hidden rounded-md border border-[#E5E2DC] bg-white">
              <ProductVisual
                imageUrl={product.imageUrl}
                svgMotif={product.svgMotif}
                name={product.name}
                className="h-full w-full"
              />
            </div>

            <div className="mt-6 space-y-3 border-t border-[#E2DDD2] pt-5 text-xs">
              <div className="flex items-start justify-between gap-4">
                <span className="text-[#6B6963] uppercase tracking-wider">Reference SKU</span>
                <span className="font-mono font-medium text-[#141413]">{product.sku}</span>
              </div>
              {product.dimensions && (
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#6B6963] uppercase tracking-wider">Dimensions</span>
                  <span className="text-right font-medium text-[#141413]">{product.dimensions}</span>
                </div>
              )}
              {product.materials && (
                <div className="flex items-start justify-between gap-4">
                  <span className="text-[#6B6963] uppercase tracking-wider">Materials</span>
                  <span className="text-right font-medium text-[#141413]">{product.materials}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Contiguous Purchase Module */}
          <div className="flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#6B6963]">
                <span className="uppercase tracking-wider">{product.categoryName}</span>
                <span aria-hidden="true">·</span>
                <span
                  className={`font-medium ${
                    isOut ? 'text-[#B91C1C]' : isLow ? 'text-[#9A5B13]' : 'text-[#166534]'
                  }`}
                >
                  {isOut
                    ? 'Currently Out of Stock'
                    : isLow
                      ? `Low Stock · ${product.stock} remaining`
                      : `In Stock · ${product.stock} ready to ship`}
                </span>
              </div>

              <h2
                id="pdp-title"
                className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#141413]"
              >
                {product.name}
              </h2>

              <div className="mt-3 flex items-baseline gap-3">
                <span className="text-2xl font-semibold tabular-nums text-[#141413]">
                  {formatCurrency(product.priceCents)}
                </span>
                {product.compareAtCents !== null && product.compareAtCents > product.priceCents && (
                  <span className="text-sm tabular-nums text-[#8E8980] line-through">
                    {formatCurrency(product.compareAtCents)}
                  </span>
                )}
              </div>

              <p className="mt-5 text-[15px] leading-relaxed text-[#44403C]">
                {product.description || product.shortDescription}
              </p>

              {/* Variant Selector */}
              {product.variants.length > 0 && (
                <div className="mt-7">
                  <p className="text-xs font-medium uppercase tracking-wider text-[#6B6963]">
                    Finish / Edition:{' '}
                    <span className="text-[#141413] normal-case tracking-normal">
                      {selectedVariant}
                    </span>
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2.5">
                    {product.variants.map((v) => {
                      const active = selectedVariant === v.label;
                      return (
                        <button
                          key={v.label}
                          type="button"
                          onClick={() => setSelectedVariant(v.label)}
                          className={`inline-flex items-center gap-2 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                              : 'border-[#DED9CE] bg-white text-[#141413] hover:border-[#8C867B]'
                          }`}
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-black/15"
                            style={{ backgroundColor: v.swatchHex }}
                            aria-hidden="true"
                          />
                          <span>{v.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Purchase Actions */}
            <div className="mt-8 border-t border-[#E5E2DC] pt-6">
              {isAdmin ? (
                <div className="rounded-md border border-[#E5E2DC] bg-[#F5F3EE] p-4 text-xs leading-relaxed text-[#57534E]">
                  <p className="font-semibold text-[#141413]">Administrator Catalog Preview</p>
                  <p className="mt-1">
                    Administrator accounts manage products and inventory only. Shopping and order
                    placement are disabled for admin sessions.
                  </p>
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3">
                    {/* Quantity Stepper */}
                    <div className="inline-flex items-center rounded-md border border-[#DED9CE] bg-white">
                      <button
                        type="button"
                        disabled={isOut || quantity <= 1}
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="flex h-11 w-10 items-center justify-center text-[#141413] hover:bg-[#F2EFE9] disabled:opacity-40 cursor-pointer"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="w-10 text-center text-sm font-medium tabular-nums text-[#141413]">
                        {isOut ? 0 : quantity}
                      </span>
                      <button
                        type="button"
                        disabled={isOut || quantity >= product.stock}
                        onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                        aria-label="Increase quantity"
                        className="flex h-11 w-10 items-center justify-center text-[#141413] hover:bg-[#F2EFE9] disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Primary Add to Bag */}
                    <button
                      type="button"
                      disabled={isOut}
                      onClick={handleAdd}
                      className="flex-1 inline-flex h-11 items-center justify-center gap-2 rounded-md bg-[#141413] px-6 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#2C2A27] disabled:cursor-not-allowed disabled:bg-[#A8A29E] cursor-pointer whitespace-nowrap"
                    >
                      {justAdded ? (
                        <>
                          <Check className="h-4 w-4" aria-hidden="true" />
                          <span>Added to Bag</span>
                        </>
                      ) : isOut ? (
                        <span>Out of Stock</span>
                      ) : (
                        <span>
                          Add to Bag — {formatCurrency(product.priceCents * quantity)}
                        </span>
                      )}
                    </button>

                    {/* Save to Wishlist */}
                    <button
                      type="button"
                      onClick={() => onToggleWishlist(product.id)}
                      aria-label={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                      className={`inline-flex h-11 w-11 items-center justify-center rounded-md border transition-colors cursor-pointer ${
                        isWishlisted
                          ? 'border-[#8B5E34] bg-[#8B5E34]/10 text-[#8B5E34]'
                          : 'border-[#DED9CE] bg-white text-[#141413] hover:border-[#141413]'
                      }`}
                    >
                      <Heart className={`h-4 w-4 ${isWishlisted ? 'fill-[#8B5E34]' : ''}`} />
                    </button>
                  </div>
                  <p className="mt-3 text-xs text-[#6B6963]">
                    Complimentary insured courier delivery on orders over $400. 30-day atelier return policy.
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
