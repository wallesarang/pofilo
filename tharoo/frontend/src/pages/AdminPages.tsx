import { useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  LayoutDashboard,
  Users,
  Package,
  ShoppingBag,
  CreditCard,
  Wallet,
  Flag,
  FolderTree,
  Settings,
} from 'lucide-react';
import { apiRequest, formatPaise, formatRelativeDate, mediaUrl } from '../services/api';

const ADMIN_NAV = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/payouts', label: 'Payouts', icon: Wallet },
  { to: '/admin/listings', label: 'Listings', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
  { to: '/admin/users', label: 'Users', icon: Users },
  { to: '/admin/disputes', label: 'Disputes', icon: Flag },
  { to: '/admin/categories', label: 'Categories', icon: FolderTree },
  { to: '/admin/settings', label: 'Settings & Audit', icon: Settings },
];

export function AdminLayout() {
  const location = useLocation();
  return (
    <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
      <aside className="lg:col-span-3">
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-3 space-y-1 sticky top-20">
          <div className="px-3 py-2 text-xs font-bold uppercase tracking-wider text-[#1B4332]">THAROO Admin</div>
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active = location.pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition ${
                  active ? 'bg-[#1B4332] text-white' : 'text-[#3C4942] hover:bg-[#F2F7F4]'
                }`}
              >
                <Icon className="w-4 h-4" /> {item.label}
              </Link>
            );
          })}
        </div>
      </aside>
      <div className="lg:col-span-9 min-w-0">
        <Outlet />
      </div>
    </div>
  );
}

export function AdminOverviewPage() {
  const { data: s, isLoading } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () => apiRequest<Record<string, number>>('/admin/overview'),
  });

  const metrics = [
    { label: 'Registered Users', val: s?.registered_users ?? 0 },
    { label: 'Active Listings', val: s?.active_listings ?? 0 },
    { label: 'Pending Approvals', val: s?.pending_approvals ?? 0 },
    { label: 'Active Orders', val: s?.active_orders ?? 0 },
    { label: 'Pending Payment Verifications', val: s?.pending_payment_verifications ?? 0 },
    { label: 'Pending Seller Payouts', val: s?.pending_seller_payouts ?? 0 },
    { label: 'Completed Transactions', val: s?.completed_transactions ?? 0 },
    { label: 'Platform Revenue', val: formatPaise(s?.platform_revenue_paise ?? 0) },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Administration Overview</h1>
        <p className="text-sm text-[#5A6660]">Live marketplace metrics calculated directly from persistent storage.</p>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {metrics.map((m) => (
          <div key={m.label} className="bg-white rounded-2xl border border-[#E3E8E5] p-5">
            <div className="text-2xl font-extrabold text-[#1B4332]">{isLoading ? '—' : m.val}</div>
            <div className="text-xs text-[#5A6660] mt-1">{m.label}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminPaymentsPage() {
  const { data: items = [], refetch } = useQuery({
    queryKey: ['admin-payments'],
    queryFn: () => apiRequest<any[]>('/admin/payments'),
  });

  const decide = async (submissionId: string, decision: 'confirmed' | 'rejected' | 'needs_info') => {
    const notes = window.prompt(`Optional audit notes for "${decision}":`) || '';
    await apiRequest(`/admin/payments/${submissionId}/verify`, {
      method: 'POST',
      body: JSON.stringify({ decision, notes }),
    });
    refetch();
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold">Manual UPI Payment Verifications</h1>
        <p className="text-sm text-[#5A6660]">Verify buyer UTR references against your bank/UPI statement before confirming orders.</p>
      </div>
      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-8 text-center text-sm text-[#5A6660]">
          No payment submissions yet.
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((p: any) => (
            <div key={p.id} className="bg-white rounded-2xl border border-[#E3E8E5] p-5 space-y-3">
              <div className="flex flex-wrap justify-between gap-2">
                <div>
                  <span className="font-mono text-xs font-bold text-[#1B4332]">{p.order_number}</span>
                  <h3 className="font-semibold text-sm">{p.item_title}</h3>
                  <p className="text-xs text-[#5A6660]">
                    Buyer: {p.buyer_name} ({p.buyer_mobile}) • Seller: {p.seller_name}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold capitalize bg-[#F2F7F4] text-[#1B4332] self-start">
                  {p.status}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs bg-[#F7F8F5] p-3 rounded-xl">
                <div><span className="text-[#7A8780] block">UTR Reference</span><strong className="font-mono">{p.upi_reference}</strong></div>
                <div><span className="text-[#7A8780] block">Submitted Amount</span><strong>{formatPaise(p.amount_paise)}</strong></div>
                <div><span className="text-[#7A8780] block">Order Total</span><strong>{formatPaise(p.total_payable_paise)}</strong></div>
                <div><span className="text-[#7A8780] block">Payment Date</span><strong>{p.payment_date}</strong></div>
              </div>
              {p.screenshot_url && (
                <a href={mediaUrl(p.screenshot_url)} target="_blank" rel="noreferrer" className="text-xs text-[#1B4332] underline inline-block">
                  View uploaded payment screenshot
                </a>
              )}
              {p.status === 'pending' && (
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => decide(p.id, 'confirmed')} className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-xs font-semibold">
                    Confirm Payment
                  </button>
                  <button type="button" onClick={() => decide(p.id, 'needs_info')} className="px-4 py-2 rounded-xl bg-amber-100 text-amber-900 text-xs font-semibold">
                    Request More Info
                  </button>
                  <button type="button" onClick={() => decide(p.id, 'rejected')} className="px-4 py-2 rounded-xl border border-red-200 text-red-600 text-xs font-semibold">
                    Reject Payment
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminPayoutsPage() {
  const { data: payouts = [], refetch } = useQuery({
    queryKey: ['admin-payouts'],
    queryFn: () => apiRequest<any[]>('/admin/payouts'),
  });

  const updatePayout = async (p: any, status: string) => {
    const ref = status === 'paid' ? window.prompt('Enter bank/UPI payout transaction reference:', p.transaction_reference || '') : p.transaction_reference;
    if (status === 'paid' && !ref) return;
    await apiRequest(`/admin/payouts/${p.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status, transaction_reference: ref || undefined }),
    });
    refetch();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Seller Payout Management</h1>
      {payouts.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-8 text-center text-sm text-[#5A6660]">No seller payouts queued yet.</div>
      ) : (
        <div className="space-y-3">
          {payouts.map((p: any) => (
            <div key={p.id} className="bg-white rounded-2xl border border-[#E3E8E5] p-5 flex flex-wrap justify-between gap-4">
              <div className="text-xs space-y-1">
                <p className="font-mono font-bold text-[#1B4332]">{p.order_number} — {p.item_title}</p>
                <p className="text-sm font-bold">{formatPaise(p.payout_amount_paise)} to {p.seller_name} ({p.seller_mobile})</p>
                <p className="text-[#5A6660]">Destination: {p.destination_upi_or_bank || p.seller_upi_id || 'Not provided by seller'}</p>
                {p.transaction_reference && <p>Payout Ref: <span className="font-mono">{p.transaction_reference}</span></p>}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-semibold capitalize bg-[#F2F7F4] text-[#1B4332]">{p.status}</span>
                {p.status !== 'paid' && (
                  <>
                    <button type="button" onClick={() => updatePayout(p, 'processing')} className="px-3 py-1.5 rounded-lg border border-[#DCE3DF] text-xs font-medium">Processing</button>
                    <button type="button" onClick={() => updatePayout(p, 'paid')} className="px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold">Record Paid</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminListingsPage() {
  const { data: items = [], refetch } = useQuery({
    queryKey: ['admin-listings'],
    queryFn: () => apiRequest<any[]>('/admin/listings'),
  });

  const action = async (id: string, type: 'approve' | 'reject' | 'remove') => {
    if (type === 'remove') {
      await apiRequest(`/admin/listings/${id}`, { method: 'DELETE' });
    } else if (type === 'reject') {
      const reason = window.prompt('Rejection reason:') || 'Does not meet guidelines';
      await apiRequest(`/admin/listings/${id}/reject`, { method: 'POST', body: JSON.stringify({ reason }) });
    } else {
      await apiRequest(`/admin/listings/${id}/approve`, { method: 'POST' });
    }
    refetch();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Listing Moderation</h1>
      {items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-8 text-center text-sm text-[#5A6660]">No listings in database.</div>
      ) : (
        <div className="space-y-3">
          {items.map((l: any) => (
            <div key={l.id} className="bg-white rounded-2xl border border-[#E3E8E5] p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-sm">{l.title}</p>
                <p className="text-xs text-[#5A6660]">
                  {l.category_name} • {l.owner_name} ({l.owner_mobile}) • Status: <strong className="capitalize">{l.status}</strong>
                </p>
              </div>
              <div className="flex gap-2">
                {l.status !== 'active' && (
                  <button type="button" onClick={() => action(l.id, 'approve')} className="px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold">Approve</button>
                )}
                {l.status !== 'rejected' && (
                  <button type="button" onClick={() => action(l.id, 'reject')} className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-semibold">Reject</button>
                )}
                <button type="button" onClick={() => action(l.id, 'remove')} className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 text-xs font-semibold">Remove</button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminUsersPage() {
  const [q, setQ] = useState('');
  const { data: users = [], refetch } = useQuery({
    queryKey: ['admin-users', q],
    queryFn: () => apiRequest<any[]>(`/admin/users?q=${encodeURIComponent(q)}`),
  });

  const toggleSuspend = async (u: any) => {
    const suspended = !u.is_suspended;
    const reason = suspended ? window.prompt('Reason for suspension:') || 'Policy violation' : '';
    await apiRequest(`/admin/users/${u.id}/suspend`, { method: 'PATCH', body: JSON.stringify({ suspended, reason }) });
    refetch();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-bold">User Management</h1>
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search name, email, phone..."
          className="px-3.5 py-2 rounded-xl border border-[#DCE3DF] bg-white text-sm"
        />
      </div>
      <div className="bg-white rounded-2xl border border-[#E3E8E5] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F8F5] text-[#5A6660] border-b border-[#E3E8E5]">
            <tr>
              <th className="p-3">User</th>
              <th className="p-3">Contact</th>
              <th className="p-3">Location</th>
              <th className="p-3">Status</th>
              <th className="p-3">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F0]">
            {users.map((u: any) => (
              <tr key={u.id}>
                <td className="p-3 font-medium">{u.full_name} {u.admin_role && <span className="text-[#1B4332] font-bold">({u.admin_role})</span>}</td>
                <td className="p-3">{u.email}<br />{u.mobile_number}</td>
                <td className="p-3">{u.district || '—'}, {u.pin_code || '—'}</td>
                <td className="p-3">{u.is_suspended ? <span className="text-red-600 font-semibold">Suspended</span> : <span className="text-emerald-700">Active</span>}</td>
                <td className="p-3">
                  {!u.admin_role && (
                    <button type="button" onClick={() => toggleSuspend(u)} className="px-3 py-1 rounded-lg border border-[#DCE3DF] hover:bg-[#F7F8F5]">
                      {u.is_suspended ? 'Reactivate' : 'Suspend'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminOrdersPage() {
  const { data: orders = [] } = useQuery({
    queryKey: ['admin-orders'],
    queryFn: () => apiRequest<any[]>('/admin/orders'),
  });
  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">All Marketplace Orders</h1>
      <div className="bg-white rounded-2xl border border-[#E3E8E5] overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-[#F7F8F5] text-[#5A6660] border-b border-[#E3E8E5]">
            <tr>
              <th className="p-3">Order</th>
              <th className="p-3">Item</th>
              <th className="p-3">Buyer / Seller</th>
              <th className="p-3">Total</th>
              <th className="p-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EEF2F0]">
            {orders.length === 0 ? (
              <tr><td colSpan={5} className="p-6 text-center text-[#5A6660]">No orders recorded yet.</td></tr>
            ) : (
              orders.map((o: any) => (
                <tr key={o.id}>
                  <td className="p-3 font-mono font-semibold">{o.order_number}</td>
                  <td className="p-3">{o.item_title}</td>
                  <td className="p-3">B: {o.buyer_name}<br />S: {o.seller_name}</td>
                  <td className="p-3 font-semibold">{o.is_free_order ? 'Free' : formatPaise(o.total_payable_paise)}</td>
                  <td className="p-3 capitalize">{String(o.status).replace(/_/g, ' ')}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function AdminDisputesPage() {
  const { data: reports = [], refetch } = useQuery({
    queryKey: ['admin-reports'],
    queryFn: () => apiRequest<any[]>('/admin/reports'),
  });

  const resolve = async (id: string, status: 'resolved' | 'dismissed') => {
    const notes = window.prompt('Resolution notes:') || '';
    await apiRequest(`/admin/reports/${id}`, { method: 'PATCH', body: JSON.stringify({ status, resolution_notes: notes }) });
    refetch();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Disputes &amp; Reports</h1>
      {reports.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-8 text-center text-sm text-[#5A6660]">No reports filed.</div>
      ) : (
        <div className="space-y-3">
          {reports.map((r: any) => (
            <div key={r.id} className="bg-white rounded-2xl border border-[#E3E8E5] p-4 flex flex-wrap justify-between gap-3">
              <div className="text-xs space-y-1">
                <p className="font-semibold text-sm">{r.reason} <span className="font-normal text-[#5A6660]">({r.target_type})</span></p>
                <p className="text-[#5A6660]">Reported by {r.reporter_name} • {formatRelativeDate(r.created_at)}</p>
                {r.details && <p>{r.details}</p>}
              </div>
              <div className="flex gap-2 items-center">
                <span className="px-2.5 py-1 rounded-full text-xs capitalize bg-[#F2F7F4]">{r.status}</span>
                {r.status === 'open' && (
                  <>
                    <button type="button" onClick={() => resolve(r.id, 'resolved')} className="px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold">Resolve</button>
                    <button type="button" onClick={() => resolve(r.id, 'dismissed')} className="px-3 py-1.5 rounded-lg border border-[#DCE3DF] text-xs">Dismiss</button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AdminCategoriesPage() {
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const { data: categories = [], refetch } = useQuery({
    queryKey: ['admin-categories'],
    queryFn: () => apiRequest<any[]>('/admin/categories'),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiRequest('/admin/categories', { method: 'POST', body: JSON.stringify({ name, slug }) });
    setName('');
    setSlug('');
    refetch();
  };

  const toggle = async (c: any) => {
    await apiRequest(`/admin/categories/${c.id}`, { method: 'PATCH', body: JSON.stringify({ is_active: !c.is_active }) });
    refetch();
  };

  return (
    <div className="space-y-5">
      <h1 className="text-xl font-bold">Categories Management</h1>
      <form onSubmit={handleCreate} className="bg-white rounded-2xl border border-[#E3E8E5] p-4 flex flex-wrap gap-3">
        <input
          type="text"
          required
          value={name}
          onChange={(e) => {
            setName(e.target.value);
            setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''));
          }}
          placeholder="Category name"
          className="flex-1 min-w-44 px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm"
        />
        <input type="text" required value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="slug" className="w-44 px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm" />
        <button type="submit" className="px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">Add Category</button>
      </form>
      <div className="bg-white rounded-2xl border border-[#E3E8E5] divide-y divide-[#EEF2F0]">
        {categories.map((c: any) => (
          <div key={c.id} className="p-3.5 flex items-center justify-between text-sm">
            <div>
              <span className="font-semibold">{c.name}</span> <span className="text-xs text-[#7A8780]">/{c.slug}</span>
            </div>
            <button type="button" onClick={() => toggle(c)} className="px-3 py-1 rounded-lg border border-[#DCE3DF] text-xs">
              {c.is_active ? 'Active' : 'Disabled'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function AdminSettingsPage() {
  const { data: settings, refetch } = useQuery({
    queryKey: ['admin-settings'],
    queryFn: () => apiRequest<any>('/admin/settings'),
  });
  const { data: logs = [] } = useQuery({
    queryKey: ['admin-audit-logs'],
    queryFn: () => apiRequest<any[]>('/admin/audit-logs'),
  });

  const [savedMsg, setSavedMsg] = useState('');

  const handleSave = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    await apiRequest('/admin/settings', {
      method: 'PATCH',
      body: JSON.stringify({
        marketplace_name: fd.get('marketplace_name'),
        upi_id: fd.get('upi_id'),
        upi_display_name: fd.get('upi_display_name'),
        payment_instructions: fd.get('payment_instructions'),
        commission_percent: Number(fd.get('commission_percent') || 0),
        require_listing_approval: fd.get('require_listing_approval') === 'on',
        whatsapp_enabled: fd.get('whatsapp_enabled') === 'on',
        maintenance_mode: fd.get('maintenance_mode') === 'on',
      }),
    });
    setSavedMsg('Platform settings saved and logged.');
    refetch();
  };

  if (!settings) return <div className="text-sm text-[#5A6660]">Loading settings...</div>;

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-bold">Platform Settings &amp; Audit Logs</h1>
      {savedMsg && <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">{savedMsg}</div>}

      <form onSubmit={handleSave} className="bg-white rounded-2xl border border-[#E3E8E5] p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Marketplace Name</label>
            <input name="marketplace_name" defaultValue={settings.marketplace_name} className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Platform Commission (%)</label>
            <input name="commission_percent" type="number" step="0.1" defaultValue={settings.commission_percent} className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">UPI ID (for Manual Verification)</label>
            <input name="upi_id" defaultValue={settings.upi_id || ''} placeholder="tharoo@upi" className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm" />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">UPI Account Display Name</label>
            <input name="upi_display_name" defaultValue={settings.upi_display_name || ''} placeholder="THAROO Marketplace" className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm" />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium mb-1">Payment Instructions</label>
            <textarea name="payment_instructions" rows={2} defaultValue={settings.payment_instructions || ''} className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm" />
          </div>
        </div>
        <div className="space-y-2 text-sm">
          <label className="flex items-center gap-2"><input type="checkbox" name="require_listing_approval" defaultChecked={Boolean(settings.require_listing_approval)} /> Require administrator approval before listings go live</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="whatsapp_enabled" defaultChecked={Boolean(settings.whatsapp_enabled)} /> Enable WhatsApp notifications ({settings.whatsapp_env_configured ? 'Server API configured' : 'Server API credentials not configured in .env'})</label>
          <label className="flex items-center gap-2"><input type="checkbox" name="maintenance_mode" defaultChecked={Boolean(settings.maintenance_mode)} /> Maintenance mode</label>
        </div>
        <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-semibold">Save Platform Settings</button>
      </form>

      <div className="bg-white rounded-2xl border border-[#E3E8E5] p-5 space-y-3">
        <h2 className="font-semibold text-base">Recent Administrator Audit Logs</h2>
        {logs.length === 0 ? (
          <p className="text-xs text-[#5A6660]">No audit records yet.</p>
        ) : (
          <div className="divide-y divide-[#EEF2F0] text-xs">
            {logs.slice(0, 25).map((log: any) => (
              <div key={log.id} className="py-2 flex flex-wrap justify-between gap-2">
                <span>
                  <strong className="text-[#1B4332]">{log.action}</strong> on {log.entity_type} by {log.admin_name}
                </span>
                <span className="text-[#7A8780]">{formatRelativeDate(log.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
