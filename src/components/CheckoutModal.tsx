import { ArrowLeft, CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { api } from '../lib/api.ts';
import { formatCurrencyExact, formatFulfillmentLabel } from '../lib/format.ts';
import type { CartItem, Order, User } from '../shared/types.ts';

interface CheckoutModalProps {
  open: boolean;
  items: CartItem[];
  user: User | null;
  onClose: () => void;
  onOrderSuccess: (order: Order) => void;
}

type CheckoutStep = 1 | 2 | 3 | 4;

export function CheckoutModal({
  open,
  items,
  user,
  onClose,
  onOrderSuccess,
}: CheckoutModalProps) {
  const [step, setStep] = useState<CheckoutStep>(1);
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingPostal, setShippingPostal] = useState('');
  const [shippingCountry, setShippingCountry] = useState('United States');
  const [shippingMethod, setShippingMethod] = useState<'Standard Ground' | 'Express Architectural Courier'>(
    'Standard Ground',
  );
  const [paymentMethod, setPaymentMethod] = useState<'Card' | 'Invoice / Bank Transfer' | 'Cash on Delivery'>('Card');
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  useEffect(() => {
    if (open) {
      setStep(1);
      setError(null);
      setConfirmedOrder(null);
      if (user) {
        setCustomerName((prev) => prev || user.name);
        setCustomerEmail((prev) => prev || user.email);
      }
    }
  }, [open, user]);

  if (!open) return null;

  const subtotalCents = items.reduce((sum, item) => sum + item.priceCents * item.quantity, 0);
  const shippingCents =
    shippingMethod === 'Express Architectural Courier'
      ? 4500
      : subtotalCents >= 40000
        ? 0
        : 2500;
  const taxCents = Math.round(subtotalCents * 0.0825);
  const totalCents = subtotalCents + shippingCents + taxCents;

  const validateStep1 = (): boolean => {
    if (customerName.trim().length < 2) {
      setError('Please enter recipient full name.');
      return false;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      setError('Please enter a valid email address for receipt delivery.');
      return false;
    }
    if (shippingAddress.trim().length < 4 || shippingCity.trim().length < 2 || shippingPostal.trim().length < 3) {
      setError('Please complete your street address, city, and postal code.');
      return false;
    }
    setError(null);
    return true;
  };

  const validateStep2 = (): boolean => {
    if (paymentMethod === 'Card') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 12 || digits.length > 19) {
        setError('Please enter a valid 12–19 digit payment card number.');
        return false;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setError('Enter card expiration as MM/YY.');
        return false;
      }
      if (!/^\d{3,4}$/.test(cardCvc.trim())) {
        setError('Enter a valid 3 or 4 digit security code.');
        return false;
      }
    }
    setError(null);
    return true;
  };

  const handleCardInput = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 16);
    const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
    setCardNumber(formatted);
  };

  const handlePlaceOrder = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const digits = cardNumber.replace(/\D/g, '');
      const last4 = paymentMethod === 'Card' && digits.length >= 4 ? digits.slice(-4) : null;

      const { order } = await api.placeOrder({
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        shippingAddress: shippingAddress.trim(),
        shippingCity: shippingCity.trim(),
        shippingPostal: shippingPostal.trim(),
        shippingCountry: shippingCountry.trim(),
        shippingMethod,
        paymentMethod,
        paymentLast4: last4,
        notes: notes.trim(),
        items: items.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          variantLabel: item.variantLabel,
        })),
      });

      setConfirmedOrder(order);
      setStep(4);
      onOrderSuccess(order);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 backdrop-blur-xs sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout"
    >
      <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-lg border border-[#E5E2DC] bg-[#FAF9F6] shadow-2xl">
        {/* Top Bar */}
        <div className="flex items-center justify-between border-b border-[#E5E2DC] bg-white px-6 py-4">
          <div className="flex items-center gap-3">
            <Lock className="h-4 w-4 text-[#141413]" aria-hidden="true" />
            <h2 className="font-serif text-xl font-medium text-[#141413]">
              {step === 4 ? 'Order Confirmed' : 'Seraphim Checkout'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close checkout"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[#6B6963] hover:bg-[#F2EFE9] hover:text-[#141413] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator */}
        {step < 4 && (
          <div className="border-b border-[#E5E2DC] bg-[#F5F3EE] px-6 py-3">
            <div className="flex items-center gap-4 text-xs font-medium">
              <span className={step === 1 ? 'text-[#141413] font-semibold' : 'text-[#6B6963]'}>
                01. Shipping
              </span>
              <span aria-hidden="true" className="text-[#C4BEB3]">/</span>
              <span className={step === 2 ? 'text-[#141413] font-semibold' : 'text-[#6B6963]'}>
                02. Delivery &amp; Payment
              </span>
              <span aria-hidden="true" className="text-[#C4BEB3]">/</span>
              <span className={step === 3 ? 'text-[#141413] font-semibold' : 'text-[#6B6963]'}>
                03. Review &amp; Confirm
              </span>
            </div>
          </div>
        )}

        <div className="p-6 sm:p-8">
          {error && (
            <div
              role="alert"
              className="mb-6 rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3 text-sm text-[#991B1B]"
            >
              {error}
            </div>
          )}

          {step === 4 && confirmedOrder ? (
            <div className="mx-auto max-w-2xl py-4">
              <div className="flex items-start gap-4">
                <CheckCircle2 className="h-8 w-8 shrink-0 text-[#166534]" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium uppercase tracking-wider text-[#166534]">
                    {formatFulfillmentLabel(confirmedOrder.fulfillmentStatus)}
                  </p>
                  <h3 className="mt-1 font-serif text-3xl font-medium text-[#141413]">
                    Order {confirmedOrder.orderNumber} Confirmed
                  </h3>
                  <p className="mt-2 text-sm text-[#57534E]">
                    Inventory has been reserved and a confirmation summary has been recorded for{' '}
                    <span className="font-medium text-[#141413]">{confirmedOrder.customerEmail}</span>.
                  </p>
                </div>
              </div>

              <div className="mt-8 rounded-md border border-[#E5E2DC] bg-white p-6">
                <div className="grid grid-cols-1 gap-4 border-b border-[#E5E2DC] pb-4 text-xs sm:grid-cols-2">
                  <div>
                    <p className="uppercase tracking-wider text-[#6B6963]">Shipping To</p>
                    <p className="mt-1 font-medium text-[#141413]">{confirmedOrder.customerName}</p>
                    <p className="text-[#57534E]">{confirmedOrder.shippingAddress}</p>
                    <p className="text-[#57534E]">
                      {confirmedOrder.shippingCity}, {confirmedOrder.shippingPostal}{' '}
                      {confirmedOrder.shippingCountry}
                    </p>
                  </div>
                  <div>
                    <p className="uppercase tracking-wider text-[#6B6963]">Method &amp; Payment</p>
                    <p className="mt-1 font-medium text-[#141413]">{confirmedOrder.shippingMethod}</p>
                    <p className="text-[#57534E]">
                      {confirmedOrder.paymentMethod}
                      {confirmedOrder.paymentLast4 ? ` · Ending ${confirmedOrder.paymentLast4}` : ''}
                    </p>
                  </div>
                </div>

                <ul className="divide-y divide-[#F0ECE4] py-2">
                  {confirmedOrder.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between py-3 text-sm">
                      <div>
                        <p className="font-medium text-[#141413]">
                          {item.productName} × {item.quantity}
                        </p>
                        <p className="text-xs text-[#6B6963]">
                          {item.variantLabel} · {item.productSku}
                        </p>
                      </div>
                      <span className="font-medium tabular-nums text-[#141413]">
                        {formatCurrencyExact(item.lineTotalCents)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="space-y-1.5 border-t border-[#E5E2DC] pt-4 text-sm">
                  <div className="flex justify-between text-[#57534E]">
                    <span>Subtotal</span>
                    <span className="tabular-nums">{formatCurrencyExact(confirmedOrder.subtotalCents)}</span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Courier</span>
                    <span className="tabular-nums">
                      {confirmedOrder.shippingCents === 0
                        ? 'Complimentary'
                        : formatCurrencyExact(confirmedOrder.shippingCents)}
                    </span>
                  </div>
                  <div className="flex justify-between text-[#57534E]">
                    <span>Estimated Tax</span>
                    <span className="tabular-nums">{formatCurrencyExact(confirmedOrder.taxCents)}</span>
                  </div>
                  <div className="flex justify-between border-t border-[#E5E2DC] pt-2 text-base font-semibold text-[#141413]">
                    <span>Total Paid</span>
                    <span className="tabular-nums">{formatCurrencyExact(confirmedOrder.totalCents)}</span>
                  </div>
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md bg-[#141413] px-6 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
                >
                  Return to Storefront
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
              {/* Left Interactive Steps */}
              <div className="lg:col-span-7">
                {step === 1 && (
                  <div className="space-y-4">
                    <h3 className="font-serif text-2xl font-medium text-[#141413]">
                      Recipient &amp; Shipping Address
                    </h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-medium text-[#44403C]">
                          Full Name *
                        </label>
                        <input
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Clara Lindqvist"
                          className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#44403C]">
                          Email Address *
                        </label>
                        <input
                          type="email"
                          value={customerEmail}
                          onChange={(e) => setCustomerEmail(e.target.value)}
                          placeholder="clara@studio.com"
                          className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#44403C]">
                        Phone Number
                      </label>
                      <input
                        type="tel"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="+1 (415) 555-0192"
                        className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#44403C]">
                        Street Address *
                      </label>
                      <input
                        type="text"
                        value={shippingAddress}
                        onChange={(e) => setShippingAddress(e.target.value)}
                        placeholder="482 Octavia Street, Suite 3B"
                        className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                      <div>
                        <label className="block text-xs font-medium text-[#44403C]">City *</label>
                        <input
                          type="text"
                          value={shippingCity}
                          onChange={(e) => setShippingCity(e.target.value)}
                          placeholder="San Francisco"
                          className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#44403C]">
                          Postal Code *
                        </label>
                        <input
                          type="text"
                          value={shippingPostal}
                          onChange={(e) => setShippingPostal(e.target.value)}
                          placeholder="94102"
                          className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-[#44403C]">
                          Country *
                        </label>
                        <input
                          type="text"
                          value={shippingCountry}
                          onChange={(e) => setShippingCountry(e.target.value)}
                          className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2.5 text-sm focus:border-[#141413] focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          if (validateStep1()) setStep(2);
                        }}
                        className="rounded-md bg-[#141413] px-6 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
                      >
                        Continue to Delivery &amp; Payment
                      </button>
                    </div>
                  </div>
                )}

                {step === 2 && (
                  <div className="space-y-6">
                    <div>
                      <h3 className="font-serif text-2xl font-medium text-[#141413]">
                        Delivery Tier
                      </h3>
                      <div className="mt-3 space-y-2.5">
                        <label className="flex items-center justify-between rounded-md border border-[#DED9CE] bg-white p-4 cursor-pointer hover:border-[#141413]">
                          <div className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="shippingMethod"
                              checked={shippingMethod === 'Standard Ground'}
                              onChange={() => setShippingMethod('Standard Ground')}
                              className="accent-[#141413]"
                            />
                            <div>
                              <p className="text-sm font-medium text-[#141413]">Standard Ground</p>
                              <p className="text-xs text-[#6B6963]">3–5 business days, insured</p>
                            </div>
                          </div>
                          <span className="text-sm font-semibold tabular-nums text-[#141413]">
                            {subtotalCents >= 40000 ? 'Complimentary' : '$25.00'}
                          </span>
                        </label>

                        <label className="flex items-center justify-between rounded-md border border-[#DED9CE] bg-white p-4 cursor-pointer hover:border-[#141413]">
                          <div className="flex items-center gap-3">
                            <input
                              type="radio"
                              name="shippingMethod"
                              checked={shippingMethod === 'Express Architectural Courier'}
                              onChange={() => setShippingMethod('Express Architectural Courier')}
                              className="accent-[#141413]"
                            />
                            <div>
                              <p className="text-sm font-medium text-[#141413]">
                                Express Architectural Courier
                              </p>
                              <p className="text-xs text-[#6B6963]">1–2 business days, signature required</p>
                            </div>
                          </div>
                          <span className="text-sm font-semibold tabular-nums text-[#141413]">
                            $45.00
                          </span>
                        </label>
                      </div>
                    </div>

                    <div>
                      <h3 className="font-serif text-2xl font-medium text-[#141413]">
                        Payment Method
                      </h3>
                      <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {(['Card', 'Invoice / Bank Transfer', 'Cash on Delivery'] as const).map(
                          (method) => (
                            <button
                              key={method}
                              type="button"
                              onClick={() => setPaymentMethod(method)}
                              className={`rounded-md border px-3 py-2.5 text-xs font-medium transition-colors cursor-pointer ${
                                paymentMethod === method
                                  ? 'border-[#141413] bg-[#141413] text-[#FAF9F6]'
                                  : 'border-[#DED9CE] bg-white text-[#44403C] hover:border-[#141413]'
                              }`}
                            >
                              {method}
                            </button>
                          ),
                        )}
                      </div>

                      {paymentMethod === 'Card' && (
                        <div className="mt-4 space-y-3 rounded-md border border-[#E5E2DC] bg-white p-4">
                          <div>
                            <label className="block text-xs font-medium text-[#44403C]">
                              Card Number *
                            </label>
                            <input
                              type="text"
                              inputMode="numeric"
                              value={cardNumber}
                              onChange={(e) => handleCardInput(e.target.value)}
                              placeholder="4242 4242 4242 4242"
                              className="mt-1.5 w-full rounded-md border border-[#DED9CE] px-3.5 py-2 font-mono text-sm focus:border-[#141413] focus:outline-none"
                            />
                          </div>
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-[#44403C]">
                                Expiration (MM/YY) *
                              </label>
                              <input
                                type="text"
                                value={cardExpiry}
                                onChange={(e) => setCardExpiry(e.target.value)}
                                placeholder="08/28"
                                maxLength={5}
                                className="mt-1.5 w-full rounded-md border border-[#DED9CE] px-3.5 py-2 font-mono text-sm focus:border-[#141413] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#44403C]">
                                CVC *
                              </label>
                              <input
                                type="password"
                                inputMode="numeric"
                                value={cardCvc}
                                onChange={(e) => setCardCvc(e.target.value.replace(/\D/g, '').slice(0, 4))}
                                placeholder="123"
                                maxLength={4}
                                className="mt-1.5 w-full rounded-md border border-[#DED9CE] px-3.5 py-2 font-mono text-sm focus:border-[#141413] focus:outline-none"
                              />
                            </div>
                          </div>
                          <p className="flex items-center gap-1.5 text-[11px] text-[#6B6963]">
                            <ShieldCheck className="h-3.5 w-3.5 text-[#166534]" aria-hidden="true" />
                            <span>Only the final 4 digits are recorded on your order invoice.</span>
                          </p>
                        </div>
                      )}

                      {paymentMethod === 'Cash on Delivery' && (
                        <p className="mt-3 rounded-md border border-[#E5E2DC] bg-white p-3.5 text-xs text-[#57534E]">
                          Pay upon courier handover. Please ensure someone is available at{' '}
                          <span className="font-medium text-[#141413]">{shippingAddress}</span>.
                        </p>
                      )}

                      {paymentMethod === 'Invoice / Bank Transfer' && (
                        <p className="mt-3 rounded-md border border-[#E5E2DC] bg-white p-3.5 text-xs text-[#57534E]">
                          Wire instructions will be issued alongside your order reference number.
                        </p>
                      )}
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-[#44403C]">
                        Delivery Notes (Optional)
                      </label>
                      <textarea
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Gate code, concierge instructions, or white-glove notes..."
                        className="mt-1.5 w-full rounded-md border border-[#DED9CE] bg-white px-3.5 py-2 text-sm focus:border-[#141413] focus:outline-none"
                      />
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => setStep(1)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#141413] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Back to Shipping</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (validateStep2()) setStep(3);
                        }}
                        className="rounded-md bg-[#141413] px-6 py-2.5 text-sm font-medium text-[#FAF9F6] hover:bg-[#2C2A27] cursor-pointer"
                      >
                        Review Order
                      </button>
                    </div>
                  </div>
                )}

                {step === 3 && (
                  <div className="space-y-5">
                    <h3 className="font-serif text-2xl font-medium text-[#141413]">
                      Review &amp; Authorize Order
                    </h3>

                    <div className="rounded-md border border-[#E5E2DC] bg-white p-5 space-y-4 text-sm">
                      <div className="flex items-start justify-between gap-4 border-b border-[#F0ECE4] pb-3">
                        <div>
                          <p className="text-xs uppercase tracking-wider text-[#6B6963]">Recipient</p>
                          <p className="mt-1 font-medium text-[#141413]">{customerName}</p>
                          <p className="text-xs text-[#57534E]">{customerEmail}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep(1)}
                          className="text-xs font-medium underline text-[#57534E] hover:text-[#141413] cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>

                      <div className="flex items-start justify-between gap-4 border-b border-[#F0ECE4] pb-3">
                        <div>
                          <p className="text-xs uppercase tracking-wider text-[#6B6963]">Destination</p>
                          <p className="mt-1 text-[#141413]">
                            {shippingAddress}, {shippingCity} {shippingPostal}, {shippingCountry}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-start justify-between gap-4">
                        <div>
                          <p className="text-xs uppercase tracking-wider text-[#6B6963]">
                            Courier &amp; Payment
                          </p>
                          <p className="mt-1 text-[#141413]">
                            {shippingMethod} · {paymentMethod}
                            {paymentMethod === 'Card' && cardNumber.replace(/\D/g, '').length >= 4
                              ? ` (•••• ${cardNumber.replace(/\D/g, '').slice(-4)})`
                              : ''}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setStep(2)}
                          className="text-xs font-medium underline text-[#57534E] hover:text-[#141413] cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <button
                        type="button"
                        onClick={() => setStep(2)}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#57534E] hover:text-[#141413] cursor-pointer"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Back</span>
                      </button>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={handlePlaceOrder}
                        className="rounded-md bg-[#141413] px-7 py-3 text-sm font-medium text-[#FAF9F6] hover:bg-[#2C2A27] disabled:opacity-60 cursor-pointer"
                      >
                        {submitting
                          ? 'Confirming Inventory & Placing Order...'
                          : `Place Order — ${formatCurrencyExact(totalCents)}`}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Right Order Summary */}
              <div className="lg:col-span-5">
                <div className="rounded-md border border-[#E5E2DC] bg-white p-5">
                  <h4 className="text-xs font-semibold uppercase tracking-wider text-[#141413]">
                    Order Summary ({items.reduce((s, i) => s + i.quantity, 0)} items)
                  </h4>
                  <ul className="mt-4 divide-y divide-[#F0ECE4]">
                    {items.map((item) => (
                      <li
                        key={`${item.productId}-${item.variantLabel}`}
                        className="flex items-center justify-between gap-3 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[#141413]">
                            {item.name} × {item.quantity}
                          </p>
                          <p className="text-xs text-[#6B6963]">{item.variantLabel}</p>
                        </div>
                        <span className="shrink-0 font-medium tabular-nums text-[#141413]">
                          {formatCurrencyExact(item.priceCents * item.quantity)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  <div className="mt-4 space-y-2 border-t border-[#E5E2DC] pt-4 text-sm">
                    <div className="flex justify-between text-[#57534E]">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatCurrencyExact(subtotalCents)}</span>
                    </div>
                    <div className="flex justify-between text-[#57534E]">
                      <span>Shipping</span>
                      <span className="tabular-nums">
                        {shippingCents === 0 ? 'Complimentary' : formatCurrencyExact(shippingCents)}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#57534E]">
                      <span>Estimated Tax (8.25%)</span>
                      <span className="tabular-nums">{formatCurrencyExact(taxCents)}</span>
                    </div>
                    <div className="flex justify-between border-t border-[#E5E2DC] pt-3 text-base font-semibold text-[#141413]">
                      <span>Total</span>
                      <span className="tabular-nums">{formatCurrencyExact(totalCents)}</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
