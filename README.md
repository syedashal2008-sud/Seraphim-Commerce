# Seraphim Commerce – Storefront & Inventory Engine

A pure frontend e-commerce storefront, interactive shopping cart, multi-step checkout, and inventory management interface built with React, TypeScript, Vite, and Tailwind CSS.

## Project Structure

- `index.html` — Application entry point and typography setup.
- `src/App.tsx` — Main application shell coordinating storefront, cart, wishlist, checkout, order tracking, and admin console.
- `src/lib/api.ts` — Client-side catalog, inventory, cart/checkout, wishlist, and order state store persisted in browser `localStorage`.
- `src/shared/types.ts` — TypeScript domain interfaces.
- `src/components/` — Modular storefront (`HeroSection`, `CatalogSection`, `ProductDetailModal`, `CartDrawer`, `CheckoutModal`, `WishlistView`, `OrdersView`, `AuthModal`) and management console (`AdminDashboard`).

## Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Start development server**:
   ```bash
   npm run dev
   ```
3. **Build for production**:
   ```bash
   npm run build
   ```
