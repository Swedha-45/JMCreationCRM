import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { Menu, Layers } from 'lucide-react';
import Sidebar from './Sidebar';
import PremiumBackground from './PremiumBackground';
import { useAuth } from '../context/AuthContext';
import { LIQUID_EASE } from '../utils/motion';

const Layout = () => {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();
  const { user } = useAuth();
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  // Close mobile drawer automatically on route navigation
  useEffect(() => {
    setIsMobileSidebarOpen(false);
  }, [location.pathname]);

  return (
    <div className="relative min-h-[100dvh] bg-background overflow-x-hidden selection:bg-primary/20 selection:text-white">
      {/* 1. Global Fixed Liquid Background */}
      <PremiumBackground />

      {/* 2. Mobile / Tablet Top Header (< lg) */}
      <header className="lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between bg-[#0A1C3D]/90 backdrop-blur-xl border-b border-[#91D2F4]/15 shadow-lg">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-label="Open navigation menu"
            className="p-2 -ml-1 rounded-xl text-gray-200 hover:text-white hover:bg-[#1D1F5A]/60 border border-transparent hover:border-[#91D2F4]/25 transition-colors cursor-pointer"
          >
            <Menu size={22} />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#2868C6] via-[#3F3381] to-[#CBA2EA] flex items-center justify-center border border-[#91D2F4]/30 shrink-0">
              <Layers size={14} className="text-white" />
            </div>
            <span className="text-sm font-extrabold tracking-wider bg-gradient-to-r from-[#91D2F4] via-white to-[#CBA2EA] bg-clip-text text-transparent truncate">
              JM CREATIONS
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-semibold capitalize bg-[#1D1F5A]/70 border border-[#91D2F4]/25 text-[#91D2F4]">
            {user?.role || 'User'}
          </span>
          <div className="w-7 h-7 rounded-full bg-gradient-to-br from-[#2868C6] to-[#3F3381] border border-[#91D2F4]/40 flex items-center justify-center text-white font-bold text-xs">
            {user?.name?.charAt(0)?.toUpperCase() || 'U'}
          </div>
        </div>
      </header>

      {/* 3. Navigation Sidebar (Fixed on lg+, Slide-over Drawer on < lg) */}
      <Sidebar
        isOpen={isMobileSidebarOpen}
        onClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* 4. Main Content Area (No left offset on mobile/tablet; ml-64 on lg+) */}
      <main className="relative z-10 w-full min-w-0 lg:w-auto lg:ml-64 px-4 py-5 sm:px-6 sm:py-6 lg:p-8 min-h-[calc(100dvh-3.5rem)] lg:min-h-screen">
        <motion.div
          key={location.pathname}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.4,
            ease: LIQUID_EASE,
          }}
          className="w-full min-w-0 h-full"
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
};

export default Layout;
