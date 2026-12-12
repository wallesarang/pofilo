import { useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, SlidersHorizontal, MapPin, ChevronDown, ArrowUpDown, LocateFixed, X } from 'lucide-react';
import { apiRequest } from '../services/api';
import { ListingCard } from '../components/ListingCard';
import { ExploreMap, type MapListing } from '../components/ExploreMap';
import { BottomSheet } from '../components/BottomSheet';
import { useSeo } from '../hooks/useSeo';
import { KERALA_DISTRICTS, findNearestKeralaDistrict, useLocationContext } from '../context/LocationContext';

type SheetSnap = 'peek' | 'half' | 'full';

const SNAP_HEIGHTS: Record<SheetSnap, number> = {
  peek: 24,
  half: 54,
  full: 85,
};

export function ExplorePage() {
  const { slug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const {
    district: headerDistrict,
    displayName: locationLabel,
    lat: headerLat,
    lng: headerLng,
    confirmed: locationConfirmed,
    locating,
    setDistrict: setHeaderDistrict,
    setExactCoordinates,
    requestBrowserLocation,
  } = useLocationContext();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [debouncedQ, setDebouncedQ] = useState(q);
  const [district, setDistrict] = useState(searchParams.get('district') || '');
  const [pinCode, setPinCode] = useState(searchParams.get('pin_code') || '');
  const [category, setCategory] = useState(slug || searchParams.get('category') || '');
  const [pricingFilter, setPricingFilter] = useState<'all' | 'free' | 'paid'>(
    (searchParams.get('pricing') as 'all' | 'free' | 'paid') || 'all'
  );
  const [minPrice, setMinPrice] = useState(searchParams.get('min_price') || '');
  const [maxPrice, setMaxPrice] = useState(searchParams.get('max_price') || '');
  const [nearbyOnly, setNearbyOnly] = useState(
    searchParams.has('nearby')
      ? searchParams.get('nearby') === '1'
      : !slug && !searchParams.get('q')
  );
  const [radiusKm, setRadiusKm] = useState(Number(searchParams.get('radius')) || 40);
  const [showMoreFilters, setShowMoreFilters] = useState(false);
  const [locationPickerOpen, setLocationPickerOpen] = useState(false);
  const [sort, setSort] = useState(searchParams.get('sort') || (slug ? 'newest' : 'nearest'));
  const [page, setPage] = useState(Number(searchParams.get('page') || 1));

  // Start in compact 'peek' at bottom so the map is open and unobstructed
  const [snap, setSnap] = useState<SheetSnap>('peek');
  const [dragDeltaY, setDragDeltaY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStartYRef = useRef<number | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (slug) {
      setCategory(slug);
      setNearbyOnly(false);
    }
  }, [slug]);

  // Sync explore filters to URL query params so refresh preserves state
  useEffect(() => {
    const next = new URLSearchParams();
    if (debouncedQ) next.set('q', debouncedQ);
    if (!slug && category) next.set('category', category);
    if (pricingFilter !== 'all') next.set('pricing', pricingFilter);
    if (district) next.set('district', district);
    if (pinCode) next.set('pin_code', pinCode);
    if (minPrice) next.set('min_price', minPrice);
    if (maxPrice) next.set('max_price', maxPrice);
    next.set('nearby', nearbyOnly ? '1' : '0');
    if (nearbyOnly && radiusKm !== 40) next.set('radius', String(radiusKm));
    if (sort && sort !== (slug ? 'newest' : 'nearest')) next.set('sort', sort);
    if (page > 1) next.set('page', String(page));
    setSearchParams(next, { replace: true });
  }, [
    debouncedQ,
    category,
    slug,
    pricingFilter,
    district,
    pinCode,
    minPrice,
    maxPrice,
    nearbyOnly,
    radiusKm,
    sort,
    page,
    setSearchParams,
  ]);

  useEffect(() => {
    const t = setTimeout(() => {
      const trimmed = q.trim();
      setDebouncedQ(trimmed);
      setPage(1);
      // If user types a Kerala district/city name in search, also pan the map to that district
      if (trimmed.length >= 4) {
        const matched = KERALA_DISTRICTS.find((d) => d.name.toLowerCase().startsWith(trimmed.toLowerCase()));
        if (matched) {
          setHeaderDistrict(matched.name);
        } else {
          const hint = findNearestKeralaDistrict(headerLat, headerLng, trimmed);
          if (hint && trimmed.toLowerCase().includes(hint.name.toLowerCase())) {
            setHeaderDistrict(hint.name);
          }
        }
      }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  const { data: categories = [] } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<Array<{ id: string; name: string; slug: string }>>('/categories'),
  });

  const queryString = (() => {
    const p = new URLSearchParams();
    p.set('page', String(page));
    p.set('limit', '16');
    p.set('sort', sort);
    if (debouncedQ.trim()) p.set('q', debouncedQ.trim());
    if (district.trim()) p.set('district', district.trim());
    if (pinCode.trim()) p.set('pin_code', pinCode.trim());
    if (category) p.set('category', category);
    if (pricingFilter === 'free') p.set('free', 'true');
    if (pricingFilter === 'paid') p.set('paid', 'true');
    if (minPrice) p.set('min_price', minPrice);
    if (maxPrice) p.set('max_price', maxPrice);
    p.set('lat', String(headerLat));
    p.set('lng', String(headerLng));
    if (nearbyOnly) p.set('radius_km', String(radiusKm));
    return p.toString();
  })();

  const { data, isLoading } = useQuery({
    queryKey: ['listings-explore', queryString],
    queryFn: () =>
      apiRequest<{
        items: MapListing[];
        pagination: { page: number; limit: number; total: number; totalPages: number };
      }>(`/listings?${queryString}`),
  });

  // Automatically open to half-sheet when listings exist, or stay compact in peek when 0 items
  useEffect(() => {
    if (data && data.items.length > 0 && snap === 'peek') {
      setSnap('half');
    }
  }, [data?.items?.length]);

  const resetFilters = () => {
    setQ('');
    setDistrict('');
    setPinCode('');
    setCategory(slug || '');
    setPricingFilter('all');
    setMinPrice('');
    setMaxPrice('');
    setNearbyOnly(false);
    setSort('newest');
    setPage(1);
    setSearchParams({});
  };

  const activeCategoryName = categories.find((c) => c.slug === category || c.id === category)?.name;
  const mapCenter = { lat: headerLat, lng: headerLng };
  const cityLabel = locationLabel;

  useSeo({
    title: activeCategoryName ? `${activeCategoryName} — THAROO` : 'Explore Nearby Items — THAROO',
    description: `Browse ${activeCategoryName || 'reusable goods and materials'} within ${radiusKm} km of ${cityLabel} on THAROO.`,
    canonicalPath: slug ? `/category/${slug}` : '/explore',
  });

  // Unified Touch + Mouse drag handlers for the bottom sheet
  const startDrag = (clientY: number) => {
    dragStartYRef.current = clientY;
    setDragging(true);
  };

  const moveDrag = (clientY: number) => {
    if (dragStartYRef.current === null) return;
    setDragDeltaY(clientY - dragStartYRef.current);
  };

  const endDrag = () => {
    if (dragStartYRef.current === null) return;
    setDragging(false);
    dragStartYRef.current = null;
    if (dragDeltaY < -40) {
      setSnap((prev) => (prev === 'peek' ? 'half' : 'full'));
    } else if (dragDeltaY > 40) {
      setSnap((prev) => (prev === 'full' ? 'half' : 'peek'));
    }
    setDragDeltaY(0);
  };

  useEffect(() => {
    if (!dragging) return;
    const onMouseMove = (e: MouseEvent) => moveDrag(e.clientY);
    const onMouseUp = () => endDrag();
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onMouseUp);
    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    };
  }, [dragging, dragDeltaY]);

  const handleListScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const top = e.currentTarget.scrollTop;
    if (top > 16 && snap !== 'full') {
      setSnap('full');
    }
  };

  const cycleSnap = () => {
    if (Math.abs(dragDeltaY) > 8) return;
    setSnap((prev) => (prev === 'peek' ? 'half' : prev === 'half' ? 'full' : 'peek'));
  };

  const baseHeightVh = SNAP_HEIGHTS[snap];

  return (
    <div className="relative w-full h-dvh overflow-hidden bg-[#E9EFEA] select-none">
      {/* 1. Full-Screen Interactive OpenStreetMap Canvas with Draggable/Tappable Pin */}
      <div className="absolute inset-0 z-0">
        <ExploreMap
          center={mapCenter}
          cityLabel={cityLabel}
          listings={data?.items || []}
          radiusKm={radiusKm}
          showRadius={nearbyOnly}
          fullScreen
          onPickLocation={(lat, lng) => {
            void setExactCoordinates(lat, lng);
            setNearbyOnly(true);
            setPage(1);
          }}
        />
      </div>

      {/* 2. Floating Top Search & Filter Bar (No Scrollbar) */}
      <div className="absolute top-3 inset-x-3 z-20 max-w-xl mx-auto space-y-2 pointer-events-none">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setDebouncedQ(q.trim());
            setPage(1);
          }}
          className="pointer-events-auto flex items-center gap-2 bg-white/95 backdrop-blur-md rounded-full px-3.5 py-2 shadow-[0_8px_28px_-6px_rgba(15,41,30,0.18)] border border-[#DCE3DF]"
        >
          <Search className="w-4 h-4 text-[#5A6660] shrink-0" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search in ${headerDistrict}...`}
            className="flex-1 bg-transparent text-sm text-[#1C2420] focus:outline-none min-w-0"
          />
          {q && (
            <button
              type="button"
              onClick={() => {
                setQ('');
                setDebouncedQ('');
              }}
              className="p-1 rounded-full hover:bg-[#F2F7F4] text-[#5A6660]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setLocationPickerOpen(true)}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2F7F4] hover:bg-[#E6F0EB] text-[#1B4332] text-xs font-semibold shrink-0 transition"
          >
            <MapPin className="w-3.5 h-3.5 text-[#2D6A4F]" />
            <span className="max-w-[115px] truncate">{locationLabel}</span>
            <ChevronDown className="w-3 h-3 opacity-70" />
          </button>
          <button
            type="button"
            onClick={() => void requestBrowserLocation()}
            title="Use my exact current location"
            className="p-1.5 rounded-full bg-[#F2F7F4] hover:bg-[#E6F0EB] text-[#1B4332] transition shrink-0"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowMoreFilters(true)}
            aria-label="Filters"
            className="p-1.5 rounded-full bg-[#1B4332] text-white hover:bg-[#163829] transition shrink-0"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Clean Wrapping Filter Pills (Zero Scrollbar) */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setLocationPickerOpen(true)}
            className={`px-3 py-1 rounded-full text-xs font-semibold shadow-xs border transition inline-flex items-center gap-1 ${
              nearbyOnly
                ? 'bg-[#1B4332] text-white border-[#1B4332]'
                : 'bg-white/95 text-[#3C4942] border-[#DCE3DF]'
            }`}
          >
            <span>{nearbyOnly ? `${radiusKm} km • ${locationLabel}` : 'All Kerala'}</span>
            <ChevronDown className="w-3 h-3 opacity-80" />
          </button>

          {!locationConfirmed && (
            <button
              type="button"
              onClick={() => void requestBrowserLocation()}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold bg-white/95 text-[#1B4332] border border-[#1B4332]/30 shadow-xs hover:bg-[#F2F7F4] transition"
            >
              <LocateFixed className={`w-3 h-3 ${locating ? 'animate-spin' : ''}`} />
              <span>{locating ? 'Locating...' : 'Confirm My Location'}</span>
            </button>
          )}

          {(['all', 'free', 'paid'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => {
                setPricingFilter(opt);
                setPage(1);
              }}
              className={`px-2.5 py-1 rounded-full text-xs font-medium shadow-xs border capitalize transition ${
                pricingFilter === opt
                  ? 'bg-[#1B4332] text-white border-[#1B4332] font-semibold'
                  : 'bg-white/95 text-[#3C4942] border-[#DCE3DF]'
              }`}
            >
              {opt === 'all' ? 'All' : opt}
            </button>
          ))}

          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            aria-label="Category"
            className="px-2.5 py-1 rounded-full border border-[#DCE3DF] bg-white/95 shadow-xs text-xs font-medium text-[#3C4942] max-w-[140px] truncate"
          >
            <option value="">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 3. Compact & Swipeable Explore Bottom Sheet (Sits cleanly above floating nav dock) */}
      <div
        style={{
          height: `calc(${baseHeightVh}dvh - ${dragDeltaY}px)`,
          minHeight: '175px',
          maxHeight: '86dvh',
          transition: dragging ? 'none' : 'height 320ms cubic-bezier(0.32, 0.72, 0, 1)',
        }}
        className="absolute inset-x-0 bottom-0 z-30 max-w-4xl mx-auto bg-white/98 backdrop-blur-md rounded-t-3xl shadow-[0_-10px_35px_-10px_rgba(15,41,30,0.22)] border-t border-x border-[#DCE3DF] flex flex-col overflow-hidden"
      >
        {/* Drag Handle + Header Row with Sort on Right */}
        <div
          onTouchStart={(e) => startDrag(e.touches[0].clientY)}
          onTouchMove={(e) => moveDrag(e.touches[0].clientY)}
          onTouchEnd={endDrag}
          onMouseDown={(e) => startDrag(e.clientY)}
          onClick={cycleSnap}
          className="cursor-grab active:cursor-grabbing px-5 pt-2 pb-2.5 border-b border-[#EEF2F0] shrink-0"
        >
          <div className="w-10 h-1.5 rounded-full bg-[#D1D9D4] mx-auto mb-2" />
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2 min-w-0">
              <h1 className="text-sm sm:text-base font-bold text-[#1C2420] truncate">
                {activeCategoryName || 'Explore Items'}
              </h1>
              <span className="text-xs text-[#5A6660] shrink-0">
                {data ? `${data.pagination.total} items` : '...'}
              </span>
            </div>

            {/* Sort selector on right */}
            <div
              onClick={(e) => e.stopPropagation()}
              onMouseDown={(e) => e.stopPropagation()}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2F7F4] border border-[#DCE5DF] text-xs font-semibold text-[#1B4332] shrink-0"
            >
              <ArrowUpDown className="w-3 h-3 text-[#2D6A4F]" />
              <select
                value={sort}
                onChange={(e) => {
                  setSort(e.target.value);
                  setPage(1);
                }}
                aria-label="Sort items"
                className="bg-transparent focus:outline-none cursor-pointer"
              >
                <option value="nearest">Sort: Nearest</option>
                <option value="newest">Sort: Newest</option>
                <option value="price_asc">Price: Low to High</option>
                <option value="price_desc">Price: High to Low</option>
              </select>
            </div>
          </div>
        </div>

        {/* Scrollable Listings Content inside the Bottom Sheet */}
        <div
          ref={scrollContainerRef}
          onScroll={handleListScroll}
          className="flex-1 overflow-y-auto px-4 pt-3 pb-20 select-text"
        >
          {isLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="h-36 rounded-2xl bg-[#F7F8F5] animate-pulse" />
              ))}
            </div>
          ) : (data?.items?.length ?? 0) === 0 ? (
            <div className="flex flex-wrap items-center justify-between gap-3 py-1 px-1">
              <p className="text-xs font-medium text-[#5A6660]">
                {nearbyOnly
                  ? `No items within ${radiusKm} km of ${headerDistrict} yet.`
                  : 'No matching items found.'}
              </p>
              <div className="flex items-center gap-2">
                {nearbyOnly && (
                  <button
                    type="button"
                    onClick={() => setNearbyOnly(false)}
                    className="px-3.5 py-1.5 rounded-full bg-[#1B4332] text-white text-xs font-semibold"
                  >
                    Show All Kerala
                  </button>
                )}
                <Link
                  to="/sell"
                  className="px-3.5 py-1.5 rounded-full bg-[#F2F7F4] text-[#1B4332] text-xs font-semibold"
                >
                  + Post Item
                </Link>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {data!.items.map((item) => (
                  <ListingCard key={item.id} listing={item} />
                ))}
              </div>

              {data!.pagination.totalPages > 1 && (
                <div className="pt-4 flex items-center justify-center gap-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                    className="px-4 py-1.5 rounded-full border border-[#DCE3DF] bg-white text-xs font-medium disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="text-xs text-[#5A6660] px-2">
                    {data!.pagination.page} / {data!.pagination.totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= data!.pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                    className="px-4 py-1.5 rounded-full border border-[#DCE3DF] bg-white text-xs font-medium disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Location & Radius (Up to 50 km Swipe Slider) Bottom Sheet */}
      <BottomSheet open={locationPickerOpen} onClose={() => setLocationPickerOpen(false)} title="Location & Radius">
        <div className="space-y-4">
          {/* Exact GPS Location Button */}
          <button
            type="button"
            disabled={locating}
            onClick={async () => {
              const ok = await requestBrowserLocation();
              if (ok) {
                setNearbyOnly(true);
                setLocationPickerOpen(false);
              }
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-[#1B4332] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#163829] transition"
          >
            <LocateFixed className={`w-4 h-4 ${locating ? 'animate-spin' : ''}`} />
            <span>{locating ? 'Detecting exact spot...' : 'Use My Current Location (GPS)'}</span>
          </button>
          <p className="text-[11px] text-[#5A6660] text-center -mt-2">
            Or tap anywhere directly on the map to move your pin ({locationLabel})
          </p>

          {/* Swipeable Distance Radius Slider (5 km to 50 km) */}
          <div className="bg-[#F7F8F5] rounded-2xl p-4 space-y-3 border border-[#E3E8E5]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#1C2420]">Search Radius</span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#1B4332] text-white text-xs font-bold">
                {nearbyOnly ? `${radiusKm} km` : 'All Kerala'}
              </span>
            </div>

            <input
              type="range"
              min={5}
              max={50}
              step={5}
              value={radiusKm}
              onChange={(e) => {
                setRadiusKm(Number(e.target.value));
                setNearbyOnly(true);
                setPage(1);
              }}
              aria-label="Radius in kilometers"
              className="w-full h-2 rounded-lg appearance-none cursor-pointer accent-[#1B4332] bg-[#DCE3DF]"
            />

            <div className="flex items-center justify-between text-[11px] text-[#5A6660]">
              <span>5 km</span>
              <span>25 km</span>
              <span>50 km</span>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              {[10, 25, 40, 50].map((km) => (
                <button
                  key={km}
                  type="button"
                  onClick={() => {
                    setRadiusKm(km);
                    setNearbyOnly(true);
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                    nearbyOnly && radiusKm === km
                      ? 'bg-[#1B4332] text-white border-[#1B4332]'
                      : 'bg-white text-[#3C4942] border-[#DCE3DF]'
                  }`}
                >
                  {km} km
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setNearbyOnly(false);
                  setPage(1);
                }}
                className={`px-3 py-1 rounded-full text-xs font-medium border transition ${
                  !nearbyOnly
                    ? 'bg-[#1B4332] text-white border-[#1B4332]'
                    : 'bg-white text-[#3C4942] border-[#DCE3DF]'
                }`}
              >
                All Kerala
              </button>
            </div>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#1C2420] mb-2">District</p>
            <div className="grid grid-cols-2 gap-2">
              {KERALA_DISTRICTS.map((d) => {
                const selected = d.name === headerDistrict;
                return (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => {
                      setHeaderDistrict(d.name);
                      setNearbyOnly(true);
                      setLocationPickerOpen(false);
                    }}
                    className={`px-3.5 py-2.5 rounded-xl text-left text-xs font-medium border transition ${
                      selected
                        ? 'bg-[#1B4332] text-white border-[#1B4332]'
                        : 'bg-[#F7F8F5] text-[#1C2420] border-transparent hover:border-[#DCE3DF]'
                    }`}
                  >
                    {d.name}
                  </button>
                );
              })}
            </div>
          </div>
          <p className="text-[11px] text-[#7A8780] text-center">Kerala • Other states coming soon</p>
        </div>
      </BottomSheet>

      {/* Extra Filters Bottom Sheet */}
      <BottomSheet open={showMoreFilters} onClose={() => setShowMoreFilters(false)} title="Filters">
        <div className="space-y-4 text-sm">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#5A6660] mb-1">District</label>
              <select
                value={district}
                onChange={(e) => {
                  setDistrict(e.target.value);
                  if (e.target.value) setHeaderDistrict(e.target.value);
                }}
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] bg-white text-sm"
              >
                <option value="">All Kerala</option>
                {KERALA_DISTRICTS.map((d) => (
                  <option key={d.name} value={d.name}>{d.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[#5A6660] mb-1">PIN Code</label>
              <input
                type="text"
                maxLength={6}
                value={pinCode}
                onChange={(e) => setPinCode(e.target.value)}
                placeholder="6 digits"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5A6660] mb-1">Min Price (₹)</label>
              <input
                type="number"
                min={0}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                placeholder="0"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-[#5A6660] mb-1">Max Price (₹)</label>
              <input
                type="number"
                min={0}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder="Any"
                className="w-full px-3 py-2 rounded-xl border border-[#DCE3DF] text-sm"
              />
            </div>
          </div>
          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => {
                resetFilters();
                setShowMoreFilters(false);
              }}
              className="flex-1 py-2.5 rounded-xl border border-[#DCE3DF] text-[#3C4942] font-medium"
            >
              Reset
            </button>
            <button
              type="button"
              onClick={() => setShowMoreFilters(false)}
              className="flex-1 py-2.5 rounded-xl bg-[#1B4332] text-white font-semibold"
            >
              Apply
            </button>
          </div>
        </div>
      </BottomSheet>
    </div>
  );
}
