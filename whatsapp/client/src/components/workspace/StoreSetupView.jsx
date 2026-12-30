import React, { useState, useEffect } from 'react';
import {
  Package,
  Store,
  Plus,
  Trash2,
  Check,
  Loader2,
  Image as ImageIcon,
  Globe,
  Key,
  Link2,
  ExternalLink
} from 'lucide-react';
import {
  saveWorkspaceProduct,
  deleteWorkspaceProduct,
  saveWorkspaceProfile,
  safeHttpUrl
} from '../../lib/workspaceApi';
import ImageUploaderField from './ImageUploaderField';

const PLATFORM_PRESETS = ['Shopify', 'Cloudflare', 'Custom Store', 'REST API', 'Webhook', 'Other'];

export default function StoreSetupView({
  user,
  workspace,
  setWorkspace,
  initialTab = 'catalog',
  isPro = false,
  onOpenUpgrade,
  showToast
}) {
  const userId = user?.id || user?.email;
  const products = workspace?.crm?.products || [];
  const [tab, setTab] = useState(initialTab === 'business' ? 'business' : 'catalog'); // 'catalog' | 'business'

  useEffect(() => {
    setTab(initialTab === 'business' ? 'business' : 'catalog');
  }, [initialTab]);

  // Business Setup + Platform Links
  const [bizForm, setBizForm] = useState(() => ({
    businessName: workspace?.profile?.businessName || 'Untitled',
    businessType: workspace?.profile?.businessType || '',
    welcomeEnabled: Boolean(workspace?.profile?.welcomeEnabled),
    welcomeMessage: workspace?.profile?.welcomeMessage || '',
    dailySafeCap: workspace?.profile?.dailySafeCap || 200,
    platformLinks: Array.isArray(workspace?.profile?.platformLinks)
      ? workspace.profile.platformLinks
      : []
  }));
  const [savingBiz, setSavingBiz] = useState(false);

  // Add Platform / API Link form
  const [platForm, setPlatForm] = useState({
    name: '',
    platform: 'Shopify',
    url: '',
    apiKey: ''
  });

  // Add Product form
  const [prodForm, setProdForm] = useState({
    name: '',
    price: '',
    category: '',
    keyword: '',
    description: '',
    imageUrl: '',
    stockQty: '',
    inStock: true
  });

  useEffect(() => {
    if (!workspace?.profile) return;
    setBizForm({
      businessName: workspace.profile.businessName || 'Untitled',
      businessType: workspace.profile.businessType || '',
      welcomeEnabled: Boolean(workspace.profile.welcomeEnabled),
      welcomeMessage: workspace.profile.welcomeMessage || '',
      dailySafeCap: workspace.profile.dailySafeCap || 200,
      platformLinks: Array.isArray(workspace.profile.platformLinks)
        ? workspace.profile.platformLinks
        : []
    });
  }, [workspace?.profile]);

  const handleSaveBusiness = async (e, explicitForm) => {
    if (e) e.preventDefault();
    const payload = explicitForm || bizForm;
    setSavingBiz(true);
    const nextWs = await saveWorkspaceProfile(userId, workspace, {
      ...payload,
      businessName: (payload.businessName || '').trim() || 'Untitled'
    });
    setWorkspace(nextWs);
    setSavingBiz(false);
    if (showToast) showToast('Business setup saved');
  };

  const handleAddPlatformLink = async (e) => {
    e.preventDefault();
    const cleanUrl = safeHttpUrl(platForm.url.trim());
    if (!platForm.name.trim() || !cleanUrl) {
      if (showToast) showToast('Enter a connection name and valid https:// URL');
      return;
    }
    const nextLinks = [
      {
        id: `pl_${Date.now().toString(36)}`,
        name: platForm.name.trim(),
        platform: platForm.platform || 'Other',
        url: cleanUrl,
        apiKey: platForm.apiKey.trim(),
        createdAt: new Date().toISOString()
      },
      ...(bizForm.platformLinks || [])
    ];
    const nextBiz = { ...bizForm, platformLinks: nextLinks };
    setBizForm(nextBiz);
    setPlatForm({ name: '', platform: 'Shopify', url: '', apiKey: '' });
    await handleSaveBusiness(null, nextBiz);
  };

  const handleDeletePlatformLink = async (id) => {
    const nextLinks = (bizForm.platformLinks || []).filter((p) => p.id !== id);
    const nextBiz = { ...bizForm, platformLinks: nextLinks };
    setBizForm(nextBiz);
    await handleSaveBusiness(null, nextBiz);
  };

  const handleSaveProduct = async (e) => {
    e.preventDefault();
    if (!prodForm.name.trim() || !prodForm.price.trim()) return;
    const hasQty = prodForm.stockQty !== '' && prodForm.stockQty !== null && prodForm.stockQty !== undefined;
    const parsedQty = hasQty ? Math.max(0, parseInt(prodForm.stockQty, 10) || 0) : undefined;
    const nextWs = await saveWorkspaceProduct(userId, workspace, {
      ...prodForm,
      name: prodForm.name.trim(),
      price: prodForm.price.trim(),
      imageUrl: safeHttpUrl(prodForm.imageUrl),
      keyword: prodForm.keyword.trim() || prodForm.name.trim().toLowerCase().split(' ')[0],
      ...(parsedQty !== undefined ? { stockQty: parsedQty, inStock: parsedQty > 0 } : { inStock: true })
    });
    setWorkspace(nextWs);
    setProdForm({ name: '', price: '', category: '', keyword: '', description: '', imageUrl: '', stockQty: '', inStock: true });
    if (showToast) showToast('Product added & synced to Google Sheets');
  };

  const handleDeleteProduct = async (id) => {
    const nextWs = await deleteWorkspaceProduct(userId, workspace, id);
    setWorkspace(nextWs);
    if (showToast) showToast('Product removed');
  };

  return (
    <div className="space-y-5 pb-8">
      {/* Top Bar */}
      <div className="bg-white border border-[#EAE8E1] rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#171614] text-[#25D366] flex items-center justify-center shrink-0">
            <Store className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-[16px] font-semibold text-[#171614] tracking-tight">
              {bizForm.businessName || 'Untitled'} · Business &amp; Store
            </h2>
            <p className="text-xs text-[#7D7A72]">
              Configure your business profile, connect external store/API URLs (Shopify, Cloudflare, etc.), and manage your catalog.
            </p>
          </div>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1]">
          <button
            type="button"
            onClick={() => setTab('business')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'business' ? 'bg-[#171614] text-white' : 'text-[#66635B] hover:text-[#171614]'
            }`}
          >
            <Store className="w-3.5 h-3.5" />
            <span>Business &amp; Platforms</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              tab === 'catalog' ? 'bg-[#171614] text-white' : 'text-[#66635B] hover:text-[#171614]'
            }`}
          >
            <Package className="w-3.5 h-3.5" />
            <span>Product Catalog ({products.length})</span>
          </button>
        </div>
      </div>

      {/* TAB 1: BUSINESS SETUP + PLATFORM / STORE API CONNECTIONS */}
      {tab === 'business' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left: Business Identity & Welcome Settings */}
          <form
            onSubmit={handleSaveBusiness}
            className="lg:col-span-6 bg-white border border-[#EAE8E1] rounded-2xl p-5 space-y-4"
          >
            <h3 className="text-[14.5px] font-semibold text-[#171614]">Business Details</h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Business name</label>
                <input
                  type="text"
                  value={bizForm.businessName}
                  onChange={(e) => setBizForm({ ...bizForm, businessName: e.target.value })}
                  placeholder="Untitled"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs outline-none"
                />
              </div>
              <div>
                <label className="block text-[11.5px] font-medium text-[#66635B] mb-1.5">Daily broadcast safe cap</label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  value={bizForm.dailySafeCap}
                  onChange={(e) => setBizForm({ ...bizForm, dailySafeCap: Number(e.target.value) || 200 })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] focus:border-[#171614] focus:bg-white text-xs font-mono outline-none"
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#171614]">First-message welcome greeting</span>
                <button
                  type="button"
                  onClick={() => setBizForm({ ...bizForm, welcomeEnabled: !bizForm.welcomeEnabled })}
                  className={`w-9 h-5 rounded-full p-0.5 transition-colors cursor-pointer ${
                    bizForm.welcomeEnabled ? 'bg-[#128C4A]' : 'bg-[#DDDAD2]'
                  }`}
                >
                  <span className={`block w-4 h-4 rounded-full bg-white transition-transform ${bizForm.welcomeEnabled ? 'translate-x-4' : 'translate-x-0'}`} />
                </button>
              </div>
              <textarea
                rows={3}
                value={bizForm.welcomeMessage}
                onChange={(e) => setBizForm({ ...bizForm, welcomeMessage: e.target.value })}
                placeholder="Hi! Thanks for messaging us..."
                className="w-full px-3 py-2 rounded-xl bg-white border border-[#EAE8E1] text-xs outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={savingBiz}
              className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {savingBiz ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
              <span>{savingBiz ? 'Saving...' : 'Save Business Setup'}</span>
            </button>
          </form>

          {/* Right: Connect Any Store / Platform URL + API Key (Shopify, Cloudflare, Custom API...) */}
          <div className="lg:col-span-6 bg-white border border-[#EAE8E1] rounded-2xl p-5 space-y-4">
            <div>
              <div className="flex items-center gap-2">
                <Globe className="w-4 h-4 text-[#128C4A]" />
                <h3 className="text-[14.5px] font-semibold text-[#171614]">
                  Connected Platforms &amp; API Keys
                </h3>
              </div>
              <p className="text-xs text-[#7D7A72] mt-0.5">
                Link your Shopify store, Cloudflare Worker, or any custom URL &amp; API key for your business workspace.
              </p>
            </div>

            <form onSubmit={handleAddPlatformLink} className="p-3.5 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  required
                  value={platForm.name}
                  onChange={(e) => setPlatForm({ ...platForm, name: e.target.value })}
                  placeholder="Label (e.g. Main Store)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#DEDCD4] text-xs outline-none focus:border-[#171614]"
                />
                <select
                  value={platForm.platform}
                  onChange={(e) => setPlatForm({ ...platForm, platform: e.target.value })}
                  className="px-3 py-2 rounded-xl bg-white border border-[#DEDCD4] text-xs outline-none"
                >
                  {PLATFORM_PRESETS.map((p) => (
                    <option key={p} value={p}>{p}</option>
                  ))}
                </select>
              </div>
              <div className="relative">
                <Link2 className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="url"
                  required
                  value={platForm.url}
                  onChange={(e) => setPlatForm({ ...platForm, url: e.target.value })}
                  placeholder="https://your-store.myshopify.com or https://api.workers.dev"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#DEDCD4] text-xs font-mono outline-none focus:border-[#171614]"
                />
              </div>
              <div className="relative">
                <Key className="w-3.5 h-3.5 text-[#9A968C] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  value={platForm.apiKey}
                  onChange={(e) => setPlatForm({ ...platForm, apiKey: e.target.value })}
                  placeholder="API Key / Access Token (optional)"
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-white border border-[#DEDCD4] text-xs font-mono outline-none focus:border-[#171614]"
                />
              </div>
              <button
                type="submit"
                disabled={savingBiz}
                className="w-full py-2 rounded-xl bg-[#128C4A] hover:bg-[#0F763E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Connect Platform URL</span>
              </button>
            </form>

            {/* Connected Links List */}
            <div className="space-y-2">
              {(bizForm.platformLinks || []).map((pl) => (
                <div
                  key={pl.id}
                  className="p-3 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[#171614] truncate">{pl.name}</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EDF9F2] text-[#128C4A]">
                        {pl.platform}
                      </span>
                      {pl.apiKey && (
                        <span className="text-[10px] font-mono text-[#7D7A72]">Key saved</span>
                      )}
                    </div>
                    <a
                      href={pl.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] font-mono text-[#66635B] hover:text-[#128C4A] inline-flex items-center gap-1 truncate max-w-full mt-0.5"
                    >
                      <span className="truncate">{pl.url}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeletePlatformLink(pl.id)}
                    className="p-1.5 text-[#9A968C] hover:text-red-600 rounded-lg cursor-pointer shrink-0"
                    title="Disconnect"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
              {(bizForm.platformLinks || []).length === 0 && (
                <p className="text-xs text-[#8E8B82] text-center py-3">
                  No external platforms connected yet.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCT CATALOG */}
      {tab === 'catalog' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <form
            onSubmit={handleSaveProduct}
            className="lg:col-span-5 bg-white border border-[#EAE8E1] rounded-2xl p-5 space-y-3.5"
          >
            <h3 className="text-[14.5px] font-semibold text-[#171614]">Add product to catalog</h3>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                value={prodForm.name}
                onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                placeholder="Product name *"
                className="px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
              />
              <input
                type="text"
                required
                value={prodForm.price}
                onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                placeholder="Price (e.g. ₹999) *"
                className="px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none focus:border-[#171614] focus:bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={prodForm.keyword}
                onChange={(e) => setProdForm({ ...prodForm, keyword: e.target.value })}
                placeholder="Auto-send keyword"
                className="px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
              />
              <input
                type="number"
                min={0}
                value={prodForm.stockQty}
                onChange={(e) => setProdForm({ ...prodForm, stockQty: e.target.value })}
                placeholder="Stock qty (optional)"
                className="px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs font-mono outline-none focus:border-[#171614] focus:bg-white"
              />
            </div>
            <textarea
              rows={2}
              value={prodForm.description}
              onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
              placeholder="Short description..."
              className="w-full px-3 py-2 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] text-xs outline-none resize-none focus:border-[#171614] focus:bg-white"
            />
            <ImageUploaderField
              value={prodForm.imageUrl}
              onChange={(url) => setProdForm({ ...prodForm, imageUrl: url })}
              isPro={isPro}
              onOpenUpgrade={onOpenUpgrade}
              showToast={showToast}
              context="Catalog Product"
              label="Product image (URL or Pro Upload)"
            />
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#171614] hover:bg-[#2B2A27] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Product</span>
            </button>
          </form>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {products.map((p) => (
              <div
                key={p.id}
                className="bg-white border border-[#EAE8E1] rounded-2xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  {p.imageUrl ? (
                    <img
                      src={p.imageUrl}
                      alt={p.name}
                      className="w-14 h-14 rounded-xl object-cover border border-[#EAE8E1] shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-[#FAF9F6] border border-[#EAE8E1] flex items-center justify-center text-[#9A968C] shrink-0">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <h4 className="text-xs font-semibold text-[#171614] truncate">{p.name}</h4>
                      <span className="text-xs font-mono font-bold text-[#128C4A] shrink-0">{p.price}</span>
                    </div>
                    {p.description && (
                      <p className="text-[11px] text-[#7D7A72] mt-1 line-clamp-2">{p.description}</p>
                    )}
                    <div className="mt-1.5 flex items-center gap-1.5 flex-wrap">
                      {p.keyword && (
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#FAF9F6] border border-[#EAE8E1] text-[#66635B]">
                          kw: {p.keyword}
                        </span>
                      )}
                      <span className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${p.inStock !== false ? 'bg-[#EDF9F2] text-[#128C4A]' : 'bg-red-50 text-red-600'}`}>
                        {p.inStock !== false ? 'In Stock' : 'Out of Stock'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="flex justify-end pt-1 border-t border-[#F3F2EE]">
                  <button
                    type="button"
                    onClick={() => handleDeleteProduct(p.id)}
                    className="text-[11px] text-[#8E8B82] hover:text-red-600 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" /> Remove
                  </button>
                </div>
              </div>
            ))}
            {products.length === 0 && (
              <div className="sm:col-span-2 bg-white border border-dashed border-[#DEDCD4] rounded-2xl p-10 text-center text-xs text-[#7D7A72]">
                No products in catalog yet. Add your first product on the left — it auto-syncs to Google Sheets &amp; Wapp AI.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
