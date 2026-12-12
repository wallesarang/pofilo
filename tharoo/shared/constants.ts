export const PRICING_TYPES = ['free', 'fixed', 'negotiable'] as const;
export type PricingType = (typeof PRICING_TYPES)[number];

export const ITEM_CONDITIONS = [
  'new',
  'like_new',
  'good',
  'fair',
  'used',
  'scrap_reusable',
] as const;
export type ItemCondition = (typeof ITEM_CONDITIONS)[number];

export const MEASUREMENT_UNITS = [
  'piece',
  'kilogram',
  'gram',
  'ton',
  'bag',
  'bundle',
  'load',
  'litre',
  'metre',
  'square_feet',
  'other',
] as const;
export type MeasurementUnit = (typeof MEASUREMENT_UNITS)[number];

export const LISTING_STATUSES = [
  'draft',
  'pending_approval',
  'active',
  'reserved',
  'sold',
  'expired',
  'rejected',
  'removed',
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const OFFER_STATUSES = [
  'pending',
  'accepted',
  'rejected',
  'countered',
  'withdrawn',
  'expired',
] as const;
export type OfferStatus = (typeof OFFER_STATUSES)[number];

export const ORDER_STATUSES = [
  'awaiting_payment',
  'payment_submitted',
  'payment_confirmed',
  'payment_rejected',
  'completed',
  'cancelled',
  'disputed',
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYOUT_STATUSES = [
  'pending',
  'processing',
  'paid',
  'failed',
  'cancelled',
] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const DEFAULT_CATEGORIES = [
  { name: 'Agricultural Materials', slug: 'agricultural-materials', icon: 'Sprout', description: 'Farm produce byproducts, manure, husks, seeds, and tools' },
  { name: 'Coconut Products', slug: 'coconut-products', icon: 'TreePalm', description: 'Dry coconut shells, branches, coir, husk, and copra materials' },
  { name: 'Wood and Timber', slug: 'wood-and-timber', icon: 'Trees', description: 'Reclaimed timber, planks, firewood, sawdust, and pallets' },
  { name: 'Construction Materials', slug: 'construction-materials', icon: 'HardHat', description: 'Bricks, tiles, cement bags, sand, rods, and surplus supplies' },
  { name: 'Metal and Scrap', slug: 'metal-and-scrap', icon: 'Wrench', description: 'Iron, steel, aluminium, copper, wires, and reusable metal scrap' },
  { name: 'Furniture', slug: 'furniture', icon: 'Armchair', description: 'Tables, chairs, shelves, cabinets, and home or office fixtures' },
  { name: 'Electronics', slug: 'electronics', icon: 'Cpu', description: 'Appliances, motors, cables, batteries, and working electronics' },
  { name: 'Packaging Materials', slug: 'packaging-materials', icon: 'Package', description: 'Cartons, crates, drums, gunny sacks, and plastic containers' },
  { name: 'Industrial Surplus', slug: 'industrial-surplus', icon: 'Factory', description: 'Factory machinery parts, bulk surplus stock, and workshop items' },
  { name: 'Household Items', slug: 'household-items', icon: 'Home', description: 'Everyday domestic goods, kitchenware, and useful household items' },
  { name: 'Free Items', slug: 'free-items', icon: 'Gift', description: 'Items offered completely free for pickup and reuse' },
  { name: 'Other Materials', slug: 'other-materials', icon: 'Layers', description: 'Miscellaneous reusable materials and everyday resources' },
] as const;

export const INDIAN_STATES = [
  'Kerala',
  'Tamil Nadu',
  'Karnataka',
  'Andhra Pradesh',
  'Telangana',
  'Maharashtra',
  'Gujarat',
  'Goa',
  'Delhi',
  'Uttar Pradesh',
  'West Bengal',
  'Rajasthan',
  'Madhya Pradesh',
  'Punjab',
  'Haryana',
  'Bihar',
  'Odisha',
  'Assam',
  'Jharkhand',
  'Chhattisgarh',
  'Uttarakhand',
  'Himachal Pradesh',
  'Puducherry',
  'Other',
] as const;

export function formatPaise(paise: number): string {
  const rupees = paise / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2,
  }).format(rupees);
}
