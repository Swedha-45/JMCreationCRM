import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { motion, useReducedMotion } from 'framer-motion';
import { useAuth } from '../context/AuthContext';
import { Lock, Mail, Eye, EyeOff, ArrowRight, ShieldCheck, Layers, Sparkles } from 'lucide-react';
import { LIQUID_EASE } from '../utils/motion';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const { login } = useAuth();
  const navigate = useNavigate();
  const shouldReduceMotion = useReducedMotion();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    const result = await login(email, password);

    if (result.success) {
      if (result.role === 'director') navigate('/overview');
      else if (result.role === 'accountant') navigate('/accounts');
      else if (result.role === 'client') navigate('/my-portal');
      else if (result.role === 'intern') navigate('/projects');
      else navigate('/overview');
    } else {
      setError(result.message);
      setIsLoading(false);
    }
  };

  const floatingNodes = [
    { left: '12%', top: '28%', size: 6, color: '#91D2F4', duration: 6.5, delay: 0 },
    { left: '24%', top: '52%', size: 4, color: '#CBA2EA', duration: 8, delay: 1.2 },
    { left: '36%', top: '22%', size: 5, color: '#91D2F4', duration: 7.2, delay: 0.6 },
    { left: '18%', top: '70%', size: 5, color: '#2868C6', duration: 9, delay: 1.8 },
    { left: '42%', top: '65%', size: 4, color: '#CBA2EA', duration: 7.5, delay: 0.4 },
    { left: '8%', top: '44%', size: 4, color: '#91D2F4', duration: 8.5, delay: 2.1 },
  ];

  return (
    <div className="relative min-h-screen flex flex-col justify-between overflow-hidden bg-[#101C29] text-white selection:bg-[#2868C6]/40 selection:text-white">
      {/* Dynamic Deep Navy / Midnight Blue / Deep Violet Atmospheric Canvas */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0"
        style={{
          background:
            'radial-gradient(ellipse 85% 65% at 25% 40%, rgba(29, 31, 90, 0.55) 0%, rgba(10, 28, 61, 0.72) 45%, #101C29 100%)',
        }}
      />

      {/* Animated Glowing Aurora Orbs */}
      <motion.div
        aria-hidden="true"
        animate={
          shouldReduceMotion
            ? {}
            : { x: [0, 32, 0], y: [0, -24, 0], scale: [1, 1.08, 1] }
        }
        transition={{ duration: 15, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none fixed -top-32 left-10 w-[520px] h-[520px] rounded-full blur-[130px] z-0"
        style={{
          background:
            'radial-gradient(circle, rgba(63, 51, 129, 0.48) 0%, rgba(40, 104, 198, 0.24) 48%, transparent 75%)',
        }}
      />

      <motion.div
        aria-hidden="true"
        animate={
          shouldReduceMotion
            ? {}
            : { x: [0, -28, 0], y: [0, 22, 0], scale: [1, 1.06, 1] }
        }
        transition={{ duration: 13, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none fixed -bottom-36 right-10 w-[560px] h-[520px] rounded-full blur-[140px] z-0"
        style={{
          background:
            'radial-gradient(circle, rgba(203, 162, 234, 0.25) 0%, rgba(40, 104, 198, 0.28) 50%, transparent 75%)',
        }}
      />

      {/* Subtle Floating Bioluminescent Particles */}
      <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 hidden lg:block">
        {floatingNodes.map((node, idx) => (
          <motion.span
            key={idx}
            animate={
              shouldReduceMotion
                ? {}
                : {
                    y: [-10, 12, -10],
                    opacity: [0.35, 0.95, 0.35],
                    scale: [1, 1.25, 1],
                  }
            }
            transition={{
              duration: node.duration,
              delay: node.delay,
              repeat: Infinity,
              ease: 'easeInOut',
            }}
            className="absolute rounded-full"
            style={{
              left: node.left,
              top: node.top,
              width: node.size,
              height: node.size,
              backgroundColor: node.color,
              boxShadow: `0 0 14px ${node.color}`,
            }}
          />
        ))}
      </div>

      {/* Flowing Luminous Horizon Wave Curves (Inspired by Reference) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 320"
        preserveAspectRatio="none"
        className="pointer-events-none fixed bottom-0 inset-x-0 w-full h-56 md:h-72 z-0 animate-wave-glow"
      >
        <defs>
          <linearGradient id="loginWave1" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#91D2F4" stopOpacity="0.1" />
            <stop offset="35%" stopColor="#2868C6" stopOpacity="0.7" />
            <stop offset="70%" stopColor="#CBA2EA" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#3F3381" stopOpacity="0.2" />
          </linearGradient>
          <linearGradient id="loginWaveFill" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#0A1C3D" stopOpacity="0.5" />
            <stop offset="50%" stopColor="#1D1F5A" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#3F3381" stopOpacity="0.25" />
          </linearGradient>
        </defs>
        <path
          d="M0,250 C260,160 520,285 830,195 C1090,120 1280,195 1440,125 L1440,320 L0,320 Z"
          fill="url(#loginWaveFill)"
        />
        <path
          d="M0,250 C260,160 520,285 830,195 C1090,120 1280,195 1440,125"
          fill="none"
          stroke="url(#loginWave1)"
          strokeWidth="2"
        />
        <path
          d="M0,280 C340,225 610,130 980,235 C1190,290 1330,220 1440,190"
          fill="none"
          stroke="#91D2F4"
          strokeOpacity="0.28"
          strokeWidth="1.2"
        />
      </svg>

      {/* Top Navigation Bar */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pt-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#2868C6] via-[#3F3381] to-[#CBA2EA] flex items-center justify-center shadow-[0_0_20px_rgba(40,104,198,0.55)] border border-[#91D2F4]/40">
            <Layers size={18} className="text-white" />
          </div>
          <span className="text-xl font-bold tracking-tight">
            <span className="text-white">JM</span>
            <span className="bg-gradient-to-r from-[#91D2F4] to-[#CBA2EA] bg-clip-text text-transparent font-extrabold">
              CRM
            </span>
          </span>
        </div>

        <div className="hidden sm:flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#1D1F5A]/50 border border-[#91D2F4]/20 backdrop-blur-md text-xs text-[#91D2F4]">
          <span className="w-2 h-2 rounded-full bg-[#91D2F4] animate-pulse shadow-[0_0_8px_#91D2F4]" />
          JM Creations Agency Workspace
        </div>
      </header>

      {/* Main Split Content */}
      <main className="relative z-10 w-full max-w-6xl mx-auto px-6 sm:px-10 py-10 flex-1 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left Hero Column */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.6, ease: LIQUID_EASE }}
            className="lg:col-span-6 space-y-6 text-center lg:text-left"
          >
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1D1F5A]/55 border border-[#CBA2EA]/30 backdrop-blur-md text-xs font-medium text-[#CBA2EA] shadow-[0_0_20px_rgba(63,51,129,0.35)]">
              <Sparkles size={13} className="text-[#91D2F4]" />
              <span>Manage &bull; Engage &bull; Grow</span>
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.12] text-white">
              Stronger <br />
              Client <br />
              <span className="bg-gradient-to-r from-[#91D2F4] via-[#2868C6] to-[#CBA2EA] bg-clip-text text-transparent">
                Connections
              </span>
            </h1>

            <p className="text-gray-300/85 text-sm sm:text-base max-w-md mx-auto lg:mx-0 leading-relaxed">
              Your unified agency command center for JM Creations &amp; Jina Groups — built for seamless client delivery, invoicing, and team collaboration.
            </p>

            {/* Luminous Divider Line */}
            <div className="h-[3px] w-16 rounded-full bg-gradient-to-r from-[#91D2F4] via-[#2868C6] to-[#CBA2EA] mx-auto lg:mx-0 shadow-[0_0_12px_rgba(145,210,244,0.45)]" />
          </motion.div>

          {/* Right Frosted Dark Indigo Glass Card */}
          <motion.div
            initial={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, y: 22 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08, ease: LIQUID_EASE }}
            className="lg:col-span-6 flex justify-center lg:justify-end"
          >
            {/* Outer Glowing Gradient Rim */}
            <div className="w-full max-w-md p-[1.5px] rounded-3xl bg-gradient-to-br from-[#91D2F4]/60 via-[#2868C6]/35 to-[#CBA2EA]/60 shadow-[0_24px_64px_-12px_rgba(10,28,61,0.9),0_0_38px_rgba(63,51,129,0.4)]">
              <div className="w-full rounded-[22px] bg-gradient-to-b from-[#1D1F5A]/75 via-[#0A1C3D]/90 to-[#101C29]/95 backdrop-blur-2xl p-8 sm:p-9">
                <div className="mb-7">
                  <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                    Welcome Back
                  </h2>
                  <p className="text-sm text-gray-300/80 mt-1">
                    Sign in to continue to your CRM workspace
                  </p>
                </div>

                {error && (
                  <div className="bg-red-500/15 border border-red-400/40 text-red-300 p-3.5 rounded-xl mb-6 text-sm text-center">
                    {error}
                  </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#91D2F4]/85 mb-2">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#91D2F4]/70 pointer-events-none"
                        size={18}
                      />
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full pl-11 pr-4 py-3 bg-[#0A1C3D]/80 border border-[#91D2F4]/20 rounded-xl text-white placeholder-gray-400/70 text-sm focus:outline-none focus:border-[#91D2F4] focus:shadow-[0_0_0_2px_rgba(145,210,244,0.2)] transition-all"
                        placeholder="director@jmcreation.in"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#91D2F4]/85 mb-2">
                      Password
                    </label>
                    <div className="relative">
                      <Lock
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#91D2F4]/70 pointer-events-none"
                        size={18}
                      />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full pl-11 pr-11 py-3 bg-[#0A1C3D]/80 border border-[#91D2F4]/20 rounded-xl text-white placeholder-gray-400/70 text-sm focus:outline-none focus:border-[#91D2F4] focus:shadow-[0_0_0_2px_rgba(145,210,244,0.2)] transition-all"
                        placeholder="••••••••"
                        required
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-[#91D2F4] transition-colors cursor-pointer"
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    </div>
                  </div>

                  <motion.button
                    type="submit"
                    disabled={isLoading}
                    whileHover={shouldReduceMotion || isLoading ? {} : { scale: 1.015 }}
                    whileTap={shouldReduceMotion || isLoading ? {} : { scale: 0.985 }}
                    className="w-full py-3.5 px-6 rounded-full bg-gradient-to-r from-[#2868C6] via-[#3F3381] to-[#CBA2EA] hover:from-[#91D2F4] hover:via-[#2868C6] hover:to-[#CBA2EA] text-white font-semibold text-sm tracking-wide shadow-[0_8px_28px_rgba(40,104,198,0.45)] flex items-center justify-center gap-2 transition-all duration-300 disabled:opacity-50 mt-3 cursor-pointer"
                  >
                    <span>{isLoading ? 'Signing in...' : 'Sign In'}</span>
                    {!isLoading && <ArrowRight size={17} />}
                  </motion.button>
                </form>

                <p className="text-center text-gray-400/80 text-xs mt-7 pt-5 border-t border-white/10">
                  Internal System. Unauthorized access is prohibited.
                </p>
              </div>
            </div>
          </motion.div>
        </div>
      </main>

      {/* Bottom Security Footer */}
      <footer className="relative z-10 w-full max-w-7xl mx-auto px-6 sm:px-10 pb-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-400/80">
        <div className="flex items-center gap-2">
          <ShieldCheck size={15} className="text-[#91D2F4]" />
          <span>Secure &bull; Private &bull; Trusted</span>
        </div>
        <div className="tracking-widest uppercase text-[11px] text-gray-400/75">
          POWERED BY JM CREATIONS
        </div>
      </footer>
    </div>
  );
};

export default Login;

//<div className="mt-6 text-center border-t border-border/50 pt-6">
//  <p className="text-gray-400 text-sm">
//    Don't have an account?{' '}
//  <Link to="/register" className="text-primary hover:underline font-medium">
//  Register here
//</Link>
//</p>
//</div>
