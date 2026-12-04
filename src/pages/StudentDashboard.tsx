import { apiFetch } from '@/lib/api';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth, AIPrediction } from '@/lib/authContext';
import { CyberCard } from '@/components/ui/CyberCard';
import { CyberButton } from '@/components/ui/CyberButton';
import { motion } from 'framer-motion';
import {
  Brain, Trophy, Target, AlertCircle,
  ArrowRight, BookOpen, RefreshCw,
  CheckCircle, XCircle, TrendingUp, Sparkles, Clock, Zap,
  Code, Database, Server, Plus, GraduationCap, Layers, Star, Target as TargetIcon
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import CursorGlow from '@/components/CursorGlow';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import confetti from 'canvas-confetti';

const TypewriterText = ({ text }: { text: string }) => {
  const [displayed, setDisplayed] = useState("");
  
  useEffect(() => {
    let i = 0;
    setDisplayed("");
    const interval = setInterval(() => {
      if (i <= text.length) {
        setDisplayed(text.slice(0, i));
        i++;
      } else {
        clearInterval(interval);
      }
    }, 20);
    return () => clearInterval(interval);
  }, [text]);

  return <span>{displayed}</span>;
};

interface DomainResult {
  id: string;
  track: string;
  correct_answers: number;
  total_questions: number;
  level: string;
  gaps: string[];
  ai_prediction: AIPrediction | null;
  confidence_score: number | null;
  created_at: string;
}

const TRACK_CONFIG: Record<string, { icon: React.ElementType; color: string; border: string; bg: string }> = {
  'Programming & DSA':      { icon: Code,     color: 'text-primary',   border: 'border-primary/40',   bg: 'bg-primary/10'   },
  'Data Science & ML':      { icon: Brain,    color: 'text-accent',    border: 'border-accent/40',    bg: 'bg-accent/10'    },
  'Database Management & SQL': { icon: Database, color: 'text-secondary', border: 'border-secondary/40', bg: 'bg-secondary/10' },
  'Backend / Web Dev':      { icon: Server,   color: 'text-tertiary',  border: 'border-tertiary/40',  bg: 'bg-tertiary/10'  },
};

const getLevelColor = (level: string) => {
  if (level === 'Ready') return 'text-success';
  if (level === 'Intermediate') return 'text-accent';
  return 'text-primary';
};

const getLevelBg = (level: string) => {
  if (level === 'Ready') return 'bg-success/20 border-success/50';
  if (level === 'Intermediate') return 'bg-accent/20 border-accent/50';
  return 'bg-primary/20 border-primary/50';
};

const getPriorityColor = (topic: string, priority?: string) => {
  if (priority === 'High' || ["Binary Search", "DP", "Recursion"].includes(topic)) return "border-red-500/50 text-red-400 bg-red-500/10";
  if (priority === 'Medium' || ["Graphs", "Sliding Window", "Trees"].includes(topic)) return "border-yellow-400/50 text-yellow-300 bg-yellow-400/10";
  return "border-gray-500/50 text-gray-400 bg-white/5";
};

const StudentDashboard = () => {
  const navigate = useNavigate();
  const { username, user } = useAuth();
  const { toast } = useToast();

  const [domainResults, setDomainResults] = useState<DomainResult[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selected, setSelected] = useState<DomainResult | null>(null);
  const [completedTopicsCount, setCompletedTopicsCount] = useState(0);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  const containerVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.1, delayChildren: 0.3 }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    show: { opacity: 1, y: 0 }
  };

  // Logic Constants
  const XP_PER_CORRECT = 10;
  const PRIORITY_ORDER = ["Dynamic Programming", "Graphs", "Binary Search", "Sliding Window", "Trees", "Recursion", "Sorting", "Hashing"];

  useEffect(() => {
    loadAllResults();
    if (user?.id) {
      fetchCompletedCount(user.id);
    }
  }, [username, user]);

  const fetchCompletedCount = async (userId: string) => {
    try {
      const res = await apiFetch(`/api/progress/${userId}`);
      const data = await res.json();
      if (data.success) {
        setCompletedTopicsCount((data.completedTopics || []).length);
      }
    } catch (err) {
      console.error("Failed to load completed topics count:", err);
    }
  };

  const loadAllResults = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('assessment_results')
        .select('*')
        .eq('student_username', username)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const seen = new Set<string>();
      const deduped: DomainResult[] = [];
      for (const row of (data || [])) {
        if (!seen.has(row.track)) {
          seen.add(row.track);
          deduped.push({
            ...row,
            gaps: Array.isArray(row.gaps) ? (row.gaps as unknown as string[]) : [],
            ai_prediction: row.ai_prediction as unknown as AIPrediction | null,
          });
        }
      }

      setDomainResults(deduped);
      if (deduped.length > 0) setSelected(deduped[0]);
    } catch (err: any) {
      toast({ title: 'Error', description: 'Failed to load results', variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen relative grid-pattern selection:bg-cyan-500/30">
        <CursorGlow color="primary" size={250} />
        <Navbar />

        {/* Ambient Blobs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div className="absolute top-40 left-20 w-72 h-72 rounded-full bg-primary/5 blur-3xl" animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 6, repeat: Infinity }} />
          <motion.div className="absolute bottom-40 right-20 w-80 h-80 rounded-full bg-accent/5 blur-3xl" animate={{ scale: [1.2, 1, 1.2] }} transition={{ duration: 7, repeat: Infinity }} />
        </div>

        <div className="relative z-10 container mx-auto px-4 pt-24 flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }} className="w-14 h-14 mx-auto mb-4">
              <Brain className="w-14 h-14 text-cyan-400" />
            </motion.div>
            <p className="text-slate-400 text-sm font-mono uppercase tracking-widest">Compiling_Performance...</p>
          </div>
        </div>
      </div>
    );
  }

  if (domainResults.length === 0) {
    return (
      <div className="min-h-screen relative grid-pattern selection:bg-cyan-500/30">
        <CursorGlow color="primary" size={250} />
        <Navbar />

        {/* Ambient Blobs */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <motion.div className="absolute top-40 left-20 w-72 h-72 rounded-full bg-primary/5 blur-3xl" animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 6, repeat: Infinity }} />
          <motion.div className="absolute bottom-40 right-20 w-80 h-80 rounded-full bg-accent/5 blur-3xl" animate={{ scale: [1.2, 1, 1.2] }} transition={{ duration: 7, repeat: Infinity }} />
        </div>

        <div className="relative z-10 container mx-auto px-4 pt-24 flex items-center justify-center min-h-[60vh]">
          <div className="max-w-md mx-auto text-center p-8 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md">
            <AlertCircle className="w-16 h-16 text-cyan-400 mx-auto mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">No Assessments Yet</h2>
            <p className="text-slate-400 mb-6">Take an assessment to see your smart dashboard</p>
            <button 
              onClick={() => navigate('/tracks')}
              className="bg-cyan-400 text-black px-6 py-2 rounded-lg font-bold hover:scale-105 transition"
            >
              Take First Assessment
            </button>
          </div>
        </div>
      </div>
    );
  }

  const s = selected!;
  const aiP = s.ai_prediction;
  
  // Refined Logic
  const totalCorrect = domainResults.reduce((acc, curr) => acc + curr.correct_answers, 0);
  const totalQuestions = domainResults.reduce((acc, curr) => acc + curr.total_questions, 0);
  const overallReadiness = totalQuestions > 0 ? Math.round((totalCorrect / totalQuestions) * 100) : 0;
  
  const xp = totalCorrect * XP_PER_CORRECT;
  const level = Math.floor(xp / 100) + 1;
  const xpProgress = (xp % 100);

  // Smart Next Action
  const weakTopics = aiP?.skillGaps?.map(g => g.skill) || s.gaps || [];
  const nextAction = PRIORITY_ORDER.find(t => weakTopics.some(wt => wt.toLowerCase().includes(t.toLowerCase()))) || weakTopics[0] || "New Domain Assessment";

  // AI Insight (Rule-based)
  const getAIInsight = () => {
    const wtLower = weakTopics.map(t => t.toLowerCase());
    if (wtLower.some(t => t.includes("sliding window") || t.includes("prefix sum"))) {
      return (
        <>
          Improve <span className="text-cyan-400 font-semibold">Sliding Window</span> and <span className="text-cyan-400 font-semibold">Prefix Sum</span> to optimize your array solutions from O(N²) → O(N).
        </>
      );
    }
    if (wtLower.some(t => t.includes("dp") || t.includes("dynamic programming") || t.includes("recursion"))) {
      return (
        <>
          Master <span className="text-cyan-400 font-semibold">Dynamic Programming</span> and recursion state-space trees to handle complex optimization problems.
        </>
      );
    }
    return (
      <>
        Consistent practice on <span className="text-cyan-400 font-semibold">Fundamentals</span> is key. Focus on edge-case handling for a 20% score boost.
      </>
    );
  };

  const goToLearn = (topic: string) => {
    navigate("/learning-path", { state: { domain: s.track, focusTopic: topic } });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    setMousePos({ x: e.clientX, y: e.clientY });
  };

  return (
    <div 
      onMouseMove={handleMouseMove}
      className="min-h-screen relative grid-pattern selection:bg-cyan-500/30 overflow-x-hidden"
    >
      {/* 🔮 GLOW FOLLOW EFFECT */}
      <div 
        className="pointer-events-none fixed inset-0 z-0 opacity-40 transition-opacity duration-300"
        style={{
          background: `radial-gradient(600px circle at ${mousePos.x}px ${mousePos.y}px, rgba(34,211,238,0.08), transparent)`
        }}
      />
      <CursorGlow color="primary" size={250} />
      <Navbar />

      {/* Ambient Blobs */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div className="absolute top-40 left-20 w-72 h-72 rounded-full bg-primary/5 blur-3xl" animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 6, repeat: Infinity }} />
        <motion.div className="absolute bottom-40 right-20 w-80 h-80 rounded-full bg-accent/5 blur-3xl" animate={{ scale: [1.2, 1, 1.2] }} transition={{ duration: 7, repeat: Infinity }} />
      </div>

      <div className="relative z-10 container mx-auto px-4 pt-24 pb-16 max-w-6xl">
        
        {/* 📊 CONTENT */}
        <motion.div 
          variants={containerVariants}
          initial="hidden"
          animate="show"
          className="space-y-8 w-full"
        >
          
          {/* 🔥 HERO + NEXT ACTION */}
          <div className="flex flex-col lg:flex-row justify-between items-start gap-8">
            <motion.div variants={itemVariants}>
              <h1 className="text-5xl font-bold tracking-tight">
                Welcome back 👋
              </h1>
              <p className="text-slate-400 mt-3 text-lg">
                You're <span className="text-cyan-400 font-bold underline decoration-cyan-400/30 underline-offset-4">{overallReadiness}% ready</span> for placements 🚀
              </p>

              {/* XP BAR */}
              <div className="mt-8">
                <p className="text-sm font-mono text-slate-400 uppercase tracking-widest">Level {level} • {xp} XP</p>
                <div className="w-[300px] md:w-[400px] h-2.5 bg-slate-800 rounded-full mt-3 overflow-hidden border border-white/5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${xpProgress}%` }}
                    transition={{ duration: 1.5, ease: "easeOut" }}
                    className="h-full bg-cyan-400 rounded-full shadow-[0_0_15px_#00ffff]" 
                  />
                </div>
                <motion.p 
                  animate={{ opacity: [0.5, 1, 0.5] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className="text-[10px] text-slate-500 mt-2 font-mono"
                >
                  {100 - xpProgress} XP UNTIL LEVEL {level + 1}
                </motion.p>
              </div>
            </motion.div>

            {/* ⚡ NEXT ACTION CARD */}
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.02, y: -5 }}
              className="w-full lg:w-[380px] p-6 rounded-2xl border border-cyan-500/20 bg-gradient-to-br from-cyan-500/10 to-blue-500/10 backdrop-blur-md shadow-2xl transition-all duration-300"
            >
              <div className="flex items-center gap-2 text-cyan-400 text-sm font-bold mb-3 uppercase tracking-tighter">
                <Zap className="w-4 h-4 fill-cyan-400" />
                <span>NEXT STEP</span>
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">
                Fix {nextAction} 🔥
              </h2>
              <p className="text-slate-400 text-sm mb-4 leading-relaxed">
                Critical topic based on your {s.track} assessment.
              </p>
              <div className="flex gap-4 text-[10px] font-mono text-slate-500 mb-6 uppercase tracking-widest">
                <span>⏱ 45 MIN</span>
                <span>•</span>
                <span className="text-green-400 font-bold">⚡ +30 XP</span>
              </div>

              <motion.button
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.95 }}
                onClick={() => goToLearn(nextAction)}
                className="w-full bg-cyan-400 text-black py-3 rounded-xl font-bold hover:bg-cyan-300 transition-all flex items-center justify-center gap-2 group shadow-lg shadow-cyan-400/10"
              >
                Start Learning
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </motion.button>
            </motion.div>
          </div>

          {/* 📊 STATS GRID */}
          <motion.div variants={itemVariants} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Domain Proficiency", value: `${Math.round((s.correct_answers / s.total_questions) * 100)}%`, progress: (s.correct_answers / s.total_questions) * 100 },
              { label: "Current Standing", value: s.level, progress: s.level === 'Ready' ? 100 : s.level === 'Intermediate' ? 66 : 33 },
              { label: "Correct Answers", value: `${s.correct_answers}/${s.total_questions}`, progress: (s.correct_answers / s.total_questions) * 100 },
              { label: "AI Confidence", value: `${aiP?.confidence || 0}%`, progress: aiP?.confidence || 0 },
            ].map((card, i) => (
              <motion.div
                key={i}
                variants={itemVariants}
                whileHover={{ scale: 1.05, y: -5 }}
                className="p-5 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-sm hover:bg-white/[0.08] transition-all cursor-default shadow-lg"
              >
                <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">{card.label}</p>
                <h2 className="text-2xl font-bold mt-2 text-white">{card.value}</h2>

                <div className="w-full h-1 bg-slate-800 mt-4 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${card.progress}%` }}
                    transition={{ duration: 1, delay: 0.5 + i * 0.1 }}
                    className="h-full bg-cyan-400 rounded-full shadow-[0_0_8px_#00ffff]" 
                  />
                </div>
              </motion.div>
            ))}
          </motion.div>

          {/* 🧠 AI INSIGHT CARD */}
          <motion.div 
            variants={itemVariants}
            className="p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md relative overflow-hidden group shadow-lg"
          >
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
              <Brain className="w-12 h-12 text-cyan-400" />
            </div>
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-cyan-400" />
              <p className="text-cyan-400 text-sm font-bold uppercase tracking-widest">AI Insight</p>
            </div>
            <div className="text-slate-200 text-lg leading-relaxed h-[3rem]">
              <TypewriterText text={(() => {
                const wtLower = weakTopics.map(t => t.toLowerCase());
                if (wtLower.some(t => t.includes("sliding window") || t.includes("prefix sum"))) {
                  return "Improve Sliding Window and Prefix Sum to optimize your array solutions from O(N²) → O(N). Focus on edge-case handling.";
                }
                if (wtLower.some(t => t.includes("dp") || t.includes("dynamic programming") || t.includes("recursion"))) {
                  return "Master Dynamic Programming and recursion state-space trees to handle complex optimization problems. Visualize the state transitions.";
                }
                return "Consistent practice on Fundamentals is key. Focus on edge-case handling for a 20% score boost. Keep track of your progress.";
              })()} />
            </div>
          </motion.div>

          {/* 🚨 + 🎯 + 🏆 GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* 🚨 CRITICAL SKILL GAPS */}
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-red-400 flex items-center gap-2 px-1">
                <AlertCircle className="w-5 h-5" />
                Critical Skill Gaps
              </h3>

              <div className="max-h-[360px] overflow-y-auto space-y-3 pr-2 scrollbar-thin scrollbar-thumb-slate-800 scrollbar-track-transparent">
                {weakTopics.map((gap, i) => (
                  <motion.div
                    key={i}
                    variants={itemVariants}
                    whileHover={{ scale: 1.02, x: 5 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => goToLearn(gap)}
                    className="p-4 rounded-xl border border-red-500/30 bg-red-500/5 hover:bg-cyan-500/10 hover:border-cyan-400 transition-all cursor-pointer flex justify-between items-center group shadow-sm"
                  >
                    <div>
                      <p className="font-bold text-white group-hover:text-cyan-400 transition-colors">{gap}</p>
                      <span className="text-[10px] text-red-400 font-mono font-bold uppercase tracking-widest">High Priority</span>
                    </div>
                    <ArrowRight className="w-4 h-4 text-slate-600 group-hover:text-cyan-400 transition-all opacity-0 group-hover:opacity-100" />
                  </motion.div>
                ))}
              </div>
            </div>

            {/* 🎯 WEEKLY MASTERY */}
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.01 }}
              className="p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md flex flex-col justify-between shadow-lg"
            >
              <div>
                <div className="flex justify-between items-center mb-6">
                  <h3 className="text-xl font-bold text-white">Weekly Mastery</h3>
                  <TargetIcon className="w-5 h-5 text-cyan-400" />
                </div>

                <ul className="space-y-5">
                  {[
                    { text: "Complete 3 topics", done: completedTopicsCount >= 3 },
                    { text: "Solve 10 problems", done: totalCorrect >= 10 },
                    { text: "Score 80%+ in a test", done: overallReadiness >= 80 },
                  ].map((goal, i) => (
                    <li key={i} className="flex items-center gap-4">
                      <motion.div 
                        initial={false}
                        animate={goal.done ? { scale: [1, 1.2, 1] } : {}}
                        className={`w-5 h-5 rounded-md border ${goal.done ? 'bg-cyan-400 border-cyan-400 shadow-[0_0_8px_#00ffff]' : 'border-white/20'} flex items-center justify-center transition-all duration-300`}
                      >
                        {goal.done && <CheckCircle className="w-3.5 h-3.5 text-black" />}
                      </motion.div>
                      <span className={`text-sm font-medium ${goal.done ? 'text-slate-500 line-through' : 'text-slate-300'}`}>{goal.text}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-10">
                <div className="flex justify-between items-end mb-2">
                  <span className="text-[10px] text-slate-500 font-mono tracking-widest uppercase">Progress</span>
                  <span className="text-cyan-400 text-xs font-bold font-mono">{[completedTopicsCount >= 3, totalCorrect >= 10, overallReadiness >= 80].filter(Boolean).length}/3</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden border border-white/5">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${([completedTopicsCount >= 3, totalCorrect >= 10, overallReadiness >= 80].filter(Boolean).length / 3) * 100}%` }}
                    transition={{ duration: 1 }}
                    className="h-full bg-cyan-400 rounded-full shadow-[0_0_10px_#00ffff]" 
                  />
                </div>
              </div>
            </motion.div>

            {/* 🏆 ACHIEVEMENTS */}
            <motion.div 
              variants={itemVariants}
              whileHover={{ scale: 1.01 }}
              className="p-6 rounded-2xl border border-white/10 bg-white/5 backdrop-blur-md shadow-lg"
            >
              <div className="flex justify-between items-center mb-6">
                <h3 className="text-xl font-bold text-white">Achievements</h3>
                <Trophy className="w-5 h-5 text-yellow-400" />
              </div>

              <div className="space-y-4">
                <motion.div 
                  whileHover={{ scale: 1.05 }}
                  className={`p-4 border rounded-xl flex items-center gap-3 transition-all ${domainResults.length >= 2 ? 'border-yellow-400/30 bg-yellow-400/5' : 'border-white/5 bg-white/5 opacity-30 grayscale'}`}
                >
                  <div className="w-8 h-8 rounded bg-yellow-400/20 flex items-center justify-center">
                    <Star className="w-4 h-4 text-yellow-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">Fast Learner</div>
                    <div className="text-[10px] text-slate-500 font-mono tracking-tighter uppercase">2+ DOMAINS MASTERED</div>
                  </div>
                </motion.div>

                <motion.div 
                  whileHover={{ scale: 1.05 }}
                  className={`p-4 border rounded-xl flex items-center gap-3 transition-all ${totalCorrect >= 20 ? 'border-cyan-400/30 bg-cyan-400/5' : 'border-white/5 bg-white/5 opacity-30 grayscale'}`}
                >
                  <div className="w-8 h-8 rounded bg-cyan-400/20 flex items-center justify-center">
                    <Zap className="w-4 h-4 text-cyan-400" />
                  </div>
                  <div>
                    <div className="text-sm font-bold text-white">Code Warrior</div>
                    <div className="text-[10px] text-slate-500 font-mono tracking-tighter uppercase">20+ TASKS SOLVED</div>
                  </div>
                </motion.div>
              </div>
            </motion.div>

          </div>

          {/* 📚 OTHER TRACKS */}
          <motion.div 
            variants={itemVariants}
            className="pt-4"
          >
            <div className="flex items-center gap-2 mb-6">
              <Layers className="w-5 h-5 text-slate-500" />
              <h3 className="text-xl font-bold text-white">Continue Other Tracks</h3>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {domainResults.filter(r => r.id !== s.id).map((track, i) => (
                <motion.div
                  key={i}
                  variants={itemVariants}
                  whileHover={{ scale: 1.02, translateY: -4 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={() => setSelected(track)}
                  className="p-5 rounded-2xl border border-white/10 bg-white/5 hover:bg-white/[0.08] hover:border-cyan-500/30 cursor-pointer transition-all duration-300 shadow-lg group"
                >
                  <p className="text-xs font-mono text-slate-500 uppercase tracking-widest">{track.track.split(' ')[0]}</p>
                  <h3 className="text-lg font-bold text-white mt-1 group-hover:text-cyan-400 transition-colors">{track.level}</h3>
                  <div className="mt-4 flex justify-between items-center">
                    <span className="text-cyan-400 text-xs font-bold group-hover:underline">Continue →</span>
                    <span className="text-[10px] text-slate-600 font-mono">{track.correct_answers}/{track.total_questions}</span>
                  </div>
                </motion.div>
              ))}
            </div>
          </motion.div>

        </motion.div>
      </div>
    </div>
  );
};

export default StudentDashboard;
