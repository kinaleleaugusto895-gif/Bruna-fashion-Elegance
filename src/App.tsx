import React, { useCallback, useEffect, useState } from 'react';
import { AuthModal } from './components/AuthModal';
import { CartDrawer } from './components/CartDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingWhatsApp } from './components/FloatingWhatsApp';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { ToastContainer } from './components/ToastContainer';
import { WelcomeIntro } from './components/WelcomeIntro';
import { StoreProvider, useStore } from './context/StoreContext';
import { AboutPage } from './pages/AboutPage';
import { AccountPage } from './pages/AccountPage';
import { AdminPage } from './pages/AdminPage';
import { CartPage } from './pages/CartPage';
import { CatalogPage } from './pages/CatalogPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { ContactsPage } from './pages/ContactsPage';
import { FavoritesPage } from './pages/FavoritesPage';
import { HomePage } from './pages/HomePage';
import { OrderSuccessPage } from './pages/OrderSuccessPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { TrackOrderPage } from './pages/TrackOrderPage';

const INTRO_SESSION_KEY = 'bf_intro_seen_v3';

function readIntroSeen(): boolean {
  try {
    return window.sessionStorage.getItem(INTRO_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

const AppShell: React.FC = () => {
  const { route } = useStore();
  const [showIntro, setShowIntro] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const isAdminHash = window.location.hash.includes('admin');
    return !isAdminHash && !readIntroSeen();
  });

  const handleEnterStore = useCallback(() => {
    try {
      window.sessionStorage.setItem(INTRO_SESSION_KEY, '1');
    } catch {
      // Ignore storage errors in restricted contexts
    }
    setShowIntro(false);
  }, []);

  useEffect(() => {
    const onShowIntro = () => setShowIntro(true);
    window.addEventListener('bf:show-intro', onShowIntro);
    return () => window.removeEventListener('bf:show-intro', onShowIntro);
  }, []);

  // Admin portal is completely independent of the public storefront layout
  if (route === 'admin') {
    return (
      <>
        <AdminPage />
        <AuthModal />
        <ToastContainer />
      </>
    );
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#080706] text-[#F5EFE6]">
      {showIntro && <WelcomeIntro onEnter={handleEnterStore} />}
      <Header />
      <main className="flex-1 w-full">
        {route === 'home' && <HomePage />}
        {route === 'catalog' && <CatalogPage />}
        {route === 'product' && <ProductDetailPage />}
        {route === 'cart' && <CartPage />}
        {route === 'checkout' && <CheckoutPage />}
        {route === 'order-success' && <OrderSuccessPage />}
        {route === 'track-order' && <TrackOrderPage />}
        {route === 'account' && <AccountPage />}
        {route === 'favorites' && <FavoritesPage />}
        {route === 'about' && <AboutPage />}
        {route === 'contacts' && <ContactsPage />}
      </main>
      <Footer />
      <FloatingWhatsApp />
      <CartDrawer />
      <AuthModal />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppShell />
      </StoreProvider>
    </ErrorBoundary>
  );
}
