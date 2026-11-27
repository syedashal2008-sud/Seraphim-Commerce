import type { FulfillmentStatus } from '../shared/types.ts';

export function formatCurrency(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatCurrencyExact(cents: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatDate(iso: string): string {
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(d);
}

export function formatDateTime(iso: string): string {
  const normalized = iso.includes('T') ? iso : `${iso.replace(' ', 'T')}Z`;
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(d);
}

export function formatFulfillmentLabel(status: FulfillmentStatus): string {
  switch (status) {
    case 'pending':
      return 'Order Received';
    case 'processing':
      return 'Preparing in Atelier';
    case 'packed':
      return 'Packed & Inspected';
    case 'shipped':
      return 'In Transit';
    case 'delivered':
      return 'Delivered';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function getFulfillmentTone(status: FulfillmentStatus): string {
  switch (status) {
    case 'delivered':
      return 'text-[#166534]';
    case 'shipped':
    case 'packed':
    case 'processing':
      return 'text-[#8B5E34]';
    case 'cancelled':
      return 'text-[#B91C1C]';
    case 'pending':
    default:
      return 'text-[#57534E]';
  }
}
