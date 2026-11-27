import { ArrowLeft, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import { formatCurrency } from '../lib/format.ts';
import type { Product } from '../shared/types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface WishlistViewProps {
  products: Product[];
  onBackToCatalog: () => void;
  onSelectProduct: (product: Product) => void;
  onMoveToBag: (product: Product) => void;
  onRemoveFromWishlist: (productId: number) => void;
}

export function WishlistView({
  products,
  onBackToCatalog,
  onSelectProduct,
  onMoveToBag,
  onRemoveFromWishlist,
}: WishlistViewProps) {
  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E2DC] pb-6 sm:flex-row sm:items-end">
        <div>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B6963] hover:text-[#141413] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Catalog</span>
          </button>
          <h1 className="mt-2 font-serif text-3xl font-medium text-[#141413] sm:text-4xl">
            Saved Wishlist
          </h1>
        </div>
        <p className="text-sm tabular-nums text-[#6B6963]">
          {products.length} saved edition{products.length === 1 ? '' : 's'}
        </p>
      </div>

      {products.length === 0 ? (
        <div className="mt-12 rounded-md border border-[#E5E2DC] bg-white px-6 py-16 text-center">
          <Heart className="mx-auto h-9 w-9 text-[#C4BEB3]" aria-hidden="true" />
          <p className="mt-4 font-serif text-2xl font-medium text-[#141413]">
            Your wishlist is currently empty
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#6B6963]">
            Select the heart icon on any studio piece to curate objects for future projects or residences.
          </p>
          <button
            type="button"
            onClick={onBackToCatalog}
            className="mt-6 rounded-md bg-[#141413] px-5 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
          >
            Explore Catalog
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-7 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const isOut = product.stock === 0;
            return (
              <article
                key={product.id}
                className="flex flex-col rounded-md border border-[#E5E2DC] bg-white p-4"
              >
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="aspect-[4/3] w-full overflow-hidden rounded-sm bg-[#F2EFE9] cursor-pointer"
                >
                  <ProductVisual
                    imageUrl={product.imageUrl}
                    svgMotif={product.svgMotif}
                    name={product.name}
                    className="h-full w-full"
                  />
                </button>

                <div className="mt-4 flex items-center justify-between text-xs text-[#6B6963]">
                  <span className="uppercase tracking-wider">{product.categoryName}</span>
                  <span className={isOut ? 'text-[#B91C1C]' : 'text-[#166534]'}>
                    {isOut ? 'Out of Stock' : `${product.stock} Available`}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="mt-1.5 text-left text-base font-semibold text-[#141413] hover:text-[#8B5E34] cursor-pointer"
                >
                  {product.name}
                </button>

                <p className="mt-1 text-sm font-semibold tabular-nums text-[#141413]">
                  {formatCurrency(product.priceCents)}
                </p>

                <div className="mt-4 flex items-center gap-2 pt-3 border-t border-[#F0ECE4]">
                  <button
                    type="button"
                    disabled={isOut}
                    onClick={() => onMoveToBag(product)}
                    className="flex-1 inline-flex items-center justify-center gap-2 rounded-md bg-[#141413] px-4 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] disabled:bg-[#A8A29E] disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isOut ? 'Sold Out' : 'Move to Bag'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveFromWishlist(product.id)}
                    aria-label={`Remove ${product.name} from wishlist`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#DED9CE] text-[#6B6963] hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
