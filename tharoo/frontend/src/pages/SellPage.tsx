import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Upload, X, LocateFixed, MapPinOff, ChevronDown, Loader2, Plus, Trash2 } from 'lucide-react';
import { apiRequest } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { KERALA_DISTRICTS, getKeralaDistrictByPin, useLocationContext } from '../context/LocationContext';
import { BottomSheet } from '../components/BottomSheet';
import { SafeImage } from '../components/SafeImage';

const UNITS = ['kilogram', 'piece', 'bag', 'bundle', 'ton', 'load'];

const CATEGORY_MALAYALAM: Record<string, string> = {
  'fresh-coconuts': 'Fresh Coconuts (തേങ്ങ)',
  'tender-coconut': 'Tender Coconut (കരിക്ക്)',
  'coconut-shells': 'Dry Coconut Shells (ചിരട്ട)',
  'dry-coconut-copra': 'Dry Coconut / Copra (കൊട്ടത്തേങ്ങ / കൊപ്ര)',
  'coconut-products': 'Coconut Husk & Branches (ചകിരി / മടൽ)',
  'coconut-shell-craft': 'Coconut Shell Craft & Bowls (ചിരട്ട പാത്രം)',
  'agricultural-materials': 'Agricultural Materials & Manure (വളം / കൃഷി)',
  'wood-and-timber': 'Timber & Firewood (തടി / വിറക്)',
  'areca-nut': 'Areca Nut / Betel Nut (അടക്ക)',
  'banana-plantain': 'Banana & Leaves (വാഴ / വാഴയില)',
  'spices-pepper': 'Pepper & Spices (കുരുമുളക്)',
};

const CATEGORY_PHOTOS: Record<string, string> = {
  'fresh-coconuts': '/images/categories/fresh-coconuts.webp',
  'tender-coconut': '/images/categories/tender-coconut.webp',
  'coconut-shells': '/images/categories/coconut-products.webp',
  'dry-coconut-copra': '/images/categories/coconut-products.webp',
  'coconut-products': '/images/categories/coconut-products.webp',
  'coconut-shell-craft': '/images/categories/coconut-products.webp',
  'agricultural-materials': '/images/categories/agricultural-materials.webp',
  'wood-and-timber': '/images/categories/wood-and-timber.webp',
  'areca-nut': '/images/categories/areca-nut.webp',
  'banana-plantain': '/images/categories/banana-plantain.webp',
  'spices-pepper': '/images/categories/spices-pepper.webp',
};

const KERALA_AGRI_GRADES = [
  { label: 'Raw Scrap / Fuel Grade (ചിരട്ട - ഇന്ധനം)', hint: '₹15 – ₹25 / kg (~₹1.20 – ₹2.50 / pc)' },
  { label: 'Handicraft / Whole Halves (കൈത്തൊഴിൽ ചിരട്ട)', hint: '₹60 – ₹150 / kg (~₹5 – ₹15 / pc)' },
  { label: 'Finished / Polished Bowls (മിനുക്കിയ ചിരട്ട പാത്രം)', hint: '₹19 – ₹27 / piece' },
  { label: 'Dry Coconut / Copra (കൊട്ടത്തേങ്ങ / കൊപ്ര)', hint: '₹52 – ₹60 / kg (~₹20 – ₹35 / pc)' },
];

async function loadImageSource(file: File): Promise<{ source: CanvasImageSource; width: number; height: number; cleanup: () => void }> {
  // Prefer createImageBitmap with EXIF orientation applied (fixes sideways phone photos)
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' } as ImageBitmapOptions);
    return { source: bitmap, width: bitmap.width, height: bitmap.height, cleanup: () => bitmap.close() };
  } catch {
    // Fallback: decode via <img> (browsers apply EXIF orientation automatically)
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.src = url;
    try {
      await img.decode();
    } catch (err) {
      URL.revokeObjectURL(url);
      throw err;
    }
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      cleanup: () => URL.revokeObjectURL(url),
    };
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, type: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

