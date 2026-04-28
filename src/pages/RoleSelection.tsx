import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence, Variants } from 'framer-motion';
import { CyberCard } from '@/components/ui/CyberCard';
import { CyberButton } from '@/components/ui/CyberButton';
import { Brain, Users, Shield, ArrowRight, GraduationCap, Check, Sparkles, Zap } from 'lucide-react';
import CursorGlow from '@/components/CursorGlow';

const RoleSelection = () => {
  const navigate = useNavigate();
  const [selectedRole, setSelectedRole] = useState<'user' | 'tpo' | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleRoleSelect = (role: 'user' | 'tpo') => {
    setSelectedRole(role);
    setIsLoading(true);
    setTimeout(() => {
      if (role === 'user') {
        navigate('/login');
      } else if (role === 'tpo') {
        navigate('/tpo-admin-login');
      }
    }, 800);
  };

  const containerVariants: Variants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.2, delayChildren: 0.3 }
    }
  };

  const itemVariants: Variants = {
    hidden: { opacity: 0, y: 30 },
    show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 120 } }
  };

  return (
    <div className="min-h-screen relative overflow-hidden grid-pattern selection:bg-cyan-500/30">
      <CursorGlow color="primary" size={300} />

      {/* Background Effects */}
      <div className="absolute inset-0 overflow-hidden">
        <motion.div
          className="absolute top-20 left-10 w-64 h-64 rounded-full bg-primary/10 blur-3xl"
          animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
          transition={{ duration: 4, repeat: Infinity }}
        />
        <motion.div
          className="absolute bottom-20 right-10 w-96 h-96 rounded-full bg-accent/10 blur-3xl"
          animate={{ scale: [1.2, 1, 1.2], opacity: [0.2, 0.4, 0.2] }}
          transition={{ duration: 5, repeat: Infinity }}
        />
      </div>

      <div className="relative z-10 container mx-auto px-4 py-20 flex flex-col items-center justify-center min-h-screen">
        
        {/* 🔥 HEADER SECTION */}
        <motion.div
          initial={{ opacity: 0, y: -40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="text-center mb-16 space-y-4"
        >
          <div className="flex items-center gap-4 mb-6 justify-center">
            <motion.div 
              animate={{ rotate: [0, 10, -10, 0] }}
              transition={{ repeat: Infinity, duration: 4 }}
              className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary/20 to-primary/5 border border-primary/40 flex items-center justify-center shadow-[0_0_30px_rgba(34,211,238,0.2)]"
            >
              <Brain className="w-8 h-8 text-primary" />
            </motion.div>
            <h1 className="text-5xl font-bold tracking-tighter text-white">
              Placement<span className="text-primary">Pal</span>
            </h1>
          </div>
          <h2 className="text-2xl font-medium text-slate-200">
            Welcome to the future of career growth
          </h2>
          <p className="text-slate-400 max-w-lg mx-auto text-lg">
            Select your journey to personalize your experience 🚀
          </p>
        </motion.div>

        {/* 🎯 ROLE CARDS SECTION */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="flex flex-col md:flex-row items-center justify-center gap-8 max-w-5xl w-full"
        >
          {/* STUDENT ROLE */}
          <motion.div
            variants={itemVariants}
            whileHover={{ scale: 1.05, y: -8 }}
            onClick={() => !isLoading && handleRoleSelect('user')}
            className="w-full md:flex-1 relative group cursor-pointer"
          >
            {/* RECOMMENDED BADGE */}
            <div className="absolute -top-3 right-6 z-20">
              <div className="flex items-center gap-1 bg-primary text-black text-[10px] font-bold px-3 py-1 rounded-full shadow-[0_0_15px_#00ffff]">
                <Sparkles className="w-3 h-3" />
                RECOMMENDED
              </div>
            </div>

            {/* HOVER GLOW */}
            <div className="absolute inset-0 rounded-3xl bg-primary/10 opacity-0 group-hover:opacity-100 blur-2xl transition-all duration-500" />
            
            <div className={`relative p-8 rounded-3xl border transition-all duration-500 h-full flex flex-col items-center text-center space-y-6 ${
              selectedRole === 'user' 
                ? 'bg-primary/10 border-primary shadow-[0_0_40px_rgba(0,255,255,0.15)]' 
                : 'bg-white/5 backdrop-blur-xl border-white/10 hover:border-primary/40 shadow-2xl'
            }`}>
              <motion.div 
                animate={selectedRole === 'user' ? { scale: [1, 1.1, 1] } : {}}
                className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                  selectedRole === 'user' ? 'bg-primary/20 shadow-[0_0_20px_rgba(0,255,255,0.2)]' : 'bg-slate-800/50'
                }`}
              >
                <GraduationCap className={`w-10 h-10 transition-colors duration-500 ${
                  selectedRole === 'user' ? 'text-primary' : 'text-slate-500 group-hover:text-primary'
                }`} />
              </motion.div>
              
              <div className="space-y-2">
                <h3 className="text-3xl font-bold text-white">Student</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  The smart assistant for your placement journey.
                </p>
              </div>

              <ul className="text-sm text-slate-400 space-y-3 w-full text-left">
                {[
                  "AI-Powered Skill Analysis",
                  "Smart Learning Path Generation",
                  "Real-time Placement Readiness",
                  "Resume Scoring & Optimization"
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <div className="w-5 h-5 rounded-full bg-primary/10 flex items-center justify-center">
                      <Check className="w-3 h-3 text-primary" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`w-full py-4 rounded-2xl font-bold transition-all duration-500 flex items-center justify-center gap-2 group-btn ${
                  selectedRole === 'user' 
                    ? 'bg-primary text-black shadow-[0_0_25px_#00ffff]' 
                    : 'bg-white/10 text-white hover:bg-primary hover:text-black border border-white/10'
                }`}
              >
                {isLoading && selectedRole === 'user' ? (
                  <Zap className="w-5 h-5 animate-pulse" />
                ) : (
                  <>
                    Explore Student Portal
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>

          {/* DIVIDER */}
          <div className="hidden md:block w-px bg-white/10 h-64 mx-4 self-center" />

          {/* TPO ADMIN ROLE */}
          <motion.div
            variants={itemVariants}
            whileHover={{ scale: 1.05, y: -8 }}
            onClick={() => !isLoading && handleRoleSelect('tpo')}
            className="w-full md:flex-1 relative group cursor-pointer"
          >
            {/* HOVER GLOW */}
            <div className="absolute inset-0 rounded-3xl bg-accent/10 opacity-0 group-hover:opacity-100 blur-2xl transition-all duration-500" />

            <div className={`relative p-8 rounded-3xl border transition-all duration-500 h-full flex flex-col items-center text-center space-y-6 ${
              selectedRole === 'tpo' 
                ? 'bg-accent/10 border-accent shadow-[0_0_40px_rgba(255,100,255,0.15)]' 
                : 'bg-white/5 backdrop-blur-xl border-white/10 hover:border-accent/40 shadow-2xl'
            }`}>
              <motion.div 
                className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-all duration-500 ${
                  selectedRole === 'tpo' ? 'bg-accent/20 shadow-[0_0_20px_rgba(255,100,255,0.2)]' : 'bg-slate-800/50'
                }`}
              >
                <Shield className={`w-10 h-10 transition-colors duration-500 ${
                  selectedRole === 'tpo' ? 'text-accent' : 'text-slate-500 group-hover:text-accent'
                }`} />
              </motion.div>
              
              <div className="space-y-2">
                <h3 className="text-3xl font-bold text-white">TPO Admin</h3>
                <p className="text-slate-400 text-sm leading-relaxed">
                  Command center for the entire placement cell.
                </p>
              </div>

              <ul className="text-sm text-slate-400 space-y-3 w-full text-left">
                {[
                  "Unified Student Management",
                  "Automated Data Processing",
                  "Bulk Email & Notifications",
                  "Advanced Placement Analytics"
                ].map((item, i) => (
                  <li key={i} className="flex items-center gap-3">
                    <div className="w-5 h-5 rounded-full bg-accent/10 flex items-center justify-center">
                      <Check className="w-3 h-3 text-accent" />
                    </div>
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                className={`w-full py-4 rounded-2xl font-bold transition-all duration-500 flex items-center justify-center gap-2 ${
                  selectedRole === 'tpo' 
                    ? 'bg-accent text-white shadow-[0_0_25px_#ff00ff]' 
                    : 'bg-white/10 text-white hover:bg-accent hover:text-white border border-white/10'
                }`}
              >
                {isLoading && selectedRole === 'tpo' ? (
                  <Zap className="w-5 h-5 animate-pulse" />
                ) : (
                  <>
                    Manage Institution
                    <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
                  </>
                )}
              </motion.button>
            </div>
          </motion.div>
        </motion.div>

        {/* 🎬 FOOTER FEEDBACK */}
        <AnimatePresence>
          {isLoading && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="mt-16 text-center"
            >
              <div className="flex flex-col items-center gap-4">
                <div className="w-12 h-12 relative">
                  <div className="absolute inset-0 border-2 border-primary/20 rounded-full" />
                  <div className="absolute inset-0 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                </div>
                <p className="text-primary font-mono text-sm uppercase tracking-widest animate-pulse">
                  Initializing {selectedRole === 'user' ? 'Student' : 'Admin'} environment...
                </p>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default RoleSelection;
