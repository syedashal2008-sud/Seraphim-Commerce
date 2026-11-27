import { ArrowLeft, Package, Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import {
  formatCurrencyExact,
  formatDate,
  formatFulfillmentLabel,
  getFulfillmentTone,
} from '../lib/format.ts';
import type { FulfillmentStatus, Order, User } from '../shared/types.ts';

interface OrdersViewProps {
  user: User | null;
  recentSessionOrders: Order[];
  onBackToCatalog: () => void;
  onOpenAuth: () => void;
}

const TIMELINE_STEPS: FulfillmentStatus[] = [
  'pending',
  'processing',
  'packed',
  'shipped',
  'delivered',
];

export function OrdersView({
  user,
  recentSessionOrders,
  onBackToCatalog,
  onOpenAuth,
}: OrdersViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [lookupNumber, setLookupNumber] = useState('');
  const [lookupEmail, setLookupEmail] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<Order | null>(null);

  useEffect(() => {
    if (!user) {
      setOrders(recentSessionOrders);
      return;
    }
    setLoading(true);
    api
      .getMyOrders()
      .then((res) => setOrders(res.orders))
      .catch(() => setOrders(recentSessionOrders))
      .finally(() => setLoading(false));
  }, [user, recentSessionOrders]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setLookupResult(null);
    try {
      const { order } = await api.lookupOrder(lookupNumber.trim(), lookupEmail.trim());
      setLookupResult(order);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Order not found.');
    }
  };

  const displayedOrders = (() => {
    const map = new Map<number, Order>();
    for (const o of orders) map.set(o.id, o);
    if (lookupResult) map.set(lookupResult.id, lookupResult);
    return Array.from(map.values());
  })();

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
            Order History &amp; Tracking
          </h1>
        </div>
        {!user && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="rounded-md border border-[#141413] px-4 py-2 text-xs font-medium text-[#141413] hover:bg-[#141413] hover:text-[#FAF9F6] transition-colors cursor-pointer"
          >
            Sign In to Sync Account Orders
          </button>
        )}
      </div>

      {/* Order Lookup Tool (supports guest receipts like SRP-1041) */}
      <div className="mt-8 rounded-md border border-[#E5E2DC] bg-white p-5 sm:p-6">
        <h2 className="text-sm font-semibold text-[#141413]">Track Any Order by Reference</h2>
        <p className="mt-1 text-xs text-[#6B6963]">
          Enter your order number (e.g. SRP-1042) and checkout email to inspect real-time fulfillment progress.
        </p>
        <form onSubmit={handleLookup} className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            required
            value={lookupNumber}
            onChange={(e) => setLookupNumber(e.target.value)}
            placeholder="Order # (e.g. SRP-1042)"
            className="rounded-md border border-[#DED9CE] px-3.5 py-2 font-mono text-sm uppercase focus:border-[#141413] focus:outline-none sm:w-52"
          />
          <input
            type="email"
            required
            value={lookupEmail}
            onChange={(e) => setLookupEmail(e.target.value)}
            placeholder="Email used at checkout"
            className="flex-1 rounded-md border border-[#DED9CE] px-3.5 py-2 text-sm focus:border-[#141413] focus:outline-none"
          />
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 rounded-md bg-[#141413] px-5 py-2 text-xs font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
          >
            <Search className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Locate Order</span>
          </button>
        </form>
        {lookupError && (
          <p className="mt-3 text-xs text-[#B91C1C]" role="alert">
            {lookupError}
          </p>
        )}
      </div>

      {/* Order Cards */}
      {loading ? (
        <div className="mt-8 space-y-4">
          {Array.from({ length: 2 }).map((_, i) => (
            <div key={i} className="h-44 animate-pulse rounded-md bg-[#ECE8DF]" />
          ))}
        </div>
      ) : displayedOrders.length === 0 ? (
        <div className="mt-10 rounded-md border border-[#E5E2DC] bg-white px-6 py-14 text-center">
          <Package className="mx-auto h-9 w-9 text-[#C4BEB3]" aria-hidden="true" />
          <p className="mt-4 font-serif text-2xl font-medium text-[#141413]">
            No orders on file yet
          </p>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#6B6963]">
            {user
              ? 'Orders placed under your account will appear here with live studio fulfillment status.'
              : 'Sign in or look up an order reference above to track your shipment.'}
          </p>
        </div>
      ) : (
        <div className="mt-8 space-y-6">
          {displayedOrders.map((order) => {
            const activeStepIdx = TIMELINE_STEPS.indexOf(order.fulfillmentStatus);
            return (
              <article
                key={order.id}
                className="rounded-md border border-[#E5E2DC] bg-white p-6"
              >
                <div className="flex flex-col justify-between gap-4 border-b border-[#E5E2DC] pb-4 sm:flex-row sm:items-center">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-base font-semibold text-[#141413]">
                      {order.orderNumber}
                    </span>
                    <span aria-hidden="true" className="text-[#C4BEB3]">·</span>
                    <span className="text-xs text-[#6B6963]">
                      Placed {formatDate(order.createdAt)}
                    </span>
                    <span aria-hidden="true" className="text-[#C4BEB3]">·</span>
                    <span className={`text-xs font-semibold ${getFulfillmentTone(order.fulfillmentStatus)}`}>
                      {formatFulfillmentLabel(order.fulfillmentStatus)}
                    </span>
                  </div>

                  <div className="text-right">
                    <span className="text-xs text-[#6B6963]">Total </span>
                    <span className="text-base font-semibold tabular-nums text-[#141413]">
                      {formatCurrencyExact(order.totalCents)}
                    </span>
                  </div>
                </div>

                {/* Fulfillment Progress Track */}
                {order.fulfillmentStatus !== 'cancelled' && (
                  <div className="my-5 grid grid-cols-5 gap-2">
                    {TIMELINE_STEPS.map((st, idx) => {
                      const reached = idx <= activeStepIdx;
                      return (
                        <div key={st}>
                          <div
                            className={`h-1.5 rounded-full ${
                              reached ? 'bg-[#141413]' : 'bg-[#ECE8DF]'
                            }`}
                          />
                          <p
                            className={`mt-1.5 text-[11px] capitalize ${
                              reached ? 'font-medium text-[#141413]' : 'text-[#9E978B]'
                            }`}
                          >
                            {st}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Items & Shipping */}
                <div className="mt-4 grid grid-cols-1 gap-6 md:grid-cols-12">
                  <ul className="divide-y divide-[#F0ECE4] md:col-span-8">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between py-2.5 text-sm">
                        <div>
                          <p className="font-medium text-[#141413]">
                            {item.productName} × {item.quantity}
                          </p>
                          <p className="text-xs text-[#6B6963]">
                            {item.variantLabel} · {item.productSku}
                          </p>
                        </div>
                        <span className="tabular-nums font-medium text-[#141413]">
                          {formatCurrencyExact(item.lineTotalCents)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="rounded-md bg-[#FAF9F6] p-4 text-xs md:col-span-4">
                    <p className="font-semibold uppercase tracking-wider text-[#6B6963]">
                      Delivery &amp; Payment
                    </p>
                    <p className="mt-2 font-medium text-[#141413]">{order.customerName}</p>
                    <p className="text-[#57534E]">{order.shippingAddress}</p>
                    <p className="text-[#57534E]">
                      {order.shippingCity}, {order.shippingPostal} {order.shippingCountry}
                    </p>
                    <p className="mt-2.5 text-[#57534E]">
                      {order.shippingMethod} · {order.paymentMethod}
                      {order.paymentLast4 ? ` (•••• ${order.paymentLast4})` : ''}
                    </p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
