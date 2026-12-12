import { useState } from 'react';
import { Link, Outlet, useNavigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  MapPin,
  ChevronDown,
  Heart,
  MessageSquare,
  Bell,
  Plus,
  Menu,
  X,
  User,
  Home,
  LayoutDashboard,
  Shield,
  LogOut,
  Compass,
  ClipboardList,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { KERALA_DISTRICTS, useLocationContext } from '../context/LocationContext';
import { apiRequest } from '../services/api';
import { BottomSheet } from '../components/BottomSheet';

export function MainLayout() {
  const { user, logout } = useAuth();
  const {
    district: activeDistrict,
    displayName: activeLocationLabel,
    locating,
    setDistrict: setActiveDistrict,
    requestBrowserLocation,
  } = useLocationContext();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [locationSheetOpen, setLocationSheetOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const { data: dash } = useQuery({
    queryKey: ['user-dashboard-badges', user?.id],
    queryFn: () => apiRequest<{ unread_messages: number; unread_notifications: number }>('/users/me/dashboard'),
    enabled: Boolean(user),
    refetchInterval: 30000,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (searchQuery.trim()) params.set('q', searchQuery.trim());
    navigate(`/explore?${params.toString()}`);
  };

  const handleLogout = async () => {
    setProfileMenuOpen(false);
    await logout();
    navigate('/');
  };

  const isExploreMapRoute =
    location.pathname.startsWith('/explore') || location.pathname.startsWith('/category/');

  const isAppWorkspace =
    isExploreMapRoute ||
    [
      '/dashboard',
      '/sell',
      '/my-listings',
      '/my-orders',
      '/my-purchases',
      '/my-sales',
      '/offers',
      '/notifications',
      '/saved',
      '/profile',
      '/settings',
    ].some((p) => location.pathname === p || location.pathname.startsWith('/messages'));

  const isChatDetailRoute = /^\/messages\/[^/]+/.test(location.pathname);

  const showFloatingNav =
    !isChatDetailRoute &&
    (isAppWorkspace ||
      location.pathname.startsWith('/listing/') ||
      location.pathname.startsWith('/wanted'));

  return (
    <div className={`min-h-screen flex flex-col bg-[#F7F8F5] text-[#1C2420] ${showFloatingNav && !isExploreMapRoute ? 'pb-24' : ''}`}>
      {!isAppWorkspace && (
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-[#E3E8E5]">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          {/* Text Wordmark Logo (Inter Regular) + Editable Header Location Pill */}
          <div className="flex items-center gap-3 min-w-0">
            <Link to="/" className="shrink-0 focus:outline-none">
              <span className="font-sans font-normal text-[22px] tracking-[-0.03em] text-[#1B4332]">
                tharoo
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setLocationSheetOpen(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full bg-[#F2F7F4] hover:bg-[#E6F0EB] text-[#1B4332] text-xs font-medium transition truncate max-w-[150px] sm:max-w-[200px]"
              title="Change location"
            >
              <MapPin className="w-3.5 h-3.5 shrink-0 text-[#2D6A4F]" />
              <span className="truncate">{activeLocationLabel}</span>
              <ChevronDown className="w-3 h-3 shrink-0 opacity-70" />
            </button>
          </div>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-1 text-sm font-medium">
            <Link
              to="/explore"
              className={`px-3 py-2 rounded-lg hover:bg-[#F2F7F4] transition ${location.pathname === '/explore' ? 'text-[#1B4332] font-semibold' : 'text-[#3C4942]'}`}
            >
              Explore
            </Link>
            <Link
              to="/wanted"
              className={`px-3 py-2 rounded-lg hover:bg-[#F2F7F4] transition ${location.pathname === '/wanted' ? 'text-[#1B4332] font-semibold' : 'text-[#3C4942]'}`}
            >
              Wanted
            </Link>
            <Link
              to="/blog"
              className={`px-3 py-2 rounded-lg hover:bg-[#F2F7F4] transition ${location.pathname.startsWith('/blog') ? 'text-[#1B4332] font-semibold' : 'text-[#3C4942]'}`}
            >
              Blog
            </Link>

            {user ? (
              <>
                <Link to="/saved" title="Saved items" className="p-2 rounded-lg text-[#3C4942] hover:bg-[#F2F7F4] transition">
                  <Heart className="w-5 h-5" />
                </Link>
                <Link to="/messages" title="Messages" className="relative p-2 rounded-lg text-[#3C4942] hover:bg-[#F2F7F4] transition">
                  <MessageSquare className="w-5 h-5" />
                  {(dash?.unread_messages ?? 0) > 0 && (
                    <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-[#1B4332] text-white text-[10px] font-bold flex items-center justify-center">
                      {dash?.unread_messages}
                    </span>
                  )}
                </Link>
                <Link to="/notifications" title="Notifications" className="relative p-2 rounded-lg text-[#3C4942] hover:bg-[#F2F7F4] transition">
                  <Bell className="w-5 h-5" />
                  {(dash?.unread_notifications ?? 0) > 0 && (
                    <span className="absolute top-1 right-1 min-w-4 h-4 px-1 rounded-full bg-amber-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {dash?.unread_notifications}
                    </span>
                  )}
                </Link>

                {/* Profile dropdown */}
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setProfileMenuOpen((v) => !v)}
                    className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg hover:bg-[#F2F7F4] transition"
                  >
                    <div className="w-7 h-7 rounded-full bg-[#1B4332] text-white text-xs font-bold flex items-center justify-center">
                      {user.full_name.charAt(0).toUpperCase()}
                    </div>
                    <span className="max-w-24 truncate text-sm font-medium">{user.full_name.split(' ')[0]}</span>
                  </button>
                  {profileMenuOpen && (
                    <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-[#E3E8E5] py-1.5 z-50">
                      <div className="px-3.5 py-2 border-b border-[#EEF2F0]">
                        <p className="text-sm font-semibold truncate">{user.full_name}</p>
                        <p className="text-xs text-[#5A6660] truncate">{user.email}</p>
                      </div>
                      <Link to="/dashboard" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-sm hover:bg-[#F2F7F4]">
                        <LayoutDashboard className="w-4 h-4" /> Dashboard
                      </Link>
                      <Link to="/my-listings" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-sm hover:bg-[#F2F7F4]">
                        <ClipboardList className="w-4 h-4" /> My Listings
                      </Link>
                      <Link to="/my-orders" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-sm hover:bg-[#F2F7F4]">
                        <Compass className="w-4 h-4" /> My Orders & Sales
                      </Link>
                      <Link to="/offers" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-sm hover:bg-[#F2F7F4]">
                        <MessageSquare className="w-4 h-4" /> Offers
                      </Link>
                      <Link to="/profile" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-sm hover:bg-[#F2F7F4]">
                        <User className="w-4 h-4" /> Profile & Settings
                      </Link>
                      {user.is_admin && (
                        <Link to="/admin" onClick={() => setProfileMenuOpen(false)} className="flex items-center gap-2.5 px-3.5 py-2 text-sm text-[#1B4332] font-semibold hover:bg-[#F2F7F4]">
                          <Shield className="w-4 h-4" /> Admin Panel
                        </Link>
                      )}
                      <button
                        type="button"
                        onClick={handleLogout}
                        className="w-full flex items-center gap-2.5 px-3.5 py-2 text-sm text-red-600 hover:bg-red-50 mt-1 border-t border-[#EEF2F0]"
                      >
                        <LogOut className="w-4 h-4" /> Log out
                      </button>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex items-center gap-2 ml-1">
                <Link to="/login" className="px-3.5 py-2 rounded-lg text-sm font-medium text-[#1C2420] hover:bg-[#F2F7F4]">
                  Log in
                </Link>
                <Link to="/register" className="px-3.5 py-2 rounded-lg text-sm font-medium border border-[#1B4332] text-[#1B4332] hover:bg-[#F2F7F4]">
                  Register
                </Link>
              </div>
            )}

            <Link
              to="/sell"
              className="ml-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#1B4332] text-white text-sm font-semibold hover:bg-[#163829] transition"
            >
              <Plus className="w-4 h-4" /> Sell
            </Link>
          </nav>

          {/* Mobile menu toggle */}
          <div className="flex md:hidden items-center gap-2">
            <Link to="/sell" className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B4332] text-white text-xs font-semibold">
              <Plus className="w-3.5 h-3.5" /> Sell
            </Link>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="Toggle navigation menu"
              className="p-2 rounded-lg border border-[#E3E8E5]"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>
      )}

        {/* Location Selector Bottom Sheet (Kerala Districts) */}
        <BottomSheet open={locationSheetOpen} onClose={() => setLocationSheetOpen(false)} title="Choose Location">
          <div className="space-y-4">
            <button
              type="button"
              disabled={locating}
              onClick={async () => {
                const ok = await requestBrowserLocation();
                if (ok) setLocationSheetOpen(false);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1B4332] text-white text-xs font-semibold flex items-center justify-center gap-2 hover:bg-[#163829] transition"
            >
              <MapPin className="w-4 h-4" />
              <span>{locating ? 'Locating...' : 'Use My Current Location'}</span>
            </button>
            <div className="grid grid-cols-2 gap-2">
              {KERALA_DISTRICTS.map((d) => {
                const selected = d.name === activeDistrict;
                return (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => {
                      setActiveDistrict(d.name);
                      setLocationSheetOpen(false);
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
            <p className="text-[11px] text-[#7A8780] text-center pt-1">
              Kerala • Other states coming soon
            </p>
          </div>
        </BottomSheet>

        {/* Mobile Bottom Sheet Navigation */}
        <BottomSheet open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} title="Menu">
          <div className="space-y-4">
            <form
              onSubmit={(e) => {
                handleSearch(e);
                setMobileMenuOpen(false);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search items..."
                className="flex-1 px-3.5 py-2.5 rounded-xl border border-[#DCE3DF] text-sm"
              />
              <button type="submit" className="px-4 py-2.5 rounded-xl bg-[#1B4332] text-white text-sm font-medium">
                Go
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2.5 text-sm">
              <Link to="/explore" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] font-medium">Explore</Link>
              <Link to="/wanted" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] font-medium">Wanted</Link>
              <Link to="/blog" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5] font-medium">Blog</Link>
              <Link to="/sell" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#E6F0EB] text-[#1B4332] font-semibold">Post Item</Link>
              {user ? (
                <>
                  <Link to="/dashboard" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5]">Dashboard</Link>
                  <Link to="/my-orders" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5]">Orders</Link>
                  <Link to="/offers" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5]">Offers</Link>
                  <Link to="/notifications" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5]">Notifications</Link>
                  <Link to="/profile" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5]">Profile</Link>
                  {user.is_admin && (
                    <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#E6F0EB] text-[#1B4332] font-semibold">Admin</Link>
                  )}
                  <button type="button" onClick={handleLogout} className="col-span-2 px-3.5 py-2.5 rounded-xl bg-red-50 text-red-600 font-medium text-left">
                    Log out
                  </button>
                </>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#F7F8F5]">Log in</Link>
                  <Link to="/register" onClick={() => setMobileMenuOpen(false)} className="px-3.5 py-2.5 rounded-xl bg-[#1B4332] text-white text-center font-medium">Register</Link>
                </>
              )}
            </div>
          </div>
        </BottomSheet>

      <main className="flex-1">
        <Outlet />
      </main>

      {!user && location.pathname === '/' && (
      <footer className="bg-white border-t border-[#E3E8E5] mt-12">
        <div className="max-w-7xl mx-auto px-5 py-8 grid grid-cols-1 md:grid-cols-12 gap-8 text-sm">
          <div className="md:col-span-5">
            <span className="font-sans font-normal text-xl tracking-[-0.03em] text-[#1B4332] block mb-2">
              tharoo
            </span>
            <p className="text-xs text-[#5A6660] max-w-sm leading-relaxed">
              Buy, sell, or share reusable goods and materials locally on tharoo.shop.
            </p>
          </div>
          <div className="md:col-span-7 grid grid-cols-2 gap-6">
            <div>
              <h4 className="font-semibold text-xs uppercase tracking-wider text-[#1C2420] mb-3">Marketplace</h4>
              <ul className="space-y-2.5 text-xs text-[#5A6660]">
                <li><Link to="/explore" className="hover:text-[#1B4332]">Explore</Link></li>
                <li><Link to="/wanted" className="hover:text-[#1B4332]">Wanted</Link></li>
                <li><Link to="/sell" className="hover:text-[#1B4332]">Post Item</Link></li>
                <li><Link to="/category/free-items" className="hover:text-[#1B4332]">Free Items</Link></li>
              </ul>
            </div>
            <div>
              <h4 className="font-semibold text-xs uppercase tracking-wider text-[#1C2420] mb-3">Company</h4>
              <ul className="space-y-2.5 text-xs text-[#5A6660]">
                <li><Link to="/about" className="hover:text-[#1B4332]">About</Link></li>
                <li><Link to="/blog" className="hover:text-[#1B4332]">Blog</Link></li>
                <li><Link to="/contact" className="hover:text-[#1B4332]">Contact</Link></li>
                <li><Link to="/privacy" className="hover:text-[#1B4332]">Privacy</Link></li>
                <li><Link to="/terms" className="hover:text-[#1B4332]">Terms</Link></li>
              </ul>
            </div>
          </div>
        </div>
        <div className="border-t border-[#EEF2F0] py-4 px-5 text-center text-[11px] text-[#7A8780]">
          © {new Date().getFullYear()} tharoo.shop
        </div>
      </footer>
      )}

      {/* Floating Bottom Navigation Dock */}
      {showFloatingNav && (
        <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center px-4 pointer-events-none">
          <nav
            aria-label="Primary Bottom Navigation"
            className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 rounded-full bg-white/95 backdrop-blur-md border border-[#DCE3DF] shadow-[0_10px_30px_-8px_rgba(15,41,30,0.22)]"
          >
            <Link
              to={user ? '/dashboard' : '/'}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition ${
                ['/dashboard', '/my-listings', '/my-orders', '/my-purchases', '/my-sales', '/offers', '/profile', '/settings'].includes(
                  location.pathname
                )
                  ? 'bg-[#1B4332] text-white font-semibold'
                  : 'text-[#3C4942] hover:bg-[#F2F7F4]'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Home</span>
            </Link>

            <Link
              to="/explore"
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition ${
                location.pathname.startsWith('/explore') || location.pathname.startsWith('/category')
                  ? 'bg-[#1B4332] text-white font-semibold'
                  : 'text-[#3C4942] hover:bg-[#F2F7F4]'
              }`}
            >
              <Search className="w-4 h-4" />
              <span>Explore</span>
            </Link>

            <Link
              to="/sell"
              className="flex items-center gap-1 px-4 py-2 rounded-full bg-[#1B4332] text-white text-xs font-semibold shadow-xs hover:bg-[#163829] transition"
            >
              <Plus className="w-4 h-4" />
              <span>Sell</span>
            </Link>

            <Link
              to="/messages"
              className={`relative flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium transition ${
                location.pathname.startsWith('/messages')
                  ? 'bg-[#1B4332] text-white font-semibold'
                  : 'text-[#3C4942] hover:bg-[#F2F7F4]'
              }`}
            >
              <MessageSquare className="w-4 h-4" />
              <span>Chat</span>
              {(dash?.unread_messages ?? 0) > 0 && (
                <span className="min-w-4 h-4 px-1 rounded-full bg-emerald-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {dash?.unread_messages}
                </span>
              )}
            </Link>
          </nav>
        </div>
      )}
    </div>
  );
}
