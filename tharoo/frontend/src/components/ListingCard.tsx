import { Link } from 'react-router-dom';
import { MapPin, Package, Heart } from 'lucide-react';
import { formatPaise, formatRelativeDate, mediaUrl } from '../services/api';
import { SafeImage } from './SafeImage';

export interface ListingSummary {
  id: string;
  title: string;
  pricing_type: 'free' | 'fixed' | 'negotiable';
  price_paise: number;
  is_negotiable: number;
  quantity: number;
  measurement_unit: string;
  condition: string;
  district: string;
  location_text: string;
  status: string;
  category_name?: string;
  primary_image?: string | null;
  distance_km?: number | null;
  created_at: string;
}

const CONDITION_LABELS: Record<string, string> = {
  new: 'New',
  like_new: 'Like New',
  good: 'Good',
  fair: 'Fair',
  used: 'Used',
  scrap_reusable: 'Reusable Scrap',
};

export function ListingCard({
  listing,
  onToggleFavourite,
  isFavourited,
}: {
  listing: ListingSummary;
  onToggleFavourite?: (id: string) => void;
  isFavourited?: boolean;
}) {
  const img = mediaUrl(listing.primary_image);

  return (
    <div className="group bg-white rounded-xl border border-[#E3E8E5] overflow-hidden hover:border-[#2D6A4F]/40 hover:shadow-sm transition-all flex flex-col">
      <Link to={`/listing/${listing.id}`} className="relative aspect-[4/3] bg-[#EFF3F0] overflow-hidden block">
        {img ? (
          <SafeImage
            src={img}
            alt={listing.title}
            loading="lazy"
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            fallback={
              <div className="w-full h-full flex flex-col items-center justify-center text-[#7E8C85]">
                <Package className="w-8 h-8 mb-1 opacity-60" />
                <span className="text-xs">No photo</span>
              </div>
            }
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center text-[#7E8C85]">
            <Package className="w-8 h-8 mb-1 opacity-60" />
            <span className="text-xs">No photo</span>
          </div>
        )}
        <div className="absolute top-2.5 left-2.5 flex gap-1.5">
          {listing.pricing_type === 'free' ? (
            <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#1B4332] text-white">
              FREE
            </span>
          ) : listing.is_negotiable || listing.pricing_type === 'negotiable' ? (
            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-white/95 text-[#1B4332] border border-[#1B4332]/15">
              Negotiable
            </span>
          ) : null}
        </div>
        {onToggleFavourite && (
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              onToggleFavourite(listing.id);
            }}
            aria-label="Save listing"
            className="absolute top-2.5 right-2.5 p-2 rounded-full bg-white/90 hover:bg-white text-[#1C2420] shadow-xs transition"
          >
            <Heart className={`w-4 h-4 ${isFavourited ? 'fill-red-500 text-red-500' : ''}`} />
          </button>
        )}
      </Link>

      <div className="p-3.5 flex-1 flex flex-col">
        <div className="flex items-baseline justify-between gap-2 mb-1">
          <span className="text-lg font-bold text-[#1B4332]">
            {listing.pricing_type === 'free' ? 'Free' : formatPaise(listing.price_paise)}
          </span>
          <span className="text-xs text-[#5A6660] shrink-0">
            {listing.quantity} {listing.measurement_unit.replace('_', ' ')}
          </span>
        </div>

        <Link
          to={`/listing/${listing.id}`}
          className="font-semibold text-[#1C2420] line-clamp-2 hover:text-[#1B4332] transition text-sm leading-snug mb-2"
        >
          {listing.title}
        </Link>

        <div className="mt-auto pt-2 border-t border-[#F0F3F1] flex items-center justify-between text-xs text-[#5A6660]">
          <span className="inline-flex items-center gap-1 truncate">
            <MapPin className="w-3.5 h-3.5 shrink-0 text-[#2D6A4F]" />
            <span className="truncate">
              {listing.district}
              {typeof listing.distance_km === 'number' ? ` · ${listing.distance_km} km` : ''}
            </span>
          </span>
          <span className="shrink-0">{CONDITION_LABELS[listing.condition] || listing.condition}</span>
        </div>
        <div className="mt-1 flex items-center justify-between text-[11px] text-[#7A8780]">
          <span className="truncate">{listing.category_name}</span>
          <span>{formatRelativeDate(listing.created_at)}</span>
        </div>
      </div>
    </div>
  );
}
