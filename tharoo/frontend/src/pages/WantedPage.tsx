import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { MapPin, Plus, MessageSquare } from 'lucide-react';
import { apiRequest, formatPaise, formatRelativeDate } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { EmptyState } from '../components/EmptyState';
import { BottomSheet } from '../components/BottomSheet';

export function WantedPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [showCreate, setShowCreate] = useState(false);
  const [respondingTo, setRespondingTo] = useState<any | null>(null);
  const [error, setError] = useState('');

  const [form, setForm] = useState({
    material_title: '',
    category_id: '',
    required_quantity: '100',
    measurement_unit: 'kilogram',
    target_price_rupees: '',
    location_text: user?.address?.full_address || '',
    district: user?.address?.district || '',
    state: user?.address?.state || 'Kerala',
    pin_code: user?.address?.pin_code || '',
    delivery_requirement: 'either' as 'pickup' | 'delivery' | 'either',
    details: '',
  });

  const [respForm, setRespForm] = useState({
    offered_price_rupees: '',
    available_quantity: '',
    measurement_unit: 'kilogram',
    message: '',
  });

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<Array<{ id: string; name: string }>>('/categories'),
  });

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['wanted-listings'],
    queryFn: () => apiRequest<{ items: any[] }>('/wanted'),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/wanted', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          required_quantity: Number(form.required_quantity),
          target_price_rupees: form.target_price_rupees ? Number(form.target_price_rupees) : null,
        }),
      });
      setShowCreate(false);
      refetch();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleRespond = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!respondingTo) return;
    setError('');
    try {
      const res = await apiRequest<{ conversation_id: string }>(`/wanted/${respondingTo.id}/respond`, {
        method: 'POST',
        body: JSON.stringify({
          ...respForm,
          offered_price_rupees: Number(respForm.offered_price_rupees),
          available_quantity: Number(respForm.available_quantity),
        }),
      });
      setRespondingTo(null);
      navigate(`/messages/${res.conversation_id}`);
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 py-8">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold">Wanted Materials</h1>
          <p className="text-sm text-[#5A6660]">
            Reverse marketplace — publish materials you need and receive direct offers from local suppliers.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!user) return navigate('/login');
            setShowCreate((v) => !v);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829]"
        >
          <Plus className="w-4 h-4" /> Post Wanted Request
        </button>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-[#E3E8E5] p-6 mb-8 space-y-4">
          <h2 className="font-semibold text-base">Publish a Material Requirement</h2>
          {error && <p className="text-xs text-red-600">{error}</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Required Material *</label>
              <input
                type="text"
                required
                value={form.material_title}
                onChange={(e) => setForm({ ...form, material_title: e.target.value })}
                placeholder="e.g. Looking for 200 kg dry coconut shells"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category *</label>
              <select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm bg-white"
              >
                <option value="">Select category</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium mb-1">Quantity *</label>
                <input
                  type="number"
                  required
                  value={form.required_quantity}
                  onChange={(e) => setForm({ ...form, required_quantity: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Unit *</label>
                <select
                  value={form.measurement_unit}
                  onChange={(e) => setForm({ ...form, measurement_unit: e.target.value })}
                  className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm bg-white"
                >
                  {['kilogram', 'ton', 'piece', 'bag', 'bundle', 'load', 'litre', 'metre', 'other'].map((u) => (
                    <option key={u} value={u}>{u}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Target Budget (₹, optional)</label>
              <input
                type="number"
                value={form.target_price_rupees}
                onChange={(e) => setForm({ ...form, target_price_rupees: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">District *</label>
              <input
                type="text"
                required
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Location / Area *</label>
              <input
                type="text"
                required
                value={form.location_text}
                onChange={(e) => setForm({ ...form, location_text: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">PIN Code *</label>
              <input
                type="text"
                required
                maxLength={6}
                pattern="[0-9]{6}"
                value={form.pin_code}
                onChange={(e) => setForm({ ...form, pin_code: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium mb-1">Additional Details</label>
              <textarea
                rows={3}
                value={form.details}
                onChange={(e) => setForm({ ...form, details: e.target.value })}
                className="w-full px-3.5 py-2 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-xl border border-[#DCE3DF] text-sm">
              Cancel
            </button>
            <button type="submit" className="px-5 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">
              Publish Requirement
            </button>
          </div>
        </form>
      )}

      {isLoading ? (
        <div className="text-sm text-[#5A6660]">Loading wanted requests...</div>
      ) : (data?.items?.length ?? 0) === 0 ? (
        <EmptyState
          title="No wanted requests yet"
          description="Post what material or reusable resource you need, and let local sellers send you offers directly."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {data!.items.map((w: any) => (
            <div key={w.id} className="bg-white rounded-2xl border border-[#E3E8E5] p-5 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 text-xs text-[#5A6660] mb-1">
                  <span className="font-medium text-[#2D6A4F]">{w.category_name}</span>
                  <span>{formatRelativeDate(w.created_at)}</span>
                </div>
                <h3 className="font-bold text-base text-[#1C2420]">{w.material_title}</h3>
                <p className="text-sm text-[#3C4942] mt-1">
                  Need: <strong>{w.required_quantity} {w.measurement_unit}</strong>
                  {w.target_price_paise ? ` • Target: ${formatPaise(w.target_price_paise)}` : ''}
                </p>
                {w.details && <p className="text-xs text-[#5A6660] mt-2 line-clamp-2">{w.details}</p>}
                <div className="mt-3 flex items-center gap-2 text-xs text-[#5A6660]">
                  <MapPin className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  <span>{w.district} ({w.pin_code}) • Posted by {w.buyer_name}</span>
                </div>
              </div>
              <div className="pt-3 border-t border-[#EEF2F0] flex items-center justify-between">
                <span className="text-xs text-[#7A8780]">{w.response_count} supplier responses</span>
                {user?.id !== w.buyer_id && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!user) return navigate('/login');
                      setRespondingTo(w);
                      setRespForm({
                        offered_price_rupees: w.target_price_paise ? String(Math.round(w.target_price_paise / 100)) : '',
                        available_quantity: String(w.required_quantity),
                        measurement_unit: w.measurement_unit,
                        message: '',
                      });
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#1B4332] text-white text-xs font-semibold"
                  >
                    <MessageSquare className="w-3.5 h-3.5" /> Send Supplier Offer
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <BottomSheet
        open={Boolean(respondingTo)}
        onClose={() => setRespondingTo(null)}
        title="Respond to Wanted Request"
      >
        {respondingTo && (
          <form onSubmit={handleRespond} className="space-y-4">
            <p className="text-xs text-[#5A6660]">{respondingTo.material_title}</p>
            {error && <p className="text-xs text-red-600">{error}</p>}
            <div>
              <label className="block text-xs font-medium mb-1">Your Offer Price (₹) *</label>
              <input
                type="number"
                required
                min={0}
                value={respForm.offered_price_rupees}
                onChange={(e) => setRespForm({ ...respForm, offered_price_rupees: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Available Quantity ({respForm.measurement_unit}) *</label>
              <input
                type="number"
                required
                value={respForm.available_quantity}
                onChange={(e) => setRespForm({ ...respForm, available_quantity: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Message to Buyer *</label>
              <textarea
                rows={3}
                required
                value={respForm.message}
                onChange={(e) => setRespForm({ ...respForm, message: e.target.value })}
                placeholder="Share material quality, availability, and location..."
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRespondingTo(null)} className="px-4 py-2.5 rounded-xl border border-[#DCE3DF] text-sm">
                Cancel
              </button>
              <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">
                Send Offer &amp; Start Chat
              </button>
            </div>
          </form>
        )}
      </BottomSheet>
    </div>
  );
}
