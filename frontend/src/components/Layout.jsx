import { Outlet, useLocation } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import Sidebar from './Sidebar';
import PremiumBackground from './PremiumBackground';
import { LIQUID_EASE } from '../utils/motion';

const Layout = () => {
  const location = useLocation();
  const shouldReduceMotion = useReducedMotion();

  return (
    <div className="relative min-h-screen bg-background overflow-x-hidden selection:bg-primary/20 selection:text-white">
      {/* 1. Global Fixed Liquid Background */}
      <PremiumBackground />

      {/* 2. Navigation Sidebar */}
      <Sidebar />

      {/* 3. Main Content Area (Offset by sidebar width) */}
      <main className="relative z-10 ml-64 p-8 min-h-screen">
        <motion.div
          key={location.pathname}
          initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{
            duration: 0.4,
            ease: LIQUID_EASE,
          }}
          className="w-full h-full"
        >
          <Outlet />
        </motion.div>
      </main>
    </div>
  );
};

export default Layout;
