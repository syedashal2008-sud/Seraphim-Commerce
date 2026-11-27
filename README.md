# Seraphim Commerce – Storefront & Inventory Engine

A full-stack e-commerce storefront, order management, and inventory engine built with React, TypeScript, Tailwind CSS, Express, and Node SQLite (`node:sqlite`).

## Architecture & Project Structure

- `server.ts` — Express server mounting `/api` routes and Vite middleware in development (or `dist/` static bundle in production) on port `3000`.
- `src/server/db.ts` — Relational SQLite schema (`users`, `categories`, `products`, `wishlists`, `orders`, `order_items`, `inventory_logs`) and initial catalog/order seeding.
- `src/server/auth.ts` — `scrypt` password hashing with `crypto.timingSafeEqual`, HMAC-SHA256 Bearer session tokens, and customer/admin role-based middleware.
- `src/server/routes.ts` — REST API for catalog filtering/sorting, wishlist persistence, atomic transactional checkout with live stock deduction, order lookup/history, and admin CRUD + fulfillment.
- `src/shared/types.ts` — Shared TypeScript domain interfaces.
- `src/lib/api.ts` — Typed frontend API client holding session tokens in memory.
- `src/components/` — Modular storefront (`HeroSection`, `CatalogSection`, `ProductDetailModal`, `CartDrawer`, `CheckoutModal`, `WishlistView`, `OrdersView`, `AuthModal`) and operations console (`AdminDashboard`).

## Setup & Running Locally

1. **Install dependencies**:
   ```bash
   npm install
   ```
2. **Environment configuration** (optional):
   Copy `.env.example` to `.env` if you want to set a custom `ADMIN_PASSCODE` or `SESSION_SECRET`.
   - If `ADMIN_PASSCODE` is left unset, visit **Admin** in the top navigation bar and use the **Initialize Store Administrator** form to claim the primary administrator account.
3. **Start development server**:
   ```bash
   npm run dev
   ```
4. **Build and run for production**:
   ```bash
   npm run build
   npm start
   ```
