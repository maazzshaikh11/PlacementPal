import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/lib/authContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BookOpen, Brain, CheckCircle, Clock, ExternalLink,
  GraduationCap, Lightbulb, Loader2, RefreshCw, Sparkles,
  Target, Zap, Code, Database, Server,
  ChevronDown, Lock, PlayCircle, FileText, AlertTriangle,
  TrendingUp, Star, X, ArrowLeft, ArrowRight, Send
} from 'lucide-react';
import Navbar from '@/components/Navbar';
import { supabase } from '@/integrations/supabase/client';
import { useToast } from '@/hooks/use-toast';
import { CyberButton } from '@/components/ui/CyberButton';
import confetti from 'canvas-confetti';

// ─── Interfaces ──────────────────────────────────────────────────────────────

interface CourseRecommendation {
  course: {
    id: string;
    title: string;
    platform: string;
    skill_covered: string;
    track: string;
    difficulty_level: string;
    is_free: boolean;
    rating: number | null;
    duration_hours: number | null;
    url: string;
    instructor: string | null;
    description: string | null;
    is_curated?: boolean;
  };
  addressesGap: string;
  reason: string;
  priority: number;
}

interface SkillGap { skill: string; gapType: string; priority: string; }

interface AssessmentData {
  id: string;
  track: string;
  level: string;
  gaps: string[];
  ai_prediction: any;
  correct_answers: number;
  total_questions: number;
  created_at: string;
}

type PanelView =
  | { type: 'welcome' }
  | { type: 'topic'; week: number; topic: string }
  | { type: 'assessment'; week: number }
  | { type: 'quiz'; week: number; topics: string[]; isWeekly: boolean };

// ─── Configuration ───────────────────────────────────────────────────────────

const TRACK_CONFIG: Record<string, { icon: React.ElementType; color: string; borderColor: string; bgColor: string }> = {
  'Programming & DSA': { icon: Code, color: 'text-primary', borderColor: 'border-primary/30', bgColor: 'bg-primary/10' },
  'Data Science & ML': { icon: Brain, color: 'text-accent', borderColor: 'border-accent/30', bgColor: 'bg-accent/10' },
  'Database Management & SQL': { icon: Database, color: 'text-secondary', borderColor: 'border-secondary/30', bgColor: 'bg-secondary/10' },
  'Backend / Web Dev': { icon: Server, color: 'text-tertiary', borderColor: 'border-tertiary/30', bgColor: 'bg-tertiary/10' },
};

const normalizeTopicName = (str: string) =>
  str.toLowerCase().replace(/[^a-z0-9]/g, "").trim();

// ─── Sub-components ──────────────────────────────────────────────────────────

const TopicItem = ({
  topic, isActive, isLocked, isCompleted, onClick,
}: {
  topic: any; isActive: boolean; isLocked: boolean; isCompleted: boolean; onClick: () => void;
}) => (
  <div
    onClick={!isLocked ? onClick : undefined}
    className={`p-3 rounded-xl cursor-pointer transition-all duration-300 border backdrop-blur-md transform
      ${isLocked 
        ? "opacity-40 blur-[1px] pointer-events-none border-white/5" 
        : isCompleted
          ? "bg-green-500/10 border-green-400"
          : "bg-white/5 border-white/10 hover:bg-white/10 hover:scale-[1.01]"
      }
    `}
  >
    <div className="flex justify-between items-center">
      <span className={`text-xs font-medium ${isCompleted ? 'text-green-400' : 'text-white'}`}>{topic}</span>
      {isCompleted && (
        <span className="text-green-400 text-[10px]">✔</span>
      )}
    </div>
  </div>
);

const AssessmentItem = ({
  weekNum, isActive, isLocked, onClick,
}: {
  weekNum: number; isActive: boolean; isLocked: boolean; onClick: () => void;
}) => (
  <button
    onClick={!isLocked ? onClick : undefined}
    disabled={isLocked}
    className={`w-full text-left flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-mono transition-all duration-200 ${isLocked
        ? 'opacity-40 cursor-not-allowed text-muted-foreground'
        : isActive
          ? 'bg-accent/10 text-accent border border-accent/30'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted'
      }`}
  >
    <Zap className="w-3 h-3 shrink-0" />
    <span className="flex-1">Week {weekNum} Assessment</span>
  </button>
);

