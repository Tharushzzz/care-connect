import { Suspense, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import './App.css';
import Header from './components/Header/Header.tsx';
import Footer from './components/Footer/Footer.tsx';
import LoginHeader from './components/Header/LoginHeader.tsx';
import { useAuth } from './hooks/useAuth';

function App() {
  const { isLoggedIn, user, logout } = useAuth();
  const { pathname } = useLocation();

  // Scroll to top on every route change
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  const noHeaderFooterRoutes = [
    '/login',
    '/signup',
    '/forgot-password',
    '/bookings',
    '/saved-caregivers',
    '/messages',
    '/profile',
    '/settings',
    '/caregiver',
    '/family',
    '/admin',
    '/staff'
  ];
  const hideHeaderFooter = noHeaderFooterRoutes.some(route => pathname.startsWith(route));

  const pageFallback = (
    <div className="min-h-[60vh] flex items-center justify-center">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-[#0686CD]/20 border-t-[#0686CD]" />
    </div>
  );

  if (hideHeaderFooter) {
    return <Suspense fallback={pageFallback}><Outlet /></Suspense>;
  }

  const headerUser = user ? {
    id: user.id || user._id || '',
    name: user.name,
    email: user.email,
    phone: user.phone || '',
    avatar: user.avatar || (user as any).profileImage || '',
    password: '',
    role: user.role,
  } : undefined;

  return (
    <>
      {isLoggedIn ? (
        <LoginHeader user={headerUser} onLogout={logout} />
      ) : (
        <Header />
      )}
      <Suspense fallback={pageFallback}>
        <Outlet />
      </Suspense>
      <Footer />
    </>
  );
}

export default App;