import { ArrowUpDown, Heart, Plus, Search, X } from 'lucide-react';
import { formatCurrency } from '../lib/format.ts';
import type { Category, Product } from '../shared/types.ts';
import { ProductVisual } from './ProductVisual.tsx';

interface CatalogSectionProps {
  products: Product[];
  categories: Category[];
  loading: boolean;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  selectedCategory: string;
  onSelectCategory: (slug: string) => void;
  sortBy: string;
  onSortChange: (sort: string) => void;
  inStockOnly: boolean;
  onToggleInStock: () => void;
  wishlistIds: number[];
  isAdmin?: boolean;
  onToggleWishlist: (productId: number) => void;
  onSelectProduct: (product: Product) => void;
  onQuickAddToCart: (product: Product) => void;
}

export function CatalogSection({
  products,
  categories,
  loading,
  searchQuery,
  onSearchChange,
  selectedCategory,
  onSelectCategory,
  sortBy,
  onSortChange,
  inStockOnly,
  onToggleInStock,
  wishlistIds,
  isAdmin = false,
  onToggleWishlist,
  onSelectProduct,
  onQuickAddToCart,
}: CatalogSectionProps) {
  return (
    <section id="catalog-section" className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
      {/* Section Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E2DC] pb-6 md:flex-row md:items-end">
        <div>
          <p className="text-xs font-medium tracking-widest text-[#6B6963] uppercase">
            Permanent &amp; Seasonal Collection
          </p>
          <h2 className="mt-2 font-serif text-3xl font-medium tracking-tight text-[#141413] sm:text-4xl">
            Curated Studio Catalog
          </h2>
        </div>
        <p className="text-sm tabular-nums text-[#6B6963]">
          {loading ? 'Updating catalog...' : `${products.length} object${products.length === 1 ? '' : 's'} available`}
        </p>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        {/* Category Segmented Tabs */}
        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F2EFE9] p-1"
          role="tablist"
          aria-label="Filter products by category"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => onSelectCategory('all')}
            className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
              selectedCategory === 'all'
                ? 'bg-[#FFFFFF] text-[#141413] shadow-xs'
                : 'text-[#6B6963] hover:text-[#141413]'
            }`}
          >
            All Editions
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.slug}
              onClick={() => onSelectCategory(cat.slug)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
                selectedCategory === cat.slug
                  ? 'bg-[#FFFFFF] text-[#141413] shadow-xs'
                  : 'text-[#6B6963] hover:text-[#141413]'
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Search, In-Stock & Sort Controls */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[210px] sm:w-64 sm:flex-initial">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#827E76]"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search name, SKU, material..."
              aria-label="Search products"
              className="w-full rounded-md border border-[#DED9CE] bg-white py-2 pl-9 pr-8 text-sm text-[#141413] placeholder:text-[#8E8980] focus:border-[#141413] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#827E76] hover:text-[#141413] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onToggleInStock}
            aria-pressed={inStockOnly}
            className={`rounded-md border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              inStockOnly
                ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                : 'border-[#DED9CE] bg-white text-[#57534E] hover:border-[#141413] hover:text-[#141413]'
            }`}
          >
            In Stock Only
          </button>

          <div className="relative flex items-center">
            <ArrowUpDown
              className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#6B6963]"
              aria-hidden="true"
            />
            <select
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
              aria-label="Sort products"
              className="appearance-none rounded-md border border-[#DED9CE] bg-white py-2 pl-8 pr-8 text-xs font-medium text-[#141413] focus:border-[#141413] focus:outline-none cursor-pointer"
            >
              <option value="featured">Featured Order</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="newest">Newest Arrivals</option>
              <option value="name_asc">Alphabetical A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Product Grid */}
      {loading ? (
        <div className="mt-8 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="animate-pulse">
              <div className="aspect-[4/3] w-full rounded-md bg-[#ECE8DF]" />
              <div className="mt-4 h-3 w-28 rounded bg-[#ECE8DF]" />
              <div className="mt-2 h-5 w-3/4 rounded bg-[#ECE8DF]" />
              <div className="mt-2 h-4 w-1/3 rounded bg-[#ECE8DF]" />
            </div>
          ))}
        </div>
      ) : products.length === 0 ? (
        <div className="mt-12 rounded-md border border-[#E5E2DC] bg-white px-6 py-16 text-center">
          <p className="font-serif text-2xl font-medium text-[#141413]">
            No matching objects found
          </p>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#6B6963]">
            Adjust your search query, category filter, or stock preference to view available editions.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              onSelectCategory('all');
              if (inStockOnly) onToggleInStock();
            }}
            className="mt-6 rounded-md bg-[#141413] px-5 py-2.5 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">
          {products.map((product) => {
            const isSaved = wishlistIds.includes(product.id);
            const isOut = product.stock === 0;
            const isLow = product.stock > 0 && product.stock <= product.lowStockThreshold;
            const stockLabel = isOut
              ? 'Out of Stock'
              : isLow
                ? `Low Stock (${product.stock} left)`
                : 'In Stock';

            return (
              <article
                key={product.id}
                className="group flex flex-col transition-transform duration-200 ease-out hover:-translate-y-0.5"
              >
                {/* 4:3 Image Container */}
                <div className="relative aspect-[4/3] w-full overflow-hidden rounded-md border border-[#E5E2DC] bg-[#F2EFE9]">
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="block h-full w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#141413]"
                    aria-label={`View details for ${product.name}`}
                  >
                    <ProductVisual
                      imageUrl={product.imageUrl}
                      svgMotif={product.svgMotif}
                      name={product.name}
                      className="h-full w-full"
                    />
                  </button>

                  {/* Quick Wishlist Toggle & Quick Add (Customers Only) */}
                  {!isAdmin && (
                    <>
                      <button
                        type="button"
                        onClick={() => onToggleWishlist(product.id)}
                        aria-label={isSaved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
                        className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-white/90 text-[#141413] shadow-xs backdrop-blur-xs transition-colors hover:bg-white cursor-pointer"
                      >
                        <Heart
                          className={`h-4 w-4 transition-colors ${
                            isSaved ? 'fill-[#8B5E34] text-[#8B5E34]' : 'text-[#44403C]'
                          }`}
                        />
                      </button>

                      <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-end opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100">
                        <button
                          type="button"
                          disabled={isOut}
                          onClick={() => onQuickAddToCart(product)}
                          className="pointer-events-auto inline-flex items-center gap-1.5 rounded-md bg-[#141413]/95 px-3.5 py-2 text-xs font-medium text-[#FAF9F6] shadow-sm backdrop-blur-xs transition-colors hover:bg-[#141413] disabled:cursor-not-allowed disabled:bg-[#78716C]/80 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{isOut ? 'Sold Out' : 'Quick Add'}</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>

                {/* Unboxed Zero-Pill Metadata */}
                <div className="mt-4 flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 text-[#6B6963] uppercase tracking-wider">
                    <span>{product.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`normal-case tracking-normal font-medium ${
                        isOut
                          ? 'text-[#B91C1C]'
                          : isLow
                            ? 'text-[#9A5B13]'
                            : 'text-[#57534E]'
                      }`}
                    >
                      {stockLabel}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-[#8E8980]">{product.sku}</span>
                </div>

                {/* Product Name & Description */}
                <button
                  type="button"
                  onClick={() => onSelectProduct(product)}
                  className="mt-1.5 text-left text-base font-semibold text-[#141413] hover:text-[#8B5E34] transition-colors cursor-pointer"
                >
                  {product.name}
                </button>
                <p className="mt-1 line-clamp-2 text-sm leading-snug text-[#6B6963]">
                  {product.shortDescription}
                </p>

                {/* Aligned Price Baseline */}
                <div className="mt-auto pt-3 flex items-baseline gap-2.5">
                  <span className="text-[15px] font-semibold tabular-nums text-[#141413]">
                    {formatCurrency(product.priceCents)}
                  </span>
                  {product.compareAtCents !== null && product.compareAtCents > product.priceCents && (
                    <span className="text-xs tabular-nums text-[#8E8980] line-through">
                      {formatCurrency(product.compareAtCents)}
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
