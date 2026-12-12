import { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider, useAuth } from './context/AuthContext';
import { LocationProvider } from './context/LocationContext';
import { MainLayout } from './layouts/MainLayout';
import { ProtectedRoute } from './routes/RouteGuards';
import { HomePage } from './pages/HomePage';
import { ExplorePage } from './pages/ExplorePage';
import { ListingDetailPage } from './pages/ListingDetailPage';
import { LoginPage, RegisterPage, ForgotPasswordPage } from './pages/AuthPages';
import { AboutPage, ContactPage, PrivacyPage, TermsPage } from './pages/StaticPages';
import { BlogIndexPage, BlogPostPage } from './pages/BlogPages';
import { SellPage } from './pages/SellPage';
import { MessagesPage } from './pages/MessagesPage';
import { OffersPage } from './pages/OffersPage';
import { OrdersPage } from './pages/OrdersPage';
import { WantedPage } from './pages/WantedPage';
import {
  DashboardPage,
  MyListingsPage,
  SavedPage,
  NotificationsPage,
  ProfileSettingsPage,
} from './pages/UserAccountPages';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 20_000,
      retry: 1,
    },
  },
});

function TharooVisitTracker() {
  const location = useLocation();
  useEffect(() => {
    const analyticsBase = (import.meta.env.VITE_PORTFOLIO_API_URL || 'https://www.5araang.in').replace(/\/$/, '');
    const params = new URLSearchParams(location.search);
    fetch(`${analyticsBase}/api/tharoo/visit`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        page: location.pathname || '/',
        referrer: document.referrer || 'Direct / App Visit',
        utm_source: params.get('utm_source') || undefined,
      }),
      keepalive: true,
    }).catch(() => {});
  }, [location.pathname, location.search]);
  return null;
}

function RootLandingOrDashboard() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (user) return <Navigate to="/dashboard" replace />;
  return <HomePage />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <LocationProvider>
        <AuthProvider>
          <BrowserRouter>
          <TharooVisitTracker />
          <Routes>
            <Route element={<MainLayout />}>
              {/* Public Routes (redirects to /dashboard when signed in) */}
              <Route path="/" element={<RootLandingOrDashboard />} />
              <Route path="/explore" element={<ExplorePage />} />
              <Route path="/category/:slug" element={<ExplorePage />} />
              <Route path="/listing/:id" element={<ListingDetailPage />} />
              <Route path="/wanted" element={<WantedPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/about" element={<AboutPage />} />
              <Route path="/blog" element={<BlogIndexPage />} />
              <Route path="/blog/:slug" element={<BlogPostPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/privacy" element={<PrivacyPage />} />
              <Route path="/terms" element={<TermsPage />} />

              {/* Authenticated Routes */}
              <Route element={<ProtectedRoute />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/sell" element={<SellPage />} />
                <Route path="/my-listings" element={<MyListingsPage />} />
                <Route path="/my-orders" element={<OrdersPage defaultRole="all" />} />
                <Route path="/my-purchases" element={<OrdersPage defaultRole="buyer" />} />
                <Route path="/my-sales" element={<OrdersPage defaultRole="seller" />} />
                <Route path="/offers" element={<OffersPage />} />
                <Route path="/messages" element={<MessagesPage />} />
                <Route path="/messages/:conversationId" element={<MessagesPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />
                <Route path="/saved" element={<SavedPage />} />
                <Route path="/profile" element={<ProfileSettingsPage />} />
                <Route path="/settings" element={<ProfileSettingsPage />} />
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
        </AuthProvider>
      </LocationProvider>
    </QueryClientProvider>
  );
}
