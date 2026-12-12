import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  MapPin,
  Heart,
  MessageSquare,
  Handshake,
  ShoppingBag,
  Truck,
  Package,
  ShieldCheck,
  Eye,
  Calendar,
} from 'lucide-react';
import { apiRequest, formatPaise, formatRelativeDate, mediaUrl } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { BottomSheet } from '../components/BottomSheet';
import { SafeImage } from '../components/SafeImage';

export function ListingDetailPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedImg, setSelectedImg] = useState(0);
  const [offerModalOpen, setOfferModalOpen] = useState(false);
  const [authPromptOpen, setAuthPromptOpen] = useState(false);
  const [offerPrice, setOfferPrice] = useState('');
  const [offerQty, setOfferQty] = useState('1');
  const [offerMsg, setOfferMsg] = useState('');
  const [actionError, setActionError] = useState('');

  const { data: listing, isLoading, error } = useQuery({
    queryKey: ['listing', id],
    queryFn: () => apiRequest<any>(`/listings/${id}`),
    enabled: Boolean(id),
  });

  const favMutation = useMutation({
    mutationFn: () => apiRequest(`/listings/${id}/favourite`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['listing', id] }),
  });

  const contactMutation = useMutation({
    mutationFn: () => apiRequest<{ id: string }>('/conversations', { method: 'POST', body: JSON.stringify({ listing_id: id }) }),
    onSuccess: (conv) => navigate(`/messages/${conv.id}`),
    onError: (e: Error) => setActionError(e.message),
  });

  const offerMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ conversation_id: string }>('/offers', {
        method: 'POST',
        body: JSON.stringify({
          listing_id: id,
          offered_price_rupees: Number(offerPrice),
          quantity: Number(offerQty),
          message: offerMsg,
        }),
      }),
    onSuccess: (offer) => {
      setOfferModalOpen(false);
      navigate(`/messages/${offer.conversation_id}`);
    },
    onError: (e: Error) => setActionError(e.message),
  });

  const directOrderMutation = useMutation({
    mutationFn: () =>
      apiRequest<{ id: string }>('/orders', {
        method: 'POST',
        body: JSON.stringify({ listing_id: id, quantity: listing?.quantity || 1 }),
      }),
    onSuccess: () => navigate('/my-orders'),
    onError: (e: Error) => setActionError(e.message),
  });

  if (isLoading) {
    return <div className="max-w-6xl mx-auto px-4 py-12 text-center text-sm text-[#5A6660]">Loading listing...</div>;
  }

  if (error || !listing) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <h1 className="text-xl font-bold mb-2">Listing not found</h1>
        <p className="text-sm text-[#5A6660] mb-6">This listing may have been sold or removed.</p>
        <Link to="/explore" className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">
          Back to Marketplace
        </Link>
      </div>
    );
  }

  const images = listing.images || [];
  const isOwner = user?.id === listing.owner_id;
  const isFree = listing.pricing_type === 'free';

  const requireLoginOr = (fn: () => void) => {
    if (!user) {
      setAuthPromptOpen(true);
      return;
    }
    setActionError('');
    fn();
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="text-xs text-[#5A6660] mb-4 flex items-center gap-2">
        <Link to="/explore" className="hover:underline">Marketplace</Link>
        <span>/</span>
        <Link to={`/category/${listing.category_slug}`} className="hover:underline">{listing.category_name}</Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left: Photos & Description */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white rounded-2xl border border-[#E3E8E5] overflow-hidden">
            <div className="aspect-[4/3] bg-[#EFF3F0] flex items-center justify-center">
              {images[selectedImg] ? (
                <SafeImage
                  key={images[selectedImg].url}
                  src={mediaUrl(images[selectedImg].url)}
                  alt={listing.title}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-center text-[#7E8C85]">
                  <Package className="w-12 h-12 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No photos uploaded</p>
                </div>
              )}
            </div>
            {images.length > 1 && (
              <div className="p-3 flex gap-2 overflow-x-auto border-t border-[#EEF2F0]">
                {images.map((img: any, idx: number) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setSelectedImg(idx)}
                    className={`w-16 h-16 rounded-lg overflow-hidden border-2 shrink-0 ${
                      selectedImg === idx ? 'border-[#1B4332]' : 'border-transparent'
                    }`}
                  >
                    <SafeImage src={mediaUrl(img.url)} alt="" loading="lazy" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-[#E3E8E5] p-6">
            <h2 className="text-lg font-bold mb-3">Item Description</h2>
            <p className="text-sm text-[#3C4942] whitespace-pre-line leading-relaxed">{listing.description}</p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mt-6 pt-6 border-t border-[#EEF2F0] text-sm">
              <div>
                <span className="text-xs text-[#7A8780] block">Condition</span>
                <span className="font-medium capitalize">{String(listing.condition).replace('_', ' ')}</span>
              </div>
              <div>
                <span className="text-xs text-[#7A8780] block">Quantity</span>
                <span className="font-medium">
                  {listing.quantity} {String(listing.measurement_unit).replace('_', ' ')}
                </span>
              </div>
              <div>
                <span className="text-xs text-[#7A8780] block">Category</span>
                <span className="font-medium">{listing.category_name}</span>
              </div>
              <div>
                <span className="text-xs text-[#7A8780] block">Pickup</span>
                <span className="font-medium">{listing.pickup_available ? 'Available' : 'Not available'}</span>
              </div>
              <div>
                <span className="text-xs text-[#7A8780] block">Delivery</span>
                <span className="font-medium">{listing.delivery_available ? 'Available' : 'Buyer pickup'}</span>
              </div>
              <div>
                <span className="text-xs text-[#7A8780] block">Status</span>
                <span className="font-medium capitalize">{String(listing.status).replace('_', ' ')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Price, Actions, Seller Card */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-[#E3E8E5] p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-3xl font-extrabold text-[#1B4332]">
                  {isFree ? 'Free' : formatPaise(listing.price_paise)}
                </div>
                {!isFree && (listing.is_negotiable || listing.pricing_type === 'negotiable') && (
                  <span className="inline-block mt-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-[#E6F0EB] text-[#1B4332]">
                    Price Negotiable
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => requireLoginOr(() => favMutation.mutate())}
                className="p-2.5 rounded-xl border border-[#DCE3DF] hover:bg-[#F7F8F5] transition"
                aria-label="Save listing"
              >
                <Heart className={`w-5 h-5 ${listing.is_favourited ? 'fill-red-500 text-red-500' : 'text-[#5A6660]'}`} />
              </button>
            </div>

            <h1 className="text-xl font-bold text-[#1C2420] mt-3">{listing.title}</h1>

            <div className="mt-4 space-y-2 text-xs text-[#5A6660]">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-[#2D6A4F]" />
                <span>
                  {listing.location_text}, {listing.district}, {listing.state} — {listing.pin_code}
                </span>
              </div>
              <div className="flex items-center gap-4">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5" /> Listed {formatRelativeDate(listing.created_at)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <Eye className="w-3.5 h-3.5" /> {listing.view_count} views
                </span>
              </div>
            </div>

            {actionError && (
              <div className="mt-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{actionError}</div>
            )}

            {!isOwner && listing.status === 'active' && (
              <div className="mt-6 space-y-2.5">
                {isFree ? (
                  <button
                    type="button"
                    disabled={directOrderMutation.isPending}
                    onClick={() => requireLoginOr(() => directOrderMutation.mutate())}
                    className="w-full py-3 rounded-xl bg-[#1B4332] text-white font-semibold text-sm hover:bg-[#163829] flex items-center justify-center gap-2"
                  >
                    <ShoppingBag className="w-4 h-4" />
                    {directOrderMutation.isPending ? 'Requesting...' : 'Request Free Item'}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        requireLoginOr(() => {
                          setOfferPrice(String(Math.round(listing.price_paise / 100)));
                          setOfferQty(String(listing.quantity));
                          setOfferModalOpen(true);
                        })
                      }
                      className="w-full py-3 rounded-xl bg-[#1B4332] text-white font-semibold text-sm hover:bg-[#163829] flex items-center justify-center gap-2"
                    >
                      <Handshake className="w-4 h-4" /> Make an Offer
                    </button>
                    <button
                      type="button"
                      disabled={directOrderMutation.isPending}
                      onClick={() => requireLoginOr(() => directOrderMutation.mutate())}
                      className="w-full py-2.5 rounded-xl bg-[#E6F0EB] text-[#1B4332] font-semibold text-sm hover:bg-[#d8e8e0] flex items-center justify-center gap-2"
                    >
                      <ShoppingBag className="w-4 h-4" />
                      {directOrderMutation.isPending ? 'Creating Order...' : `Buy Now at ${formatPaise(listing.price_paise)}`}
                    </button>
                  </>
                )}

                <button
                  type="button"
                  disabled={contactMutation.isPending}
                  onClick={() => requireLoginOr(() => contactMutation.mutate())}
                  className="w-full py-2.5 rounded-xl border border-[#CBD5CF] bg-white text-[#1C2420] font-semibold text-sm hover:bg-[#F7F8F5] flex items-center justify-center gap-2"
                >
                  <MessageSquare className="w-4 h-4" />
                  {contactMutation.isPending ? 'Opening Chat...' : 'Contact Seller'}
                </button>
              </div>
            )}

            {isOwner && (
              <div className="mt-6 p-3.5 rounded-xl bg-[#F2F7F4] text-xs text-[#1B4332] flex items-center justify-between">
                <span>This is your listing.</span>
                <Link to="/my-listings" className="font-semibold underline">
                  Manage in My Listings
                </Link>
              </div>
            )}
          </div>

          {/* Seller Card (Private phone/email intentionally hidden) */}
          <div className="bg-white rounded-2xl border border-[#E3E8E5] p-5">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-full bg-[#1B4332] text-white font-bold flex items-center justify-center">
                {listing.seller_name?.charAt(0).toUpperCase()}
              </div>
              <div>
                <p className="font-semibold text-sm text-[#1C2420]">{listing.seller_name}</p>
                <p className="text-xs text-[#5A6660]">
                  Member since {new Date(listing.seller_member_since).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' })}
                </p>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-[#EEF2F0] flex items-center gap-2 text-xs text-[#5A6660]">
              <ShieldCheck className="w-4 h-4 text-[#2D6A4F] shrink-0" />
              <span>Private phone &amp; address remain protected. Communicate and negotiate safely inside THAROO.</span>
            </div>
            {listing.delivery_available ? (
              <div className="mt-2 flex items-center gap-2 text-xs text-[#2D6A4F]">
                <Truck className="w-4 h-4 shrink-0" /> Seller offers delivery option
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {/* Make an Offer Bottom Sheet */}
      <BottomSheet
        open={offerModalOpen}
        onClose={() => setOfferModalOpen(false)}
        title="Make an Offer"
      >
        <p className="text-xs text-[#5A6660] mb-4">
          Listed at {formatPaise(listing.price_paise)} for {listing.quantity} {listing.measurement_unit}.
        </p>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            offerMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-medium text-[#3C4942] mb-1">Your Offer Price (₹)</label>
            <input
              type="number"
              required
              min={1}
              step="1"
              value={offerPrice}
              onChange={(e) => setOfferPrice(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3C4942] mb-1">
              Quantity ({listing.measurement_unit})
            </label>
            <input
              type="number"
              required
              min={0.1}
              step="any"
              value={offerQty}
              onChange={(e) => setOfferQty(e.target.value)}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#3C4942] mb-1">Message to Seller (optional)</label>
            <textarea
              rows={3}
              value={offerMsg}
              onChange={(e) => setOfferMsg(e.target.value)}
              placeholder="Mention pickup timing or delivery questions..."
              className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>
          {actionError && <p className="text-xs text-red-600">{actionError}</p>}
          <div className="flex gap-2 justify-end pt-2">
            <button
              type="button"
              onClick={() => setOfferModalOpen(false)}
              className="px-4 py-2.5 rounded-xl border border-[#DCE3DF] text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={offerMutation.isPending}
              className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829]"
            >
              {offerMutation.isPending ? 'Sending...' : 'Send Offer'}
            </button>
          </div>
        </form>
      </BottomSheet>

      {/* Auth Prompt Bottom Sheet when logged-out user tries to buy/offer/contact */}
      <BottomSheet
        open={authPromptOpen}
        onClose={() => setAuthPromptOpen(false)}
        title="Sign in to continue"
      >
        <div className="space-y-4">
          <p className="text-sm text-[#5A6660]">
            Sign in or create an account with your WhatsApp mobile number to message the seller, make an offer, or place an order.
          </p>
          <div className="flex flex-col gap-2.5">
            <Link
              to={`/login?next=${encodeURIComponent(`/listing/${id}`)}`}
              className="w-full py-3 rounded-xl bg-[#1B4332] text-white text-center text-sm font-semibold hover:bg-[#163829] transition"
            >
              Sign in with Mobile Number
            </Link>
            <Link
              to={`/register?next=${encodeURIComponent(`/listing/${id}`)}`}
              className="w-full py-2.5 rounded-xl border border-[#DCE3DF] text-center text-sm font-medium text-[#1C2420] hover:bg-[#F7F8F5] transition"
            >
              Create New Account
            </Link>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
