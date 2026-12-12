import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Search, MapPin, ArrowRight } from 'lucide-react';
import { apiRequest } from '../services/api';
import { ListingCard, type ListingSummary } from '../components/ListingCard';
import { EmptyState } from '../components/EmptyState';
import { useSeo } from '../hooks/useSeo';
import { SafeImage } from '../components/SafeImage';

interface CategoryItem {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  active_listing_count: number;
}

const CATEGORY_IMAGES: Record<string, string> = {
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
  'free-items': '/images/categories/free-items.webp',
  'household-items': '/images/categories/household-items.webp',
  furniture: '/images/categories/furniture.webp',
  'construction-materials': '/images/categories/construction-materials.webp',
  'metal-and-scrap': '/images/categories/metal-and-scrap.webp',
  electronics: '/images/categories/electronics.webp',
  'packaging-materials': '/images/categories/packaging-materials.webp',
  'industrial-surplus': '/images/categories/industrial-surplus.webp',
  'other-materials': '/images/categories/other-materials.webp',
};

const CATEGORY_ORDER: string[] = [
  'fresh-coconuts',
  'tender-coconut',
  'coconut-shells',
  'dry-coconut-copra',
  'coconut-products',
  'coconut-shell-craft',
  'agricultural-materials',
  'wood-and-timber',
  'areca-nut',
  'banana-plantain',
  'spices-pepper',
];

export function HomePage() {
  useSeo({
    title: 'THAROO — Local Marketplace for Reusable Goods & Materials',
    description: 'Buy, sell, exchange, or give away reusable materials and everyday items nearby on THAROO.',
    canonicalPath: '/',
  });

  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [district, setDistrict] = useState('');

  const { data: rawCategories = [], isLoading: loadingCats } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiRequest<CategoryItem[]>('/categories'),
  });

  const categories = [...rawCategories].sort((a, b) => {
    const ai = CATEGORY_ORDER.indexOf(a.slug);
    const bi = CATEGORY_ORDER.indexOf(b.slug);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  const { data: recentData, isLoading: loadingListings } = useQuery({
    queryKey: ['listings-recent'],
    queryFn: () => apiRequest<{ items: ListingSummary[] }>('/listings?limit=10&sort=newest'),
  });

  const handleHeroSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (district.trim()) params.set('district', district.trim());
    navigate(`/explore?${params.toString()}`);
  };

  return (
    <div>
      {/* Calm, Airy Hero */}
      <section className="bg-white border-b border-[#E7ECE9]">
        <div className="max-w-5xl mx-auto px-4 py-14 md:py-20 text-center">
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-[#1C2420] mb-3">
            Give things a second life.
          </h1>
          <p className="text-sm sm:text-base text-[#5A6660] max-w-xl mx-auto mb-8">
            Buy, sell, or share useful materials and everyday items nearby.
          </p>

          <form
            onSubmit={handleHeroSearch}
            className="max-w-2xl mx-auto bg-[#F7F8F5] rounded-2xl p-2 border border-[#DCE3DF] flex flex-col sm:flex-row gap-2 mb-6"
          >
            <div className="flex items-center flex-1 px-3 py-1.5">
              <Search className="w-4 h-4 text-[#5A6660] mr-2 shrink-0" />
              <input
                type="text"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search items or materials"
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>
            <div className="hidden sm:block w-px bg-[#DCE3DF] my-2" />
            <div className="flex items-center sm:w-40 px-3 py-1.5 border-t sm:border-t-0 border-[#DCE3DF]">
              <MapPin className="w-4 h-4 text-[#5A6660] mr-1.5 shrink-0" />
              <input
                type="text"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                placeholder="Area or PIN"
                className="w-full bg-transparent text-sm focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl bg-[#1B4332] text-white font-semibold text-sm hover:bg-[#163829] transition shrink-0"
            >
              Search
            </button>
          </form>

          <div className="flex flex-wrap justify-center gap-2.5">
            <Link
              to="/explore"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#1B4332] text-white font-semibold text-sm hover:bg-[#163829] transition"
            >
              Explore Nearby <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/sell"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[#F2F7F4] text-[#1B4332] font-semibold text-sm hover:bg-[#E6F0EB] transition"
            >
              Start Selling
            </Link>
          </div>
        </div>
      </section>

      {/* Visual Photo Categories (Easy to recognize at a glance) */}
      <section className="max-w-7xl mx-auto px-4 pt-10 pb-4">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-[#1C2420]">Browse by Category</h2>
          <Link to="/explore" className="text-xs font-semibold text-[#1B4332] hover:underline">
            View all
          </Link>
        </div>

        {loadingCats ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="h-36 rounded-2xl bg-white border border-[#E7ECE9] animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {categories.map((cat) => {
              const photo = CATEGORY_IMAGES[cat.slug] || CATEGORY_IMAGES['other-materials'];
              return (
                <Link
                  key={cat.id}
                  to={`/category/${cat.slug}`}
                  className="group bg-white rounded-2xl border border-[#E7ECE9] overflow-hidden hover:border-[#1B4332]/40 hover:shadow-xs transition flex flex-col"
                >
                  <div className="aspect-[16/10] bg-[#EFF3F0] overflow-hidden">
                    <SafeImage
                      src={photo}
                      fallbackSrc={CATEGORY_IMAGES['other-materials']}
                      alt=""
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <h3 className="font-semibold text-sm text-[#1C2420] truncate">{cat.name}</h3>
                    <span className="text-xs text-[#7A8780] shrink-0">{cat.active_listing_count}</span>
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* Recently Listed */}
      <section className="max-w-7xl mx-auto px-4 py-10">
        <div className="flex items-center justify-between mb-5">
          <h2 className="text-lg font-bold text-[#1C2420]">Recently Listed</h2>
          <Link to="/explore" className="text-xs font-semibold text-[#1B4332] hover:underline">
            Explore map
          </Link>
        </div>

        {loadingListings ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-68 rounded-2xl bg-white border border-[#E7ECE9] animate-pulse" />
            ))}
          </div>
        ) : (recentData?.items?.length ?? 0) === 0 ? (
          <EmptyState
            title="No listings yet"
            description="Post the first item or material on THAROO."
            action={
              <Link
                to="/sell"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829] transition"
              >
                Post an Item
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {recentData!.items.map((item) => (
              <ListingCard key={item.id} listing={item} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