async function compressImageUnder100Kb(file: File): Promise<File> {
  if (!file.type.startsWith('image/') && !/\.(heic|heif|jpe?g|png|webp)$/i.test(file.name)) {
    throw new Error('Please choose a photo file.');
  }

  const { source, width, height, cleanup } = await loadImageSource(file);
  if (!width || !height) {
    cleanup();
    throw new Error('This photo could not be opened. Please try another one.');
  }

  try {
    const MAX_BYTES = 98 * 1024;
    let maxDim = 1280;
    let quality = 0.8;
    const baseName = (file.name || 'photo').replace(/\.[^.]+$/, '') || 'photo';

    for (let attempt = 0; attempt < 10; attempt++) {
      const scale = Math.min(1, maxDim / Math.max(width, height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) break;
      // White background so transparent PNGs don't turn black on older browsers
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

      let blob = await canvasToBlob(canvas, 'image/webp', quality);
      // Some older browsers silently return PNG instead of WebP — fall back to JPEG then
      if (!blob || blob.type !== 'image/webp') {
        blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      }

      if (blob && blob.size <= MAX_BYTES) {
        const isWebp = blob.type === 'image/webp';
        return new File([blob], `${baseName}.${isWebp ? 'webp' : 'jpg'}`, {
          type: isWebp ? 'image/webp' : 'image/jpeg',
        });
      }

      if (quality > 0.5) {
        quality -= 0.1;
      } else {
        maxDim = Math.round(maxDim * 0.8);
      }
    }
    throw new Error('This photo could not be added. Please try another one.');
  } finally {
    cleanup();
  }
}

export function SellPage() {
  const { user } = useAuth();
  const {
    district: detectedDistrict,
    lat: ctxLat,
    lng: ctxLng,
    locating,
    requestBrowserLocation,
  } = useLocationContext();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<Array<{ id: string; name: string; slug: string }>>('/categories'),
  });

  const [categorySheetOpen, setCategorySheetOpen] = useState(false);
  const [shareExactLocation, setShareExactLocation] = useState<'none' | 'current'>('none');
  const [form, setForm] = useState({
    title: '',
    description: '',
    category_id: '',
    subcategory: '',
    condition: 'good',
    quantity: '10',
    measurement_unit: 'kilogram',
    pricing_type: 'negotiable' as 'free' | 'fixed' | 'negotiable',
    price_rupees: '',
    is_negotiable: true,
    location_text: user?.address?.full_address || '',
    district: user?.address?.district || detectedDistrict || 'Kozhikode',
    state: 'Kerala',
    pin_code: user?.address?.pin_code || '',
    alternate_contact: '',
    pickup_available: true,
    delivery_available: false,
  });

  const [photos, setPhotos] = useState<Array<{ file: File; preview: string }>>([]);
  const [variants, setVariants] = useState<
    Array<{ name: string; quantity: string; unit: string; price: string }>
  >([]);
  const [preparingPhotos, setPreparingPhotos] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const createdListingIdRef = useRef<string | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Silently keep district synced with detected IP/GPS location or 6-digit PIN
  useEffect(() => {
    const byPin = getKeralaDistrictByPin(form.pin_code);
    if (byPin && byPin !== form.district) {
      setForm((f) => ({ ...f, district: byPin }));
    } else if (!form.pin_code && detectedDistrict && form.district !== detectedDistrict) {
      setForm((f) => ({ ...f, district: detectedDistrict }));
    }
  }, [detectedDistrict, form.pin_code]);

  // Prefill form from URL query params (?name=...&category=...&grade=...&quantity=...&unit=...&note=...&price=...&variants=...&pickup=...)
  useEffect(() => {
    const name = searchParams.get('name') || searchParams.get('title');
    const categoryParam = searchParams.get('category');
    const grade = searchParams.get('grade');
    const quantity = searchParams.get('quantity');
    const unit = searchParams.get('unit');
    const note = searchParams.get('note');
    const price = searchParams.get('price');
    const pickup = searchParams.get('pickup');
    const variantsParam = searchParams.get('variants');

    const matchedCategory = categoryParam
      ? categories.find(
          (c) =>
            c.id === categoryParam ||
            c.slug === categoryParam ||
            c.name.toLowerCase() === categoryParam.toLowerCase()
        )
      : undefined;

    if (
      name ||
      matchedCategory ||
      grade ||
      quantity ||
      unit ||
      note ||
      price ||
      pickup
    ) {
      setForm((prev) => {
        const next = { ...prev };
        if (name) next.title = name;
        if (matchedCategory) next.category_id = matchedCategory.id;
        if (grade) next.subcategory = grade;
        if (quantity) next.quantity = quantity;
        if (unit) next.measurement_unit = unit;
        if (note) next.description = note;
        if (price) next.price_rupees = price;
        if (pickup) {
          const coordMatch = pickup.match(/^\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*$/);
          if (coordMatch) {
            setShareExactLocation('current');
          } else {
            next.location_text = pickup;
          }
        }
        return next;
      });
    }

    if (variantsParam) {
      try {
        const parsed = JSON.parse(variantsParam);
        if (Array.isArray(parsed)) {
          setVariants(
            parsed.map((v: { name?: string; quantity?: string; unit?: string; price?: string }) => ({
              name: String(v.name || ''),
              quantity: String(v.quantity || ''),
              unit: String(v.unit || 'piece'),
              price: String(v.price || ''),
            }))
          );
        }
      } catch {
        // Ignore malformed variants param
      }
    }
    // Run once when categories load
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [categories.length]);

  // Sync key form fields back to URL query params cleanly
  useEffect(() => {
    const next = new URLSearchParams();
    if (form.title) next.set('name', form.title);
    if (form.category_id) {
      const cat = categories.find((c) => c.id === form.category_id);
      next.set('category', cat ? cat.slug : form.category_id);
    }
    if (form.subcategory) next.set('grade', form.subcategory);
    if (form.quantity) next.set('quantity', form.quantity);
    if (form.measurement_unit) next.set('unit', form.measurement_unit);
    if (form.description) next.set('note', form.description);
    if (form.price_rupees) next.set('price', form.price_rupees);
    if (variants.length > 0) next.set('variants', JSON.stringify(variants));
    if (shareExactLocation === 'current' && ctxLat != null && ctxLng != null) {
      next.set('pickup', `${ctxLat},${ctxLng}`);
    } else if (form.location_text) {
      next.set('pickup', form.location_text);
    }
    setSearchParams(next, { replace: true });
  }, [
    form.title,
    form.category_id,
    form.subcategory,
    form.quantity,
    form.measurement_unit,
    form.description,
    form.price_rupees,
    form.location_text,
    variants,
    shareExactLocation,
    ctxLat,
    ctxLng,
    categories,
    setSearchParams,
  ]);

  const handleUseCurrentLocation = async () => {
    const ok = await requestBrowserLocation();
    if (ok) {
      setShareExactLocation('current');
    }
  };

  const handleFileAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const input = e.target;
    const files = Array.from(input.files || []);
    const remaining = Math.max(0, 3 - photos.length);
    if (remaining === 0 || files.length === 0) {
      input.value = '';
      return;
    }

    setPreparingPhotos(true);
    setError('');
    try {
      const preparedList: Array<{ file: File; preview: string }> = [];
      let skipped = 0;
      for (const f of files.slice(0, remaining)) {
        try {
          const webpFile = await compressImageUnder100Kb(f);
          preparedList.push({ file: webpFile, preview: URL.createObjectURL(webpFile) });
        } catch {
          skipped += 1;
        }
      }
      if (preparedList.length > 0) {
        setPhotos((prev) => [...prev, ...preparedList].slice(0, 3));
      }
      if (skipped > 0) {
        setError(
          skipped === 1
            ? 'One photo could not be added. Please try another photo.'
            : `${skipped} photos could not be added. Please try other photos.`
        );
      }
    } finally {
      setPreparingPhotos(false);
      input.value = '';
    }
  };

  const removePhoto = (idx: number) => {
    const target = photos[idx];
    if (target) URL.revokeObjectURL(target.preview);
    setPhotos((prev) => prev.filter((_, i) => i !== idx));
  };

  // Free preview memory when leaving the page
  const photosRef = useRef(photos);
  photosRef.current = photos;
  useEffect(() => {
    return () => {
      photosRef.current.forEach((p) => URL.revokeObjectURL(p.preview));
    };
  }, []);

  const variantsTotal = variants.reduce((sum, v) => {
    const qty = Number(v.quantity) || 0;
    const pr = Number(v.price) || 0;
    return sum + qty * pr;
  }, 0);

  const finalTotalRupees =
    form.pricing_type === 'free'
      ? 0
      : variants.length > 0
        ? Math.round(variantsTotal)
        : Number(form.price_rupees || 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    setUploadProgress(20);
    try {
      const variantLines =
        variants.length > 0
          ? '\n\nItems / Variants:\n' +
            variants
              .filter((v) => v.name.trim())
              .map(
                (v) =>
                  `• ${v.name.trim()}: ${v.quantity} ${v.unit} × ₹${v.price} = ₹${Math.round(
                    (Number(v.quantity) || 0) * (Number(v.price) || 0)
                  )}`
              )
              .join('\n')
          : '';

      // Reuse the already-created listing if only the photo step failed earlier (prevents duplicates)
      let listingId = createdListingIdRef.current;
      if (!listingId) {
        const created = await apiRequest<{ id: string }>('/listings', {
          method: 'POST',
          body: JSON.stringify({
            ...form,
            description: `${form.description}${variantLines}`,
            quantity: Number(form.quantity),
            price_rupees: finalTotalRupees,
            latitude: shareExactLocation === 'current' ? ctxLat : null,
            longitude: shareExactLocation === 'current' ? ctxLng : null,
            status: 'active',
          }),
        });
        listingId = created.id;
        createdListingIdRef.current = listingId;
      }

      setUploadProgress(55);
      if (photos.length > 0) {
        const fd = new FormData();
        for (const p of photos) {
          fd.append('images', p.file, p.file.name);
        }
        try {
          await apiRequest(`/listings/${listingId}/images`, {
            method: 'POST',
            body: fd,
          });
        } catch (imgErr: any) {
          throw new Error(
            imgErr?.message
              ? `Your item was saved, but photos could not be added: ${imgErr.message}. Tap Publish again to retry.`
              : 'Your item was saved, but photos could not be added. Tap Publish again to retry.'
          );
        }
      }
      setUploadProgress(100);

      photos.forEach((p) => URL.revokeObjectURL(p.preview));
      createdListingIdRef.current = null;
      navigate(`/listing/${listingId}`);
    } catch (err: any) {
      setError(err.message || 'Failed to publish listing');
      setUploadProgress(0);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-6 pb-28">
      <h1 className="text-xl font-bold text-[#1C2420] mb-1">Sell Agricultural &amp; Coconut Materials</h1>
      <p className="text-xs text-[#5A6660] mb-5">Simple listing for Kerala farmers &amp; households.</p>

      {error && <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-5 space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#3C4942] mb-1">Item Title *</label>
            <input
              type="text"
              required
              minLength={3}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Dry Coconut Shells (ചിരട്ട) — 50 kg"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C4942] mb-1">Category *</label>
              <button
                type="button"
                onClick={() => setCategorySheetOpen(true)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm bg-white flex items-center justify-between gap-2 text-left hover:border-[#1B4332] transition"
              >
                <span className={form.category_id ? 'text-[#1C2420] font-medium truncate' : 'text-[#7A8780]'}>
                  {(() => {
                    const selected = categories.find((c) => c.id === form.category_id);
                    return selected ? CATEGORY_MALAYALAM[selected.slug] || selected.name : 'Select category';
                  })()}
                </span>
                <ChevronDown className="w-4 h-4 text-[#5A6660] shrink-0" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4942] mb-1">Grade / Type (optional)</label>
              <select
                value={form.subcategory}
                onChange={(e) => setForm({ ...form, subcategory: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm bg-white"
              >
                <option value="">Select grade</option>
                {KERALA_AGRI_GRADES.map((g) => (
                  <option key={g.label} value={g.label}>{g.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3C4942] mb-1">Quantity *</label>
              <input
                type="number"
                required
                min={0.1}
                step="any"
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3C4942] mb-1">Unit *</label>
              <select
                value={form.measurement_unit}
                onChange={(e) => setForm({ ...form, measurement_unit: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm bg-white capitalize"
              >
                {UNITS.map((u) => (
                  <option key={u} value={u}>{u}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#3C4942] mb-1">Notes / Quality *</label>
            <textarea
              rows={2}
              required
              minLength={10}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="Sun-dried, clean, ready for pickup..."
              className="w-full px-3.5 py-2 rounded-xl border border-[#DCE3DF] text-sm"
            />
          </div>

          <div className="pt-1 space-y-2.5">
            {variants.length > 0 && (
              <div className="space-y-2.5">
                {variants.map((v, idx) => {
                  const rowTotal = Math.round((Number(v.quantity) || 0) * (Number(v.price) || 0));
                  return (
                    <div key={idx} className="p-3 rounded-xl bg-[#F7F8F5] border border-[#E3E8E5] space-y-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          required
                          value={v.name}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx].name = e.target.value;
                            setVariants(next);
                          }}
                          placeholder="Item (e.g. Thenga / Chiratta)"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-[#DCE3DF] bg-white text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setVariants(variants.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg text-red-600 hover:bg-red-50"
                          title="Remove variant"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2 items-center">
                        <input
                          type="number"
                          required
                          min={0.1}
                          step="any"
                          value={v.quantity}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx].quantity = e.target.value;
                            setVariants(next);
                          }}
                          placeholder="Qty"
                          className="px-2.5 py-1.5 rounded-lg border border-[#DCE3DF] bg-white text-xs"
                        />
                        <select
                          value={v.unit}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx].unit = e.target.value;
                            setVariants(next);
                          }}
                          className="px-2 py-1.5 rounded-lg border border-[#DCE3DF] bg-white text-xs capitalize"
                        >
                          {UNITS.map((u) => (
                            <option key={u} value={u}>{u}</option>
                          ))}
                        </select>
                        <input
                          type="number"
                          required
                          min={0}
                          step="any"
                          value={v.price}
                          onChange={(e) => {
                            const next = [...variants];
                            next[idx].price = e.target.value;
                            setVariants(next);
                          }}
                          placeholder="₹ / unit"
                          className="px-2.5 py-1.5 rounded-lg border border-[#DCE3DF] bg-white text-xs"
                        />
                      </div>
                      <div className="text-right text-[11px] font-semibold text-[#1B4332]">
                        Subtotal: ₹{rowTotal.toLocaleString('en-IN')}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() =>
                setVariants([
                  ...variants,
                  { name: '', quantity: '1', unit: form.measurement_unit || 'kilogram', price: '' },
                ])
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#F2F7F4] text-[#1B4332] text-xs font-semibold hover:bg-[#E6F0EB] transition"
            >
              <Plus className="w-3.5 h-3.5" /> Add Variant (e.g. Thenga + Chiratta)
            </button>
          </div>
        </div>

        {/* Pricing + Kerala Rate Guide */}
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold text-sm">Price</h2>
            <div className="flex gap-1.5">
              {([
                { id: 'free', label: 'Free' },
                { id: 'fixed', label: 'Fixed' },
                { id: 'negotiable', label: 'Negotiable' },
              ] as const).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    setForm({ ...form, pricing_type: opt.id, is_negotiable: opt.id === 'negotiable' })
                  }
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                    form.pricing_type === opt.id
                      ? 'bg-[#1B4332] text-white border-[#1B4332]'
                      : 'bg-white text-[#3C4942] border-[#DCE3DF]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {form.pricing_type !== 'free' && (
            <div className="space-y-3">
              {variants.length === 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-[#3C4942] bg-[#F7F8F5] px-3 py-2 rounded-xl border border-[#E3E8E5]">
                    <span className="font-semibold truncate pr-2">
                      {form.title.trim() || 'Product'} ({form.quantity || 0} {form.measurement_unit})
                    </span>
                    <span className="font-bold text-[#1B4332] shrink-0">
                      ₹{(Number(form.price_rupees) || 0).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <input
                    type="number"
                    required
                    min={1}
                    step="1"
                    value={form.price_rupees}
                    onChange={(e) => setForm({ ...form, price_rupees: e.target.value })}
                    placeholder="Total Price (₹) e.g. 850"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  {variants.map((v, idx) => {
                    const rowTotal = Math.round((Number(v.quantity) || 0) * (Number(v.price) || 0));
                    return (
                      <div
                        key={idx}
                        className="flex items-center justify-between text-xs text-[#3C4942] bg-[#F7F8F5] px-3 py-2 rounded-xl border border-[#E3E8E5]"
                      >
                        <span className="font-semibold truncate pr-2">
                          {v.name.trim() || `Variant ${idx + 1}`} ({v.quantity || 0} {v.unit})
                        </span>
                        <span className="font-bold text-[#1B4332] shrink-0">
                          ₹{rowTotal.toLocaleString('en-IN')}
                        </span>
                      </div>
                    );
                  })}

                  <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-[#E6F0EB] text-[#1B4332]">
                    <span className="text-xs font-semibold">Final Total Amount</span>
                    <span className="text-base font-extrabold">₹{finalTotalRupees.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="bg-[#F7F8F5] rounded-xl p-3 text-[11px] text-[#5A6660] space-y-1">
            <p className="font-semibold text-[#1B4332]">Kerala Market Guide:</p>
            <p>• Raw Scrap Shells (ചിരട്ട): ₹15–₹25/kg (~₹1.20–₹2.50/pc)</p>
            <p>• Handicraft Halves (കൈത്തൊഴിൽ): ₹60–₹150/kg • Bowls: ₹19–₹27/pc</p>
            <p>• Dry Coconut / Copra (കൊട്ടത്തേങ്ങ): ₹52–₹60/kg</p>
          </div>
        </div>

        {/* Pickup Location + Alternate Contact + GPS Choice */}
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-5 space-y-3">
          <h2 className="font-semibold text-sm">Pickup Location &amp; Contact</h2>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleUseCurrentLocation}
              disabled={locating}
              className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                shareExactLocation === 'current'
                  ? 'bg-[#1B4332] text-white border-[#1B4332]'
                  : 'bg-[#F2F7F4] text-[#1B4332] border-[#DCE5DF]'
              }`}
            >
              <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
              <span>{locating ? 'Locating...' : 'Use Current Location'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShareExactLocation('none')}
              className={`py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5 transition ${
                shareExactLocation === 'none'
                  ? 'bg-[#1B4332] text-white border-[#1B4332]'
                  : 'bg-white text-[#3C4942] border-[#DCE3DF]'
              }`}
            >
              <MapPinOff className="w-3.5 h-3.5" />
              <span>Don&apos;t Share GPS</span>
            </button>
          </div>

          <input
            type="text"
            required
            value={form.location_text}
            onChange={(e) => setForm({ ...form, location_text: e.target.value })}
            placeholder="House / Area / Landmark"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
          />

          <div className="grid grid-cols-2 gap-3">
            <input
              type="text"
              required
              maxLength={6}
              pattern="[0-9]{6}"
              value={form.pin_code}
              onChange={(e) => {
                const pin = e.target.value.replace(/[^0-9]/g, '').slice(0, 6);
                const matched = getKeralaDistrictByPin(pin);
                setForm({ ...form, pin_code: pin, district: matched || form.district });
              }}
              placeholder="PIN (e.g. 673019)"
              className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
            />
            <select
              value={form.district}
              onChange={(e) => setForm({ ...form, district: e.target.value })}
              className="w-full px-3 py-2.5 rounded-xl border border-[#DCE3DF] text-sm bg-white"
            >
              {KERALA_DISTRICTS.map((d) => (
                <option key={d.name} value={d.name}>{d.name}</option>
              ))}
            </select>
          </div>

          <input
            type="tel"
            maxLength={15}
            value={form.alternate_contact}
            onChange={(e) => setForm({ ...form, alternate_contact: e.target.value.replace(/[^0-9+\-\s]/g, '') })}
            placeholder="Alternate Contact Number (optional)"
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
          />
        </div>

        {/* Photos (Max 3, clean UI without technical terms) */}
        <div className="bg-white rounded-2xl border border-[#E3E8E5] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-semibold text-sm">Photos ({photos.length}/3)</h2>
              <p className="text-[11px] text-[#5A6660]">Add up to 3 clear photos</p>
            </div>
            {photos.length < 3 && (
              <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#F2F7F4] text-[#1B4332] text-xs font-semibold cursor-pointer hover:bg-[#E6F0EB]">
                {preparingPhotos ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
                <span>{preparingPhotos ? 'Adding...' : 'Add'}</span>
                <input type="file" accept="image/*" multiple onChange={handleFileAdd} className="hidden" />
              </label>
            )}
          </div>

          {photos.length > 0 && (
            <div className="grid grid-cols-3 gap-2.5">
              {photos.map((p, idx) => (
                <div key={p.preview} className="relative rounded-xl overflow-hidden border border-[#E3E8E5] aspect-square bg-[#F7F8F5]">
                  <img src={p.preview} alt="" className="w-full h-full object-cover" />
                  <button
                    type="button"
                    onClick={() => removePhoto(idx)}
                    className="absolute top-1 right-1 p-1 rounded-full bg-red-600 text-white"
                    title="Remove"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {submitting && (
          <div className="bg-white rounded-2xl border border-[#E3E8E5] p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-medium text-[#1B4332]">
              <span className="inline-flex items-center gap-1.5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading &amp; publishing...
              </span>
              <span>{uploadProgress}%</span>
            </div>
            <div className="w-full h-1.5 rounded-full bg-[#E6F0EB] overflow-hidden">
              <div
                className="h-full bg-[#1B4332] transition-all duration-300"
                style={{ width: `${uploadProgress}%` }}
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={submitting || preparingPhotos}
          className="w-full py-3 rounded-full bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829] transition disabled:opacity-60"
        >
          {submitting ? 'Publishing...' : 'Publish Listing'}
        </button>
      </form>

      {/* Visual Photo Category Picker Bottom Sheet (Animated Swipe-Up) */}
      <BottomSheet open={categorySheetOpen} onClose={() => setCategorySheetOpen(false)} title="Choose Category">
        <div className="grid grid-cols-2 gap-3">
          {categories.map((c) => {
            const img = CATEGORY_PHOTOS[c.slug] || '/images/categories/agricultural-materials.webp';
            const selected = c.id === form.category_id;
            return (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  setForm({ ...form, category_id: c.id });
                  setCategorySheetOpen(false);
                }}
                className={`rounded-2xl overflow-hidden border text-left transition flex flex-col ${
                  selected
                    ? 'border-[#1B4332] ring-2 ring-[#1B4332]/25 bg-[#F2F7F4]'
                    : 'border-[#E3E8E5] bg-white hover:border-[#1B4332]/40'
                }`}
              >
                <div className="aspect-[16/10] w-full bg-[#EFF3F0] overflow-hidden">
                  <SafeImage
                    src={img}
                    fallbackSrc="/images/categories/agricultural-materials.webp"
                    alt=""
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-2.5">
                  <p className="text-xs font-semibold text-[#1C2420] leading-snug">
                    {CATEGORY_MALAYALAM[c.slug] || c.name}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </BottomSheet>
    </div>
  );
}