const WeekAccordion = ({
  step, isExpanded, isLocked, isCompleted, completedWeekNums,
  activePanelView, onToggle, onTopicClick, onAssessmentClick, completedTopics,
}: {
  step: any; isExpanded: boolean; isLocked: boolean; isCompleted: boolean;
  completedWeekNums: number[];
  activePanelView: PanelView;
  onToggle: () => void;
  onTopicClick: (topic: string) => void;
  onAssessmentClick: () => void;
  completedTopics: string[];
}) => {
  const activeWeek = activePanelView.type !== 'welcome' ? (activePanelView as any).week : null;
  const isActiveWeek = activeWeek === step.week;

  return (
    <div className={`rounded-lg border transition-all duration-200 ${isLocked
        ? 'border-border/40 bg-card/20'
        : isActiveWeek
          ? 'border-primary/40 bg-primary/5'
          : 'border-border bg-card hover:border-primary/20'
      }`}>
      <button
        onClick={!isLocked ? onToggle : undefined}
        disabled={isLocked}
        className={`w-full flex items-center justify-between px-4 py-3 ${isLocked ? 'cursor-not-allowed' : 'cursor-pointer'}`}
      >
        <div className="flex items-center gap-2.5">
          <div className={`w-6 h-6 rounded-lg flex items-center justify-center text-[10px] font-bold shrink-0 font-mono ${isLocked ? 'bg-muted text-muted-foreground' : isCompleted ? 'bg-success/20 text-success' : 'bg-primary/20 text-primary'
            }`}>
            {isLocked ? <Lock className="w-2.5 h-2.5" /> : isCompleted ? <CheckCircle className="w-3 h-3" /> : step.week}
          </div>
          <div className="text-left">
            <p className={`text-[11px] font-semibold leading-tight font-display ${isLocked ? 'text-muted-foreground' : 'text-foreground'
              }`}>
              Week {step.week}
            </p>
            <p className={`text-[9px] leading-tight mt-0.5 font-mono ${isLocked ? 'text-muted-foreground/50' : 'text-muted-foreground'
              }`}>
              {step.title}
            </p>
          </div>
        </div>
        {!isLocked && (
          <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
        )}
      </button>

      <AnimatePresence>
        {isExpanded && !isLocked && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-3 pb-3 space-y-2">
              {/* Progress Bar (Week Level) */}
              {(() => {
                const completedCount = step.topics.filter((t: string) =>
                  completedTopics.some(ct => normalizeTopicName(ct) === normalizeTopicName(t))
                ).length;
                const total = step.topics.length;
                const progress = total > 0 ? (completedCount / total) * 100 : 0;

                return (
                  <div className="mb-3 px-1">
                    <div className="flex justify-between text-xs text-gray-400 mb-1">
                      <div className="flex items-center gap-1">
                        <span>Progress</span>
                        <span className="text-[9px] text-cyan-400/80 font-mono">
                          ({Math.round(progress)}%)
                        </span>
                      </div>
                      <span>
                        {completedCount} / {total}
                      </span>
                    </div>
                    <div className="w-full bg-gray-700 rounded-full h-2 overflow-hidden">
                      <div
                        className="bg-cyan-400 h-2 rounded-full transition-all duration-700 ease-out"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                );
              })()}

              {(step.topics || []).map((topic: string) => {
                const isTopicActive = activePanelView.type === 'topic'
                  && (activePanelView as any).week === step.week
                  && (activePanelView as any).topic === topic;
                return (
                  <TopicItem
                    key={topic}
                    topic={topic}
                    isActive={isTopicActive}
                    isLocked={false}
                    isCompleted={completedTopics.some(ct => normalizeTopicName(ct) === normalizeTopicName(topic))}
                    onClick={() => onTopicClick(topic)}
                  />
                );
              })}
              <AssessmentItem
                weekNum={step.week}
                isActive={activePanelView.type === 'assessment' && (activePanelView as any).week === step.week}
                isLocked={false}
                onClick={onAssessmentClick}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ResourceCard = ({
  title, url, type, platform,
}: {
  title: string; url: string; type: 'Video' | 'Article' | 'Practice' | string; platform: string;
}) => {
  const Icon = type === 'Video' ? PlayCircle : type === 'Practice' ? Code : FileText;
  const colorClass = type === 'Video' ? 'text-red-400' : type === 'Practice' ? 'text-amber-400' : 'text-blue-400';
  const bgClass = type === 'Video' ? 'bg-red-500/10' : type === 'Practice' ? 'bg-amber-500/10' : 'bg-blue-500/10';
  const hoverBorderClass = type === 'Video' ? 'hover:border-red-500/50' : type === 'Practice' ? 'hover:border-amber-500/50' : 'hover:border-blue-500/50';

  return (
    <motion.a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      whileHover={{ scale: 1.02, translateY: -2 }}
      whileTap={{ scale: 0.98 }}
      className={`group flex items-center gap-4 p-4 rounded-xl bg-white/5 border border-white/10 ${hoverBorderClass} transition-all duration-300 backdrop-blur-sm shadow-lg hover:shadow-cyan-500/5`}
    >
      <div className={`w-12 h-12 rounded-xl ${bgClass} flex items-center justify-center shrink-0 transition-transform group-hover:scale-110`}>
        <Icon className={`w-6 h-6 ${colorClass}`} />
      </div>
      <div className="flex-1 min-w-0">
        <h4 className="font-semibold text-white truncate group-hover:text-primary transition-colors">{title}</h4>
        <div className="flex items-center gap-2 mt-1">
          <span className="text-[10px] font-mono text-slate-500 uppercase tracking-wider">{platform}</span>
          <span className="text-slate-700">•</span>
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tight">
            {type === 'Video' ? 'Watch' : type === 'Practice' ? 'Solve' : 'Read'}
          </span>
        </div>
      </div>
      <ExternalLink className="w-4 h-4 text-slate-600 group-hover:text-white transition-colors" />
    </motion.a>
  );
};

// ─── Content Panel Components ─────────────────────────────────────────────────

const WelcomePanel = () => (
  <div className="h-full flex items-center justify-center p-8 bg-transparent">
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="text-center max-w-lg"
    >
      <div className="w-20 h-20 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center mx-auto mb-8 shadow-sm">
        <GraduationCap className="w-10 h-10 text-primary" />
      </div>
      <h2 className="font-display text-3xl md:text-5xl font-bold text-white mb-4 tracking-tight">
        Your Personalized Roadmap
      </h2>
      <p className="text-slate-300 text-lg md:text-xl mb-6 font-medium">
        Building your future, step by step.
      </p>
      <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/5 border border-white/10 text-xs text-slate-400 font-mono">
        <Sparkles className="w-3.5 h-3.5 text-primary" />
        Select a week from the sidebar to begin
      </div>
    </motion.div>
  </div>
);

const TopicPanel = ({
  topic, week, weekStep, onStartQuiz, topicResources, completedTopics, onMarkComplete, isMarkingComplete, isCelebratingComplete,
}: {
  topic: string;
  week: number;
  weekStep: any;
  onStartQuiz: () => void;
  topicResources?: any;
  completedTopics: string[];
  onMarkComplete: (topic: string) => void;
  isMarkingComplete: boolean;
  isCelebratingComplete: boolean;
}) => {

  // JSON resources from topicResources
  const jsonVideos = (topicResources?.videos || []).slice(0, 3);
  const jsonArticles = (topicResources?.articles || []).slice(0, 3);
  const jsonProblems = (topicResources?.problems || []).slice(0, 3);

  const recommendedResources = [
    ...jsonVideos.map((item: any) => ({ ...item, type: 'Video' })),
    ...jsonProblems.map((item: any) => ({ ...item, type: 'Practice' })),
    ...jsonArticles.map((item: any) => ({ ...item, type: 'Article' })),
  ].slice(0, 5);

  const isCompleted = completedTopics.some(ct => normalizeTopicName(ct) === normalizeTopicName(topic));

  return (
    <motion.div
      key={`${week}-${topic}`}
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      transition={{ duration: 0.25 }}
      className={`relative h-full overflow-y-auto p-8 ${isCompleted ? 'bg-emerald-500/5' : 'bg-transparent'}`}
    >
      {/* Topic Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-100 border border-slate-200 mb-4">
          <span className="text-xs font-mono text-slate-400">WEEK_{week}</span>
          <span className="text-slate-600">·</span>
          <span className="text-xs font-mono text-slate-400">{weekStep?.title || 'Learning Module'}</span>
          {isCompleted && (
            <>
              <span className="text-slate-300">·</span>
              <span className="text-xs font-mono text-emerald-600 font-bold">✓ COMPLETED</span>
            </>
          )}
        </div>
        <h2 className={`font-display text-3xl font-bold mb-2 ${isCompleted ? 'text-emerald-400' : 'text-white'}`}>{topic}</h2>
        <p className={`text-sm ${isCompleted ? 'text-emerald-300/70' : 'text-slate-400'}`}>{weekStep?.goal || 'Master this topic to progress to the next week.'}</p>
      </div>

      <AnimatePresence>
        {isCelebratingComplete && (
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            transition={{ duration: 0.45, ease: 'easeOut' }}
            className="relative mb-8 rounded-xl border border-emerald-200 bg-gradient-to-r from-emerald-50 to-teal-50 p-4 overflow-hidden"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-full bg-emerald-100 flex items-center justify-center">
                <CheckCircle className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-emerald-800">Nice work! Topic completed.</p>
                <p className="text-xs text-emerald-700/80">You are making steady progress.</p>
              </div>
            </div>

            {[0, 1, 2, 3, 4].map((i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 8, x: 0, scale: 0.4 }}
                animate={{ opacity: [0, 1, 0], y: -26, x: (i - 2) * 14, scale: [0.4, 1, 0.7] }}
                transition={{ duration: 0.95, delay: i * 0.06 }}
                className="absolute top-4 right-7"
              >
                <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="space-y-10">
        {/* JSON VIDEOS */}
        {jsonVideos.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <PlayCircle className="w-4 h-4 text-red-500" />
              Learning Videos
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {jsonVideos.map((v: any, i: number) => (
                <ResourceCard
                  key={i}
                  title={v.title}
                  url={v.url}
                  type="Video"
                  platform="YouTube"
                />
              ))}
            </div>
          </div>
        )}

        {/* JSON ARTICLES */}
        {jsonArticles.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4 text-blue-500" />
              Technical Articles
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {jsonArticles.map((a: any, i: number) => (
                <ResourceCard
                  key={i}
                  title={a.title}
                  url={a.url}
                  type="Article"
                  platform="Article"
                />
              ))}
            </div>
          </div>
        )}

        {/* JSON PROBLEMS */}
        {jsonProblems.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Code className="w-4 h-4 text-amber-500" />
              Practice Problems
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {jsonProblems.map((p: any, i: number) => (
                <ResourceCard
                  key={i}
                  title={p.title}
                  url={p.url}
                  type="Practice"
                  platform="LeetCode"
                />
              ))}
            </div>
          </div>
        )}

        {recommendedResources.length > 0 && (
          <div>
            <h3 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
              <Star className="w-4 h-4 text-primary" />
              Handpicked for you
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {recommendedResources.map((res: any, i: number) => (
                <ResourceCard
                  key={i}
                  title={res.title}
                  url={res.url}
                  type={res.type}
                  platform={res.type === 'Video' ? 'YouTube' : res.type === 'Practice' ? 'LeetCode' : 'Article'}
                />
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick Action */}
      <div className="pt-8 mt-12 border-t border-white/5 flex flex-col sm:flex-row items-center justify-center gap-4">
        <button
          onClick={() => onMarkComplete(topic)}
          disabled={isCompleted || isMarkingComplete}
          className={`px-8 py-3 rounded-lg font-semibold transition-all duration-300 hover:scale-105 shadow-xl min-w-[180px]
            ${isCompleted
              ? "bg-green-500 text-white shadow-green-500/20"
              : "bg-cyan-500 hover:bg-cyan-400 text-black shadow-cyan-500/20"
            }`}
        >
          <div className="flex items-center justify-center gap-2">
            {isMarkingComplete ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : isCompleted ? (
              <CheckCircle className="w-4 h-4" />
            ) : (
              <Target className="w-4 h-4" />
            )}
            {isCompleted ? "✔ Completed" : "Mark Complete"}
          </div>
        </button>

        <button
          onClick={onStartQuiz}
          className="px-6 py-3 rounded-lg border border-white/10 text-sm font-medium text-slate-400 hover:text-white hover:bg-white/5 transition-all"
        >
          ⚡ Test your knowledge
        </button>
      </div>
    </motion.div>
  );
};

const AssessmentPanel = ({
  week, weekStep, track, onStartQuiz,
}: {
  week: number; weekStep: any; track: string; onStartQuiz: () => void;
}) => (
  <motion.div
    key={`assessment-${week}`}
    initial={{ opacity: 0, x: 20 }}
    animate={{ opacity: 1, x: 0 }}
    exit={{ opacity: 0, x: -20 }}
    transition={{ duration: 0.25 }}
    className="h-full flex flex-col items-center justify-center p-8 text-center bg-transparent"
  >
    <div className="w-20 h-20 rounded-xl bg-accent/5 border border-accent/20 flex items-center justify-center mb-6">
      <FileText className="w-10 h-10 text-accent" />
    </div>
    <h2 className="font-display text-2xl font-bold text-white mb-2">Week {week} Assessment</h2>
    <p className="text-slate-300 text-sm mb-2 max-w-sm">
      {weekStep?.goal || 'Test your knowledge from this week\'s topics.'}
    </p>
    <p className="text-xs text-slate-400 mb-8">
      Topics covered: {(weekStep?.topics || []).join(', ')}
    </p>
    <CyberButton
      variant="primary"
      onClick={onStartQuiz}
    >
      <Zap className="w-4 h-4 mr-2" />
      Start Week {week} Assessment
    </CyberButton>
  </motion.div>
);

// ─── Inline Quiz Component ───────────────────────────────────────────────────

const InlineQuiz = ({
  topics, week, isWeekly, track, onCancel, onComplete
}: {
  topics: string[]; week: number; isWeekly: boolean; track: string; onCancel: () => void; onComplete: (score: number) => void;
}) => {
  const [questions, setQuestions] = useState<any[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, any>>({});
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [results, setResults] = useState<any>(null);

  const getOptionLabel = (option: any): string => {
    if (option == null) return '';
    if (typeof option === 'string') return option;
    if (typeof option === 'object') {
      return option.text ?? option.label ?? option.value ?? option.key ?? '';
    }
    return String(option);
  };

  const getOptionValue = (option: any, index: number) => {
    if (option && typeof option === 'object' && option.key != null) {
      return String(option.key);
    }
    return index;
  };

  const isOptionSelected = (selectedAnswer: any, option: any, index: number) => {
    const optionValue = getOptionValue(option, index);
    return (
      selectedAnswer === optionValue ||
      (typeof selectedAnswer === 'number' && selectedAnswer === index) ||
      String(selectedAnswer) === String(optionValue)
    );
  };

  const resolveAnswerLabel = (question: any, answer: any) => {
    if (!Array.isArray(question?.options)) return answer || 'No Answer';

    const options = question.options;

    if (typeof answer === 'number') {
      return getOptionLabel(options[answer]) || 'No Answer';
    }

    const byKey = options.find((opt: any, idx: number) =>
      String(getOptionValue(opt, idx)).toLowerCase() === String(answer).toLowerCase()
    );
    if (byKey) return getOptionLabel(byKey) || 'No Answer';

    if (typeof answer === 'string' && answer.length === 1) {
      const idx = answer.toUpperCase().charCodeAt(0) - 65;
      if (idx >= 0 && idx < options.length) {
        return getOptionLabel(options[idx]) || 'No Answer';
      }
    }

    return 'No Answer';
  };

  useEffect(() => {
    const fetchQuestions = async () => {
      try {
        const res = await fetch('http://localhost:3005/assessment/generate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ 
            track, 
            mode: isWeekly ? 'weekly' : 'full',
            week,
            topics 
          })
        });
        const data = await res.json();
        if (data.success) setQuestions(data.questions);
      } catch (err) {
        console.error("Quiz Fetch Error:", err);
      } finally {
        setIsLoading(true);
        // Small artificial delay for "AI Generation" feel
        setTimeout(() => setIsLoading(false), 1500);
      }
    };
    fetchQuestions();
  }, [topics, track]);

  const handleSubmit = async () => {
    setIsSubmitting(true);
    try {
      const responses = questions.map((q, i) => ({
        questionNumber: i + 1,
        answer: answers[i] || ""
      }));

      const res = await fetch('http://localhost:3005/assessment/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ track, questions, responses })
      });
      const data = await res.json();
      if (data.success) {
        setResults(data);
        onComplete(data.correctCount);
      }
    } catch (err) {
      console.error("Quiz Submit Error:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="h-full flex flex-col items-center justify-center p-8 text-center">
        <Loader2 className="w-12 h-12 text-primary animate-spin mb-4" />
        <h3 className="text-xl font-bold font-display text-white">Generating Quiz Questions</h3>
        <p className="text-slate-400 text-sm mt-2 font-mono">Customizing questions for: {topics.join(', ')}</p>
      </div>
    );
  }

  if (results) {
    const scorePercent = Math.round((results.correctCount / questions.length) * 100);
    const isPassed = scorePercent >= 70;

    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="h-full overflow-y-auto p-8">
        <div className="text-center mb-8">
          <div className={`w-16 h-16 rounded-full mx-auto mb-4 flex items-center justify-center border-2 ${
            isPassed ? 'bg-emerald-50 border-emerald-500 text-emerald-600' : 'bg-amber-50 border-amber-500 text-amber-600'
          }`}>
            {isPassed ? <CheckCircle className="w-8 h-8" /> : <TrendingUp className="w-8 h-8" />}
          </div>
          <h2 className="text-2xl font-bold text-white">{isPassed ? 'Topic Mastered!' : 'Keep Practicing!'}</h2>
          <p className="text-slate-400 text-sm mt-1">Score: {results.correctCount} / {questions.length} ({scorePercent}%)</p>
        </div>

        <div className="space-y-4 mb-8">
          {results.results.map((res: any, i: number) => {
            const q = questions[i];
            const userAns = answers[i];
            const isMcq = q.type === 'mcq';
            
            return (
              <div key={i} className={`p-4 rounded-lg border ${res.isCorrect ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-red-500/10 border-red-500/20'}`}>
                <div className="flex items-center justify-between mb-2">
                   <p className={`text-[10px] font-bold font-mono uppercase tracking-wider ${res.isCorrect ? 'text-emerald-400' : 'text-red-400'}`}>
                    Question {i + 1}: {res.isCorrect ? 'Correct' : 'Incorrect'}
                  </p>
                  <span className={`text-[10px] font-mono px-2 py-0.5 rounded-full ${res.isCorrect ? 'bg-emerald-500/20 text-emerald-400' : 'bg-red-500/20 text-red-400'}`}>
                    {q.difficulty}
                  </span>
                </div>
                
                <p className="text-sm font-medium text-white mb-3">{q.question}</p>
                
                <div className="grid grid-cols-2 gap-4 mb-3">
                  <div className="p-2 rounded bg-white/5 border border-white/10">
                    <p className="text-[9px] uppercase font-bold text-slate-500 mb-1">Your Answer</p>
                    <p className={`text-xs ${res.isCorrect ? 'text-emerald-400' : 'text-red-400'} font-medium`}>
                      {isMcq ? resolveAnswerLabel(q, userAns) : (userAns || 'No Answer')}
                    </p>
                  </div>
                  <div className="p-2 rounded bg-white/5 border border-white/10">
                    <p className="text-[9px] uppercase font-bold text-slate-500 mb-1">Correct Answer</p>
                    <p className="text-xs text-emerald-400 font-medium">
                      {isMcq ? resolveAnswerLabel(q, res.correctAnswer) : res.correctAnswer}
                    </p>
                  </div>
                </div>

                <div className="text-[11px] text-slate-300 italic bg-white/5 p-3 rounded-lg border border-white/10 shadow-sm">
                  <div className="flex items-start gap-2">
                    <Lightbulb className="w-3 h-3 text-amber-500 mt-0.5 shrink-0" />
                    <p><span className="font-bold text-white not-italic">Explanation:</span> {res.explanation}</p>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex justify-center">
          <CyberButton variant="primary" onClick={onCancel}>
            Back to Learning Resources
          </CyberButton>
        </div>
      </motion.div>
    );
  }

  const q = questions[currentIdx];

  return (
    <div className="h-full flex flex-col overflow-hidden bg-slate-950">
      <div className="flex-shrink-0 px-8 py-4 border-b border-white/5 bg-black/40 backdrop-blur-md flex items-center justify-between z-10 relative">
        <div>
          <h3 className="text-sm font-bold text-white">Topic Quiz: {topics[0]}</h3>
          <p className="text-[10px] text-slate-500 font-mono">Question {currentIdx + 1} of {questions.length}</p>
        </div>
        <button onClick={onCancel} className="p-2 rounded-full hover:bg-slate-100 transition-colors">
          <X className="w-4 h-4 text-slate-400" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-12">
        <div className="max-w-4xl mx-auto">
          <motion.div key={currentIdx} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
            <div className="flex items-start gap-6">
               <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center shrink-0 text-primary font-bold text-sm border border-primary/20 shadow-sm">
                Q{currentIdx + 1}
               </div>
               <div className="space-y-6 flex-1">
                 <h4 className="text-2xl font-bold text-white leading-tight">{q.question}</h4>
                 {q.code && (
                   <div className="bg-[#1e1e1e] rounded-lg p-4 font-mono text-sm text-slate-300 overflow-x-auto">
                     <div className="mb-2 text-[10px] uppercase tracking-wider text-slate-400">
                       Language: {q.language || 'plaintext'}
                     </div>
                     <pre><code>{q.code}</code></pre>
                   </div>
                 )}
               </div>
            </div>

            <div className="grid gap-4 pl-16">
              {q.type === 'mcq' ? (
                (Array.isArray(q.options) ? q.options : []).map((option: any, i: number) => (
                  <button
                    key={i}
                    onClick={() => setAnswers(prev => ({ ...prev, [currentIdx]: getOptionValue(option, i) }))}
                    className={`w-full text-left p-4 rounded-xl border transition-all ${
                      isOptionSelected(answers[currentIdx], option, i)
                      ? 'bg-primary/10 border-primary text-primary shadow-sm' 
                      : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300'
                    }`}
                  >
                    <div className="flex gap-4 items-center">
                      <span className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold border transition-colors ${
                         isOptionSelected(answers[currentIdx], option, i) ? 'bg-primary text-white border-primary' : 'bg-white/5 text-slate-400 border-white/10'
                      }`}>
                        {option && typeof option === 'object' && option.key ? String(option.key).toUpperCase() : String.fromCharCode(65 + i)}
                      </span>
                      <span className="text-base font-medium">{getOptionLabel(option)}</span>
                    </div>
                  </button>
                ))
              ) : (
                <div className="space-y-2">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Your Answer:</p>
                  <textarea
                    value={answers[currentIdx] || ""}
                    onChange={(e) => setAnswers(prev => ({ ...prev, [currentIdx]: e.target.value }))}
                    placeholder="Type your explanation or answer here..."
                    className="w-full h-56 p-6 rounded-xl border-2 border-white/10 bg-white/5 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none text-base transition-all shadow-inner text-white leading-relaxed"
                  />
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </div>

      <div className="flex-shrink-0 px-8 py-4 border-t border-white/5 bg-black/40 flex items-center justify-between">
        <button
          disabled={currentIdx === 0}
          onClick={() => setCurrentIdx(prev => prev - 1)}
          className="text-xs font-bold text-slate-500 hover:text-slate-900 disabled:opacity-30 flex items-center gap-1"
        >
          <ArrowLeft className="w-3 h-3" /> Previous
        </button>
        
        {currentIdx === questions.length - 1 ? (
          <CyberButton
            variant="primary"
            onClick={handleSubmit}
            disabled={isSubmitting || answers[currentIdx] === undefined}
          >
            {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Send className="w-4 h-4 mr-2" />}
            Submit Quiz
          </CyberButton>
        ) : (
          <CyberButton
            variant="primary"
            onClick={() => setCurrentIdx(prev => prev + 1)}
            disabled={answers[currentIdx] === undefined}
          >
            Next Question
            <ArrowRight className="w-4 h-4 ml-2" />
          </CyberButton>
        )}
      </div>
    </div>
  );
};

// ─── Main Component ───────────────────────────────────────────────────────────

const LearningPath = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { username, isLoggedIn } = useAuth();
  const { toast } = useToast();

  const [allAssessments, setAllAssessments] = useState<AssessmentData[]>([]);
  const [activeDomain, setActiveDomain] = useState<string | null>(location.state?.domain ?? null);

  const [assessmentData, setAssessmentData] = useState<AssessmentData | null>(null);
  const [recommendations, setRecommendations] = useState<CourseRecommendation[]>([]);
  const [allCourses, setAllCourses] = useState<any[]>([]);
  const [studyTips, setStudyTips] = useState<string[]>([]);
  const [completedCourses, setCompletedCourses] = useState<Set<string>>(new Set());
  const [savedDomains, setSavedDomains] = useState<Set<string>>(new Set());
  const [completedWeeks, setCompletedWeeks] = useState<number[]>([]);

  const [isLoadingDomains, setIsLoadingDomains] = useState(true);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isGeneratingRoadmap, setIsGeneratingRoadmap] = useState(false);
  const [isMarkingComplete, setIsMarkingComplete] = useState(false);
  const [celebratingTopic, setCelebratingTopic] = useState<string | null>(null);

  // New sidebar/panel UI state
  const [expandedWeeks, setExpandedWeeks] = useState<Set<number>>(new Set([1]));
  const [panelView, setPanelView] = useState<PanelView>({ type: 'welcome' });
  const [completedTopics, setCompletedTopics] = useState<string[]>([]);
  const [selectedTopic, setSelectedTopic] = useState<any>(null);
  const [topicResources, setTopicResources] = useState<any>(null);
  const [roadmapTopicMap, setRoadmapTopicMap] = useState<Record<string, any>>({});
  const [roadmapWeeklyPlan, setRoadmapWeeklyPlan] = useState<any[]>([]);

  const skillGaps: SkillGap[] =
    assessmentData?.ai_prediction?.skillGaps ||
    (assessmentData?.gaps || []).map((g: string) => ({ skill: g, gapType: 'Conceptual', priority: 'High' }));

  const weeklyPlan: any[] = roadmapWeeklyPlan.length > 0
    ? roadmapWeeklyPlan
    : (assessmentData?.ai_prediction?.weeklyPlan || []);

  // ── Data loading (unchanged backend logic) ────────────────────────────────

  useEffect(() => {
    if (!isLoggedIn) { navigate('/'); return; }
    loadAllDomains();
  }, [username, isLoggedIn]);

  useEffect(() => {
    if (username && isLoggedIn) {
      const user = supabase.auth.getUser();
      user.then(u => {
        if (u.data.user?.id) {
          loadCompletedTopics(u.data.user.id);
        }
      });
    }
  }, [username, isLoggedIn]);

  const loadCompletedTopics = async (userId: string) => {
    try {
      const res = await fetch(`http://localhost:3005/api/progress/${userId}`);
      const data = await res.json();
      if (data.success) {
        setCompletedTopics(data.completedTopics || []);
      }
    } catch (err) {
      console.error("Failed to load completed topics:", err);
    }
  };

  const markTopicComplete = async (topicName: string) => {
    try {
      if (isMarkingComplete) return; // Prevent spam
      
      setIsMarkingComplete(true);
      const user = await supabase.auth.getUser();
      if (!user.data.user?.id) {
        setIsMarkingComplete(false);
        return;
      }

      if (completedTopics.some(t => normalizeTopicName(t) === normalizeTopicName(topicName))) return;

      const res = await fetch('http://localhost:3005/api/progress/complete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: user.data.user.id,
          topic: topicName,
          completed: true,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setCompletedTopics(prev => 
          prev.includes(topicName) ? prev : [...prev, topicName]
        );
        setCelebratingTopic(topicName);

        // 🎉 CONFETTI
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 }
        });

        setTimeout(() => {
          setCelebratingTopic((current) => (current === topicName ? null : current));
        }, 1600);
        toast({
          title: 'Topic Completed! 🎉',
          description: `${topicName} marked as complete`,
        });
      }
    } catch (err) {
      console.error("Failed to mark topic complete:", err);
      toast({
        title: 'Error',
        description: 'Failed to mark topic complete',
        variant: 'destructive',
      });
    } finally {
      setIsMarkingComplete(false);
    }
  };

  const loadAllDomains = async () => {
    setIsLoadingDomains(true);
    try {
      const [assessmentRes, pathRes, courseRes] = await Promise.all([
        supabase.from('assessment_results').select('*').eq('student_username', username).order('created_at', { ascending: false }),
        supabase.from('learning_paths').select('course_id, skill_gap').eq('student_username', username).not('course_id', 'is', null),
        supabase.from('courses').select('id, track'),
      ]);

      if (assessmentRes.error) throw assessmentRes.error;

      const seen = new Set<string>();
      const deduped: AssessmentData[] = [];
      for (const row of (assessmentRes.data || [])) {
        if (!seen.has(row.track)) {
          seen.add(row.track);
          deduped.push({ ...row, gaps: Array.isArray(row.gaps) ? (row.gaps as unknown as string[]) : [] });
        }
      }
      setAllAssessments(deduped);

      const courseTrackMap = new Map((courseRes.data || []).map(c => [c.id, c.track]));
      const saved = new Set<string>();
      for (const p of (pathRes.data || [])) {
        const track = courseTrackMap.get(p.course_id ?? '');
        if (track) saved.add(track);
      }
      setSavedDomains(saved);

      const target = location.state?.domain || (deduped[0]?.track ?? null);
      setActiveDomain(target);

      if (target) {
        const current = deduped.find(a => a.track === target);
        if (current) {
          setAssessmentData(current);
          setCompletedWeeks(current.ai_prediction?.completedWeeks || []);
        }
      }
    } catch (err: any) {
      toast({ title: 'Error', description: 'Failed to load assessments', variant: 'destructive' });
    } finally {
      setIsLoadingDomains(false);
    }
  };

  useEffect(() => {
    if (!activeDomain || allAssessments.length === 0) return;
    const assessment = allAssessments.find(a => a.track === activeDomain);
    if (!assessment) return;

    setAssessmentData(assessment);
    setRecommendations([]);
    setStudyTips([]);
    setCompletedWeeks(assessment.ai_prediction?.completedWeeks || []);
    
    // Only reset panel if no focusTopic is provided
    if (!location.state?.focusTopic) {
      setPanelView({ type: 'welcome' });
    }
    
    setExpandedWeeks(new Set([1]));
    setRoadmapWeeklyPlan([]);
    setRoadmapTopicMap({});
    setSelectedTopic(null);
    setTopicResources(null);
    setCelebratingTopic(null);
    loadLearningPath(assessment);
    generateMissingRoadmap(assessment);
  }, [activeDomain, allAssessments]);

  // NEW: Handle focusTopic deep-linking
  useEffect(() => {
    if (location.state?.focusTopic && roadmapWeeklyPlan.length > 0 && Object.keys(roadmapTopicMap).length > 0) {
      const topicName = location.state.focusTopic;
      
      // Find which week this topic belongs to
      const weekStep = roadmapWeeklyPlan.find(s => 
        s.topics.some((t: string) => normalizeTopicName(t) === normalizeTopicName(topicName))
      );

      if (weekStep) {
        const topicObj = roadmapTopicMap[topicName] || null;
        setSelectedTopic(topicObj);
        setTopicResources(topicObj);
        setPanelView({ type: 'topic', week: weekStep.week, topic: topicName });
        setExpandedWeeks(prev => new Set([...prev, weekStep.week]));
        
        // Clear state to avoid re-triggering on manual navigation
        window.history.replaceState({}, document.title);
      }
    }
  }, [location.state?.focusTopic, roadmapWeeklyPlan, roadmapTopicMap]);

  const generateMissingRoadmap = async (assessment: AssessmentData) => {
    setIsGeneratingRoadmap(true);
    try {
      const weakTopics = Array.isArray(assessment.gaps)
        ? [...new Set(assessment.gaps.filter(Boolean))]
        : [];

      if (weakTopics.length === 0) {
        setRoadmapWeeklyPlan([]);
        setRoadmapTopicMap({});
        return;
      }

      const res = await fetch('http://localhost:3005/api/roadmap', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          weakTopics,
        }),
      });

      if (!res.ok) {
        console.error('❌ [Frontend] Roadmap fetch failed:', res.status, res.statusText);
        return;
      }

      const data = await res.json();
      if (!data.success || !data.roadmap) {
        console.error('❌ [Frontend] Invalid roadmap response:', data);
        return;
      }

      const topicMap: Record<string, any> = {};
      const generatedWeeks = Object.entries(data.roadmap)
        .map(([weekLabel, topics]: [string, any]) => {
          const weekMatch = weekLabel.match(/\d+/);
          const weekNumber = weekMatch ? Number(weekMatch[0]) : 1;
          const topicList = Array.isArray(topics) ? topics : [];

          topicList.forEach((topicObj: any) => {
            if (topicObj?.name) {
              topicMap[topicObj.name] = topicObj;
            }
          });

          return {
            week: weekNumber,
            title: `Focus Areas - Week ${weekNumber}`,
            goal: 'Strengthen weak areas from your assessment.',
            topics: topicList.map((topicObj: any) => topicObj?.name).filter(Boolean),
          };
        })
        .sort((a, b) => a.week - b.week);

      setRoadmapTopicMap(topicMap);
      setRoadmapWeeklyPlan(generatedWeeks);
    } catch (err) {
      console.error('❌ Roadmap generation error:', err);
    } finally {
      setIsGeneratingRoadmap(false);
    }
  };

  const loadLearningPath = async (assessment: AssessmentData, forceRegenerate = false) => {
    try {
      const [completedRes, savedPathsRes, allCoursesRes] = await Promise.all([
        supabase.from('learning_paths').select('course_id, is_completed').eq('student_username', username).eq('is_completed', true),
        supabase.from('learning_paths').select('course_id, skill_gap').eq('student_username', username).not('course_id', 'is', null),
        supabase.from('courses').select('*'),
      ]);

      if (completedRes.data) {
        setCompletedCourses(new Set(completedRes.data.map(p => p.course_id).filter(Boolean) as string[]));
      }

      const courseMap = new Map((allCoursesRes.data || []).map(c => [c.id, c]));
      setAllCourses(allCoursesRes.data || []);
      const savedForDomain = (savedPathsRes.data || []).filter(p => {
        const course = courseMap.get(p.course_id ?? '');
        return course?.track === assessment.track;
      });

      if (!forceRegenerate && savedForDomain.length > 0) {
        const recs: CourseRecommendation[] = savedForDomain
          .map((p, i) => {
            const course = courseMap.get(p.course_id ?? '');
            if (!course) return null;
            return { course, addressesGap: p.skill_gap || 'General', reason: '', priority: i + 1 } as CourseRecommendation;
          })
          .filter(Boolean) as CourseRecommendation[];
        setRecommendations(recs);

        const { data: tipsRow } = await supabase.from('learning_path_tips').select('tips').eq('student_username', username).eq('track', assessment.track).maybeSingle();
        setStudyTips(Array.isArray(tipsRow?.tips) ? (tipsRow!.tips as string[]) : []);
        return;
      }

      setIsGenerating(true);

      if (forceRegenerate && savedForDomain.length > 0) {
        const oldCourseIds = savedForDomain.map(p => p.course_id).filter(Boolean) as string[];
        await Promise.all([
          supabase.from('learning_paths').delete().eq('student_username', username).in('course_id', oldCourseIds),
          supabase.from('learning_path_tips').delete().eq('student_username', username).eq('track', assessment.track),
        ]);
      }

      await generateRecommendations(assessment, allCoursesRes.data || []);
    } catch (err: any) {
      toast({ title: 'Error', description: 'Failed to load learning path', variant: 'destructive' });
      setIsGenerating(false);
    }
  };

  const generateRecommendations = async (assessment: AssessmentData, courses: any[]) => {
    setIsGenerating(true);
    console.log('📚 [generateRecommendations] Starting with fast local matching (skipping expensive Supabase function)...');
    try {
      const gaps = assessment.ai_prediction?.skillGaps ||
        (assessment.gaps || []).map((g: string) => ({ skill: g, gapType: 'Conceptual', priority: 'High' }));

      // OPTIMIZED: Use fast local matching instead of expensive Supabase TF-IDF function
      // This avoids worker limit issues and is just as effective for matching skill gaps to courses
      const recs: CourseRecommendation[] = courses
        .filter(c => gaps.some((g: any) => 
          c.skill_covered?.toLowerCase().includes(g.skill?.toLowerCase()) || 
          c.title?.toLowerCase().includes(g.skill?.toLowerCase())
        ))
        .slice(0, 8)
        .map((c, i) => ({ 
          course: c, 
          addressesGap: gaps[0]?.skill || 'General', 
          reason: 'Matches your skill gaps', 
          priority: i + 1 
        }));

      const tips: string[] = gaps.slice(0, 3).map((gap: any, index: number) => {
        const tipList = [
          `Focus on strengthening ${gap.skill} fundamentals through practice problems`,
          `Join study groups or forums for ${gap.skill} discussions`,
          `Work on real-world projects involving ${gap.skill}`,
          `Review ${gap.skill} concepts regularly and test your understanding`
        ];
        return tipList[index % tipList.length];
      });

      setRecommendations(recs);
      setStudyTips(tips);
      console.log(`✅ [generateRecommendations] Generated ${recs.length} recommendations using fast local matching`);

      if (recs.length > 0) {
        const inserts = recs.map((r, i) => ({ 
          student_username: username, 
          course_id: r.course.id, 
          skill_gap: r.addressesGap || 'General', 
          priority: i + 1, 
          is_completed: false 
        }));
        await Promise.all([
          supabase.from('learning_paths').insert(inserts),
          supabase.from('learning_path_tips').upsert(
            { student_username: username, track: assessment.track, tips }, 
            { onConflict: 'student_username,track' }
          ),
        ]);
        setSavedDomains(prev => new Set([...prev, assessment.track]));
        console.log(`💾 [generateRecommendations] Saved ${recs.length} courses to learning_paths`);
      }
    } catch (err: any) {
      console.error('❌ [generateRecommendations] Error:', err.message);
      // Ultra-safe fallback for edge cases
      const gaps = assessment.gaps || [];
      const fallback = courses
        .filter(c => gaps.some((g: string) => 
          c.skill_covered?.toLowerCase().includes(g.toLowerCase()) || 
          c.title?.toLowerCase().includes(g.toLowerCase())
        ))
        .slice(0, 8)
        .map((c, i) => ({ 
          course: c, 
          addressesGap: gaps[0] || 'General', 
          reason: 'Recommended based on your gaps', 
          priority: i + 1 
        }));
      setRecommendations(fallback);
      console.log(`⚠️ [generateRecommendations] Using fallback with ${fallback.length} courses`);
    } finally {
      setIsGenerating(false);
    }
  };

  const toggleCourseComplete = async (courseId: string, gap: string) => {
    const isCompleted = completedCourses.has(courseId);
    const updated = new Set(completedCourses);
    if (isCompleted) {
      updated.delete(courseId);
      await supabase.from('learning_paths').delete().eq('student_username', username).eq('course_id', courseId);
    } else {
      updated.add(courseId);
      await supabase.from('learning_paths').insert({ student_username: username, course_id: courseId, skill_gap: gap, is_completed: true, completed_at: new Date().toISOString() });
    }
    setCompletedCourses(updated);
  };

  const toggleWeek = (weekNum: number) => {
    setExpandedWeeks(prev => {
      const next = new Set(prev);
      if (next.has(weekNum)) next.delete(weekNum);
      else next.add(weekNum);
      return next;
    });
  };

  const progressPercent = (() => {
    const allTopics = weeklyPlan.flatMap(step => step.topics || []);
    if (allTopics.length === 0) return 0;
    
    const completedCount = allTopics.filter(topic =>
      completedTopics.some(ct => normalizeTopicName(ct) === normalizeTopicName(topic))
    ).length;
    
    return Math.round((completedCount / allTopics.length) * 100);
  })();

  // ── Loading & Empty States ────────────────────────────────────────────────

  if (isLoadingDomains) {
    return (
      <div className="min-h-screen relative bg-background grid-pattern">
        <Navbar />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <div className="text-center">
            <motion.div animate={{ rotate: 360 }} transition={{ duration: 2, repeat: Infinity, ease: 'linear' }} className="w-12 h-12 mx-auto mb-4">
              <Brain className="w-12 h-12 text-primary" />
            </motion.div>
            <p className="text-muted-foreground text-sm font-mono tracking-wider uppercase">Initializing_System...</p>
          </div>
        </div>
      </div>
    );
  }

  if (allAssessments.length === 0) {
    return (
      <div className="min-h-screen relative bg-background grid-pattern">
        <Navbar />
        <div className="relative z-10 flex items-center justify-center min-h-screen">
          <div className="text-center max-w-sm px-6">
            <div className="w-20 h-20 rounded-2xl bg-muted border border-border flex items-center justify-center mx-auto mb-6">
              <Target className="w-10 h-10 text-muted-foreground/40" />
            </div>
            <h3 className="font-display text-2xl font-bold mb-2">No Assessments Yet</h3>
            <p className="text-muted-foreground text-sm mb-8">
              Complete a domain assessment to unlock your personalized learning path.
            </p>
            <CyberButton variant="primary" onClick={() => navigate('/tracks')}>
              <Zap className="w-4 h-4 mr-2" /> Take Assessment
            </CyberButton>
          </div>
        </div>
      </div>
    );
  }

  const trackCfg = TRACK_CONFIG[activeDomain ?? ''] ?? TRACK_CONFIG['Programming & DSA'];
  const TrackIcon = trackCfg.icon;

  return (
    <div className="h-screen overflow-hidden bg-gradient-to-br from-black via-[#0f172a] to-black text-white relative flex flex-col">
      {/* Subtle ambient blobs — same as home page */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <motion.div className="absolute top-40 left-20 w-72 h-72 rounded-full bg-primary/5 blur-3xl" animate={{ scale: [1, 1.3, 1] }} transition={{ duration: 6, repeat: Infinity }} />
        <motion.div className="absolute bottom-40 right-20 w-80 h-80 rounded-full bg-accent/5 blur-3xl" animate={{ scale: [1.2, 1, 1.2] }} transition={{ duration: 7, repeat: Infinity }} />
      </div>
      <Navbar />

      {/* Main Layout */}
      <div className="flex flex-1 overflow-hidden pt-16">

        {/* ── LEFT SIDEBAR ─────────────────────────────────────────────────── */}
        <aside className="w-64 flex-shrink-0 flex flex-col border-r border-border bg-card/80 backdrop-blur-xl overflow-hidden relative z-10">

          {/* Domain Selector Header */}
          <div className="p-3 border-b border-border">
            <p className="text-[9px] uppercase tracking-widest text-muted-foreground font-mono mb-2">Active Domain</p>
            <div className="flex flex-wrap gap-1">
              {allAssessments.map(a => {
                const c = TRACK_CONFIG[a.track] ?? TRACK_CONFIG['Programming & DSA'];
                const Icon = c.icon;
                const isActive = activeDomain === a.track;
                return (
                  <button
                    key={a.id}
                    onClick={() => setActiveDomain(a.track)}
                    className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-mono font-medium transition-all ${isActive
                        ? `${c.bgColor} ${c.color} ${c.borderColor} border`
                        : 'text-muted-foreground hover:text-foreground bg-muted border border-border hover:border-primary/30'
                      }`}
                  >
                    <Icon className="w-2.5 h-2.5" />
                    <span className="hidden sm:inline">{a.track.split(' ')[0]}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Track Info */}
          <div className="px-4 py-3 border-b border-border">
            <div className="text-xs text-orange-400 mb-4">
               🔥 3 day streak
            </div>
            <div className="flex items-center justify-between mb-1">
              <div className="flex items-center gap-2">
                <TrackIcon className={`w-3.5 h-3.5 ${trackCfg.color}`} />
                <span className={`text-xs font-semibold font-display ${trackCfg.color}`}>{activeDomain}</span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 h-1 rounded-full bg-gray-700 overflow-hidden">
                <div className="h-full rounded-full bg-cyan-400 transition-all duration-1000 ease-in-out"
                  style={{ width: `${progressPercent}%` }} />
              </div>
              <span className="text-[9px] text-muted-foreground font-mono">{progressPercent}%</span>
            </div>
          </div>

          {/* Week Accordion List */}
          <div className="flex-1 overflow-y-auto p-3 space-y-2">
            {isGeneratingRoadmap ? (
              <div className="animate-pulse space-y-3 p-4">
                <div className="h-4 bg-gray-700 rounded"></div>
                <div className="h-4 bg-gray-700 rounded w-3/4"></div>
              </div>
            ) : weeklyPlan.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <AlertTriangle className="w-6 h-6 text-accent/60 mb-3" />
                <p className="text-xs text-muted-foreground">No roadmap data available yet.</p>
                <p className="text-[10px] text-muted-foreground/50 mt-1">Complete an assessment first.</p>
              </div>
            ) : (
              weeklyPlan.map((step: any) => {
                const isLocked = step.week > 1 && !completedWeeks.includes(step.week - 1);
                const isCompleted = completedWeeks.includes(step.week);
                return (
                  <WeekAccordion
                    key={step.week}
                    step={step}
                    isExpanded={expandedWeeks.has(step.week)}
                    isLocked={isLocked}
                    isCompleted={isCompleted}
                    completedWeekNums={completedWeeks}
                    activePanelView={panelView}
                    onToggle={() => toggleWeek(step.week)}
                    onTopicClick={(topic) => {
                      const topicObj = roadmapTopicMap[topic] || null;
                      setSelectedTopic(topicObj);
                      setTopicResources(topicObj);
                      setPanelView({ type: 'topic', week: step.week, topic });
                    }}
                    onAssessmentClick={() => setPanelView({ type: 'assessment', week: step.week })}
                    completedTopics={completedTopics}
                  />
                );
              })
            )}

            {/* Final Assessment */}
            {weeklyPlan.length > 0 && (() => {
              const allWeekNums = weeklyPlan.map((s: any) => s.week);
              const allWeeksDone = allWeekNums.every((w: number) => completedWeeks.includes(w));
              const remaining = allWeekNums.filter((w: number) => !completedWeeks.includes(w)).length;
              return (
                <div className="mt-4 pt-4 border-t border-border">
                  <button
                    onClick={allWeeksDone ? () => navigate('/assessment', { state: { track: activeDomain } }) : undefined}
                    disabled={!allWeeksDone}
                    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg border text-sm font-medium transition-all ${allWeeksDone
                        ? 'border-accent/30 bg-accent/10 text-accent hover:bg-accent/20 cursor-pointer'
                        : 'border-border bg-muted/50 text-muted-foreground opacity-50 cursor-not-allowed'
                      }`}
                  >
                    {allWeeksDone ? <GraduationCap className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                    <div className="text-left">
                      <p className="font-display">Final Assessment</p>
                      {!allWeeksDone && (
                        <p className="text-[10px] text-muted-foreground/60 font-mono font-normal">{remaining} week{remaining > 1 ? 's' : ''} remaining</p>
                      )}
                    </div>
                  </button>
                </div>
              );
            })()}
          </div>

          {/* Regenerate Footer */}
          <div className="p-3 border-t border-border">
            <button
              onClick={() => assessmentData && loadLearningPath(assessmentData, true)}
              disabled={isGenerating}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-mono text-muted-foreground hover:text-foreground hover:bg-muted transition-all"
            >
              <RefreshCw className={`w-3 h-3 ${isGenerating ? 'animate-spin' : ''}`} />
              Regenerate Path
            </button>
          </div>
        </aside>

        {/* ── RIGHT CONTENT PANEL ──────────────────────────────────────────── */}
        <main className="flex-1 overflow-hidden flex flex-col relative z-10 bg-transparent">

          {/* Panel Header */}
          <div className="flex-shrink-0 flex items-center justify-between px-8 py-4 border-b border-white/5 bg-black/20 backdrop-blur-md">
            <div className="flex items-center gap-3">
              {panelView.type === 'welcome' && (
                <span className="text-sm text-slate-500 font-mono">Select Topic To Begin</span>
              )}
              {panelView.type === 'topic' && (
                <>
                  <span className="text-xs text-slate-400 font-mono">WEEK_{(panelView as any).week}</span>
                  <span className="text-slate-300">/</span>
                  <span className="text-sm font-semibold text-white">{(panelView as any).topic}</span>
                </>
              )}
              {panelView.type === 'assessment' && (
                <>
                  <span className="text-xs text-slate-400 font-mono">WEEK_{(panelView as any).week}</span>
                  <span className="text-slate-300">/</span>
                  <span className="text-sm font-semibold text-accent">Assessment</span>
                </>
              )}
              {panelView.type === 'quiz' && (
                <>
                  <span className="text-xs text-slate-400 font-mono">WEEK_{(panelView as any).week}</span>
                  <span className="text-slate-300">/</span>
                  <span className="text-sm font-semibold text-primary">Practice Quiz</span>
                </>
              )}
            </div>
            {isGenerating && (
              <div className="flex items-center gap-2 text-xs text-primary">
                <Loader2 className="w-3 h-3 animate-spin" />
                <span>Loading courses...</span>
              </div>
            )}
          </div>

          {/* Panel Body */}
          <div className="flex-1 overflow-hidden">
            <AnimatePresence mode="wait">
              {panelView.type === 'welcome' && (
                <motion.div key="welcome" className="h-full" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                  <WelcomePanel />
                </motion.div>
              )}

              {panelView.type === 'topic' && (() => {
                const { week, topic } = panelView as any;
                const weekStep = weeklyPlan.find((s: any) => s.week === week);
                return (
                  <TopicPanel
                    key={`topic-${week}-${topic}`}
                    topic={topic}
                    week={week}
                    weekStep={weekStep}
                    onStartQuiz={() => setPanelView({ type: 'quiz', week, topics: [topic], isWeekly: false })}
                    topicResources={topicResources}
                    completedTopics={completedTopics}
                    onMarkComplete={markTopicComplete}
                    isMarkingComplete={isMarkingComplete}
                    isCelebratingComplete={celebratingTopic === topic}
                  />
                );
              })()}

              {panelView.type === 'assessment' && (() => {
                const { week } = panelView as any;
                const weekStep = weeklyPlan.find((s: any) => s.week === week);
                return (
                  <AssessmentPanel
                    key={`assessment-${week}`}
                    week={week}
                    weekStep={weekStep}
                    track={activeDomain ?? ''}
                    onStartQuiz={() => setPanelView({ type: 'quiz', week, topics: weekStep?.topics || [], isWeekly: true })}
                  />
                );
              })()}

              {panelView.type === 'quiz' && (() => {
                const { week, topics, isWeekly } = panelView as any;
                return (
                  <InlineQuiz
                    key={`quiz-${week}-${topics.join('-')}`}
                    week={week}
                    topics={topics}
                    isWeekly={isWeekly}
                    track={activeDomain ?? ''}
                    onCancel={() => setPanelView({ type: isWeekly ? 'assessment' : 'topic', week, topic: topics[0] } as any)}
                    onComplete={async (score) => {
                      const numQuestions = isWeekly ? 10 : 5;
                      const isPassed = (score / numQuestions) >= 0.7;

                      if (isWeekly && isPassed && assessmentData) {
                        const currentPrediction = assessmentData.ai_prediction || {};
                        const completed = Array.isArray(currentPrediction.completedWeeks) ? [...currentPrediction.completedWeeks] : [];
                        if (!completed.includes(week)) {
                          completed.push(week);
                          const updatedPrediction = { ...currentPrediction, completedWeeks: completed };

                          // Update local state
                          setCompletedWeeks(completed);
                          setAssessmentData({ ...assessmentData, ai_prediction: updatedPrediction });

                          // Update Supabase
                          await supabase.from('assessment_results')
                            .update({ ai_prediction: updatedPrediction })
                            .eq('id', assessmentData.id);

                          toast({
                            title: `Week ${week} Mastered! 🎓`,
                            description: "You've unlocked the next stage of your roadmap.",
                          });
                        }
                      }
                    }}
                  />
                );
              })()}
            </AnimatePresence>
          </div>

          {/* Study Tips Strip */}
          {studyTips.length > 0 && panelView.type !== 'welcome' && (
            <div className="flex-shrink-0 border-t border-white/5 bg-black/40 px-8 py-3 backdrop-blur-md">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 shadow-sm">
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500 animate-pulse" />
                  <span className="text-[10px] font-bold text-amber-500 uppercase tracking-tight font-display">STUDY_TIP</span>
                </div>
                <p className="text-xs text-slate-300 font-medium italic line-clamp-1 truncate flex-1">{studyTips[0]}</p>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default LearningPath;
