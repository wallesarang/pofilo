import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiRequest, formatPaise, formatRelativeDate } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';

export function OffersPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<'all' | 'received' | 'sent'>('all');
  const [error, setError] = useState('');

  const { data: offers = [], isLoading, refetch } = useQuery({
    queryKey: ['offers', tab],
    queryFn: () => apiRequest<any[]>(`/offers${tab === 'all' ? '' : `?role=${tab}`}`),
  });

  const handleAction = async (id: string, action: 'accept' | 'reject' | 'withdraw') => {
    setError('');
    try {
      await apiRequest(`/offers/${id}/${action}`, { method: 'POST' });
      refetch();
      if (action === 'accept') navigate('/my-orders');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Offers &amp; Negotiations</h1>
          <p className="text-sm text-[#5A6660]">Review, accept, counter, or withdraw structured price offers.</p>
        </div>
        <div className="flex gap-1.5 text-xs">
          {(['all', 'received', 'sent'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-xl font-medium capitalize ${
                tab === t ? 'bg-[#1B4332] text-white' : 'bg-white border border-[#DCE3DF] text-[#3C4942]'
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      {error && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      {isLoading ? (
        <div className="text-sm text-[#5A6660]">Loading offers...</div>
      ) : offers.length === 0 ? (
        <EmptyState
          title="No offers yet"
          description="When you make an offer on a listing or receive one from a buyer, it will appear here."
          action={<Link to="/explore" className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">Explore Marketplace</Link>}
        />
      ) : (
        <div className="space-y-3">
          {offers.map((offer: any) => {
            const isProposer = offer.proposer_id === user?.id;
            const canAct = (offer.status === 'pending' || offer.status === 'countered') && !isProposer;
            return (
              <div key={offer.id} className="bg-white rounded-2xl border border-[#E3E8E5] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize bg-[#F2F7F4] text-[#1B4332]">
                      {offer.status}
                    </span>
                    <span className="text-xs text-[#7A8780]">{formatRelativeDate(offer.updated_at)}</span>
                  </div>
                  <Link to={`/listing/${offer.listing_id}`} className="font-semibold text-base hover:text-[#1B4332]">
                    {offer.listing_title}
                  </Link>
                  <p className="text-sm text-[#3C4942] mt-1">
                    Offer: <strong className="text-[#1B4332]">{formatPaise(offer.offered_price_paise)}</strong> for{' '}
                    {offer.quantity} {offer.measurement_unit} • Buyer: {offer.buyer_name} • Seller: {offer.seller_name}
                  </p>
                  {offer.message && <p className="text-xs text-[#5A6660] mt-1">&ldquo;{offer.message}&rdquo;</p>}
                </div>
                <div className="flex flex-wrap gap-2 shrink-0">
                  <Link
                    to={`/messages/${offer.conversation_id}`}
                    className="px-3.5 py-2 rounded-xl border border-[#DCE3DF] text-xs font-semibold hover:bg-[#F7F8F5]"
                  >
                    Open Chat
                  </Link>
                  {canAct && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleAction(offer.id, 'accept')}
                        className="px-3.5 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-semibold"
                      >
                        Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(offer.id, 'reject')}
                        className="px-3.5 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold"
                      >
                        Reject
                      </button>
                    </>
                  )}
                  {isProposer && (offer.status === 'pending' || offer.status === 'countered') && (
                    <button
                      type="button"
                      onClick={() => handleAction(offer.id, 'withdraw')}
                      className="px-3.5 py-2 rounded-xl border border-[#DCE3DF] text-xs font-medium"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
